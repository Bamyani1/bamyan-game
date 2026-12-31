/** Bazaar shops: structure, awnings, signs, interiors and goods. */
import { topAt } from '../valley/walk';
import { K, L, TILE, hex, mound, pick, rng, tyre, type MB, type Prop, type RGB, type Rnd } from './mb';
import { BARS, FRAMES, METALS, PAINT, PIPE, grille, fill, flue, item, openSack, reveal, roofStuff, sack, wallGrid, type Op } from './house';
import { Town, type Unit } from './layout';
import { backRoom, backWall, backWindow } from './rooms/back_draw';
import { benched, leaves, shopPlan } from './rooms/plan';
import { BAND, awning, kindOf, roofline } from './rooms/awning';
import { OUT, arches, front as faceOf, upper } from './rooms/arches';
import { glassFront, glassy, halfShutter, trim } from './rooms/front';
import { spill } from './rooms/spill';
import { goodsCover } from './rooms/covers';
import { trade } from './rooms/trades';
import { cityUnit } from './street/front';
import { shopSeed } from './lamps';
import { hoursOf } from './hours';
export { SIGN_COLS, SIGN_ROWS, signBoard } from './mb';
import { SIGN_COLS, SIGN_ROWS, signBoard } from './mb';
export function bulb(m: MB, x: number, y: number, z: number, drop = 0.35) {
  m.mat(L.PLAIN, [30, 28, 26]).rod(x, y + drop, z, x, y, z, 0.006, 3);
  m.mat(L.PLAIN, [40, 40, 42]).lathe(x, y, z, [0.022, 0, 0.022, 0.05], 5);
  const g = m.glow;
  m.mat(L.EMIT).glow = 255;
  m.lathe(x, y - 0.1, z, [0.0, 0, 0.035, 0.03, 0.04, 0.06, 0.022, 0.1], 8);
  m.glow = g;
}
const WALLS: { l: number; c: RGB[]; dado?: boolean }[] = [
  { l: L.MUD, c: [hex(0xfff4e2), hex(0xf0e2cc)] },
  { l: L.PLASTER, c: PAINT },
  { l: L.BRICK, c: [hex(0xfff6ee), hex(0xf2e4d4)] },
  { l: L.CONCRETE, c: [hex(0xfffaf0), hex(0xe8e0d0)] },
  { l: L.BRICKMUD, c: [hex(0xfff8ec)] },
  { l: L.PLASTER, c: PAINT, dado: true },
  { l: L.CORR, c: [hex(0x3f8f94), hex(0xa85a3c), hex(0x3f6f9f)] },
];
/** Reusable goods, local frame at the shop front (z towards the street). */
export const crate = (m: MB, x: number, y: number, z: number, w: number, d: number, h: number, goods: number, tilt = 0, tint: RGB = [255, 255, 255]) => {
  m.push().move(x, y, z).rx(tilt);
  const g = m.glow;
  const sx = w / 0.55,
    sz = d / 0.4,
    kind = goods === L.REDFRUIT && tint[1] > 250 ? K.TOMATO : goods === L.POTATO ? (tint[1] < 200 ? K.ONION : K.POTATO) : -1;
  const heap = () => {
    if (goods < 0) return;
    m.mat(goods, tint).glow = g;
    m.heap(0, h * 0.8, 0, w * 0.54, d * 0.54, h * 0.75, 10);
  };
  m.swap([[kind < 0 ? K.CRATE : kind, 0, 0, 0, 0, sx, kind < 0 ? h / 0.243 : 1, sz]], () => {
    m.mat(L.PLANKS, [235, 220, 195]);
    m.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 63 - 4 - 8);
    m.mat(L.PLANKS, [150, 135, 115]);
    for (const s of [-1, 1]) m.box(-w / 2 - 0.01, h * 0.42, (s * d) / 2 - 0.004, w / 2 + 0.01, h * 0.5, (s * d) / 2 + 0.008, 16 | 32);
    if (kind >= 0) heap();
  });
  if (kind < 0) heap();
  m.pop();
};
const ONIONS: RGB = [205, 120, 92];
const barrelTint = [0x2f5f94, 0x8f2f28, 0x3a7d55, 0x55585a, 0xb08a3a].map(hex);
export const barrel = (m: MB, x: number, y: number, z: number, r: Rnd, c = pick(r, barrelTint)) => {
  m.mat(L.METAL, c)
    .weather(y + m.f[1], 1e9)
    .lathe(
      x,
      y,
      z,
      [0.28, 0, 0.29, 0.02, 0.29, 0.29, 0.305, 0.31, 0.29, 0.33, 0.29, 0.57, 0.305, 0.59, 0.29, 0.61, 0.29, 0.87, 0.28, 0.89, 0.265, 0.87, 0, 0.87],
      14,
    );
  m.weather();
};
export const cylinder = (m: MB, x: number, y: number, z: number, c: RGB) =>
  m.swap(
    [[K.GAS, x, y, z, x * 9 + z * 5, 1.05, 1.1, 1.05]],
    () => {
      m.mat(L.METAL, c).lathe(x, y, z, [0.14, 0, 0.15, 0.03, 0.16, 0.1, 0.16, 0.4, 0.12, 0.5, 0.04, 0.54], 11);
      m.mat(L.METAL, [150, 150, 150]).lathe(x, y + 0.53, z, [0.09, 0, 0.09, 0.09, 0.085, 0.09, 0.085, 0], 8);
    },
    c,
  );
export { tyre } from './mb';
export function teapot(m: MB, x: number, y: number, z: number, c: RGB, s = 1) {
  m.swap(
    [[K.TEAPOT, x, y, z, 0, s * 1.05, s * 1.12, s * 1.05]],
    () => {
      m.mat(L.METAL, c).lathe(
        x,
        y,
        z,
        [
          0.05 * s,
          0,
          0.085 * s,
          0.03 * s,
          0.09 * s,
          0.07 * s,
          0.05 * s,
          0.13 * s,
          0.045 * s,
          0.14 * s,
          0.05 * s,
          0.145 * s,
          0.012,
          0.17 * s,
          0.014,
          0.19 * s,
          0,
          0.195 * s,
        ],
        10,
      );
      m.rod(x + 0.07 * s, y + 0.05 * s, z, x + 0.15 * s, y + 0.13 * s, z, 0.014 * s, 5, 0.008 * s);
      m.rod(x - 0.075 * s, y + 0.1 * s, z, x - 0.13 * s, y + 0.09 * s, z, 0.007, 4);
      m.rod(x - 0.13 * s, y + 0.09 * s, z, x - 0.085 * s, y + 0.04 * s, z, 0.007, 4);
    },
    c,
  );
}
export function cup(m: MB, x: number, y: number, z: number) {
  m.mat(L.PLAIN, [205, 214, 210]).lathe(x, y, z, [0.02, 0, 0.032, 0.03, 0.035, 0.065, 0.031, 0.065, 0.028, 0.03, 0, 0.025], 8);
  m.mat(L.PLAIN, [120, 78, 28]).lathe(x, y + 0.05, z, [0.03, 0, 0, 0.001], 8);
}
export function samovar(m: MB, x: number, y: number, z: number, s = 1) {
  const c: RGB = [112, 90, 58];
  m.mat(L.METAL, c).lathe(
    x,
    y,
    z,
    [0.16, 0, 0.17, 0.03, 0.1, 0.08, 0.1, 0.13, 0.2, 0.22, 0.24, 0.42, 0.22, 0.6, 0.16, 0.68, 0.17, 0.7, 0.08, 0.76, 0.08, 0.98, 0.1, 1.0, 0.07, 1.02].map(
      (v) => v * s,
    ),
    18,
  );
  m.rod(x, y + 0.27 * s, z + 0.2 * s, x, y + 0.27 * s, z + 0.33 * s, 0.018 * s, 6);
  m.rod(x, y + 0.27 * s, z + 0.32 * s, x, y + 0.21 * s, z + 0.33 * s, 0.012 * s, 5);
  m.rod(x, y + 0.27 * s, z + 0.29 * s, x, y + 0.36 * s, z + 0.29 * s, 0.01 * s, 4);
  for (const q of [-1, 1]) m.rod(x + q * 0.23 * s, y + 0.4 * s, z, x + q * 0.31 * s, y + 0.47 * s, z, 0.014 * s, 5);
}
/** Closed fronts with timber leaves instead of a roller shutter: most earth shops, some others. */
const planked = (u: Unit) => (u.s * 37.3) % 1 < (u.style === 0 || u.style === 4 ? 0.75 : 0.25);
export const counter = (m: MB, x0: number, x1: number, z: number, h: number, c: RGB, k: number, glass = false) => {
  m.mat(L.PLANKS, c, k).box(x0, 0, z - 0.45, x1, h, z);
  m.mat(glass ? L.PHONES : L.PLANKS, glass ? [255, 255, 255] : [230, 215, 190], k);
  if (glass) {
    m.face(x0 + 0.04, h * 0.35, x1 - 0.04, h - 0.05, z + 0.004, 0, 1, Math.round((x1 - x0) * 1.2), 0.55);
    m.quad(x0, h + 0.004, z, x1, h + 0.004, z, x1, h + 0.004, z - 0.45, x0, h + 0.004, z - 0.45, 0, 1, 2, 0.6);
  } else m.box(x0 - 0.04, h, z - 0.5, x1 + 0.04, h + 0.04, z + 0.05);
};
/** Skinned sheep hung by the hind legs: neck down, open belly, ribs under the fat. */
export function carcass(m: MB, x: number, y: number, z: number, s: number, r: Rnd) {
  m.push()
    .move(x, y, z)
    .ry((r() - 0.5) * 0.9);
  m.mat(L.MEAT, [255, 236, 226], 0.86 + r() * 0.1).lathe(
    0,
    0,
    0,
    [0.03, 0, 0.055 * s, 0.05, 0.06 * s, 0.16, 0.12 * s, 0.28, 0.145 * s, 0.46, 0.12 * s, 0.64, 0.105 * s, 0.76, 0.12 * s, 0.86, 0.06, 0.95],
    10,
    1,
    0.82,
  );
  for (const q of [-1, 1]) {
    m.rod(q * 0.06, 0.82, 0, q * 0.085, 1.2, 0, 0.062 * s, 6, 0.022);
    m.rod(q * 0.1 * s, 0.32, 0.02, q * 0.13 * s, 0.1, 0.09, 0.03, 5, 0.016);
  }
  m.pop();
}
/** One shoe, heel at the back, toe towards the street. */
const SHOE = [
  [-0.13, 0.026, 0.08],
  [-0.08, 0.036, 0.092],
  [-0.01, 0.034, 0.078],
  [0.06, 0.044, 0.05],
  [0.11, 0.036, 0.034],
  [0.14, 0.012, 0.018],
];
export function shoe(m: MB, x: number, y: number, z: number) {
  for (let i = 0; i < 5; i++) {
    const [a, w0, h0] = SHOE[i],
      [b, w1, h1] = SHOE[i + 1],
      t = 0.55;
    m.tq(x + w0, y, z + a, x + w0 * t, y + h0, z + a, x + w1 * t, y + h1, z + b, x + w1, y, z + b);
    m.tq(x - w1, y, z + b, x - w1 * t, y + h1, z + b, x - w0 * t, y + h0, z + a, x - w0, y, z + a);
    m.tq(x - w1 * t, y + h1, z + b, x + w1 * t, y + h1, z + b, x + w0 * t, y + h0, z + a, x - w0 * t, y + h0, z + a);
  }
  const r = m.r,
    g = m.g,
    b = m.b;
  m.r = 30;
  m.g = 26;
  m.b = 24;
  m.tq(x - 0.014, y + 0.084, z - 0.02, x + 0.014, y + 0.084, z - 0.02, x + 0.013, y + 0.093, z - 0.115, x - 0.013, y + 0.093, z - 0.115);
  m.r = r;
  m.g = g;
  m.b = b;
}
/** Hanging shirt, long shirt or waistcoat on a hanger: folds run down from the shoulders and open towards the hem. */
export function garment(m: MB, x: number, y: number, z: number, r: Rnd) {
  const w = 0.17 + r() * 0.06,
    h = 0.55 + r() * 0.75,
    lean = (r() - 0.5) * 0.08,
    turn = (r() - 0.5) * 0.7,
    fold = 0.012 + r() * 0.018,
    ph = r() * 6,
    n = 7,
    vest = r() < 0.25,
    c: RGB = [m.r, m.g, m.b];
  const tint = (k: number) => {
    m.r = c[0] * k;
    m.g = c[1] * k;
    m.b = c[2] * k;
  };
  m.push().move(x, y, z).ry(turn);
  const L0 = [0, 0.07, 0.45, 1],
    W0 = [0.3, 0.9, 0.86, 1.12];
  const pt = (i: number, j: number, s: number): [number, number, number] => {
    const a = (i / n) * 2 - 1,
      t = L0[j],
      b = Math.sqrt(Math.max(0, 1 - a * a));
    return [
      a * w * W0[j] + lean * t,
      -h * t - (j === 1 ? Math.abs(a) * 0.035 : 0) - (j === 3 ? 0.02 * Math.sin(a * 5 + ph) : 0),
      s * (0.012 + 0.03 * b * Math.min(1, t * 6)) + fold * Math.sin(i * 2.1 + ph) * t * 1.3,
    ];
  };
  for (const s of [1, -1])
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++) {
        const p = pt(i, j + 1, s),
          q = pt(i + 1, j + 1, s),
          u = pt(i + 1, j, s),
          v = pt(i, j, s);
        tint((s > 0 ? 1 : 0.7) * (0.92 + 0.07 * Math.sin(i * 2.1 + ph + 0.9)) * (1 - j * 0.04));
        s > 0 ? m.tq(...p, ...q, ...u, ...v) : m.tq(...q, ...p, ...v, ...u);
      }
  if (!vest)
    for (const s of [-1, 1]) {
      const l = 0.4 + r() * 0.12;
      tint(0.82);
      m.rod(s * w * 0.8, -0.075, 0.005, s * (w * 1.02 + 0.03), -0.09 - l, 0.02, 0.042, 6, 0.05);
    }
  if (r() < 0.45) {
    m.r = Math.min(255, c[0] * 0.6 + 90);
    m.g = Math.min(255, c[1] * 0.6 + 80);
    m.b = Math.min(255, c[2] * 0.6 + 55);
    m.tq(-0.016 + lean * 0.45, -h * 0.45, 0.062, 0.016 + lean * 0.45, -h * 0.45, 0.062, 0.016, -0.04, 0.034, -0.016, -0.04, 0.034);
  }
  m.r = c[0];
  m.g = c[1];
  m.b = c[2];
  m.pop();
}
export const bench = (m: MB, x: number, z: number, l: number, _r: Rnd) => {
  m.mat(L.PLANKS, [215, 190, 155]).box(x, 0.4, z - 0.16, x + l, 0.45, z + 0.16);
  for (const q of [0.12, l - 0.12]) {
    m.box(x + q - 0.03, 0, z - 0.13, x + q + 0.03, 0.4, z - 0.07);
    m.box(x + q - 0.03, 0, z + 0.07, x + q + 0.03, 0.4, z + 0.13);
  }
};
/** What mattresses and cushions are covered with. */
const STUFF: [number, RGB][] = [
  [L.CARPET, [225, 140, 128]],
  [L.KILIM, [255, 246, 236]],
  [L.QUILT, [255, 244, 236]],
  [L.CLOTH, [122, 58, 54]],
  [L.CLOTH, [72, 92, 108]],
  [L.CARPET, [150, 128, 150]],
  [L.CLOTH, [150, 122, 76]],
];
/** Raised platform with carpet, mattresses and cushions. */
export function takht(m: MB, x0: number, z0: number, x1: number, z1: number, h: number, r: Rnd, k = 0.75, back = true) {
  m.mat(L.PLANKS, [200, 175, 140], k).box(x0, 0, z0, x1, h, z1, 63 - 8);
  const n = Math.max(1, Math.round((x1 - x0) / 2.1));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n + 0.05,
      b = x0 + ((x1 - x0) * (i + 1)) / n - 0.05;
    const zb = back ? z0 + 0.66 : z0 + 0.05,
      zf = z1 - 0.05;
    m.swap([[K.RUG, (a + b) / 2, h - 0.002, (zb + zf) / 2, 1.5708, (zf - zb) / 1.412, 1, (b - a) / 2.24]], () => {
      m.mat(L.CARPET, [255, 250, 245], k + 0.15).box(a, h, z0 + 0.05, b, h + 0.015, z1 - 0.05, 51);
      m.quad(a, h + 0.016, z1 - 0.05, b, h + 0.016, z1 - 0.05, b, h + 0.016, z0 + 0.05, a, h + 0.016, z0 + 0.05);
    });
  }
  if (back) {
    /* mattresses of one or two metres and cushions that no two makers sewed alike */ for (let x = x0 + 0.06; x < x1 - 0.5;) {
      const l = Math.min(1.5 + r() * 0.6, x1 - 0.06 - x),
        t = pick(r, STUFF);
      m.mat(t[0], t[1], k).box(x, h + 0.016, z0 + 0.04 + r() * 0.04, x + l - 0.03, h + 0.1 + r() * 0.05, z0 + 0.66 + r() * 0.08);
      x += l;
    }
    for (let x = x0 + 0.4 + r() * 0.3; x < x1 - 0.35; x += 0.72 + r() * 0.65) {
      const t = pick(r, STUFF),
        a = 0.24 + r() * 0.1,
        y = 0.28 + r() * 0.12;
      m.push()
        .move(x, h + 0.12, z0 + 0.14 + r() * 0.05)
        .ry((r() - 0.5) * 0.35)
        .rx(-0.12 - r() * 0.14)
        .rz((r() - 0.5) * 0.12);
      m.mat(t[0], t[1], k).box(-a, 0, -0.07, a, y, 0.07, 63);
      m.box(-a * 0.8, 0.05, 0.07, a * 0.8, y - 0.05, 0.1, 63 - 32);
      m.pop();
    }
  }
}
export const frameOf = (u: Unit): [number, number, number, number, number] => [u.x, u.fy, u.z, u.ax, u.az];
/** What hangs in the opening or right before it goes in when the shop closes, or it would stick through the shutter. */
export const hung = (m: MB, u: Unit, a: number[], oh: number) =>
  m.takeIn(a, u.no!, frameOf(u), (lo, hi) => (lo[1] > 0.85 && hi[1] < oh + 0.03 && hi[2] > -0.01 && hi[2] < 0.75 ? hi[2] + 0.06 : 0));
/** Doors that stand open fold back to the front. */
const folded = (m: MB, u: Unit, a: number[]) => m.takeIn(a, u.no!, frameOf(u), (_lo, hi) => (hi[2] > 0.1 ? 0.1 : 0), true);
/** Cheap open front: folded leaves, a shallow dark room with one wall of shelves, a plank counter and goods on the step. */
function lite(m: MB, u: Unit, r: Rnd, oh: number, ac: RGB) {
  const w = u.w,
    D = -1.7,
    a = 0.2,
    b = w - 0.2,
    dark: RGB = [150, 142, 128];
  m.cast = 0;
  m.glow = 200;
  m.mat(L.PLASTER, [205, 200, 186], 0.72).tq(a, 0, -0.3, a, 0, D, a, oh, D, a, oh, -0.3);
  m.tq(b, 0, D, b, 0, -0.3, b, oh, -0.3, b, oh, D);
  m.mat(L.PLANKS, dark, 0.42).tq(a, oh, D, b, oh, D, b, oh, -0.3, a, oh, -0.3);
  m.mat(L.CONCRETE, dark, 0.85).tq(a, 0.004, -0.3, b, 0.004, -0.3, b, 0.004, D, a, 0.004, D);
  m.mat(L.PLASTER, [190, 180, 160], 0.5).face(a, 0, b, oh, D, 0, 0, 2, 1);
  m.glow = 170;
  {
    const a = m.here();
    trade(m, u, r, w, -D, true);
    hung(m, u, a, oh);
    if (u.no !== undefined) goodsCover(m, u, a, 0.9, u.no);
  }
  const open = m.here();
  if ((u.s * 133) % 1 < 0.3) {
    halfShutter(m, w, oh - 0.35 - r() * 0.7, oh, ac);
    m.cast = 2;
    return;
  }
  m.cast = 1;
  const l = (b - a) / 4,
    lv = leaves(u)!;
  m.mat(L.DOORMETAL, ac).glow = 40;
  for (const [x, s] of [
    [a, 1],
    [b, -1],
  ]) {
    m.push()
      .move(x, 0, 0.02)
      .ry(-s * (r(), lv[+(s < 0)]));
    s > 0 ? m.ubox(0, 0.03, -0.02, l, oh, 0.02, 63) : m.ubox(-l, 0.03, -0.02, 0, oh, 0.02, 63);
    m.pop();
  }
  folded(m, u, open);
  m.glow = 0;
  m.cast = 2;
}
/** The roof of a bay as roofStuff wants it. */
function roofOf(u: Unit) {
  const cor = [
    [0, 0],
    [u.w, 0],
    [u.w, -u.d],
    [0, -u.d],
  ].flatMap(([x, z]) => [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z]);
  return [
    { cx: (cor[0] + cor[4]) / 2, cz: (cor[1] + cor[5]) / 2, p: cor, s: u.s, y: u.fy, h: u.top - u.fy, k: 'x' },
    { top: u.top - 0.32, mud: u.style === 0 || u.d < 5.7 },
  ] as const;
}
/** Trades and colliders of the shops, as soon as the town is laid out (the worker packs the colliders after this). */
const layRun = Town.prototype.run;
Town.prototype.run = function (this: Town) {
  const o = layRun.call(this);
  shopPlan(this);
  return o;
};
export function shopFlues(L: Unit[], out: number[]) {
  for (const u of L)
    if (u.s < 0.42) {
      const [A, B] = roofOf(u),
        f = flue(A, B);
      if (f) out.push(f[0], f[1] + PIPE, f[2]);
    }
}
/** Step before the walkway; all shapes stay inside the box that layout.ts makes solid. */
function stepUp(m: MB, u: Unit, lo: number) {
  const w = u.w,
    a = w * 0.3,
    b = w * 0.75,
    q = (u.s * 317) % 1,
    e = 1 | 2 | 4 | 16;
  if (q < 0.28) m.mat(L.CONCRETE, [214, 200, 178], 0.8).box(a, lo, 2.05, b, -0.17, 2.4, e);
  else if (q < 0.5) {
    m.mat(L.MUD, [226, 208, 182], 0.82).box(a, lo, 2.05, b, -0.2, 2.38, e);
    m.mat(L.PLANKS, [170, 150, 124], 0.8).box(a, -0.2, 2.07, b, -0.165, 2.4, 63 - 8);
  } else {
    let x = a,
      i = 0;
    while (x < b - 0.1) {
      const l = Math.min(b - x, 0.3 + ((u.s * (97 + i * 31)) % 1) * 0.45),
        k = 0.6 + ((u.s * (53 + i * 17)) % 1) * 0.22;
      m.mat(L.STONE, [226, 210, 186], k).box(
        x + 0.012,
        lo,
        2.05,
        x + l - 0.012,
        -0.17 - ((i * 0.37 + u.s) % 1) * 0.05,
        2.31 + ((i * 0.61 + u.s) % 1) * 0.09,
        e,
      );
      x += l;
      i++;
    }
  }
}
/** Paved walk from the step to the kerb of the road, on the ground as it lies. */
export function pavement(m: MB, u: Unit, T: Town, lod: number, from = 2.04) {
  const R = Math.min(u.walk! - 0.35, 9),
    n = lod ? 1 : 3,
    y = (x: number, z: number) => T.height(...Town.pt(u, x, z)) - u.fy + 0.05;
  if (R < from + 0.56 || (T.tops && topAt(T.tops, ...Town.pt(u, u.w / 2, from + 0.5)) !== null)) return;
  m.weather();
  m.cast = 0;
  m.mat(L.CONCRETE, [226, 216, 200], 0.86 + u.s * 0.1);
  for (let i = 0; i < n; i++) {
    const a = from + ((R - from) * i) / n,
      b = from + ((R - from) * (i + 1)) / n;
    m.tq(0, y(0, b), b, u.w, y(u.w, b), b, u.w, y(u.w, a), a, 0, y(0, a), a);
  }
  const k = Math.max(y(0, R), y(u.w, R));
  m.mat(L.CONCRETE, [240, 232, 218]).box(0, k - 0.5, R, u.w, k + 0.07, R + 0.2, lod ? 4 | 16 : 1 | 2 | 4 | 16);
  m.cast = 2;
}
/** Part of the shops with a name board on the band or over the arch, and where it hangs. */
const SIGNED = 0.62,
  signAt = (u: Unit, oh: number): [number, number] => (u.face === 1 ? [oh + 0.2, BAND + 0.06] : [u.h1 + 0.2, OUT + 0.07]);
export function unit(m: MB, u: Unit, T: Town, lod: number) {
  if (u.biz) return cityUnit(m, u, T, lod);
  const w = u.w,
    S = WALLS[u.style],
    c = S.c[Math.min(S.c.length - 1, (u.tint * S.c.length) | 0)],
    ac = METALS[(u.accent * METALS.length) | 0],
    fr = FRAMES[(u.accent * FRAMES.length) | 0],
    r = rng(u.s * 0.93 + 0.03);
  m.frame(u.x, u.fy, u.z, u.ax, u.az);
  m.seed = shopSeed(hoursOf(u)[1], u.s);
  m.weather();
  const lo = u.lo - u.fy,
    top = u.top - u.fy,
    oh = Math.min(2.55, u.h1 - 0.7),
    P = { frame: fr, win: u.style === 0 || u.style === 4 ? (L.WINWOOD as number) : L.WINALU, door: L.DOORMETAL, dtint: ac, mud: false };
  const wl = (k = 1) => m.mat(S.l, c, k).weather(u.gy, u.top);
  const ops: Op[] = [{ x0: 0.2, x1: w - 0.2, y0: 0, y1: oh, t: 'o', lit: 0 }];
  const bay = u.two && (u.accent * 37.1 + u.tint * 11.3) % 1 < 0.42;
  /* glazed all along the upper floor, or single windows */ if (bay) {
    const n = Math.max(3, Math.round((w - 0.5) / 0.72)),
      ww = (w - 0.5) / n,
      lit = r() < 0.4 ? 120 + r() * 130 : 0;
    for (let i = 0; i < n; i++)
      ops.push({ x0: 0.25 + i * ww + 0.02, x1: 0.25 + (i + 1) * ww - 0.02, y0: u.h1 + 0.72, y1: u.h1 + 2.42, t: 'w', lit, win: L.WINCASE });
  } else if (u.two) {
    const n = w > 4 ? 2 : r() < 0.5 ? 1 : 2,
      k = 0.85 + ((u.tint * 53) % 1) * 0.3,
      ww = (n === 2 ? 1.05 : 1.7) * k;
    for (let i = 0; i < n; i++) {
      const q = (w * (i + 0.5)) / n;
      ops.push({ x0: q - ww / 2, x1: q + ww / 2, y0: u.h1 + 0.85 + (1 - k) * 0.4, y1: u.h1 + 2.3, t: 'w', lit: r() < 0.5 ? 120 + r() * 130 : 0 });
    }
  }
  const arch = u.face === 2,
    F = faceOf(u);
  /* where the upper front stands */ if (arch) ops.length = 1;
  const up = arch && u.two ? upper(u, () => ((u.s * 61.7) % 1 < 0.45 ? 120 + ((u.s * 311) % 1) * 130 : 0)) : [],
    wt = arch ? u.h1 : top; /* the wall at the shop ends under the walk's ceiling */
  if (lod === 2) {
    if (u.of) return;
    if (arch) {
      arches(m, u, lo, up, 2);
      m.mat(L.PLANKS, [70, 58, 48]).tq(0, 0, 0.6, w, 0, 0.6, w, u.h1, 0.6, 0, u.h1, 0.6);
    }
    wl();
    m.box(0, lo, -u.d, w, top, 0, 51);
    m.weather();
    if (u.face === 1) awning(m, u, oh, 2);
    m.mat(L.ROOF).box(0, top - 0.01, -u.d, w, top, F, 4);
    return;
  }
  const side = (x: number, s: number) => {
    wl(0.96);
    s < 0 ? m.tq(x, lo, -u.d, x, lo, 0, x, top, 0, x, top, -u.d) : m.tq(x, lo, 0, x, lo, -u.d, x, top, -u.d, x, top, 0);
  };
  const own = !u.of;
  /* else its walls and roof are the house's */ if (lod === 1) {
    if (own) {
      wl();
      wallGrid(m, w, lo, wt, ops, 1e3, 1e3, () => 0);
      if (arch) arches(m, u, lo, up, 1);
    }
    m.cast = 0;
    for (const o of ops) fill(m, o, P, 0.02, 1);
    m.weather();
    if (u.open) {
      m.glow = 150;
      const l =
        u.trade === 'carpet'
          ? L.CARPET
          : u.trade === 'cloth' || u.trade === 'tailor'
            ? L.FABRIC
            : u.trade === 'flour'
              ? L.SACK
              : u.trade === 'greens'
                ? L.REDFRUIT
                : L.PACKS;
      m.mat(l, [255, 255, 255], 0.42).face(0.2, 0, w - 0.2, oh, -0.5, 0, 1, 2, 0);
      m.mat(L.PLANKS, [60, 50, 42]);
      m.quad(0.2, oh, -0.5, w - 0.2, oh, -0.5, w - 0.2, oh, 0, 0.2, oh, 0);
      m.glow = 0;
    } else {
      m.mat(planked(u) ? L.PLANKS : L.SHUTTER, ac);
      m.tq(0.2, 0, -0.1, w - 0.2, 0, -0.1, w - 0.2, oh, -0.1, 0.2, oh, -0.1);
    }
    m.cast = 2;
    if (own) {
      side(0, -1);
      side(w, 1);
      wl();
      m.tq(w, lo, -u.d, 0, lo, -u.d, 0, top, -u.d, w, top, -u.d);
      m.weather();
      m.mat(L.ROOF);
      m.box(0, top - 0.02, -u.d, w, top, F, 4);
    } else pavement(m, u, T, 1);
    m.mat(L.CONCRETE).box(0, lo, 0, w, 0, 2, 1 | 2 | 4 | 16);
    const g = m.glow;
    const cc = u.sign % SIGN_COLS,
      rr = (u.sign / SIGN_COLS) | 0;
    m.mat(L.SIGN).glow = 60;
    m.cast = 0;
    const [sy1, sz1] = u.face ? signAt(u, oh) : [oh + 0.08, 0.1];
    if (!u.face || (u.s * 83.9) % 1 < SIGNED) m.face(0.15, sy1, w - 0.15, sy1 + 0.6, sz1, cc / 4, (rr + 1) / SIGN_ROWS, (cc + 1) / 4, rr / SIGN_ROWS);
    m.glow = g;
    m.cast = 2;
    awning(m, u, oh, 1);
    return;
  }
  // full detail
  wl();
  const dp = 0.3;
  if (own) {
    wallGrid(m, w, lo, wt, ops, 1.8, 1.4, () => 0);
    if (arch) arches(m, u, lo, up, 0);
  }
  for (const o of ops) {
    wl(0.92);
    m.cast = 0;
    reveal(m, o, o.t === 'o' ? dp : 0.14, () => 0);
    m.weather();
    fill(m, o, P, 0.14, 0, 0, 2);
    m.cast = 2;
  }
  if (S.dado && own) {
    m.mat(L.PLAIN, ac, 0.9);
    for (const x of [0, w - 0.2]) m.box(x + 0.001, 0, 0, x + 0.199, 1.05, 0.012, 16);
  }
  if (own) {
    side(0, -1);
    side(w, 1);
    m.mat(S.l === L.PLASTER ? L.BRICKMUD : S.l, S.l === L.PLASTER ? undefined : c).weather(u.gy, u.top);
    const bw: Op[] = r() < 0.6 && u.fy - u.lo < 2 ? [{ x0: w / 2 - 0.4, x1: w / 2 + 0.4, y0: 1.5, y1: 2.2, t: 'w', lit: r() < 0.5 ? 170 : 0 }] : [];
    if (u.back) bw.splice(0, 9, backWindow(w));
    m.push().move(w, 0, -u.d).ry(Math.PI);
    wallGrid(m, w, lo, top, bw, 9, 9, () => 0);
    m.weather();
    if (!u.back) for (const o of bw) fill(m, o, P, 0.01, 1);
    m.pop();
    m.weather();
    {
      const ry = top - 0.32;
      m.mat(L.ROOF).tq(0, ry, F, w, ry, F, w, ry, -u.d, 0, ry, -u.d);
      wl();
      m.weather();
      m.box(0, ry, F - 0.2, w, top, F - 0.19, 32);
      m.mat(u.style === 0 || u.style === 4 ? L.ROOF : L.CONCRETE).box(-0.01, top, F - 0.24, w + 0.01, top + 0.07, F + 0.07);
      if (u.two && !arch) {
        m.box(0, u.h1 - 0.02, 0, w, u.h1 + 0.12, 0.1, 4 | 8 | 16);
      }
      if (u.s < 0.42) {
        const f = [...m.f] as typeof m.f,
          [A, B] = roofOf(u);
        roofStuff(m, A, B, 0);
        m.f = f;
      }
    }
  } else pavement(m, u, T, 0);
  if (u.two && !arch && u.accent > 0.55) {
    const y = u.h1 + 0.02;
    m.mat(L.CONCRETE).box(0, y - 0.14, 0, w, y, 1.05);
    m.mat(L.METAL, hex(0x3d7f5a));
    m.box(0, y + 0.95, 0.98, w, y + 1, 1.03);
    m.box(0, y + 0.1, 0.99, w, y + 0.13, 1.02);
    for (let x = 0.08; x < w; x += 0.17) m.box(x - 0.008, y, 0.997, x + 0.008, y + 0.95, 1.013, 51);
  }
  if (own) {
    // what lies along the parapet: brushwood, poles, old tarpaulin, tyres
    const q = rng((u.s * 41.3) % 1),
      g = m.glow;
    m.glow = 0;
    m.cast = 1;
    if (q() < 0.42) {
      const l = Math.min(w - 0.5, 1 + q() * 1.6),
        x = 0.25 + q() * (w - 0.5 - l),
        y = top + 0.05,
        k = q(),
        z = F - 0.18;
      if (k < 0.42) {
        for (let i = 0; i < 3; i++) {
          const a = x + (l * i) / 3;
          m.mat(k < 0.2 ? L.STRAW : L.BRUSH, [212, 194, 160], 0.85 + q() * 0.15).rod(
            a - 0.1,
            y + 0.06,
            z + q() * 0.12,
            a + l / 3 + 0.12,
            y + 0.05 + q() * 0.08,
            z - q() * 0.12,
            0.09 + q() * 0.05,
            6,
            0.07 + q() * 0.06,
          );
        }
        for (let i = 0; i < 14; i++) {
          const a = x + q() * l;
          m.mat(L.WOOD, [186, 164, 134]).rod(a, y + 0.06, z, a + (q() - 0.5) * 0.7, y + 0.1 + q() * 0.26, z + (q() - 0.35) * 0.5, 0.009, 3, 0.003);
        }
      } else if (k < 0.66)
        for (let i = 0; i < 4; i++)
          m.mat(L.WOOD, [206, 188, 160], 0.8 + q() * 0.2).rod(
            x + q() * 0.3,
            y + 0.05 + (i > 2 ? 0.09 : 0),
            z - 0.14 + (i % 3) * 0.1,
            x + l + q() * 0.5,
            y + 0.05 + (i > 2 ? 0.09 : 0),
            z - 0.16 + (i % 3) * 0.11,
            0.045,
            6,
            0.036,
            true,
          );
      else if (k < 0.84) {
        m.mat(
          L.CLOTH,
          pick(q, [
            [106, 118, 128],
            [150, 132, 104],
            [92, 110, 92],
          ] as RGB[]),
        );
        mound(m, x + l / 2, y - 0.03, z - 0.1, l / 2, 0.24, 0.24, 2, 0.9, u.s * 90, 14, 4);
      } else for (let i = 0; i < 2; i++) tyre(m, x + 0.3 + i * 0.1, y + i * 0.17, z - 0.12, 0.29, true);
    }
    m.glow = g;
    m.cast = 2;
  }
  // walkway, step, gutter kerb
  m.mat(r() < 0.6 ? L.CONCRETE : L.STONE, [250, 230, 202], 0.95).weather(u.gy - 0.5, 1e9);
  m.box(0, lo, 0, w, 0, 2.05, 1 | 2 | 16);
  m.glow = u.open ? 70 : 0;
  {
    const k = 1 / TILE[m.layer];
    m.quad(0, 0, 2.05, w, 0, 2.05, w, 0, -0.3, 0, 0, -0.3, u.x * k, 0, (u.x + w) * k, 2.35 * k);
  }
  m.glow = 0;
  m.weather();
  if (u.fy - T.height(u.x - u.az * 2.3 + u.ax * w * 0.5, u.z + u.ax * 2.3 + u.az * w * 0.5) > 0.32) stepUp(m, u, lo);
  if (u.open && u.lite) lite(m, u, r, oh, ac);
  else if (u.open) {
    const di = Math.min(u.d - 0.4, 4),
      H = u.h1 - 0.42;
    m.glow = 200;
    const iw: [number, RGB] =
      u.style === 0 || u.style === 4
        ? [L.MUD, [235, 225, 205]]
        : [
            L.PLASTER,
            pick(r, [
              [205, 215, 205],
              [190, 210, 220],
              [225, 215, 190],
            ] as RGB[]),
          ];
    const v4 = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      x3: number,
      y3: number,
      z3: number,
      ka: number,
      kb: number,
    ) => {
      const b = m.vn;
      m.tq(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
      for (let i = 0; i < 4; i++) {
        const k = i === 1 || i === 2 ? kb : ka;
        for (let q = 0; q < 3; q++) m.c[(b + i) * 4 + q] *= k;
      }
    };
    m.mat(iw[0], iw[1]);
    v4(0.2, 0, -dp, 0.2, 0, -di, 0.2, H, -di, 0.2, H, -dp, 0.8, 0.42);
    v4(w - 0.2, 0, -di, w - 0.2, 0, -dp, w - 0.2, H, -dp, w - 0.2, H, -di, 0.42, 0.8);
    m.mat(iw[0], iw[1], 0.42);
    if (u.back) backWall(m, w, H, u.back);
    else m.tq(0.2, 0, -di, w - 0.2, 0, -di, w - 0.2, H, -di, 0.2, H, -di);
    m.mat(u.trade === 'tea' || u.trade === 'tailor' || u.trade === 'carpet' ? L.CARPET : L.CONCRETE, [200, 190, 175], 0.55).tq(
      0.2,
      0.004,
      -dp,
      w - 0.2,
      0.004,
      -dp,
      w - 0.2,
      0.004,
      -di,
      0.2,
      0.004,
      -di,
    );
    m.mat(L.PLANKS, [170, 150, 125], 0.36).tq(0.2, H, -di, w - 0.2, H, -di, w - 0.2, H, -dp, 0.2, H, -dp);
    m.mat(L.WOOD, [220, 200, 170], 0.42);
    for (let z = -0.6; z > -di; z -= 0.55) m.rod(0.2, H - 0.05, z, w - 0.2, H - 0.05, z, 0.055, 5);
    m.glow = 190;
    m.cast = 0;
    m.weather(u.fy - 0.5, 1e9);
    {
      const a = m.here();
      trade(m, u, r, w, di, false);
      hung(m, u, a, oh);
      goodsCover(m, u, a);
    }
    m.weather();
    m.cast = 2;
    bulb(m, w / 2, H - 0.45, -1.3, 0.4);
    m.glow = 0;
    if (u.back) {
      const a = m.here();
      backRoom(m, u, rng(u.s * 0.71 + 0.13), fr);
      goodsCover(m, u, a);
    }
    const lv = leaves(u),
      open = m.here();
    if (glassy(u)) glassFront(m, u, oh, ac);
    else if ((r() < 0.55 && (r(), r()), lv))
      for (const [x, s] of [
        [0.2, 1],
        [w - 0.2, -1],
      ]) {
        m.push()
          .move(x, 0, 0.01)
          .ry(-s * lv[+(s < 0)]);
        const l = (w - 0.4) / 4;
        m.glow = 40;
        if ((u.s * 173) % 1 < 0.4) {
          const c = BARS[(((u.s * 1931) % 1) * BARS.length) | 0];
          s > 0 ? grille(m, 0, 0.03, l, oh, 0, c) : grille(m, -l, 0.03, 0, oh, 0, c);
          m.mat(L.DOORMETAL, c);
          s > 0 ? m.box(0, 0.03, -0.015, l, 0.6, 0.015, 63) : m.box(-l, 0.03, -0.015, 0, 0.6, 0.015, 63);
        } else {
          m.mat(L.DOORMETAL, ac);
          s > 0 ? m.ubox(0, 0.03, -0.02, l, oh, 0.02, 63) : m.ubox(-l, 0.03, -0.02, 0, oh, 0.02, 63);
        }
        m.pop();
      }
    else {
      m.mat(L.SHUTTER, ac, 0.85)
        .push()
        .move(0.2, oh - 0.02, -0.18)
        .rz(-1.5708);
      m.lathe(0, 0, 0, [0.16, 0, 0.16, w - 0.4], 10);
      m.pop();
      m.mat(L.SHUTTER, ac).tq(0.2, oh - 0.3, -0.06, w - 0.2, oh - 0.3, -0.06, w - 0.2, oh, -0.06, 0.2, oh, -0.06);
    }
    if (glassy(u) || lv) folded(m, u, open);
    m.glow = 0;
  } else if (planked(u)) {
    // timber leaves with ledges, a bar and a padlock
    const n = Math.max(3, Math.round((w - 0.4) / 0.75)),
      l = (w - 0.4) / n;
    for (let i = 0; i < n; i++) {
      const x = 0.2 + i * l;
      m.mat(L.PLANKS, ac, 0.86 + r() * 0.18).box(x + 0.012, 0.03, -0.16, x + l - 0.012, oh, -0.12, 59);
      for (const y of [0.35, oh / 2, oh - 0.35]) m.box(x + 0.05, y - 0.05, -0.12, x + l - 0.05, y + 0.05, -0.095, 63 - 32);
    }
    m.mat(L.METAL, [96, 94, 92]).box(0.3, 1.12, -0.095, w - 0.3, 1.17, -0.075);
    m.box(w / 2 - 0.05, 1.0, -0.09, w / 2 + 0.05, 1.12, -0.045);
    m.mat(L.PLAIN, [24, 20, 18]).tq(0.2, 0, -0.17, w - 0.2, 0, -0.17, w - 0.2, oh, -0.17, 0.2, oh, -0.17);
  } else {
    m.mat(L.SHUTTER, ac);
    m.tq(0.2, 0, -0.12, w - 0.2, 0, -0.12, w - 0.2, oh, -0.12, 0.2, oh, -0.12);
    m.mat(L.METAL, [150, 150, 148]).box(0.2, 0, -0.12, w - 0.2, 0.08, -0.08);
    m.box(w / 2 - 0.05, 0.05, -0.1, w / 2 + 0.05, 0.16, -0.04);
  }
  m.mat(u.style === 0 || u.style === 4 ? L.WOOD : L.CONCRETE).box(0.05, oh, 0, w - 0.05, oh + 0.13, 0.07);
  const sh = 0.6 + r() * 0.12,
    sy = oh + 0.18,
    sx = r() * 0.25 + 0.12,
    [fy, fz] = u.face ? signAt(u, oh) : [sy, 0.12];
  m.push()
    .move(0, fy, fz)
    .rx(0.06 + r() * 0.09)
    .rz((r() - 0.5) * 0.028);
  {
    const q = (u.s * 83.9) % 1,
      W = w - sx * 1.8,
      wd = q < 0.4 ? W : q < 0.75 ? Math.min(W, 1.7 + q * 1.4) : Math.min(W, 1.35 + q),
      h = q < 0.4 ? sh : wd * (0.24 + ((u.s * 131) % 1) * 0.1),
      x = sx + (W - wd) * ((u.s * 167) % 1);
    /* painted over the whole front, or a small board to one side */ if (!u.face || (u.s * 83.9) % 1 < SIGNED)
      signBoard(m, u.sign, x, 0, x + wd, Math.min(h, u.face ? 0.62 : u.h1 + 0.35 - sy), 0, r() < 0.5 ? ac : [150, 145, 138], u.open ? 90 : 0);
  }
  m.pop();
  if (u.upSign >= 0) {
    m.push().move(0, arch ? top - 0.5 : u.h1 + 0.1, F + 0.14);
    signBoard(m, u.upSign, 0.3, 0, w - 0.3, 0.62, 0, [120, 116, 110], u.open ? 70 : 0);
    m.pop();
  }
  if (r() < 0.3 && !u.face) {
    /* it hangs above the boards, so that it hides no name of a neighbour */ m.push()
      .move(w - 0.1, sy + sh + 0.12, 0.1)
      .ry(1.5708);
    signBoard(m, u.sign, -0.95, 0, -0.1, 0.36, 0.02, ac, 60);
    m.push().ry(Math.PI);
    signBoard(m, u.sign, 0.1, 0, 0.95, 0.36, 0.05, ac, 60);
    m.pop();
    m.mat(L.METAL, [120, 118, 112]).rod(0, 0.4, 0, -1, 0.4, 0, 0.014, 5);
    m.pop();
  }
  {
    const a = m.here();
    trim(m, u, r, oh, top);
    if (u.open) hung(m, u, a, oh);
  }
  awning(m, u, oh, 0);
  {
    const a = m.here();
    spill(m, u, oh);
    if (u.open) goodsCover(m, u, a, 2.2, u.no);
    if (u.open) m.takeIn(a, u.no!, frameOf(u), (_lo, hi) => hi[2] + 0.25); /* goods on the walk go in for the night */
  }
  {
    const a = m.here();
    {
      /* hangs under the roof over the walk, or at the wall where there is none */ const x = w * (0.35 + r() * 0.3),
        roof = kindOf(u) !== 5,
        top = roof ? roofline(u, oh).at(x, 0.9) - (kindOf(u) === 4 ? 0.3 : 0.1) : oh;
      if (u.open) bulb(m, x, top - 0.2, roof ? 0.9 : 0.14, 0.2);
    }
    if (u.open) m.takeIn(a, u.no!, frameOf(u), () => 1.2);
  }
  if (benched(u)) {
    m.glow = 60;
    for (let i = 0; i < 3; i++) item(m, 'none', 0, 0, 0, 0, r);
    m.f = [u.x, u.fy, u.z, u.ax, 0, u.az, 0, 1, 0, -u.az, 0, u.ax];
    bench(m, 0.3, 1.75, 1.2, r);
    m.glow = 0;
  }
}
