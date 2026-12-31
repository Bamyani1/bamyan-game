/** The shrine itself as triangles, in its own metres (plan.ts). The front looks west. */
import { Wall, type Hole, type Lod, type Mesh, type V } from '../khishti/mesh';
import { ART, mesh } from './art';
import { CORNER, DEEP, DOMES, FLANK, FLOOR, HALF, MINARET, PORTAL, WALL } from './plan';
const { FRIEZE, LATTICE, PANEL, SCROLL, CREAM, TURQ, MARBLE, DOME, STONE, WINDOW, VAULT, VASE, GREY, DOOR, CLOCK, MEDAL } = ART;
export const EDGE = 0xcfc5b2,
  GLAZE = 0x2a8b75,
  BOX = 0x4d9db4,
  METAL = 0xa9a79f;
const POINT = 0.42;
/** The raised edge of an arch from its left foot over the point to the right one. */
export function rim(w: Wall, h: Hole, wide: number, d: number, tint: number, foot = h.y) {
  const n = [12, 6, 0][w.m.lod],
    o = { tint };
  if (!n) return;
  const inn = w.curve(h, n),
    out = w.curve({ ...h, w: h.w + wide, top: h.top + wide * 1.1 }, n);
  const l = [[h.c - h.w, foot], ...inn, [h.c + h.w, foot]],
    k = [[h.c - h.w - wide, foot], ...out, [h.c + h.w + wide, foot]];
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b, c, e] = [l[i], l[i + 1], k[i + 1], k[i]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-3) continue;
    w.m.poly([w.at(a[0], a[1], d), w.at(b[0], b[1], d), w.at(c[0], c[1], d), w.at(e[0], e[1], d)], [0, 0, 0.3, 0, 0.3, 0.1, 0, 0.1], STONE, o);
    if (w.m.lod) continue;
    w.m.poly([w.at(e[0], e[1], d), w.at(c[0], c[1], d), w.at(c[0], c[1]), w.at(e[0], e[1])], [0, 0, 0.3, 0, 0.3, 0.1, 0, 0.1], STONE, o);
    w.m.poly([w.at(a[0], a[1], -0.1), w.at(b[0], b[1], -0.1), w.at(b[0], b[1], d), w.at(a[0], a[1], d)], [0, 0, 0.3, 0, 0.3, 0.1, 0, 0.1], STONE, o);
  }
}
/** A deep opening with a door under its vault. */
function iwan(w: Wall, h: Hole, a0: number, a1: number, y1: number, art: number, door: { c: number; w: number; top: number }) {
  const { m } = w,
    D = -(h.deep ?? 1.3);
  if (m.lod === 2) {
    w.rect(a0, a1, h.y, y1, 0, art);
    w.fill(h, 0.06, VAULT, { tint: 0x8d8d8d });
    return;
  }
  /* field() draws a plain arch from the street on; this one stays deep there */ const lod = m.lod;
  m.lod = 0;
  w.field(a0, a1, h.y, y1, [{ ...h, back: VAULT, point: POINT, look: { ao: 0.5 } }], art);
  m.lod = lod;
  const mid = h.y + (h.top - h.y) * 0.44,
    rows = m.lod ? [] : [h.c - h.w * 0.99, h.c + h.w * 0.99];
  w.rect(h.c - h.w, h.c + h.w, h.y, mid, D + 0.02, SCROLL, { ao: 0.6 });
  w.rect(h.c - h.w, h.c + h.w, h.y, h.y + 1.25, D + 0.03, MARBLE, { ao: 0.7, tint: 0xd8c9a0 });
  for (const a of rows) {
    const s = a < h.c ? 1 : -1,
      q: V[] = [w.at(a, h.y, s > 0 ? 0 : D), w.at(a, h.y, s > 0 ? D : 0), w.at(a, h.spring, s > 0 ? D : 0), w.at(a, h.spring, s > 0 ? 0 : D)];
    m.poly(q, [0, 0, -D / 1.3, 0, -D / 1.3, 2.4, 0, 2.4], SCROLL, { ao: 0.6 });
  }
  w.slab(h.c - h.w, h.c + h.w, mid, mid + 0.14, D, D + 0.3, STONE, { tint: EDGE, ao: 0.7 });
  w.slab(door.c - door.w - 0.17, door.c + door.w + 0.17, h.y, door.top + 0.32, D, D + 0.1, STONE, { tint: 0x8a5d39, ao: 0.8 });
  w.rect(door.c - door.w, door.c + door.w, h.y, door.top, D + 0.13, DOOR, { uv: [0, 0, 1, 1], ao: 0.85 });
}
/** Band and cornice that run round the whole building. */
function crown(w: Wall, a0: number, a1: number) {
  w.rect(a0, a1, 7.36, 7.48, 0.05, STONE, { tint: EDGE });
  w.band(a0, a1, 7.48, WALL - 0.1, 0.02, FRIEZE);
  w.slab(a0 - 0.05, a1 + 0.05, WALL - 0.1, WALL + 0.02, -0.35, 0.12, STONE, { tint: EDGE });
}
/** One side of the front between the high part and the corner. a: metres from the axis; s: which way they count along the wall. */
function wing(w: Wall, s: 1 | -1) {
  const a = (z: number) => HALF + s * z,
    span = (p: number, q: number) => [Math.min(a(p), a(q)), Math.max(a(p), a(q))] as const,
    c = a(9.85),
    fine = w.m.lod < 2;
  for (const [p, q, x0, x1] of [[5.6, 7.45, 6.23, 7.19], [12.25, HALF, 12.45, 13.2]]) {
    const [s0, s1] = span(p, q),
      [t0, t1] = span(x0, x1),
      h: Hole = { c: (t0 + t1) / 2, w: (t1 - t0) / 2, y: FLOOR + 0.15, spring: 5.75, top: 6.36, point: POINT };
    w.rect(s0, s1, FLOOR, 7.36, 0, SCROLL);
    if (!fine) continue;
    w.fill(h, 0.03, PANEL);
    rim(w, h, 0.07, 0.05, EDGE);
    w.rect(t0, t1, 6.6, 7.24, 0.03, CREAM);
    w.m.poly(oval(w, (t0 + t1) / 2, 6.92, 0.34, 0.2), OVAL, STONE, { tint: 0x9c4450 });
  }
  const [f0, f1] = span(7.45, 12.25),
    [i0, i1] = span(8.24, 11.46);
  w.rect(f0, i0, FLOOR, 7.36, 0.04, SCROLL);
  w.rect(i1, f1, FLOOR, 7.36, 0.04, SCROLL);
  w.rect(i0, i1, 6.55, 7.36, 0.04, SCROLL);
  if (fine) for (const [x0, x1, y0, y1] of [[f0, f0 + 0.07, FLOOR, 7.36], [f1 - 0.07, f1, FLOOR, 7.36], [i0 - 0.08, i0, FLOOR, 6.62], [i1, i1 + 0.08, FLOOR, 6.62], [i0, i1, 6.54, 6.62]]) w.rect(x0, x1, y0, y1, 0.07, STONE, { tint: EDGE });
  const h: Hole = { c, w: 1.42, y: FLOOR, spring: 4.7, top: 6.12, deep: 1.25 };
  iwan(w, h, i0, i1, 6.55, CREAM, { c, w: 0.72, top: 3.35 });
  rim(w, { ...h, point: POINT }, 0.2, 0.1, GLAZE, 2.55);
  if (fine) for (const e of [-1, 1]) w.slab(c + e * 1.55 - 0.14, c + e * 1.55 + 0.14, FLOOR, 2.55, 0, 0.13, STONE, { tint: EDGE });
}
const OVAL = Array.from({ length: 12 }, (_, i) => [0.5 + 0.5 * Math.cos((i / 12) * 6.2832), 0.5 + 0.5 * Math.sin((i / 12) * 6.2832)]).flat();
const oval = (w: Wall, a: number, y: number, r: number, h: number) => Array.from({ length: 12 }, (_, i) => w.at(a + r * Math.cos((i / 12) * 6.2832), y + h * Math.sin((i / 12) * 6.2832), 0.045));
/** The high front with the great arch, the clock over it, and the lower parts beside it. */
function portal(m: Mesh) {
  const { z, x, top } = PORTAL,
    F = FLANK,
    w = new Wall(m, x, -z, x, z),
    band = 8.7;
  const fine = m.lod < 2;
  for (const s of [0, 2 * z - 1.25]) {
    w.rect(s, s + 1.25, FLOOR, band, 0, SCROLL);
    if (!fine) continue;
    w.rect(s + 0.28, s + 0.97, FLOOR + 0.12, 2.9, 0.02, PANEL, { uv: [0, 0, 1, 0.3] });
    for (const e of [0, 1.17]) w.rect(s + e, s + e + 0.08, FLOOR, band, 0.03, STONE, { tint: 0x57909c });
    w.rect(s ? s + 0.98 : s + 0.17, s ? s + 1.08 : s + 0.27, 2.9, band - 0.2, 0.025, STONE, { tint: 0xa4605a });
  }
  w.rect(1.25, 2 * z - 1.25, 7.58, band, 0, SCROLL);
  if (fine) w.rect(1.17, 2 * z - 1.17, 7.5, 7.58, 0.05, STONE, { tint: 0x57909c });
  const h: Hole = { c: z, w: 1.48, y: FLOOR, spring: 5.12, top: 6.93, deep: 1.9 };
  iwan(w, h, 1.25, 2 * z - 1.25, 7.58, TURQ, { c: z, w: 0.95, top: 3.65 });
  rim(w, { ...h, point: POINT }, 0.24, 0.12, GLAZE, 2.56);
  if (fine) {
    for (const e of [-1, 1]) {
      w.slab(z + e * 1.63 - 0.16, z + e * 1.63 + 0.16, FLOOR, 2.56, 0, 0.16, STONE, { tint: EDGE });
      m.poly(oval(w, z + e * 1.25, 7, 0.24, 0.22), OVAL, STONE, { tint: 0xd6ad3c });
    }
  }
  /* the band with the long white field stands out a little */ const b = 0.12;
  w.slab(-b, 2 * z + b, band, top, -0.3, b, SCROLL);
  if (fine) w.rect(0.15, 2 * z - 0.15, band + 0.12, top - 0.12, b + 0.015, MEDAL, { uv: [0, 0, 1, 1] });
  w.slab(-b - 0.06, 2 * z + b + 0.06, top - 0.09, top, -0.3, b + 0.07, STONE, { tint: EDGE });
  w.slab(-b, 2 * z + b, band - 0.06, band + 0.02, -0.2, b + 0.05, STONE, { tint: EDGE });
  /* clock */ const k = 1.17;
  w.slab(z - k, z + k, top, top + 0.12, -0.75, 0, STONE, { tint: EDGE });
  w.slab(z - k, z + k, top + 0.12, top + 2.42, -0.62, -0.08, STONE, { tint: 0xd9d8d2 });
  w.rect(z - k, z + k, top + 0.12, top + 2.42, -0.07, CLOCK, { uv: [0, 0, 1, 1] });
  const rear = new Wall(m, x + 0.62, z, x + 0.62, -z);
  rear.rect(z - k, z + k, top, top + 2.42, 0, STONE, { tint: 0xb9b6ac });
  /* sides of the high part, then the lower part up to the minaret */ for (const s of [1, -1] as const) {
    const e = s > 0 ? new Wall(m, x, z, 0.5, z) : new Wall(m, 0.5, -z, x, -z),
      at = (q: number) => (s > 0 ? q - x : 0.5 - q),
      [a0, a1] = [at(x), at(F.x)].sort((p, q) => p - q);
    e.rect(a0, a1, FLOOR, band, 0, PANEL, { uv: [0, 0, 1, 1] });
    e.rect(Math.min(at(F.x), at(0.5)), Math.max(at(F.x), at(0.5)), band - 0.2, top, 0, STONE, { tint: EDGE });
    e.band(a0, a1, band, top - 0.09, 0.02, FRIEZE);
    e.slab(0, e.len, top - 0.09, top, -0.3, 0.19, STONE, { tint: EDGE });
    const f = s > 0 ? new Wall(m, F.x, z, F.x, F.z) : new Wall(m, F.x, -F.z, F.x, -z);
    f.rect(0, f.len, FLOOR, 8.62, 0, PANEL, { uv: [0, 0, 1, 1] });
    if (fine)
      f.rect(0.05, f.len - 0.05, 8.1, 8.55, 0.02, STONE, { tint: 0xc9a540 });
    f.rect(0, f.len, 8.62, 8.74, 0.06, STONE, { tint: EDGE });
    f.rect(0, f.len, 8.74, F.top, 0.02, MEDAL, { uv: [0.02, 0, 0.98, 1] });
    f.slab(-0.05, f.len + 0.05, F.top - 0.06, F.top + 0.04, -0.4, 0.1, STONE, { tint: EDGE });
    const g = s > 0 ? new Wall(m, F.x, F.z, 0.6, F.z) : new Wall(m, 0.6, -F.z, F.x, -F.z);
    g.rect(0, g.len, WALL - 1, F.top, 0, STONE, { tint: EDGE });
    g.rect(0, g.len, FLOOR, WALL - 1, 0, SCROLL);
  }
  m.lie([[x - b, top - 0.02, -z], [x - b, top - 0.02, z], [0.5, top - 0.02, z], [0.5, top - 0.02, -z]], STONE, { tint: 0x8f8878 });
  for (const s of [1, -1]) {
    const q: V[] = [[F.x, F.top, s * z], [F.x, F.top, s * F.z], [0.6, F.top, s * F.z], [0.6, F.top, s * z]];
    m.lie(s > 0 ? q : q.reverse(), STONE, { tint: 0x8f8878 });
  }
  /* its back towards the roof */ const back = new Wall(m, 0.55, F.z, 0.55, -F.z);
  back.rect(0, back.len, WALL - 0.6, F.top, 0, STONE, { tint: 0xa79e8b });
}
/** The long sides: over a grey foot narrow niches and two broad windows, small windows in threes above. */
function side(w: Wall) {
  const L = w.len,
    fine = w.m.lod < 2,
    turn = (x: number) => x;
  w.rect(0, L, FLOOR, 2.2, 0.05, MARBLE, { tint: 0x8f8f92 });
  const holes: Hole[] = [];
  for (const c of [6.1, L - 3.1])
    for (const [d, r, top, spring] of [[0, 0.72, 5.2, 4.3], [-2.05, 0.42, 5, 4.5], [2.05, 0.42, 5, 4.5]])
      if (c + d + r < L - 0.6) holes.push({ c: turn(c + d), w: r, y: 2.3, spring, top, deep: d ? 0.12 : 0.35, back: d ? GREY : WINDOW, look: d ? { tint: 0x9a9aa2 } : {}, point: POINT });
  w.field(0, L, 2.2, 5.45, holes, GREY);
  if (fine) {
    for (const h of holes) rim(w, h, 0.1, 0.06, EDGE);
    for (const c of [6.1, L - 3.1]) for (const d of [-2.95, -1.2, 1.2, 2.95]) if (c + d > 0.8 && c + d < L - 0.6) w.slab(c + d - 0.11, c + d + 0.11, 2.2, 5.45, 0, 0.1, STONE, { tint: 0xb9b3a6 });
  }
  w.rect(0, L, 5.45, 5.55, 0.06, STONE, { tint: 0xb9b3a6 });
  w.field(0, L, 5.55, 7.36, [6.1, L - 3.1].flatMap((c) => [-1, 0, 1].map((d) => ({ c: c + d, w: 0.26, y: 5.75, spring: 6.4, top: 6.72, deep: 0.2, point: POINT }))), GREY);
  crown(w, 0, L);
}
/** Foot and steps of cream stone. */
function base(m: Mesh) {
  const X = DEEP,
    H = HALF,
    P = PORTAL,
    F = FLANK,
    e = 0.22,
    ring = [[-e, H + e], [X + e, H + e], [X + e, -H - e], [-e, -H - e], [-e, -F.z - 1.1], [F.x - 0.35, -F.z - 1.1], [F.x - 0.35, -P.z - e], [P.x - e, -P.z - e], [P.x - e, P.z + e], [F.x - 0.35, P.z + e], [F.x - 0.35, F.z + 1.1], [-e, F.z + 1.1]];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      w = new Wall(m, a[0], a[1], b[0], b[1]);
    w.rect(0, w.len, -1.4, FLOOR, 0, MARBLE, { tint: i === 0 || i === 2 ? 0xa9a69f : 0xffffff });
  });
  const lid = (x0: number, x1: number, z0: number, z1: number) => m.lie([[x0, FLOOR, z0], [x0, FLOOR, z1], [x1, FLOOR, z1], [x1, FLOOR, z0]], MARBLE);
  lid(-e, 1.5, -H - e, -F.z - 1.1);
  lid(-e, 1.5, F.z + 1.1, H + e);
  lid(F.x - 0.35, 1.5, -F.z - 1.1, F.z + 1.1);
  lid(P.x - e, F.x - 0.35, -P.z - e, P.z + e);
  for (const s of [1, -1]) {
    const q: V[] = [[-e, FLOOR, s * H], [-e, FLOOR, s * (H + e)], [X + e, FLOOR, s * (H + e)], [X + e, FLOOR, s * H]];
    m.lie(s > 0 ? q : q.reverse(), MARBLE);
  }
  /* the corners stand on blocks */ if (m.lod < 2)
    for (const s of [1, -1]) for (const x of [CORNER.x, X - CORNER.x]) box(m, x - 0.55, x + 0.55, -1.2, FLOOR + 0.04, s * CORNER.z - 0.55, s * CORNER.z + 0.55, MARBLE);
  /* steps up to the great door, a slope for the plain form one bumps into */ const n = 7,
    d = 0.34,
    x0 = P.x - e;
  if (m.lod === 2) {
    const f = x0 - n * d;
    m.lie([[f, -0.35, -P.z], [f, -0.35, P.z], [x0, FLOOR, P.z], [x0, FLOOR, -P.z]], MARBLE);
    for (const s of [1, -1]) {
      const q: V[] = [[f, -0.35, s * P.z], [x0, -0.35, s * P.z], [x0, FLOOR, s * P.z]];
      m.poly(s > 0 ? q : q.reverse(), [0, 0, 1, 0, 1, 0.6], MARBLE);
    }
  } else for (let i = 0; i < n; i++) box(m, x0 - (i + 1) * d, x0 - i * d, -1, FLOOR - ((i + 1) * (FLOOR + 0.2)) / (n + 1), -P.z, P.z, MARBLE);
}
/** A box without its underside. */
export function box(m: Mesh, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, art: number, tint = 0xffffff) {
  for (const [a, b, c, d] of [[x0, z0, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0]]) {
    const w = new Wall(m, a, b, c, d);
    w.rect(0, w.len, y0, y1, 0, art, { tint });
  }
  m.lie([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], art, { tint });
}
/** Green dome on a round wall of tiles, a turned tip of metal on it. */
function dome(m: Mesh, d: (typeof DOMES)[number]) {
  const big = d.r > 4,
    seg = [big ? 56 : 44, big ? 28 : 22, 14][m.lod],
    n = [9, 6, 4][m.lod],
    k = d.r / 4.86,
    foot = d.y - 1.35 * k,
    low = d.r * 0.945;
  m.turned(d.x, d.z, [low - 0.12, WALL - 0.6, low - 0.12, foot - 0.12, low + 0.08, foot - 0.08, low + 0.08, foot], seg, SCROLL, { tint: 0xe6e0d8, round: big ? 20 : 14 });
  const p = [low, foot, d.r * 0.985, foot + (d.y - foot) * 0.5];
  /* over its widest ring it closes to a soft point: read off the photographs */ const S = [1, 0.995, 0.975, 0.93, 0.86, 0.76, 0.62, 0.44, 0.23, 0];
  const T = [0, 0.14, 0.27, 0.41, 0.54, 0.67, 0.79, 0.89, 0.965, 1];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 9,
      q = Math.min(8, t | 0),
      f = t - q;
    p.push(d.r * (S[q] + (S[q + 1] - S[q]) * f), d.y + (d.top - d.y) * (T[q] + (T[q + 1] - T[q]) * f));
  }
  m.turned(d.x, d.z, p, seg, DOME, { round: big ? 4 : 3, once: true });
  const h = d.tip - d.top;
  if (m.lod < 2) m.turned(d.x, d.z, [0.3, d.top - 0.08, 0.12, d.top + h * 0.12, 0.1, d.top + h * 0.3, 0.26, d.top + h * 0.38, 0.28, d.top + h * 0.46, 0.09, d.top + h * 0.56, 0.17, d.top + h * 0.68, 0.06, d.top + h * 0.8, 0, d.tip], 10, STONE, { tint: METAL });
  else m.turned(d.x, d.z, [0.24, d.top - 0.05, 0.2, d.top + h * 0.45, 0, d.tip], 4, STONE, { tint: METAL });
}
function ball(m: Mesh, x: number, z: number, y: number, r: number, tip: number) {
  const n = [8, 5, 3][m.lod],
    p: number[] = [r * 0.62, y - r * 0.95];
  for (let i = 1; i <= n; i++) {
    const t = -0.9 + (i / n) * (Math.PI / 2 + 0.9);
    p.push(i === n ? 0 : r * Math.cos(t), y + r * Math.sin(t));
  }
  m.turned(x, z, p, [16, 10, 6][m.lod], STONE, { tint: GLAZE });
  m.turned(x, z, [0.07, y + r * 0.95, 0.05, y + r + 0.3, 0.12, y + r + 0.4, 0, tip], 5, STONE, { tint: METAL });
}
/** The two tall ones beside the great arch: a net of tiles, a red ring, a lantern to look through. */
function tall(m: Mesh, z: number) {
  const { x } = MINARET,
    seg = [18, 10, 6][m.lod],
    a0 = Math.PI / 8,
    stone = { tint: 0xb3b0a6 };
  m.turned(x, z, [0.62, FLOOR, 0.62, FLOOR + 0.25, 0.5, FLOOR + 0.35, 0.62, 2.3, 0.6, 2.9, 0.46, 3.65, 0.62, 3.85, 0.62, 3.98, 0.48, 4.02], seg, VASE, { round: 3 });
  m.turned(x, z, [0.5, 4, 0.48, 14.3], seg, LATTICE, { round: 2 });
  m.turned(x, z, [0.52, 14.3, 0.52, 14.95], seg, CREAM, { tint: 0xc98a80, round: 2 });
  m.turned(x, z, [0.52, 14.93, 0.62, 15.05, 0.92, 15.5, 0.96, 15.62, 0.96, 16, 0.86, 16.02, 0, 16.02], 8, STONE, { ...stone, a0 });
  if (m.lod === 2) m.turned(x, z, [0.74, 16, 0.74, 17.2], 6, STONE, { tint: 0x77756e });
  else {
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * Math.PI * 2 + a0,
        c = [x + Math.sin(g) * 0.76, z + Math.cos(g) * 0.76];
      m.turned(c[0], c[1], [0.1, 16, 0.1, 17.25], m.lod ? 3 : 5, STONE, stone);
    }
    m.turned(x, z, [0.88, 16.9, 0.88, 17.2], 8, STONE, { ...stone, a0 });
    m.turned(x, z, [0.8, 17.2, 0.8, 16.9], 8, STONE, { ...stone, a0, ao: 0.5 });
    m.turned(x, z, [0.17, 16, 0.17, 17.2], 6, STONE, { tint: 0x8a877c });
  }
  m.turned(x, z, [0.86, 17.15, 1.08, 17.35, 1.08, 17.48, 0.6, 17.75, 0.42, 17.95, 0.4, 18.75], 8, STONE, { ...stone, a0 });
  ball(m, x, z, 19.31, 0.67, 20.7);
}
function corner(m: Mesh, x: number, z: number) {
  const seg = [16, 9, 5][m.lod];
  m.turned(x, z, [0.52, FLOOR, 0.5, 12.6], seg, LATTICE, { round: 2 });
  m.turned(x, z, [0.5, 12.58, 0.6, 12.75, 0.6, 12.9, 0.42, 12.98, 0.4, 13.1], seg, STONE, { tint: 0xb3b0a6 });
  ball(m, x, z, 13.65, 0.67, 14.95);
}
/** What stands before the front: the blue sheet-metal boxes where shoes are left. */
function boxes(m: Mesh) {
  for (const [z, x, w, d, h] of [[4.9, -3.1, 1.9, 1.2, 1.75], [9.6, -2.5, 2.6, 1.3, 1.8], [-8.2, -2.6, 1.9, 1.2, 1.7], [-12, -2.4, 1.6, 1.2, 1.7]]) {
    box(m, x - d / 2, x + d / 2, -0.4, h - 0.2, z - w / 2, z + w / 2, STONE, BOX);
    if (m.lod) continue;
    const f = new Wall(m, x - d / 2, z - w / 2, x - d / 2, z + w / 2);
    for (let i = 0; i <= 10; i++) f.slab((w * i) / 10.5, (w * i) / 10.5 + 0.05, -0.15, h - 0.25, 0, 0.03, STONE, { tint: 0x448fa6 });
  }
}
export function shrine(lod: Lod) {
  const m = mesh(lod),
    H = HALF,
    X = DEEP;
  base(m);
  /* the wall with the two smaller doors is one line, the high part stands before its middle */ const f = new Wall(m, 0, -H, 0, H);
  wing(f, -1);
  wing(f, 1);
  crown(f, 0, H - FLANK.z);
  crown(f, H + FLANK.z, 2 * H);
  portal(m);
  side(new Wall(m, 0, H, X, H));
  /* never photographed: the north side like the south, the back plain */ const north = new Wall(m, X, -H, 0, -H);
  side(north);
  const back = new Wall(m, X, H, X, -H);
  back.rect(0, 2 * H, FLOOR, 2.2, 0.05, MARBLE, { tint: 0x8f8f92 });
  back.field(0, 2 * H, 2.2, 7.36, [4, 9.2, 13.5, 17.8, 23].map((c) => ({ c, w: 0.8, y: 2.6, spring: 4.6, top: 5.6, deep: 0.15, back: GREY, look: { tint: 0x9a9aa2 }, point: POINT })), GREY);
  crown(back, 0, 2 * H);
  const r = WALL - 0.4;
  m.lie([[0, r, -H], [0, r, H], [X, r, H], [X, r, -H]], STONE, { tint: 0x9a917f });
  for (const [a, b, c, d] of [[0.35, H - 0.35, 0.35, -H + 0.35], [0.35, -H + 0.35, X - 0.35, -H + 0.35], [X - 0.35, -H + 0.35, X - 0.35, H - 0.35], [X - 0.35, H - 0.35, 0.35, H - 0.35]]) {
    const w = new Wall(m, a, b, c, d);
    w.rect(0, w.len, r, WALL, 0, STONE, { tint: 0xa79e8b });
  }
  for (const d of DOMES) dome(m, d);
  for (const s of [1, -1]) {
    tall(m, s * MINARET.z);
    corner(m, CORNER.x, s * CORNER.z);
    corner(m, X - CORNER.x, s * CORNER.z);
  }
  boxes(m);
  return m;
}
