import { G, RAPIER, SOLID, groups, type Physics } from '../../core/physics';
import type { V3 } from '../../core/types';

/**
 * The ground of a fight: where one can walk, what one can hide behind, and what somebody over there sees of it.
 * It spreads out from the men in small slices, so a frame never waits for it. Several floors above each other are fine.
 */
export const STEP = 0.7;
const REACH = 60,
  HALF = Math.ceil(REACH / STEP),
  SIDE = HALF * 2 + 1,
  MAX = 32000;
/** Eight ways out of a place, going round; the odd ones are the slanting ones. */
const DIRS: [number, number][] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
/** What stops a bullet and hides a man. */
export const COVER = SOLID | G.VEHICLE;
/** Heights above the floor: the middle of one who crouches, the eyes of one who stands. */
export const LOW = 0.68,
  TALL = 1.5;
const TURN = { x: 0, y: 0, z: 0, w: 1 };

export interface Spot {
  x: number;
  y: number;
  z: number;
  /** over: he stands up to shoot; side: he steps out to `peek`; hide: safe, but he cannot shoot from there. */
  kind: 'over' | 'side' | 'hide';
  peek: { x: number; z: number } | null;
  side: -1 | 0 | 1;
  /** How he gets there. */ way: { x: number; z: number }[];
  score: number;
}
export interface Want {
  /** Whom he hides from; the first is the one he fights. */ foes: View[];
  /** Metres to that one: never nearer, best, never further. */ near: number;
  best: number;
  far: number;
  /** How far he walks for it at most; a metre in their sight counts `fear` metres more. */ reach: number;
  fear: number;
  /** Stays within it. */ post?: { x: number; z: number; r: number } | null;
  /** Coming from the side: at least this far round from that bearing, in radians. */ round?: { from: number; least: number };
  /** Taken by others, or found to be bad. */ taken?: { x: number; z: number; r: number }[];
  /** Further points for a place, or -Infinity for never. */ like?: (x: number, y: number, z: number) => number;
}
export interface Place {
  x: number;
  y: number;
  z: number;
  score: number;
  way: { x: number; z: number }[];
}
export interface Job<T> {
  done: boolean;
  out: T | null;
  dropped: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** One piece of ground, 120 m across. */
class Chart {
  n = 0;
  ready = false;
  private head = 0;
  i = new Int16Array(MAX);
  k = new Int16Array(MAX);
  y = new Float32Array(MAX);
  open = new Uint8Array(MAX);
  /** The eight places around, -1 where none can be reached. */ link = new Int32Array(MAX * 8);
  /** One bit for each of the eight ways: something stands there, up to the hip, and above the head. */ low = new Uint8Array(MAX);
  high = new Uint8Array(MAX);
  /** The first one of four neighbours stands for all of them when only a rough answer is needed. */ lead = new Int32Array(MAX);
  private first = new Int32Array(SIDE * SIDE);
  private next = new Int32Array(MAX);
  private queue = new Int32Array(MAX);
  constructor(
    private g: Ground,
    public ci: number,
    public ck: number,
  ) {
    this.first.fill(-1);
  }
  begin(ci: number, ck: number) {
    this.ci = ci;
    this.ck = ck;
    this.n = this.head = 0;
    this.ready = false;
    this.first.fill(-1);
  }
  private column(i: number, k: number) {
    const a = i - this.ci + HALF,
      b = k - this.ck + HALF;
    return a < 0 || b < 0 || a >= SIDE || b >= SIDE ? -1 : b * SIDE + a;
  }
  find(i: number, k: number, y: number, tall = 0.7) {
    const c = this.column(i, k);
    if (c < 0) return -1;
    for (let m = this.first[c]; m >= 0; m = this.next[m]) if (Math.abs(this.y[m] - y) <= tall) return m;
    return -1;
  }
  private make(i: number, k: number, y: number, open: boolean) {
    const c = this.column(i, k),
      m = this.n;
    if (c < 0 || m >= MAX) return -1;
    this.n++;
    this.i[m] = i;
    this.k[m] = k;
    this.y[m] = y;
    this.open[m] = +open;
    this.low[m] = this.high[m] = 0;
    this.link.fill(-1, m * 8, m * 8 + 8);
    this.next[m] = this.first[c];
    this.first[c] = m;
    let lead = m;
    for (let a = 0; a < 4 && lead === m; a++) {
      const q = this.find((i & ~1) + (a & 1), (k & ~1) + (a >> 1), y, 0.9);
      if (q >= 0 && q !== m) lead = this.lead[q];
    }
    this.lead[m] = lead;
    if (open) this.queue[m] = 1;
    return m;
  }
  seed(x: number, y: number, z: number) {
    const i = Math.round(x / STEP),
      k = Math.round(z / STEP);
    for (const [a, b] of [[0, 0], ...DIRS]) {
      const h = this.g.floor((i + a) * STEP, (k + b) * STEP, y + 0.4);
      if (Math.abs(h - y) > 0.8) continue;
      const m = this.find(i + a, k + b, h);
      if (m >= 0 ? this.open[m] : this.g.fits((i + a) * STEP, h, (k + b) * STEP) && this.make(i + a, k + b, h, true) >= 0) {
        this.ready = false;
        return;
      }
    }
  }
  /** Looks at the surroundings of the next place. False when there is nothing left to look at. */
  grow() {
    while (this.head < this.n && !this.queue[this.head]) this.head++;
    if (this.head >= this.n) {
      this.ready = this.n > 0;
      return false;
    }
    const m = this.head++;
    this.queue[m] = 0;
    if (this.open[m]) this.explore(m);
    return true;
  }
  private explore(m: number) {
    const g = this.g,
      i = this.i[m],
      k = this.k[m],
      y = this.y[m];
    let walls = 0;
    for (let d = 0; d < 8; d++) {
      if (this.link[m * 8 + d] >= 0) continue;
      const a = i + DIRS[d][0],
        b = k + DIRS[d][1];
      if (this.column(a, b) < 0) continue;
      let o = this.find(a, b, y);
      if (o < 0) {
        const h = g.floor(a * STEP, b * STEP, y + 0.2);
        if (Math.abs(h - y) > (d & 1 ? 0.8 : 0.62)) continue;
        o = this.make(a, b, h, g.fits(a * STEP, h, b * STEP));
        if (o < 0) continue;
      }
      if (!this.open[o]) {
        walls |= 1 << d;
        continue;
      }
      if (
        Math.abs(this.y[o] - y) > (d & 1 ? 0.8 : 0.62) ||
        (!(d & 1) && /* a thin tree or post between the two */ !g.fits((i + a) * 0.5 * STEP, (y + this.y[o]) / 2, (k + b) * 0.5 * STEP))
      )
        continue;
      this.link[m * 8 + d] = o;
      this.link[o * 8 + ((d + 4) & 7)] = m;
    }
    if (walls) this.shelter(m, walls);
  }
  private shelter(m: number, walls: number) {
    const x = this.i[m] * STEP,
      y = this.y[m],
      z = this.k[m] * STEP;
    for (let d = 0; d < 8; d++) {
      if (!(walls & ((1 << d) | (1 << ((d + 1) & 7)) | (1 << ((d + 7) & 7))))) continue;
      const l = d & 1 ? Math.SQRT1_2 : 1,
        u = DIRS[d][0] * l,
        w = DIRS[d][1] * l;
      if (this.g.ray(x, y + LOW, z, u, 0, w, 1.3) >= 0) {
        this.low[m] |= 1 << d;
        if (this.g.ray(x, y + TALL, z, u, 0, w, 1.3) >= 0) this.high[m] |= 1 << d;
      }
    }
  }
  /** Something came or went here, such as a car: look again. */
  touch(x: number, z: number, r: number) {
    const n = Math.ceil(r / STEP),
      i = Math.round(x / STEP),
      k = Math.round(z / STEP);
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        const c = this.column(i + a, k + b);
        if (c < 0) continue;
        for (let m = this.first[c]; m >= 0; m = this.next[m]) {
          const free = this.g.fits((i + a) * STEP, this.y[m], (k + b) * STEP);
          this.low[m] = this.high[m] = 0;
          for (let d = 0; d < 8; d++) {
            const o = this.link[m * 8 + d];
            if (o >= 0) {
              this.link[o * 8 + ((d + 4) & 7)] = -1;
              this.link[m * 8 + d] = -1;
            }
          }
          this.open[m] = +free;
          if (free) {
            this.queue[m] = 1;
            this.head = Math.min(this.head, m);
            this.ready = false;
          }
        }
      }
  }
  /** May one walk from here that way? A slanting step needs both sides free, or a shoulder goes through a corner. */
  to(m: number, d: number) {
    const o = this.link[m * 8 + d];
    if (o < 0 || !this.open[o]) return -1;
    if (d & 1) {
      const p = this.link[m * 8 + d - 1],
        q = this.link[m * 8 + ((d + 1) & 7)];
      if (p < 0 || q < 0 || !this.open[p] || !this.open[q]) return -1;
    }
    return o;
  }
  near(p: { x: number; y: number; z: number }, wide = 2) {
    const i = Math.round(p.x / STEP),
      k = Math.round(p.z / STEP);
    let best = -1,
      far = 1e9;
    for (let a = -wide; a <= wide; a++)
      for (let b = -wide; b <= wide; b++) {
        const m = this.find(i + a, k + b, p.y, 1);
        if (m < 0 || !this.open[m]) continue;
        const x = (i + a) * STEP,
          z = (k + b) * STEP,
          l = Math.hypot(x - p.x, z - p.z);
        if (l < far && !(l > 0.1 && this.g.wall(p.x, p.y + 0.9, p.z, x, this.y[m] + 0.9, z))) {
          far = l;
          best = m;
        }
      }
    return best;
  }
  /** The nearest place he can step to from where he stands, which may be close beside a corner. */
  start(p: { x: number; y: number; z: number }) {
    const i = Math.round(p.x / STEP),
      k = Math.round(p.z / STEP),
      l: [number, number][] = [];
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const m = this.find(i + a, k + b, p.y, 1);
        if (m >= 0 && this.open[m]) l.push([Math.hypot((i + a) * STEP - p.x, (k + b) * STEP - p.z), m]);
      }
    l.sort((x, y) => x[0] - y[0]);
    let best = -1,
      at = 1e9;
    for (const [d, m] of l) {
      if (d >= at) break;
      const v = d + this.g.tight(p, this.i[m] * STEP, this.k[m] * STEP) * 2;
      if (v < at) {
        at = v;
        best = m;
      }
    }
    return best < 0 ? this.near(p, 3) : best;
  }
  /** Can he go straight from one place to the other, with his shoulders? */
  straight(a: number, b: number) {
    const u = this.k[b] - this.k[a],
      v = this.i[a] - this.i[b],
      l = Math.hypot(u, v) || 1,
      w = 0.36 / l;
    return this.line(a, b, 0, 0) && (!u || !v || (this.line(a, b, u * w, v * w) && this.line(a, b, -u * w, -v * w)));
  }
  private line(a: number, b: number, u: number, v: number) {
    const ai = this.i[a],
      ak = this.k[a],
      di = this.i[b] - ai,
      dk = this.k[b] - ak,
      n = Math.max(Math.abs(di), Math.abs(dk)) * 2;
    let m = a;
    for (let s = 1; s < n; s++) {
      const i = Math.round(ai + u + (di * s) / n) - this.i[m],
        k = Math.round(ak + v + (dk * s) / n) - this.k[m];
      if (!i && !k) continue;
      m = this.to(
        m,
        DIRS.findIndex((d) => d[0] === i && d[1] === k),
      );
      if (m < 0) return false;
    }
    return true;
  }
}

/** What somebody sees from where he is thought to be. Only worked out for places somebody asks about, and kept until he has moved. */
export class View {
  x = 0;
  y = 0;
  z = 0;
  private turn = 1;
  private asked = new Uint16Array(MAX);
  private known = new Uint8Array(MAX);
  private of: Chart | null = null;
  constructor(private g: Ground) {}
  /** Where his eyes are. */
  set(x: number, y: number, z: number) {
    if (Math.hypot(x - this.x, z - this.z) < 1.4 && Math.abs(y - this.y) < 0.5) return;
    this.x = x;
    this.y = y;
    this.z = z;
    this.forget();
  }
  private forget() {
    if (++this.turn > 65000) {
      this.turn = 1;
      this.asked.fill(0);
    }
  }
  /** tall: does he see one who stands there; else one who crouches. */
  sees(c: Chart, m: number, tall: boolean) {
    if (this.of !== c) {
      this.of = c;
      this.forget();
    }
    if (this.asked[m] !== this.turn) {
      this.asked[m] = this.turn;
      this.known[m] = 0;
    }
    const bit = tall ? 1 : 4;
    if (!(this.known[m] & bit)) this.known[m] |= bit | (this.clear(c.i[m] * STEP, c.y[m] + (tall ? TALL : LOW), c.k[m] * STEP) ? bit << 1 : 0);
    return (this.known[m] & (bit << 1)) > 0;
  }
  clear(x: number, y: number, z: number) {
    return !this.g.wall(this.x, this.y, this.z, x, y, z);
  }
  away(x: number, z: number) {
    return Math.hypot(x - this.x, z - this.z);
  }
}

export class Ground {
  private chart: Chart;
  private spare: Chart;
  private building: Chart | null = null;
  private seeds: () => Iterable<V3> = () => [];
  private seedT = 0;
  private body = new RAPIER.Capsule(0.35, 0.3);
  private slim = new RAPIER.Capsule(0.35, 0.2);
  private dir: ReturnType<Physics['aim']>;
  private jobs: { job: Job<unknown>; run: Generator<void, unknown, void> }[] = [];
  private cost = new Float32Array(MAX);
  private from = new Int32Array(MAX);
  private mark = new Uint16Array(MAX);
  private round = 0;
  private heap: number[] = [];
  private keys: number[] = [];
  /** `now` counts milliseconds; a test without a clock of its own gives another. */
  constructor(
    private physics: Physics,
    readonly floor: (x: number, z: number, y: number) => number,
    private now: () => number = () => performance.now(),
    /** where nobody goes in a fight: holy ground */ private shut?: (p: { x: number; z: number }) => boolean,
  ) {
    this.dir = physics.aim(0, 0, 1);
    this.chart = new Chart(this, 1e4, 1e4);
    this.spare = new Chart(this, 1e4, 1e4);
  }
  get size() {
    return this.chart.n;
  }
  get ready() {
    return this.chart.ready;
  }
  get busy() {
    return this.jobs.length;
  }

  // ---- what stands where ----
  fits(x: number, y: number, z: number, body = this.body) {
    return !this.shut?.({ x, z }) && !this.physics.world.intersectionWithShape({ x, y: y + 1.05, z }, TURN, body, undefined, groups(0xffff, G.STATIC | G.VEHICLE));
  }
  /** Distance to what stands that way, or -1. */
  ray(x: number, y: number, z: number, u: number, v: number, w: number, max: number) {
    const d = this.dir;
    d.x = u;
    d.y = v;
    d.z = w;
    return this.physics.far(x, y, z, d, max, COVER);
  }
  /** Is something solid between these two? */
  wall(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const u = bx - ax,
      v = by - ay,
      w = bz - az,
      l = Math.hypot(u, v, w);
    return l > 0.05 && this.ray(ax, ay, az, u / l, v / l, w / l, l - 0.05) >= 0;
  }

  /** How many metres of the straight step from here to there are narrow, endless if there is no getting through. Only for a few steps. */
  tight(p: { x: number; y: number; z: number }, x: number, z: number) {
    const l = Math.hypot(x - p.x, z - p.z);
    let n = 0;
    for (let s = 0.15; s < Math.min(l, 1.8); s += 0.15) {
      const a = p.x + ((x - p.x) * s) / l,
        b = p.z + ((z - p.z) * s) / l;
      if (this.fits(a, p.y, b)) continue;
      if (!this.fits(a, p.y, b, this.slim)) return Infinity;
      n += 0.15;
    }
    return n;
  }

  // ---- keeping the map up to date ----
  /** The fight is here now; `men` gives those who take part, for the map grows from them. */
  follow(x: number, z: number, men: () => Iterable<V3>) {
    this.seeds = men;
    const i = Math.round(x / STEP),
      k = Math.round(z / STEP),
      c = this.building ?? this.chart;
    if (Math.hypot(c.ci - i, c.ck - k) * STEP < 24) return;
    const first = this.chart.n === 0,
      q = first ? this.chart : this.spare;
    q.begin(i, k);
    this.building = first ? null : q;
    this.seedT = 0;
  }
  touch(x: number, z: number, r: number) {
    this.chart.touch(x, z, r);
    this.building?.touch(x, z, r);
  }
  /** Works on for so many milliseconds: first what somebody waits for, then the map. */
  step(ms: number) {
    const end = this.now() + ms,
      c = this.building ?? this.chart;
    if (this.seedT-- <= 0) {
      this.seedT = 30;
      for (const p of this.seeds()) if (c.near(p) < 0) c.seed(p.x, p.y, p.z);
    }
    if (this.chart.n < 400) while (this.now() < end && c.grow());
    while (this.jobs.length && this.now() < end) {
      const q = this.jobs[0];
      let over = q.job.dropped;
      while (!over && this.now() < end) {
        const r = q.run.next();
        if (r.done) {
          q.job.out = r.value;
          over = true;
        }
      }
      if (over) {
        q.job.done = true;
        this.jobs.shift();
      }
    }
    while (this.now() < end)
      if (!c.grow()) {
        if (this.building?.ready) {
          this.spare = this.chart;
          this.chart = this.building;
          this.building = null;
        }
        break;
      }
  }
  private ask<T>(f: () => Generator<void, T, void>): Job<T> {
    const job: Job<T> = { done: false, out: null, dropped: false };
    const self = this;
    this.jobs.push({
      job,
      run: (function* () {
        return yield* f.call(self);
      })(),
    });
    return job;
  }

  // ---- questions ----
  /** Can one stand here, and is it known? */
  stands(p: { x: number; y: number; z: number }) {
    return this.chart.near(p, 1) >= 0;
  }
  /** The nearest place where a body fits. */
  place(p: { x: number; y: number; z: number }, wide = 4) {
    const c = this.chart,
      m = c.near(p, wide);
    return m < 0 ? null : { x: c.i[m] * STEP, y: c.y[m], z: c.k[m] * STEP };
  }
  /** A way there; the nearest point to it if it cannot be reached. */
  way(a: V3, b: { x: number; y: number; z: number }, o: { fear?: number; foes?: View[] } = {}) {
    return this.ask(
      function* (this: Ground) {
        const c = this.chart,
          s = c.start(a),
          foes = o.foes ?? [],
          fear = o.fear ?? 0;
        if (s < 0) return null;
        const gi = b.x / STEP,
          gk = b.z / STEP;
        let best = s,
          near = 1e9;
        for (const m of this.flood(c, s, 400, foes, fear, (n) => Math.hypot(c.i[n] - gi, c.k[n] - gk) * STEP)) {
          if (m < 0) {
            yield;
            continue;
          }
          const l = Math.hypot(c.i[m] - gi, c.k[m] - gk) + Math.abs(c.y[m] - b.y) * 2;
          if (l < near) {
            near = l;
            best = m;
          }
          if (l < 1) break;
        }
        return { way: yield* this.trail(c, best, foes, a), left: near * STEP };
      }.bind(this),
    );
  }
  /** Places he can get to within `reach`, best first by `like`, at most `n`. */
  places(a: V3, reach: number, n: number, like: (x: number, y: number, z: number, cost: number) => number, o: { fear?: number; foes?: View[] } = {}) {
    return this.ask(
      function* (this: Ground) {
        const c = this.chart,
          s = c.start(a),
          top: { m: number; s: number }[] = [];
        if (s < 0) return [];
        for (const m of this.flood(c, s, reach, o.foes ?? [], o.fear ?? 0)) {
          if (m < 0) {
            yield;
            continue;
          }
          const v = like(c.i[m] * STEP, c.y[m], c.k[m] * STEP, this.cost[m]);
          if (v > -1e8) put(top, m, v, n);
        }
        const out: Place[] = [];
        for (const t of top) out.push({ x: c.i[t.m] * STEP, y: c.y[t.m], z: c.k[t.m] * STEP, score: t.s, way: yield* this.trail(c, t.m, o.foes ?? [], a) });
        return out;
      }.bind(this),
    );
  }
  /** The best place to fight or to hide from these foes. */
  cover(a: V3, w: Want) {
    return this.ask(
      function* (this: Ground) {
        const c = this.chart,
          s = c.start(a),
          foe = w.foes[0],
          top: { m: number; s: number }[] = [];
        if (s < 0 || !foe) return null;
        for (const m of this.flood(c, s, w.reach, w.foes, w.fear)) {
          if (m < 0) {
            yield;
            continue;
          }
          const v = this.rate(c, m, w);
          if (v > -1e8) put(top, m, v, 14);
        }
        let best: Spot | null = null,
          at = -1;
        for (const t of top) {
          if (best && t.s < best.score) break;
          const q = this.fine(c, t.m, w, t.s);
          yield;
          if (q && (!best || q.score > best.score)) {
            best = q;
            at = t.m;
          }
        }
        if (best) {
          best.way = yield* this.trail(c, at, w.foes, a);
          best.way.push({ x: best.x, z: best.z });
        }
        return best;
      }.bind(this),
    );
  }
  /** Does this spot still hide him from there, and can he shoot from it? */
  holds(q: Spot, foe: View) {
    if (!foe.clear(q.x, q.y + LOW, q.z)) {
      const p = q.peek ?? q;
      return { hidden: true, shoots: foe.clear(p.x, q.y + TALL, p.z) };
    }
    return { hidden: false, shoots: true };
  }

  /** Cheap points for a place, before any ray. */
  private rate(c: Chart, m: number, w: Want) {
    const f = w.foes[0],
      x = c.i[m] * STEP,
      y = c.y[m],
      z = c.k[m] * STEP,
      u = f.x - x,
      v = f.z - z,
      l = Math.hypot(u, v);
    if (l < w.near || l > w.far || !c.low[m]) return -1e9;
    const d = Math.round((Math.atan2(v, u) / Math.PI) * 4) & 7;
    if (!(c.low[m] & (1 << d))) return -1e9;
    if (w.post && Math.hypot(x - w.post.x, z - w.post.z) > w.post.r) return -1e9;
    let s = 6 - Math.abs(l - w.best) * 0.11 - this.cost[m] * 0.1 + (c.high[m] & (1 << d) ? (this.corner(c, m, d, f) ? 0 : -5) : 0.7);
    if (w.round) {
      const a = Math.abs(turn(Math.atan2(x - f.x, z - f.z) - w.round.from));
      if (a < w.round.least) return -1e9;
      s += Math.min(a, 1.9) * 0.8;
    }
    for (const t of w.taken ?? []) {
      const q = Math.hypot(t.x - x, t.z - z);
      if (q < t.r) return -1e9;
      if (q < t.r + 2.5) s -= (t.r + 2.5 - q) * 0.5;
    }
    return w.like ? s + w.like(x, y, z) : s;
  }
  /** Behind something tall: is there an edge within two steps from which he sees over there? */
  private corner(c: Chart, m: number, d: number, f: View) {
    for (const e of [(d + 2) & 7, (d + 6) & 7]) for (let q = c.to(m, e), n = 0; q >= 0 && n < 2; q = c.to(q, e), n++) if (f.sees(c, q, true)) return true;
    return false;
  }
  /** Moves him close to what hides him and finds out how he shoots from there. */
  private fine(c: Chart, m: number, w: Want, score: number): Spot | null {
    const f = w.foes[0],
      y = c.y[m];
    let x = c.i[m] * STEP,
      z = c.k[m] * STEP;
    const l = f.away(x, z) || 1,
      u = (f.x - x) / l,
      v = (f.z - z) / l,
      h = this.ray(x, y + LOW, z, u, 0, v, 1.4);
    if (h < 0) return null;
    if (h > 0.45) {
      const g = Math.min(0.5, h - 0.45),
        a = x + u * g,
        b = z + v * g;
      if (this.fits(a, y, b)) {
        x = a;
        z = b;
      }
    }
    if (f.clear(x, y + LOW, z)) return null;
    for (const o of w.foes.slice(1, 4)) if (o.clear(x, y + LOW, z)) score -= 2.2;
    const spot = (kind: Spot['kind'], peek: Spot['peek'], side: Spot['side'], s: number): Spot => ({ x, y, z, kind, peek, side, way: [], score: s });
    if (f.clear(x, y + TALL, z)) return spot('over', null, 0, score);
    for (const o of [0.4, 0.75, 1.1, 1.45])
      for (const side of [-1, 1] as const) {
        const a = x + v * side * o,
          b = z - u * side * o;
        if (!f.clear(a, y + TALL, b) || !this.fits(a, y, b) || this.wall(x, y + 0.9, z, a, y + 0.9, b)) continue;
        const e = o + 0.12,
          p = { x: x + v * side * e, z: z - u * side * e };
        return spot('side', this.fits(p.x, y, p.z) ? p : { x: a, z: b }, side, score - o * 0.5);
      }
    return spot('hide', null, 0, score - 5);
  }

  // ---- walking over the map ----
  private push(m: number, k: number) {
    const H = this.heap,
      K = this.keys;
    let i = H.length;
    H.push(m);
    K.push(k);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= k) break;
      H[i] = H[p];
      K[i] = K[p];
      i = p;
    }
    H[i] = m;
    K[i] = k;
  }
  private pop() {
    const H = this.heap,
      K = this.keys,
      r = H[0],
      m = H.pop()!,
      k = K.pop()!,
      n = H.length;
    if (n) {
      let i = 0;
      for (;;) {
        let q = 2 * i + 1;
        if (q >= n) break;
        if (q + 1 < n && K[q + 1] < K[q]) q++;
        if (K[q] >= k) break;
        H[i] = H[q];
        K[i] = K[q];
        i = q;
      }
      H[i] = m;
      K[i] = k;
    }
    return r;
  }
  /** Places in the order in which he can reach them; -1 now and then, when it is time to look at the clock. */
  private *flood(c: Chart, s: number, reach: number, foes: View[], fear: number, guess: (m: number) => number = () => 0): Generator<number> {
    const { cost, from, mark } = this;
    if ((this.round += 2) > 65000) {
      this.round = 2;
      mark.fill(0);
    }
    const seen = this.round,
      closed = seen + 1;
    this.heap.length = this.keys.length = 0;
    cost[s] = 0;
    from[s] = -1;
    mark[s] = seen;
    this.push(s, guess(s));
    let count = 0;
    while (this.heap.length) {
      const m = this.pop();
      if (mark[m] === closed) continue;
      mark[m] = closed;
      yield m;
      if ((++count & 7) === 0) yield -1;
      for (let d = 0; d < 8; d++) {
        const o = c.to(m, d);
        if (o < 0 || mark[o] === closed) continue;
        let w = (d & 1 ? 1.414 : 1) * STEP + Math.abs(c.y[o] - c.y[m]) * 0.6;
        if (foes.length) {
          const x = c.i[o] * STEP,
            z = c.k[o] * STEP;
          for (let q = 0; q < foes.length && q < 4; q++) {
            const l = foes[q].away(x, z);
            /* nobody runs at a gun */ if (l < 9) w += (9 - l) * 2.5 * STEP;
            if (fear && l < 45 && foes[q].sees(c, c.lead[o], true)) w += fear * STEP;
          }
        }
        const k = cost[m] + w;
        if (k > reach) continue;
        if (mark[o] !== seen || k < cost[o]) {
          mark[o] = seen;
          cost[o] = k;
          from[o] = m;
          this.push(o, k + guess(o));
        }
      }
    }
  }
  /** The way back from there, pulled tight, as long as that does not lead through what they see. */
  private *trail(c: Chart, m: number, foes: View[], p: V3): Generator<void, { x: number; z: number }[]> {
    const raw: number[] = [];
    for (let q = m; q >= 0; q = this.from[q]) raw.push(q);
    raw.reverse();
    const bare = (q: number) => foes.some((f) => f.sees(c, c.lead[q], true)),
      out: { x: number; z: number }[] = [];
    let a = 0;
    while (a < raw.length - 1) {
      let b = Math.min(raw.length - 1, a + 26);
      for (; b > a + 1; b--) {
        if ((b & 3) === 0) yield;
        if (c.straight(raw[a], raw[b]) && (!foes.length || !this.crosses(c, raw, a, b, bare))) break;
      }
      out.push({ x: c.i[raw[b]] * STEP, z: c.k[raw[b]] * STEP });
      a = b;
      yield;
    }
    /* he stands beside the grid, close to a wall maybe: first back to it if there is no room straight on */ const q = out[0],
      f = { x: c.i[raw[0]] * STEP, z: c.k[raw[0]] * STEP };
    if (q) {
      const n = this.tight(p, q.x, q.z);
      if (n > 0 && n >= this.tight(p, f.x, f.z)) out.unshift(f);
    }
    return out;
  }
  private crosses(c: Chart, raw: number[], a: number, b: number, bare: (m: number) => boolean) {
    for (let q = a; q <= b; q++) if (bare(raw[q])) return false;
    const n = Math.max(1, Math.round((b - a) / 3));
    for (let s = 1; s < n; s++) {
      const m = c.find(
        Math.round(c.i[raw[a]] + ((c.i[raw[b]] - c.i[raw[a]]) * s) / n),
        Math.round(c.k[raw[a]] + ((c.k[raw[b]] - c.k[raw[a]]) * s) / n),
        c.y[raw[a]],
        1.5,
      );
      if (m >= 0 && bare(m)) return true;
    }
    return false;
  }
}
export const turn = (a: number) => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export { clamp };
const put = (top: { m: number; s: number }[], m: number, s: number, n: number) => {
  if (top.length >= n && s <= top[top.length - 1].s) return;
  let i = top.length;
  while (i > 0 && top[i - 1].s < s) i--;
  top.splice(i, 0, { m, s });
  if (top.length > n) top.pop();
};
