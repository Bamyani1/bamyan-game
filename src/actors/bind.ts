import * as THREE from 'three';
import { link } from '../combat/view/link';
import type { Game, V3 } from '../core/types';
import type { Hero } from './player';
import type { Rig } from './rig';
/** He winds a strip of cloth round his left forearm and pulls it tight. Only the upper body: he may stand, crouch or walk meanwhile. */
export interface Bind {
  /** 0..1 */ readonly k: number;
  /** true: it is on; false: broken off */ readonly done: Promise<boolean>;
  /** breaks it off at any moment: his arms sink, the cloth is gone */ stop(): void;
  /** takes the cloth off again */ clear(): void;
}
/** parts of the whole: arms up, winding, pulling tight; the rest is the way down */ const UP = 0.13,
  WIND = 0.76,
  TIGHT = 0.9,
  TURNS = 3.25,
  /** how often his hand goes round: fewer than the cloth, or it looks hurried */ HAND = 2.25,
  /** metres: the cloth, how thick the arm is with its sleeve, how far his hand goes round it */ WIDE = 0.044,
  THICK = 0.049,
  ROUND = 0.105,
  STEPS = 104,
  /** points across the cloth: it lies in folds */ ACROSS = 5,
  TAIL = 14,
  /** along the forearm, elbow 0 to wrist 1: here it begins and ends */ FROM = 0.72,
  TO = 0.42,
  SINK = 0.3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  q = new THREE.Quaternion(),
  M = new THREE.Matrix4(),
  AHEAD = V(0, 0, 1);
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));

/** The cloth: the turns on his arm, and the loose end up to his right hand. */
class Cloth {
  readonly on = new THREE.Group();
  readonly loose: THREE.Mesh;
  private turns: THREE.Mesh;
  private long = 0.2;
  constructor(
    private g: Game,
    private r: Rig,
  ) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
      P: number[] = [],
      I: number[] = [],
      C: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS,
        w = k * TURNS * Math.PI * 2,
        /* both ends are tucked in */ end = ease(Math.min(k, 1 - k) * 22);
      for (let j = 0; j < ACROSS; j++) {
        const s = j / (ACROSS - 1) - 0.5,
          fold = Math.sin(s * 17 + Math.sin(w * 1.3) * 1.6) * 0.5 + Math.sin(s * 9 - w * 0.8) * 0.5,
          /* each turn lies on the one before; its edges hug the arm */ t =
            THICK * (0.94 + 0.06 * end) + 0.0016 * k * TURNS + 0.0013 * fold - 0.0022 * (s * 2) ** 4,
          dirt = (0.36 + 0.05 * fold - 0.07 * (s * 2) ** 4 + 0.02 * Math.sin(w * 3.1)) * (0.9 + 0.1 * end);
        P.push(FROM + (TO - FROM) * k, s * WIDE * (0.45 + 0.55 * end) + 0.003 * Math.sin(w * 1.1), Math.cos(w) * t, Math.sin(w) * t);
        C.push(dirt, dirt * 0.91, dirt * 0.76);
        if (i && j) {
          const n = i * ACROSS + j;
          I.push(n - ACROSS - 1, n - ACROSS, n - 1, n - 1, n - ACROSS, n);
        }
      }
    }
    /* [part of the forearm, metres beside it, across, across]: laid out in `lay`, when the length of his arm is known */ this.plan = P;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((STEPS + 1) * ACROSS * 3), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setIndex(I);
    geo.userData.wound = true;
    this.turns = new THREE.Mesh(geo, m);
    const tail = new THREE.BufferGeometry(),
      J: number[] = [];
    tail.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((TAIL + 1) * 6), 3));
    for (let i = 1; i <= TAIL; i++) J.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    tail.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        new Float32Array((TAIL + 1) * 6).map((_, i) => [0.36, 0.33, 0.27][i % 3]),
        3,
      ),
    );
    tail.setIndex(J);
    this.loose = new THREE.Mesh(tail, m);
    this.on.add(this.turns);
    for (const o of [this.turns, this.loose]) {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      g.engine.adopt(o);
    }
    this.lay();
    this.wound(0);
    r.root.add(this.on, this.loose);
    g.engine.before.push(this.frame);
  }
  private plan: number[];
  private lay() {
    const { r } = this,
      B = r.def.bones,
      P = this.turns.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.long = B[r.key.L_Hand].pos.length() * r.bs;
    for (let i = 0; i < P.count; i++) {
      const j = i * 4,
        p = this.plan;
      P.setXYZ(i, p[j] * this.long + p[j + 1], p[j + 2], p[j + 3]);
    }
    P.needsUpdate = true;
    this.turns.geometry.computeVertexNormals();
  }
  /** 0..1 of it lies round his arm. */
  wound(k: number) {
    this.turns.geometry.setDrawRange(0, Math.round(clamp(k) * STEPS) * (ACROSS - 1) * 6);
  }
  /** Goes with the bones of his arm, whoever poses him. */
  private frame = () => {
    const { r, on } = this;
    this.on.visible = link.cam.into < 0.5;
    r.local('L_Forearm', a);
    r.local('L_Hand', b).sub(a).normalize();
    c.copy(AHEAD).applyQuaternion(q.fromArray(r.mq, r.key.L_Forearm * 4));
    c.addScaledVector(b, -c.dot(b)).normalize();
    M.makeBasis(b, c, d.crossVectors(b, c));
    on.position.copy(a);
    on.quaternion.setFromRotationMatrix(M);
  };
  /** From where the last turn ends to his right hand, and hanging out of it: less and less. */
  hang(k: number, swing: number) {
    const { r, on } = this,
      P = this.loose.geometry.getAttribute('position') as THREE.BufferAttribute,
      w = clamp(k) * TURNS * Math.PI * 2,
      at = (FROM + (TO - FROM) * clamp(k)) * this.long;
    this.frame();
    const end = V(at, Math.cos(w) * THICK, Math.sin(w) * THICK)
        .applyQuaternion(on.quaternion)
        .add(on.position),
      hand = r.palm(1, V()),
      along = V(1, 0, 0).applyQuaternion(on.quaternion),
      half = TAIL / 2,
      free = 0.34 * (1 - 0.8 * clamp(k));
    for (let i = 0; i <= TAIL; i++) {
      const s = i / half;
      if (s <= 1) {
        a.lerpVectors(end, hand, s);
        a.y -= 0.03 * Math.sin(Math.PI * s);
      } else a.copy(hand).add(b.set(0.03 * Math.sin(swing + s * 2) * (s - 1), -free * (s - 1), 0.02 * Math.sin(swing * 0.7 + s * 3) * (s - 1)));
      /* bunched up in his fist */ b.copy(along).multiplyScalar(WIDE * 0.5 * (0.35 + 0.65 * Math.min(1, Math.abs(s - 1) * 1.6)));
      P.setXYZ(i * 2, a.x - b.x, a.y - b.y, a.z - b.z);
      P.setXYZ(i * 2 + 1, a.x + b.x, a.y + b.y, a.z + b.z);
    }
    P.needsUpdate = true;
    this.loose.geometry.computeVertexNormals();
  }
  off() {
    const E = this.g.engine;
    E.before = E.before.filter((f) => f !== this.frame);
    this.on.removeFromParent();
    this.loose.removeFromParent();
    this.turns.geometry.dispose();
    this.loose.geometry.dispose();
  }
}

const worn = new WeakMap<Hero, Cloth>(),
  now = new WeakMap<Hero, Binding>();
class Binding implements Bind {
  k = 0;
  readonly done: Promise<boolean>;
  private tell!: (ok: boolean) => void;
  private g: Game;
  private t = 0;
  private w = 0;
  private sunk = 0;
  private over = false;
  private told = false;
  private cloth: Cloth;
  private pose0: Hero['pose'];
  private posed0: Hero['posed'];
  private lent: boolean;
  private seen: number;
  private subs: (() => void)[] = [];
  private from = [V(), V()];
  constructor(
    private who: Hero,
    private secs: number,
  ) {
    const g = (this.g = (who as unknown as { g: Game }).g),
      r = who.rig!;
    this.done = new Promise((f) => (this.tell = f));
    this.seen = g.time;
    this.cloth = new Cloth(g, r);
    this.pose0 = who.pose;
    this.posed0 = who.posed;
    this.lent = who.lent;
    who.pose = this.pose;
    who.posed = this.posed;
    who.lent = true;
    for (const i of [0, 1]) r.palm(i, this.from[i]);
    for (const e of ['mission:fail', 'mission:start', 'player:dead'] as const) this.subs.push(g.on(e, () => this.stop()));
    this.watch();
  }
  /** He is not posed any more, in a car or far away: then it is over as well. */
  private watch() {
    const look = () => {
      if (this.over) return;
      if (this.g.time - this.seen > 0.5 || this.who.pose !== this.pose) this.end(false);
      else setTimeout(look, 200);
    };
    setTimeout(look, 200);
  }
  private pose = (r: Rig, dt: number) => {
    this.pose0?.(r, dt);
    if (this.over) return;
    this.seen = this.g.time;
    const P = this.who;
    if (!this.sunk && (P.state === 'dead' || (P as unknown as { down: number }).down > 0 || P.vehicle)) this.stop();
    this.t += dt;
    if (!this.sunk) this.k = clamp(this.t / this.secs);
    const k = this.k,
      wind = ease((k - UP) / (WIND - UP)) * 0.35 + clamp((k - UP) / (WIND - UP)) * 0.65,
      pull = ease((k - WIND) / 0.07) * (1 - ease((k - TIGHT) / 0.08));
    if (this.sunk) {
      this.sunk += dt;
      this.w = Math.max(0, this.w - dt / SINK);
      if (!this.w) return this.end(false);
    } else this.w = Math.min(clamp((k * this.secs) / 0.32), clamp(((1 - k) * this.secs) / SINK));
    const w = ease(this.w),
      [L, R] = r.palms;
    /* the left arm lies before his belly */ r.local('Spine2', a);
    L.p.set(a.x - 0.03, a.y - 0.13 + 0.015 * pull, a.z + 0.33);
    L.f.set(-0.86, 0.12, 0.42).normalize();
    L.n.set(-0.05, -0.75, -0.6).normalize();
    L.elbow = this.left;
    L.grip = 0.35 + 0.5 * pull;
    /* the right hand goes round it, over the top and away from him, back below */ const el = r.local('L_Forearm', b),
      ax = r.local('L_Hand', c).sub(el),
      turn = wind * HAND * Math.PI * 2 + 0.6,
      at = FROM + (TO - FROM) * wind;
    R.p.copy(el).addScaledVector(ax, at);
    R.p.y += Math.cos(turn) * ROUND + 0.015;
    R.p.z += Math.sin(turn) * ROUND + 0.035;
    R.p.x -= 0.045;
    R.p.add(d.set(-0.1, -0.05, 0.09).multiplyScalar(pull));
    R.f.set(0.72, 0.1 - 0.25 * Math.cos(turn), 0.5).normalize();
    R.n.set(0.15, -0.7 - 0.25 * Math.cos(turn), -0.45 - 0.3 * Math.sin(turn)).normalize();
    R.grip = 0.75;
    R.elbow = undefined;
    for (const i of [0, 1]) {
      const o = r.palms[i];
      if (this.t < 0.35 && !this.sunk) o.p.lerpVectors(this.from[i], a.copy(o.p), ease(this.t / 0.35));
      o.w = o.dir = w;
    }
    r.busy = Math.max(r.busy, 0.9 * w);
    r.bend = Math.max(r.bend, (0.1 + 0.03 * pull) * w);
    /* his eyes are on it */ r.lookPitch += (-0.55 - r.lookPitch) * w * 0.85;
    r.lookYaw += (0.12 - r.lookYaw) * w * 0.85;
    this.cloth.wound(wind);
    if (k >= 1) this.end(true);
  };
  private left = V(0.75, -0.6, -0.25);
  private posed = (r: Rig) => {
    this.posed0?.(r);
    if (this.over) return;
    const { loose } = this.cloth;
    loose.visible = !this.sunk && this.k < TIGHT && this.t > 0.12 && link.cam.into < 0.5;
    if (loose.visible) this.cloth.hang((this.k - UP) / (WIND - UP), this.t * 7);
  };
  stop() {
    /* it is on already: only his arms still sink */ if (this.over || this.sunk || this.k >= TIGHT) return;
    this.sunk = 1e-3;
    this.cloth.wound(0);
    this.cloth.on.removeFromParent();
    this.cloth.loose.visible = false;
    this.say(false);
  }
  clear() {
    this.stop();
    unbind(this.who);
  }
  private say(ok: boolean) {
    if (this.told) return;
    this.told = true;
    this.tell(ok);
  }
  private end(ok: boolean) {
    if (this.over) return;
    this.over = true;
    this.subs.forEach((f) => f());
    const P = this.who,
      r = P.rig;
    if (P.pose === this.pose) {
      P.pose = this.pose0;
      if (r && !this.pose0) {
        for (const o of r.palms) {
          o.w = o.dir = 0;
          o.elbow = undefined;
        }
        r.bend = 0;
      }
    }
    if (P.posed === this.posed) P.posed = this.posed0;
    P.lent = this.lent;
    if (now.get(P) === this) now.delete(P);
    if (ok) {
      /* it stays on his arm, in place of an older one */ unbind(P);
      worn.set(P, this.cloth);
      this.cloth.wound(1);
      this.cloth.loose.removeFromParent();
    } else this.cloth.off();
    this.say(ok);
  }
}
/** Takes the cloth off his arm, for a new start of a mission. */
export function unbind(who: Hero) {
  worn.get(who)?.off();
  worn.delete(who);
}
/** Begins to bind his arm. His hands have to be free: no gun, no load. The same again while it runs gives the one that runs. */
export function bind(who: Hero, secs = 3): Bind {
  const was = now.get(who);
  if (was) return was;
  if (!who.rig) return { k: 0, done: Promise.resolve(false), stop() {}, clear() {} };
  const n = new Binding(who, secs);
  now.set(who, n);
  return n;
}
