import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Store } from '../../../../actors/steps';
/** How Kaka lies, crawls out and gets to his feet: three pieces of recordings. Each is laid on the ground first, wrists, elbows and knees, and its way over the ground is taken out, so that he can be led along it. */
interface Piece {
  name: string;
  /** where the wrists belong, in the space of his body: left and right for each picture */ hands: Float32Array;
  /** x, z and turn since the first picture */ way: Float32Array;
  n: number;
}
/** A recorded man who drags himself along flat on his belly: he starts, and stops, in pictures since the start of that recording. */
const MAN = 'Male2_A11_Crawl',
  OFF = 42,
  STOPS = 168,
  /** heights that joints keep at least, metres */ ELBOW = 0.045,
  WRIST = 0.05,
  DOWN = [
    ['Pelvis', 0.12],
    ['L_Calf', 0.062],
    ['R_Calf', 0.062],
    ['L_Foot', 0.07],
    ['R_Foot', 0.07],
  ] as const,
  X = new THREE.Vector3(1, 0, 0);
/** The beam lay on his legs: how much of the recorded man's they do. The left one is only dragged. */
const LEGS: [RegExp, number][] = [
  [/_L_(Thigh|Calf|Foot)$/, 0.15],
  [/_R_(Thigh|Calf|Foot)$/, 0.45],
];
/** Each of them is blended over so many pictures. */
const SOFT = 8;
function soft(a: Float32Array, f: number) {
  let sum = 0;
  for (let k = -SOFT; k <= SOFT; k++) sum += (SOFT + 1 - Math.abs(k)) * a[Math.max(0, Math.min(a.length - 1, f + k))];
  return sum / (SOFT + 1) ** 2;
}
export const GETUP = 'getup_front';
/** Seconds of the recording of getting up: he rests on his hands and knees, he stands. */
export const KNEES = 0.84,
  STANDS = 1.98;

function settle(r: Rig, name: string, q: Float32Array, p: Float32Array, way: Float32Array, n: number, low: boolean): Piece {
  const clip = { name, dur: (n - 1) / 30, n, loop: false, q, p, speed: 0, cycles: 1, phase: 0 },
    hands = new Float32Array(6 * n),
    up = new Float32Array(n),
    y = (k: keyof Rig['key']) => r.mp[r.key[k] * 3 + 1];
  /* measured as recorded, without a look aside */ r.bend = r.lookYaw = r.lookPitch = 0;
  if (low) {
    /* on his elbows, and the rest of him on the ground: he is tipped until the first of hips, knees and feet lies on it */ const tip = new Float32Array(n),
      B = r.lib.names.length,
      root = r.lib.idx.get(r.def.bones[r.key.Pelvis].name)!,
      z = (k: keyof Rig['key']) => r.mp[r.key[k] * 3 + 2],
      a = new THREE.Quaternion(),
      b = new THREE.Quaternion();
    for (let f = 0; f < n; f++) {
      r.poseAt(clip, f / 30);
      const e = y('L_Forearm') < y('R_Forearm') ? 'L_Forearm' : 'R_Forearm';
      tip[f] = Math.min(...DOWN.map(([k, h]) => Math.atan2(y(k) - h - y(e) + ELBOW, z(e) - z(k))));
    }
    for (let f = 0; f < n; f++) {
      const i = (f * B + root) * 4;
      a.setFromAxisAngle(X, -soft(tip, f)).multiply(b.fromArray(q, i)).toArray(q, i);
    }
  }
  for (let f = 0; f < n; f++) {
    r.poseAt(clip, f / 30);
    up[f] = low ? Math.max(ELBOW - Math.min(y('L_Forearm'), y('R_Forearm')), ...DOWN.map(([k, h]) => h - y(k))) : 0;
    for (const i of [0, 1]) {
      const k = r.key[i ? 'R_Hand' : 'L_Hand'] * 3;
      hands.set(r.mp.subarray(k, k + 3), f * 6 + i * 3);
    }
  }
  for (let f = 0; f < n; f++) {
    const u = soft(up, f);
    p[f * 3 + 1] += u;
    for (const i of [1, 4]) hands[f * 6 + i] = Math.max(WRIST, hands[f * 6 + i] + u);
  }
  r.lib.clips.set(name, clip);
  return { name, hands, way, n };
}
/** Out of the recorded steps. */
function crawled(r: Rig, s: Store): Piece {
  const L = r.lib,
    B = L.names.length,
    n = STOPS - OFF + 1,
    start = s.parts.find((x) => x.name === MAN)!.from,
    q = new Float32Array(B * 4 * n),
    p = new Float32Array(3 * n),
    /* fingers and what else the recording lacks */ rest = L.get('sit_ground').q,
    way = new Float32Array(3 * n),
    lying = L.get(GETUP).q,
    a4 = new THREE.Quaternion(),
    b4 = new THREE.Quaternion();
  for (let f = 0; f < n; f++) {
    const at = start + OFF + f;
    q.set(rest.subarray(0, B * 4), f * B * 4);
    s.bones.forEach((nm, b) => {
      const i = L.idx.get(nm) ?? -1;
      if (i < 0) return;
      const e = (at * s.bones.length + b) * 4,
        v = [0, 1, 2, 3].map((k) => s.q[e + k]),
        l = Math.hypot(...v);
      for (let k = 0; k < 4; k++) q[(f * B + i) * 4 + k] = v[k] / l;
      const own = LEGS.find((x) => x[0].test(nm))?.[1];
      if (own !== undefined)
        a4.fromArray(lying, i * 4)
          .slerp(b4.fromArray(q, (f * B + i) * 4), own)
          .toArray(q, (f * B + i) * 4);
    });
    for (let k = 0; k < 3; k++) p[f * 3 + k] = s.h[at * 3 + k] / 16384;
    if (f) {
      const [x, z, w] = [0, 1, 2].map((k) => s.v[at * 3 + k] / 1024 / 30),
        a = way[f * 3 - 1];
      way[f * 3] = way[f * 3 - 3] + x * Math.cos(a) + z * Math.sin(a);
      way[f * 3 + 1] = way[f * 3 - 2] - x * Math.sin(a) + z * Math.cos(a);
      way[f * 3 + 2] = a + w;
    }
  }
  return settle(r, 'kaka_crawls', q, p, way, n, true);
}
/** Out of the clip of a man who gets up from his belly; it begins where he lies. */
function risen(r: Rig): Piece {
  const c = r.lib.get(GETUP),
    p = c.p.slice(),
    way = new Float32Array(3 * c.n);
  for (let f = 0; f < c.n; f++)
    for (const k of [0, 2]) {
      way[f * 3 + (k ? 1 : 0)] = p[f * 3 + k] - c.p[k];
      p[f * 3 + k] = 0;
    }
  return settle(r, 'kaka_rises', c.q, p, way, c.n, false);
}
const at = (a: Float32Array, n: number, f: number, k: number, of: number) => {
  const i = Math.max(0, Math.min(n - 2, Math.floor(f)));
  return a[i * of + k] + (a[i * of + of + k] - a[i * of + k]) * Math.max(0, Math.min(1, f - i));
};
export type Off = [side: number, ahead: number, turn: number];
const OUT = new THREE.Vector3(-0.95, 0.12, 0.05).normalize(),
  to = new THREE.Vector3();
/** His body from the moment the beam lies on him until he stands. One clip at a time, led by our clock. */
export class Low {
  private rise: Piece;
  private crawl: Piece;
  private now: Piece;
  private f = 0;
  private t = 0;
  private up = 0;
  private yaw = 0;
  private hand = 0;
  private line: number;
  private far: number;
  /** how firmly the wrists keep to the ground */ firm = 1;
  /** `far`: metres he crawls. */
  constructor(
    private r: Rig,
    s: Store,
    far: number,
  ) {
    this.now = this.rise = risen(r);
    const a = (this.crawl = crawled(r, s)),
      e = a.n * 3 - 3;
    this.line = -Math.atan2(a.way[e], a.way[e + 1]);
    this.far = far / Math.hypot(a.way[e], a.way[e + 1]);
    this.play(this.rise, 0.01);
  }
  private play(a: Piece, fade: number) {
    this.now = a;
    this.f = 0;
    void this.r.play(a.name, { fade, speed: 1e-4, hold: true });
  }
  /** Leads the clip to this picture, and the wrists with it. */
  private lead(f: number, dt: number) {
    const { r, now } = this;
    this.f = f;
    r.tempo(now.name, Math.max(-6, Math.min(6, (f / 30 - r.time()) / Math.max(dt, 1e-3))));
    const k = 1 - Math.exp(-14 * dt);
    for (const h of [0, 1]) {
      to.set(at(now.hands, now.n, f, h * 3, 6), at(now.hands, now.n, f, h * 3 + 1, 6), at(now.hands, now.n, f, h * 3 + 2, 6));
      if (r.handW[h] < 0.01) r.handT[h].copy(to);
      else r.handT[h].lerp(to, k);
      r.handW[h] = this.firm;
    }
    r.ikOn = 0;
  }
  /** Under the beam: he breathes short, tries it with his arms now and then and can't, turns his face to whoever is near and stretches a hand out when he calls. Says how much he presses against the wood, 0..1. */
  lies(h: Person, dt: number, eyes: { x: number; z: number }, calls: boolean): number {
    const r = this.r,
      p = h.position,
      a = Math.atan2(eyes.x - p.x, eyes.z - p.z) - h.yaw,
      near = Math.hypot(eyes.x - p.x, eyes.z - p.z) < 14,
      e = (k: number) => 1 - Math.exp(-k * dt),
      c = (this.t += dt) % 3.4,
      tries = calls ? 0 : Math.sin(Math.PI * Math.max(0, Math.min(1, (c - 1.6) / 1.5))) ** 2;
    this.lead(0.25 + 0.25 * Math.sin(this.t * 2.9) + 2.4 * tries, dt);
    this.up += ((calls ? 1 : near ? 0.5 : 0) - this.up) * e(2.2);
    this.yaw += (Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(a), Math.cos(a)))) * (0.35 + 0.65 * this.up) - this.yaw) * e(1.8);
    this.hand += ((calls ? 1 : 0) - this.hand) * e(2.5);
    r.lookYaw = this.yaw;
    r.lookPitch = -0.25 * this.up;
    r.bend = 0;
    const q = r.palms[1];
    q.p.set(-0.3, 0.06 + 0.14 * this.hand, 0.86);
    q.f.set(-0.1, 0.25, 1).normalize();
    q.n.set(0.5, -0.6, 0.2).normalize();
    q.dir = 0.8;
    q.grip = 0.15;
    q.w = this.hand * 0.9;
    q.elbow = OUT;
    return tries;
  }
  /** Crawls; true when he has come to a stop. */
  out(dt: number, rate: number, off: Off) {
    const { r, crawl: a } = this;
    if (this.now !== a) this.play(a, 0.45);
    const f = Math.min(a.n - 1, this.f + dt * 30 * rate),
      [x, z, c, s] = [at(a.way, a.n, f, 0, 3), at(a.way, a.n, f, 1, 3), Math.cos(this.line), Math.sin(this.line)],
      /* he lay straight, and turns into the line of his way within the first metre */ e = Math.min(1, f / 40);
    this.lead(f, dt);
    r.bend = r.lookPitch = r.lookYaw = 0;
    r.palms[1].w *= Math.exp(-7 * dt);
    off[0] = (x * c + z * s) * this.far;
    off[1] = (z * c - x * s) * this.far;
    off[2] = at(a.way, a.n, f, 2, 3) + this.line * e * e * (3 - 2 * e);
    return f >= a.n - 1;
  }
  /** Gets up as far as this second of the recording, `off` from where he began to. */
  up2(secs: number, dt: number, off: Off) {
    const a = this.rise;
    if (this.now !== a) this.play(a, 0.5);
    const f = secs * 30;
    this.lead(f, dt);
    this.r.palms[1].elbow = undefined;
    off[0] = at(a.way, a.n, f, 0, 3);
    off[1] = at(a.way, a.n, f, 1, 3);
    off[2] = 0;
  }
  /** He stands: his own ways again. */
  end() {
    this.r.stop(false, 0.45);
    this.r.handW[0] = this.r.handW[1] = 0;
  }
}
