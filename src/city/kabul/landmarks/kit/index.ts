/** Parts that the newer houses of Kabul share: rows of windows, curtain walls, sheet roofs, letters, fences, strips of light. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { HUE, plane, type Face, type Hole, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
export type Side = Face & { len: number; n: P; A: P; B: P };
/** Walls of an outline as seen from outside, whichever way it was drawn. */
export function sides(pts: P[]): Side[] {
  let S = 0;
  pts.forEach((a, i) => (S += a[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * a[1]));
  const r = S > 0 ? [...pts].reverse() : pts;
  return r.map((A, i) => {
    const B = r[(i + 1) % r.length],
      f = plane(A, B);
    return Object.assign(f, { A, B, n: [-(B[1] - A[1]) / f.len, (B[0] - A[0]) / f.len] as P });
  });
}
/** The wall that looks most towards a compass way given as x, z; of several the longest. */
export const towards = (l: Side[], x: number, z: number) =>
  l.reduce((a, b) => {
    const s = (q: Side) => ((q.n[0] * x + q.n[1] * z) / Math.hypot(x, z) > 0.7 ? q.len : 0);
    return s(b) > s(a) ? b : a;
  });
export const pairs = (l: number[]): P[] => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]]);
/** Axes of a place: u along its turn (0 east, a quarter south), v to the right of that. */
export class Frame {
  private c: number;
  private s: number;
  constructor(
    public at: P,
    public turn: number,
  ) {
    this.c = Math.cos(turn);
    this.s = Math.sin(turn);
  }
  p(u: number, v: number): P {
    return [this.at[0] + u * this.c - v * this.s, this.at[1] + u * this.s + v * this.c];
  }
  q(u: number, v: number, y: number): V {
    const [x, z] = this.p(u, v);
    return [x, y, z];
  }
  box(u0: number, u1: number, v0: number, v1: number): P[] {
    return [this.p(u0, v0), this.p(u0, v1), this.p(u1, v1), this.p(u1, v0)];
  }
  /** to: the way it looks, as u, v */ face(u0: number, v0: number, u1: number, v1: number) {
    return plane(this.p(u0, v0), this.p(u1, v1));
  }
  inv(x: number, z: number): P {
    const [a, b] = [x - this.at[0], z - this.at[1]];
    return [a * this.c + b * this.s, -a * this.s + b * this.c];
  }
}
export interface Rows {
  /** floor of the lowest storey, height of a storey, how many */ y: number;
  storey: number;
  n: number;
  /** metres from window to window, half width, sill over the floor, height */ gap: number;
  w: number;
  sill?: number;
  h: number;
  rise?: number;
  deep?: number;
  back?: Skin;
  edge?: number;
  skip?: (i: number, k: number) => boolean;
}
/** Rows of windows; far away some wide ones stand for them. */
export function rows(m: Mesh, L: number, o: Rows): Hole[] {
  const l: Hole[] = [],
    far = m.lod > 2,
    gap = far ? Math.max(6, o.gap) : o.gap,
    edge = o.edge ?? o.gap / 2,
    n = Math.max(0, Math.floor((L - 2 * edge) / gap + 1e-3) + 1),
    a0 = (L - (n - 1) * gap) / 2,
    full = Math.min(1, (2 * o.w) / o.gap);
  for (let k = 0; k < o.n; k++)
    for (let i = 0; i < n; i++) {
      if (o.skip?.(i, k)) continue;
      const a = a0 + i * gap,
        y = o.y + k * o.storey + (o.sill ?? 0.9);
      if (far) l.push({ a, y, w: Math.max(0.86, Math.min(gap * 0.47, gap * 0.5 * Math.sqrt(full))), h: o.h * Math.sqrt(full), back: o.back ?? 'pane', shade: 0.8 });
      else l.push({ a, y, w: o.w, h: o.h, rise: o.rise, deep: o.deep ?? 0.18, back: o.back ?? 'pane', shade: 0.9 });
    }
  return l;
}
/** A curtain wall: panels `w` wide, floors `h` high. */
export function glass(m: Mesh, F: Face, a0: number, a1: number, y0: number, y1: number, s: Skin, w = 1.5, h = 3.6, d = 0, hue: keyof typeof HUE = 'blue') {
  const k = m.seed;
  if (s === 'mirror') m.seed = HUE[hue];
  const [u, v] = s === 'mirror' ? [a1 - a0, y1 - y0] : [Math.max(1, Math.round((a1 - a0) / w)), Math.max(1, Math.round((y1 - y0) / h))],
    o = s === 'mirror' ? 0 : k % 60;
  m.quad([F(a0, y0, d), F(a1, y0, d), F(a1, y1, d), F(a0, y1, d)], [o, o, o + u, o, o + u, o + v, o, o + v], s);
  m.seed = k;
}
const cross = (a: V, b: V, c: V) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
/** A roof face: a to b along its eave, c over b, d over a. Seen from below it is boards. */
export function slope(m: Mesh, a: V, b: V, c: V, d: V, s: Skin, under: Skin | null = 'teak') {
  const up = cross(a, b, c) + cross(a, c, d) > 0,
    q = (up ? [a, b, c, d] : [b, a, d, c]) as [V, V, V, V],
    l = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]) || 1,
    e = [(q[1][0] - q[0][0]) / l, (q[1][2] - q[0][2]) / l],
    uv = q.flatMap((p) => {
      const x = p[0] - q[0][0],
        z = p[2] - q[0][2],
        u = x * e[0] + z * e[1];
      return [u, Math.hypot(x - u * e[0], z - u * e[1], p[1] - q[0][1])];
    });
  m.quad(q, uv, s);
  if (under && m.lod < 2) m.quad(([q[1], q[0], q[3], q[2]] as V[]).map((p): V => [p[0], p[1] - 0.06, p[2]]) as [V, V, V, V], [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], under, 0.5);
}
/** A hipped roof, its ridge along the longer side; cut: how far the ridge ends stand in. */
export function hip(m: Mesh, f: Frame, u0: number, u1: number, v0: number, v1: number, y: number, rise: number, over: number, s: Skin, cut?: number) {
  [u0, u1, v0, v1] = [u0 - over, u1 + over, v0 - over, v1 + over];
  const long = u1 - u0 >= v1 - v0,
    c = cut ?? Math.min(u1 - u0, v1 - v0) / 2,
    [vm, um] = [(v0 + v1) / 2, (u0 + u1) / 2],
    Y = y + rise,
    r0 = long ? f.q(u0 + c, vm, Y) : f.q(um, v0 + c, Y),
    r1 = long ? f.q(u1 - c, vm, Y) : f.q(um, v1 - c, Y),
    [a, b, d, e] = [f.q(u0, v0, y), f.q(u1, v0, y), f.q(u1, v1, y), f.q(u0, v1, y)];
  if (long) {
    slope(m, a, b, r1, r0, s);
    slope(m, d, e, r0, r1, s);
    slope(m, b, d, r1, r1, s);
    slope(m, e, a, r0, r0, s);
  } else {
    slope(m, b, d, r1, r0, s);
    slope(m, e, a, r0, r1, s);
    slope(m, a, b, r0, r0, s);
    slope(m, d, e, r1, r1, s);
  }
}
/** A saddle roof with its ridge along u; the walls under its ends in `wall`. */
export function gable(m: Mesh, f: Frame, u0: number, u1: number, v0: number, v1: number, y: number, rise: number, over: number, s: Skin, wall: Skin | null, ends: [boolean, boolean] = [true, true]) {
  const vm = (v0 + v1) / 2,
    drop = (rise / ((v1 - v0) / 2)) * over,
    [a0, a1] = [u0 - (ends[0] ? over : 0), u1 + (ends[1] ? over : 0)];
  slope(m, f.q(a0, v0 - over, y - drop), f.q(a1, v0 - over, y - drop), f.q(a1, vm, y + rise), f.q(a0, vm, y + rise), s);
  slope(m, f.q(a0, v1 + over, y - drop), f.q(a1, v1 + over, y - drop), f.q(a1, vm, y + rise), f.q(a0, vm, y + rise), s);
  if (!wall) return;
  const w = v1 - v0,
    t: V[][] = [[f.q(u0, v0, y), f.q(u0, v1, y), f.q(u0, vm, y + rise)], [f.q(u1, v1, y), f.q(u1, v0, y), f.q(u1, vm, y + rise)]];
  t.forEach(([a, b, c], i) => ends[i] && m.quad([a, b, c, c], [0, 0, w, 0, w / 2, rise, w / 2, rise], wall));
}
/** Capitals as strokes on a field 4 wide and 6 high. */
const ABC: Record<string, string> = {
  A: '0026 2640 1232', B: '0006 0636 3645 4544 4433 3303 3342 4241 4130 3000', C: '4536 3616 1605 0501 0110 1030 3041', D: '0006 0626 2644 4442 4220 2000', E: '4000 0006 0646 0333', F: '0006 0646 0333',
  G: '4536 3616 1605 0501 0110 1030 3041 4143 4323', H: '0006 4046 0343', I: '2026', J: '4641 4130 3010 1001', K: '0006 0246 1340', L: '0600 0040', M: '0006 0623 2346 4640', N: '0006 0640 4046',
  O: '0105 0516 1636 3645 4541 4130 3010 1001', P: '0006 0636 3645 4544 4433 3303', Q: '0105 0516 1636 3645 4541 4130 3010 1001 2240', R: '0006 0636 3645 4544 4433 3303 2340', S: '4536 3616 1605 0504 0442 4241 4130 3010 1001', T: '2026 0646',
  U: '0601 0110 1030 3041 4146', V: '0620 2046', W: '0610 1023 2330 3046', X: '0046 0640', Y: '0623 2346 2023', Z: '0646 4600 0040', '-': '1333', "'": '2625', '&': '4005 0516 1625 2501 0110 1042',
}; // prettier-ignore
export const wide = (t: string, size: number) => t.length * size * 0.86 - size * 0.2;
/** Letters standing off a wall; turned: they run up the wall. Their colour at night is a HUE. */
export function letters(m: Mesh, F: Face, t: string, a: number, y: number, size: number, o: { d?: number; hue?: keyof typeof HUE; skin?: Skin; up?: boolean; stroke?: number } = {}) {
  if (m.lod > 2) return;
  const k = size / 6,
    w = (o.stroke ?? 0.15) * size * 0.5,
    d = o.d ?? 0.08,
    s = o.skin ?? 'glow',
    seed = m.seed;
  if (s === 'glow') m.seed = HUE[o.hue ?? 'warm'];
  const at = (x: number, h: number, e: number): V => (o.up ? F(a - h, y + x, e) : F(a + x, y + h, e));
  [...t].forEach((c, i) => {
    const x0 = i * size * 0.86;
    for (const q of (ABC[c] ?? '').split(' ').filter(Boolean)) {
      const [xa, ya, xb, yb] = [...q].map(Number),
        [px, py, qx, qy] = [x0 + xa * k, ya * k, x0 + xb * k, yb * k],
        l = Math.hypot(qx - px, qy - py),
        ex = ((qx - px) / l) * w,
        ey = ((qy - py) / l) * w,
        c4 = ([[px - ex + ey, py - ey - ex], [qx + ex + ey, qy + ey - ex], [qx + ex - ey, qy + ey + ex], [px - ex - ey, py - ey + ex]] as P[]);
      m.quad(c4.map(([u, h]) => at(u, h, d)) as [V, V, V, V], [0, 0, 1, 0, 1, 1, 0, 1], s);
      if (m.lod > 1) continue;
      c4.forEach((p, j) => {
        const r = c4[(j + 1) % 4];
        m.quad([at(p[0], p[1], d - 0.07), at(r[0], r[1], d - 0.07), at(r[0], r[1], d), at(p[0], p[1], d)], [0, 0, 1, 0, 1, 1, 0, 1], 'tin', 0.7);
      });
    }
  });
  m.seed = seed;
}
/** A strip of light on a wall, from corner to corner. */
export function strip(m: Mesh, F: Face, a0: number, a1: number, y0: number, y1: number, hue: keyof typeof HUE, d = 0.06) {
  const s = m.seed;
  m.seed = HUE[hue];
  if (m.lod > 1) m.quad([F(a0, y0, d), F(a1, y0, d), F(a1, y1, d), F(a0, y1, d)], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
  else slab(m, F, a0, a1, y0, y1, 0, d, 'glow');
  m.seed = s;
}
/** Arch of bars of light standing on the ground: middle on F, half width, height of its feet, hues from inside out. */
export function arch(m: Mesh, F: Face, a: number, r: number, y: number, leg: number, hues: (keyof typeof HUE)[], d = 0, t = 0.18) {
  const n = m.lod > 1 ? 10 : 24,
    s = m.seed;
  hues.forEach((h, i) => {
    m.seed = HUE[h];
    const R = r + i * t * 1.7,
      e = (q: number, k: number): [number, number] => [a + Math.cos(q) * (R + k), y + leg + Math.sin(q) * (R + k)];
    for (let j = 0; j < n; j++) {
      const [p, q] = [(j / n) * Math.PI, ((j + 1) / n) * Math.PI],
        c = [e(p, 0), e(p, t), e(q, t), e(q, 0)];
      m.quad(c.map(([x, v]) => F(x, v, d)) as [V, V, V, V], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
      m.quad([c[1], c[0], c[3], c[2]].map(([x, v]) => F(x, v, d - 0.12)) as [V, V, V, V], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
    }
    for (const x of [a - R - t, a + R]) slab(m, F, x, x + t, y, y + leg, d - 0.12, d, 'glow');
  });
  m.seed = s;
}
/** A column with foot and head. */
export function post(m: Mesh, c: P, y: number, h: number, r: number, s: Skin, cap: Skin = s) {
  const n = [14, 9, 6, 4][m.lod];
  if (m.lod > 1) return lathe(m, c, y, [[r, 0], [r, h]], s, n);
  lathe(m, c, y, [[r * 1.45, 0], [r * 1.45, r * 0.6], [r * 1.1, r]], cap, n);
  lathe(m, c, y, [[r, r], [r * 0.9, h - r * 1.6]], s, n);
  lathe(m, c, y, [[r, h - r * 1.6], [r * 1.5, h - r * 0.6], [r * 1.5, h]], cap, n);
}
/** A lamp post whose head shines; a real light comes from the city's own. */
export function lamp(m: Mesh, c: P, y: number, h = 3.6, s: Skin = 'dark') {
  const k = m.seed;
  lathe(m, c, y, [[0.1, 0], [0.06, 0.5], [0.045, h]], s, m.lod > 1 ? 3 : 7);
  m.seed = HUE.warm;
  lathe(m, c, y + h, [[0.05, 0], [0.17, 0.12], [0.17, 0.26], [0, 0.4]], 'glow', m.lod > 1 ? 4 : 9);
  m.seed = k;
}
/** A spear-topped iron fence on a low wall between piers. */
export function fence(m: Mesh, A: V, B: V, o: { base?: number; h?: number; skin?: Skin; wall?: Skin; pier?: number; every?: number } = {}) {
  const base = o.base ?? 0.6,
    h = o.h ?? 1.5,
    s = o.skin ?? 'iron',
    w = o.wall ?? 'cement',
    len = Math.hypot(B[0] - A[0], B[2] - A[2]),
    f = plane([A[0], A[2]], [B[0], B[2]]),
    g = (a: number) => A[1] + ((B[1] - A[1]) * a) / len,
    F: Face = (a, y, d) => f(a, y + g(a), d);
  slab(m, F, 0, len, -0.4, base, -0.12, 0.12, w);
  m.quad([F(len, -0.4, -0.12), F(0, -0.4, -0.12), F(0, base, -0.12), F(len, base, -0.12)], [0, 0, len, 0, len, 1, 0, 1], w, 0.9);
  const gap = o.pier ?? 3.2,
    n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const a = (i * len) / n,
      c = f(a, 0, 0);
    if (m.lod < 3) lathe(m, [c[0], c[2]], g(a), [[0.27, -0.3], [0.27, base + h], [0.33, base + h], [0.33, base + h + 0.08], [0, base + h + 0.2]], w, 4);
  }
  if (m.lod > 1) return;
  for (const y of [base + 0.12, base + h - 0.28]) slab(m, F, 0, len, y, y + 0.04, -0.015, 0.015, s, false);
  const e = o.every ?? (m.lod ? 0.6 : 0.16);
  for (let a = e / 2; a < len; a += m.lod ? Math.max(0.6, e) : e) {
    const t = m.lod ? 0.02 : 0.011;
    for (const k of [1, -1]) m.quad([F(a - t * k, base, 0), F(a + t * k, base, 0), F(a + t * k, base + h - 0.1, 0), F(a - t * k, base + h - 0.1, 0)], [0, 0, 0, 0, 0, 0, 0, 0], s);
    if (!m.lod) for (const k of [1, -1]) m.quad([F(a - 0.03 * k, base + h - 0.12, 0), F(a + 0.03 * k, base + h - 0.12, 0), F(a, base + h + 0.06, 0), F(a, base + h + 0.06, 0)], [0, 0, 0, 0, 0, 0, 0, 0], s);
  }
}
/** Flat piece of a ring, from angle a0 to a1 (0 south, against the clock seen from above). */
export function ring(m: Mesh, c: P, r0: number, r1: number, y: number, s: Skin, a0 = 0, a1 = Math.PI * 2) {
  const n = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * [56, 36, 24, 14][m.lod])),
    q = (a: number, r: number): V => [c[0] + Math.sin(a) * r, y, c[1] + Math.cos(a) * r];
  for (let i = 0; i < n; i++) {
    const [a, b] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n],
      l = [q(a, r1), q(b, r1), q(b, r0), q(a, r0)] as [V, V, V, V];
    m.quad(l, l.flatMap((v) => [v[0] - c[0], v[2] - c[1]]), s);
  }
}
/** A kerb or low wall along a ring: both faces and its top. */
export function rim(m: Mesh, c: P, r0: number, r1: number, y0: number, y1: number, s: Skin, a0 = 0, a1 = Math.PI * 2) {
  const n = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * [56, 36, 24, 14][m.lod])),
    q = (a: number, r: number, y: number): V => [c[0] + Math.sin(a) * r, y, c[1] + Math.cos(a) * r];
  ring(m, c, r0, r1, y1, s, a0, a1);
  for (let i = 0; i < n; i++) {
    const [a, b] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n],
      h = y1 - y0;
    m.quad([q(a, r1, y0), q(b, r1, y0), q(b, r1, y1), q(a, r1, y1)], [a * r1, 0, b * r1, 0, b * r1, h, a * r1, h], s, 0.9);
    m.quad([q(b, r0, y0), q(a, r0, y0), q(a, r0, y1), q(b, r0, y1)], [b * r0, 0, a * r0, 0, a * r0, h, b * r0, h], s, 0.85);
  }
  if (a1 - a0 < 6.28) for (const [a, e] of [[a0, 1], [a1, -1]]) {
    const l: [V, V, V, V] = [q(a, r0, y0), q(a, r1, y0), q(a, r1, y1), q(a, r0, y1)];
    m.quad(e > 0 ? l : ([l[1], l[0], l[3], l[2]] as [V, V, V, V]), [0, 0, r1 - r0, 0, r1 - r0, 1, 0, 1], s, 0.85);
  }
}
export const circle = ([x, z]: P, r: number, n = 24) => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * 2 * Math.PI) * r, z + Math.cos((i / n) * 2 * Math.PI) * r]).flat();
/** A way from a to b, w wide, as an outline for the grounds. */
export const way = (x: number, z: number, X: number, Z: number, w: number) => {
  const l = Math.hypot(X - x, Z - z),
    a = ((X - x) / l) * (w / 2),
    b = ((Z - z) / l) * (w / 2);
  return [x + b, z - a, X + b, Z - a, X - b, Z + a, x - b, z + a];
};
/** A tree of light: a pole and boughs of glowing cord. */
export function lightTree(m: Mesh, [x, z]: P, y: number, h: number, hue: keyof typeof HUE) {
  const k = m.seed,
    n = m.lod > 1 ? 4 : 9,
    parts = m.lod > 1 ? 2 : 5;
  m.seed = HUE[hue];
  lathe(m, [x, z], y, [[0.07, -0.3], [0.05, h]], 'glow', m.lod > 1 ? 3 : 6);
  for (let i = 0; i < n; i++) {
    const g = (i / n) * 6.2832,
      at = (t: number, e: number): V => [x + Math.sin(g) * t * h * 0.36 + Math.cos(g) * e, y + h + Math.sin(t * 2.6) * h * 0.16 - t * t * h * 0.34, z + Math.cos(g) * t * h * 0.36 - Math.sin(g) * e];
    for (let j = 0; j < parts; j++) {
      const [a, b] = [j / parts, (j + 1) / parts];
      for (const w of [0.035, -0.035]) m.quad([at(a, -w), at(a, w), at(b, w), at(b, -w)], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
    }
  }
  m.seed = k;
}
/** A wall along points on the ground, with piers and a coping. */
export function run(m: Mesh, l: V[], h: number, s: Skin, cap: Skin, gap: number) {
  for (let i = 0; i + 1 < l.length; i++) {
    const [A, B] = [l[i], l[i + 1]],
      f = plane([A[0], A[2]], [B[0], B[2]]),
      L = f.len,
      g = (a: number) => A[1] + ((B[1] - A[1]) * a) / L,
      F = (a: number, y: number, d: number): V => f(a, y + g(a), d),
      K = (a: number, y: number, d: number): V => F(L - a, y, -d);
    m.seed += 13;
    for (const q of [F, K]) m.sheet((a, y, d) => q(a, y, d + 0.14), -0.1, L + 0.1, -1.3, h, { skin: s, foot: 0 });
    slab(m, F, -0.2, L + 0.2, h, h + 0.12, -0.24, 0.24, cap);
    if (m.lod > 1) continue;
    const n = Math.max(1, Math.round(L / gap));
    for (let j = 0; j <= n; j++) slab(m, F, (j * L) / n - 0.2, (j * L) / n + 0.2, -1, h + 0.22, -0.23, 0.23, s);
  }
}
