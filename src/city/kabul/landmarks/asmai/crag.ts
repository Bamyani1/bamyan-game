/** Broken dark rock at the top of Koh-e Asmai, as on the photos of 2007: blocks with flat tops that step down the slope, soil between them. Where rock may stand and the ground under it: crag.json (tools/city/crags.py). Pure. */
import { type Mesh, type V } from '../../../brick/mesh';
import { covered } from '../crags/plan';
import C from './crag.json';
import { RAILS } from './plan';
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  Y = new Uint16Array(bytes(C.y).buffer),
  ROCK = bytes(C.rock);
const hash = (a: number, b: number, n: number) => {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(n, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const at = (d: ArrayLike<number>, x: number, z: number) => {
  const a = Math.min(C.w - 1.001, Math.max(0, (x - C.x) / C.step)),
    b = Math.min(C.h - 1.001, Math.max(0, (z - C.z) / C.step)),
    i = Math.floor(a),
    j = Math.floor(b),
    q = j * C.w + i,
    u = a - i,
    v = b - j;
  return (d[q] * (1 - u) + d[q + 1] * u) * (1 - v) + (d[q + C.w] * (1 - u) + d[q + C.w + 1] * u) * v;
};
const ground = (x: number, z: number) => C.base + at(Y, x, z) / 100;
/** The block a place belongs to: longer along the strata than across, its top tilted and only half as steep as the slope. */
function block(x: number, z: number, size: number, n: number) {
  const u = (x * 0.86 + z * 0.51) / (size * 1.7),
    v = (z * 0.86 - x * 0.51) / size,
    i = Math.floor(u),
    j = Math.floor(v);
  let far = 9,
    best = [0, 0, 0];
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const p = a + 0.12 + 0.76 * hash(a, b, n),
        q = b + 0.12 + 0.76 * hash(a, b, n + 1),
        d = (p - u) ** 2 + (q - v) ** 2;
      if (d < far) {
        far = d;
        best = [p * size * 1.7, q * size, hash(a, b, n + 2)];
      }
    }
  const [p, q, r] = best,
    cx = p * 0.86 - q * 0.51,
    cz = p * 0.51 + q * 0.86;
  return { r, cx, cz, tilt: (r - 0.5) * 0.5 * (x - cx) + (((r * 7.3) % 1) - 0.35) * 0.45 * (z - cz) };
}
/** Height of the rock over the ground; under it where soil lies. */
function rock(x: number, z: number, g: number) {
  const a = at(ROCK, x, z) / 255;
  if (a < 0.04 || covered(x, z)) return -1;
  const b = block(x, z, 3.9, 1),
    s = block(x, z, 1.5, 5),
    step = 0.4 * (ground(b.cx, b.cz) - g) + 0.3 * (ground(s.cx, s.cz) - g);
  return Math.min(a * 4, step + 0.8 * b.tilt + 0.6 * s.tilt + (b.r - 0.22) * 1.7 + (s.r - 0.45) * 0.9) - (1 - a) * 1.9;
}
export function crags(m: Mesh) {
  /* far away it takes every second or fourth of the same corners, so that nothing jumps */
  const fine = 0.85,
    skip = [1, 1, 2, 4][m.lod],
    step = fine * skip,
    nx = Math.floor(((C.w - 1) * C.step) / step),
    nz = Math.floor(((C.h - 1) * C.step) / step),
    p: V[] = [],
    up: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      /* corners a little off the grid, so that no straight lines show */
      const x = C.x + (i * skip + (hash(i * skip, j * skip, 9) - 0.5) * 0.6) * fine,
        z = C.z + (j * skip + (hash(i * skip, j * skip, 10) - 0.5) * 0.6) * fine,
        g = ground(x, z),
        r = rock(x, z, g);
      p.push([x, g + Math.max(-1.2, r), z]);
      up.push(r);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        q = [a + nx + 1, a + nx + 2, a + 1, a],
        most = Math.max(...q.map((k) => up[k]));
      if (most < 0.02) continue;
      const c = q.map((k) => p[k]) as [V, V, V, V];
      m.quad(c, c.flatMap((v) => [v[0] + v[1] * 0.6, v[2] + v[1] * 0.6]), 'crag', 0.62 + 0.38 * Math.min(1, Math.max(0, (Math.min(...q.map((k) => up[k])) + 0.6) / 1.4)));
    }
  bank(m);
}
/** A low wall of rubble holds the outer edge of the track, gone in places; the railing stands behind it. */
function bank(m: Mesh) {
  const off = 3.25,
    wide = 0.5;
  for (const [, l] of RAILS) {
    const n = (i: number) => {
      const a = l[Math.max(0, i - 1)],
        b = l[Math.min(l.length - 1, i + 1)],
        s = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        q = [(b[2] - a[2]) / s, -(b[0] - a[0]) / s];
      return q[1] > 0 ? [-q[0], -q[1]] : q;
    };
    let run = 0;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]],
        [s, t] = [n(i), n(i + 1)],
        len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      run += len;
      if (hash(i, Math.round(a[0]), 21) < 0.3) continue;
      const e = (q: number[], w: number[], d: number, y: number): V => [q[0] + w[0] * d, q[1] + y, q[2] + w[1] * d],
        h = [a, b].map((q) => 0.2 + 0.3 * hash(Math.round(q[0]), Math.round(q[2]), 3)),
        P = [e(a, s, off, h[0]), e(b, t, off, h[1]), e(a, s, off + wide, h[0] - 0.06), e(b, t, off + wide, h[1] - 0.06)],
        L = [e(a, s, off, -0.6), e(b, t, off, -0.6), e(a, s, off + wide + 0.35, -2.6), e(b, t, off + wide + 0.35, -2.6)],
        put = (c: [V, V, V, V], v0: number, v1: number) => {
          /* seen from above and from both sides, whichever way the road runs */
          const g = (c[1][0] - c[0][0]) * (c[3][2] - c[0][2]) - (c[1][2] - c[0][2]) * (c[3][0] - c[0][0]);
          const uv = [run, v0, run + len, v0, run + len, v1, run, v1];
          if (g < 0) m.quad(c, uv, 'dry', 0.9);
          else m.quad([c[1], c[0], c[3], c[2]], [run + len, v0, run, v0, run, v1, run + len, v1], 'dry', 0.9);
        };
      const flip = (b[0] - a[0]) * s[1] - (b[2] - a[2]) * s[0] > 0;
      put([P[0], P[1], P[3], P[2]], 0, wide);
      const face = (c: [V, V, V, V], v: number, out: boolean) =>
        out !== flip ? m.quad(c, [run, 0, run + len, 0, run + len, v, run, v], 'dry', 0.9) : m.quad([c[1], c[0], c[3], c[2]], [run + len, 0, run, 0, run, v, run + len, v], 'dry', 0.9);
      face([L[0], L[1], P[1], P[0]], 1, false);
      face([L[2], L[3], P[3], P[2]], 3, true);
    }
  }
}
