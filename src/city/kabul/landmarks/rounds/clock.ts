/** The clock tower of Mahmud Khan Square. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { HUE, plane, type Face, type Hole, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
import { Frame, hip, strip } from '../kit';
import { CLOCK } from './plan';
type Hue = keyof typeof HUE;
const { at, y: Y, r: R } = CLOCK,
  T = Math.tan(Math.PI / 8),
  /** floors over the ground, the eave */ UP = [0, 2.95, 5.7, 8.5, 10.5],
  /** lights of the eight sides from the south against the clock: south, south-west and west from the night photo */ LIT: Hue[] = ['blue', 'blue', 'mint', 'red', 'blue', 'mint', 'red', 'mint'],
  corner = (i: number, r: number): P => {
    const a = ((i - 0.5) * Math.PI) / 4,
      q = r / Math.cos(Math.PI / 8);
    return [at[0] + Math.sin(a) * q, at[1] + Math.cos(a) * q];
  },
  side = (i: number, r: number) => plane(corner(i, r), corner(i + 1, r));
/** Eight slanting or upright faces one over the other. */
function shell(m: Mesh, pts: [number, number][], s: Skin, ao = 1) {
  for (let i = 0; i < 8; i++)
    for (let k = 0; k + 1 < pts.length; k++) {
      const [[a, b], [c, d]] = [pts[k], pts[k + 1]],
        l = a * T,
        q = (j: number, r: number, h: number): V => {
          const p = corner(j, r);
          return [p[0], Y + h, p[1]];
        };
      m.quad([q(i, a, b), q(i + 1, a, b), q(i + 1, c, d), q(i, c, d)], [-l, b, l, b, c * T, d, -c * T, d], s, ao);
    }
}
/** What goes round a window: two lines of it, and how many pieces. */
function round(m: Mesh, F: Face, a: number, lo: number, hi: number, w: number, t: number, oval: boolean, d: number, s: Skin) {
  const n = m.lod ? 6 : 12,
    at = (g: number, e: number): [number, number] => {
      const up = g <= Math.PI,
        c = up ? hi : lo,
        v = Math.sin(g) * (w + e);
      return [a + Math.cos(g) * (w + e), up || oval ? c + v : lo - e];
    },
    l: number[] = Array.from({ length: n + 1 }, (_, i) => (i / n) * Math.PI);
  if (oval) l.push(...l.map((g) => g + Math.PI));
  else l.push(Math.PI + 1e-3, 2 * Math.PI - 1e-3);
  l.push(2 * Math.PI);
  const line = l.map((g, i) => (!oval && i > n && i < l.length - 1 ? ((x: number): [[number, number], [number, number]] => [[a + x * w, lo], [a + x * (w + t), lo - t]])(i === n + 1 ? -1 : 1) : [at(g, 0), at(g, t)]) as [[number, number], [number, number]]);
  line[line.length - 1] = line[0];
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]],
      f = ([x, h]: [number, number]) => F(x, h, d);
    m.quad([f(p[0]), f(p[1]), f(q[1]), f(q[0])], [0, 0, t, 0, t, 0.3, 0, 0.3], s);
    /* the corners under a round foot belong to the wall */ if (oval && i > n) {
      const x = i < n + 1 + n / 2 ? a - w : a + w;
      const c = f([x, lo - w]);
      m.quad([c, f(q[0]), f(p[0]), c], [0, 0, 1, 0, 1, 1, 0, 1], 'white');
    }
  }
}
/** A flat disc on a wall. */
function disc(m: Mesh, F: Face, a: number, h: number, r0: number, r1: number, d: number, s: Skin, n = m.lod ? 10 : 20) {
  const q = (i: number, r: number) => F(a + Math.cos((i / n) * 2 * Math.PI) * r, h + Math.sin((i / n) * 2 * Math.PI) * r, d);
  for (let i = 0; i < n; i++) m.quad([q(i, r0), q(i, r1), q(i + 1, r1), q(i + 1, r0)], [0, 0, 1, 0, 1, 1, 0, 1], s);
}
/** From one point to another on a wall, t wide. */
function stroke(m: Mesh, F: Face, [x, y]: P, [X, Z]: P, t: number, d: number, s: Skin) {
  const l = Math.hypot(X - x, Z - y),
    u = (-(Z - y) / l) * (t / 2),
    v = ((X - x) / l) * (t / 2);
  m.quad([F(x - u, y - v, d), F(X - u, Z - v, d), F(X + u, Z + v, d), F(x + u, y + v, d)], [0, 0, 1, 0, 1, 1, 0, 1], s);
}
/** A dial with numerals as strokes, at ten to two, and a painted garland under it. */
function dial(m: Mesh, F: Face, a: number, h: number) {
  disc(m, F, a, h, 0, 0.46, 0.05, 'block');
  disc(m, F, a, h, 0.44, 0.54, 0.07, 'blue');
  if (m.lod > 1) return;
  for (let i = 0; i < 12; i++) {
    const g = (i / 12) * 2 * Math.PI,
      e = (r: number): P => [a + Math.sin(g) * r, h + Math.cos(g) * r];
    stroke(m, F, e(0.31), e(0.42), i % 3 ? 0.03 : 0.055, 0.06, 'dark');
  }
  for (const [g, r, t] of [[-1, 0.25, 0.05], [1.05, 0.36, 0.035]]) stroke(m, F, [a, h], [a + Math.sin(g) * r, h + Math.cos(g) * r], t, 0.065, 'dark');
  if (m.lod) return;
  for (const s of [-1, 1]) {
    const sag = (t: number): P => [a + s * (0.06 + t * 0.62), h - 0.82 - 0.2 * Math.sin(t * Math.PI) + 0.1 * t];
    for (let i = 0; i < 6; i++) stroke(m, F, sag((s > 0 ? i : i + 1) / 6), sag((s > 0 ? i + 1 : i) / 6), 0.05 + 0.06 * Math.sin(((i + 0.5) / 6) * Math.PI), 0.03, 'blue');
    for (let i = 0; i < 4; i++) stroke(m, F, [a + s * 0.76, h - 0.66 - i * 0.17], [a + s * 0.76, h - 0.8 - i * 0.17], 0.13 - i * 0.025, 0.03, 'blue');
  }
  stroke(m, F, [a, h - 0.72], [a, h - 0.98], 0.1, 0.03, 'blue');
}
/** A row of tiles stands a little over the one below it. */
function tiled(m: Mesh, r0: number, y0: number, r1: number, y1: number, rows: number) {
  const n = m.lod > 1 ? 1 : m.lod ? Math.ceil(rows / 2) : rows,
    pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const f = (t: number, o: number): [number, number] => [r0 + (r1 - r0) * t + o, y0 + (y1 - y0) * t];
    pts.push(f(i / n, n > 1 ? 0.045 : 0), f((i + 1) / n, 0));
  }
  for (let i = 0; i < n; i++) {
    m.seed = i * 31;
    shell(m, [pts[i * 2], pts[i * 2 + 1]], 'madder');
    if (i) shell(m, [[pts[i * 2][0] - 0.05, pts[i * 2][1] - 0.02], pts[i * 2]], 'maroon', 0.7);
  }
  if (m.lod > 1) return;
  for (let i = 0; i < 8; i++) {
    const [a, b] = [corner(i, r0 + 0.07), corner(i, r1 + 0.07)],
      w = 0.07,
      l = Math.hypot(a[0] - at[0], a[1] - at[1]),
      [nx, nz] = [(-(a[1] - at[1]) / l) * w, ((a[0] - at[0]) / l) * w],
      q = (p: P, e: number, h: number): V => [p[0] + nx * e, Y + h, p[1] + nz * e],
      ridge = (p: P, h: number): V => [p[0] + ((p[0] - at[0]) / l) * 0.05, Y + h + 0.06, p[1] + ((p[1] - at[1]) / l) * 0.05];
    for (const e of [1, -1]) {
      const c: [V, V, V, V] = e > 0 ? [q(a, 1, y0 - 0.02), ridge(a, y0), ridge(b, y1), q(b, 1, y1)] : [ridge(a, y0), q(a, -1, y0 - 0.02), q(b, -1, y1), ridge(b, y1)];
      m.quad([c[1], c[0], c[3], c[2]], [0, 0, 1, 0, 1, 4, 0, 4], 'red');
    }
  }
}
export function clock(m: Mesh) {
  const L = m.lod,
    len = 2 * R * T,
    mid = len / 2,
    /** half width and middle of the round head over a dial */ HEAD = 0.92,
    TOP = 10,
    /** so far that head stands out, and the eave */ OUT = 0.2,
    EAVE = 0.13;
  shell(m, [[R + 0.35, -0.5], [R + 0.35, 0.14], [R + 0.12, 0.2], [R + 0.12, 0.55], [R, 0.6]], 'cement');
  for (let i = 0; i < 8; i++) {
    const F = side(i, R),
      G: Face = (a, h, d) => F(a, Y + h, d),
      face = i % 2 === 1,
      wins: Hole[] = [
        { a: mid, y: 1.6, w: 0.62, h: 0.05, rise: 0.62, tip: 0, deep: 0.16, back: 'bluepane' },
        { a: mid, y: 3.45, w: 0.62, h: 1.15, rise: 0.62, tip: 0, deep: 0.2, back: 'bluepane' },
        { a: mid, y: 6.05, w: 0.62, h: 1.3, rise: 0.62, tip: 0, deep: 0.2, back: 'bluepane' },
      ];
    m.seed = i * 17;
    m.sheet(G, 0, len, 0.5, UP[4], {
      skin: 'white',
      holes: wins,
      foot: 0.5,
      lid: 12,
    });
    /* brick at the corners below, plain strips above */
    for (const e of [0, 1]) {
      const a0 = e ? len - 0.3 : 0;
      slab(m, G, a0, a0 + 0.3, 0.5, UP[1], 0, 0.06, 'dun', L < 2);
      if (L < 2) slab(m, G, a0, a0 + 0.24, UP[1], UP[3], 0, 0.04, 'white');
    }
    if (L < 3) {
      round(m, G, mid, 1.62, 1.65, 0.62, 0.13, false, 0.05, 'white');
      round(m, G, mid, 3.45, 4.6, 0.62, 0.15, false, 0.05, 'white');
      round(m, G, mid, 6.05 + 0.62, 7.35, 0.62, 0.15, true, 0.05, 'white');
    }
    if (L < 2)
      for (const [lo, hi, oval] of [[1.62, 1.65, false], [3.45, 4.6, false], [6.67, 7.35, true]] as const) {
        round(m, (a, h, d) => G(a, h, d - 0.17), mid, lo, hi, 0.54, 0.09, oval, 0, 'rose');
        const foot = oval ? lo - 0.54 : lo,
          top = hi + 0.54;
        for (const x of [-0.2, 0.2]) slab(m, G, mid + x - 0.025, mid + x + 0.025, foot + (oval ? 0.06 : 0), top - 0.06, -0.19, -0.14, 'rose', false);
        for (let h = foot + 0.5; h < top - 0.3; h += 0.55) slab(m, G, mid - 0.55, mid + 0.55, h - 0.025, h + 0.025, -0.19, -0.145, 'rose', false);
      }
    /* the band: a dial under a round hood, or a dark square with a plain ring (the emblem in it is left out) */
    if (face) {
      const J: Face = (a, h, d) => G(a, h, d + OUT);
      m.sheet(J, 0.12, len - 0.12, UP[3], UP[4], { skin: 'white', foot: -9, step: 0.19, crest: (a) => (Math.abs(a - mid) < HEAD ? TOP + Math.sqrt(HEAD ** 2 - (a - mid) ** 2) : UP[4] - 0.05) });
      if (L < 3) dial(m, J, mid, TOP - 0.02);
      const n = L > 1 ? 5 : 12,
        arc = (t: number, r: number, d: number) => G(mid - Math.cos(t * Math.PI) * r, TOP + Math.sin(t * Math.PI) * r, d),
        H = HEAD + 0.02;
      for (let k = 0; k < n; k++) {
        const [s, t] = [k / n, (k + 1) / n];
        m.quad([arc(s, H + 0.14, 0.32), arc(t, H + 0.14, 0.32), arc(t, H + 0.14, -0.9), arc(s, H + 0.14, -0.9)], [0, 0, 0.3, 0, 0.3, 1, 0, 1], 'red');
        m.quad([arc(t, H, 0.32), arc(s, H, 0.32), arc(s, H, 0), arc(t, H, 0)], [0, 0, 0.3, 0, 0.3, 1, 0, 1], 'maroon', 0.6);
        m.quad([arc(s, H, 0.32), arc(t, H, 0.32), arc(t, H + 0.14, 0.32), arc(s, H + 0.14, 0.32)], [0, 0, 0.3, 0, 0.3, 1, 0, 1], 'maroon');
      }
    } else {
      slab(m, G, mid - 0.88, mid + 0.88, UP[3] + 0.16, UP[4] - 0.3, 0, 0.05, 'iron', L < 2);
      slab(m, G, mid - 0.8, mid + 0.8, UP[3] + 0.24, UP[4] - 0.38, 0, 0.065, 'dark', L < 2);
      if (L < 3) disc(m, G, mid, (UP[3] + UP[4]) / 2 - 0.07, 0.5, 0.62, 0.08, 'limed');
      if (!L) for (let k = 0; k < 13; k++) slab(m, G, 0.1 + k * 0.19, 0.19 + k * 0.19, UP[4] - 0.17, UP[4] - 0.06, 0, 0.07, 'blue');
    }
    for (const [h, t, o] of [[UP[1], 0.16, 0.16], [UP[2], 0.14, 0.13], [UP[3], 0.14, 0.13]]) {
      if (L > 2) continue;
      slab(m, G, -o * T, len + o * T, h - t / 2, h + t / 2, 0, o, 'white', false);
    }
    /* cords of light */
    const hue = LIT[i],
      top = face ? TOP : UP[4] - 0.05;
    for (const a of [0.07, len - 0.12]) strip(m, G, a, a + 0.05, 0.6, top, hue, face ? OUT + 0.02 : 0.09);
    strip(m, G, 0.1, len - 0.1, 0.72, 0.77, hue, 0.09);
    if (L > 1) continue;
    const s = m.seed;
    m.seed = HUE[hue];
    round(m, G, mid, 1.62, 1.65, 0.77, 0.05, false, 0.08, 'glow');
    round(m, G, mid, 3.45, 4.6, 0.79, 0.05, false, 0.08, 'glow');
    round(m, G, mid, 6.05 + 0.62, 7.35, 0.79, 0.05, true, 0.08, 'glow');
    m.seed = s;
    if (face) {
      m.seed = HUE[hue];
      const n = 12;
      for (let k = 0; k < n; k++) {
        const e = (t: number, r: number): V => G(mid - Math.cos(t * Math.PI) * r, TOP + Math.sin(t * Math.PI) * r, 0.34);
        m.quad([e(k / n, 0.98), e((k + 1) / n, 0.98), e((k + 1) / n, 1.03), e(k / n, 1.03)], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
      }
      m.seed = s;
    } else strip(m, G, 0.1, len - 0.1, UP[3] + 0.08, UP[3] + 0.13, hue, 0.15);
  }
  /* roof, the small openings in it, the neck with its cap */
  const E = UP[4];
  shell(m, [[R, E - 0.02], [R + EAVE, E - 0.02]], 'maroon', 0.5);
  shell(m, [[R + EAVE, E - 0.02], [R + EAVE, E + 0.08]], 'maroon');
  tiled(m, R + EAVE, E + 0.08, 0.5, 14.45, 18);
  if (L < 2)
    for (let i = 0; i < 8; i += 2) {
      const F = side(i, 1.9),
        c = F.len / 2;
      const G: Face = (a, h, d) => F(a, Y + h, d);
      slab(m, G, c - 0.2, c + 0.2, 12.5, 12.95, -0.5, 0.18, 'dark');
      slab(m, G, c - 0.27, c + 0.27, 12.95, 13.02, -0.5, 0.28, 'red');
    }
  shell(m, [[0.55, 14.35], [0.55, 14.5], [0.42, 14.5], [0.42, 15.2]], 'dark');
  if (L < 2)
    for (let i = 0; i < 8; i++) {
      const p = corner(i, 0.44);
      lathe(m, p, Y, [[0.05, 14.5], [0.05, 15.2]], 'teak', 4);
    }
  shell(m, [[0.42, 15.2], [0.78, 15.2]], 'maroon', 0.5);
  shell(m, [[0.78, 15.2], [0.78, 15.32]], 'maroon');
  tiled(m, 0.78, 15.32, 0.04, 16.8, 6);
  if (L < 2) lathe(m, at, Y, [[0.05, 16.7], [0.07, 16.9], [0.02, 17], [0.012, 17.4]], 'dark', 6);
  porch(m);
}
/** The small porch on the west side. */
function porch(m: Mesh) {
  const f = new Frame(at, Math.PI),
    [u0, u1, v] = [R - 0.1, R + 3, 1.25],
    Q = (a: P, b: P): Face => {
      const g = plane(a, b);
      return (x, h, d) => g(x, Y + h, d);
    },
    s = m.seed;
  m.flat(f.box(u0, u1 + 0.2, -v - 0.2, v + 0.2), Y + 0.14, 'cement');
  const back = f.box(u0, u0 + 1.3, -v, v);
  for (let i = 0; i < 4; i++) m.sheet(Q(back[i], back[(i + 1) % 4]), 0, Math.hypot(back[(i + 1) % 4][0] - back[i][0], back[(i + 1) % 4][1] - back[i][1]), -0.3, 2.6, { skin: 'limed', foot: 0, holes: i === 1 ? [] : [{ a: 1.25, y: 0.2, w: 0.45, h: 1.95, deep: 0.1, back: 'teak', door: true }] });
  for (const e of [-1, 1]) {
    const c = f.p(u1 - 0.25, e * (v - 0.22));
    lathe(m, c, Y, [[0.24, -0.3], [0.24, 0.3], [0.17, 0.34], [0.17, 2.35], [0.24, 2.45], [0.24, 2.6]], 'white', [12, 8, 6, 4][m.lod]);
    if (m.lod < 2) {
      m.seed = HUE[e > 0 ? 'blue' : 'violet'];
      const n = m.lod ? 16 : 32,
        q = (t: number, h: number): V => [c[0] + Math.sin(t * 22) * 0.19, Y + 0.4 + t * 1.9 + h, c[1] + Math.cos(t * 22) * 0.19];
      for (let i = 0; i < n; i++) m.quad([q(i / n, 0), q((i + 1) / n, 0), q((i + 1) / n, 0.06), q(i / n, 0.06)], [0, 0, 1, 0, 1, 1, 0, 1], 'glow');
      m.seed = s;
    }
  }
  for (const [a, b] of [[-v, -v + 0.25], [v - 0.25, v]]) beam(m, f, u0, u1, a, b);
  beam(m, f, u1 - 0.4, u1 - 0.1, -v, v);
  hip(m, f, u0 - 0.6, u1, -v, v, Y + 2.85, 0.95, 0.35, 'madder');
  const o = f.box(u0, u1 + 0.35, -v - 0.35, v + 0.35);
  for (let i = 0; i < 4; i++) {
    const g = Q(o[i], o[(i + 1) % 4]),
      l = Math.hypot(o[(i + 1) % 4][0] - o[i][0], o[(i + 1) % 4][1] - o[i][1]);
    strip(m, g, 0, l, 2.78, 2.83, 'red', 0.04);
  }
}
function beam(m: Mesh, f: Frame, u0: number, u1: number, v0: number, v1: number) {
  const p = f.box(u0, u1, v0, v1);
  p.forEach((a, i) => {
    const b = p[(i + 1) % 4];
    m.sheet(plane(a, b), 0, Math.hypot(b[0] - a[0], b[1] - a[1]), Y + 2.6, Y + 2.88, { skin: 'rose' });
  });
  m.flat(p, Y + 2.6, 'rose', 0.6, 0, true);
}
