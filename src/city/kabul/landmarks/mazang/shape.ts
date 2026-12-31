/** The six-sided stone tower of Deh Mazang: two storeys, buttressed corners, a dome. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { Mesh, mix, plane, type Built, type Face, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { AT, corner, HIGH, LOW, RING } from './plan';
export const BLOCKS = ['tower'] as const;
export const MID: P = [AT.x, AT.z],
  GROUND = AT.y;
const SIX = [0, 1, 2, 3, 4, 5],
  DEEP = -0.8,
  STONE: Skin = 'stone',
  TRIM: Skin = 'cement';
const side = (i: number, r: number): Face & { len: number } => {
  const f = plane(corner(i, r), corner(i + 1, r));
  return Object.assign((a: number, y: number, d: number) => f(a, y + AT.y, d), { len: f.len });
};
/** Six sloping faces between two rings. */
function band(m: Mesh, r0: number, y0: number, r1: number, y1: number, s: Skin, ao = 1) {
  for (const i of SIX) {
    const at = (k: number, r: number, y: number): V => {
        const p = corner(k, r);
        return [p[0], AT.y + y, p[1]];
      },
      h = Math.hypot(y1 - y0, r1 - r0);
    m.quad([at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)], [0, y0, r0, y0, r0 - (r0 - r1) / 2, y0 + h, (r0 - r1) / 2, y0 + h], s, ao);
  }
}
/** Stone wrapped round the corners, w metres along each side; it stands out d0 at y0 and d1 at y1. */
function wrap(m: Mesh, r: number, w: number, y0: number, d0: number, y1: number, d1: number, s: Skin) {
  for (const i of SIX) {
    const A = side(i + 5, r),
      B = side(i, r),
      ring = (y: number, d: number): V[] => {
        const c = corner(i, r + d / Math.cos(Math.PI / 6));
        return [A(A.len - w, y, 0), A(A.len - w, y, d), [c[0], y + AT.y, c[1]], B(w, y, d), B(w, y, 0)];
      },
      lo = ring(y0, d0),
      hi = ring(y1, d1),
      h = Math.hypot(y1 - y0, d1 - d0);
    let u = i * 1.7;
    for (let k = 0; k < 4; k++) {
      const l = k % 3 ? w : Math.max(d0, d1);
      m.quad([lo[k], lo[k + 1], hi[k + 1], hi[k]], [u, y0, u + l, y0, u + l, y0 + h, u, y0 + h], s, k % 3 ? 1 : 0.8);
      u += l;
    }
  }
}
/** The dressed ring round an arch, its key and its sill. */
function arch(m: Mesh, F: Face, a: number, y: number, w: number, sill: number | null) {
  const n = m.lod ? 6 : 12,
    t = 0.15,
    at = (g: number, r: number, d: number) => F(a - Math.cos(g) * r, y + Math.sin(g) * r, d);
  for (let i = 0; i < n; i++) {
    const [g, h] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
    m.quad([at(g, w, 0.06), at(h, w, 0.06), at(h, w + t, 0.06), at(g, w + t, 0.06)], [g, 0, h, 0, h, t, g, t], TRIM);
    if (m.lod < 2) m.quad([at(g, w + t, 0.06), at(h, w + t, 0.06), at(h, w + t, 0), at(g, w + t, 0)], [g, 0, h, 0, h, 0.06, g, 0.06], TRIM, 0.9);
  }
  slab(m, F, a - 0.1, a + 0.1, y + w - 0.04, y + w + 0.36, 0, 0.13, TRIM);
  if (sill !== null) slab(m, F, a - w - 0.12, a + w + 0.12, sill - 0.12, sill, 0, 0.12, TRIM);
}
/** A flat knob on a wall. */
function boss(m: Mesh, F: Face, a: number, y: number, r: number, d: number, n: number, notch = 0) {
  const c = m.v(F(a, y, d), unit(F), a, y, TRIM),
    e = Array.from({ length: n + 1 }, (_, i) => {
      const g = (i / n) * Math.PI * 2,
        q = r * (1 - notch * (i & 1));
      return m.v(F(a + Math.cos(g) * q, y + Math.sin(g) * q, 0), unit(F, Math.cos(g), Math.sin(g)), a + Math.cos(g) * q, y + Math.sin(g) * q, TRIM, 0.7);
    });
  for (let i = 0; i < n; i++) m.i.push(c, e[i], e[i + 1]);
}
const unit = (F: Face, x = 0, y = 0): V => {
  const o = F(0, 0, 0),
    q = F(x, y, 0.8),
    v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]],
    l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
export function build(_: string, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  for (const i of SIX) {
    m.seed = i * 31;
    const F = side(i, LOW),
      G = side(i, HIGH),
      a = F.len / 2,
      door = i % 3 === 0;
    m.sheet(F, 0, F.len, DEEP, 5.5, {
      skin: STONE,
      foot: 0,
      lid: 5.6,
      reveal: STONE,
      holes: [door ? { a, y: 0.12, w: 0.5, h: 2.35, rise: 0.5, deep: 0.5, back: 'dark' } : { a, y: 0.95, w: 0.31, h: 1.62, rise: 0.31, deep: 0.4, back: 'dark' }],
    });
    m.sheet(G, 0, G.len, 6, 8.1, { skin: STONE, foot: -9, lid: 8.2 });
    if (lod > 2) continue;
    arch(m, F, a, door ? 2.47 : 2.57, door ? 0.5 : 0.31, door ? null : 0.95);
    if (door) slab(m, F, a - 0.8, a + 0.8, DEEP, 0.12, 0, 0.75, TRIM);
    if (lod > 1) continue;
    if (door) {
      boss(m, F, a, 4.1, 0.36, 0.07, 24, 0.22);
      boss(m, F, a, 4.1, 0.2, 0.15, 14);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) boss(m, F, a + s * (0.3 + k * 0.09), 3.78 + k * 0.17, 0.085, 0.07, 7);
    } else {
      /* a wreath hung from two nails */
      for (let k = 0; k <= 14; k++) boss(m, F, a + mix(-0.62, 0.62, k / 14), 4.3 - 0.36 * (1 - (k / 7 - 1) ** 2), 0.075 + 0.045 * (1 - Math.abs(k / 7 - 1)), 0.1, 7);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) boss(m, F, a + s * 0.66, 4.26 - k * 0.12, 0.07 - k * 0.012, 0.08, 7);
      boss(m, F, a, 4.42, 0.13, 0.1, 10, 0.25);
    }
    for (let k = 0; k < 9; k++) slab(m, G, 0.35 + ((G.len - 0.7) * k) / 9 + 0.02, 0.35 + ((G.len - 0.7) * (k + 0.55)) / 9, 7.78, 7.92, 0, 0.07, TRIM);
  }
  wrap(m, LOW, 0.62, DEEP, 0.36, 0.25, 0.36, STONE);
  wrap(m, LOW, 0.62, 0.25, 0.3, 2.3, 0.3, STONE);
  wrap(m, LOW, 0.62, 0.25, 0.36, 0.25, 0.3, TRIM);
  wrap(m, LOW, 0.66, 2.3, 0.36, 2.46, 0.36, TRIM);
  wrap(m, LOW, 0.66, 2.3, 0.3, 2.3, 0.36, TRIM);
  wrap(m, LOW, 0.62, 2.46, 0.36, 3.25, 0.05, TRIM);
  wrap(m, LOW, 0.34, 3.2, 0.06, 5.5, 0.06, TRIM);
  wrap(m, HIGH, 0.26, 6.1, 0.06, 8.05, 0.06, TRIM);
  /* cornice with a sloping shoulder, the band of the upper storey, the white upper cornice */
  band(m, LOW + 0.05, 5.42, 2.6, 5.6, TRIM, 0.7);
  band(m, 2.6, 5.6, 2.6, 5.76, TRIM);
  band(m, 2.6, 5.76, 1.98, 6.18, TRIM);
  band(m, 1.98, 6.18, HIGH, 6.2, TRIM);
  band(m, HIGH, 7.02, 1.88, 7.04, TRIM, 0.7);
  band(m, 1.88, 7.04, 1.88, 7.14, TRIM);
  band(m, 1.88, 7.14, HIGH, 7.16, TRIM);
  band(m, HIGH + 0.04, 8, 2.05, 8.18, 'cream', 0.7);
  band(m, 2.05, 8.18, 2.05, 8.42, 'cream');
  band(m, 2.05, 8.42, 1.5, 8.55, 'cream');
  const n = [24, 16, 10, 6][lod];
  lathe(m, MID, AT.y, [[1.56, 8.48], [1.5, 8.72], [1.3, 8.98], [1, 9.2], [0.62, 9.37], [0.3, 9.45]], STONE, n);
  lathe(m, MID, AT.y, [[0.3, 9.43], [0.27, 9.5], [0.17, 9.55], [0.2, 9.63], [0.15, 9.72], [0.03, 9.78], [0.022, 10.45], [0.001, 10.5]], TRIM, Math.min(n, 12));
  if (lod < 3)
    for (const i of SIX) {
      const p = corner(i, 2.4);
      lathe(m, p, AT.y, [[0.001, 5.72], [0.12, 5.76], [0.185, 5.9], [0.17, 6.02], [0.1, 6.11], [0.001, 6.14]], 'cream', lod ? 7 : 12);
    }
  /* the planted ring inside a kerb painted red and white */
  const K = [60, 60, 20, 12][lod],
    ring = (i: number, r: number): P => [AT.x + Math.sin((i / K) * Math.PI * 2) * r, AT.z + Math.cos((i / K) * Math.PI * 2) * r];
  m.flat(Array.from({ length: K }, (_, i) => ring(i, RING)), AT.y + 0.12, 'earth');
  for (let i = 0; i < K; i++) {
    const F = plane(ring(i, RING), ring(i + 1, RING));
    slab(m, (a, y, d) => F(a, y + AT.y, d), 0, F.len, -0.4, 0.26, -0.18, 0, lod > 1 ? 'pink' : i % 2 ? 'white' : 'red');
  }
  return m.data();
}
