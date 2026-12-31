/** Ghazi Stadium: bowl, main stand, pitch and track, halls and fence. Measures and sources: plan.ts. No flags, words or portraits. Pure: runs in the worker. */
import { every, Mesh, mix, plane, type Built, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import * as D from './plan';
import type { Piece, Seats } from './plan';
export const BLOCKS = ['north', 'east', 'south', 'west', 'main', 'pitch', 'halls', 'yard'] as const;
type Block = (typeof BLOCKS)[number];
export const MID = D.toWorld(0, 0),
  /** for the picture page */ GROUND = D.AT.y - 0.14;
const at = (u: number, y: number, v: number): V => {
  const [x, z] = D.toWorld(u, v);
  return [x, D.AT.y + y, z];
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const far = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Foundations go so far below the pitch. */
const DEEP = -1.7;
/** A quad in the stadium's own axes, corners against the clock as seen from outside. */
const q4 = (m: Mesh, c: [V, V, V, V], uv: number[], s: Skin, ao = 1, w?: number[]) => m.quad(c.map((p) => at(...p)) as [V, V, V, V], uv, s, ao, w);
/** Even face between two points of the plan, seen from outside A is on the left. */
const face = (m: Mesh, A: P, B: P, y0: number, y1: number, s: Skin, o: Parameters<Mesh['sheet']>[5] = {}) => {
  const f = plane(D.toWorld(...A), D.toWorld(...B)),
    Y = D.AT.y;
  m.sheet((a, y, d) => f(a, y + Y, d), 0, f.len, y0, y1, { skin: s, ...o });
};
/** An upright or lying box: middle, half sizes, turn; faces below are left out unless it hangs. */
function block(m: Mesh, u: number, v: number, hu: number, hv: number, y0: number, y1: number, s: Skin, o: { turn?: number; hang?: boolean; top?: Skin; ao?: number } = {}) {
  const c = Math.cos(o.turn ?? 0),
    e = Math.sin(o.turn ?? 0),
    p = (a: number, b: number): P => [u + a * c - b * e, v + a * e + b * c],
    r: P[] = [p(-hu, hv), p(hu, hv), p(hu, -hv), p(-hu, -hv)];
  r.forEach((A, i) => {
    const B = r[(i + 1) % 4],
      l = far(A, B);
    q4(m, [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], [0, y0, l, y0, l, y1, 0, y1], s, o.ao ?? 1, [y0 - DEEP, 9, y0 - DEEP, 9, 9, 0, 9, 0]);
  });
  const lid = (y: number, l: P[], k: Skin, ao: number) => q4(m, l.map(([a, b]) => [a, y, b]) as [V, V, V, V], [0, 0, hu * 2, 0, hu * 2, hv * 2, 0, hv * 2], k, ao);
  lid(y1, r, o.top ?? s, 1);
  if (o.hang) lid(y0, [r[3], r[2], r[1], r[0]], s, 0.5);
}
/** Level ground over an outline that bulges outwards, corners against the clock seen from above. */
const floor = (m: Mesh, p: P[], y: number, s: Skin, uv: (q: P) => P = (q) => q, ao = 1) => {
  const o = p.map((q) => m.v(at(q[0], y, q[1]), [0, 1, 0], ...uv(q), s, ao));
  for (let i = 2; i < o.length; i++) m.i.push(o[0], o[i - 1], o[i]);
};
/** Square pipes and posts of steel; the last number of k tells the shader that the green of the wire mesh is a solid pipe here. */
function bar(m: Mesh, a: V, b: V, r: number, s: Skin) {
  const from = m.k.length, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l],
    e = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [-d[2] / Math.hypot(d[0], d[2]), 0, d[0] / Math.hypot(d[0], d[2])],
    f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
    c = (p: V, i: number, k: number): V => [p[0] + (e[0] * i + f[0] * k) * r, p[1] + (e[1] * i + f[1] * k) * r, p[2] + (e[2] * i + f[2] * k) * r],
    K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  K.forEach(([i, k], n) => {
    const [i2, k2] = K[(n + 1) % 4];
    q4(m, [c(a, i2, k2), c(a, i, k), c(b, i, k), c(b, i2, k2)], [0, 0, r, 0, r, l, 0, l], s);
  });
  for (let q = from + 3; q < m.k.length; q += 4) m.k[q] = 0;
}
/** Rows of seats or bare steps between two lines. at(s, t): s metres along from the left as seen from the pitch, t metres back. */
interface Rows {
  at: (s: number, t: number) => P;
  len: number;
  /** where the first riser stands, depth of a row, how many, height before the first */ t0: number;
  run: number;
  n: number;
  y0: number;
  colour: (s: number) => Seats;
  /** no aisle at the left or right end */ shut?: [boolean, boolean];
}
const AISLE = 0.58;
function rows(m: Mesh, R: Rows) {
  const L = m.lod,
    n = Math.max(1, Math.round(R.len / 6)),
    y = (i: number) => R.y0 + D.RISE * (i + 1),
    P3 = (s: number, h: number, t: number): V => {
      const [u, v] = R.at(s, t);
      return [u, h, v];
    },
    flat = (a: number, b: number, h: number, t0: number, t1: number, k: Skin, ao = 1) => q4(m, [P3(a, h, t0), P3(b, h, t0), P3(b, h, t1), P3(a, h, t1)], [a, t0, b, t0, b, t1, a, t1], k, ao),
    up = (a: number, b: number, t: number, h0: number, h1: number, k: Skin, ao = 0.85) => q4(m, [P3(a, h0, t), P3(b, h0, t), P3(b, h1, t), P3(a, h1, t)], [a, h0, b, h0, b, h1, a, h1], k, ao),
    T = (i: number) => R.t0 + R.run * i,
    end = T(R.n),
    top = R.y0 + R.n * D.RISE;
  for (let b = 0; b < n; b++) {
    const s0 = (R.len * b) / n,
      s1 = (R.len * (b + 1)) / n,
      l = s0 + (b || !R.shut?.[0] ? AISLE : 0),
      r = s1 - (b < n - 1 || !R.shut?.[1] ? AISLE : 0),
      kind = R.colour((s0 + s1) / 2);
    m.seed = (b * 41 + Math.round(R.len * 7)) & 255;
    if (L === 3) {
      const ramp = (a: number, c: number, k: Skin) => q4(m, [P3(a, R.y0, R.t0), P3(c, R.y0, R.t0), P3(c, top, end), P3(a, top, end)], [a, 0, c, 0, c, end - R.t0, a, end - R.t0], k, 0.8);
      ramp(s0, s1, kind ?? 'yard');
      continue;
    }
    for (let i = 0; i < R.n; i++) {
      const t = T(i);
      flat(l, r, y(i), t, t + R.run, 'yard', kind ? 0.72 : 1);
      up(l, r, t, y(i) - D.RISE, y(i), 'yard');
      if (kind) seats(m, l, r, y(i), t + R.run - 0.47, kind, P3, i);
    }
    for (const [a, c] of [[s0, l], [r, s1]]) {
      if (c - a < 0.1) continue;
      if (L === 2) {
        q4(m, [P3(a, R.y0, R.t0 - R.run / 2), P3(c, R.y0, R.t0 - R.run / 2), P3(c, top, end - R.run / 2), P3(a, top, end - R.run / 2)], [a, 0, c, 0, c, 9, a, 9], 'yard', 0.95);
        flat(a, c, top, end - R.run / 2, end, 'yard');
        continue;
      }
      for (let i = 0; i < R.n; i++) {
        const t = T(i);
        up(a, c, t - R.run / 2, y(i) - D.RISE, y(i) - D.RISE / 2, 'yard');
        flat(a, c, y(i) - D.RISE / 2, t - R.run / 2, t, 'yard');
        up(a, c, t, y(i) - D.RISE / 2, y(i), 'yard');
        flat(a, c, y(i), t, t + (i + 1 < R.n ? R.run / 2 : R.run), 'yard');
        if (!L)
          /* the side of the half step beside the seats */ for (const [s, g] of [[a, a === s0 ? 0 : -1], [c, c === s1 ? 0 : 1]])
            if (g && i) {
              const f = [P3(s, y(i - 1), t - R.run / 2), P3(s, y(i - 1), t), P3(s, y(i) - D.RISE / 2, t), P3(s, y(i) - D.RISE / 2, t - R.run / 2)] as [V, V, V, V];
              q4(m, g > 0 ? f : [f[1], f[0], f[3], f[2]], [0, 0, 0.4, 0, 0.4, 0.17, 0, 0.17], 'yard', 0.8);
            }
      }
    }
  }
}
/** Plastic shells near the eye, one band of them farther off; from the third level on also what one bumps into. */
function seats(m: Mesh, l: number, r: number, y: number, t: number, k: Skin, p: (s: number, h: number, t: number) => V, row: number) {
  const shell = (a: number, b: number, c: number, back: boolean) => {
    q4(m, [p(a, y + 0.3, t + 0.02), p(b, y + 0.3, t + 0.02), p(b, y + 0.43, t), p(a, y + 0.43, t)], [a, c, b, c, b, c, a, c], k, 0.7);
    q4(m, [p(a, y + 0.43, t), p(b, y + 0.43, t), p(b, y + 0.4, t + 0.36), p(a, y + 0.4, t + 0.36)], [a, c, b, c, b, c, a, c], k, 0.95);
    q4(m, [p(a, y + 0.4, t + 0.36), p(b, y + 0.4, t + 0.36), p(b, y + 0.77, t + 0.45), p(a, y + 0.77, t + 0.45)], [a, c, b, c, b, c, a, c], k, 0.9);
    if (back) q4(m, [p(b, y + 0.3, t + 0.4), p(a, y + 0.3, t + 0.4), p(a, y + 0.77, t + 0.46), p(b, y + 0.77, t + 0.46)], [b, c, a, c, a, c, b, c], k, 0.6);
  };
  if (m.lod) return shell(l, r, row, m.lod === 2);
  const from = m.k.length,
    n = Math.floor((r - l) / 0.5),
    o = l + (r - l - n * 0.5) / 2;
  for (let i = 0; i < n; i++) {
    if (hash(o * 3.1 + i * 7.7 + row * 13.3 + m.seed) < 0.035) continue;
    /* the gaps are real here, so the shader draws none (last number of k); its number of the seat stays */ const c = Math.floor(o / 0.5) * 0.5 + i * 0.5;
    shell(c + 0.03 + (o % 0.5), c + 0.47 + (o % 0.5), row, true);
  }
  for (let e = from + 3; e < m.k.length; e += 4) m.k[e] = 0;
}
/** One piece of the bowl: front wall and fence, rows, walk along the rim, outer wall with its fins, slots through it. */
function bowl(m: Mesh, p: Piece) {
  const L = m.lod,
    len = far(p.A, p.B),
    deep = (far(p.A, p.a) + far(p.B, p.b)) / 2,
    /* depth across the piece, not along its slanting ends */ across = Math.abs((p.a[0] + p.b[0] - p.A[0] - p.B[0]) * (p.B[1] - p.A[1]) - (p.a[1] + p.b[1] - p.A[1] - p.B[1]) * (p.B[0] - p.A[0])) / (2 * len),
    all = Math.min(deep, across),
    pt = (s: number, t: number): P => {
      const g = s / len,
        h = t / all;
      return [mix(mix(p.A[0], p.B[0], g), mix(p.a[0], p.b[0], g), h), mix(mix(p.A[1], p.B[1], g), mix(p.a[1], p.b[1], g), h)];
    },
    P3 = (s: number, y: number, t: number): V => {
      const [u, v] = pt(s, t);
      return [u, y, v];
    },
    t0 = 1.3,
    rim = all - 1.95,
    run = (rim - t0) / D.ROWS,
    slots = p.slots ?? [],
    w = D.SLOT + D.CHEEK;
  const quad = (a: number, b: number, y0: number, y1: number, t: number, s: Skin, ao = 1, back = false) => {
    const c: [V, V, V, V] = [P3(a, y0, t), P3(b, y0, t), P3(b, y1, t), P3(a, y1, t)];
    q4(m, back ? [c[1], c[0], c[3], c[2]] : c, back ? [b, y0, a, y0, a, y1, b, y1] : [a, y0, b, y0, b, y1, a, y1], s, ao, [y0, 9, y0, 9, 9, 0, 9, 0]);
  };
  const flat = (a: number, b: number, y: number, ta: number, tb: number, s: Skin, ao = 1) =>
    q4(m, [P3(a, y, ta), P3(b, y, ta), P3(b, y, tb), P3(a, y, tb)], [a, ta, b, ta, b, tb, a, tb], s, ao);
  const cut = [0, ...slots.flatMap((s) => [Math.max(0, s - w), Math.min(len, s + w)]), len],
    colour = (s: number) => [...p.seats].reverse().find(([f]) => s >= f)![1];
  m.seed += 31;
  for (let i = 0; i < cut.length; i += 2) {
    const a = cut[i],
      b = cut[i + 1];
    if (b - a < 0.6) continue;
    quad(a, b, -0.3, D.FRONT, 0, 'faded');
    flat(a, b, D.FRONT, 0, t0, 'yard');
    rows(m, { at: (s, t) => pt(a + s, t), len: b - a, t0, run, n: D.ROWS, y0: D.FRONT, colour: (s) => colour(a + s), shut: [i > 0 && b - a > 8, i + 2 < cut.length && b - a > 8] });
    if (L < 2) {
      const n = Math.max(1, Math.round((b - a) / 2.6));
      for (let k = 0; k <= n; k++) bar(m, P3(a + ((b - a) * k) / n, D.FRONT, 0.14), P3(a + ((b - a) * k) / n, D.FRONT + 1.25, 0.14), 0.028, 'link');
      for (const y of [0.1, 1.22]) bar(m, P3(a, D.FRONT + y, 0.14), P3(b, D.FRONT + y, 0.14), 0.02, 'link');
      quad(a, b, D.FRONT + 0.1, D.FRONT + 1.22, 0.14, 'link');
      quad(a, b, D.FRONT + 0.1, D.FRONT + 1.22, 0.14, 'link', 1, true);
    }
  }
  /* the walk along the rim goes on over the slots */
  flat(0, len, D.RIM, rim, all - 0.3, 'yard');
  for (const s of slots) slot(m, s, { P3, t0, rim, all, len });
  outer(m, p);
}
interface Cut {
  P3: (s: number, y: number, t: number) => V;
  t0: number;
  rim: number;
  all: number;
  len: number;
}
/** A way through at the height of the pitch, open to the sky between walls that climb with the rows. */
function slot(m: Mesh, s: number, { P3, t0, rim, all, len }: Cut) {
  const l = s - D.SLOT,
    r = s + D.SLOT,
    c = D.CHEEK,
    under = D.RIM - 0.4,
    up = 0.95;
  q4(m, [P3(l, 0, -0.1), P3(r, 0, -0.1), P3(r, 0, all + 0.4), P3(l, 0, all + 0.4)], [0, 0, 2.6, 0, 2.6, all, 0, all], 'yard', 0.8);
  /* profile of a cheek: metres back and top */
  const top = [[0, D.FRONT + 1.05], [t0, D.FRONT + 1.05], [rim, D.RIM + up]];
  for (const [x, out] of [[l, -c], [r, c]]) {
    const inner = out < 0,
      g = (a: [V, V, V, V], u: number[], k: Skin, ao: number) => q4(m, inner ? a : [a[1], a[0], a[3], a[2]], u, k, ao);
    for (let i = 0; i + 1 < top.length; i++) {
      const [ta, ya] = top[i],
        [tb, yb] = top[i + 1];
      g([P3(x, -0.2, ta), P3(x, -0.2, tb), P3(x, yb, tb), P3(x, ya, ta)], [ta, 0, tb, 0, tb, yb, ta, ya], 'render', 0.72);
      const e = x + out;
      if (e > 0 && e < len) {
        const low = (t: number) => (t <= t0 ? D.FRONT : mix(D.FRONT, D.RIM, (t - t0) / (rim - t0)));
        g([P3(e, low(tb), tb), P3(e, low(ta), ta), P3(e, ya, ta), P3(e, yb, tb)], [tb, 0, ta, 0, ta, 1, tb, 1], 'render', 0.9);
      }
      const cap: [V, V, V, V] = [P3(Math.min(x, e), ya, ta), P3(Math.max(x, e), ya, ta), P3(Math.max(x, e), yb, tb), P3(Math.min(x, e), yb, tb)];
      q4(m, cap, [0, ta, c, ta, c, tb, 0, tb], 'cement');
    }
    g([P3(x, -0.2, rim), P3(x, -0.2, all), P3(x, under, all), P3(x, under, rim)], [rim, 0, all, 0, all, under, rim, under], 'render', 0.5);
    const f: [V, V, V, V] = [P3(Math.min(x, x + out), -0.2, 0), P3(Math.max(x, x + out), -0.2, 0), P3(Math.max(x, x + out), D.FRONT + 1.05, 0), P3(Math.min(x, x + out), D.FRONT + 1.05, 0)];
    q4(m, f, [0, 0, c, 0, c, 2, 0, 2], 'faded');
  }
  /* the bridge of the rim: its edge with a wall to lean on, and its underside */
  const e: [V, V, V, V] = [P3(l, under, rim), P3(r, under, rim), P3(r, D.RIM + up, rim), P3(l, D.RIM + up, rim)];
  q4(m, e, [0, under, 2.6, under, 2.6, D.RIM + up, 0, D.RIM + up], 'render', 0.95);
  q4(m, [P3(r, D.RIM, rim + 0.2), P3(l, D.RIM, rim + 0.2), P3(l, D.RIM + up, rim + 0.2), P3(r, D.RIM + up, rim + 0.2)], [0, 0, 2.6, 0, 2.6, 1, 0, 1], 'render', 0.9);
  q4(m, [P3(l, D.RIM + up, rim), P3(r, D.RIM + up, rim), P3(r, D.RIM + up, rim + 0.2), P3(l, D.RIM + up, rim + 0.2)], [0, 0, 2.6, 0, 2.6, 0.2, 0, 0.2], 'cement');
  q4(m, [P3(l, under, all), P3(r, under, all), P3(r, under, rim), P3(l, under, rim)], [0, 0, 2.6, 0, 2.6, 1.5, 0, 1.5], 'yard', 0.4);
}
/** The wall outside: buff render between dark red fins, an arched window in each field. */
function outer(m: Mesh, p: Piece) {
  const L = m.lod,
    A = p.b,
    B = p.a,
    len = far(A, B),
    front = far(p.A, p.B),
    n = Math.max(1, Math.round(len / 4.15)),
    w = len / n,
    ux = (B[0] - A[0]) / len,
    uv = (B[1] - A[1]) / len,
    turn = Math.atan2(uv, ux),
    on = (a: number, d: number): P => [A[0] + ux * a - uv * d, A[1] + uv * a + ux * d],
    gates = (p.slots ?? []).map((s) => len * (1 - s / front)),
    gap = p.stair && [len - p.stair[1], len - p.stair[0]],
    holes: Hole[] = gates.map((a) => ({ a, y: 0, w: D.SLOT, h: 2.7, rise: 1.05, deep: 0.4, back: null, door: true }));
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * w,
      k = hash(i * 5.3 + len);
    if (gates.some((g) => Math.abs(g - a) < 2.8)) continue;
    holes.push({ a, y: 3.35, w: Math.min(1.2, w * 0.3), h: 0.85, rise: 0.95, deep: 0.22, back: k < 0.68 ? 'glass' : k < 0.78 ? 'blue' : 'dark' });
    if (gap && a > gap[0] - 1 && a < gap[1] + 1) continue;
    if (p.doors) holes.push({ a, y: 0, w: k < 0.35 ? 0.6 : Math.min(1.35, w * 0.34), h: k < 0.35 ? 2.2 : 2.35, deep: 0.25, back: k < 0.35 ? 'blue' : k < 0.7 ? 'maroon' : 'glass', door: false });
  }
  const o = { holes, foot: 0 },
    cuts = gap ? [0, gap[0], gap[1], len] : [0, len];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]],
      open = !!gap && i === 1,
      top = open ? D.RIM : D.PARAPET,
      f = plane(D.toWorld(...A), D.toWorld(...B)),
      Y = D.AT.y;
    m.sheet((s, y, d) => f(s, y + Y, d), a, b, DEEP, top, { skin: 'render', ...o, lid: top });
    if (open) {
      const c = [on(b, -0.3), on(a, -0.3), on(a, 0), on(b, 0)];
      q4(m, [c[2], c[3], c[0], c[1]].map(([u, v]) => [u, D.RIM, v]) as [V, V, V, V], [0, 0, b - a, 0, b - a, 0.3, 0, 0.3], 'yard');
      continue;
    }
    face(m, on(b, -0.3), on(a, -0.3), D.RIM, top, 'render', { ao: 0.9 });
    const c = [on(a, 0.04), on(b, 0.04), on(b, -0.34), on(a, -0.34)];
    q4(m, c.map(([u, v]) => [u, top, v]) as [V, V, V, V], [0, 0, b - a, 0, b - a, 0.38, 0, 0.38], 'cement');
  }
  if (L < 3)
    for (let i = 0; i <= n; i++) {
      const a = Math.min(len - 0.27, Math.max(0.27, i * w));
      if (gates.some((g) => Math.abs(g - a) < D.SLOT + 0.35) || (gap && a > gap[0] + 0.1 && a < gap[1] - 0.1)) continue;
      const [u, v] = on(a, 0.24);
      m.seed += 13;
      block(m, u, v, 0.27, 0.5, DEEP, D.FIN, 'maroon', { turn });
      if (L < 2) block(m, u, v, 0.36, 0.6, D.FIN, D.FIN + 0.12, 'cement', { turn, hang: true });
    }
  if (p.stair) stairs(m, on, gap![0], gap![1]);
}
/** The stair outside: a landing at the gap in the parapet, then down along the wall (towards larger a). */
function stairs(m: Mesh, on: (a: number, d: number) => P, a0: number, a1: number) {
  const land = a0 + 2.6,
    foot = a1 + 0.6,
    [d0, d1] = [0.05, 3.3],
    n = m.lod < 2 ? 34 : 1,
    v3 = (a: number, d: number, y: number): V => {
      const [u, v] = on(a, d);
      return [u, y, v];
    },
    h = (a: number) => (a <= land ? D.RIM : mix(D.RIM, 0, Math.min(1, (a - land) / (foot - land))));
  q4(m, [v3(a0, d0 - 0.35, D.RIM), v3(a0, d1, D.RIM), v3(land, d1, D.RIM), v3(land, d0 - 0.35, D.RIM)], [0, 0, 3.3, 0, 3.3, 2.6, 0, 2.6], 'yard');
  for (let i = 0; i < n; i++) {
    const a = mix(land, foot, i / n),
      b = mix(land, foot, (i + 1) / n),
      y = n === 1 ? h(a) : h(b),
      z = h(b);
    if (n > 1) q4(m, [v3(a, d1, y), v3(a, d0, y), v3(a, d0, h(a)), v3(a, d1, h(a))], [0, 0, 3.2, 0, 3.2, 0.17, 0, 0.17], 'cement', 0.85);
    q4(m, [v3(a, d0, y), v3(a, d1, y), v3(b, d1, z), v3(b, d0, z)], [0, a, 3.2, a, 3.2, b, 0, b], 'yard');
  }
  const side = (d: number, out: boolean, up: number) => {
    const c: [V, V, V, V][] = [
      [v3(a0, d, DEEP), v3(land, d, DEEP), v3(land, d, D.RIM + up), v3(a0, d, D.RIM + up)],
      [v3(land, d, DEEP), v3(foot, d, DEEP), v3(foot, d, up), v3(land, d, D.RIM + up)],
    ];
    for (const [i, e] of c.entries()) {
      const [s, t] = i ? [land, foot] : [a0, land];
      q4(m, out ? e : [e[1], e[0], e[3], e[2]], out ? [s, 0, t, 0, t, i ? up : 6, s, 6] : [t, 0, s, 0, s, 6, t, i ? up : 6], 'render', 0.95);
    }
  };
  side(d1 + 0.22, true, 0.9);
  side(d1, false, 0.9);
  for (const [a, b] of [[a0, land], [land, foot]]) {
    const y = [h(a) + 0.9, h(b) + 0.9];
    q4(m, [v3(a, d1, y[0]), v3(a, d1 + 0.22, y[0]), v3(b, d1 + 0.22, y[1]), v3(b, d1, y[1])], [0, 0, 0.22, 0, 0.22, 5, 0, 5], 'cement');
  }
  /* the end of the landing */ q4(m, [v3(a0, -0.3, DEEP), v3(a0, d1 + 0.22, DEEP), v3(a0, d1 + 0.22, D.RIM + 0.9), v3(a0, -0.3, D.RIM + 0.9)], [0, 0, 3.5, 0, 3.5, 7, 0, 7], 'render');
  q4(m, [v3(a0 + 0.01, d1, D.RIM), v3(a0 + 0.01, -0.3, D.RIM), v3(a0 + 0.01, -0.3, D.RIM + 0.9), v3(a0 + 0.01, d1, D.RIM + 0.9)], [0, 0, 3.5, 0, 3.5, 1, 0, 1], 'render');
}

/** A house of plain walls: outline against the clock seen from above, holes and piers for each side. */
const walls = (m: Mesh, p: P[], y0: number, y1: number, s: Skin, holes: (len: number, side: number) => Hole[] = () => []) =>
  p.forEach((A, i) => face(m, A, p[(i + 1) % p.length], y0, y1, s, { holes: holes(far(A, p[(i + 1) % p.length]), i), foot: y0 + 1.7 }));
const rect = (u0: number, v0: number, u1: number, v1: number): P[] => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
/** Stripes of another paint that stand out of a wall, n of them from end to end. */
function piers(m: Mesh, A: P, B: P, n: number, w: number, d: number, y0: number, y1: number, s: Skin, skip = (_: number) => false) {
  const l = far(A, B),
    u = (B[0] - A[0]) / l,
    v = (B[1] - A[1]) / l;
  for (let i = 0; i <= n; i++) {
    const a = Math.min(l - w / 2, Math.max(w / 2, (l * i) / n));
    if (skip(a)) continue;
    block(m, A[0] + u * a - (v * d) / 2, A[1] + v * a + (u * d) / 2, w / 2, d / 2 + 0.02, y0, y1, s, { turn: Math.atan2(v, u) });
  }
}
function main(m: Mesh) {
  const L = m.lod,
    { u0, u1, front, low, edge, mid, high, back, end, wide } = D.MAIN,
    B = D.BOX,
    W = u1 - u0,
    y1 = D.FRONT + low * D.RISE,
    pt = (s: number, t: number): P => [u1 - s, front + t],
    run = 0.78,
    bays = Math.round(W / 6),
    colour = (s: number): Seats => (s < W * 0.28 ? 'seatgrey' : s > W * 0.72 ? 'seatpale' : 'seatred');
  /* seen from the pitch: front wall, gangway, lower rows, wall of the passage, upper rows */
  face(m, [u1, front], [u0, front], -0.3, D.FRONT, 'faded');
  q4(m, [[u1, D.FRONT, front], [u0, D.FRONT, front], [u0, D.FRONT, front + 1.3], [u1, D.FRONT, front + 1.3]], [0, 0, W, 0, W, 1.3, 0, 1.3], 'yard');
  rows(m, { at: pt, len: W, t0: 1.3, run, n: low, y0: D.FRONT, colour });
  const lowEnd = front + 1.3 + low * run;
  q4(m, [[u1, y1, lowEnd], [u0, y1, lowEnd], [u0, y1, mid], [u1, y1, mid]], [0, 0, W, 0, W, 2, 0, 2], 'yard', 0.9);
  for (let b = 0; b < bays; b++) block(m, u1 - ((b + 0.5) * W) / bays, edge, W / bays / 2 - AISLE - 0.1, 0.1, y1 - 0.02, y1 + 0.85, 'cream', { top: 'cement' });
  const up: [number, number][] = [[0, u1 - B.u1], [u1 - B.u0, W]],
    deep = (back - 1.3 - mid) / high,
    y2 = y1 + high * D.RISE;
  for (const [a, b] of up) {
    rows(m, { at: (s, t) => pt(a + s, t), len: b - a, t0: mid - front, run: deep, n: high, y0: y1, colour: (s) => colour(a + s) });
    q4(m, [[u1 - a, y2, back - 1.3], [u1 - b, y2, back - 1.3], [u1 - b, y2, back], [u1 - a, y2, back]], [0, 0, 20, 0, 20, 1.3, 0, 1.3], 'yard', 0.8);
  }
  if (L < 2) {
    const n = Math.round(W / 2.6);
    for (let k = 0; k <= n; k++) bar(m, [u0 + (W * k) / n, D.FRONT, front + 0.14], [u0 + (W * k) / n, D.FRONT + 1.05, front + 0.14], 0.028, 'link');
    for (const y of [0.55, 1.05]) bar(m, [u0, D.FRONT + y, front + 0.14], [u1, D.FRONT + y, front + 0.14], 0.022, 'link');
  }
  /* the box in the middle: a floor of its own, armchairs, a slab over it on pillars */
  const bw = B.u1 - B.u0,
    bm = (B.u0 + B.u1) / 2,
    f = B.v + 0.8;
  face(m, [B.u1, f], [B.u0, f], y1, B.y + 0.9, 'cream', { lid: B.y + 0.9 });
  face(m, [B.u0, f + 0.2], [B.u1, f + 0.2], B.y, B.y + 0.9, 'cream', { ao: 0.8 });
  q4(m, [[B.u1, B.y + 0.9, f], [B.u0, B.y + 0.9, f], [B.u0, B.y + 0.9, f + 0.2], [B.u1, B.y + 0.9, f + 0.2]], [0, 0, bw, 0, bw, 0.2, 0, 0.2], 'cement');
  q4(m, [[B.u1, B.y, f + 0.2], [B.u0, B.y, f + 0.2], [B.u0, B.y, back], [B.u1, B.y, back]], [0, 0, bw, 0, bw, 6, 0, 6], 'slab', 0.7);
  for (const s of [-1, 1]) block(m, bm + s * (bw / 2 - 0.1), (f + back) / 2, 0.1, (back - f) / 2, y1, y2 + 0.95, 'cream', { top: 'cement' });
  block(m, bm, (f + back) / 2 - 0.3, bw / 2 + 0.5, (back - f) / 2 + 0.6, B.lid, B.lid + 0.32, 'cream', { hang: true, top: 'yard' });
  for (let i = 0; i < 5; i++) block(m, B.u0 + 0.4 + ((bw - 0.8) * i) / 4, f + 0.45, 0.15, 0.15, B.y, B.lid, 'white');
  if (L < 3)
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 16; i++) {
        const u = B.u0 + 1.4 + (i * (bw - 2.8)) / 15,
          v = f + 2 + r * 1.6;
        block(m, u, v, 0.33, 0.33, B.y, B.y + 0.45, 'maroon');
        block(m, u, v + 0.36, 0.33, 0.09, B.y, B.y + 1.02, 'maroon');
      }
  /* back wall under the roof with a strip of windows */
  const R = D.ROOF,
    lid = R.low;
  face(m, [u1, back], [u0, back], y1, 8.4, 'maroon', {
    foot: y2,
    holes: [...every(W, W / 8, (a) => ({ a, y: y2, w: 0.55, h: 2.1, deep: 0.18, back: 'dark' as Skin })).filter(({ a }) => u1 - a > B.u1 + 1 || u1 - a < B.u0 - 1), ...[-1, 1].map((s) => ({ a: u1 - bm + s * 4, y: B.y, w: 0.9, h: 2.3, deep: 0.25, back: 'glass' as Skin }))],
  });
  face(m, [u1, back], [u0, back], 8.4, lid, 'cream', { foot: 0, holes: every(W, 2.9, (a) => ({ a, y: 8.65, w: 1.2, h: 1.25, deep: 0.16, back: 'glass' as Skin })) });
  /* side walls of both flights climb with them */
  const hi = (v: number) => (v < front + 1.3 ? D.FRONT + 1 : v < lowEnd ? mix(D.FRONT, y1, (v - front - 1.3) / (lowEnd - front - 1.3)) + 1 : v < mid ? y1 + 1 : Math.min(y2, mix(y1, y2, (v - mid) / (back - 1.3 - mid))) + 1),
    prof = [front, front + 1.3, lowEnd, mid, back - 1.3, back];
  for (const [u, s] of [[u0, -1], [u1, 1]] as const) {
    const crest = (from: number, dir: number) => (a: number) => hi(from + dir * a);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [a, b] = [prof[i], prof[i + 1]],
        l = b - a,
        o = u + s * 0.12,
        n = u - s * 0.12,
        /* outside faces away from the stand */ A: P = s > 0 ? [o, b] : [o, a],
        Z: P = s > 0 ? [o, a] : [o, b];
      face(m, A, Z, DEEP, 9, 'render', { crest: s > 0 ? crest(b - 1e-4, -1) : crest(a + 1e-4, 1), foot: 0 });
      face(m, [n, Z[1]], [n, A[1]], 0.9, 9, 'render', { crest: s > 0 ? crest(a + 1e-4, 1) : crest(b - 1e-4, -1), foot: 0, ao: 0.85 });
      q4(m, [[u - 0.14, hi(b - 1e-4), b], [u + 0.14, hi(b - 1e-4), b], [u + 0.14, hi(a + 1e-4), a], [u - 0.14, hi(a + 1e-4), a]], [0, 0, 0.28, 0, 0.28, l, 0, l], 'cement');
    }
    block(m, u, front - 0.02, 0.14, 0.02, -0.3, D.FRONT + 1, 'render');
  }
  /* the house behind: three storeys, its east end an open frame */
  const S = [0.75, 4.1, 7.35],
    n = 18,
    len = wide - u0,
    P0 = D.PORCH,
    win = (l: number, k: number, skip = (_: number, __: number) => false) =>
      S.flatMap((y, i) => Array.from({ length: k }, (_, j) => ({ a: ((j + 0.5) * l) / k, y, w: 1.15, h: 1.75, deep: 0.2, back: (hash(j * 3 + i * 17 + k) < 0.75 ? 'glass' : 'dark') as Skin })).filter((h) => !skip(h.a, i)));
  const door = (a: number) => a + u0 > P0.u0 - 0.7 && a + u0 < P0.u1 + 0.7;
  face(m, [u0, end], [wide, end], DEEP, R.rear, 'render', { foot: 0, holes: [...win(len, n, (a, i) => !i && door(a)), { a: (P0.u0 + P0.u1) / 2 - u0, y: 0.32, w: 1.6, h: 2.7, deep: 0.4, back: 'glass' }] });
  piers(m, [u0, end], [wide, end], n, 0.5, 0.45, DEEP, R.rear, 'maroon', (a) => door(a));
  face(m, [wide, end], [wide, back], DEEP, R.top, 'render', { foot: 0, holes: win(end - back, 3), crest: (a) => mix(R.rear, R.top, a / (end - back)) });
  face(m, [u0, back], [u0, end], DEEP, R.top, 'render', { foot: 0, holes: win(end - back, 4), crest: (a) => mix(R.top, R.rear, a / (end - back)) });
  piers(m, [u0, back], [u0, end], 4, 0.45, 0.35, DEEP, R.low, 'maroon');
  face(m, [wide, back], [u1, back], DEEP, R.low, 'render', { foot: 0 });
  for (const v of [62.2, 66.3, 70.4, end - 0.3]) block(m, u1 - 0.3, v, 0.24, 0.24, DEEP, R.low, 'render');
  for (const y of [3.7, 7]) block(m, (wide + u1) / 2, (back + end) / 2, (u1 - wide) / 2, (end - back) / 2, y, y + 0.3, 'yard', { hang: true });
  q4(m, [[wide, 0, end], [u1, 0, end], [u1, 0, back], [wide, 0, back]], [0, 0, 5, 0, 5, 16, 0, 16], 'yard', 0.6);
  /* porch over the way in */
  block(m, (P0.u0 + P0.u1) / 2, (end + P0.v) / 2, (P0.u1 - P0.u0) / 2 + 0.3, (P0.v - end) / 2, P0.y, P0.y + 0.55, 'maroon', { hang: true, top: 'yard' });
  block(m, (P0.u0 + P0.u1) / 2, (end + P0.v) / 2, (P0.u1 - P0.u0) / 2, (P0.v - end) / 2 - 0.3, DEEP, 0.3, 'slab');
  for (const u of [P0.u0 + 0.25, P0.u1 - 0.25]) block(m, u, P0.v - 0.5, 0.22, 0.22, 0.28, P0.y, 'cream');
  roof(m);
}
/** The roof of the main stand: a high dark red edge to the pitch, falling to the back. */
function roof(m: Mesh) {
  const { v0, v1, low, top, rear } = D.ROOF,
    a = D.MAIN.u0 - 0.5,
    b = D.MAIN.u1 + 0.5,
    W = b - a;
  face(m, [b, v0], [a, v0], low, top, 'maroon', { foot: 0 });
  face(m, [a, v1], [b, v1], low + 0.9, rear, 'maroon', { foot: 0 });
  for (const [A, Z, back] of [[[a, v0], [a, v1], false], [[b, v1], [b, v0], true]] as [P, P, boolean][])
    face(m, A, Z, low, top, 'maroon', { foot: 0, crest: (s) => mix(top, rear, back ? 1 - s / (v1 - v0) : s / (v1 - v0)) });
  q4(m, [[a, rear, v1], [b, rear, v1], [b, top, v0], [a, top, v0]], [0, 0, W, 0, W, 21, 0, 21], 'sheet');
  q4(m, [[a, low, v0], [b, low, v0], [b, low, D.MAIN.back], [a, low, D.MAIN.back]], [0, 0, W, 0, W, 4.6, 0, 4.6], 'sheet', 0.45);
  q4(m, [[a, low + 0.9, D.MAIN.end], [b, low + 0.9, D.MAIN.end], [b, low + 0.9, v1], [a, low + 0.9, v1]].reverse() as [V, V, V, V], [0, 0, W, 0, W, 1, 0, 1], 'sheet', 0.5);
  /* under the open frame at the east end */
  const e = D.MAIN.wide;
  q4(m, [[e, low, D.MAIN.back], [b, low, D.MAIN.back], [b, low, v1], [e, low, v1]], [0, 0, 6, 0, 6, 17, 0, 17], 'yard', 0.5);
  if (m.lod === 3) return;
  const n = 14;
  for (let i = 0; i <= n; i++) block(m, a + 0.3 + ((W - 0.6) * i) / n, (v0 + D.MAIN.back) / 2, 0.11, (D.MAIN.back - v0) / 2, low - 0.42, low + 0.02, 'maroon', { hang: true });
  block(m, (a + b) / 2, v0 + 0.09, W / 2, 0.14, low - 0.1, low + 0.12, 'cream', { hang: true });
  /* panes in the roof, half of them clouded */
  for (let i = 0; i < 12; i++) {
    const u = a + 4 + ((W - 8) * i) / 11,
      y = (v: number) => mix(top, rear, (v - v0) / (v1 - v0)) + 0.05;
    q4(m, [[u - 0.6, y(61.5), 61.5], [u + 0.6, y(61.5), 61.5], [u + 0.6, y(57.5), 57.5], [u - 0.6, y(57.5), 57.5]], [0, 0, 1.2, 0, 1.2, 4, 0, 4], 'cream');
  }
}
/** Pitch, ends of concrete, track, ground up to the stands: rings round the middle, so nothing lies on anything else. */
function pitch(m: Mesh) {
  const L = m.lod,
    O = D.OVAL,
    c = D.PITCH,
    T = D.TURF,
    wide = D.LANES.n * D.LANES.w,
    straight = O.east - O.west,
    bend = Math.PI * Math.sqrt((O.a * O.a + O.b * O.b) / 2),
    all = 2 * (straight + bend);
  /** place on the inner kerb and the way out of it, t from 0 to 4: south straight, east end, north straight, west end */
  const kerb = (t: number): { p: P; n: P; s: number } => {
    const k = Math.floor(t) & 3,
      f = t - Math.floor(t);
    if (k === 0) return { p: [mix(O.west, O.east, f), c.v + O.b], n: [0, 1], s: f * straight };
    if (k === 2) return { p: [mix(O.east, O.west, f), c.v - O.b], n: [0, -1], s: straight + bend + f * straight };
    const g = Math.PI * (k === 1 ? 0.5 - f : 1.5 - f),
      n: P = [Math.cos(g) / O.a, Math.sin(g) / O.b],
      l = Math.hypot(...n);
    return { p: [(k === 1 ? O.east : O.west) + O.a * Math.cos(g), c.v + O.b * Math.sin(g)], n: [n[0] / l, n[1] / l], s: (k === 1 ? straight : 2 * straight + bend) + f * bend };
  };
  const out = (t: number, d: number): P => {
      const { p, n } = kerb(t);
      return [p[0] + n[0] * d, p[1] + n[1] * d];
    },
    way = (p: P) => Math.atan2(p[1] - c.v, p[0] - c.u),
    turn = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI,
    /** the spot of the kerb whose ray from the middle goes through a corner */ hit = (q: P, d: number) => {
      const n = 200,
        w = way(q),
        f = (t: number) => turn(way(out(t, d)) - w);
      for (let i = 0; i < n; i++) {
        let a = (4 * i) / n,
          b = (4 * (i + 1)) / n;
        if (Math.abs(f(a)) > 1 || f(a) < 0 !== f(b) > 0) continue;
        for (let k = 0; k < 40; k++) {
          const h = (a + b) / 2;
          if (f(h) < 0 === f(a) < 0) a = h;
          else b = h;
        }
        return a;
      }
      return 0;
    };
  const corners: P[] = [[T.u0, T.v0], [T.u1, T.v0], [T.u1, T.v1], [T.u0, T.v1]],
    per = [28, 20, 14, 7][L],
    /* where the turf meets the round ends */ meet = corners.map(([u, v]): P => {
      const e = u < 0 ? O.west : O.east;
      return [u, c.v + Math.sign(v - c.v) * O.b * Math.sqrt(1 - ((u - e) / O.a) ** 2)];
    }),
    list = [
      ...Array.from({ length: per * 4 }, (_, i) => i / per),
      ...D.FACE.map((q) => hit(q, wide)),
      ...meet.map((q) => hit(q, 0)),
    ].sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 1e-4);
  const ray = (q: P, lim: (d: P) => number): P => {
      const d: P = [q[0] - c.u, q[1] - c.v],
        k = lim(d);
      return [c.u + d[0] * k, c.v + d[1] * k];
    },
    turf = (q: P) => ray(q, (d) => Math.min(1, d[0] > 0 ? (T.u1 - c.u) / d[0] : d[0] < 0 ? (T.u0 - c.u) / d[0] : 1)),
    wallAt = (q: P) =>
      ray(q, (d) => {
        let k = 9;
        D.FACE.forEach((A, i) => {
          const B = D.FACE[(i + 1) % D.FACE.length],
            e = [B[0] - A[0], B[1] - A[1]],
            det = d[0] * e[1] - d[1] * e[0],
            r = ((A[0] - c.u) * e[1] - (A[1] - c.v) * e[0]) / det,
            s = ((A[0] - c.u) * d[1] - (A[1] - c.v) * d[0]) / det;
          if (r > 0 && s > -1e-3 && s < 1.001) k = Math.min(k, r);
        });
        return k;
      }),
    uv = (p: P): P => [p[0] - c.u, p[1] - c.v];
  list.forEach((t, i) => {
    const e = list[(i + 1) % list.length] + (i + 1 === list.length ? 4 : 0),
      [A, B] = [out(t, 0), out(e, 0)],
      [a, b] = [turf(A), turf(B)],
      sa = kerb(t).s,
      sb = i + 1 === list.length ? all : kerb(e).s,
      h = (q: P, k: number): P => [mix(c.u, q[0], k), mix(c.v, q[1], k)];
    /* seen from above the way round goes with u in the south, that is against the clock */
    for (const [k0, k1] of [[0.02, 0.5], [0.5, 1]]) {
      const q = [h(a, k0), h(a, k1), h(b, k1), h(b, k0)];
      q4(m, q.map(([u, v]) => [u, 0, v]) as [V, V, V, V], q.flatMap(uv), 'turf');
    }
    const strip = (p: P[], s: Skin, w: number[]) => q4(m, p.map(([u, v]) => [u, 0, v]) as [V, V, V, V], w, s);
    if (far(a, A) + far(b, B) > 0.02) strip([a, A, B, b], 'yard', [a, A, B, b].flat());
    const [C, G] = [out(t, wide), out(e, wide)];
    strip([A, C, G, B], 'track', [0, sa, wide, sa, wide, sb, 0, sb]);
    const [w, x] = [wallAt(C), wallAt(G)],
      [da, db] = [far(C, w), far(G, x)];
    strip([C, w, x, G], 'track', [wide + 0.3, sa, wide + 0.3 + da, sa, wide + 0.3 + db, sb, wide + 0.3, sb]);
  });
  const core = Array.from({ length: 12 }, (_, i): P => [c.u + Math.cos((-i * Math.PI) / 6) * 1.6, c.v + Math.sin((-i * Math.PI) / 6) * 1.6]);
  floor(m, core, -0.012, 'turf', uv);
  if (L < 3) things(m);
}
/** Goals, corner posts, benches under a roof, blank boards along the north wall. */
function things(m: Mesh) {
  const c = D.PITCH,
    L = m.lod;
  for (const s of [-1, 1]) {
    const u = c.u + s * 52.5,
      w = 3.66,
      h = 2.44,
      b = u + s * 1.9,
      r = 0.06,
      P = (a: number, y: number, v: number): V => [a, y, c.v + v];
    for (const v of [-w - r, w + r]) {
      bar(m, P(u, 0, v), P(u, h + 2 * r, v), r, 'white');
      if (L < 2) {
        bar(m, P(u, h, v), P(u + s * 0.8, h, v), 0.025, 'white');
        bar(m, P(u + s * 0.8, h, v), P(b, 0, v), 0.025, 'white');
        bar(m, P(u, 0.03, v), P(b, 0.03, v), 0.025, 'white');
      }
    }
    bar(m, P(u, h + r, -w), P(u, h + r, w), r, 'white');
    if (L < 2) {
      bar(m, P(b, 0.03, -w), P(b, 0.03, w), 0.025, 'white');
      bar(m, P(u + s * 0.8, h, -w), P(u + s * 0.8, h, w), 0.02, 'white');
      const net = (q: [V, V, V, V], a: number, y: number) => {
        for (const o of [q, [q[1], q[0], q[3], q[2]] as [V, V, V, V]]) {
          const f = m.k.length;
          q4(m, o, [0, 0, a, 0, a, y, 0, y], 'link', 1);
          /* white cord */ for (let e = f + 3; e < m.k.length; e += 4) m.k[e] = 128;
        }
      };
      net([P(b, 0, -w), P(b, 0, w), P(u + s * 0.8, h, w), P(u + s * 0.8, h, -w)], 7.3, 2.7);
      net([P(u + s * 0.8, h, -w), P(u + s * 0.8, h, w), P(u, h, w), P(u, h, -w)], 7.3, 0.8);
      for (const v of [-w, w]) net([P(u, 0, v), P(b, 0, v), P(u + s * 0.8, h, v), P(u, h, v)], 1.9, 2.4);
      for (const v of [-34, 34]) bar(m, P(u, 0, v), P(u, 1.5, v), 0.02, 'white');
    }
  }
  /* benches in front of the main stand; their places are a guess */
  for (const u of [-16, 8]) {
    const v = 41.2;
    block(m, u, v - 0.35, 2.6, 0.22, 0.02, 0.45, 'seatgrey');
    block(m, u, v, 2.75, 0.04, 0, 2, 'cement');
    for (const e of [-2.72, 2.72]) block(m, u + e, v - 0.65, 0.04, 0.65, 0, 2, 'cement');
    block(m, u, v - 0.7, 2.8, 0.75, 2, 2.06, 'sheet', { hang: true });
  }
  const paint: Skin[] = ['maroon', 'blue', 'white', 'red', 'white', 'cement'];
  for (let i = 0; i < 17; i++) {
    if (hash(i * 9.1) < 0.16) continue;
    const u = -44 + i * 5.7 + hash(i) * 1.1;
    block(m, u, -46.9 + hash(i + 40) * 0.25, 1.9, 0.05, 0.03, 0.95, paint[Math.floor(hash(i * 2.3) * 6)], { turn: (hash(i * 4.4) - 0.5) * 0.05 });
  }
}
/** Boards on the rim, without a word on them: frames of pipe, sheets, a row of lamps above. */
function boards(m: Mesh) {
  for (const b of D.BOARDS) {
    const c = Math.cos(b.turn),
      s = Math.sin(b.turn),
      p = (a: number, d: number): P => [b.at[0] + a * c - d * s, b.at[1] + a * s + d * c],
      y0 = D.RIM + b.y,
      y1 = y0 + b.h,
      n = Math.max(1, Math.round(b.w / 3.2)),
      /* the way to the pitch */ k = p(0, 1)[1] * Math.sign(b.at[1]) < b.at[1] * Math.sign(b.at[1]) ? 1 : -1;
    block(m, ...p(0, 0), b.w / 2, 0.09, y0, y1, b.kind === 'score' ? 'dark' : b.kind === 'grey' ? 'tin' : 'cream', { turn: b.turn, hang: true });
    if (m.lod > 2) continue;
    if (b.kind === 'blank') {
      /* a border and a star of eight points, nothing else */
      for (const [a, w, y, h] of [[0, b.w / 2 - 0.25, y0 + 0.3, 0.07], [0, b.w / 2 - 0.25, y1 - 0.37, 0.07]] as const) block(m, ...p(a, k * 0.1), w, 0.015, y, y + h, 'maroon', { turn: b.turn });
      if (m.lod < 2) for (const e of [-1, 1]) block(m, ...p(e * (b.w / 2 - 0.32), k * 0.1), 0.035, 0.015, y0 + 0.3, y1 - 0.3, 'maroon', { turn: b.turn });
    }
    for (let i = 0; i <= n; i++) {
      const a = -b.w / 2 + 0.15 + ((b.w - 0.3) * i) / n;
      bar(m, [p(a, -k * 0.16)[0], D.RIM, p(a, -k * 0.16)[1]], [p(a, -k * 0.16)[0], y1 + 0.1, p(a, -k * 0.16)[1]], 0.06, 'iron');
      if (m.lod < 2) bar(m, [p(a, -k * 0.16)[0], y0 + b.h * 0.6, p(a, -k * 0.16)[1]], [p(a, -k * 0.75)[0], D.PARAPET, p(a, -k * 0.75)[1]], 0.035, 'iron');
    }
    if (b.walk && m.lod < 2) {
      for (const d of [0.1, 0.8]) bar(m, [p(-b.w / 2 - 0.4, k * d)[0], y1 + 0.3, p(-b.w / 2 - 0.4, k * d)[1]], [p(b.w / 2 + 0.4, k * d)[0], y1 + 0.3, p(b.w / 2 + 0.4, k * d)[1]], 0.03, 'iron');
      for (let i = 0; i <= n * 2; i++) {
        const a = -b.w / 2 + (b.w * i) / n / 2,
          [q, r] = [p(a, k * 0.1), p(a, k * 0.8)];
        bar(m, [q[0], y1 + 0.3, q[1]], [r[0], y1 + 0.3, r[1]], 0.022, 'iron');
        if (i & 1) block(m, ...p(a, k * 0.85), 0.16, 0.1, y1 + 0.2, y1 + 0.36, 'iron', { turn: b.turn, hang: true });
      }
    }
  }
}
/** A two-pitch roof of sheets, ridge along u, with its gables. */
function gables(m: Mesh, u0: number, v0: number, u1: number, v1: number, eaves: number, ridge: number, wall: Skin, over = 0.6) {
  const v = (v0 + v1) / 2,
    W = u1 - u0 + 2 * over,
    d = (v1 - v0) / 2,
    y0 = eaves - ((ridge - eaves) * over) / d,
    l = Math.hypot(d + over, ridge - y0);
  q4(m, [[u0 - over, y0, v1 + over], [u1 + over, y0, v1 + over], [u1 + over, ridge, v], [u0 - over, ridge, v]], [0, 0, W, 0, W, l, 0, l], 'sheet');
  q4(m, [[u1 + over, y0, v0 - over], [u0 - over, y0, v0 - over], [u0 - over, ridge, v], [u1 + over, ridge, v]], [0, 0, W, 0, W, l, 0, l], 'sheet');
  for (const [A, B] of [[[u1, v1], [u1, v0]], [[u0, v0], [u0, v1]]] as [P, P][]) {
    const o = far(A, B) / 2,
      n = [m.v(at(A[0], eaves, A[1]), [0, 0, 0], 0, eaves, wall), m.v(at(B[0], eaves, B[1]), [0, 0, 0], o * 2, eaves, wall), m.v(at(A[0], ridge, v), [0, 0, 0], o, ridge, wall)],
      w = D.toWorld(A[0] > (u0 + u1) / 2 ? 1 : -1, 0),
      z = D.toWorld(0, 0);
    for (const e of n) ((m.n[e * 3] = w[0] - z[0]), (m.n[e * 3 + 2] = w[1] - z[1]));
    m.i.push(...n);
  }
  /* the edge of the sheets seen from the side, and their underside */
  for (const s of [-1, 1]) {
    const e = s > 0 ? v1 + over : v0 - over,
      c: P[] = s > 0 ? [[u0 - over, e], [u1 + over, e]] : [[u1 + over, e], [u0 - over, e]];
    face(m, c[0], c[1], y0 - 0.22, y0, 'maroon', { foot: -9 });
    if (m.lod < 3) {
      const i = s > 0 ? v1 : v0,
        q: [V, V, V, V] = [[c[0][0], y0 - 0.2, i], [c[1][0], y0 - 0.2, i], [c[1][0], y0 - 0.2, e], [c[0][0], y0 - 0.2, e]];
      q4(m, q, [0, 0, W, 0, W, over, 0, over], 'sheet', 0.5);
    }
  }
}
function halls(m: Mesh) {
  const G = D.GYM,
    H = D.HALL,
    glass = (n: number): Skin => (hash(n) < 0.8 ? 'glass' : 'dark');
  /* the big sports hall north of the bowl */
  const gy = G.y,
    gp = rect(G.u0, G.v0, G.u1, G.v1);
  walls(m, gp, DEEP, G.eaves, 'cream', (l, side) => {
    const n = side & 1 ? G.ends : G.bays;
    return Array.from({ length: n }, (_, i): Hole[] => {
      const a = ((i + 0.5) * l) / n,
        w = l / n / 2 - 0.95;
      if (side === 2 && Math.abs(i - (n - 1) / 2) < 1) return [{ a, y: gy + 0.45, w: 1.5, h: 2.8, deep: 0.35, back: 'glass' }, { a, y: gy + 7.4, w, h: 2.3, deep: 0.25, back: glass(i + 3) }];
      return [{ a, y: gy + 7.4, w, h: 2.3, deep: 0.25, back: glass(i + side * 9) }, ...(side === 0 ? [] : [{ a, y: gy + 1.4, w: w * 0.8, h: 1.7, deep: 0.25, back: glass(i + side * 5) }])];
    }).flat();
  });
  gp.forEach((A, i) => {
    const B = gp[(i + 1) % 4];
    piers(m, A, B, i & 1 ? G.ends : G.bays, 0.95, 0.55, DEEP, G.eaves - 0.9, 'maroon');
    const l = far(A, B),
      f = plane(D.toWorld(...A), D.toWorld(...B), 0.6);
    m.sheet((a, y, d) => f(a, y + D.AT.y, d), -0.6, l + 0.6, G.eaves - 0.95, G.eaves - 0.1, { skin: 'maroon', foot: -9 });
    q4(m, [[...edge2(A, B, -0.6, 0)], [...edge2(A, B, l + 0.6, 0)], [...edge2(A, B, l + 0.6, 0.6)], [...edge2(A, B, -0.6, 0.6)]].map(([u, v]) => [u, G.eaves - 0.95, v]) as [V, V, V, V], [0, 0, l, 0, l, 0.6, 0, 0.6], 'maroon', 0.5);
  });
  gables(m, G.u0, G.v0, G.u1, G.v1, G.eaves, G.ridge, 'cream', 0.9);
  block(m, 0.9, G.v0 - 2.3, 8.2, 2.4, gy + 3.7, gy + 4.4, 'maroon', { hang: true, top: 'yard' });
  block(m, 0.9, G.v0 - 2.1, 8, 2.1, DEEP, gy + 0.42, 'slab');
  block(m, 0.9, G.v0 - 4.5, 7.6, 0.4, DEEP, gy + 0.22, 'slab');
  for (const u of [-6.6, -1.6, 3.4, 8.4]) block(m, u, G.v0 - 4, 0.24, 0.24, gy + 0.4, gy + 3.7, 'cream');
  if (m.lod < 3) for (const u of [2, 9.5, 27]) block(m, u, (G.v0 + G.v1) / 2, 2.1, 1.5, G.ridge - 0.5, G.ridge + 1.1, 'cream', { top: 'red' });
  /* the pink one in the south-east */
  const hp = rect(H.u0, H.v0, H.u1, H.v1);
  walls(m, hp, DEEP, H.eaves, 'faded', (l, side) => {
    const n = side & 1 ? H.ends : H.bays;
    return Array.from({ length: n }, (_, i): Hole[] => {
      const a = ((i + 0.5) * l) / n;
      return [
        { a, y: H.y + 6.6, w: 1.5, h: 1.3, deep: 0.2, back: glass(i + side * 11) },
        ...(side === 3 && i === 2 ? [{ a, y: H.y, w: 1.6, h: 3, deep: 0.2, back: 'iron' as Skin }] : []),
      ];
    }).flat();
  });
  hp.forEach((A, i) => piers(m, A, hp[(i + 1) % 4], i & 1 ? H.ends : H.bays, 0.6, 0.4, DEEP, H.eaves - 0.25, 'red'));
  gables(m, H.u0, H.v0, H.u1, H.v1, H.eaves, H.ridge, 'faded', 0.5);
  D.VAULTS.forEach((q, i) => vault(m, q, i));
  D.SHEDS.forEach(([u0, v0, u1, v1, y, h], k) => {
    const top = y + h;
    walls(m, rect(u0, v0, u1, v1), DEEP, top, k ? 'render' : 'cement', (l, side) => every(l, 3.4, (a) => ({ a, y: hash(a + side) < 0.25 ? y : y + 1, w: hash(a + side) < 0.25 ? 0.6 : 0.85, h: hash(a + side) < 0.25 ? 2.2 : 1.35, deep: 0.18, back: hash(a + side) < 0.25 ? 'iron' : 'glass' })));
    block(m, (u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2 + 0.35, (v1 - v0) / 2 + 0.35, top, top + 0.24, 'yard', { hang: true, top: k === 1 ? 'tin' : 'yard' });
    if (m.lod < 2) block(m, u0 + 3, v0 + 3, 0.6, 0.6, top + 0.2, top + 1.5, 'blue');
  });
}
/** A spot of a wall's line, a metres along it and d out of it. */
const edge2 = (A: P, B: P, a: number, d: number): P => {
  const l = far(A, B),
    u = (B[0] - A[0]) / l,
    v = (B[1] - A[1]) / l;
  return [A[0] + u * a - v * d, A[1] + v * a + u * d];
};
/** A hall like half a barrel: ribbed sheets from one low wall over to the other. */
function vault(m: Mesh, q: (typeof D.VAULTS)[number], k: number) {
  const n = [22, 14, 10, 6][m.lod],
    foot = q.y + q.foot,
    rise = q.h - q.foot,
    pt = (g: number): [number, number] => [q.v + q.r * Math.cos(g), foot + rise * Math.sin(g) ** 0.85],
    W = q.u1 - q.u0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(Math.PI * i) / n, (Math.PI * (i + 1)) / n],
      [va, ya] = pt(a),
      [vb, yb] = pt(b),
      l = Math.hypot(vb - va, yb - ya);
    q4(m, [[q.u0, ya, va], [q.u1, ya, va], [q.u1, yb, vb], [q.u0, yb, vb]], [0, s, W, s, W, s + l, 0, s + l], 'sheet');
    /* beige sheets: the shader reads it from the last number */ for (let e = m.k.length - 13; e < m.k.length; e += 4) m.k[e] = 0;
    s += l;
    for (const [u, t] of [[q.u1, 1], [q.u0, -1]]) {
      const c: [V, V, V, V] = [[u, foot, va], [u, foot, vb], [u, yb, vb], [u, ya, va]];
      q4(m, t > 0 ? c : [c[1], c[0], c[3], c[2]], t > 0 ? [-va, 0, -vb, 0, -vb, yb, -va, ya] : [vb, 0, va, 0, va, ya, vb, yb], 'maroon');
    }
  }
  walls(m, rect(q.u0, q.v - q.r, q.u1, q.v + q.r), DEEP, foot, 'render', (l, side) =>
    side & 1 ? [{ a: l / 2, y: q.y - 0.5, w: 1.6, h: foot - q.y + 0.35, deep: 0.2, back: 'iron' }] : every(l, 4.6, (a) => ({ a, y: q.y + 0.75, w: 1.2, h: 0.7, deep: 0.15, back: hash(a + k) < 0.7 ? 'glass' : 'dark' })),
  );
}
/** Courts, the fence on the road with its gate, ways round the bowl. */
function yard(m: Mesh) {
  const L = m.lod;
  for (const { at: [u, v], turn, y } of D.COURTS) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      { l, w } = D.COURT,
      p = ([a, b]: P): P => [u + a * c - b * s, v + a * s + b * c],
      r: P[] = [[-l, w], [l, w], [l, -w], [-l, -w]];
    q4(m, r.map(p).map(([a, b]) => [a, y, b]) as [V, V, V, V], r.flat(), 'court');
    r.forEach((q, i) => face(m, p(q), p(r[(i + 1) % 4]), y - 0.7, y, 'yard'));
    if (L > 2) continue;
    /* baskets at both ends, a net across the middle */
    for (const e of [-1, 1]) {
      const [a, b] = p([e * 14.6, 0]),
        [f, g] = p([e * 13.2, 0]);
      bar(m, [a, y, b], [a, y + 2.9, b], 0.07, 'iron');
      bar(m, [a, y + 2.9, b], [f, y + 3.3, g], 0.05, 'iron');
      block(m, f, g, 0.03, 0.9, y + 2.9, y + 3.95, 'white', { turn, hang: true });
      const [h, k] = p([0, e * 5.2]);
      bar(m, [h, y, k], [h, y + 1.6, k], 0.04, 'iron');
    }
  }
  fence(m);
}
function fence(m: Mesh) {
  const F = D.FENCE,
    [g0, g1] = F.gate;
  for (const [a, b] of [[F.u0, g0], [g1, F.u1]]) {
    const k = Math.round((b - a) / 3);
    for (let i = 0; i < k; i++) {
      const [u, w] = [mix(a, b, i / k), mix(a, b, (i + 1) / k)],
        y = ground((u + w) / 2);
      block(m, (u + w) / 2, F.v, (w - u) / 2, 0.14, y - 1.2, y + 0.62, 'render', { top: 'cement' });
      block(m, u, F.v, 0.17, 0.17, y - 1.2, y + 2.1, 'maroon', { top: 'cement' });
      if (m.lod > 1) continue;
      for (const h of [0.85, 1.85]) bar(m, [u, y + h, F.v], [w, y + h, F.v], 0.022, 'link');
      if (m.lod) for (const o of [0, 1]) veil(m, [u, w], F.v, y + 0.62, y + 1.95, !!o);
      else for (let j = 1; j < 20; j++) bar(m, [mix(u, w, j / 20), y + 0.62, F.v], [mix(u, w, j / 20), y + 1.98, F.v], 0.009, 'link');
    }
  }
  const y = ground((g0 + g1) / 2);
  for (const [u, s] of [[g0, 1], [g1, -1]]) {
    block(m, u, F.v, 0.38, 0.38, y - 1.2, y + 3.1, 'render', { top: 'cement' });
    block(m, u, F.v, 0.5, 0.5, y + 3.1, y + 3.3, 'maroon', { hang: true, top: 'cement' });
    /* leaves stand open into the yard */
    const w = (g1 - g0) / 2 - 0.45;
    block(m, u + s * 0.42, F.v - w / 2 - 0.4, 0.03, w / 2, y + 0.12, y + 2.3, 'iron', { hang: true });
  }
}
/** Bars seen from so far that they are a veil. */
const veil = (m: Mesh, [a, b]: number[], v: number, y0: number, y1: number, back: boolean) => q4(m, (back ? [[b, y0, v], [a, y0, v], [a, y1, v], [b, y1, v]] : [[a, y0, v], [b, y0, v], [b, y1, v], [a, y1, v]]) as [V, V, V, V], [a, y0, b, y0, b, y1, a, y1], 'link');
/** Height of the map's ground under the fence on the road, over the pitch. */
export const ground = (u: number) => {
  const g = D.FENCE.ground,
    q = Math.min(g.length - 1.001, Math.max(0, (u + 130) / 20)),
    i = Math.floor(q);
  return mix(g[i], g[i + 1], q - i) - D.AT.y;
};
/** Fences one cannot walk through, piece by piece: from, to, foot over the pitch. */
export const FENCES: [P, P, number][] = [
  ...D.BOWL.flatMap(({ A, B, slots = [] }): [P, P, number][] => {
    const l = far(A, B),
      w = D.SLOT + D.CHEEK,
      cut = [0, ...slots.flatMap((s) => [Math.max(0, s - w), Math.min(l, s + w)]), l],
      p = (s: number): P => [mix(A[0], B[0], s / l), mix(A[1], B[1], s / l)];
    return cut.flatMap((a, i): [P, P, number][] => (i & 1 || cut[i + 1] - a < 0.6 ? [] : [[p(a), p(cut[i + 1]), D.FRONT]]));
  }),
  [[D.MAIN.u0, D.MAIN.front + 0.14], [D.MAIN.u1, D.MAIN.front + 0.14], D.FRONT],
  ...([[D.FENCE.u0, D.FENCE.gate[0]], [D.FENCE.gate[1], D.FENCE.u1]] as P[]).flatMap(([a, b]) => {
    const n = Math.round((b - a) / 9);
    return Array.from({ length: n }, (_, i): [P, P, number] => {
      const [u, w] = [mix(a, b, i / n), mix(a, b, (i + 1) / n)];
      return [[u, D.FENCE.v], [w, D.FENCE.v], ground((u + w) / 2) + 0.7];
    });
  }),
];
export function build(b: Block, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.seed = BLOCKS.indexOf(b) * 29;
  if (b === 'main') main(m);
  else if (b === 'pitch') pitch(m);
  else if (b === 'halls') halls(m);
  else if (b === 'yard') {
    yard(m);
    boards(m);
  } else for (const p of D.BOWL) if (p.block === b) bowl(m, p);
  return m.data();
}
