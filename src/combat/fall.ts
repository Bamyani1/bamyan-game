import * as THREE from 'three';
import type { KeyBone, Rig } from '../actors/rig';
import { G, type Physics } from '../core/physics';
import type { V3 } from '../core/types';
import { ARM, BELLY, CHEST, Doll, FOOT, HAND, HEAD, HIPS, N, type Near } from './doll';
import type { Zone } from './types';

/** Who can fall: a person of the street, a soldier, the hero. */
export interface Faller {
  rig: Rig | null;
  root: THREE.Object3D;
  position: V3;
  yaw: number;
}
/** What throws him down. */
export interface Blown {
  at?: V3;
  dir?: V3;
  zone?: Zone;
  bone?: string;
  /** 1 = a rifle bullet */ power?: number;
}
export interface FallOpts {
  /** he does not get up again */ dead?: boolean;
  /** how he moved, m/s */ vel?: { x: number; y: number; z: number };
  /** no arms put out, no strength at all: taken from behind, asleep */ slack?: boolean;
  /** somebody holds him under the arms and lets him down in so many seconds */ lower?: number;
  /** whoever owns him draws him; otherwise the fall does */ drawn?: boolean;
  /** the fall or the getting up that this one breaks into */ after?: Fall;
  /** how fast he gets up, 1 = as recorded */ quick?: number;
  onThud?: (speed: number) => void;
}
const PIECES: KeyBone[] = [
  'Pelvis',
  'Spine1',
  'Spine2',
  'Head',
  'L_UpperArm',
  'L_Forearm',
  'L_Hand',
  'R_UpperArm',
  'R_Forearm',
  'R_Hand',
  'L_Thigh',
  'L_Calf',
  'L_Foot',
  'R_Thigh',
  'R_Calf',
  'R_Foot',
];
/** N·m a radian, and N·m at most, of an awake man: belly, chest, neck, then shoulder, elbow, wrist, then hip, knee, ankle */
const STIFF = [260, 220, 60, 60, 45, 9, 60, 45, 9, 300, 280, 90, 300, 280, 90],
  STRONG = [150, 130, 28, 48, 38, 7, 48, 38, 7, 170, 170, 80, 170, 170, 80];
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  q = new THREE.Quaternion(),
  r = new THREE.Quaternion(),
  t4 = new THREE.Quaternion(),
  Zax = new THREE.Vector3(0, 0, 1),
  Xax = new THREE.Vector3(1, 0, 0),
  Up = new THREE.Vector3(0, 1, 0);
/** the recording of a man who gets up from his belly */ const FRONT = 'getup_front';
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x),
  ease = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };

/** Asks the world of the game for what is solid near a point. */
export function ground(ph: Physics): Near {
  const p = ph.aim(0, 0, 0),
    down = ph.aim(0, -1, 0),
    f = new Float32Array(3),
    T = ((0xffff << 16) | G.TERRAIN) >>> 0,
    S = ((0xffff << 16) | G.STATIC | G.PROP | G.VEHICLE) >>> 0,
    none = undefined as never;
  return (kind, x, y, z, within, out) => {
    const w = ph.world,
      B = w.broadPhase.raw,
      n = w.narrowPhase.raw,
      R = w.bodies.raw,
      C = w.colliders.raw;
    p.x = x;
    p.z = z;
    out[4] = out[5] = out[6] = 0;
    if (!kind) {
      const up = 0.35;
      p.y = y + up;
      const h = B.castRayAndGetNormal(n, R, C, p, down, within + up + 0.4, true, 0, T, undefined, undefined, none);
      if (!h) return false;
      const t = h.time_of_impact();
      h.normal(f);
      h.free();
      /* the slope as a plane: its nearest point */ const k = (t - up) * f[1];
      if (k > within) return false;
      out[0] = x - f[0] * k;
      out[1] = y - f[1] * k;
      out[2] = z - f[2] * k;
      out[3] = k < 0 ? 1 : 0;
      return true;
    }
    p.y = y;
    const h = B.projectPoint(n, R, C, p, false, 0, S, undefined, undefined, none);
    if (!h) return false;
    h.point(f);
    const inside = h.isInside(),
      id = h.colliderHandle();
    h.free();
    const dx = f[0] - x,
      dy = f[1] - y,
      dz = f[2] - z;
    if (dx * dx + dy * dy + dz * dz > within * within) return false;
    out[0] = f[0];
    out[1] = f[1];
    out[2] = f[2];
    out[3] = inside ? 1 : 0;
    const body = w.getCollider(id)?.parent();
    if (body && !body.isFixed()) {
      const v = body.linvel(),
        s = body.angvel(),
        o = body.translation(),
        rx = f[0] - o.x,
        ry = f[1] - o.y,
        rz = f[2] - o.z;
      out[4] = v.x + s.y * rz - s.z * ry;
      out[5] = v.y + s.z * rx - s.x * rz;
      out[6] = v.z + s.x * ry - s.y * rx;
    }
    return true;
  };
}

/** One body on its way to the ground, on the ground, and on its feet again. */
export class Fall {
  doll: Doll;
  t = 0;
  /** 0 falls, 1 lies still, 2 gets up, 3 over */ stage: 0 | 1 | 2 | 3 = 0;
  /** seconds since he came to rest */ rest = 0;
  private readonly rig: Rig;
  private readonly S: number;
  private lie: Float32Array | null = null;
  private hips = V();
  private lean = new THREE.Quaternion();
  private dur = 1;
  private t2 = 0;
  private high = 0;
  private on: Int16Array;
  private loc: Float32Array;
  private easy: Float32Array;
  private wide: number;
  private girth: Float32Array | null;
  private calm = 0;
  private down = -1;
  private tone: Float64Array;
  private go: Float64Array;
  private want0: Float64Array;
  private want1 = new Float64Array(15 * 4);
  private hush: number;
  private floor = 0;
  private hit = 0;
  private seed = Math.random();
  private bind: THREE.Quaternion[];
  constructor(
    private ph: Physics,
    private near: Near,
    readonly who: Faller,
    private blow: Blown = {},
    private o: FallOpts = {},
  ) {
    const g = (this.rig = who.rig!),
      B = g.def.bones,
      n = B.findIndex((x) => x.name.startsWith('cloth_')),
      all = n < 0 ? B.length : n;
    const old = o.after;
    this.S = who.root.scale.y || 1;
    this.wide = old ? old.wide : who.root.scale.x / this.S;
    this.on = new Int16Array(all).fill(-1);
    PIECES.forEach((k, i) => (this.on[g.key[k]] = i));
    this.loc = new Float32Array(all * 4);
    this.easy = new Float32Array(all * 4);
    // how he stands, and how he will in a moment: that gives every part its speed
    const at = new Float64Array(N * 3),
      turns = new Float64Array(N * 4),
      at2 = new Float64Array(N * 3),
      turns2 = new Float64Array(N * 4),
      dt = 1 / 60,
      vel = o.vel ?? { x: 0, y: 0, z: 0 };
    this.read(at, turns);
    old?.end();
    g.loose = true;
    const P = who.root.position,
      x = P.x,
      y = P.y,
      z = P.z;
    P.x += vel.x * dt;
    P.y += vel.y * dt;
    P.z += vel.z * dt;
    /* he goes on flinching: standing him straight here would count as a leap */ if (!old) g.update(dt);
    this.read(at2, turns2);
    if (old) {
      at2.set(at);
      turns2.set(turns);
    }
    P.set(x, y, z);
    this.doll = new Doll(at, turns, (B[g.key.Pelvis].pos.y * g.bs * this.S) / 0.864 / (g.def.tall ?? 1));
    this.doll.moving(at2, turns2, dt, vel);
    const idle = g.lib.get('idle'),
      m = g.mq;
    for (let i = 0; i < all; i++) {
      const p = B[i].parent,
        l = g.lib.idx.get(B[i].name) ?? -1;
      q.fromArray(m, i * 4);
      if (p >= 0) q.premultiply(r.fromArray(m, p * 4).invert());
      q.toArray(this.loc, i * 4);
      if (/Finger|Toe/.test(B[i].name) && l >= 0) q.fromArray(idle.q, l * 4);
      q.toArray(this.easy, i * 4);
    }
    this.bind = PIECES.map((k, i) => {
      if (!i) return new THREE.Quaternion();
      const top = g.key[PIECES[[HIPS, BELLY, CHEST, CHEST, 4, 5, CHEST, 7, 8, HIPS, 10, 11, HIPS, 13, 14][i - 1]]],
        w = new THREE.Quaternion();
      for (let j = g.key[k]; j >= 0 && j !== top; j = B[j].parent) w.premultiply(B[j].quat);
      return w;
    });
    {
      /* a thigh hangs on the lower spine, which hangs on the hips; an arm on the collar bone, which hangs on the neck */
    }
    this.want0 = this.doll.want.slice();
    this.tone = new Float64Array(15).fill(1);
    this.go = new Float64Array(15).fill(0.5);
    this.hush = 0.02;
    this.girth = g.girth;
    g.girth = g.girth ? g.girth.slice() : new Float32Array(B.length * 3).fill(1);
    this.floor = P.y;
    this.high = this.doll.p[CHEST * 3 + 1];
    this.style();
    this.strike();
    this.walls();
    g.squat = 0;
    g.limp = () => this.put();
    g.loose = true;
    g.stepping = false;
    g.ikOn = 0;
  }
  private read(at: Float64Array, turns: Float64Array) {
    const g = this.rig,
      R = this.who.root;
    PIECES.forEach((k, i) => {
      const j = g.key[k];
      a.fromArray(g.mp, j * 3)
        .multiplyScalar(this.S)
        .applyQuaternion(R.quaternion)
        .add(R.position)
        .toArray(at, i * 3);
      q.fromArray(g.mq, j * 4)
        .premultiply(R.quaternion)
        .toArray(turns, i * 4);
    });
  }
  /** Bent from how the bones hang at rest: j = joint, z = forward bend, x = turn about the bone, y = sideways */
  private bent(j: number, z: number, x = 0, y = 0) {
    q.copy(this.bind[j + 1]).multiply(r.setFromAxisAngle(Zax, z));
    if (x) q.multiply(r.setFromAxisAngle(Xax, x));
    if (y) q.multiply(r.setFromAxisAngle(b.set(0, 1, 0), y));
    q.toArray(this.want1, j * 4);
  }
  /** How his strength leaves him, no two alike. `go`: seconds until a joint gives way, `want1`: where it goes meanwhile. */
  private style() {
    const { zone = 'chest', bone = '' } = this.blow,
      R = Math.random,
      s = R() - 0.5,
      dead = !!this.o.dead;
    const T = this.go;
    this.want1.set(this.want0);
    for (let k = 0; k < 2; k++) {
      this.bent(9 + k * 3, 0.45 + R() * 0.5);
      this.bent(10 + k * 3, -0.7 - R() * 0.8);
      this.bent(4 + k * 3, -0.35 - R() * 0.5);
      this.bent(11 + k * 3, 0.1);
    }
    this.bent(0, 0.15 + s * 0.3, s * 0.3);
    this.bent(1, 0.1, s * 0.3);
    this.bent(2, 0.1 + s * 0.4, s);
    const legs = 0.1 + R() * 0.32;
    for (let j = 0; j < 15; j++) T[j] = j > 8 ? legs + R() * 0.16 : j > 2 ? 0.25 + R() * 0.4 : 0.35 + R() * 0.45;
    if (zone === 'head') T.fill(0.03);
    else if (zone === 'belly') {
      /* he folds over it, his hands go there */ this.bent(0, 0.75);
      this.bent(1, 0.4);
      this.bent(2, 0.45);
      for (const k of [0, 3]) {
        this.bent(3 + k, 0.35, 0);
        this.bent(4 + k, -1.5);
      }
      T[0] = T[1] = 0.9;
      T[4] = T[7] = T[3] = T[6] = 0.8;
    } else if (zone === 'leg') {
      const k = bone.startsWith('R') ? 12 : 9;
      T[k] = T[k + 1] = T[k + 2] = 0.01;
      for (let j = 0; j < 9; j++) T[j] = 0.9;
    } else if (zone === 'arm') {
      const k = bone.startsWith('R') ? 6 : 3;
      T[k] = T[k + 1] = T[k + 2] = 0.02;
    }
    if (!dead) for (let j = 0; j < 9; j++) T[j] = 1.6;
    if (this.o.slack) T.fill(0.02);
    this.hush = dead ? 0.006 : 0.05;
  }
  /** The push: most of it on the part that is hit, some on all of him, for he is one body. */
  private strike() {
    const { dir, at, zone = 'chest', bone = 'Spine2', power = 1 } = this.blow,
      D = this.doll;
    if (!dir || power <= 0) return;
    const i = Math.max(0, PIECES.indexOf(bone as KeyBone)),
      big = power > 2;
    const J = 30 * Math.min(power, 3.2),
      heavy = [11, 10, 20, 5.5, 2.2, 1.6, 1, 2.2, 1.6, 1, 8.5, 3.6, 1.5, 8.5, 3.6, 1.5][i],
      own = Math.min(J * 0.6, heavy * (zone === 'head' ? 4 : 5));
    a.fromArray(D.p, i * 3);
    if (at) b.copy(at);
    else b.copy(a);
    if (b.distanceTo(a) > 0.35) b.copy(a);
    D.push(i, b.x, b.y, b.z, dir.x * own, dir.y * own * 0.5, dir.z * own);
    const left = (J - own) / 75,
      up = big ? 1.5 * (power - 2) : 0;
    D.shove(dir.x * left * 1.6, dir.y * left * 0.5 + up * 0.6, dir.z * left * 1.6, (k) => (k <= HEAD ? 1.5 : k < 10 ? 1.2 : big ? 1 : 0.35));
    const tw = (Math.random() - 0.5) * 1.4;
    for (const k of [HIPS, BELLY, CHEST]) D.w[k * 3 + 1] += tw;
  }
  /** Parts that reach through a wall as he falls belong on this side of it. */
  private walls() {
    const D = this.doll,
      m = (G.STATIC | G.PROP | G.VEHICLE) as number,
      o = [0, 0, 0];
    a.fromArray(D.p, 0);
    c.fromArray(D.p, CHEST * 3);
    for (let i = 0; i < D.rad.length; i++) {
      D.ball(i, o);
      b.set(o[0], o[1], o[2]);
      const from = D.pieceOf(i) >= 10 || D.pieceOf(i) === HIPS ? a : c;
      d.subVectors(b, from);
      const l = d.length();
      if (l < 0.02) continue;
      const h = this.ph.raycast(from, d.divideScalar(l), l, m);
      if (h && h.dist > 0.01) D.wall(i, h.normal.x, h.normal.y, h.normal.z, h.point.x, h.point.y, h.point.z);
    }
  }

  /** One picture. */
  step(dt: number): boolean {
    if (this.stage === 3) return false;
    const g = this.rig,
      D = this.doll;
    this.t += dt;
    if (this.stage === 0) {
      let left = Math.min(dt, 0.07);
      while (left > 1e-4) {
        const h = Math.min(left, 1 / 50);
        this.strength();
        if (this.o.lower) this.held(h);
        D.step(h, this.near);
        left -= h;
        this.thud();
      }
      this.settle(dt);
      this.place(dt);
      if (!this.o.drawn) g.update(dt);
    } else if (this.stage === 1) {
      this.rest += dt;
      if (this.rest < 1.2 && !this.o.drawn) g.update(dt); /* the shirt comes to rest too */
    } else this.stands(dt);
    return true;
  }
  /** How much strength is left in each joint, and what the arms do. */
  private strength() {
    const D = this.doll,
      t = this.t,
      { want0: A, want1: B } = this,
      fallen = this.down >= 0 ? t - this.down : 0;
    for (let j = 0; j < 15; j++) {
      const k = Math.max(
        this.hush * (1 - 0.9 * ease(fallen / 0.8)),
        (1 - ease((t - this.go[j] * 0.35) / (this.go[j] + 0.02))) * (1 - ease(fallen / 0.7) * 0.9),
      );
      this.tone[j] = k;
      D.stiff[j] = STIFF[j] * k;
      D.strong[j] = STRONG[j] * k;
      D.slow[j] = 1 + k - 0.45 * ease(fallen);
      const w = ease(t / (this.go[j] + 0.25));
      q.fromArray(A, j * 4)
        .slerp(r.fromArray(B, j * 4), w)
        .toArray(D.want, j * 4);
    }
    if (!this.o.slack && this.blow.zone !== 'head') for (let s = 0; s < 2; s++) this.reach(s);
    D.grip.fill(0.75);
    for (const k of [...FOOT]) D.grip[k] = 0.95;
    for (const k of HAND) D.grip[k] = 0.6;
    D.grip[HEAD] = 0.5;
  }
  /** An arm goes to where the ground comes from. */
  private reach(s: number) {
    const D = this.doll,
      i = ARM[s],
      sink = -D.v[CHEST * 3 + 1],
      t = this.t;
    if (t < 0.12 || sink < 0.5 || D.touch[HAND[s]] || D.touch[CHEST]) return;
    const life = this.o.dead ? clamp(1.25 - t) * (0.35 + 0.5 * this.seed) : 1,
      w = clamp((sink - 0.5) / 1.2) * life;
    if (w < 0.05) return;
    if (this.blow.zone === 'arm' && this.blow.bone?.startsWith(s ? 'R' : 'L')) return;
    const vx = D.v[CHEST * 3],
      vz = D.v[CHEST * 3 + 2],
      l = Math.hypot(vx, vz) || 1;
    D.start(i, this.tmp);
    const cx = this.tmp[0] - D.p[CHEST * 3],
      cz = this.tmp[2] - D.p[CHEST * 3 + 2],
      cl = Math.hypot(cx, cz) || 1;
    a.set((vx / l) * 0.75 + (cx / cl) * 0.45, -0.75, (vz / l) * 0.75 + (cz / cl) * 0.45).normalize(); // towards the ground ahead, a little to his own side
    q.fromArray(D.q, i * 4);
    b.set(1, 0, 0).applyQuaternion(q);
    r.setFromUnitVectors(b, a);
    q.premultiply(r);
    const j = i - 1;
    t4.fromArray(D.q, CHEST * 4)
      .invert()
      .multiply(q);
    t4.toArray(D.want, j * 4);
    D.stiff[j] = Math.max(D.stiff[j], 75 * w);
    D.strong[j] = Math.max(D.strong[j], 46 * w);
    q.copy(this.bind[j + 2])
      .multiply(r.setFromAxisAngle(Zax, -0.2))
      .toArray(D.want, (j + 1) * 4);
    D.stiff[j + 1] = Math.max(D.stiff[j + 1], 60 * w);
    D.strong[j + 1] = Math.max(D.strong[j + 1], 40 * w);
  }
  private tmp = [0, 0, 0];
  private thud() {
    const D = this.doll,
      k = Math.max(D.knock[HIPS], D.knock[BELLY], D.knock[CHEST], D.knock[HEAD]);
    if (this.down < 0 && (D.touch[HIPS] || D.touch[CHEST] || D.touch[BELLY]) && this.t > 0.15) this.down = this.t;
    if (k > 1.6 && this.t - this.hit > 0.25) {
      this.hit = this.t;
      this.o.onThud?.(k);
    }
  }
  private settle(dt: number) {
    const D = this.doll;
    /* never stays on his knees with the head on the ground, as if he prayed: he tips over to one side */ if (
      this.t > 0.75 &&
      this.t < 4 &&
      this.up < 0 &&
      D.touch[HEAD] + D.touch[CHEST] + D.touch[HAND[0]] + D.touch[HAND[1]] &&
      D.p[1] - D.lowest > 0.25 * D.u &&
      D.p[1] > D.p[CHEST * 3 + 1] - 0.12
    ) {
      q.fromArray(D.q, 0);
      b.set(0, 0, this.seed < 0.5 ? 1 : -1)
        .applyQuaternion(q)
        .setY(0);
      for (const k of [HIPS, BELLY]) {
        D.v[k * 3] += b.x * 7 * dt;
        D.v[k * 3 + 2] += b.z * 7 * dt;
      }
      this.calm = 0;
    }
    const f = this.down < 0 ? 0 : this.t - this.down;
    D.drag = f <= 0 ? 0 : Math.min(6, 0.2 + Math.max(0, f - 0.7) ** 2 * 0.9);
    const p = D.pace();
    this.calm = this.down >= 0 && p < 0.16 ? this.calm + dt : 0;
    if (this.calm > 0.3 || this.t > 7) {
      this.stage = 1;
      D.still = true;
      this.rig.asleep = !!this.o.dead || !!this.o.slack;
      D.v.fill(0);
      D.w.fill(0);
    }
  }
  /** The root goes with him, so that he is drawn, lit and found where he lies. */
  private place(dt: number) {
    const D = this.doll,
      R = this.who.root,
      k = ease(this.t / 0.25);
    D.start(0, this.tmp);
    a.set(this.tmp[0], this.tmp[1], this.tmp[2]);
    const y = this.ph.groundY(a.x, a.y + 0.15, a.z, 4);
    if (y !== null) this.floor += (y - this.floor) * (1 - Math.exp(-14 * dt));
    R.position.set(a.x, this.floor, a.z);
    this.widths(k);
    this.who.position.copy(R.position);
    const g = this.rig;
    g.speed = 0;
    g.heading = this.who.yaw;
  }
  /** Broad or slim: standing it is the scale of the whole man; lying (1) that of each bone, or he would be stretched. */
  private widths(k: number) {
    const S = this.S,
      w = this.wide + (1 - this.wide) * k,
      f = 1 + (this.wide - 1) * k,
      g = this.rig.girth!,
      o = this.girth;
    this.who.root.scale.set(S * w, S, S * w);
    for (let i = 0; i < g.length; i += 3) {
      g[i] = o ? o[i] : 1;
      g[i + 1] = (o ? o[i + 1] : 1) * f;
      g[i + 2] = (o ? o[i + 2] : 1) * f;
    }
  }
  /** Writes the body into the bones, after the clips and before face, skirt and drawing. */
  private put() {
    const g = this.rig,
      D = this.doll,
      { mp, mq } = g,
      F = g.def.flat!,
      R = this.who.root,
      s = g.bs,
      back = t4.copy(R.quaternion).invert(),
      soft = ease(this.t / 0.5),
      kx = 1 / R.scale.x,
      ky = 1 / R.scale.y;
    const n = this.on.length;
    D.start(0, this.tmp);
    a.set(this.tmp[0], this.tmp[1], this.tmp[2]).sub(R.position).applyQuaternion(back);
    a.x *= kx;
    a.y *= ky;
    a.z *= kx;
    const head = g.key.Head,
      neck = g.key.Neck,
      chest = g.key.Spine2;
    for (let i = 0; i < n; i++) {
      const p = F.parent[i],
        o = i * 4,
        e = i * 3,
        k = this.on[i];
      if (k >= 0) q.fromArray(D.q, k * 4).premultiply(back);
      else {
        q.fromArray(this.loc, o);
        if (soft > 0) q.slerp(r.fromArray(this.easy, o), soft);
        q.premultiply(r.fromArray(mq, /* the collar bones stay with the chest when the neck bends */ p * 4));
        if (i === neck) {
          q.slerp(
            r
              .fromArray(D.q, HEAD * 4)
              .premultiply(back)
              .multiply(d4.copy(this.bind[HEAD]).invert())
              .multiply(d5.fromArray(this.loc, o)),
            0.4,
          );
        } else if (p === neck && i !== head) {
          q.fromArray(this.loc, o)
            .premultiply(r.fromArray(this.loc, neck * 4))
            .premultiply(d4.fromArray(mq, chest * 4));
        }
      }
      if (p < 0) a.toArray(mp, e);
      else
        b.set(F.pos[e] * s, F.pos[e + 1] * s, F.pos[e + 2] * s)
          .applyQuaternion(r.fromArray(mq, p * 4))
          .add(c.fromArray(mp, p * 3))
          .toArray(mp, e);
      q.normalize().toArray(mq, o);
    }
  }
  /** Arms under his: the chest goes down slowly, the rest hangs from it. */
  private held(dt: number) {
    const D = this.doll,
      L = this.o.lower!,
      k = CHEST * 3;
    if (this.t > L) return;
    const y = this.high + (this.floor + 0.2 * D.u - this.high) * ease(this.t / L),
      up = Math.max(0, Math.min(48, 90 * (y - D.p[k + 1]) - 16 * D.v[k + 1] + 24));
    D.v[k + 1] += up * dt;
    D.v[HEAD * 3 + 1] += up * 0.25 * dt;
    for (const i of [k, k + 2]) D.v[i] *= Math.exp(-5 * dt);
  }
  /** Hit again while he falls or lies. */
  again(blow: Blown, dead: boolean) {
    if (this.stage > 1) return;
    this.blow = blow;
    this.o.dead ||= dead;
    if (this.stage === 1) {
      this.stage = 0;
      this.doll.still = false;
      this.calm = 0;
      this.t = Math.min(this.t, 5);
      this.down = this.t - 0.5;
      this.rest = 0;
    }
    this.strike();
  }
  /** Can he get up now? */ get ready() {
    return this.stage === 1 || (this.stage === 0 && this.down >= 0 && this.t - this.down > 0.5 && this.doll.pace() < 0.6);
  }
  /** From how he lies into the recording that begins most like it, turned the way he lies. */
  rise() {
    if (this.stage > 1) return;
    const g = this.rig,
      D = this.doll,
      R = this.who.root,
      n = this.on.length,
      upright = b.set(1, 0, 0).applyQuaternion(q.fromArray(D.q, CHEST * 4)).y,
      back = this.up > -0.15 - Math.max(0, upright) /* who sits against a wall gets up as from his back */ || !g.lib.clips.has(FRONT),
      clip = g.lib.get(back ? 'getup' : FRONT);
    this.stage = 2;
    this.t2 = 0;
    this.dur = clip.dur;
    const W = (this.lie = new Float32Array(n * 4));
    for (let i = 0; i < n; i++)
      q.fromArray(g.mq, i * 4)
        .premultiply(R.quaternion)
        .toArray(W, i * 4);
    this.hips.fromArray(D.p, 0);
    D.start(0, this.tmp);
    this.hips.fromArray(this.tmp);
    // from hips to chest, and where the chest looks: together they say which way he will stand
    a.fromArray(D.p, CHEST * 3)
      .sub(this.hips)
      .setY(0)
      .multiplyScalar(back ? -1 : 1);
    q.fromArray(D.q, CHEST * 4);
    b.set(0, 1, 0).applyQuaternion(q).setY(0);
    a.addScaledVector(b, 0.35);
    const yaw = Math.atan2(a.x, a.z);
    a.set(Math.sin(yaw), 0, Math.cos(yaw));
    const lift = (s: number) => this.ph.groundY(this.hips.x + a.x * s, this.hips.y + 0.7, this.hips.z + a.z * s, 3) ?? this.floor,
      rise = Math.max(-0.6, Math.min(0.6, Math.atan2(lift(0.6) - lift(-0.6), 1.2)));
    this.lean.setFromAxisAngle(Xax, -rise);
    const p = clip.p,
      h = g.def.bones[g.key.Pelvis].pos;
    c.set(h.x + p[0], 0, h.z + p[2])
      .multiplyScalar(g.bs * this.S)
      .applyAxisAngle(Up, yaw);
    this.who.yaw = yaw;
    R.rotation.set(0, yaw, 0);
    R.position.set(this.hips.x - c.x, this.floor, this.hips.z - c.z);
    this.clear(R.position);
    this.who.position.copy(R.position);
    g.stop(undefined, 0.001);
    void g.play(clip.name, { hold: true, fade: 0.001, speed: this.o.quick ?? 1.1 });
    g.asleep = false;
    g.limp = () => this.wake();
  }
  /** Not in a wall and not on the far side of it: from the hips to where he will stand, then a step away from what is close. */
  private clear(p: THREE.Vector3) {
    const y = this.floor + 0.55,
      m = (G.STATIC | G.PROP | G.VEHICLE) as number,
      from = a.set(this.hips.x, y, this.hips.z),
      look = (o: THREE.Vector3, x: number, z: number, l: number) => this.ph.raycast(o, d.set(x, 0, z), l, m);
    const dx = p.x - from.x,
      dz = p.z - from.z,
      l = Math.hypot(dx, dz);
    if (l > 0.02) {
      const h = look(from, dx / l, dz / l, l + 0.3);
      if (h) {
        const k = Math.max(0, h.dist - 0.3) / l;
        p.x = from.x + dx * k;
        p.z = from.z + dz * k;
      }
    }
    for (let i = 0; i < 8; i++) {
      const w = (i * Math.PI) / 4,
        x = Math.sin(w),
        z = Math.cos(w),
        h = look(b.set(p.x, y, p.z), x, z, 0.34);
      if (h) {
        p.x -= x * (0.34 - h.dist);
        p.z -= z * (0.34 - h.dist);
      }
    }
  }
  private stands(dt: number) {
    const R = this.who.root,
      k = 1 - ease(this.t2 / 0.6);
    this.t2 += dt;
    const y = this.ph.groundY(R.position.x, R.position.y + 0.5, R.position.z, 3);
    if (y !== null && Math.abs(y - this.floor) < 0.45) this.floor += (y - this.floor) * (1 - Math.exp(-10 * dt));
    R.position.y = this.floor;
    this.who.position.copy(R.position);
    this.widths(k);
    this.rig.heading = this.who.yaw;
    if (!this.o.drawn) this.rig.update(dt);
    if (this.t2 * (this.o.quick ?? 1.1) > this.dur - 0.3) this.end();
  }
  private wake() {
    const g = this.rig,
      { mp, mq } = g,
      F = g.def.flat!,
      R = this.who.root,
      s = g.bs,
      w = ease(this.t2 / 0.55),
      W = this.lie!,
      slope = 1 - ease((this.t2 * (this.o.quick ?? 1.1) - this.dur * 0.45) / (this.dur * 0.35)),
      T = d4.identity().slerp(this.lean, slope),
      back = t4.copy(R.quaternion).invert();
    a.fromArray(mp, 0).applyQuaternion(T);
    b.copy(this.hips).sub(R.position).applyQuaternion(back);
    b.x /= R.scale.x;
    b.y /= R.scale.y;
    b.z /= R.scale.z;
    b.lerp(a, w).toArray(mp, 0);
    for (let i = 0, n = this.on.length; i < n; i++) {
      const o = i * 4,
        e = i * 3,
        p = F.parent[i];
      q.fromArray(mq, o).premultiply(T);
      if (w < 1) {
        r.fromArray(W, o).premultiply(back);
        q.copy(r.slerp(q, w));
      }
      q.toArray(mq, o);
      if (p >= 0)
        b.set(F.pos[e] * s, F.pos[e + 1] * s, F.pos[e + 2] * s)
          .applyQuaternion(r.fromArray(mq, p * 4))
          .add(c.fromArray(mp, p * 3))
          .toArray(mp, e);
    }
  }
  /** Which way his chest looks: 1 up, -1 down. */
  get up() {
    q.fromArray(this.doll.q, CHEST * 4);
    return b.set(0, 1, 0).applyQuaternion(q).y;
  }
  /** Gives the body back as it was before. */
  end() {
    if (this.stage === 3) return;
    const g = this.rig;
    this.stage = 3;
    g.asleep = false;
    g.limp = null;
    g.girth = this.girth;
    this.who.root.scale.set(this.S * this.wide, this.S, this.S * this.wide);
    g.loose = false;
  }
}
const d4 = new THREE.Quaternion(),
  d5 = new THREE.Quaternion();
