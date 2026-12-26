/** The two roundabouts at the west bridge: the blue storm lantern under its four columns, and the white booth. Sizes from people beside them on videos of 2023 to 2026. */
import { L, type MB, type RGB } from '../mb';
const BLUE: RGB = [58, 122, 208],
  CREAM: RGB = [255, 250, 236],
  RED: RGB = [172, 78, 66],
  WHITE: RGB = [238, 232, 218],
  GOLD: RGB = [186, 162, 116],
  TAU = Math.PI * 2;
/** Outer sizes, for the colliders: radius and top of the two tiers, half the plinth and its top. */
export const TIERS = [
    [3.15, 0.78],
    [2.15, 1.5],
  ] as const,
  PLINTH = [1.15, 1.72] as const;
const POTS: RGB[] = [
  [112, 140, 166],
  [128, 150, 122],
  [192, 172, 108],
  [140, 100, 88],
  [150, 174, 172],
];
/** Round wall of upright stone slabs, each a little different, with a dark joint and a flat top. */
function drum(m: MB, R: number, y0: number, y1: number, inner: number, lod: number, seed: number) {
  const n = lod > 1 ? 12 : lod ? 20 : Math.round(R * 19);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU,
      k = 0.9 + ((Math.sin(i * 12.9 + seed) * 43758.5) % 1) * 0.1,
      P = (t: number, r: number): [number, number] => [Math.cos(t) * r, Math.sin(t) * r],
      [ax, az] = P(a, R),
      [bx, bz] = P(b, R);
    m.mat(L.CONCRETE, CREAM, lod ? 0.92 : k).tq(bx, y0, bz, ax, y0, az, ax, y1, az, bx, y1, bz, i * 0.4);
    const [cx, cz] = P(a, inner),
      [dx, dz] = P(b, inner);
    m.mat(L.CONCRETE, CREAM, 0.98).tq(bx, y1, bz, ax, y1, az, cx, y1, cz, dx, y1, dz);
    if (!lod) {
      const [ex, ez] = P(a, R + 0.004),
        [fx, fz] = P(a + 0.018 / R, R + 0.004);
      m.mat(L.PLAIN, [120, 108, 92]).tq(fx, y0, fz, ex, y0, ez, ex, y1 - 0.09, ez, fx, y1 - 0.09, fz);
    }
  }
  if (lod < 2) m.mat(L.CONCRETE, CREAM, 0.95).lathe(0, y1 - 0.09, 0, [R, 0, R + 0.05, 0.01, R + 0.05, 0.1, R - 0.04, 0.115], lod ? 18 : 48);
}
/** Flower pot cut out of an old tyre, painted, on a second tyre. */
function pot(m: MB, x: number, y: number, z: number, c: RGB, r: () => number, lod: number) {
  const n = lod ? 7 : 14,
    h = 0.17;
  m.mat(L.PLAIN, c, 0.8).lathe(x, y, z, [0.25, 0, 0.35, 0.02, 0.38, h * 0.5, 0.35, h, 0.25, h], n);
  m.mat(L.PLAIN, c).lathe(x, y + h, z, [0.24, 0, 0.33, 0.05, 0.37, 0.16, 0.39, 0.2, 0.3, 0.19, 0.27, 0.12, 0, 0.12], n);
  if (lod) {
    m.mat(L.GREENS, [150, 190, 110]).heap(x, y + 0.3, z, 0.24, 0.24, 0.24, 6);
    return;
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU,
      C = Math.cos(a),
      S = Math.sin(a),
      w = 0.085,
      p = (o: number, s: number, u: number): [number, number, number] => [x + C * o - S * s, y + h + u, z + S * o + C * s];
    for (const s of [1, -1]) m.tq(...p(0.36, -w * s, 0.17), ...p(0.36, w * s, 0.17), ...p(0.47, w * 0.35 * s, 0.27), ...p(0.47, -w * 0.35 * s, 0.27));
  }
  for (let i = 0; i < 100; i++) {
    const a = r() * TAU,
      q = Math.sqrt(r()) * 0.3,
      u = r() * 0.32 * (1.25 - q * 2),
      f = i > 86,
      s = f ? 0.026 : 0.026 + r() * 0.022,
      C = Math.cos(a),
      S = Math.sin(a),
      X = x + C * q,
      Z = z + S * q,
      Y = y + h + 0.12 + u;
    m.mat(L.PLAIN, f ? [206, 46, 54] : [62 + r() * 36, 104 + r() * 44, 44], 0.75 + r() * 0.25).tq(
      X - S * s,
      Y - s * 0.5,
      Z + C * s,
      X + S * s,
      Y - s * 0.5,
      Z - C * s,
      X + S * s + C * 0.03,
      Y + s,
      Z - C * s + S * 0.03,
      X - S * s + C * 0.03,
      Y + s,
      Z + C * s + S * 0.03,
    );
    m.tq(
      X + S * s,
      Y - s * 0.5,
      Z - C * s,
      X - S * s,
      Y - s * 0.5,
      Z + C * s,
      X - S * s + C * 0.03,
      Y + s,
      Z + C * s + S * 0.03,
      X + S * s + C * 0.03,
      Y + s,
      Z - C * s + S * 0.03,
    );
  }
}
function column(m: MB, x: number, z: number, y0: number, y1: number, lod: number) {
  const R = 0.165,
    n = lod ? 8 : 28,
    a = y0 + 0.24,
    b = y1 - 0.42;
  m.mat(L.PLASTER, WHITE).box(x - 0.23, y0, z - 0.23, x + 0.23, y0 + 0.09, z + 0.23, 63 - 8);
  m.lathe(x, y0 + 0.09, z, [0.225, 0, 0.235, 0.04, 0.2, 0.08, 0.205, 0.12, R, 0.16], lod ? 8 : 18);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU,
      u = ((i + 1) / n) * TAU,
      red = !lod && i % 2,
      r0 = red ? R - 0.018 : R;
    m.mat(L.PLASTER, lod ? [220, 170, 160] : red ? RED : WHITE, red ? 0.9 : 1).tq(
      x + Math.cos(u) * r0,
      a,
      z + Math.sin(u) * r0,
      x + Math.cos(t) * r0,
      a,
      z + Math.sin(t) * r0,
      x + Math.cos(t) * r0,
      b,
      z + Math.sin(t) * r0,
      x + Math.cos(u) * r0,
      b,
      z + Math.sin(u) * r0,
    );
  }
  m.mat(L.PLASTER, GOLD).lathe(x, b, z, [0.18, 0, 0.2, 0.03, 0.175, 0.06, 0.19, 0.16, 0.225, 0.25, 0.27, 0.33, 0.2, 0.34], lod ? 8 : 16);
  m.box(x - 0.27, y1 - 0.09, z - 0.27, x + 0.27, y1, z + 0.27);
  if (lod) return;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU,
      low = i % 2,
      r = low ? 0.2 : 0.23,
      y = b + (low ? 0.06 : 0.17);
    m.push()
      .move(x + Math.cos(t) * r, y, z + Math.sin(t) * r)
      .ry(-t + Math.PI / 2)
      .rx(0.35);
    m.mat(L.PLASTER, GOLD, low ? 0.86 : 1.06).box(-0.035, 0, -0.012, 0.035, 0.11, 0.012, 63 - 8);
    m.box(-0.024, 0.1, 0, 0.024, 0.135, 0.035, 63);
    m.pop();
  }
}
/** Square stone frame on the columns: red mouldings and a carved scroll. */
function crown(m: MB, y: number, lod: number) {
  const o = 1.36,
    i = 0.86,
    h = 0.52;
  for (let s = 0; s < 4; s++) {
    m.push().ry((s * Math.PI) / 2);
    m.mat(L.PLASTER, WHITE).box(-o, y, i, o, y + h, o, 4 | 8 | 16 | 32);
    m.box(-o - 0.1, y + h, i - 0.04, o + 0.1, y + h + 0.1, o + 0.1);
    m.mat(L.PLASTER, RED).box(-o, y + 0.02, o, o, y + 0.075, o + 0.03, 4 | 8 | 16);
    m.box(-o - 0.06, y + h - 0.06, o, o + 0.06, y + h, o + 0.06, 8 | 16);
    if (!lod) {
      m.mat(L.PLASTER, [176, 122, 84]);
      const z = o + 0.012,
        n = 7;
      for (let k = 0; k < n; k++) {
        const c = -o + 0.2 + (k * (2 * o - 0.4)) / (n - 1),
          v = y + 0.265,
          up = k % 2 ? 1 : -1;
        let px = c + 0.15,
          py = v;
        for (let t = 1; t <= 9; t++) {
          const a = (t / 9) * 5.2,
            r = 0.15 * (1 - t / 13),
            x = c + Math.cos(a) * r,
            q = v + Math.sin(a) * r * up;
          m.rod(px, py, z, x, q, z, 0.017, 4);
          px = x;
          py = q;
        }
        if (k < n - 1) m.rod(c + 0.13, v - 0.07 * up, z, c + 0.26, v + 0.08 * up, z, 0.016, 4);
      }
    }
    m.pop();
  }
}
/** Hurricane lantern as the traders of the bazaar sell it, two metres high. */
function lantern(m: MB, y: number, lod: number) {
  const n = lod ? 10 : 26,
    t = lod ? 4 : 8;
  m.push().move(0, y, 0);
  m.mat(L.METAL, BLUE).lathe(
    0,
    0,
    0,
    [0, 0.02, 0.5, 0, 0.51, 0.02, 0.41, 0.17, 0.405, 0.19, 0.4, 0.42, 0.37, 0.46, 0.27, 0.58, 0.2, 0.63, 0.2, 0.69, 0.29, 0.71, 0.29, 0.75, 0, 0.76],
    n,
  );
  for (const s of [-1, 1]) {
    m.rod(s * 0.31, 0.5, 0, s * 0.4, 0.56, 0, 0.045, t);
    m.rod(s * 0.4, 0.56, 0, s * 0.4, 1.42, 0, 0.045, t);
    m.rod(s * 0.4, 1.42, 0, s * 0.33, 1.52, 0, 0.045, t);
    m.rod(s * 0.33, 1.52, 0, s * 0.16, 1.55, 0, 0.045, t);
  }
  m.lathe(
    0,
    1.4,
    0,
    [0.21, 0, 0.23, 0.02, 0.22, 0.05, 0.13, 0.13, 0.12, 0.26, 0.2, 0.28, 0.21, 0.31, 0.13, 0.38, 0.13, 0.46, 0.24, 0.48, 0.24, 0.51, 0.05, 0.57, 0, 0.57],
    n,
  );
  m.mat(L.PLAIN, [250, 232, 196]).glow = 190;
  m.lathe(0, 0.76, 0, [0.12, 0, 0.21, 0.16, 0.225, 0.3, 0.17, 0.52, 0.13, 0.64], n);
  m.glow = 0;
  if (!lod) {
    m.mat(L.METAL, [40, 74, 132]);
    for (let i = 0; i < 4; i++) {
      const a = 0.785 + (i * Math.PI) / 2,
        C = Math.cos(a),
        S = Math.sin(a);
      m.rod(C * 0.25, 0.75, S * 0.25, C * 0.29, 1.06, S * 0.29, 0.011, 4);
      m.rod(C * 0.29, 1.06, S * 0.29, C * 0.19, 1.42, S * 0.19, 0.011, 4);
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU,
        b = ((i + 1) / 20) * TAU;
      m.rod(Math.cos(a) * 0.29, 1.06, Math.sin(a) * 0.29, Math.cos(b) * 0.29, 1.06, Math.sin(b) * 0.29, 0.01, 4);
    }
    m.lathe(0.3, 0.44, 0.27, [0.05, 0, 0.06, 0.01, 0.06, 0.04, 0, 0.05], 10);
  }
  m.pop();
  m.mat(L.METAL, [70, 72, 76]);
  const top = 4.95 - y;
  for (let i = 0; i < (lod ? 1 : 6); i++)
    m.rod(
      0,
      y + 1.96 + ((top - 1.96) * i) / (lod ? 1 : 6),
      0,
      i % 2 ? 0.012 : 0,
      y + 1.96 + ((top - 1.96) * (i + (lod ? 1 : 0.8))) / (lod ? 1 : 6),
      0,
      0.02,
      4,
    );
  for (const s of [-1, 1]) {
    m.rod(s * 0.44, y + 0.03, 0, s * 0.62, PLINTH[1], 0.1, 0.009, 3);
    m.rod(-0.95 * s, 4.72, 0.95, 0, 4.95, 0, 0.022, 4);
    m.rod(-0.95 * s, 4.72, -0.95, 0, 4.95, 0, 0.022, 4);
  }
}
export function monument(m: MB, r: () => number, lod: number) {
  m.mat(L.CONCRETE, [214, 202, 182]).lathe(0, -0.5, 0, [3.6, 0, 3.6, 0.58, 3.5, 0.66, 3, 0.66], lod ? 16 : 44);
  drum(m, TIERS[0][0], 0, TIERS[0][1], TIERS[1][0] - 0.05, lod, 1);
  drum(m, TIERS[1][0], TIERS[0][1], TIERS[1][1], 0.8, lod, 5);
  m.mat(L.CONCRETE, CREAM);
  const p = PLINTH[0];
  m.box(-p, 1.45, -p, p, PLINTH[1], p, 63 - 8);
  m.push().ry(2.2);
  for (let i = 0; i < 3; i++) m.box(-0.5, 0.1, 3 - i * 0.02, 0.5, 0.62 - i * 0.19, 3.32 + i * 0.2, 1 | 2 | 4 | 16);
  for (let i = 0; i < 2; i++) m.box(-0.45, 0.78, 2, 0.45, 1.27 - i * 0.24, 2.42 + i * 0.25, 1 | 2 | 4 | 16);
  m.pop();
  for (const x of [-0.92, 0.92]) for (const z of [-0.92, 0.92]) column(m, x, z, PLINTH[1], 4.46, lod);
  crown(m, 4.46, lod);
  lantern(m, 2.35, lod);
  if (lod > 1) return;
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + i * 0.7,
      q = (((a + 2.2 - Math.PI / 2) % TAU) + TAU) % TAU;
    if (q < 0.3 || q > TAU - 0.3) continue;
    pot(m, Math.cos(a) * 2.66, TIERS[0][1], Math.sin(a) * 2.66, POTS[i % 5], r, lod);
    if (i % 2) pot(m, Math.cos(a + 0.3) * 1.72, TIERS[1][1], Math.sin(a + 0.3) * 1.72, POTS[(i + 2) % 5], r, lod);
  }
}
export function booth(m: MB, r: () => number, lod: number) {
  m.mat(L.CONCRETE, [222, 212, 194]).lathe(0, -0.5, 0, [3.9, 0, 3.9, 0.66, 3.78, 0.76, 0, 0.76], lod ? 16 : 44);
  const h = 1.2,
    B = 0.26,
    H = 2.95;
  for (let s = 0; s < 4; s++) {
    m.push().ry((s * Math.PI) / 2);
    m.mat(L.PLASTER, WHITE).face(-h, B, h, H, h, 0, 0, 1, 1);
    if (!lod)
      for (let i = 0; i < 13; i++)
        m.mat(L.PLASTER, i % 2 ? WHITE : RED).box(-0.86 + i * 0.132, B, h, -0.86 + (i + 1) * 0.132 - 0.012, 1.12, h + 0.03, 1 | 2 | 4 | 16);
    else m.mat(L.PLASTER, [216, 150, 142]).face(-0.86, B, 0.86, 1.12, h + 0.02);
    m.mat(L.PLASTER, WHITE).box(-0.95, 1.12, h, 0.95, 1.22, h + 0.08);
    m.mat(L.PLAIN, [150, 104, 66]).face(-0.72, 1.25, 0.72, 2.12, h + 0.02);
    m.mat(L.WINALU, [250, 250, 246]).face(-0.74, 1.23, 0.74, 2.14, h + 0.035, 0, 0, 1, 1);
    if (!lod) {
      m.mat(L.PLASTER, [206, 200, 188]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 9) * Math.PI,
          b = ((i + 1) / 9) * Math.PI;
        if (i < 9) m.rod(-Math.cos(a) * 0.55, 2.3 + Math.sin(a) * 0.28, h + 0.02, -Math.cos(b) * 0.55, 2.3 + Math.sin(b) * 0.28, h + 0.02, 0.03, 4);
      }
      m.lathe(0, 2.38, h, [0.1, 0, 0.12, 0.06, 0, 0.14], 8, 1, 0.4);
    }
    m.pop();
    const x = h,
      z = h;
    m.push().ry((s * Math.PI) / 2);
    m.mat(L.PLASTER, WHITE).box(x - 0.17, B, z - 0.17, x + 0.1, H, z + 0.1, 1 | 2 | 16 | 32);
    if (!lod) {
      m.mat(L.PLASTER, RED);
      for (let i = 0; i < 3; i++) {
        m.box(x - 0.12 + i * 0.075, 0.5, z + 0.1, x - 0.085 + i * 0.075, 2.5, z + 0.112, 16);
        m.box(x + 0.1, 0.5, z - 0.12 + i * 0.075, x + 0.112, 2.5, z - 0.085 + i * 0.075, 1);
      }
      m.mat(L.PLASTER, [214, 200, 170]).box(x - 0.2, 2.55, z - 0.2, x + 0.14, 2.8, z + 0.14);
    }
    m.pop();
  }
  m.mat(L.PLASTER, WHITE).box(-h - 0.22, H, -h - 0.22, h + 0.22, H + 0.12, h + 0.22);
  m.box(-h - 0.12, H + 0.12, -h - 0.12, h + 0.12, H + 0.28, h + 0.12);
  const e = h + 0.24,
    y = H + 0.28;
  m.mat(L.CORR, [168, 170, 172]);
  for (let s = 0; s < 4; s++) {
    m.push()
      .ry((s * Math.PI) / 2)
      .tq(-e, y, e, e, y, e, 0.12, y + 0.42, 0.12, -0.12, y + 0.42, 0.12);
    m.pop();
  }
  m.mat(L.METAL, [150, 150, 148]).rod(0, y + 0.3, 0, 0, y + 0.55, 0, 0.09, 8);
  m.push()
    .move(0, y + 1.05, 0)
    .ry(0.4)
    .rx(Math.PI / 2);
  m.mat(L.METAL, [186, 180, 164]).lathe(0, -0.09, 0, [0, 0, 0.5, 0, 0.56, 0.04, 0.56, 0.14, 0.5, 0.18, 0, 0.18], lod ? 12 : 30);
  if (!lod)
    for (const s of [0.1, -0.1])
      for (let i = 0; i < 6; i++) {
        m.push().ry((i * Math.PI) / 3);
        m.mat(L.METAL, [120, 116, 108]).box(0.1, s - 0.008, -0.03, 0.42, s + 0.008, 0.03);
        m.pop();
      }
  m.pop();
  if (lod < 2)
    for (let i = 0; i < 8; i++) {
      const a = 0.4 + (i / 8) * TAU;
      pot(m, Math.cos(a) * 3.15, B, Math.sin(a) * 3.15, POTS[(i * 2) % 5], r, lod);
    }
}
