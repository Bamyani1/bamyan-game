/** Inside of a tea house: a long carpeted platform at the back, the hearth where the pots stand in hot ash, shelves of pots, a stove. x runs along the front, z 0 is the front wall, inside is negative. */
import { K, L, noise3, pick, type MB, type RGB, type Rnd } from '../mb';
import { bench } from '../shop';
import { TABLES } from './solids';
import { teapot } from '../yards/wares';
import { WINE, glass, kettle, naan, pad, rug, stove, tea, thermos, toshak } from './furn';
export interface Plan {
  /** where the stove stands along the front, none without it */ pipe?: number;
  /** depth of the platform and its height */ deep?: number;
  high?: number;
  /** the hearth: from the right wall, z of its near and far end */ hz?: [number, number];
}
const ENAMEL: RGB[] = [
  [86, 140, 150],
  [190, 146, 72],
  [150, 62, 55],
  [70, 96, 132],
  [206, 202, 190],
  [92, 126, 88],
];
/** Wooden platform with a low rail at both ends, rugs of every kind over straw mats, mattresses along the wall and tea on cloths. */
function platform(m: MB, x0: number, z0: number, x1: number, z1: number, y: number, r: Rnd) {
  const w = x1 - x0,
    d = z1 - z0;
  m.mat(L.PLANKS, [150, 120, 88]).box(x0, 0, z1 - 0.05, x1, y - 0.05, z1, 16);
  m.mat(L.PLANKS, [96, 142, 150]).box(x0, y - 0.07, z1 - 0.07, x1, y, z1 + 0.015, 63 - 32);
  for (let x = x0 + 0.02; x < x1; x += (w - 0.04) / Math.round(w / 1.5) - 0.0001) m.box(x - 0.035, 0, z1 - 0.04, x + 0.035, y - 0.06, z1 + 0.012, 1 | 2 | 16);
  m.push().move(0, y, 0);
  m.mat(L.STRAW, [214, 194, 158]).tq(x0, 0.002, z1 - 0.05, x1, 0.002, z1 - 0.05, x1, 0.002, z0, x0, 0.002, z0);
  const n = Math.max(1, Math.round(w / 2.25)),
    kinds: [number, RGB][] = [
      [L.CARPET, [255, 246, 240]],
      [L.STRIPE, [226, 210, 200]],
      [L.CARPET, [214, 196, 206]],
      [L.KILIM, [214, 204, 196]],
      [L.CARPET, [250, 224, 190]],
      [L.STRIPE, [206, 196, 206]],
    ];
  let yy = 0.004;
  const s = (r() * 6) | 0;
  for (let i = 0; i < n; i++) {
    const t = kinds[(i + s) % 6],
      c = x0 + (w * (i + 0.5)) / n;
    yy += 0.0015;
    rug(m, t[0], t[1], c, yy + (i & 1) * 0.004, z1 - 0.1 - (d - 0.75) / 2, d - 0.8, w / n + 0.06, Math.PI / 2 + (r() - 0.5) * 0.05);
  }
  m.push().move(x0, 0.012, z0 + 0.01);
  const T = 3;
  let a = 0.06;
  for (let i = 0; a < w - 0.8; i++) {
    const l = Math.min(w - 0.06 - a, 1.8 * (i % T === 1 ? 2 : 1.6));
    toshak(m, a, a + l, WINE[(i * 2 + s) % 6], r);
    a += l + 0.03;
  }
  m.pop();
  const k = Math.max(1, Math.floor(w / 3.6));
  for (let i = 0; i < k; i++) tea(m, x0 + (w * (i + 0.5)) / k + (r() - 0.5) * 0.5, z0 + 1.62 + r() * 0.2, r, 0.022, (r() - 0.5) * 0.16);
  thermos(m, x0 + w * 0.5 + 0.2, 0.02, z0 + 1.25, 1);
  m.pop();
  // shoes left at the edge
  for (let i = 0; i < Math.round(w * 0.8); i++) {
    const x = x0 + 0.5 + r() * (w - 1),
      z = z1 + 0.2 + r() * 0.16,
      t = (r() - 0.5) * 0.7,
      c = pick(r, [
        [54, 42, 34],
        [36, 34, 34],
        [112, 80, 54],
        [70, 66, 60],
      ] as RGB[]);
    for (const u of [-0.06, 0.06]) {
      m.push()
        .move(x, 0.005, z)
        .ry(t)
        .move(u, 0, (r() - 0.5) * 0.05);
      m.mat(L.PLAIN, c).lathe(0, 0, 0, [0.04, 0, 0.046, 0.012, 0.044, 0.035, 0.03, 0.055, 0, 0.05], 11, 0.85, 2.5);
      m.pop();
    }
  }
}
/** Block of clay with tiles on its face and a trough of glowing ash; rows of pots stand in it, a samovar at the end. Local: along x from 0 to l, z 0 to 1, the front looks to +z. */
function hearth(m: MB, l: number, d: number, y: number, r: Rnd) {
  m.mat(L.PLASTER, [232, 226, 214]).box(0, 0, 0, l, y, d, 1 | 2 | 4 | 16);
  const n = Math.round(l / 0.2),
    t = l / n;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < n; i++)
      m.mat(L.PLAIN, (i + j) % 2 ? [206, 212, 210] : [70, 116, 136], 0.92 + r() * 0.1).box(
        i * t + 0.006,
        0.02 + j * (y / 4),
        d,
        (i + 1) * t - 0.006,
        0.02 + (j + 1) * (y / 4) - 0.012,
        d + 0.008,
        16 | 4,
      );
  m.mat(L.CONCRETE, [214, 206, 192]).box(-0.02, y, -0.01, l + 0.02, y + 0.03, d + 0.03, 63 - 8);
  const a = 0.08,
    b = l - 0.62,
    z0 = 0.12,
    z1 = d - 0.14;
  m.mat(L.METAL, [96, 90, 84]);
  for (const [p, q, u, v] of [
    [a, z0, b, z0 + 0.02],
    [a, z1 - 0.02, b, z1],
    [a, z0, a + 0.02, z1],
    [b - 0.02, z0, b, z1],
  ])
    m.box(p, y + 0.03, q, u, y + 0.1, v, 31);
  m.mat(L.ROOF, [176, 170, 164], 0.9).tq(a, y + 0.075, z1, b, y + 0.075, z1, b, y + 0.075, z0, a, y + 0.075, z0);
  const g = m.glow;
  for (let i = 0; i < 26; i++) {
    const x = a + 0.05 + r() * (b - a - 0.1),
      z = z0 + 0.04 + r() * (z1 - z0 - 0.08);
    m.mat(L.EMIT, [255, 92, 26]).glow = 30 + r() * 40;
    m.lathe(x, y + 0.074, z, [0.022 + r() * 0.02, 0, 0, 0.01], 6);
  }
  m.glow = g;
  const nx = Math.max(3, Math.floor((b - a - 0.1) / 0.185)),
    nz = Math.max(2, Math.floor((z1 - z0 - 0.06) / 0.2));
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (r() < 0.12) continue;
      const x = a + 0.13 + i * 0.185 + (r() - 0.5) * 0.03,
        z = z0 + 0.12 + j * 0.2 + (r() - 0.5) * 0.03;
      r() < 0.16 ? kettle(m, x, y + 0.077, z, 0.85, r() * 6) : pot2(m, x, y + 0.077, z, pick(r, ENAMEL), 0.86 + r() * 0.12, r() * 0.9 - 0.45);
    }
  m.swap([[K.SAMOVAR, l - 0.31, y + 0.03, d * 0.45, -0.3, 1.5, 1.5, 1.5]], () => {
    m.mat(L.METAL, [206, 170, 88]).lathe(
      l - 0.31,
      y + 0.03,
      d * 0.45,
      [0.14, 0, 0.16, 0.04, 0.09, 0.1, 0.2, 0.22, 0.2, 0.46, 0.12, 0.52, 0.12, 0.6, 0.05, 0.62, 0.05, 0.72, 0, 0.73],
      16,
    );
  });
  for (let i = 0; i < 6; i++) glass(m, l - 0.5 + (i % 3) * 0.1, y + 0.03, d - 0.1 + ((i / 3) | 0) * 0.075, false);
}
/** Enamel pot turned round, darkened below by the ash. */
function pot2(m: MB, x: number, y: number, z: number, c: RGB, s: number, ry: number) {
  m.push().move(x, y, z).ry(ry);
  teapot(m, 0, 0, 0, c, s);
  m.pop();
}
export function teaRoom(m: MB, w: number, d: number, h: number, r: Rnd, P: Plan) {
  const deep = P.deep ?? 3.15,
    y = P.high ?? 0.4,
    [h0, h1] = P.hz ?? [-3, -4.6],
    B = -d + 0.4;
  platform(m, 0.42, B, w - 0.42, B + deep, y, r);
  // the hearth in the corner by the right wall, shelves of pots over it, soot above
  m.push()
    .move(w - 0.42, 0, h1)
    .ry(-Math.PI / 2);
  const l = h0 - h1;
  hearth(m, l, 1.9 > l ? 1.35 : 1.6, 0.84, r);
  for (const q of [1.5, 1.95, 2.4]) {
    m.mat(L.PLANKS, [150, 124, 92]).box(-0.3, q, 0.01, l + 0.3, q + 0.03, 0.3, 63);
    for (const x of [-0.2, l / 2, l + 0.2]) (m.box(x - 0.02, q - 0.18, 0.01, x + 0.02, q, 0.04, 63), m.rod(x, q - 0.16, 0.03, x, q - 0.01, 0.26, 0.012, 5));
    for (let x = -0.16; x < l + 0.2; x += 0.235)
      q < 2.3
        ? pot2(m, x, q + 0.03, 0.15, pick(r, ENAMEL), 0.95, r() * 0.8 - 0.4)
        : r() < 0.6
          ? kettle(m, x, q + 0.03, 0.15, 0.9, r() * 6)
          : thermos(m, x, q + 0.03, 0.15, r() * 6);
  }
  m.pop();
  // a man's place to work: wash basin, sugar, trays, a stool, a water barrel
  m.mat(L.METAL, [150, 154, 156]).lathe(w - 0.85, 0, h1 - 0.45, [0.22, 0, 0.24, 0.03, 0.24, 0.62, 0.25, 0.64, 0.22, 0.64, 0.21, 0.5, 0, 0.5], 18);
  m.mat(L.PLAIN, [120, 146, 152]).lathe(w - 0.85, 0.5, h1 - 0.45, [0.2, 0.06, 0, 0.061], 16);
  if (P.pipe) stove(m, P.pipe, -2.9, h, B, r);
  // rugs on the floor of mats, two tables with benches for those who keep their shoes on
  let q = 0.008;
  for (const [x, z, a, b, t, c, u] of [
    [2.1, -1.35, 2.5, 1.5, L.STRIPE, [226, 210, 200], 0.03],
    [w / 2, -2.5, 2.6, 1.7, L.CARPET, [236, 214, 206], Math.PI / 2],
    [5, -3.9, 2.3, 1.5, L.KILIM, [214, 204, 196], -0.06],
  ] as [number, number, number, number, number, RGB, number][]) {
    q += 0.002;
    rug(m, t, c, x, q, z, a, b, u, 0.92);
  }
  for (const x of TABLES(w)) {
    const z = -1.35,
      c: RGB = [88, 128, 146];
    m.mat(L.PLANKS, c).box(x, 0.66, z - 0.32, x + 1.7, 0.71, z + 0.32, 63);
    for (const u of [x + 0.08, x + 1.62]) for (const v of [-0.26, 0.26]) m.box(u - 0.035, 0, z + v - 0.035, u + 0.035, 0.66, z + v + 0.035, 51);
    m.box(x + 0.08, 0.2, z - 0.02, x + 1.62, 0.26, z + 0.02, 63);
    m.mat(L.QUILT, [220, 196, 180]).box(x - 0.01, 0.712, z - 0.34, x + 1.71, 0.716, z + 0.34, 63);
    m.tq(x, 0.52, z + 0.343, x + 1.7, 0.52, z + 0.343, x + 1.7, 0.715, z + 0.341, x, 0.715, z + 0.341);
    bench(m, x + 0.05, z - 0.56, 1.6, r);
    bench(m, x + 0.05, z + 0.56, 1.6, r);
    teapot(m, x + 0.55, 0.717, z, pick(r, ENAMEL));
    for (const u of [0.3, 0.8, 1.2]) glass(m, x + u, 0.717, z + (r() - 0.5) * 0.3);
    naan(m, x + 1.35, 0.717, z - 0.08, 0.5, 0.95);
  }
  // fan under the ceiling, lamp cord, smoke round the pipe
  {
    const x = w / 2,
      z = -4.3,
      c: RGB = [206, 202, 190];
    m.mat(L.METAL, c).rod(x, h - 0.02, z, x, h - 0.42, z, 0.012, 6);
    m.lathe(x, h - 0.5, z, [0, 0, 0.07, 0.01, 0.09, 0.04, 0.07, 0.09, 0, 0.1], 14);
    for (let i = 0; i < 3; i++) {
      m.push()
        .move(x, h - 0.455, z)
        .ry(0.4 + i * 2.0944);
      m.rod(0.07, 0, 0, 0.2, 0, 0, 0.01, 5);
      m.box(0.18, -0.004, -0.06, 0.68, 0.004, 0.06, 63);
      m.pop();
    }
  }
  // towels on a line over the hearth, a cushion before it
  m.mat(L.PLAIN, [150, 144, 132]).rod(w - 2.4, 2.28, h1 - 0.1, w - 0.5, 2.3, h1 - 0.1, 0.004, 3);
  for (const [x, c] of [
    [w - 2.1, [214, 204, 186]],
    [w - 1.65, [150, 84, 78]],
  ] as [number, RGB][]) {
    m.mat(L.CLOTH, c);
    for (const s of [1, -1]) {
      const o = m.vn;
      for (let i = 0; i <= 4; i++)
        for (const t of [0, 1]) m.v(x + i * 0.09, 2.28 - t * 0.55, h1 - 0.1 + s * 0.012 + t * (noise3(x + i, 1, 1) - 0.5) * 0.08, 0, 0, s, i * 0.1, t * 0.7);
      for (let i = 0; i < 4; i++) {
        const p = o + i * 2;
        s > 0 ? (m.t(p, p + 1, p + 3), m.t(p, p + 3, p + 2)) : (m.t(p, p + 3, p + 1), m.t(p, p + 2, p + 3));
      }
    }
  }
  pad(m, w - 1.95, 0.001, h0 + 0.35, w - 1.45, 0.06, h0 + 0.85, 0.02, 0.01, 0.05);
}
