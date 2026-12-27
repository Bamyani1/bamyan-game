import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { V3, Vehicle } from '../../../../core/types';
import { Hands } from '../../../life/hands';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { chest, wrapped } from './lid';
import { ROAD } from './place';
/** The truck with the last crate: on its way along the valley, and Arman at its tail. */
const { sin, min, max, PI } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
type Body = Vehicle & {
  dust: number;
  pose(x: number, z: number, yaw: number, p: V3, q: THREE.Quaternion, y?: number): void;
  setKin(on: boolean): void;
  prev(): void;
  kinMove(p: V3, q: THREE.Quaternion, v: number, steer: number): void;
};
/** in the truck, metres from its middle: the floor of the bed, its end, and where his feet stand below it */ export const BED = 1.25,
  TAIL = -3.55;
const STEP = 0.42,
  /** m/s: far away */ FAST = 17;
const a = V(0, 0, 0),
  q = new THREE.Quaternion();
/** This truck without its tailgate: they have taken it off to load. */
function gate(v: Vehicle) {
  v.root.traverse((o) => {
    const m = o as THREE.Mesh,
      I = m.geometry?.index,
      P = m.geometry?.getAttribute('position');
    if (!m.isMesh || !I || o.position.lengthSq() > 0.01) return;
    const keep: number[] = [];
    for (let i = 0; i < I.count; i += 3) {
      const k = [I.getX(i), I.getX(i + 1), I.getX(i + 2)];
      if (!k.every((j) => P.getZ(j) < -3.36 && P.getY(j) > 1.2 && P.getY(j) < 2.12 && Math.abs(P.getX(j)) < 1.32)) keep.push(...k);
    }
    if (keep.length === I.count) return;
    const g = m.geometry.clone();
    g.setIndex(keep);
    m.geometry = g;
  });
}
/** It stands on the flat shelf north of the field path, where the side of the hill does not tip it over. */ const WAY = [
  [-2673, -1.8],
  [-2665, -2],
  [-2656.5, -4.2],
  [-2653.5, -11.5],
  [-2651.5, -23],
];
export class Lorry {
  readonly v: Body;
  readonly box: ReturnType<typeof chest>;
  road: THREE.CatmullRomCurve3;
  long: number;
  /** metres along its road, m/s, and what it wants to go */ s = 0;
  speed = 0;
  want = 0;
  /** 0..1 a jolt of the bed, dies away by itself */ jolt = 0;
  private hop = 0;
  private hopV = 0;
  constructor(private m: Run) {
    const g = m.g,
      end = ROAD.at(-1)!,
      /* it rounds the bend in a wide arc, then the long way through the valley */ p = [
        ...WAY,
        ...[0.035, 0.12, 0.4, 1].map((k) => [WAY[4][0] + (end.x - WAY[4][0]) * k + (k < 0.1 ? 2 : 0), WAY[4][1] + (end.z - WAY[4][1]) * k]),
      ].map(([x, z]) => V(x, 0, z));
    this.road = new THREE.CatmullRomCurve3(p, false, 'centripetal');
    this.road.arcLengthDivisions = 1500;
    this.long = this.road.getLength();
    this.s = 8;
    const at = this.at(this.s);
    this.v = m.car(
      'truck3',
      'truck',
      { x: at.x, z: at.z, y: g.world.floorAt(at.x, at.z), yaw: at.yaw },
      { color: 0x4b4f3f, locked: true, health: 1e6 },
    ) as Body;
    gate(this.v);
    this.v.dust = 0.8;
    this.v.setAi(null);
    this.v.setKin(true);
    this.box = chest(null);
    const w = wrapped();
    w.position.set(0, 0.46, 0);
    this.box.o.add(w);
    this.box.o.rotation.y = PI / 2;
    this.slide(0);
    this.v.root.add(this.box.o);
    g.engine.adopt(this.box.o);
    m.each((dt) => this.tick(dt), true);
    this.tick(0);
  }
  /** 0: half out over the tail, 1: in its place. */
  slide(k: number) {
    this.box.o.position.set(0, BED, TAIL - 0.35 + 1.25 * k);
  }
  at(s: number) {
    const u = clamp(s / this.long),
      p = this.road.getPointAt(u),
      t = this.road.getTangentAt(u);
    return { x: p.x, z: p.z, yaw: Math.atan2(t.x, t.z) };
  }
  private tick(dt: number) {
    const v = this.v;
    if (this.m.cars.get(v.id) !== v) return;
    this.speed += clamp(this.want - this.speed, -4 * dt, (this.speed < 5 ? 2.4 : 1.6) * dt);
    this.s = min(this.long, this.s + this.speed * dt);
    const p = this.at(this.s),
      n = this.at(this.s + 4);
    v.prev();
    v.pose(p.x, p.z, p.yaw, a, q);
    /* stones under the wheels */ const rough = min(1, this.speed / 6);
    this.hopV += (-this.hop * 190 - this.hopV * 9 + 34 * rough * (sin(this.s * 2.3) * sin(this.s * 0.71 + 1) + 0.5 * sin(this.s * 5.9))) * min(dt, 0.03);
    this.hop += this.hopV * min(dt, 0.03);
    a.y += this.hop * 0.35;
    q.multiply(_t.setFromAxisAngle(X, -this.hop * 0.12));
    v.kinMove(a, q, this.speed, clamp(Math.atan2(sin(n.yaw - p.yaw), Math.cos(n.yaw - p.yaw)) * 0.9, -0.5, 0.5));
    this.jolt = max(0, this.jolt - dt * 1.6);
    /* the lid jumps on its crate */ const up = max(0, this.hop * 0.55 + 0.17 * ease(this.jolt));
    this.box.lid.position.set(0, 0.69 + up * 0.5, 0);
    this.box.lid.rotation.set(0, 0, up * 0.75);
  }
  bump(k = 1) {
    this.jolt = k;
    this.hopV += 1.3 * k;
    this.m.g.audio.play('thud', { pos: this.v.position, vol: 0.8 });
  }
  world(x: number, y: number, z: number, out = V(0, 0, 0)) {
    this.v.root.updateWorldMatrix(true, false);
    return this.v.root.localToWorld(out.set(x, y, z));
  }
  /** Over there now, `on` metres along another road. */
  jump(way: { x: number; z: number }[], on: number) {
    this.road = new THREE.CatmullRomCurve3(
      way.map(({ x, z }) => V(x, 0, z)),
      false,
      'centripetal',
    );
    this.long = this.road.getLength();
    this.s = on;
    this.speed = 14;
  }
  away() {
    this.want = FAST;
  }
  gone() {
    this.v.remove();
    this.m.cars.delete(this.v.id);
  }
}
const X = V(1, 0, 0),
  _t = new THREE.Quaternion();
/** Both hands on something of the truck, for as long as `on` says; his body follows them. */
export function grab(m: Run, at: (i: number, out: V3) => V3, o: { bend?: number; f?: V3; n?: V3 } = {}) {
  const P = m.g.player as unknown as Hero,
    H = new Hands(),
    w = V(0, 0, 0);
  let k = 0,
    want = 1;
  const layer = P.lay((r, dt) => {
    k = clamp(k + (want ? dt / 0.3 : -dt / 0.25));
    H.upright = true;
    H.bend((o.bend ?? 0.1) * ease(k));
    if (k > 0) for (const i of [0, 1]) H.world(i, at(i, w), { f: o.f ?? V(0, 0.35, 1), n: o.n ?? V(0, -0.8, 0.6), grip: 0.85, quick: 22, w: ease(k) });
    H.apply(r, dt);
    if (!want && k <= 0) layer.off();
  }, null);
  m.after(() => layer.off());
  return { off: () => (want = 0), now: () => layer.off() };
}
/** seconds: he hangs there, his eyes are at the gap, and stones under the wheels */ const HANGS = 6,
  PEEK = [2.1, 5],
  BUMPS = [1.6, 2.5, 3.5, 4.2, 5.4];
/** He hangs on at the tail, looks through the gap, and falls off. */
export async function hang(m: Run, L: Lorry, sees: () => void) {
  const g = m.g,
    P = g.player as unknown as Hero,
    v = L.v,
    at = V(0, 0, 0),
    was = P.position.clone(),
    eye = V(0, 0, 0),
    look = V(0, 0, 0),
    C = g.camera as THREE.PerspectiveCamera;
  let t = 0,
    peek = false,
    bumps = 0;
  P.setControl(false);
  const hands = grab(m, (i, out) => L.world(i ? -0.3 : 0.3, BED + 0.66, TAIL + 0.08, out), { bend: 0.16 }),
    view = () => {
      if (!peek) return;
      /* his own eyes, close to the crate: the lid jumps, and there is cloth */ L.world(0.1, BED + 0.83, TAIL - 0.22, eye);
      L.world(-0.02, BED + 0.52, TAIL + 1.05, look);
      C.position.copy(eye);
      C.up.set(0, 1, 0);
      C.lookAt(look);
      C.fov = 52;
      C.updateProjectionMatrix();
      C.updateMatrixWorld();
    };
  g.engine.before.push(view);
  const off = () => {
    g.engine.before = g.engine.before.filter((f) => f !== view);
    P.root.visible = true;
    hands.now();
  };
  m.after(off);
  await m.until((dt) => {
    t += dt;
    L.world(0, STEP - 0.12, TAIL - 0.3, at);
    const k = ease(t / 0.45);
    was.lerp(at, k);
    P.place(was.x, was.y + 0.25 * sin(PI * k) * (1 - k), was.z, v.yaw);
    while (bumps < BUMPS.length && t > BUMPS[bumps]) (L.bump(1), bumps++);
    const near = t > PEEK[0] && t < PEEK[1];
    if (near && !peek) sees();
    peek = near;
    P.root.visible = !peek;
    return t > HANGS;
  });
  off();
  L.bump(1.4);
  /* it shakes him off backwards */ const f = L.world(0, 0, TAIL - 1);
  P.place(f.x, g.world.floorAt(f.x, f.z) + 0.25, f.z, v.yaw);
  P.setControl(true);
  P.knock(L.world(0, 1, 0), 4.5);
  g.audio.play('body_fall', { pos: P.position, vol: 1 });
}
