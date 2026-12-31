import * as THREE from 'three';
/** One dove, about a metre long; its material makes it as large as it is. position: flying, stand: on its feet, wing: how far out on the wing, tone: light or dark, 2 for the legs. plain: a sixth of the corners, for far ones and for shadows. */
export function birdShape(plain = false) {
  // Every corner has two places: flying and standing. Rings along the body from beak to tail: y, z, half width, half height, tone.
  const FL = [
      [0, 0.57, 0.006, 0.006, 0.3],
      [0.005, 0.51, 0.028, 0.028, 0.45],
      [0.015, 0.45, 0.05, 0.052, 0.5],
      [0.015, 0.38, 0.05, 0.053, 0.42],
      [0.01, 0.3, 0.064, 0.064, 0.4],
      [0.01, 0.2, 0.1, 0.095, 0.62],
      [0, 0.06, 0.125, 0.115, 0.85],
      [0, -0.1, 0.12, 0.1, 0.9],
      [0.005, -0.25, 0.085, 0.07, 0.95],
      [0.01, -0.36, 0.055, 0.04, 0.9],
      [0.01, -0.43, 0.06, 0.014, 0.6],
      [0.005, -0.68, 0.14, 0.006, 0.35],
    ],
    ST = [
      [0.6, 0.35, 0.006, 0.006],
      [0.615, 0.29, 0.026, 0.026],
      [0.63, 0.23, 0.05, 0.05],
      [0.6, 0.165, 0.055, 0.058],
      [0.5, 0.15, 0.068, 0.072],
      [0.41, 0.13, 0.115, 0.12],
      [0.33, 0.05, 0.15, 0.15],
      [0.29, -0.08, 0.145, 0.135],
      [0.265, -0.22, 0.105, 0.095],
      [0.245, -0.33, 0.065, 0.055],
      [0.235, -0.41, 0.05, 0.022],
      [0.19, -0.68, 0.06, 0.008],
    ];
  const P: number[] = [],
    Q: number[] = [],
    W: number[] = [],
    C0: number[] = [];
  type Cn = { f: number[]; s: number[]; w?: number; c: number };
  const tri = (...v: Cn[]) => {
    for (const q of v) {
      P.push(...q.f);
      Q.push(...q.s);
      W.push(q.w ?? 0);
      C0.push(q.c);
    }
  };
  const H = plain ? 4 : 7,
    K = plain ? [0, 3, 6, 9, 11] : FL.map((_, k) => k);
  const ring = (T: number[][], k: number, h: number) => {
    const a = T[Math.max(0, k - 1)],
      b = T[Math.min(T.length - 1, k + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ty = (b[0] - a[0]) / l,
      tz = (b[1] - a[1]) / l,
      g0 = (h / H) * 6.2832,
      x = Math.cos(g0) * T[k][2],
      u = Math.sin(g0) * T[k][3];
    return [x, T[k][0] - tz * u, T[k][1] + ty * u];
  };
  const cn = (k: number, h: number): Cn => ({ f: ring(FL, k, h % H), s: ring(ST, k, h % H), c: FL[k][4] });
  for (let q = 0; q + 1 < K.length; q++)
    for (let h = 0; h < H; h++) {
      const k = K[q],
        l = K[q + 1];
      tri(cn(k, h), cn(k, h + 1), cn(l, h + 1));
      tri(cn(k, h), cn(l, h + 1), cn(l, h));
    }
  for (const s of [-1, 1]) {
    const w = (f: number[], t: number[], q: number, c: number): Cn => ({ f: [f[0] * s, f[1], f[2]], s: [t[0] * s, t[1], t[2]], w: q, c });
    const a = w([0.07, 0.05, 0.25], [0.1, 0.42, 0.13], 0, 0.9),
      b = w([0.5, 0.05, 0.31], [0.165, 0.33, 0.08], 0.5, 0.95),
      c = w([0.48, 0.05, -0.1], [0.15, 0.24, -0.2], 0.5, 0.8),
      d = w([0.07, 0.05, -0.17], [0.07, 0.385, -0.2], 0, 0.9),
      e = w([1.05, 0.05, 0.03], [0.04, 0.225, -0.58], 1, 0.3);
    tri(a, b, c);
    tri(a, c, d);
    tri(b, e, c);
    const L = (x: number, y: number, z: number): Cn => ({ f: [0.04 * s, 0, -0.1], s: [x * s, y, z], c: 2 });
    tri(L(0.05, 0.22, -0.05), L(0.066, 0.22, -0.05), L(0.058, 0, 0));
    tri(L(0.05, 0.22, -0.05), L(0.058, 0.22, -0.066), L(0.058, 0, 0));
    tri(L(0.035, 0.004, 0.075), L(0.08, 0.004, 0.07), L(0.058, 0.02, -0.03));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('stand', new THREE.Float32BufferAttribute(Q, 3));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('wing', new THREE.Float32BufferAttribute(W, 1));
  geo.setAttribute('tone', new THREE.Float32BufferAttribute(C0, 1));
  return geo;
}
