/** Shapes of the street things placed by lay.ts. lod 0 close by, 1 for the middle distance. */
import { L, hex, mound, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import { openSack, sack } from '../house';
import { barrel, bench, crate, cup, cylinder, teapot, tyre } from '../shop';
import type { Misc, Town } from '../layout';
import { HANG, TILT } from '../../valley/camline';

type Draw = (m: MB, o: Misc, r: Rnd, lod: number, low: (x: number, z: number) => number) => void;
const CLOTHS: RGB[] = [0x2f6fa8, 0x3d7f5a, 0xb8a888, 0x9a4a36, 0xc8bda0, 0x5a8fa0, 0xb0803a, 0x7d8790].map(hex);
const WHITE: RGB = [232, 228, 218],
  IRON: RGB = [92, 90, 87],
  TIN: RGB = [168, 170, 170],
  RUST: RGB = [118, 84, 64];
/** Quad seen from both sides, darker below. */
const two = (m: MB, a: number[], b: number[], c: number[], d: number[], k = 0.62) => {
  m.tq(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2], a[0]);
  const q = [m.r, m.g, m.b];
  m.r *= k;
  m.g *= k;
  m.b *= k;
  m.tq(b[0], b[1] - 0.012, b[2], a[0], a[1] - 0.012, a[2], d[0], d[1] - 0.012, d[2], c[0], c[1] - 0.012, c[2], b[0]);
  [m.r, m.g, m.b] = q;
};
/** Cloth between four corners (front left, front right, back right, back left), hanging through in the middle. */
const sheet = (m: MB, P: number[][], sag: number, c: RGB, n = 6, w = 4, ph = 0) => {
  const at = (u: number, v: number) => {
    const f = (k: number) => (P[0][k] * (1 - u) + P[1][k] * u) * (1 - v) + (P[3][k] * (1 - u) + P[2][k] * u) * v;
    return [f(0), f(1) - sag * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) - 0.022 * Math.sin(u * 17 + ph) * Math.sin(v * 5 + ph), f(2)];
  };
  m.mat(L.CLOTH, c);
  /* tied at its corners */ const S = (v: number) => Math.sin(Math.PI * v),
    q = [0, 0, 0, 0];
  let c0 = 0;
  m.slack = () => q[TWO[c0++ % 8]];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < w; j++) {
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].forEach(([a, b], k) => {
        const u = S((i + a) / n),
          v = S((j + b) / w);
        q[k] = 0.75 * (1 - (1 - u) * (1 - v));
      });
      two(m, at(i / n, j / w), at((i + 1) / n, j / w), at((i + 1) / n, (j + 1) / w), at(i / n, (j + 1) / w));
    }
  m.slack = null;
};
/** Which corner each point drawn by `two` is. */
const TWO = [0, 1, 2, 3, 1, 0, 3, 2];
/** Sun shade on a pole: panels in turn, a hanging edge, ribs. */
export function parasol(m: MB, x: number, y: number, z: number, R: number, a: RGB, b: RGB, lean: number, lod = 0) {
  m.push()
    .move(x, y, z)
    .rx(lean)
    .rz(lean * 0.6);
  m.mat(L.WOOD, [225, 215, 195]).rod(0, 0, 0, 0, 2.18, 0, 0.02, lod ? 3 : 6);
  const n = 8,
    P = (i: number, q: number, h: number) => {
      const t = (i / n) * 6.2832;
      return [Math.cos(t) * q, h, Math.sin(t) * q];
    };
  for (let i = 0; i < n; i++) {
    m.mat(L.CLOTH, i & 1 ? a : b);
    const j = i + 1,
      e = 1.72;
    two(m, P(j, R, e), P(i, R, e), P(i, R * 0.5, 1.98), P(j, R * 0.5, 1.98));
    two(m, P(j, R * 0.5, 1.98), P(i, R * 0.5, 1.98), P(i, 0.02, 2.14), P(j, 0.02, 2.14));
    if (lod) continue;
    m.slack = (_x, h) => (h < e - 0.1 ? 0.32 : 0);
    two(m, P(j, R * 1.02, e - 0.15), P(i, R * 1.02, e - 0.15), P(i, R, e), P(j, R, e), 0.8);
    m.slack = null;
    m.mat(L.METAL, TIN).rod(...(P(i, R, e - 0.015) as [number, number, number]), 0, 2.1, 0, 0.005, 3);
    m.rod(...(P(i, R * 0.55, 1.94) as [number, number, number]), 0, 1.62, 0, 0.005, 3);
  }
  m.pop();
}
/** Yellow or blue water can, lying on nothing: stands on y. */
export const can = (m: MB, x: number, y: number, z: number, ry: number, c: RGB, k = 1) => {
  m.push().move(x, y, z).ry(ry);
  m.mat(L.PLAIN, c, k);
  m.box(-0.085, 0.012, -0.135, 0.085, 0.31, 0.135, 55);
  m.quad(-0.085, 0.31, 0.135, 0.085, 0.31, 0.135, 0.05, 0.36, 0.1, -0.05, 0.36, 0.1);
  m.quad(0.085, 0.31, -0.135, -0.085, 0.31, -0.135, -0.05, 0.36, -0.1, 0.05, 0.36, -0.1);
  m.quad(0.085, 0.31, 0.135, 0.085, 0.31, -0.135, 0.05, 0.36, -0.1, 0.05, 0.36, 0.1);
  m.quad(-0.085, 0.31, -0.135, -0.085, 0.31, 0.135, -0.05, 0.36, 0.1, -0.05, 0.36, -0.1);
  m.box(-0.05, 0.355, -0.1, 0.05, 0.36, 0.1, 4);
  m.rod(0, 0.35, -0.07, 0, 0.405, -0.05, 0.011, 4);
  m.rod(0, 0.405, -0.05, 0, 0.4, 0.05, 0.013, 4);
  m.mat(L.PLAIN, [44, 42, 40]).rod(0, 0.355, 0.075, 0, 0.395, 0.09, 0.024, 6, 0.024, true);
  m.pop();
};
const CANS: RGB[] = [
  [206, 168, 56],
  [206, 168, 56],
  [196, 158, 62],
  [58, 92, 142],
  [200, 196, 182],
];
const bucket = (m: MB, x: number, y: number, z: number, c: RGB, water = false) => {
  m.mat(L.METAL, c).lathe(x, y, z, [0.1, 0, 0.14, 0.27, 0.148, 0.275, 0.132, 0.268, 0.095, 0.02], 10);
  m.mat(L.WINALU, water ? [90, 104, 108] : [40, 38, 36]).lathe(x, y + (water ? 0.2 : 0.02), z, [water ? 0.125 : 0.095, 0, 0, 0.001], 10);
  m.mat(L.METAL, [120, 120, 118]).rod(x - 0.14, y + 0.27, z, x, y + 0.31, z + 0.13, 0.004, 3);
  m.rod(x, y + 0.31, z + 0.13, x + 0.14, y + 0.27, z, 0.004, 3);
};
/** Grass broom, leaning along x or lying. */
const broom = (m: MB, x: number, y: number, z: number, dx: number, dz: number) => {
  m.mat(L.STRAW, [222, 196, 142]);
  const tx = x + dx,
    tz = z + dz;
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7,
      q = 0.015 + (i % 3) * 0.028;
    m.rod(x + Math.cos(a) * q * 1.9, y, z + Math.sin(a) * q, x + dx * 0.55, y + 0.52, z + dz * 0.55, 0.016, 3, 0.012);
  }
  m.mat(L.CLOTH, [150, 60, 50]).rod(x + dx * 0.5, y + 0.47, z + dz * 0.5, x + dx * 0.6, y + 0.56, z + dz * 0.6, 0.034, 6);
  m.mat(L.WOOD, [220, 200, 165]).rod(x + dx * 0.55, y + 0.52, z + dz * 0.55, tx, y + 0.95, tz, 0.014, 5);
};
const stool = (m: MB, x: number, y: number, z: number, r: Rnd) => {
  m.push()
    .move(x, y, z)
    .ry(r() * 6);
  if (r() < 0.55) {
    m.mat(L.PLANKS, [205, 180, 148]).box(-0.17, 0.27, -0.15, 0.17, 0.3, 0.15);
    for (const a of [-0.13, 0.13]) for (const b of [-0.11, 0.11]) m.mat(L.WOOD).rod(a * 1.15, 0, b * 1.15, a, 0.27, b, 0.018, 4);
    m.mat(L.WOOD).rod(-0.14, 0.11, -0.12, 0.14, 0.11, -0.12, 0.011, 4);
  } else {
    m.mat(
      L.PLAIN,
      pick(r, [
        [44, 88, 150],
        [162, 50, 44],
        [70, 128, 96],
        [214, 208, 196],
      ] as RGB[]),
    ).lathe(0, 0, 0, [0.17, 0, 0.175, 0.02, 0.135, 0.36, 0.145, 0.375, 0.14, 0.39, 0, 0.392], 10);
  }
  m.pop();
};
const shovel = (m: MB, x: number, y: number, z: number, lx: number, lz: number) => {
  m.mat(L.WOOD, [218, 198, 165]).rod(x, y + 0.2, z, x + lx, y + 1.25, z + lz, 0.016, 5);
  m.mat(L.METAL, [120, 112, 104])
    .push()
    .move(x, y + 0.22, z)
    .rx(0.2);
  m.box(-0.11, -0.28, -0.006, 0.11, 0.02, 0.006);
  m.pop();
};
/** Low wooden box with a slatted side. */
const box = (m: MB, x: number, y: number, z: number, w: number, h: number, d: number, c: RGB = [205, 178, 142]) => {
  m.mat(L.PLANKS, c);
  m.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 59);
};
/** Handcart: a flat bed on four bicycle wheels. y 0.76 is the top of the bed. */
export function bed(m: MB, r: Rnd, c: RGB, lod: number, w = 0.95, d = 0.55) {
  m.mat(L.PLANKS, c).box(-w, 0.7, -d, w, 0.76, d);
  for (const z of [-d, d]) m.box(-w, 0.76, z - 0.018, w, 0.87, z + 0.018);
  for (const x of [-w, w]) m.box(x - 0.018, 0.76, -d, x + 0.018, 0.87, d);
  if (lod) {
    m.mat(L.PLAIN, [44, 42, 40]);
    for (const x of [-0.6, 0.6]) m.box(x - 0.3, 0, -0.56, x + 0.3, 0.6, 0.56, 48);
    return;
  }
  m.mat(L.WOOD, [210, 192, 162]);
  for (const z of [-0.4, 0.4]) m.box(-w * 0.95, 0.6, z - 0.035, w * 0.95, 0.7, z + 0.035);
  for (const z of [-0.42, 0.42]) m.rod(w, 0.73, z, w + 0.42, 0.86, z * 0.9, 0.02, 5, 0.018, true);
  m.rod(w + 0.4, 0.855, -0.42, w + 0.4, 0.855, 0.42, 0.018, 5, 0.018, true);
  for (const x of [-0.6, 0.6])
    for (const z of [-d - 0.04, d + 0.04]) {
      m.push().move(x, 0.31, z).rx(1.5708);
      m.mat(L.PLAIN, [36, 34, 33]).lathe(0, -0.02, 0, [0.285, 0, 0.31, 0.005, 0.31, 0.035, 0.285, 0.04, 0.28, 0.02, 0.285, 0], 16);
      m.mat(L.METAL, RUST).lathe(0, -0.04, 0, [0.028, 0, 0.028, 0.08], 6);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698 + x;
        m.rod(0, 0, 0, Math.cos(a) * 0.285, 0, Math.sin(a) * 0.285, 0.0045, 3);
      }
      m.pop();
      m.mat(L.METAL, IRON).rod(x, 0.31, z * 0.96, x, 0.62, z * 0.72, 0.017, 4);
    }
  for (const x of [-0.6, 0.6]) m.rod(x, 0.31, -d, x, 0.31, d, 0.014, 5);
  void r;
}
const BEDS: RGB[] = [
  [120, 156, 186],
  [208, 188, 158],
  [140, 172, 142],
  [196, 122, 94],
  [176, 160, 136],
];
/** Round fruit in a loose pyramid. */
const balls = (m: MB, x: number, y: number, z: number, R: number, nx: number, nz: number, c: RGB[], r: Rnd) => {
  const W = (nx - 1) * R * 0.9,
    D = (nz - 1) * R * 0.9;
  m.mat(L.PLAIN, c[0], 0.45).box(x - W, y, z - D, x + W, y + R * 1.6, z + D, 55);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < nx - k; i++)
      for (let j = 0; j < nz - k; j++) {
        if (k < 2 && i && j && i < nx - k - 1 && j < nz - k - 1) continue;
        /* covered by the next layer */ m.mat(L.PLAIN, pick(r, c), 0.86 + r() * 0.16);
        m.lathe(
          x + (i - (nx - k - 1) / 2) * R * 1.95,
          y + k * R * 1.5,
          z + (j - (nz - k - 1) / 2) * R * 1.95,
          [R * 0.45, R * 0.12, R, R * 0.95, R * 0.66, R * 1.72, 0, R * 1.94],
          7,
        );
      }
};
const scales = (m: MB, x: number, y: number, z: number) => {
  m.mat(L.METAL, [108, 124, 118]).box(x - 0.12, y, z - 0.1, x + 0.12, y + 0.1, z + 0.1);
  m.mat(L.METAL, TIN).lathe(x, y + 0.13, z, [0.02, -0.03, 0.02, 0, 0.13, 0.015, 0.165, 0.05, 0.16, 0.05, 0.12, 0.02, 0, 0.012], 12);
  m.mat(L.PLAIN, WHITE).face(x - 0.07, y + 0.02, x + 0.07, y + 0.08, z + 0.102);
};
const bags = (m: MB, x: number, y: number, z: number, r: Rnd) => {
  for (let i = 0; i < 4; i++)
    m.mat(
      L.PLAIN,
      pick(r, [
        [206, 214, 216],
        [150, 190, 200],
        [214, 204, 190],
      ] as RGB[]),
      0.95,
    ).lathe(x + i * 0.02, y - 0.24 + i * 0.01, z + i * 0.02, [0.02, 0, 0.055, 0.03, 0.05, 0.12, 0.02, 0.2, 0.012, 0.24], 5, 1, 0.5);
};

/** Damp or dirty ground: lies on the terrain, dark in the middle, fading into the dust at a ragged edge. */
const stain = (m: MB, low: (x: number, z: number) => number, cx: number, cz: number, rx: number, rz: number, seed: number, c: RGB, up = 0.016) => {
  const n = 30,
    R = [0, 0.45, 0.78, 1],
    K = [1, 1.05, 1.3, 1.75],
    k = 0.27;
  m.cast = 0;
  m.mat(L.ROOF, c);
  const b = m.vn;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i <= n; i++) {
      const a = ((i % n) / n) * 6.2832,
        f =
          R[j] * (0.8 + 0.12 * Math.sin(a + seed * 5) + 0.09 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 3 + seed * 3) + 0.02 * Math.sin(a * 7 + seed * 7)),
        x = cx + Math.cos(a) * rx * f,
        z = cz + Math.sin(a) * rz * f;
      m.mat(L.ROOF, c, K[j]);
      m.v(x, low(x, z) + up - (j === 3 ? 0.012 : 0), z, 0, 1, 0, x * k, z * k);
    }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < n; i++) {
      const a = b + j * (n + 1) + i,
        d = a + n + 1;
      m.t(a, a + 1, d);
      m.t(a + 1, d + 1, d);
    }
};

/** Is this place in the world on a road? Set by street() for the town it draws. */
let onRoad: (x: number, z: number) => boolean = () => false;

export const STREET: Record<string, Draw> = {
  /** Drain between the raised walk and the street: low outer kerb, wet bottom, a slab at the door. */
  s_drain(m, o, r, lod, low) {
    const w = o.a!,
      z0 = 2.05,
      z1 = 2.4,
      z2 = 2.72,
      d0 = w * 0.27,
      d1 = w * 0.78,
      k = r(),
      kerb: [number, RGB] = k < 0.45 ? [L.CONCRETE, [228, 220, 206]] : k < 0.85 ? [L.STONE, [240, 226, 204]] : [L.BRICKMUD, [240, 228, 208]];
    m.cast = 0;
    const seg = lod ? 1 : k < 0.45 ? 3 : 7;
    const top = (x: number) => low(Math.max(0, Math.min(w, x)), 2.56) + 0.13;
    m.weather();
    for (let i = 0; i < seg; i++) {
      const a = (w * i) / seg,
        b = (w * (i + 1)) / seg - (lod ? 0 : 0.012 + (k < 0.45 ? 0 : r() * 0.05)),
        h = lod ? 0 : (r() - 0.6) * (k < 0.45 ? 0.035 : 0.07),
        q = lod ? 0 : (r() - 0.5) * 0.07;
      if (!lod && k > 0.45 && r() < 0.05) continue;
      m.mat(kerb[0], kerb[1], lod ? 1 : 0.86 + r() * 0.18);
      const ya = top(a) + h,
        yb = top(b) + h,
        B = Math.min(ya, yb) - 0.3;
      m.tq(a, ya, z2 + q, b, yb, z2 + q, b, yb, z1, a, ya, z1);
      m.tq(a, B, z2 + q, b, B, z2 + q, b, yb, z2 + q, a, ya, z2 + q);
      if (lod) continue;
      m.tq(b, B, z1, a, B, z1, a, ya, z1, b, yb, z1);
      m.tq(b, B, z2 + q, b, B, z1, b, yb, z1, b, yb, z2 + q);
      m.tq(a, B, z1, a, B, z2 + q, a, ya, z2 + q, a, ya, z1);
    }
    // bottom: dark silt, here and there standing water
    const n = lod ? 1 : 4;
    for (let i = 0; i < n; i++) {
      const a = (w * i) / n,
        b = (w * (i + 1)) / n,
        y0 = low(a, 2.23) + 0.022,
        y1 = low(b, 2.23) + 0.022;
      m.mat(L.ROOF, [96, 84, 70]).tq(a, y0, z1, b, y1, z1, b, y1, z0, a, y0, z0);
      /* silt and shade against both sides */ if (!lod) {
        m.mat(L.ROOF, [58, 50, 42]).tq(a, y0 + 0.012, z1, b, y1 + 0.012, z1, b, y1 + 0.004, z1 - 0.07, a, y0 + 0.004, z1 - 0.07);
        m.tq(a, y0 + 0.004, z0 + 0.1, b, y1 + 0.004, z0 + 0.1, b, y1 + 0.02, z0, a, y0 + 0.02, z0);
      }
    }
    if (!lod) {
      if (r() < 0.5) {
        const x = r() * w * 0.6,
          l = 0.8 + r() * 1.2;
        m.mat(L.WINALU, [84, 88, 82]);
        mound(m, x + l / 2, (low(x, 2.23) + low(x + l, 2.23)) / 2 + 0.03, 2.225, l / 2, 0.13, 0.004, 8, 0.6, r() * 50, 12, 1);
      }
      for (let i = 0; i < 9; i++) {
        const x = r() * w,
          y = low(x, 2.23) + 0.035,
          s = 0.03 + r() * 0.06;
        m.push()
          .move(x, y, 2.23 + (r() - 0.5) * 0.18)
          .ry(r() * 6);
        const q = r();
        if (q < 0.4) m.mat(L.STONE).box(-s, -0.02, -s * 0.7, s, s * 0.8, s * 0.7, 55);
        else
          m.mat(
            L.PLAIN,
            pick(r, [
              [186, 182, 170],
              [128, 72, 60],
              [92, 112, 130],
              [112, 114, 96],
              [54, 52, 50],
            ] as RGB[]),
            0.8,
          ).quad(-s, 0.01, s, s, 0.02, s * 0.7, s * 0.9, 0.012, -s, -s * 0.8, 0.03, -s * 0.8);
        m.pop();
      }
    }
    // slab at the door
    const kind = r(),
      y = (low(d0, 2.6) + low(d1, 2.6)) / 2;
    if (lod) {
      m.mat(L.CONCRETE, [238, 230, 216]).box(d0, y - 0.1, z0, d1, y + 0.135, 2.84, 4 | 16);
      return;
    }
    m.cast = 1;
    if (kind < 0.5) {
      const c = (d0 + d1) / 2,
        n = r() < 0.4 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? d0 : i ? c + 0.015 : d0,
          b = n === 1 ? d1 : i ? d1 : c - 0.015,
          h = 0.13 + r() * 0.03;
        m.push()
          .move((a + b) / 2, y + h, 2.44)
          .ry((r() - 0.5) * 0.06)
          .rx((r() - 0.5) * 0.05)
          .rz((r() - 0.5) * 0.035);
        m.mat(L.CONCRETE, [240, 232, 218], 0.88 + r() * 0.16).box((a - b) / 2, -0.07, -0.385, (b - a) / 2, 0, 0.42 + r() * 0.1);
        m.pop();
      }
    } else if (kind < 0.76) {
      let x = d0;
      while (x < d1 - 0.2) {
        const l = 0.34 + r() * 0.3,
          b = Math.min(d1, x + l);
        m.push()
          .move((x + b) / 2, y + 0.125 + r() * 0.035, 2.45)
          .ry((r() - 0.5) * 0.16)
          .rx((r() - 0.5) * 0.06);
        m.mat(L.STONE, [246, 236, 220], 0.85 + r() * 0.22).box((x - b) / 2 + 0.012, -0.08, -0.38, (b - x) / 2 - 0.012, 0, 0.38 + r() * 0.12);
        m.pop();
        x = b;
      }
    } else if (kind < 0.93) {
      for (let i = 0; i < 5; i++) {
        m.push()
          .move((d0 + d1) / 2 + (r() - 0.5) * 0.12, y + 0.135 + r() * 0.012, 2.12 + i * 0.165)
          .ry((r() - 0.5) * 0.05);
        m.mat(L.PLANKS, [186, 164, 136], 0.8 + r() * 0.3).box((d0 - d1) / 2, -0.035, -0.074, (d1 - d0) / 2, 0, 0.074);
        m.pop();
      }
    } else {
      m.mat(L.METAL, [104, 92, 82]).box(d0, y + 0.125, z0, d1, y + 0.14, 2.86);
      for (let x = d0 + 0.15; x < d1; x += 0.3) m.box(x, y + 0.14, z0, x + 0.014, y + 0.146, 2.86, 55);
    }
    // swept and wetted ground before the door
    m.cast = 0;
    if (o.b && r() < 0.42) {
      const x = (d0 + d1) / 2 + (r() - 0.5) * 0.6,
        z = 3.32;
      stain(m, low, x, z, 1 + r() * 0.6, 0.5 + r() * 0.2, r() * 60, [150, 128, 104]);
    }
  },
  /** One small group by a shop post. b: standing on the open ground instead of the raised walk. */
  s_door(m, o, r, lod, low) {
    if (lod) return;
    m.cast = 1;
    const k = r(),
      q = o.a ? 1 : 0;
    if (q) {
      const y = low(0, 0);
      m.move(0, y, 0);
    }
    if (k < 0.13) {
      broom(m, 0.12, 0, 0.02, -0.12, 0.1);
      bucket(m, 0.42, 0, 0.02, TIN, r() < 0.5);
    } else if (k < 0.27) {
      barrel(m, 0, 0, 0, r);
      m.mat(L.PLAIN, [180, 60, 48]).lathe(0.12, 0.88, 0.02, [0.03, 0, 0.055, 0.1, 0.06, 0.105, 0.045, 0.02], 7);
    } else if (k < 0.4) {
      stool(m, 0, 0, 0, r);
      if (r() < 0.6) stool(m, 0.5, 0, -0.06, r);
      if (r() < 0.6) {
        teapot(
          m,
          0.25,
          0,
          0.14,
          pick(r, [
            [80, 150, 160],
            [196, 150, 70],
            [150, 60, 55],
          ] as RGB[]),
        );
        cup(m, 0.1, 0, 0.2);
        cup(m, 0.36, 0, 0.2);
      }
    } else if (k < 0.52) {
      const c = pick(r, [
        [190, 60, 45],
        [60, 110, 160],
        [200, 200, 195],
        [70, 130, 90],
      ] as RGB[]);
      cylinder(m, 0, 0, 0, c);
      cylinder(m, 0.36, 0, 0.03, c);
      if (r() < 0.5) cylinder(m, -0.35, 0, -0.03, c);
    } else if (k < 0.62) {
      for (let i = 0; i < 9; i++) {
        const y = i < 4 ? 0.06 : i < 7 ? 0.16 : 0.26,
          x = i < 4 ? i * 0.11 : i < 7 ? 0.055 + (i - 4) * 0.11 : 0.11 + (i - 7) * 0.11;
        m.mat(L.WOOD, [212, 190, 160], 0.75 + r() * 0.3).rod(
          x - 0.16,
          y,
          -0.24 - r() * 0.06,
          x - 0.16,
          y,
          0.18 + r() * 0.08,
          0.048 + r() * 0.012,
          6,
          0.045,
          true,
        );
      }
    } else if (k < 0.72) {
      const n = 2 + ((r() * 3) | 0);
      for (let i = 0; i < n; i++) tyre(m, (r() - 0.5) * 0.06, i * 0.19, 0, 0.32, true);
    } else if (k < 0.8) {
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.13;
        m.mat(L.METAL, i & 1 ? [66, 64, 62] : [132, 134, 134]).rod(a, 0, 0.1, a * 0.7, 1.1 + r() * 0.35, -0.12, 0.062, 8, 0.062);
      }
    } else if (k < 0.9) {
      crate(m, 0, 0, 0, 0.5, 0.36, 0.26, pick(r, [L.POTATO, L.REDFRUIT, L.GREENS, L.APRICOT]));
      if (r() < 0.6) crate(m, 0.02, 0.27, 0.01, 0.5, 0.36, 0.26, pick(r, [L.POTATO, L.REDFRUIT, L.GREENS]));
    } else {
      sack(m, 0, 0, 0, r);
      openSack(m, 0.5, 0, 0.02, r, pick(r, [L.NUTS, L.POTATO]), undefined, 0.3);
    }
  },
  s_fruit(m, o, r, lod) {
    const c = pick(r, BEDS);
    bed(m, r, c, lod);
    const a = pick(r, CLOTHS),
      b = r() < 0.5 ? WHITE : pick(r, CLOTHS),
      sun = r() < 0.8;
    if (sun) parasol(m, -0.15, 0.74, -0.1, 1.2 + r() * 0.2, a, b, (r() - 0.5) * 0.16, lod);
    if (lod) {
      m.mat(L.REDFRUIT).box(-0.85, 0.78, -0.48, 0.85, 0.95, 0.48, 53);
      return;
    }
    m.cast = 1;
    m.mat(L.CLOTH, [70, 116, 84]).box(-0.9, 0.762, -0.5, 0.9, 0.775, 0.5, 4);
    const k = r();
    if (k < 0.3) {
      for (let i = 0; i < 9; i++) {
        const x = -0.7 + (i % 5) * 0.33 + (i > 4 ? 0.16 : 0),
          z = i > 4 ? 0.2 : -0.2,
          R = 0.115 + r() * 0.025;
        m.mat(
          L.PLAIN,
          pick(r, [
            [196, 160, 78],
            [186, 150, 84],
            [172, 158, 92],
          ] as RGB[]),
          0.9 + r() * 0.1,
        ).lathe(x, 0.775, z, [0, 0, R * 0.7, R * 0.25, R, R * 0.95, R * 0.75, R * 1.6, 0, R * 1.9], 10, 1.25, 1);
      }
    } // melons
    else if (k < 0.6) {
      const F: [number, RGB?][] = [
        [L.REDFRUIT],
        [L.APRICOT],
        [L.REDFRUIT, [255, 225, 120]],
        [L.GREENS],
        [L.REDFRUIT, [200, 235, 110]],
        [L.POTATO, [205, 120, 92]],
      ];
      for (let i = 0; i < 6; i++) {
        const f = pick(r, F);
        m.mat(L.STRAW, [190, 160, 120]).lathe(-0.6 + (i % 3) * 0.57, 0.775, i > 2 ? 0.25 : -0.25, [0.2, 0, 0.25, 0.1, 0.26, 0.11], 10);
        m.mat(f[0], f[1]).heap(-0.6 + (i % 3) * 0.57, 0.86, i > 2 ? 0.25 : -0.25, 0.24, 0.22, 0.13 + r() * 0.08, 10);
      }
    } else {
      const S: RGB[][] = [
        [
          [172, 44, 34],
          [186, 74, 44],
        ],
        [[218, 128, 44]],
        [
          [196, 176, 66],
          [168, 170, 70],
        ],
        [[150, 34, 40]],
      ];
      for (let i = 0; i < 3; i++) balls(m, -0.56 + i * 0.52, 0.775, 0.02, 0.05, 4, 7, pick(r, S), r);
    }
    scales(m, 0.78, 0.775, 0.3);
    if (sun) bags(m, -0.15, 1.7, 0.02, r);
    if (r() < 0.5) crate(m, -0.3, 0, 0.1, 0.55, 0.4, 0.28, L.REDFRUIT);
    if (r() < 0.5) box(m, 1.0, 0, -0.75, 0.4, 0.34, 0.32);
  },
  /** Bolani cart: a wide griddle over a gas ring, dough under a cloth, a stack of finished flat breads. */
  s_bolani(m, o, r, lod) {
    const c = pick(r, BEDS),
      A = pick(r, CLOTHS);
    bed(m, r, c, lod);
    for (const x of [-0.92, 0.92]) for (const z of [-0.52, 0.52]) m.mat(L.WOOD, [220, 208, 188]).rod(x, 0.76, z, x, z > 0 ? 2.02 : 2.18, z, 0.02, lod ? 3 : 5);
    sheet(
      m,
      [
        [-1.1, 2, 0.8],
        [1.1, 2, 0.8],
        [1.1, 2.2, -0.66],
        [-1.1, 2.2, -0.66],
      ],
      0.12,
      A,
      lod ? 2 : 6,
      lod ? 1 : 4,
    );
    if (lod) return;
    for (let i = 0; i < 9; i++) {
      m.mat(L.CLOTH, i & 1 ? WHITE : A);
      const x0 = -1.1 + i * 0.2444,
        x1 = x0 + 0.2444;
      two(m, [x0, 1.86, 0.815], [x1, 1.86, 0.815], [x1, 2, 0.8], [x0, 2, 0.8]);
    }
    m.cast = 1;
    m.mat(L.METAL, IRON).box(-0.8, 0.76, -0.34, -0.02, 0.86, 0.4);
    m.mat(L.METAL, [48, 44, 42]).lathe(-0.41, 0.86, 0.03, [0.3, 0, 0.36, 0.035, 0.365, 0.05, 0.34, 0.045, 0, 0.02], 18);
    for (const [x, z, R] of [
      [-0.52, -0.05, 0.13],
      [-0.28, 0.13, 0.12],
    ])
      m.mat(L.BREAD, [232, 196, 130]).lathe(x, 0.888, z, [R, 0, R, 0.012, 0, 0.018], 12, 1, 0.62);
    m.mat(L.PLANKS, [226, 206, 172]).box(0.1, 0.77, -0.42, 0.62, 0.8, 0.12);
    for (let i = 0; i < 6; i++) m.mat(L.PLAIN, [226, 214, 186]).lathe(0.2 + (i % 3) * 0.16, 0.8, i > 2 ? -0.05 : -0.27, [0.055, 0, 0.06, 0.03, 0, 0.055], 8);
    for (let i = 0; i < 6; i++)
      m.mat(L.BREAD, [226, 190, 128], 0.85 + r() * 0.15).lathe(0.34 + r() * 0.03, 0.775 + i * 0.014, 0.33, [0.16, 0, 0.16, 0.012, 0, 0.015], 12, 1, 0.75);
    m.mat(L.PLAIN, [206, 170, 60]).lathe(0.78, 0.775, 0.1, [0.045, 0, 0.05, 0.02, 0.05, 0.19, 0.018, 0.25, 0.018, 0.28], 8);
    m.mat(L.METAL, TIN).lathe(0.76, 0.775, -0.2, [0.1, 0, 0.13, 0.12, 0.125, 0.12, 0.09, 0.01], 10);
    m.mat(L.GREENS).heap(0.76, 0.85, -0.2, 0.11, 0.11, 0.06, 8);
    cylinder(m, -0.35, 0.02, -0.05, [60, 110, 160]);
    m.mat(L.PLAIN, [40, 38, 36]).rod(-0.35, 0.6, -0.05, -0.42, 0.8, 0.02, 0.012, 4);
    two(m, [0.1, 0.35, 0.575], [0.9, 0.35, 0.575], [0.9, 0.72, 0.575], [0.1, 0.72, 0.575]);
  },
  /** Juice cart: hand press, stacked fruit, glasses, a bucket for washing up. */
  s_juice(m, o, r, lod) {
    const A = pick(r, [
      [178, 66, 50],
      [44, 104, 142],
      [70, 126, 84],
      [198, 150, 60],
    ] as RGB[]);
    bed(m, r, [214, 206, 190], lod);
    for (const x of [-0.92, 0.92]) for (const z of [-0.52, 0.52]) m.mat(L.METAL, [150, 152, 150]).rod(x, 0.76, z, x, 2.1, z, 0.014, lod ? 3 : 5);
    const n = lod ? 2 : 10;
    for (let i = 0; i < n; i++) {
      m.mat(L.CLOTH, i & 1 ? WHITE : A);
      const x0 = -1.12 + (2.24 * i) / n,
        x1 = x0 + 2.24 / n,
        f = (x: number) => 2.12 + 0.02 * Math.sin(x * 9);
      two(m, [x0, f(x0) - 0.1, 0.78], [x1, f(x1) - 0.1, 0.78], [x1, f(x1) + 0.16, 0], [x0, f(x0) + 0.16, 0]);
      two(m, [x0, f(x0) + 0.16, 0], [x1, f(x1) + 0.16, 0], [x1, f(x1) - 0.1, -0.7], [x0, f(x0) - 0.1, -0.7]);
      if (!lod) two(m, [x0, f(x0) - 0.24, 0.8], [x1, f(x1) - 0.24, 0.8], [x1, f(x1) - 0.1, 0.78], [x0, f(x0) - 0.1, 0.78]);
    }
    if (lod) return;
    m.cast = 1;
    m.mat(L.PLAIN, A).box(-0.95, 0.3, 0.57, 0.95, 0.74, 0.58, 16);
    balls(
      m,
      -0.5,
      0.765,
      -0.1,
      0.048,
      7,
      6,
      [
        [218, 128, 44],
        [206, 116, 40],
      ],
      r,
    );
    balls(
      m,
      0.12,
      0.765,
      -0.18,
      0.05,
      4,
      5,
      [
        [150, 36, 40],
        [166, 60, 44],
      ],
      r,
    );
    m.mat(L.METAL, [136, 138, 138]).box(0.4, 0.76, -0.2, 0.68, 0.8, 0.12);
    m.rod(0.54, 0.8, -0.14, 0.54, 1.32, -0.14, 0.022, 6);
    m.lathe(0.54, 0.95, 0.0, [0.03, 0, 0.075, 0.06, 0.08, 0.07, 0.02, 0.04], 10);
    m.lathe(0.54, 1.1, 0.0, [0.02, 0, 0.055, 0.02, 0.06, 0.07, 0, 0.08], 10);
    m.rod(0.54, 1.2, 0, 0.54, 1.28, -0.12, 0.012, 5);
    m.rod(0.54, 1.28, -0.1, 0.72, 1.22, 0.34, 0.012, 5);
    for (let i = 0; i < 8; i++)
      m.mat(L.PLAIN, i % 3 ? [196, 208, 206] : [222, 140, 54]).lathe(
        -0.72 + (i % 4) * 0.095,
        0.765,
        0.3 + (i > 3 ? 0.11 : 0),
        [0.027, 0, 0.034, 0.12, 0.031, 0.12, 0.025, 0.02],
        7,
      );
    bucket(m, 1.02, 0, 0.6, [58, 104, 160], true);
    bucket(m, -0.2, 0, 0.0, TIN);
    m.mat(L.APRICOT, [236, 190, 120]).heap(-0.2, 0.2, 0, 0.11, 0.11, 0.09, 7);
  },
  /** Shoe repairer's corner: patched shade, box of tools, an iron foot, shoes waiting. */
  s_cobbler(m, o, r, lod, low) {
    const c = pick(r, [
        [150, 138, 112],
        [104, 118, 124],
        [140, 96, 74],
      ] as RGB[]),
      P = [
        [-1, 0.85],
        [1, 0.85],
        [1, -0.8],
        [-1, -0.8],
      ].map(([x, z], i) => {
        const h = (i > 1 ? 2.1 : 1.8) + r() * 0.1;
        m.mat(L.WOOD, [214, 198, 172]).rod(x, low(x, z) - 0.15, z, x * 0.97, h + 0.05, z * 0.97, 0.028, lod ? 3 : 6, 0.022);
        return [x * 1.03, h, z * 1.03];
      });
    sheet(m, P, 0.2, c, lod ? 2 : 6, lod ? 1 : 4, r() * 6);
    if (lod) return;
    m.mat(L.CLOTH, [70, 96, 120]).tq(-0.5, 1.79, 0.3, 0.1, 1.76, 0.3, 0.1, 1.83, -0.2, -0.5, 1.86, -0.2);
    m.cast = 1;
    const y = low(0, 0) + 0.02;
    m.mat(L.CLOTH, [112, 98, 82]).tq(
      -0.85,
      low(-0.85, 0.6) + 0.02,
      0.6,
      0.85,
      low(0.85, 0.6) + 0.02,
      0.6,
      0.85,
      low(0.85, -0.6) + 0.02,
      -0.6,
      -0.85,
      low(-0.85, -0.6) + 0.02,
      -0.6,
    );
    box(m, -0.5, y, -0.25, 0.5, 0.26, 0.34, [176, 150, 120]);
    m.mat(L.METAL, [128, 124, 118]).rod(-0.55, y + 0.27, -0.3, -0.32, y + 0.28, -0.2, 0.012, 4);
    m.rod(-0.6, y + 0.27, -0.18, -0.42, y + 0.27, -0.26, 0.009, 4);
    m.mat(L.METAL, IRON).rod(0.02, y, 0.05, 0.02, y + 0.3, 0.05, 0.022, 6);
    m.box(-0.03, y + 0.3, -0.05, 0.07, y + 0.325, 0.19);
    m.lathe(0.02, y, 0.05, [0.13, 0, 0.1, 0.025, 0.02, 0.04], 9);
    for (let i = 0; i < 8; i++) shoe(m, 0.32 + (i % 4) * 0.13, y, i > 3 ? 0.35 : -0.1, (r() - 0.5) * 0.3, pick(r, SHOES));
    m.push()
      .move(-0.72, y + 0.16, 0.42)
      .rx(0.3);
    tyre(m, 0, 0, 0, 0.26, false);
    m.pop();
    for (let i = 0; i < 5; i++)
      (m
        .mat(L.PLAIN, [44, 40, 38])
        .push()
        .move(-0.2 + r() * 0.3, y + 0.01, 0.35 + r() * 0.2)
        .ry(r() * 6)
        .box(-0.06, 0, -0.04, 0.06, 0.012, 0.04, 55),
        m.pop());
    stool(m, -0.1, y, -0.5, r);
    stool(m, 0.75, y, -0.5, r);
  },
  /** Small table with phone cards behind glass, a parasol over it. */
  s_phone(m, o, r, lod) {
    const a = pick(r, CLOTHS);
    parasol(m, -0.5, 0, -0.3, 1.15, a, r() < 0.5 ? a : WHITE, 0.06, lod);
    if (!lod) m.mat(L.CONCRETE).lathe(-0.5, 0, -0.3, [0.17, 0, 0.17, 0.12, 0.03, 0.14], 9);
    m.mat(L.PLANKS, [190, 164, 132]).box(-0.45, 0.68, -0.25, 0.45, 0.72, 0.28);
    for (const x of [-0.4, 0.4]) for (const z of [-0.2, 0.23]) m.mat(L.WOOD).rod(x, 0, z, x, 0.68, z, 0.02, lod ? 3 : 5);
    m.mat(L.PHONES).ubox(-0.4, 0.72, -0.18, 0.4, 0.98, 0.22, 63);
    if (lod) return;
    m.cast = 1;
    m.mat(L.METAL, TIN);
    for (const y of [0.72, 0.98]) {
      m.box(-0.415, y - 0.008, 0.215, 0.415, y + 0.008, 0.235);
      m.box(-0.415, y - 0.008, -0.195, 0.415, y + 0.008, -0.175);
    }
    for (const x of [-0.41, 0.41]) for (const z of [-0.185, 0.225]) m.box(x - 0.008, 0.72, z - 0.008, x + 0.008, 0.98, z + 0.008);
    m.mat(L.CLOTH, a).tq(-0.46, 0.3, 0.285, 0.46, 0.3, 0.285, 0.46, 0.72, 0.285, -0.46, 0.72, 0.285);
    m.mat(L.PLAIN, [24, 24, 26]).box(0.1, 0.985, 0, 0.17, 0.997, 0.14);
    stool(m, 0.05, 0, -0.62, r);
  },
  /** A bathroom scale on a cloth: weigh yourself for a coin. */
  s_scale(m, o, r, lod, low) {
    if (lod) return;
    m.cast = 1;
    const y = low(0, 0);
    m.mat(L.CLOTH, pick(r, CLOTHS)).tq(
      -0.4,
      low(-0.4, 0.35) + 0.018,
      0.35,
      0.4,
      low(0.4, 0.35) + 0.018,
      0.35,
      0.4,
      low(0.4, -0.35) + 0.018,
      -0.35,
      -0.4,
      low(-0.4, -0.35) + 0.018,
      -0.35,
    );
    m.mat(L.PLAIN, [206, 204, 196]).box(-0.15, y + 0.02, -0.12, 0.15, y + 0.075, 0.16, 55);
    m.mat(L.PLAIN, [44, 46, 50]).box(-0.13, y + 0.075, -0.1, 0.13, y + 0.079, 0.06, 4);
    m.mat(L.PLAIN, WHITE).lathe(0, y + 0.077, 0.11, [0.04, 0, 0, 0.004], 10);
    stool(m, 0, y, -0.55, r);
    m.mat(L.METAL, TIN).lathe(0.27, y + 0.02, 0.1, [0.04, 0, 0.07, 0.03, 0.065, 0.03, 0.035, 0.01, 0, 0.008], 9);
  },
  /** Water seller's cart full of cans. */
  s_cans(m, o, r, lod) {
    bed(m, r, pick(r, BEDS), lod, 0.85, 0.48);
    if (lod) {
      m.mat(L.PLAIN, CANS[0]).box(-0.75, 0.76, -0.4, 0.75, 1.1, 0.4, 53);
      return;
    }
    m.cast = 1;
    for (let i = 0; i < 12; i++) if (r() < 0.92) can(m, -0.66 + (i % 6) * 0.26, 0.76, i > 5 ? 0.24 : -0.22, (r() - 0.5) * 0.3, pick(r, CANS), 0.8 + r() * 0.2);
    can(m, -1.15, 0, 0.3, r() * 3, pick(r, CANS));
    can(m, -1.2, 0, -0.1, r() * 3, pick(r, CANS));
    m.mat(L.PLAIN, [60, 104, 160]).lathe(0.9, 0.76, 0, [0.04, 0, 0.1, 0.13, 0.095, 0.13, 0.035, 0.02], 8);
  },
  s_shoes(m, o, r, lod, low) {
    if (lod) return;
    m.cast = 0;
    /* one blue sheet beside the other, as far as the pavement gives room */ for (const s of [-1, 1]) {
      m.push().move(s * 0.7, 0, 0);
      blanket(m, 0.76, 0.62, s < 0 ? CLOTHS[0] : pick(r, [CLOTHS[0], CLOTHS[5]]), (x, z) => low(x + s * 0.7, z), r);
      m.pop();
    }
    m.cast = 1;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 9; i++) {
        if (r() < 0.12) continue;
        const x = -1.26 + i * 0.31,
          z = -0.42 + j * 0.27,
          t = (r() - 0.5) * 0.35,
          q = pick(r, SHOES),
          y = low(x, z) + 0.028;
        shoe(m, x - 0.05, y, z, t, q);
        shoe(m, x + 0.05, y, z + 0.01, t, q);
      }
    stool(m, -1.15, low(-1.15, -0.95), -0.95, r);
    if (r() < 0.6) {
      const y = low(0.75, -0.95);
      m.mat(L.BOXES).box(0.6, y, -1.1, 0.95, y + 0.24, -0.8);
      m.box(0.63, y + 0.24, -1.08, 0.97, y + 0.44, -0.82);
    }
  },
  /** Blanket with tools, locks, taps and old iron. */
  s_tools(m, o, r, lod, low) {
    if (lod) return;
    m.cast = 0;
    blanket(
      m,
      0.95,
      0.6,
      pick(r, [
        [96, 84, 70],
        [84, 98, 108],
        [128, 112, 88],
      ] as RGB[]),
      low,
      r,
    );
    m.cast = 1;
    for (let i = 0; i < 26; i++) {
      const x = -0.8 + (i % 7) * 0.265 + r() * 0.05,
        z = -0.44 + ((i / 7) | 0) * 0.28 + r() * 0.05,
        k = r();
      m.push()
        .move(x, low(x, z) + 0.032, z)
        .ry((r() - 0.5) * 1.1);
      if (k < 0.28) {
        m.mat(L.WOOD, [214, 176, 126]).rod(0, 0.01, 0.12, 0, 0.01, -0.06, 0.011, 5);
        m.mat(L.METAL, IRON).box(-0.055, -0.01, -0.09, 0.055, 0.025, -0.06);
      } else if (k < 0.5) {
        m.mat(L.METAL, [142, 142, 140]).rod(0, 0.006, 0.12, 0, 0.006, -0.1, 0.007, 4);
        m.lathe(0, 0, -0.11, [0.022, 0, 0.022, 0.014, 0.01, 0.014], 6);
      } else if (k < 0.64) {
        m.mat(L.METAL, [176, 146, 80]).box(-0.03, -0.01, -0.03, 0.03, 0.022, 0.025);
        m.mat(L.METAL, TIN).rod(-0.02, 0.008, -0.03, -0.02, 0.008, -0.07, 0.005, 4);
        m.rod(-0.02, 0.008, -0.07, 0.02, 0.008, -0.07, 0.005, 4);
        m.rod(0.02, 0.008, -0.07, 0.02, 0.008, -0.03, 0.005, 4);
      } else if (k < 0.8) {
        m.mat(L.METAL, RUST).lathe(0, 0, 0, [0.05, 0, 0.06, 0.03, 0.05, 0.03, 0.045, 0.004], 9);
      } else if (k < 0.9) {
        m.mat(L.PLAIN, [170, 52, 44]).rod(-0.014, 0.01, 0.1, -0.004, 0.01, 0, 0.009, 4);
        m.rod(0.014, 0.01, 0.1, 0.004, 0.01, 0, 0.009, 4);
        m.mat(L.METAL, IRON).rod(0, 0.01, 0, 0, 0.01, -0.06, 0.012, 4, 0.004);
      } else m.mat(L.PLANKS, [200, 170, 130]).box(-0.05, 0, -0.1, 0.05, 0.05, 0.1);
      m.pop();
    }
    stool(m, -0.2, low(-0.2, -0.85), -0.85, r);
    if (r() < 0.6) {
      m.mat(L.METAL, [150, 152, 150]);
      for (let i = 0; i < 4; i++) m.rod(1.15 + i * 0.05, low(1.15, 0.4), 0.4, 1.05 + i * 0.05, 0.9 + r() * 0.3, -0.45, 0.012, 5);
    }
  },
  /** Goods waiting: sacks, crates, a water barrel under a corner of tarpaulin. */
  s_pile(m, o, r, lod, low) {
    if (lod) {
      m.mat(L.SACK, [220, 200, 165]).box(-0.6, -0.1, -0.35, 0.6, 0.6, 0.35, 55);
      return;
    }
    const y = Math.min(low(-0.6, 0), low(0.6, 0));
    m.move(0, y, 0);
    const k = r();
    if (k < 0.4) {
      for (let i = 0; i < 5; i++) sack(m, (i % 3) * 0.5 - 0.5 + (i > 2 ? 0.24 : 0), i > 2 ? 0.52 : 0, (r() - 0.5) * 0.16, r);
      sheet(
        m,
        [
          [-0.85, 0.3, 0.42],
          [0.2, 0.86, 0.36],
          [0.24, 0.9, -0.36],
          [-0.85, 0.5, -0.4],
        ],
        -0.1,
        pick(r, CLOTHS),
        5,
        3,
        r() * 5,
      );
    } else if (k < 0.75) {
      for (let i = 0; i < 6; i++)
        crate(m, (i % 2) * 0.58 - 0.3, ((i / 2) | 0) * 0.29, (r() - 0.5) * 0.06, 0.54, 0.4, 0.27, pick(r, [L.POTATO, L.REDFRUIT, L.APRICOT, L.GREENS]));
    } else {
      barrel(m, -0.35, 0, 0, r);
      barrel(m, 0.3, 0, 0.05, r);
      m.mat(L.PLANKS, [190, 170, 140]).box(-0.6, 0.89, -0.2, 0.62, 0.92, 0.2);
      bucket(m, 0.1, 0.92, 0, TIN);
      can(m, 0.78, 0, 0.15, r() * 3, pick(r, CANS));
    }
  },
  /** Empty handcarts left side by side. */
  s_carts(m, o, r, lod, low) {
    for (const [i, x] of [-0.72, 0.72].entries()) {
      m.push()
        .move(x, low(x, 0), 0)
        .ry(1.5708 + (r() - 0.5) * 0.16);
      bed(m, r, BEDS[(i * 2 + ((o.s * 5) | 0)) % 5], lod, 0.85, 0.48);
      if (!lod && r() < 0.5) {
        m.mat(L.CLOTH, pick(r, CLOTHS));
        mound(m, -0.3, 0.76, 0, 0.3, 0.26, 0.16, 2, 0.8, r() * 40, 10, 3);
      }
      m.pop();
    }
  },

  /** Solar street lamp: tapered steel pole, panel tilted south, white LED head over the road (local +z). */
  /** Kerb of cast blocks, painted yellow and black by turns; a: length. */
  s_kerb(m, o, r, lod, low) {
    const l = o.a!,
      n = Math.max(1, Math.round(l / 0.62)),
      w = l / n,
      Y: RGB[] = [
        [206, 160, 44],
        [44, 42, 40],
      ];
    let c1 = low(0, 0);
    for (let i = 0; i < n; i++) {
      const x = i * w,
        c0 = c1,
        k = 0.74 + r() * 0.26,
        h = 0.24 + r() * 0.05,
        z = (r() - 0.5) * 0.05,
        worn = r() < 0.13;
      c1 = low(x + w, 0);
      m.mat(worn ? L.CONCRETE : L.PLASTER, worn ? [214, 200, 178] : Y[(i + (o.b ?? 0)) % 2], k);
      const a = x + 0.012,
        b = x + w - 0.012,
        side = (p: number, q: number, y0: number, z0: number, y1: number, z1: number) => {
          const f = p < q ? c0 : c1,
            g = p < q ? c1 : c0;
          m.tq(p, f + y0, z + z0, q, g + y0, z + z0, q, g + y1, z + z1, p, f + y1, z + z1);
        }; /* each block lies along the slope */
      side(a, b, -0.2, 0.12, h - 0.09, 0.12);
      side(a, b, h - 0.09, 0.12, h, 0.04);
      side(a, b, h, 0.04, h, -0.1);
      if (lod) continue;
      side(b, a, -0.2, -0.1, h, -0.1);
      m.tq(b, c1 - 0.2, z + 0.12, b, c1 - 0.2, z - 0.1, b, c1 + h, z - 0.1, b, c1 + h, z + 0.04);
      m.tq(a, c0 - 0.2, z - 0.1, a, c0 - 0.2, z + 0.12, a, c0 + h, z + 0.04, a, c0 + h, z - 0.1);
    }
  },
  s_solar(m, o, r, lod) {
    const s = lod ? 4 : 8;
    m.cast = 2;
    m.mat(L.CONCRETE).box(-0.17, -0.3, -0.17, 0.17, 0.12, 0.17, 55);
    m.mat(L.METAL, [150, 154, 158]).lathe(0, 0, 0, [0.072, 0, 0.06, 2.4, 0.045, 6.5], s);
    m.rod(0, 6.05, 0, 0, 6.32, 1.25, 0.028, lod ? 3 : 6);
    m.push().move(0, 6.33, 1.42).rx(-0.12);
    m.mat(L.METAL, [120, 124, 130]).box(-0.13, -0.02, -0.3, 0.13, 0.045, 0.3);
    m.mat(L.EMIT, [240, 244, 255]).glow = 205;
    m.box(-0.1, -0.03, -0.24, 0.1, -0.021, 0.24, 8);
    m.glow = 0;
    m.pop();
    m.push().move(0, 6.62, 0).ry(-o.yaw).rx(0.6);
    m.mat(L.METAL, [170, 172, 174]).box(-0.52, -0.03, -0.36, 0.52, 0, 0.36);
    m.mat(L.SOLAR).quad(-0.5, 0.004, 0.34, 0.5, 0.004, 0.34, 0.5, 0.004, -0.34, -0.5, 0.004, -0.34, 0, 0, 1, 0.8);
    m.pop();
    if (lod) return;
    m.cast = 1;
    m.mat(L.METAL, [104, 110, 116]).box(-0.16, 5.1, -0.26, 0.16, 5.45, -0.06);
    m.box(-0.07, 0.5, 0.05, 0.07, 0.85, 0.075);
    m.mat(L.PLAIN, [70, 100, 140]).box(-0.075, 1.5, 0.06, 0.075, 1.72, 0.066, 16);
    void r;
  },
  /** Street cameras on a pole of galvanised steel, z looks at the road: two along it, a dome under the arm, a box at head height. */
  s_cam(m, o, r, lod) {
    const [cx, cy, cz] = HANG,
      old = 0.82 + r() * 0.18,
      white: RGB = r() < 0.6 ? [206, 206, 200] : [186, 184, 174],
      dark: RGB = [15, 16, 19];
    m.cast = 2;
    m.weather(o.y);
    if (lod) {
      m.mat(L.METAL, [158, 162, 166], old).lathe(0, 0, 0, [0.08, 0, 0.052, 6.7], 4);
      m.cast = 1;
      m.rod(0, 6.3, 0, 0, 6.56, cz, 0.03, 3);
      m.mat(L.METAL, white, old).box(-cx - 0.15, cy - 0.06, cz - 0.05, cx + 0.15, cy + 0.05, cz + 0.05, 59);
      m.mat(L.PLAIN, dark).lathe(0, 6.2, 0.36, [0, 0, 0.065, 0.06, 0.07, 0.2], 4);
      m.mat(L.METAL, [132, 138, 142], old).box(-0.15, 1.52, -0.25, 0.15, 1.98, -0.07, 55);
      return;
    }
    m.mat(L.CONCRETE).box(-0.19, -0.3, -0.19, 0.19, 0.06, 0.19, 55);
    m.mat(L.METAL, RUST).box(-0.13, 0.06, -0.13, 0.13, 0.076, 0.13, 55);
    m.mat(L.METAL, [158, 162, 166], old).lathe(0, 0, 0, [0.084, 0.07, 0.07, 3.2, 0.052, 6.68, 0, 6.71], 8);
    m.rod(0, 6.3, 0, 0, 6.56, cz, 0.026, 6);
    m.cast = 1;
    m.rod(0, 5.95, 0, 0, 6.41, 0.32, 0.014, 4);
    m.box(-cx - 0.03, 6.545, cz - 0.02, cx + 0.03, 6.575, cz + 0.02);
    for (const s of [-1, 1]) {
      m.push().move(s * cx, cy, cz).ry((s * Math.PI) / 2).rx(TILT);
      m.mat(L.METAL, [120, 124, 128]).box(-0.012, 0.055, -0.02, 0.012, 0.125, 0.02, 51);
      m.mat(L.METAL, white, old).box(-0.06, 0.044, -0.11, 0.06, 0.06, 0.2);
      m.rx(Math.PI / 2).lathe(0, 0, 0, [0, -0.15, 0.05, -0.15, 0.05, 0.145, 0.041, 0.135], 7);
      m.mat(L.PLAIN, dark).lathe(0, 0, 0, [0.041, 0.135, 0, 0.138], 7);
      m.pop();
    }
    m.mat(L.METAL, white, old).lathe(0, 6.25, 0.36, [0.066, 0.06, 0.078, 0.12, 0.03, 0.17], 7);
    m.mat(L.PLAIN, dark).lathe(0, 6.25, 0.36, [0, 0, 0.048, 0.02, 0.066, 0.066], 7);
    m.mat(L.METAL, [132, 138, 142], old).box(-0.15, 1.52, -0.25, 0.15, 1.98, -0.07);
    m.box(-0.13, 1.545, -0.256, 0.13, 1.955, -0.25, 47);
    m.mat(L.METAL, RUST, 1.2);
    for (const y of [1.6, 1.86]) m.box(-0.088, y, -0.088, 0.088, y + 0.03, 0.088, 51);
    m.mat(L.PLAIN, [26, 25, 24]);
    const C = [[0.05, 1.98, -0.1], [0.045, 2.5, -0.072], [0.03, 6.2, -0.058], [0.06, 6.19, 0.12], [0.05, 6.36, 0.42], [0.03, 6.545, cz]];
    for (let i = 1; i < C.length; i++) m.rod(C[i - 1][0], C[i - 1][1], C[i - 1][2], C[i][0], C[i][1], C[i][2], 0.011, 3);
  },
  /** Transformer on two poles (the first is the line pole itself, the second stands 2.1 m along local z). */
  s_trafo(m, o, r, lod) {
    const h = o.a!,
      d = 2.1;
    m.cast = 2;
    m.mat(L.CONCRETE, [226, 222, 214]).lathe(0, o.b! - 0.5, d, [0.17, 0, 0.1, h - 0.3], lod ? 4 : 8);
    m.mat(L.METAL, [112, 108, 104]);
    for (const x of [-0.3, 0.3]) m.box(x - 0.045, 3.3, -0.25, x + 0.045, 3.42, d + 0.25);
    m.mat(L.METAL, [118, 128, 122]).box(-0.38, 3.42, 0.6, 0.38, 4.35, 1.5);
    if (lod) return;
    m.mat(L.METAL, [104, 114, 108]);
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) m.box(s * 0.38 - (s < 0 ? 0.13 : 0), 3.55, 0.66 + i * 0.13, s * 0.38 + (s < 0 ? 0 : 0.13), 4.2, 0.675 + i * 0.13);
    m.rod(-0.25, 4.5, 0.5, -0.25, 4.5, 1.2, 0.11, 9, 0.11, true);
    for (let i = 0; i < 3; i++) {
      const z = 0.8 + i * 0.25;
      m.mat(L.PLAIN, [120, 66, 44]).lathe(0.12, 4.35, z, [0.05, 0, 0.07, 0.03, 0.04, 0.06, 0.065, 0.1, 0.035, 0.13, 0.055, 0.17, 0.02, 0.22, 0.012, 0.3], 8);
      m.mat(L.PLAIN, [26, 25, 24]).rod(0.12, 4.65, z, -0.2 + i * 0.2, h - 0.5, 0.1, 0.012, 4);
      m.rod(-0.2, 4.35, z, 0, 3.7, 0.16, 0.014, 4);
    }
    m.mat(L.METAL, [120, 116, 110]).box(-0.75, h - 0.72, d - 0.05, 0.75, h - 0.64, d + 0.05);
    m.box(-0.2, 1.5, 0.13, 0.2, 2.2, 0.36);
    m.mat(L.PLAIN, [206, 170, 50]).box(-0.1, 1.8, 0.361, 0.1, 1.98, 0.366, 16);
    m.mat(L.PLAIN, [24, 23, 22]).rod(0.02, 2.2, 0.2, 0.02, 3.4, 0.15, 0.022, 5);
    for (let i = 0; i < 6; i++) {
      const y = 2.55,
        a = i * 1.05;
      m.mat(L.METAL, RUST).rod(0, y, d, Math.cos(a) * 0.34, y + 0.12, d + Math.sin(a) * 0.34, 0.006, 3);
    }
    void r;
  },
  /** Pole on a roof that holds a line. a: height. */
  s_mast(m, o, r, lod) {
    m.cast = 1;
    m.mat(L.WOOD, [226, 212, 186]).rod(0, 0, 0, (r() - 0.5) * 0.08, o.a!, 0, 0.034, lod ? 3 : 6, 0.026, true);
  },
  /** Paper and cloth pennants on a line across the road. a: span, b and c: height of its two ends, s: how far it hangs. */
  s_bunting(m, o, _r, lod) {
    const l = o.a!,
      r = rng(o.x * 0.37),
      n = Math.round(l / (lod ? 1.1 : 0.42)),
      C: RGB[] = [
        [196, 60, 48],
        [222, 176, 62],
        [52, 112, 164],
        [228, 224, 210],
        [72, 138, 92],
        [196, 98, 138],
        [220, 128, 54],
      ],
      Y = (t: number) => o.b! * (1 - t) + o.c! * t - 4 * o.s * t * (1 - t),
      paper = r() < 0.5;
    m.cast = 0;
    for (let i = 1; i < n; i++) {
      const t0 = (i + 0.08) / n,
        t1 = (i + 0.84) / n;
      if (t1 > 0.99 || (!lod && r() < 0.05)) continue;
      const x0 = (t0 - 0.5) * l,
        x1 = (t1 - 0.5) * l,
        y0 = Y(t0),
        y1 = Y(t1),
        h = paper ? 0.26 : 0.34,
        b = (r() - 0.5) * 0.24,
        xm = (x0 + x1) / 2;
      m.mat(L.CLOTH, C[(i + ((o.s * 50) | 0)) % C.length], 0.8 + r() * 0.2);
      if (paper) two(m, [x0, y0 - h, b], [x1, y1 - h, b * 0.6], [x1, y1, 0], [x0, y0, 0], 0.8);
      else two(m, [xm - 0.02, y0 - h, b], [xm + 0.02, y1 - h, b], [x1, y1, 0], [x0, y0, 0], 0.8);
    }
  },

  s_sand(m, o, r, lod) {
    const two2 = r() < 0.5;
    m.mat(L.MUD, [255, 242, 220]);
    mound(m, 0, -0.12, 0, 1.35, 1.05, 0.95, 1.05, 0.35, o.s * 80, lod ? 7 : 16, lod ? 2 : 5);
    if (two2) {
      m.mat(L.ROOF, [190, 184, 176]);
      mound(m, 1.6, -0.12, 0.3, 0.9, 0.8, 0.6, 1.1, 0.4, o.s * 40, lod ? 6 : 13, lod ? 2 : 4);
    }
    if (lod) return;
    m.cast = 1;
    shovel(m, 0.3, 0.55, 0.35, 0.25, -0.35);
    if (r() < 0.5) {
      m.push().move(-1.3, 0, 0.5).rx(-0.5);
      m.mat(L.WOOD);
      for (const x of [-0.45, 0.45]) m.box(x - 0.025, 0, -0.03, x + 0.025, 1.3, 0.03);
      for (const y of [0.05, 1.25]) m.box(-0.45, y, -0.03, 0.45, y + 0.05, 0.03);
      m.mat(L.METAL, [120, 116, 110]);
      for (let i = 1; i < 9; i++) m.rod(-0.45 + i * 0.1, 0.05, 0, -0.45 + i * 0.1, 1.28, 0, 0.004, 3);
      for (let i = 1; i < 11; i++) m.rod(-0.45, 0.05 + i * 0.11, 0, 0.45, 0.05 + i * 0.11, 0, 0.004, 3);
      m.pop();
    } else {
      m.push().move(-1.2, 0, 0.7);
      bucket(m, 0, 0, 0, [50, 48, 46]);
      m.pop();
    }
    for (let i = 0; i < 12; i++) {
      const a = r() * 6.28,
        d = 1.25 + r() * 0.6,
        s = 0.03 + r() * 0.05;
      m.mat(L.STONE)
        .push()
        .move(Math.cos(a) * d, 0, Math.sin(a) * d)
        .ry(r() * 3)
        .box(-s, -0.02, -s * 0.8, s, s * 0.9, s * 0.8, 55);
      m.pop();
    }
  },
  /** Bricks stacked on edge, courses crossing, the top half taken away. */
  s_bricks(m, o, r, lod) {
    const l = r() < 0.55 ? L.BRICK : L.BRICKMUD,
      c: RGB = l === L.BRICK ? [222, 150, 120] : [226, 206, 178],
      N = 6;
    if (lod) {
      m.mat(l).box(-0.9, -0.1, -0.45, 0.9, 0.8, 0.45, 55);
      return;
    }
    m.mat(l).box(-0.88, -0.15, -0.43, 0.88, 0.3, 0.43, 55);
    m.cast = 1;
    for (let y = 0; y < 4; y++)
      for (let i = 0; i < 14; i++) {
        if (y > 1 && i > 9 - y + o.s * 8) continue;
        if (r() < 0.02) continue;
        const a = -0.88 + i * 0.126;
        m.mat(L.PLAIN, c, 0.66 + r() * 0.26);
        for (const z of [-0.33, -0.11, 0.11, 0.33])
          if (Math.abs(z) > 0.2 || y > 0) m.box(a, 0.3 + y * 0.12, z - 0.104 + r() * 0.008, a + 0.068 + r() * 0.006, 0.415 + y * 0.12, z + 0.104, 55);
      }
    for (let i = 0; i < N + 6; i++) {
      m.mat(L.PLAIN, c, 0.7 + r() * 0.25)
        .push()
        .move(1.15 + r() * 0.5, 0.02, (r() - 0.5) * 1.1)
        .ry(r() * 6)
        .rx(r() < 0.3 ? 0.4 : 0)
        .box(-0.11, -0.02, -0.052, 0.11, 0.05, 0.052, 55);
      m.pop();
    }
  },
  /** Scaffold of peeled poplar poles tied with rope, planks to stand on. a: length, b: top of the wall. */
  s_scaff(m, o, r, lod, low) {
    const w = o.a!,
      H = o.b! - o.y + 0.7,
      n = Math.max(2, Math.round(w / 2.1)),
      P: RGB = [240, 224, 196],
      s = lod ? 3 : 6,
      lv = H > 5 ? [1.9, 3.7] : [1.9];
    m.cast = 2;
    for (let i = 0; i <= n; i++) {
      const x = (w * i) / n,
        y = low(x, 1.3),
        j = (r() - 0.5) * 0.14;
      m.mat(L.WOOD, P, 0.85 + r() * 0.2).rod(x, y - 0.3, 1.3, x + j, y + H + r() * 0.6, 1.27, 0.06, s, 0.036, true);
      for (const v of lv) {
        m.rod(x + 0.05, v, 0.02, x + 0.06, v + 0.02, 1.6, 0.04, s, 0.034, true);
        if (!lod) m.mat(L.STRAW, [190, 160, 110]).rod(x + 0.02, v - 0.07, 1.3, x + 0.03, v + 0.09, 1.3, 0.066, 6);
        m.mat(L.WOOD, P);
      }
    }
    for (const v of lv) {
      m.mat(L.WOOD, P, 0.95).rod(-0.4, v - 0.06, 1.35, w + 0.4, v - 0.03, 1.33, 0.042, s, 0.034, true);
      m.rod(-0.3, v + 0.95, 1.36, w + 0.2, v + 1.05, 1.34, 0.03, s, 0.024, true);
      for (let k = 0; k < 4; k++) {
        m.push()
          .move(w / 2 + (r() - 0.5) * 0.7, v + 0.045, 0.3 + k * 0.25)
          .ry((r() - 0.5) * 0.03);
        m.mat(L.PLANKS, [212, 190, 158], 0.75 + r() * 0.3).box(-w * 0.46, 0, -0.11, w * 0.46, 0.035, 0.11);
        m.pop();
      }
    }
    if (lod) return;
    m.mat(L.WOOD, P).rod(0.1, low(0, 1.4), 1.42, Math.min(w, 2.4), Math.min(H, 3.6), 1.38, 0.036, 6, 0.028);
    m.push()
      .move(w * 0.7, low(w * 0.7, 2.1), 2.1)
      .rx(-0.32);
    m.mat(L.WOOD, P);
    for (const x of [-0.2, 0.2]) m.rod(x, 0, 0, x * 0.85, 2.5, 0, 0.026, 5);
    for (let i = 0; i < 7; i++) m.rod(-0.23, 0.3 + i * 0.32, 0, 0.23, 0.31 + i * 0.32, 0, 0.016, 4);
    m.pop();
    m.cast = 1;
    m.push().move(w * 0.3, lv[0] + 0.08, 0.6);
    bucket(m, 0, 0, 0, [46, 44, 42]);
    m.pop();
    const y = low(0.8, 2.2);
    m.mat(L.MUD, [236, 220, 196]);
    mound(m, 0.8, y - 0.05, 2.3, 0.8, 0.6, 0.2, 2, 0.6, o.s * 50, 13, 3);
    shovel(m, 1.1, y + 0.05, 2.2, 0.1, -0.5);
  },
  s_rubbish(m, o, r, lod, low) {
    if (lod) return;
    m.cast = 1;
    m.mat(L.ROOF, [176, 160, 140]);
    const P = mound(m, 0, -0.08, 0, 1.05, 0.75, 0.3, 1.6, 0.8, o.s * 70, 13, 3);
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * 1.5,
        p = d < 0.95 ? P(a, d) : [Math.cos(a) * d * 1.05, low(Math.cos(a) * d * 1.05, Math.sin(a) * d * 0.8), Math.sin(a) * d * 0.8],
        k = r(),
        s = 0.05 + r() * 0.07;
      m.push()
        .move(p[0], p[1] + 0.01, p[2])
        .ry(r() * 6)
        .rx((r() - 0.5) * 0.7);
      if (k < 0.34)
        m.mat(
          L.PLAIN,
          pick(r, [
            [206, 200, 186],
            [180, 172, 156],
            [142, 66, 54],
            [70, 104, 140],
            [190, 164, 92],
            [60, 62, 64],
          ] as RGB[]),
          0.82,
        ).quad(-s, 0.012, s, s, 0.04, s * 0.8, s * 0.9, 0.014, -s, -s * 0.8, 0.05, -s * 0.8);
      else if (k < 0.5) {
        m.mat(
          L.PLAIN,
          pick(r, [
            [70, 74, 78],
            [150, 158, 164],
            [52, 84, 120],
          ] as RGB[]),
        );
        mound(m, 0, -0.01, 0, s * 1.8, s * 1.4, s * 1.4, 2, 1, r() * 50, 6, 2);
      } else if (k < 0.64) m.mat(L.PLAIN, [168, 186, 184]).rod(-0.09, 0.03, 0, 0.08, 0.03, 0, 0.03, 5, 0.03, true);
      else if (k < 0.78) m.mat(L.BOXES).box(-s * 1.6, 0, -s, s * 1.6, s, s, 55);
      else if (k < 0.9) m.mat(L.GREENS, [190, 170, 120]).heap(0, -0.01, 0, s * 1.6, s, s * 0.8, 6);
      else m.mat(L.METAL, RUST).lathe(0, 0, 0, [0.04, 0, 0.04, 0.1, 0.036, 0.1, 0.036, 0.01], 7);
      m.pop();
    }
  },
  /** Public tap: a pipe in a concrete block, wet ground, cans waiting in a row. */
  s_tap(m, o, r, lod, low) {
    m.mat(L.CONCRETE, [232, 226, 214]).box(-0.22, -0.4, -0.2, 0.22, 0.95, 0.12);
    m.box(-0.62, -0.4, 0.12, 0.62, 0.1, 0.95, 55);
    if (lod) return;
    m.cast = 1;
    m.mat(L.METAL, [140, 138, 132]).rod(0, 0.78, 0.1, 0, 0.78, 0.3, 0.017, 6);
    m.rod(0, 0.785, 0.29, 0, 0.69, 0.31, 0.015, 6);
    m.mat(L.METAL, [160, 60, 48]).rod(-0.045, 0.835, 0.2, 0.045, 0.835, 0.2, 0.009, 5);
    m.rod(0, 0.78, 0.2, 0, 0.835, 0.2, 0.008, 4);
    can(m, 0, 0.1, 0.36, 0.1, CANS[0]);
    m.cast = 0;
    stain(m, low, 0.1, 1.5, 1.7, 0.95, o.s * 50, [122, 102, 82]);
    m.mat(L.WINALU, [96, 104, 104]);
    mound(m, 0.15, low(0.15, 1.4) + 0.012, 1.4, 0.55, 0.28, 0.006, 8, 1, o.s * 70, 15, 2);
    m.cast = 1;
    const n = 4 + ((r() * 5) | 0);
    for (let i = 0; i < n; i++) {
      const x = 0.95 + i * 0.27,
        z = 0.55 + (r() - 0.5) * 0.12;
      can(m, x, low(x, z), z, (r() - 0.5) * 0.7, pick(r, CANS), 0.78 + r() * 0.22);
    }
  },
  s_bench(m, o, r, lod, low) {
    const k = r();
    if (lod) {
      m.mat(L.PLANKS).box(-0.8, 0.36, -0.16, 0.8, 0.43, 0.16);
      return;
    }
    m.cast = 1;
    if (k < 0.45) {
      bench(m, -0.8, 0, 1.6, r);
    } else if (k < 0.8) {
      m.mat(L.WOOD, [222, 204, 176]).rod(-0.95, 0.36, 0, 0.95, 0.38, 0, 0.13, 9, 0.115, true);
      for (const x of [-0.7, 0.68]) m.mat(L.STONE).box(x - 0.16, low(x, 0) - 0.1, -0.17, x + 0.16, 0.25, 0.17, 55);
    } else {
      m.mat(L.MUD, [250, 238, 218]).box(-0.95, -0.2, -0.24, 0.95, 0.4, 0.24, 55);
      m.mat(L.CARPET, [225, 205, 195]).box(-0.55, 0.4, -0.2, 0.5, 0.412, 0.255, 52);
    }
    if (r() < 0.4) {
      teapot(m, 1.15, low(1.15, 0.1), 0.1, [80, 150, 160]);
      cup(m, 1.02, low(1.02, 0.25), 0.25);
    }
  },
  /** Peeled poplar poles for sale, leaning on a rail against the wall (behind, local -z). */
  s_poplar(m, o, r, lod, low) {
    const n = lod ? 6 : 17;
    m.cast = 2;
    for (let i = 0; i < n; i++) {
      const x = -1.35 + (2.7 * (i + r() * 0.7)) / n,
        R = (lod ? 0.075 : 0.038) + r() * 0.032,
        h = 2.9 + r() * 1.7,
        j = (r() - 0.5) * 0.35,
        z = 0.3 + r() * 0.24;
      m.mat(L.WOOD, [252, 240, 214], 0.84 + r() * 0.2).rod(x, low(x, z) - 0.03, z, x + j, h, -0.34 + r() * 0.12, R, lod ? 3 : 6, R * 0.55, true);
    }
    if (lod) return;
    m.cast = 1;
    for (let i = 0; i < 6; i++) {
      const z = 0.72 + i * 0.09,
        R = 0.045 + r() * 0.02;
      m.mat(L.WOOD, [250, 238, 212], 0.82 + r() * 0.2).rod(
        -1.7 + r() * 0.3,
        low(-1.4, z) + R + (i & 1) * 0.07,
        z,
        1.6 + r() * 0.5,
        low(1.4, z) + R + (i & 1) * 0.07,
        z + (r() - 0.5) * 0.12,
        R,
        6,
        R * 0.6,
        true,
      );
    }
    for (let i = 0; i < 10; i++) {
      const x = (r() - 0.5) * 3,
        z = 1.2 + r() * 0.5;
      m.mat(L.STRAW, [240, 226, 196]).rod(x, low(x, z) + 0.015, z, x + r() * 0.2, low(x, z) + 0.02, z + r() * 0.12, 0.008, 3);
    }
  },
  /** Where donkeys are tied: a post with a rope, a stone trough, straw and droppings. */
  s_donkey(m, o, r, lod, low) {
    m.mat(L.WOOD, [214, 198, 172]).rod(-0.9, low(-0.9, 0) - 0.3, 0, -0.86, 1.25, 0.02, 0.055, lod ? 4 : 7, 0.045, true);
    if (lod) return;
    m.cast = 1;
    m.mat(L.STRAW, [196, 168, 122]).rod(-0.88, 0.95, 0, -0.55, 0.42, 0.35, 0.01, 4);
    m.rod(-0.55, 0.42, 0.35, -0.3, low(-0.3, 0.5) + 0.015, 0.5, 0.01, 4);
    m.lathe(-0.88, 0.9, 0.01, [0.058, 0, 0.066, 0.03, 0.058, 0.08], 7);
    const y = low(0.3, -0.05);
    m.mat(L.STONE).box(-0.3, y - 0.1, -0.28, 0.95, y + 0.36, 0.16, 51);
    m.box(-0.3, y + 0.355, 0.08, 0.95, y + 0.36, 0.16, 4);
    m.box(-0.3, y + 0.355, -0.28, 0.95, y + 0.36, -0.2, 4);
    m.box(-0.3, y + 0.355, -0.2, -0.22, y + 0.36, 0.08, 4);
    m.box(0.87, y + 0.355, -0.2, 0.95, y + 0.36, 0.08, 4);
    m.mat(L.STRAW, [246, 230, 190]).tq(-0.22, y + 0.27, 0.08, 0.87, y + 0.27, 0.08, 0.87, y + 0.3, -0.2, -0.22, y + 0.3, -0.2);
    m.cast = 0;
    mound(m, 0.2, low(0.2, 0.7) - 0.02, 0.7, 0.85, 0.5, 0.07, 1.2, 1, o.s * 60, 12, 2);
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.28,
        d = r() * 1.2,
        x = Math.cos(a) * d,
        z = 0.7 + Math.sin(a) * d * 0.6,
        b = r() * 6.28;
      m.mat(L.STRAW, [250, 232, 190], 0.8 + r() * 0.3).rod(x, low(x, z) + 0.02, z, x + Math.cos(b) * 0.2, low(x, z) + 0.035, z + Math.sin(b) * 0.2, 0.004, 3);
    }
    for (let i = 0; i < 9; i++) {
      const x = 0.6 + r() * 0.35,
        z = 0.9 + r() * 0.3;
      m.mat(L.PLAIN, [86, 66, 44], 0.8 + r() * 0.3).lathe(x, low(x, z), z, [0.02, 0, 0.032, 0.02, 0, 0.045], 6);
    }
  },

  /** Kilometre stone with a rounded yellow head. No numbers: the real ones here are not known. */
  s_km(m, o, _r, lod) {
    m.cast = 1;
    m.mat(L.CONCRETE, [244, 240, 230]).weather(o.y, 1e9).box(-0.17, -0.3, -0.11, 0.17, 0.46, 0.11, 55);
    m.mat(L.PLAIN, [204, 160, 48], 0.9);
    const n = lod ? 3 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI,
        b = ((i + 1) / n) * Math.PI,
        x0 = Math.cos(a) * 0.17,
        y0 = 0.46 + Math.sin(a) * 0.17,
        x1 = Math.cos(b) * 0.17,
        y1 = 0.46 + Math.sin(b) * 0.17;
      m.tq(x0, y0, 0.11, x0, y0, -0.11, x1, y1, -0.11, x1, y1, 0.11);
      m.quad(0, 0.46, 0.11, x0, y0, 0.11, x1, y1, 0.11, x1 / 2, (y1 + 0.46) / 2, 0.11);
      m.quad(0, 0.46, -0.11, x1, y1, -0.11, x0, y0, -0.11, x0 / 2, (y0 + 0.46) / 2, -0.11);
    }
    m.weather();
  },
  /** White painted stones along the edge, some worn or missing. a: length along local z. */
  s_stones(m, o, r, lod, low) {
    m.cast = 0;
    const l = o.a!,
      n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i < n; i++) {
      if (r() < 0.14) continue;
      const z = -l / 2 + (l * (i + 0.5)) / n + (r() - 0.5) * 0.3,
        x = (r() - 0.5) * 0.22,
        s = 0.13 + r() * 0.08,
        y = low(x, z),
        k = r();
      m.mat(L.STONE, [250, 244, 232], 0.8);
      m.push()
        .move(x, y - 0.03, z)
        .ry(r() * 3);
      if (lod) {
        m.mat(L.PLAIN, WHITE, 0.9).box(-s, 0, -s * 0.8, s, s * 1.1, s * 0.8, 55);
        m.pop();
        continue;
      }
      mound(m, 0, 0, 0, s, s * 0.8, s * 1.1, 3, 0.7, r() * 90, 8, 3);
      if (k < 0.85) {
        m.mat(L.PLAIN, WHITE, 0.78 + r() * 0.2);
        mound(m, 0, 0.012, 0, s * 0.97, s * 0.78, s * 1.1, 3, 0.7, 0, 8, 3);
      }
      m.pop();
    }
  },
  /** Low wall of field stones in mortar at a drop. a: length along local z. */
  s_guard(m, o, r, lod, low) {
    const l = o.a! / 2,
      y = Math.min(low(0, -l), low(0, l), low(0.3, 0), low(-0.3, 0)) - 0.5;
    m.cast = 2;
    m.weather(o.y, 1e9).mat(L.STONE, [246, 238, 222]).box(-0.19, y, -l, 0.19, 0.54, l, 59);
    m.mat(L.CONCRETE, [238, 232, 220]).box(-0.22, 0.54, -l - 0.02, 0.22, 0.63, l + 0.02);
    m.weather();
    if (lod) return;
    m.mat(L.PLAIN, [226, 222, 210], 0.92);
    for (const s of [-1, 1]) for (const z of [-l + 0.02, l - 0.32]) m.box(s > 0 ? 0.19 : -0.194, 0.1, z, s > 0 ? 0.194 : -0.19, 0.54, z + 0.3, s > 0 ? 1 : 2);
    void r;
  },
  /** Warning sign, white triangle with a red edge, faces local +z. a: 0 bend to the right, 1 to the left, 2 speed bump, 3 danger in general. */
  s_sign(m, o, r, lod) {
    m.cast = 1;
    m.mat(L.METAL, [150, 152, 152]).rod(0, -0.4, 0, 0.02, 2.5, 0, 0.028, lod ? 3 : 7);
    m.push()
      .move(0.015, 2.12, 0.035)
      .rz((r() - 0.5) * 0.06);
    const T3 = (R: number, z: number, back = false) => {
      const p = [0, 1, 2].map((i) => {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 3;
        return [Math.cos(a) * R, Math.sin(a) * R];
      });
      back
        ? m.quad(p[0][0], p[0][1], z, p[2][0], p[2][1], z, p[1][0], p[1][1], z, (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, z)
        : m.quad(p[0][0], p[0][1], z, p[1][0], p[1][1], z, p[2][0], p[2][1], z, (p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, z);
    };
    m.mat(L.PLAIN, [172, 44, 38]);
    T3(0.47, 0);
    m.mat(L.PLAIN, [232, 228, 216]);
    T3(0.33, 0.004);
    m.mat(L.METAL, [140, 142, 142]);
    T3(0.47, -0.012, true);
    if (!lod) {
      m.mat(L.PLAIN, [28, 27, 26]);
      if (o.a === 3) {
        m.box(-0.022, -0.02, 0.004, 0.022, 0.15, 0.008, 16);
        m.box(-0.024, -0.1, 0.004, 0.024, -0.055, 0.008, 16);
      } else if (o.a === 2) {
        m.box(-0.17, -0.11, 0.004, 0.17, -0.08, 0.008, 16);
        m.quad(-0.1, -0.08, 0.008, 0.1, -0.08, 0.008, 0.05, -0.01, 0.008, -0.05, -0.01, 0.008);
      } else {
        const s = o.a ? -1 : 1,
          X = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
        let q = X(-0.05, 0);
        m.box(q[0], -0.12, 0.004, q[1], 0.02, 0.008, 16);
        q = X(-0.05, 0.05);
        m.box(q[0], 0.0, 0.004, q[1], 0.045, 0.008, 16);
        s > 0
          ? m.quad(0.05, -0.03, 0.008, 0.12, 0.022, 0.008, 0.05, 0.075, 0.008, 0.05, 0.02, 0.008)
          : m.quad(-0.05, -0.03, 0.008, -0.05, 0.02, 0.008, -0.05, 0.075, 0.008, -0.12, 0.022, 0.008);
      }
    }
    m.pop();
  },
  /** Headwall of a culvert: stone wall with a round mouth, facing away from the road (local +z). */
  s_culvert(m, o, r, lod) {
    m.cast = 1;
    m.weather(o.y - 0.4, 1e9)
      .mat(L.STONE, [246, 238, 222])
      .box(-1.1, -1.1, -0.18, 1.1, 0.3, 0.18, 55);
    m.weather();
    m.mat(L.CONCRETE, [240, 234, 222]).box(-1.16, 0.3, -0.22, 1.16, 0.42, 0.22, 55);
    if (lod) return;
    m.push().move(0, -0.22, 0.17).rx(1.5708);
    m.mat(L.CONCRETE, [214, 206, 194]).lathe(0, 0, 0, [0.31, 0, 0.31, 0.09, 0.25, 0.09, 0.25, 0.02], 16);
    m.mat(L.PLAIN, [18, 16, 14]).lathe(0, 0.025, 0, [0.25, 0, 0, 0.001], 16);
    m.pop();
    for (let i = 0; i < 9; i++) {
      const s = 0.06 + r() * 0.1;
      m.mat(L.STONE)
        .push()
        .move((r() - 0.5) * 2, -0.45 + r() * 0.1, 0.4 + r() * 0.5)
        .ry(r() * 3)
        .box(-s, -0.1, -s * 0.8, s, s, s * 0.8, 55);
      m.pop();
    }
  },
  /** Post of a gate at the road edge with its leaf standing open. a: leaf length (0 = none), b: which way along local z, c: side of the road. */
  s_gate(m, o, r, lod) {
    m.cast = 2;
    m.mat(L.CONCRETE, [236, 228, 212]).box(-0.2, -0.4, -0.2, 0.2, 2.4, 0.2, 55);
    m.box(-0.26, 2.4, -0.26, 0.26, 2.5, 0.26);
    const l = o.a!,
      f = o.b!;
    if (!l) return;
    const z0 = 0.24,
      z1 = 0.24 + l,
      X = (a: number, y0: number, z: number, b: number, y1: number, zz: number) => m.box(a, y0, f > 0 ? z : -zz, b, y1, f > 0 ? zz : -z);
    m.mat(L.METAL, [70, 104, 116]);
    X(-0.03, 0.2, z0, 0.03, 0.27, z1);
    X(-0.03, 1.93, z0, 0.03, 2, z1);
    X(-0.03, 0.2, z0, 0.03, 2, z0 + 0.06);
    X(-0.03, 0.2, z1 - 0.06, 0.03, 2, z1);
    X(-0.02, 0.27, z0, 0.02, 1.05, z1);
    if (lod) return;
    m.cast = 1;
    const n = Math.round(l / 0.16);
    for (let i = 1; i < n; i++) {
      const z = f * (z0 + (l * i) / n);
      m.rod(0, 1.05, z, 0, 1.94, z, 0.011, 4);
    }
    void r;
  },
  /** Worn white stripes across a road. a: road width. */
  s_zebra(m, o, r, lod, low) {
    m.cast = 0;
    const w = o.a! / 2 - 0.3,
      n = Math.round(w / 0.5);
    for (let i = 0; i < n; i++) {
      const x = -w + (2 * w * (i + 0.5)) / n,
        k = lod ? 1 : 5;
      for (let j = 0; j < k; j++) {
        if (!lod && r() < 0.13) continue;
        const z0 = -1.3 + (2.6 * j) / k + (lod ? 0 : r() * 0.1),
          z1 = -1.3 + (2.6 * (j + 1)) / k - (lod ? 0 : r() * 0.1),
          a = 0.23 - r() * 0.05,
          b = 0.23 - r() * 0.05,
          y = 0.078;
        m.mat(L.PLASTER, [236, 234, 226], 0.72 + r() * 0.22);
        m.tq(x - a, low(x - a, z1) + y, z1, x + b, low(x + b, z1) + y, z1, x + b, low(x + b, z0) + y, z0, x - a, low(x - a, z0) + y, z0);
      }
    }
  },
  /** Round widening of a narrow road with painted stones at its rim and a flat worn ring that cars roll over. a: radius. */
  s_ring(m, o, r, lod, low) {
    const R = o.a!,
      n = lod ? 14 : 32,
      k = 0.27;
    m.cast = 0;
    const disc = (rr: number[], up: number[], c: RGB[], l: number) => {
      const b = m.vn;
      rr.forEach((q, j) => {
        m.mat(l, c[j]);
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * 6.2832,
            x = Math.cos(a) * q,
            z = Math.sin(a) * q;
          m.v(x, low(x, z) + up[j], z, 0, 1, 0, x * k, z * k);
        }
      });
      for (let j = 0; j < rr.length - 1; j++)
        for (let i = 0; i < n; i++) {
          const a = b + j * (n + 1) + i,
            d = a + n + 1;
          m.t(a, a + 1, d);
          m.t(a + 1, d + 1, d);
        }
    };
    disc(
      [0, R * 0.5, R * 0.85, R],
      [0.035, 0.035, 0.03, -0.02],
      [
        [226, 208, 180],
        [226, 208, 180],
        [236, 218, 190],
        [252, 236, 210],
      ],
      L.ROOF,
    );
    disc(
      [0.75, 1.05],
      [0.085, 0.085],
      [
        [214, 210, 198],
        [206, 200, 186],
      ],
      L.PLASTER,
    );
    if (lod) return;
    m.cast = 1;
    const q = Math.round(R * 4.4);
    for (let i = 0; i < q; i++) {
      const a = (i / q) * 6.2832 + r() * 0.05,
        x = Math.sin(a) * (R - 0.25),
        z = Math.cos(a) * (R - 0.25);
      if (Math.abs(x) < 2.3 || r() < 0.1) continue;
      /* the road goes through along local z */ const s = 0.12 + r() * 0.05;
      m.push()
        .move(x, low(x, z) - 0.02, z)
        .ry(r() * 3);
      m.mat(L.PLAIN, WHITE, 0.74 + r() * 0.2);
      mound(m, 0, 0, 0, s, s * 0.8, s * 1.1, 3, 0.7, r() * 90, 8, 3);
      m.pop();
    }
  },
  /** Small gravel car park with a broken stone edge, open in the middle of each side. a, b: half length along local z and half width. */
  s_park(m, o, r, lod, low) {
    const A = o.a!,
      B = o.b!,
      n = lod ? 4 : 12,
      k = 0.27,
      b = m.vn;
    m.cast = 0;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const e = i === 0 || j === 0 || i === n || j === n,
          x = (-1 + (2 * i) / n) * B * (e ? 1 + r() * 0.05 : 1),
          z = (-1 + (2 * j) / n) * A * (e ? 1 + r() * 0.05 : 1);
        m.mat(L.ROOF, e ? [250, 236, 212] : [214, 202, 182], e ? 1 : 0.94 + r() * 0.1);
        m.v(x, low(x, z) + (e ? -0.02 : 0.035), z, 0, 1, 0, x * k, z * k);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = b + j * (n + 1) + i,
          d = a + n + 1;
        m.t(a, d, a + 1);
        m.t(a + 1, d, d + 1);
      }
    if (lod) return;
    m.cast = 1;
    for (const [l, w, f] of [
      [A, B, 0],
      [B, A, 1],
    ])
      for (const s of [-1, 1])
        for (let t = -l; t <= l; t += 0.62) {
          if (Math.abs(t) < Math.min(2.6, l * 0.5) || r() < 0.15) continue;
          const x = f ? t : s * w,
            z = f ? s * w : t,
            c = Math.cos(o.yaw),
            q = Math.sin(o.yaw);
          if (onRoad(o.x + c * x + q * z, o.z - q * x + c * z)) continue;
          const h = 0.13 + r() * 0.08;
          m.mat(L.STONE, [250, 242, 228], 0.86 + r() * 0.12);
          m.push()
            .move(x, low(x, z) - 0.03, z)
            .ry(r() * 3);
          mound(m, 0, 0, 0, h * 1.2, h, h * 1.1, 3, 0.7, r() * 90, 8, 3);
          m.pop();
        }
  },
  /** Speed bump across the road. a: road width; the road surface is 5.5 cm over the ground. */
  s_bump(m, o, r, lod, low) {
    const w = o.a! / 2 - 0.25,
      n = lod ? 2 : 10,
      Z = [-0.34, -0.2, 0, 0.2, 0.34],
      H = [0.05, 0.095, 0.115, 0.095, 0.05];
    m.cast = 0;
    for (let i = 0; i < n; i++) {
      const a = -w + (2 * w * i) / n,
        b = -w + (2 * w * (i + 1)) / n;
      m.mat(L.CONCRETE, i & 1 && !lod ? [206, 180, 104] : [120, 116, 110], 0.8 + r() * 0.15);
      for (let k = 0; k < 4; k++)
        m.tq(a, low(a, Z[k + 1]) + H[k + 1], Z[k + 1], b, low(b, Z[k + 1]) + H[k + 1], Z[k + 1], b, low(b, Z[k]) + H[k], Z[k], a, low(a, Z[k]) + H[k], Z[k]);
    }
  },
};
const SHOES: RGB[] = [0x2a2320, 0x5a3a24, 0x7a4a2a, 0x33475a, 0x8a8478, 0x1f1d1d, 0x6a2a30].map(hex);
/** One shoe or sandal, toe to local +z. */
function shoe(m: MB, x: number, y: number, z: number, ry: number, c: RGB) {
  m.push().move(x, y, z).ry(ry);
  m.mat(L.PLAIN, [34, 31, 29]).box(-0.036, 0, -0.12, 0.036, 0.018, 0.12, 51);
  m.mat(L.PLAIN, c);
  m.quad(-0.034, 0.018, 0.12, 0.034, 0.018, 0.12, 0.032, 0.062, 0.02, -0.032, 0.062, 0.02);
  m.quad(0.036, 0.018, 0.12, 0.036, 0.018, -0.12, 0.028, 0.07, -0.11, 0.032, 0.062, 0.02);
  m.quad(-0.036, 0.018, -0.12, -0.036, 0.018, 0.12, -0.032, 0.062, 0.02, -0.028, 0.07, -0.11);
  m.quad(0.034, 0.018, -0.12, -0.034, 0.018, -0.12, -0.028, 0.07, -0.11, 0.028, 0.07, -0.11);
  m.mat(L.PLAIN, [30, 26, 24]).quad(-0.024, 0.058, 0.0, 0.024, 0.058, 0.0, 0.024, 0.066, -0.1, -0.024, 0.066, -0.1);
  m.pop();
}
/** Cloth lying on uneven ground. */
function blanket(m: MB, w: number, d: number, c: RGB, low: (x: number, z: number) => number, r: Rnd) {
  const n = 5,
    q = 3,
    e = Array.from({ length: (n + 1) * (q + 1) }, () => (r() - 0.5) * 0.06),
    P = (i: number, j: number) => {
      const x = -w + (2 * w * i) / n + e[j * (n + 1) + i],
        z = d - (2 * d * j) / q + e[((j * (n + 1) + i) * 7) % e.length];
      return [x, low(x, z) + 0.022 + Math.abs(e[(i * 5 + j * 3) % e.length]) * 0.12, z];
    };
  m.mat(L.CLOTH, c);
  for (let j = 0; j < q; j++)
    for (let i = 0; i < n; i++) {
      const a = P(i, j),
        b = P(i + 1, j),
        g = P(i + 1, j + 1),
        h = P(i, j + 1);
      m.tq(a[0], a[1], a[2], b[0], b[1], b[2], g[0], g[1], g[2], h[0], h[1], h[2], a[0], a[2]);
    }
}
/** Draws a street thing; false when the kind is not one of these. */
export function street(m: MB, o: Misc, T: Town, lod: number) {
  onRoad = (x, z) => T.edge(x, z).d < 0.35;
  const f = STREET[o.t];
  if (!f) return false;
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.weather();
  m.seed = (o.s * 255) & 254;
  m.glow = 0;
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  f(m, o, rng(o.s * 0.91 + 0.023), lod, (x, z) => T.height(o.x + c * x + s * z, o.z - s * x + c * z) - o.y);
  return true;
}
