/** The ground below the dams: a bare crust of lime with shallow sheets of milky water, and grass only in islands. The photos show it so; the satellite picture is too coarse for it, so where each island and each stream lies is a guess. Pure: the worker of the valley tiles uses it. */
import type { AmirJson } from './data';
import { edgeOf, N, PAD, STEP, type TileData } from '../valley/format';
/** Points along the foot of the dams: x, z, height of the foot, 1 at a waterfall. */
export function feet(J: AmirJson): Float32Array {
  const o: number[] = [];
  J.dams.forEach((d, k) => {
    for (let i = 0; i < d.t.length; i += 4)
      o.push(d.p[i * 2], d.p[i * 2 + 1], d.t[i], J.falls.some((f) => f.dam === k && Math.abs(f.at - i) * 2 < f.w) ? 1 : 0);
  });
  return new Float32Array(o);
}
const hash = (x: number, z: number) => {
    let n = Math.imul(x + 40000, 1664525) + Math.imul(z + 40000, 22695477);
    n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
    return ((n ^ (n >>> 13)) & 0xffff) / 0xffff;
  },
  ss = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const ns = (x: number, z: number) => {
  const i = Math.floor(x),
    k = Math.floor(z),
    f = x - i,
    g = z - k,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (hash(i, k) * (1 - u) + hash(i + 1, k) * u) * (1 - v) + (hash(i, k + 1) * (1 - u) + hash(i + 1, k + 1) * u) * v;
};
/** How far the crust reaches from the wall, metres. */ const NEAR = 170,
  END = 430;
/** Changes cover and wetness of a tile. Returns what turns its picture from above from green to lime, or null far from the dams. */
export function crust(d: TileData, F: Float32Array): ((mac: Uint8Array) => void) | null {
  const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD,
    W = (N - 1) * STEP,
    P: number[] = [];
  for (let q = 0; q < F.length; q += 4) if (F[q] > x0 - END && F[q] < x0 + W + END && F[q + 1] > z0 - END && F[q + 1] < z0 + W + END) P.push(q);
  if (!P.length) return null;
  /* distance to the wall every 16 m */ const C = 8,
    n = Math.ceil(N / C) + 1,
    far = new Float32Array(n * n),
    foot = new Float32Array(n * n),
    pour = new Float32Array(n * n);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * C * STEP,
        z = z0 + k * C * STEP;
      let b = 1e9,
        w = 1e9,
        y = 0;
      for (const q of P) {
        const e = Math.hypot(F[q] - x, F[q + 1] - z);
        if (e < b) {
          b = e;
          y = F[q + 2];
        }
        if (F[q + 3] && e < w) w = e;
      }
      far[k * n + i] = b;
      foot[k * n + i] = y;
      pour[k * n + i] = w;
    }
  const lime = new Uint8Array(N * N),
    { h, A, E } = d;
  let any = false;
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const o = k * N + i,
        c = Math.floor(k / C) * n + Math.floor(i / C);
      if (far[c] > END + 24) continue;
      const u = (i % C) / C,
        v = (k % C) / C,
        mix = (a: Float32Array) => (a[c] * (1 - u) + a[c + 1] * u) * (1 - v) + (a[c + n] * (1 - u) + a[c + n + 1] * u) * v,
        e = mix(far);
      if (h[o] > foot[c] + 1.6) continue;
      /* above: the lake's own side, or a hill */ const s =
          Math.hypot(h[Math.min(N * N - 1, o + 1)] - h[Math.max(0, o - 1)], h[Math.min(N * N - 1, o + N)] - h[Math.max(0, o - N)]) / (2 * STEP),
        w = (1 - ss(NEAR, END, e)) * (1 - ss(0.12, 0.26, s)) * (1 - A[o * 4 + 1] / 255);
      if (w < 0.02) continue;
      const x = x0 + i * STEP,
        z = z0 + k * STEP,
        wx = x + 14 * ns(x / 31, z / 31 + 7),
        wz = z + 14 * ns(x / 31 + 40, z / 31);
      /* braided rills 1 to 6 m wide that part and meet again */ const r1 = Math.abs(ns(wx / 46 + 3, wz / 34) - 0.5),
        r2 = Math.abs(ns(wx / 21 + 9, wz / 17 + 5) - 0.5),
        wide = 0.018 + 0.05 * ns(x / 60, z / 60 + 20) ** 2,
        run = Math.max(
          1 - ss(wide * 0.55, wide, r1),
          0.8 * (1 - ss(0.012, 0.04, r2)) * ss(0.45, 0.6, ns(x / 55 + 8, z / 55)),
          1 - ss(5, 16, mix(pour) + 6 * ns(x / 5, z / 5)),
        );
      /* islands of grass 2 to 15 m, mostly beside the water */ const g =
          0.55 * ns(x / 13 + 2, z / 13) + 0.3 * ns(x / 5.5, z / 5.5 + 4) + 0.15 * ns(x / 2.6, z / 2.6) + 0.1 * (1 - ss(wide, wide + 0.09, r1)),
        keep = 0.85 * ss(0.57, 0.74, g + 0.55 * (1 - w) * (1 - w)) * (1 - run);
      if (A[o * 4]) A[o * 4] *= 1 - (1 - keep) * Math.min(1, w * 1.6);
      const wet = run * Math.min(1, w * 2) * (1 - ss(0.07, 0.14, s));
      if (wet > 0.03) A[o * 4 + 2] = Math.max(A[o * 4 + 2], Math.min(240, wet * 240));
      lime[o] = 255 * (1 - keep) * Math.min(1, w * 1.6);
      any = true;
      void E;
    }
  if (!any) return null;
  return (m) => {
    for (let o = 0; o < N * N; o++) {
      const w = lime[o] / 255;
      if (!w) continue;
      const q = o * 4,
        x = x0 + (o % N) * STEP,
        z = z0 + Math.floor(o / N) * STEP,
        /* algae and damp stain the lime grey-green, iron stains it brown */ t = 0.9 + 0.16 * hash(o, 7),
        green = 0.75 * ss(0.44, 0.62, 0.5 * ns(x / 52 + 30, z / 40) + 0.3 * ns(x / 13, z / 13 + 12) + 0.2 * ns(x / 4, z / 4)),
        brown = 0.6 * ss(0.56, 0.72, 0.7 * ns(x / 24 + 70, z / 24) + 0.3 * ns(x / 5, z / 5 + 8));
      m[q] += (206 * t * (1 - 0.2 * green) * (1 - 0.1 * brown) - m[q]) * w;
      m[q + 1] += (193 * t * (1 - 0.13 * green) * (1 - 0.22 * brown) - m[q + 1]) * w;
      m[q + 2] += (163 * t * (1 - 0.2 * green) * (1 - 0.36 * brown) - m[q + 2]) * w;
    }
  };
}
