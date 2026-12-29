/** What steers a skier who is not the player: down a run at his own pace, round whoever is in his way. Pure, as glide.ts: tools/qa/ski.mjs runs it without the game. */
import type * as THREE from 'three';
import { wrap, type Glide, type Want } from './glide';

const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
/** Where a run goes: `s` metres from its top, `x` to the left of whoever comes down. */
export interface Way {
  len: number;
  /** half of what one can ski on */ half: number;
  at(s: number, x: number): { x: number; z: number; yaw: number };
  /** the nearest place on it; `from`: about there, below 0 anywhere */ near(x: number, z: number, from: number): { s: number; x: number };
}
/** How somebody comes down. */
export interface Style {
  /** m/s he likes */ pace: number;
  /** metres he swings to both sides when that is his speed, and how long two turns are */ sway: number;
  long: number;
  /** metres left of the middle */ lane: number;
}
/** metres between two looks ahead; m/s² that he takes a bend with, and brakes with before it */ const BIT = 12,
  SIDEWAYS = 10,
  SLOWS = 4;
export interface Body {
  p: THREE.Vector3;
  v: THREE.Vector3;
}
export function way(line: { x: number; z: number }[], wide: number): Way {
  const S = [0];
  for (let i = 1; i < line.length; i++) S.push(S[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const len = S[S.length - 1],
    seg = (s: number) => {
      let a = 1,
        b = S.length - 1;
      while (a < b) {
        const m = (a + b) >> 1;
        if (S[m] < s) a = m + 1;
        else b = m;
      }
      return a;
    };
  return {
    len,
    half: wide / 2 - 2,
    at(s, x) {
      const i = seg(s),
        a = line[i - 1],
        b = line[i],
        k = (s - S[i - 1]) / (S[i] - S[i - 1]),
        yaw = Math.atan2(b.x - a.x, b.z - a.z);
      return { x: a.x + (b.x - a.x) * k + Math.cos(yaw) * x, z: a.z + (b.z - a.z) * k - Math.sin(yaw) * x, yaw };
    },
    near(x, z, from) {
      let best = 1e9,
        out = { s: 0, x: 0 };
      const lo = from < 0 ? 1 : seg(from - 25),
        hi = from < 0 ? line.length - 1 : seg(from + 60);
      for (let i = lo; i <= hi; i++) {
        const a = line[i - 1],
          l = S[i] - S[i - 1],
          ux = (line[i].x - a.x) / l,
          uz = (line[i].z - a.z) / l,
          t = clamp((x - a.x) * ux + (z - a.z) * uz, i === 1 ? -50 : 0, l),
          dx = x - a.x - ux * t,
          dz = z - a.z - uz * t,
          d = dx * dx + dz * dz;
        if (d < best) {
          best = d;
          out = { s: S[i - 1] + t, x: dx * uz - dz * ux };
        }
      }
      return out;
    },
  };
}

/** The gates of a race: metres from the top, and left of the middle. One has to go through between their two sides. */
export interface Pass {
  s: number;
  x: number;
}
/** metres from the middle of a gate to its sides, from one gate to the next */ export const HALF = 3.3,
  APART = 54,
  /** so much of the way out to a gate do racers go */ CUT = 0.95;
export function passes(from: number, to: number): Pass[] {
  const n = Math.round((to - from) / APART);
  return Array.from({ length: n + 1 }, (_, i) => ({ s: from + (i * (to - from)) / n, x: (i % 2 ? -1 : 1) * (4.6 + 1.1 * Math.sin(i * 2.4)) }));
}
/** Where one goes from gate to gate: metres left of the middle. */
export function course(P: Pass[], s: number) {
  let i = 0;
  while (i < P.length && P[i].s < s) i++;
  const a = P[i - 1] ?? { s: P[0].s - APART, x: 0 },
    b = P[i] ?? { s: a.s + APART, x: 0 },
    k = clamp((s - a.s) / (b.s - a.s));
  return a.x + (b.x - a.x) * (0.5 - 0.5 * Math.cos(k * Math.PI));
}
/** How a racer bends his speed so that there is somebody to race. `lead`: metres he would like to be ahead of the hero, by share of the run; `lo`, `hi`: how far he bends it. */
export interface Chase {
  race: number;
  lead: [number, number][];
  lo: number;
  hi: number;
}
export function chase(o: Chase, s: number, at: number, finish: number, better: number) {
  const f = clamp(at / finish),
    t = o.lead;
  let i = 1;
  while (i < t.length - 1 && t[i][0] < f) i++;
  const [a, b] = t[i - 1],
    [c, d] = t[i],
    lead = b + ((d - b) * (f - a)) / (c - a);
  return (o.race + better) * clamp(1 + (at + lead - s) / 90, o.lo, o.hi);
}

export class Mind {
  s = 0;
  x = 0;
  /** a race: the line through its gates */ course: ((s: number) => number) | null = null;
  private side = 1;
  private round = 0;
  /** where he is in his swing, and how wide it is */ private beat = Math.random();
  private sway = 0;
  constructor(
    public way: Way,
    public style: Style,
  ) {}
  find(G: Glide, from = this.s) {
    const q = this.way.near(G.p.x, G.p.z, from);
    this.s = q.s;
    this.x = q.x;
  }
  /** Down the run. He is slowed by the turns he makes, as people are, and brakes only when that is not enough. */
  down(dt: number, G: Glide, w: Want, others: Body[]) {
    const { style: S, way } = this,
      v = G.speed,
      line = this.course;
    this.find(G);
    const over = v - Math.min(S.pace, this.most(v), Math.abs(this.x) > way.half + 4 ? 8 : 99);
    this.beat += (v * dt) / S.long;
    this.sway += ((line ? 0 : clamp(S.sway + over * 1.6, S.sway * 0.4, way.half - 1.5)) - this.sway) * (1 - Math.exp(-0.9 * dt));
    this.round -= dt;
    const on = line ? 4 + v * 0.5 : 6 + v * 0.7;
    let x = S.lane + (line ? line(this.s + on) : this.sway * Math.sin(this.beat * Math.PI * 2));
    for (const o of others) {
      const dx = o.p.x - G.p.x,
        dz = o.p.z - G.p.z,
        a = Math.sin(G.way),
        c = Math.cos(G.way),
        ahead = dx * a + dz * c,
        left = dx * c - dz * a,
        gain = v - (o.v.x * a + o.v.z * c);
      if (ahead < -0.5 || ahead > 3 + Math.max(0, gain) * 1.6 || Math.abs(left) > 2.2) continue;
      if (this.round <= 0) this.side = this.x + 3 > way.half ? -1 : this.x - 3 < -way.half ? 1 : left > 0 ? -1 : 1;
      this.round = 0.8;
    }
    if (this.round > 0) x = line ? x + this.side * 1.4 : this.x + this.side * 3.5;
    const to = way.at(Math.min(way.len, this.s + on), clamp(x, -way.half, way.half));
    this.head(G, w, to.x, to.z);
    w.go = over < 0 && (!!line || Math.abs(w.turn) < 0.75);
    w.brake = over > (line ? 1.5 : 5 + S.pace * 0.25);
  }
  /** m/s at which he still gets round the bends ahead of him, those of the run and those from gate to gate. */
  private most(v: number) {
    let most = 99,
      p = this.ahead(4),
      q = this.ahead(4 + BIT);
    for (let d = 4; d < 12 + v * 2; d += BIT) {
      const r = this.ahead(d + 2 * BIT),
        k = Math.abs(wrap(Math.atan2(r.x - q.x, r.z - q.z) - Math.atan2(q.x - p.x, q.z - p.z))) / BIT;
      if (k > 0.004) most = Math.min(most, Math.sqrt(SIDEWAYS / k + 2 * SLOWS * d));
      p = q;
      q = r;
    }
    return most;
  }
  private ahead(d: number) {
    const s = Math.min(this.way.len, this.s + d);
    return this.way.at(s, this.course ? this.course(s) : 0);
  }
  /** Towards a place. Gives how far it is. */
  head(G: Glide, w: Want, x: number, z: number) {
    const dx = x - G.p.x,
      dz = z - G.p.z,
      d = wrap(Math.atan2(dx, dz) - G.way);
    w.turn = clamp(d * 3, -1, 1);
    w.go = Math.abs(d) < 1;
    w.brake = w.hop = false;
    return Math.hypot(dx, dz);
  }
}
