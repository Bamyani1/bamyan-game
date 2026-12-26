import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Store } from '../../../../actors/steps';
/** The recordings of crawling know no rest: at a standstill the search for steps jumps from one piece to the next. So he lies on one moment of a recording, held still, and later crawls on from that very moment to where the man stops. */
const MAN = 'Male1_A11_CrawlForward',
  /** pictures since the start of that recording */ LIES = 70,
  OFF = 93,
  STOPS = 271,
  /** the recorded men lie too low for his clothes: how far above the ground knees and elbows, and wrists, stay at least, metres */ KNEE = 0.065,
  WRIST = 0.05;
interface Piece {
  name: string;
  /** where the wrists belong, in the space of his body: left and right for each picture */ hands: Float32Array;
  /** x, z and turn since the first picture */ way: Float32Array;
  n: number;
}
function piece(r: Rig, s: Store, name: string, from: number, to: number): Piece {
  const L = r.lib,
    B = L.names.length,
    n = Math.max(2, to - from + 1),
    start = s.parts.find((x) => x.name === MAN)!.from,
    q = new Float32Array(B * 4 * n),
    p = new Float32Array(3 * n),
    /* fingers and what else the recording lacks */ rest = L.get('sit_ground').q,
    hands = new Float32Array(6 * n),
    way = new Float32Array(3 * n);
  for (let f = 0; f < n; f++) {
    const at = start + Math.min(to, from + f);
    q.set(rest.subarray(0, B * 4), f * B * 4);
    s.bones.forEach((nm, b) => {
      const i = L.idx.get(nm) ?? -1;
      if (i < 0) return;
      const e = (at * s.bones.length + b) * 4,
        v = [0, 1, 2, 3].map((k) => s.q[e + k]),
        l = Math.hypot(...v);
      for (let k = 0; k < 4; k++) q[(f * B + i) * 4 + k] = v[k] / l;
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
  const clip = { name, dur: (n - 1) / 30, n, loop: n < 3, q, p, speed: 0, cycles: 1, phase: 0 },
    up = new Float32Array(n),
    y = (k: keyof Rig['key']) => r.mp[r.key[k] * 3 + 1];
  /* measured as recorded, without a look aside */ r.bend = r.lookYaw = r.lookPitch = 0;
  for (let f = 0; f < n; f++) {
    r.poseAt(clip, f / 30);
    up[f] = Math.max(0, KNEE - Math.min(y('L_Calf'), y('R_Calf'), y('L_Forearm'), y('R_Forearm')));
    for (const i of [0, 1]) hands.set(r.mp.subarray(r.key[i ? 'R_Hand' : 'L_Hand'] * 3, r.key[i ? 'R_Hand' : 'L_Hand'] * 3 + 3), f * 6 + i * 3);
  }
  for (let f = 0; f < n; f++) {
    let sum = 0,
      w = 0;
    for (let k = -8; k <= 8; k++) {
      const c = 9 - Math.abs(k);
      sum += c * up[Math.max(0, Math.min(n - 1, f + k))];
      w += c;
    }
    p[f * 3 + 1] += sum / w;
    for (const i of [1, 4]) hands[f * 6 + i] = Math.max(WRIST, hands[f * 6 + i] + sum / w);
  }
  L.clips.set(name, clip);
  return { name, hands, way, n };
}
/** The wrists on the ground at picture `f`. */
function rest(r: Rig, a: Piece, f: number, w: number) {
  const i = Math.max(0, Math.min(a.n - 2, Math.floor(f))),
    t = Math.max(0, Math.min(1, f - i));
  for (const h of [0, 1]) {
    const o = i * 6 + h * 3,
      A = a.hands;
    r.handT[h].set(A[o] + (A[o + 6] - A[o]) * t, A[o + 1] + (A[o + 7] - A[o + 1]) * t, A[o + 2] + (A[o + 8] - A[o + 2]) * t);
    r.handW[h] = w;
  }
}
/** Out from under it: a recorded man starts from where he lies, crawls and stops. */
export class Crawl {
  private a: Piece;
  private f = 0;
  private yaw: number;
  private far: number;
  /** `far`: metres ahead that he comes to lie, `rate`: how much faster than recorded. */
  constructor(
    private r: Rig,
    s: Store,
    far: number,
    private rate: number,
    fade: number,
  ) {
    const a = (this.a = piece(r, s, 'crawls_out', OFF, STOPS)),
      e = a.n * 3 - 3;
    this.yaw = -Math.atan2(a.way[e], a.way[e + 1]);
    this.far = far / Math.hypot(a.way[e], a.way[e + 1]);
    void r.play(a.name, { fade, speed: rate, hold: true });
  }
  get done() {
    return this.f >= this.a.n - 1;
  }
  /** Metres to the side, metres ahead, turn. */
  step(dt: number, out: [number, number, number]) {
    const { a } = this,
      f = (this.f = Math.min(a.n - 1, this.f + dt * 30 * this.rate)),
      i = Math.min(a.n - 2, Math.floor(f)),
      at = (k: number) => a.way[i * 3 + k] + (a.way[i * 3 + 3 + k] - a.way[i * 3 + k]) * (f - i),
      [x, z, c, s] = [at(0), at(1), Math.cos(this.yaw), Math.sin(this.yaw)],
      /* he lay straight, and turns into the line of his way within the first metre */ e = Math.min(1, f / 40);
    out[0] = (x * c + z * s) * this.far;
    out[1] = (z * c - x * s) * this.far;
    out[2] = at(2) + this.yaw * e * e * (3 - 2 * e);
    rest(this.r, a, f, 1);
  }
}
/** his elbow stays low, out to the side */ const OUT = new THREE.Vector3(-0.95, 0.12, 0.05).normalize();
/** What still moves: he breathes short and hard, lifts his head to whoever is near, and stretches a hand out when he calls. */
export class Lying {
  private t = 0;
  private up = 0;
  private yaw = 0;
  private hand = 0;
  private a: Piece;
  constructor(r: Rig, s: Store, fade: number) {
    this.a = piece(r, s, 'lies_on_belly', LIES, LIES);
    void r.play(this.a.name, { loop: true, fade });
  }
  /** `calls`: he wants something of the one at `to`. */
  step(h: Person, r: Rig, dt: number, to: { x: number; z: number }, calls: boolean) {
    this.t += dt;
    const p = h.position,
      a = Math.atan2(to.x - p.x, to.z - p.z) - h.yaw,
      side = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(a), Math.cos(a)))),
      near = Math.hypot(to.x - p.x, to.z - p.z) < 14,
      e = (k: number) => 1 - Math.exp(-k * dt);
    this.up += ((calls ? 1 : near ? 0.55 : 0) - this.up) * e(2.2);
    this.yaw += (side * (0.35 + 0.65 * this.up) - this.yaw) * e(1.8);
    this.hand += ((calls ? 1 : 0) - this.hand) * e(2.5);
    r.lookYaw = this.yaw;
    r.lookPitch = -0.45 * this.up;
    rest(r, this.a, 0, 1);
    r.bend = 0.012 * Math.sin(this.t * 2.7);
    const q = r.palms[1];
    q.p.set(-0.3, 0.06 + 0.16 * this.hand, 0.8);
    q.f.set(-0.1, 0.25, 1).normalize();
    q.n.set(0.5, -0.6, 0.2).normalize();
    q.dir = 0.8;
    q.grip = 0.15;
    q.w = this.hand * 0.9;
    q.elbow = OUT;
  }
}
