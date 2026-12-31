/** Small shapes that the houses, walls and terraces of Babur's Gardens share. All in the garden's own metres: x is s, z is v. */
import { bow, lobes, plane, type Face, type Hole, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
import { quad, type Q } from './plan';
export type Height = number | ((s: number, v: number) => number);
export const val = (y: Height, s: number, v: number) => (typeof y === 'number' ? y : y(s, v));
/** An even or sloping floor. */
export function floor(m: Mesh, s0: number, s1: number, v0: number, v1: number, y: Height, skin: Skin, ao = 1) {
  if (s1 - s0 > 0.01 && v1 - v0 > 0.01) m.flat(quad(s0, s1, v0, v1) as P[], y, skin, ao);
}
/** A block with its top; sides may be left out: w, e, n, s. */
export function block(m: Mesh, s0: number, s1: number, v0: number, v1: number, y0: Height, y1: Height, skin: Skin, top: Skin = skin, but = '') {
  const side = (A: P, B: P) => {
    const F = plane(A, B),
      at = (y: Height) => (a: number) => {
        const q = F(a, 0, 0);
        return val(y, q[0], q[2]);
      };
    m.sheet(F, 0, F.len, at(y0)(0), at(y1)(0), { skin, base: at(y0), crest: at(y1), foot: -99 });
  };
  if (!but.includes('w')) side([s0, v0], [s0, v1]);
  if (!but.includes('s')) side([s0, v1], [s1, v1]);
  if (!but.includes('e')) side([s1, v1], [s1, v0]);
  if (!but.includes('n')) side([s1, v0], [s0, v0]);
  floor(m, s0, s1, v0, v1, y1, top);
}
/** What fills an opening: seen from its front, d metres out of the face. */
export function leaf(m: Mesh, F: Face, h: Hole, d: number, skin: Skin) {
  const n = h.rise ? [8, 5, 3, 2][m.lod] : 1,
    H = h.h + (h.rise ?? 0),
    up = (t: number) => h.y + h.h + (h.rise ?? 0) * bow(t) * (h.foil ? lobes(t, h.foil) : 1),
    uv = (a: number, y: number) => (skin === 'glass' ? [(a - h.a + h.w) / (h.w * 2), (y - h.y) / H] : [a, y]);
  for (let i = 0; i < n; i++) {
    const [p, q] = h.rise ? [-Math.cos((i / n) * Math.PI), -Math.cos(((i + 1) / n) * Math.PI)] : [-1, 1],
      [a, b] = [h.a + p * h.w, h.a + q * h.w],
      [ya, yb] = h.rise ? [up(p), up(q)] : [h.y + h.h, h.y + h.h];
    m.quad([F(a, h.y, d), F(b, h.y, d), F(b, yb, d), F(a, ya, d)], [...uv(a, h.y), ...uv(b, h.y), ...uv(b, yb), ...uv(a, ya)], skin, 0.9);
  }
}
/** A straight bar in front of a face. */
export function band(m: Mesh, F: Face, a0: number, a1: number, y0: number, y1: number, out: number, skin: Skin, ends = true) {
  const at = (a: number, y: number, d: number) => F(a, y, d);
  m.quad([at(a0, y0, out), at(a1, y0, out), at(a1, y1, out), at(a0, y1, out)], [a0, y0, a1, y0, a1, y1, a0, y1], skin);
  if (m.lod > 2) return;
  m.quad([at(a0, y1, out), at(a1, y1, out), at(a1, y1, 0), at(a0, y1, 0)], [a0, 0, a1, 0, a1, out, a0, out], skin);
  if (m.lod > 1) return;
  m.quad([at(a0, y0, 0), at(a1, y0, 0), at(a1, y0, out), at(a0, y0, out)], [a0, 0, a1, 0, a1, out, a0, out], skin, 0.6);
  if (!ends) return;
  m.quad([at(a0, y0, 0), at(a0, y0, out), at(a0, y1, out), at(a0, y1, 0)], [0, y0, out, y0, out, y1, 0, y1], skin, 0.9);
  m.quad([at(a1, y0, out), at(a1, y0, 0), at(a1, y1, 0), at(a1, y1, out)], [0, y0, out, y0, out, y1, 0, y1], skin, 0.9);
}
/** A turned column: radius and height from the foot up. twist: the shade of its strands turns round it. */
export function turned(m: Mesh, x: number, z: number, y: number, l: [number, number][], skin: Skin, seg = [12, 8, 5, 4][m.lod]) {
  for (let j = 0; j + 1 < l.length; j++) {
    const [r0, h0] = l[j],
      [r1, h1] = l[j + 1],
      k = Math.hypot(r1 - r0, h1 - h0) || 1,
      ny = (r0 - r1) / k,
      nr = (h1 - h0) / k;
    if (r0 < 1e-3 && r1 < 1e-3) continue;
    const o = m.p.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        [c, e] = [Math.sin(a), Math.cos(a)];
      m.v([x + c * r0, y + h0, z + e * r0], [c * nr, ny, e * nr], a * Math.max(r0, r1), h0, skin);
      m.v([x + c * r1, y + h1, z + e * r1], [c * nr, ny, e * nr], a * Math.max(r0, r1), h1, skin);
    }
    for (let i = 0; i < seg; i++) {
      const q = o + i * 2;
      m.i.push(q, q + 2, q + 3, q, q + 3, q + 1);
    }
  }
}
/** Offset of an outline that runs against the clock on the map with z down (as PALACE): out is positive. */
export function grow(p: Q[], d: number): Q[] {
  return p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length],
      c = p[(i + 1) % p.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      k = Math.hypot(c[0] - b[0], c[1] - b[1]),
      n: Q = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
      e: Q = [(c[1] - b[1]) / k, -(c[0] - b[0]) / k],
      q = Math.max(0.4, 1 + n[0] * e[0] + n[1] * e[1]);
    return [b[0] + ((n[0] + e[0]) * d) / q, b[1] + ((n[1] + e[1]) * d) / q];
  });
}
/** A sheet roof over an outline: eave, slope of `run` metres up to a flat ridge, its edge board and its underside. */
export function hipped(m: Mesh, p: Q[], eave: number, over: number, run: number, up: number, skin: Skin, under: Skin = 'wood') {
  const o = grow(p, over),
    t = grow(p, -run),
    n = p.length,
    board = 0.22;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      [a, b, c, d] = [o[i], o[j], t[j], t[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      e: Q = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      along = (q: Q) => (q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1];
    /* outline with the house on the right: from outside b is on the left */ m.quad(
      [[b[0], eave + board, b[1]], [a[0], eave + board, a[1]], [d[0], eave + up, d[1]], [c[0], eave + up, c[1]]],
      [-l, 0, 0, 0, -along(d), run, -along(c), run],
      skin,
    );
    m.quad([[b[0], eave, b[1]], [a[0], eave, a[1]], [a[0], eave + board, a[1]], [b[0], eave + board, b[1]]], [-l, 0, 0, 0, 0, board, -l, board], 'tin', 0.8);
    if (m.lod < 3) m.quad([[a[0], eave, a[1]], [b[0], eave, b[1]], [p[j][0], eave, p[j][1]], [p[i][0], eave, p[i][1]]], [0, 0, l, 0, l, over, 0, over], under, 0.6);
  }
  m.flat(t as P[], eave + up, skin);
}
export const along = (A: Q, B: Q, t: number): Q => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
export type { V };
