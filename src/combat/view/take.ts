import * as THREE from 'three';
/** The one recorded movement of the arms (8.1 s), cut into clips. Read 60 times a second, so that a clip can stand still at any moment and blend out of any pose. */
export type Clip = 'rest' | 'idle' | 'shot' | 'load' | 'empty' | 'draw' | 'up' | 'away' | 'blow';
/** From, to in the recording, seconds; then stretches that run faster: from, to, how much. A `to` before `from` runs backwards. */
const CUT: Record<Clip, [from: number, to: number, ...fast: [number, number, number][]]> = {
  rest: [0, 0],
  shot: [0, 0.2333, [0, 0.2333, 1.75]],
  empty: [0.2333, 3.2333, [0.2333, 0.6, 1.15], [1.2333, 1.3, 2], [2.4, 2.5667, 2.2], [2.75, 3.2333, 1.35]],
  load: [3.2667, 5.0667, [4.2333, 4.3, 2], [4.65, 5.0667, 1.25]],
  away: [5.1, 5.4333],
  up: [5.4333, 5.1],
  draw: [5.4333, 6.6, [5.9667, 6.0667, 1.6]],
  idle: [6.6333, 7.3667],
  blow: [7.4, 8.1],
};
/** What happens at which moment of the recording. `free`: the left hand is back on the wood (3 cm), measured in the recording. */
export const MOMENT = {
  empty: { out: 0.9, full: 1.62, bolt: 2.27, free: 3.16 },
  load: { out: 3.88, full: 4.6, free: 5 },
  draw: { bolt: 5.85, free: 6.55 },
  blow: { hit: 7.5 },
};
const RATE = 60,
  q = new THREE.Quaternion(),
  p = new THREE.Quaternion();
interface Track {
  o: THREE.Object3D;
  at: number;
  turn: boolean;
}
export class Take {
  private tracks: Track[] = [];
  private data: Float32Array;
  private wide = 0;
  private from: Float32Array;
  private pose: Float32Array;
  private count: number;
  clip: Clip = 'rest';
  /** place in the recording, seconds */ t = 0;
  private rate = 1;
  private fade = 0;
  private long = 0.1;
  constructor(root: THREE.Object3D, a: THREE.AnimationClip) {
    this.count = Math.floor(a.duration * RATE + 1e-3) + 1;
    const read: ((t: number) => ArrayLike<number>)[] = [];
    for (const k of a.tracks) {
      const [name, what] = [k.name.slice(0, k.name.lastIndexOf('.')), k.name.slice(k.name.lastIndexOf('.') + 1)],
        o = root.getObjectByName(name);
      if (!o || (what !== 'quaternion' && what !== 'position')) continue;
      const turn = what === 'quaternion',
        i = (k as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant();
      this.tracks.push({ o, at: this.wide, turn });
      this.wide += turn ? 4 : 3;
      read.push((t) => i.evaluate(t) as ArrayLike<number>);
    }
    const W = this.wide,
      d = (this.data = new Float32Array(W * this.count));
    for (let n = 0; n < this.count; n++)
      this.tracks.forEach((k, i) => {
        const v = read[i](Math.min(a.duration, n / RATE)),
          o = n * W + k.at;
        let s = 1;
        if (k.turn && n) {
          let c = 0;
          for (let j = 0; j < 4; j++) c += v[j] * d[o - W + j];
          s = c < 0 ? -1 : 1;
        }
        for (let j = 0; j < (k.turn ? 4 : 3); j++) d[o + j] = v[j] * s;
      });
    /* it was drawn in straight lines from pose to pose: their corners are rounded, all but those of the shot */ const first = Math.ceil(0.25 * RATE);
    let b = d.slice();
    for (let r = 0; r < 4; r++) {
      for (let n = first; n < this.count - 1; n++) for (let j = n * W; j < (n + 1) * W; j++) d[j] = b[j - W] * 0.25 + b[j] * 0.5 + b[j + W] * 0.25;
      b = d.slice();
    }
    this.from = d.slice(0, W);
    this.pose = d.slice(0, W);
    this.put();
  }
  /** Starts a clip; the pose of this moment goes over into it. */
  play(c: Clip, fade = 0.1, rate = 1) {
    this.from.set(this.pose);
    this.clip = c;
    this.t = CUT[c][0];
    this.rate = rate;
    this.long = Math.max(1e-3, fade);
    this.fade = fade > 0 ? 1 : 0;
  }
  get over() {
    const [a, b] = CUT[this.clip];
    return b >= a ? this.t >= b : this.t <= b;
  }
  /** 0..1 */ get done() {
    const [a, b] = CUT[this.clip];
    return a === b ? 1 : (this.t - a) / (b - a);
  }
  step(dt: number) {
    const [a, b, ...fast] = CUT[this.clip];
    let k = this.rate;
    for (const [x, y, f] of fast) if (this.t >= x - 1e-4 && this.t < y) k *= f;
    if (this.clip === 'idle') this.t = a + ((this.t - a + dt * k) % (b - a));
    else this.t = b >= a ? Math.min(b, this.t + dt * k) : Math.max(b, this.t - dt * k);
    this.fade = Math.max(0, this.fade - dt / this.long);
    this.put();
  }
  /** For tests: a clip stands still at this second of the recording. */
  still(t: number) {
    this.t = t;
    this.fade = 0;
    this.put();
  }
  private put() {
    const x = Math.max(0, Math.min(this.count - 1.001, this.t * RATE)),
      n = Math.floor(x),
      f = x - n,
      W = this.wide,
      d = this.data,
      P = this.pose,
      u = this.fade,
      w = u * u * (3 - 2 * u);
    for (const { o, at, turn } of this.tracks) {
      const i = n * W + at;
      if (turn) {
        q.set(d[i], d[i + 1], d[i + 2], d[i + 3]).normalize();
        p.set(d[i + W], d[i + W + 1], d[i + W + 2], d[i + W + 3]).normalize();
        q.slerp(p, f);
        if (w > 0) q.slerp(p.set(this.from[at], this.from[at + 1], this.from[at + 2], this.from[at + 3]), w);
        o.quaternion.copy(q);
        q.toArray(P, at);
      } else {
        for (let j = 0; j < 3; j++) {
          const v = d[i + j] + (d[i + j + W] - d[i + j]) * f;
          P[at + j] = v + (this.from[at + j] - v) * w;
        }
        o.position.fromArray(P, at);
      }
    }
  }
}
