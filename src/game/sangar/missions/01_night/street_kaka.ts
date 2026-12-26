import * as THREE from 'three';
import { reaching } from '../../../../actors/grasp';
import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import type { Palm, Rig } from '../../../../actors/rig';
import { Steps, steps } from '../../../../actors/steps';
import { as } from '../../../../actors/cast';
import { gunModel } from '../../../../combat/models';
import type { Run } from '../../../run';
import { clamp, ease, Hands } from '../../../life/hands';
import { canvasTex, mats, mesh, once, std } from '../../../life/things';
import { V } from '../../noise';
import { K } from '../../words';
import { on } from './night';
import { KAKA_AT } from './place';
/** Kaka Qurban under a beam before the burning house: Jan lifts it, he crawls out on his belly, sits up and takes his father's rifle out of its cloth. Nothing here takes the player's controls. */
const LONG = 3.6,
  /** from the end that rests on the step of the shop to his back, and to Jan's hands */ BACK = 1.8,
  GRIP = 2.75,
  /** height of that end, and how steep the beam lies: on his back, lifted, on the ground */ REST = 0.37,
  LIES = 0,
  UP = 0.215,
  DOWN = -0.078,
  /** how far he crawls, and how fast */ CLEAR = 1.9,
  CRAWL = 0.62,
  /** seconds from his belly up to sitting */ SIT = 1.2;
const burnt = once(() => std(0x17120f, 1)),
  /** an old shawl, dark, with two pale stripes along each edge */ rag = once(() =>
    std(0xffffff, 1, {
      side: THREE.DoubleSide,
      map: canvasTex(128, 256, (x) => {
        x.fillStyle = '#37393d';
        x.fillRect(0, 0, 128, 256);
        for (let i = 0; i < 256; i += 2) {
          x.fillStyle = i % 4 ? 'rgba(255,245,225,0.05)' : 'rgba(0,0,0,0.12)';
          x.fillRect(0, i, 128, 1);
        }
        x.fillStyle = '#9c8b6c';
        for (const [at, w] of [
          [8, 5],
          [18, 2],
        ])
          for (const q of [at, 128 - at - w]) x.fillRect(q, 0, w, 256);
        for (const q of [10, 20, 234, 244]) x.fillRect(0, q, 128, 3);
      }),
    }),
  );
/** A squared roof beam, its far end burnt, and what came down with it. Origin at the end on the step, the beam along +x. */
function timber() {
  const o = new THREE.Group(),
    M = mats(),
    piece = (x0: number, x1: number, w: number) => {
      const g = new THREE.BoxGeometry(x1 - x0, w, w * 1.1, 6, 1, 1).translate((x0 + x1) / 2, 0, 0),
        p = g.attributes.position;
      /* hewn with an axe, not sawn */ for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + 0.09 * Math.sin(p.getX(i) * 7.3 + p.getZ(i) * 21)));
      g.computeVertexNormals();
      return g;
    };
  mesh(piece(0, 2.5, 0.17), M.wood, 0, 0, 0, o);
  mesh(piece(2.5, LONG, 0.15), burnt(), 0, 0, 0, o);
  return o;
}
function rubble(m: Run) {
  const o = new THREE.Group(),
    M = mats(),
    s = Math.sin(KAKA_AT.yaw),
    c = Math.cos(KAKA_AT.yaw);
  /* poles of the same roof, lumps of its clay: so far to his left, so far ahead */ for (const [l, f, turn, r, len] of [
    [-0.9, -1.1, 0.4, 0.035, 2.2],
    [0.7, -1.3, -0.5, 0.03, 1.9],
    [1.7, -0.7, 1.9, 0.04, 1.6],
    [-1.6, -0.5, 1.2, 0.03, 1.3],
  ]) {
    const q = mesh(new THREE.CylinderGeometry(r * 0.8, r, len, 7).rotateZ(Math.PI / 2), l > 0 ? burnt() : M.wood, 0, 0, 0, o);
    q.position.copy(on(m, { x: KAKA_AT.x + c * l + s * f, z: KAKA_AT.z - s * l + c * f }, r));
    q.rotation.y = KAKA_AT.yaw + turn;
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      d = 0.9 + ((i * 37) % 10) * 0.11,
      f = -0.5 - Math.abs(Math.cos(a)) * d,
      l = Math.sin(a) * d * 1.3,
      r = 0.05 + ((i * 53) % 7) * 0.014,
      q = mesh(new THREE.IcosahedronGeometry(r, 0), M.clay, 0, 0, 0, o);
    q.position.copy(on(m, { x: KAKA_AT.x + c * l + s * f, z: KAKA_AT.z - s * l + c * f }, r * 0.45));
    q.rotation.set(a, a * 2, 0);
    q.scale.y = 0.7;
  }
  return o;
}
const NU = 12,
  NV = 16,
  p0 = V(0, 0, 0),
  p1 = V(0, 0, 0),
  p2 = V(0, 0, 0),
  dir = V(0, 0, 0),
  flat = V(0, 0, 0),
  side = V(0, 0, 0),
  up = V(0, 0, 0),
  Y = V(0, 1, 0),
  M4 = new THREE.Matrix4(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion();
/** The cloth round the rifle: wound about it, open over his hands, on the ground. All in the space of his body. */
class Cloth {
  o: THREE.Mesh;
  private g = new THREE.PlaneGeometry(1, 1, NU, NV);
  constructor() {
    this.o = mesh(this.g, rag());
    this.o.frustumCulled = false;
  }
  /** `open` 0..1 from the muzzle to the butt, `fall` 0..1 from his hands to the ground. */
  shape(gun: THREE.Object3D, open: number, fall: number) {
    const p = this.g.attributes.position;
    dir.set(0, 0, 1).applyQuaternion(gun.quaternion);
    flat.set(-dir.z, 0, dir.x).normalize();
    for (let j = 0, n = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++, n++) {
        const u = (i / NU) * 2 - 1,
          v = j / NV,
          z = -0.42 + v * 1.3,
          /* the butt hangs lower than the barrel */ thick = 1 - clamp((z + 0.35) / 0.5),
          mid = 0.05 - 0.11 * thick,
          half = 0.064 + 0.044 * thick,
          fold = Math.sin(v * 23 + u * 5) * 0.5 + Math.sin(v * 9 - u * 11) * 0.5,
          a = u * Math.PI * 1.12,
          tight = 1 + 0.1 * fold;
        p0.set(Math.sin(a) * 0.042 * tight, mid - Math.cos(a) * half * tight, z)
          .applyQuaternion(gun.quaternion)
          .add(gun.position);
        const s = Math.abs(u) * 0.3,
          out = Math.min(s, 0.08) + fold * 0.012,
          k = ease(open * 1.7 - (1 - v) * 0.7);
        p1.set(0, mid - half, z)
          .applyQuaternion(gun.quaternion)
          .add(gun.position)
          .addScaledVector(flat, Math.sign(u) * out);
        p1.y -= Math.max(0, s - 0.08) + 0.02 * Math.abs(fold);
        p0.lerp(p1, k);
        /* dropped, not spread out */ p1.set(
          -0.14 + (v - 0.5) * 0.55 + u * 0.09 + Math.sin(v * 15 + u * 2) * 0.035,
          0.014 + 0.085 * (1 - 0.7 * u * u) * (0.5 + 0.5 * Math.sin(v * 21 + u * 4)) * (1 - 0.6 * Math.abs(v * 2 - 1)) + 0.012 * Math.abs(fold),
          0.6 + u * 0.17 + Math.sin(v * 11) * 0.05,
        );
        p0.lerp(p1, ease(fall * 1.5 - Math.abs(u) * 0.3 - v * 0.2));
        p.setXYZ(n, p0.x, p0.y, p0.z);
      }
    p.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}
/** The rifle lies this way: `d` along the barrel, `at` the point of it that his right hand holds, `HELD` metres before the grip. */
const HELD = 0.42;
function lay(o: THREE.Object3D, at: THREE.Vector3, q: THREE.Quaternion) {
  o.quaternion.copy(q);
  o.position.copy(at).addScaledVector(dir.set(0, 0, 1).applyQuaternion(q), -HELD);
}
const turn = (x: number, y: number, z: number, out: THREE.Quaternion) => {
  dir.set(x, y, z).normalize();
  side.crossVectors(Y, dir).normalize();
  up.crossVectors(dir, side);
  return out.setFromRotationMatrix(M4.makeBasis(side, up, dir));
};
/** Behind his right hip under the coat, and across his knees. */
const COAT = turn(-0.12, 0.16, -0.98, new THREE.Quaternion()),
  KNEES = turn(-0.99, 0.05, 0.1, new THREE.Quaternion());
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)),
  under = (q: Palm, p: THREE.Vector3, w: number, x: number) => {
    q.p.copy(p);
    q.f.set(x * 0.25, 0.1, 1).normalize();
    q.n.set(0, 1, 0);
    q.dir = 1;
    q.grip = 0.62;
    q.w = w;
  };
export class Kaka {
  h: Person;
  /** the rifle in his hands, once he has it out */ gun: THREE.Object3D | null = null;
  /** the beam is up, he is out from under it, the rifle lies open in his hands */ stage: 'under' | 'out' | 'sits' | 'offers' | 'empty' = 'under';
  private beam = timber();
  private slope = LIES;
  private drop = 0;
  private way = 0;
  private v = 0;
  private t = 0;
  private gone = 0;
  private cloth = new Cloth();
  private lifting = false;
  constructor(private m: Run) {
    const g = m.g,
      role = as('kaka'),
      y = g.world.floorAt(KAKA_AT.x, KAKA_AT.z),
      h = (this.h = m.person('kaka', role.model, K, { ...KAKA_AT, y }, { look: role.look }) as unknown as Person),
      stuff = rubble(m);
    this.beam.position.copy(on(m, this.along(0), 0));
    this.beam.position.y = y + REST;
    this.beam.rotation.order = 'YXZ';
    for (const o of [this.beam, stuff]) {
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
    }
    m.after(() => {
      this.cloth.o.removeFromParent();
      if (this.nearer) (g.player as unknown as Hero).camera.frame.tight = 1;
    });
    void steps(g).then((s) => (this.store = s));
    void gunModel(g, 'enfield').then((q) => {
      g.engine.adopt(q.o);
      this.rifle = q.o;
    });
    h.act = (r, dt) => this.pose(r, dt);
    /* he looks ahead of him, not up at whoever comes from behind the beam */ h.look = null;
    m.each((dt) => this.update(dt), true);
  }
  private store: Awaited<ReturnType<typeof steps>> = null;
  private rifle: THREE.Object3D | null = null;
  /** A place under the beam, metres from its end on the step. */
  private along(d: number, ahead = 0) {
    const s = Math.sin(KAKA_AT.yaw),
      c = Math.cos(KAKA_AT.yaw),
      l = d - BACK;
    return { x: KAKA_AT.x + c * l + s * ahead, z: KAKA_AT.z - s * l + c * ahead };
  }
  /** Where the marker stands, and where the key works. */
  get spot() {
    const p = this.h.position;
    return V(p.x, p.y + 0.5, p.z);
  }
  /** Jan takes the free end; he can look round meanwhile and walks on when it is done. */
  async lift() {
    const m = this.m,
      g = m.g,
      P = g.player as unknown as Hero,
      hands = new Hands(),
      to = this.along(GRIP, 0.42),
      yaw = KAKA_AT.yaw + Math.PI,
      grip = [V(0, 0, 0), V(0, 0, 0)],
      f = V(0, 0.15, 1).normalize(),
      n = V(0, 1, 0);
    let holds = false,
      t = 0;
    P.crouching = false;
    P.guide = { ...to, yaw, hand: null, side: 0 };
    const pose = (r: Rig, dt: number) => {
        if (holds)
          for (const i of [0, 1]) {
            /* he faces the beam: his left hand is at its near end */ const d = GRIP + (i ? 0.2 : -0.2);
            grip[i].set(d, -0.085, 0).applyEuler(this.beam.rotation).add(this.beam.position);
            hands.world(i, grip[i], { f, n, grip: 0.7 });
          }
        /* from the knees, not from the back */ if (holds) hands.crouch(1 - 0.75 * clamp(this.slope / UP));
        hands.apply(r, dt);
      },
      off = () => {
        if (P.pose === pose) P.pose = null;
        P.guide = null;
      };
    P.pose = pose;
    m.after(off, true);
    try {
      await m.until((dt) => (t += dt) > 1.4 || (Math.hypot(P.position.x - to.x, P.position.z - to.z) < 0.12 && t > 0.25));
      holds = true;
      await m.wait(0.3);
      this.lifting = true;
      g.audio.play('beam_lift', { pos: this.beam.position });
      await m.until(() => this.slope > UP * 0.75);
      this.stage = 'out';
      t = 0;
      await m.until((dt) => (t += dt) > 5 || this.way > 1.2);
      holds = this.lifting = false;
      P.guide = null;
      this.drop = 0.01;
      await m.wait(0.35);
    } finally {
      off();
    }
    this.face();
  }
  /** Jan turns to the old man, and the view with him; a step or the mouse ends it at once. */
  private face() {
    const g = this.m.g,
      P = g.player as unknown as Hero,
      c = P.camera,
      s = Math.sin(KAKA_AT.yaw),
      z = Math.cos(KAKA_AT.yaw),
      /* where the old man will sit */ to = { x: KAKA_AT.x + s * CLEAR, z: KAKA_AT.z + z * CLEAR },
      yaw = Math.atan2(to.x - P.position.x, to.z - P.position.z),
      guide = { x: P.position.x, z: P.position.z, yaw, hand: null, side: 0 };
    let t = 0,
      over = false;
    const end = () => {
      over = true;
      if (P.guide === guide) P.guide = null;
    };
    this.m.after(end, true);
    this.m.each((dt) => {
      if (over) return;
      const I = g.input;
      if ((t += dt) > 1.6 || Math.hypot(I.move.x, I.move.y) > 0.3 || Math.abs(I.mouse.dx) + Math.abs(I.mouse.dy) > 6) return end();
      P.guide = guide;
      const k = 1 - Math.exp(-3.2 * Math.min(1, t * 2) * dt);
      /* he sits at the side of the picture, not behind Jan */ c.yaw += wrap(yaw + 0.4 - c.yaw) * k;
      c.pitch += (-0.24 - c.pitch) * k;
    });
  }
  /** While the rifle goes over, the view comes nearer and round to the side: his back would hide both their hands. The mouse ends it. */
  private side = 0;
  private nearer = false;
  private aside(dt: number) {
    const g = this.m.g,
      P = g.player as unknown as Hero,
      c = P.camera,
      M = g.input.mouse,
      d = wrap(c.yaw - Math.atan2(this.h.position.x - P.position.x, this.h.position.z - P.position.z));
    /* afterwards the fists in the lane need this frame */ if (this.nearer) {
      const to = Math.abs(this.side) === 1 ? 0.68 : 1;
      c.frame.tight += (to - c.frame.tight) * (1 - Math.exp(-5 * dt));
      if (to === 1 && c.frame.tight > 0.99) {
        c.frame.tight = 1;
        this.nearer = false;
      }
    }
    if (!this.side) {
      if (this.stage === 'offers' && reaching(P)) {
        this.side = d < 0 ? -1 : 1;
        this.nearer = true;
      }
      return;
    }
    /* broken off: the next try turns the view again */ if (this.stage === 'offers' && !reaching(P)) this.side = 0;
    else if (this.gone > 0.95 || Math.abs(M.dx) + Math.abs(M.dy) > 6) this.side = 2;
    if (Math.abs(this.side) !== 1) return;
    const k = 1 - Math.exp(-5 * dt);
    c.yaw += wrap(this.side * 0.72 - d) * k;
    c.pitch += (-0.2 - c.pitch) * k;
  }
  private update(dt: number) {
    this.aside(dt);
    /* the beam */ const b = this.beam;
    if (this.lifting) this.slope += (UP - this.slope) * (1 - Math.exp(-4.2 * dt));
    else if (this.drop) {
      const was = this.slope;
      this.drop += dt * 4.6;
      this.slope = Math.max(DOWN, was - this.drop * dt);
      if (this.slope === DOWN && was > DOWN) this.m.g.audio.play('beam_fall', { pos: b.position });
    }
    b.rotation.set(0, KAKA_AT.yaw, this.slope);
    /* his way out */ const h = this.h;
    if (this.stage === 'out') {
      const left = CLEAR - this.way;
      this.v += (Math.min(CRAWL, 0.15 + left * 2.2) - this.v) * (1 - Math.exp(-5 * dt));
      this.way = Math.min(CLEAR, this.way + this.v * dt);
      h.position.x = KAKA_AT.x + Math.sin(KAKA_AT.yaw) * this.way;
      h.position.z = KAKA_AT.z + Math.cos(KAKA_AT.yaw) * this.way;
      h.position.y = this.m.g.world.floorAt(h.position.x, h.position.z);
      if (left < 0.02) {
        this.stage = 'sits';
        this.t = 0;
        void h.rig?.play('sit_ground', { loop: true, fade: SIT });
        h.faceTo(this.m.g.player.position);
      }
    } else if (this.stage !== 'under') this.t += dt;
  }
  /** Seconds until the rifle lies open in his hands. */ private static readonly TIMES = { reach: SIT + 0.5, out: SIT + 1.5, open: SIT + 2.9 };
  /** The rifle has gone over to Jan. */
  give() {
    const o = this.gun;
    this.stage = 'empty';
    this.gun = null;
    return o;
  }
  /** He gets up, leaves the cloth where it lies, and walks. */
  async leave(way: readonly (readonly [number, number])[]) {
    const { h } = this;
    h.act = null;
    if (h.rig) h.rig.palms[0].w = h.rig.palms[1].w = h.rig.bend = 0;
    h.look = null;
    h.faceTo(null);
    if (this.cloth.o.parent) this.m.g.scene.attach(this.cloth.o);
    await h.play(null);
    for (const [x, z] of way) if (!(await this.m.guard(h.walkTo(x, z, { stop: 1.2 })))) return;
  }
  private pose(r: Rig, dt: number) {
    const h = this.h;
    if (this.stage === 'under' || this.stage === 'out') {
      if (!this.store) return;
      if (!r.steps) {
        r.steps = new Steps(this.store);
        r.steps.crawl(true);
        r.foresee = (A) =>
          Steps.times.forEach((t, i) => {
            A[i * 3] = h.position.x + Math.sin(h.yaw) * this.v * t;
            A[i * 3 + 1] = h.position.z + Math.cos(h.yaw) * this.v * t;
            A[i * 3 + 2] = h.yaw;
          });
      }
      r.stepping = true;
      r.ikOn = 0;
      return;
    }
    /* from his belly straight up to sitting, not by way of standing */ r.stepping = !(h.sat ||= this.t > SIT + 0.1);
    this.unwrap(r, dt);
  }
  private unwrap(r: Rig, dt: number) {
    const T = Kaka.TIMES,
      t = this.t,
      [L, R] = r.palms;
    if (this.stage === 'empty') {
      /* he holds on until Jan has it, his hands stay open a moment, then sink */ this.gone += dt;
      R.w = L.w = clamp(1.6 - this.gone);
      R.grip = L.grip = 0.62 - 0.5 * ease((this.gone - 0.28) / 0.25);
      r.bend *= Math.exp(-2 * dt);
      return;
    }
    if (t < SIT || !this.rifle) return;
    const o = this.rifle;
    if (!this.gun) {
      this.gun = o;
      this.h.root.add(o, this.cloth.o);
      this.m.g.engine.adopt(this.cloth.o);
      this.m.g.audio.play('cloth_gun', { pos: this.h.position });
    }
    const out = ease((t - T.reach) / (T.out - T.reach)),
      open = clamp((t - T.out) / (T.open - T.out)),
      fall = clamp((t - T.open + 0.25) / 0.7),
      gives = ease((t - T.open - 0.2) / 0.7);
    r.local('Spine2', p2);
    /* out from under the coat, over his knees, up to Jan */ p0.set(-0.3, 0.4, 0.04);
    p1.set(-0.24, p2.y - 0.2, p2.z + 0.33);
    p0.lerp(p1, out);
    p0.y += Math.sin(out * Math.PI) * 0.12;
    p1.set(-0.22, p2.y + 0.16, p2.z + 0.47);
    p0.lerp(p1, gives);
    qa.copy(COAT).slerp(qb.copy(KNEES), out);
    lay(o, p0, qa);
    const w = clamp((t - SIT) / 0.4);
    /* held out he has it by the middle: both ends are free for Jan's hands */ p0.addScaledVector(dir.set(0, 0, 1).applyQuaternion(qa), -0.13 * gives);
    p0.y -= 0.035;
    under(R, p0, w, -1);
    /* the left hand strokes the cloth back from the middle to the butt, then goes under it */ const strokes = ease(open * 1.15),
      z = 0.24 - 0.5 * strokes * (1 - gives) - 0.15 * gives,
      above = Math.sin(clamp(open * 1.1) * Math.PI);
    p1.set(0, -0.045 + 0.13 * above, z)
      .applyQuaternion(o.quaternion)
      .add(o.position);
    under(L, p1, ease((t - T.reach - 0.35) / 0.5), 1);
    L.n.set(0, 1 - 1.9 * above, -0.25 * above).normalize();
    r.bend = 0.1 + 0.08 * gives;
    this.cloth.shape(o, open, fall);
    if (t > T.open + 0.9 && this.stage === 'sits') this.stage = 'offers';
  }
}
