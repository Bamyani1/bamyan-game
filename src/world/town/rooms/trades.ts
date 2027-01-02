/** What stands and hangs in every kind of shop. Everything is laid out for a bay 3 to 4.6 m wide; solid pieces are repeated in plan.ts. */
import { K, L, hex, pick, type MB, type Prop, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { sack } from '../house';
import { barrel, bench, crate, cup, cylinder, garment, samovar, takht, teapot, tyre, carcass, shoe } from '../shop';
import { G } from './atlas';
import { pad, rug } from './furn';
import {
  CAL,
  CREDIT,
  FRUIT,
  LAND,
  PLASTIC,
  PRICE,
  SPICE,
  ball,
  basin,
  deg,
  desk,
  mat2,
  openBag,
  pic,
  picSide,
  powder,
  rack,
  rackSide,
  scale,
  seat,
  strip,
  thermos,
  tin,
  tray,
} from './kit';
const WHITE: RGB = [255, 255, 255],
  POTS: RGB[] = [
    [90, 150, 160],
    [196, 150, 70],
    [150, 60, 55],
    [190, 190, 184],
  ];
const CLOTHES: RGB[] = [0x6b3735, 0x344960, 0x8a7043, 0x3c5746, 0xbbb3a0, 0x4d3951, 0x3e6567, 0x2e3134, 0x825363, 0x625a4d].map(hex);
const VEG = ['potato', 'tomato', 'onion', 'apple', 'carrot', 'grape', 'pom', 'potato', 'onion', 'apricot'];
/** Glowing tube under the ceiling. */
const tube = (m: MB, x0: number, x1: number, y: number, z: number) => {
  const g = m.glow;
  m.mat(L.PLAIN, [190, 190, 184]).box(x0, y + 0.03, z - 0.03, x1, y + 0.06, z + 0.03, 63 - 4);
  m.mat(L.EMIT, [235, 245, 255]).glow = 200;
  m.box(x0 + 0.04, y - 0.01, z - 0.02, x1 - 0.04, y + 0.03, z + 0.02);
  m.glow = g;
};
const rail = (m: MB, x0: number, x1: number, y: number, z: number) => m.mat(L.WOOD).rod(x0, y, z, x1, y, z, 0.018, 5);
/** Hand-written price on a stick. */
const LINE: Record<string, number> = { potato: 1, onion: 2, apple: 3, grape: 4 };
const price = (m: MB, n: string, x: number, y: number, z: number) => {
  const i = LINE[n];
  if (!i) return;
  m.mat(L.WOOD).rod(x + 0.08, y - 0.14, z - 0.01, x + 0.08, y + 0.02, z - 0.01, 0.005, 3);
  pic(m, G.PAPERS, x, y, x + 0.17, y + 0.075, z, 0.525, (206 + i * 34) / 384, 0.73, (238 + i * 34) / 384);
};
/** Plastic drums with a scoop, for tea, sugar and beans. */
const jar = (m: MB, x: number, y: number, z: number, c: RGB, R = 0.085, h = 0.2) => {
  m.mat(L.ROOF, c).lathe(x, y, z, [R * 0.96, 0, R, 0.02, R, h * 0.82, R * 0.8, h * 0.92], 9);
  m.mat(L.PLAIN, [150, 52, 44]).lathe(x, y + h * 0.9, z, [R * 0.84, 0, R * 0.84, h * 0.16, 0, h * 0.17], 9);
};
/** Tints of the carpets and the benches of a city's shops, so that neighbours differ. */
const HUNG: RGB[] = [
    [255, 240, 230],
    [176, 120, 120],
    [255, 214, 150],
    [150, 140, 200],
    [214, 160, 190],
  ],
  BENCH: RGB[] = [
    [190, 164, 128],
    [126, 92, 70],
    [150, 170, 168],
    [214, 200, 176],
  ];
/** di: depth of the room. lite: a shallow open front that nobody can enter, so no furniture in the middle. */
export function trade(m: MB, u: Unit, r: Rnd, w: number, di: number, lite: boolean) {
  const k = lite ? 0.92 : 0.8,
    bk = lite ? 0.85 : 0.68,
    W = w - 0.2,
    F = lite ? W : W - 0.95,
    X0 = 0.2,
    H = Math.min(2.45, u.h1 - 0.62),
    S = W - X0,
    D = -di,
    g0 = m.glow,
    sx = (i: number, n: number, pad = 0.35) => X0 + pad + ((F - X0 - 2 * pad) * i) / Math.max(1, n - 1);
  const B = lite ? undefined : u.back,
    back = (t: number, y0 = 0.12, y1 = H, deep = 0.28) => {
      for (const [a, b] of B
        ? [
            [X0 + 0.01, B.x0 - 0.06],
            [B.x1 + 0.06, W - 0.01],
          ]
        : [[X0 + 0.01, W - 0.01]])
        if (b - a > 0.4) rack(m, a, b, y0, y1, D + 0.02, t, bk, r, deep);
    },
    side = (t: number, d = 0, y0 = 0.12) => {
      const a = lite ? D + 0.2 : D + 0.42,
        b = lite ? -0.36 : -0.5;
      if (d <= 0) rackSide(m, X0 + 0.01, a, b, y0, H, 1, t, k, r);
      if (d >= 0) rackSide(m, W - 0.01, a, b, y0, H, -1, t, k, r);
    };
  const plain = (c: RGB) => m.mat(L.PLASTER, c, 0.74).face(X0, 0, W, H + 0.45, D + 0.012, 0, 0, 2, 1),
    keeper = (x: number, z: number, y = 0.96) => {
      if (lite) return;
      seat(m, x, z, r);
      tray(m, x + 0.5, y, z + 0.62, teapot, cup, pick(r, POTS));
    };
  /** Goods on the step, on hooks and strings. */
  const hooks = (n: number, z = 0.06) => {
    for (let i = 0; i < n; i++) {
      const x = X0 + 0.08 + r() * (S - 0.4),
        l = 0.5 + r() * 0.5;
      strip(m, x, 2.42 - l, 2.42, z + r() * 0.05, r);
    }
  };
  const veg = (n: string, x: number, y: number, z: number, wd = 0.54, d = 0.44, tilt = 0.16) => {
    crate(m, x, y, z, wd, d, 0.17, -1, tilt);
    price(m, n, x + 0.1, y + 0.26, z + 0.05);
    FRUIT[n](m, x, y + 0.13, z - 0.01, n === 'apricot' || n === 'potato' ? 0.98 : 1, r() < 0.5 ? 0 : Math.PI, tilt);
  };
  const sacks = (l: ((x: number, y: number, z: number) => void)[], z: number, h: number, R = 0.23) =>
    l.forEach((f, i) => {
      const x = sx(i, l.length, 0.3);
      openBag(m, x, 0, z + (i % 2) * 0.04, h, r, () => f(x, h * 0.9, z + (i % 2) * 0.04), R);
    });
  const cone =
      (c: RGB, R = 0.2, h = 0.16) =>
      (x: number, y: number, z: number) =>
        powder(m, x, y, z, R, h, c),
    nut = (n: string) => (x: number, y: number, z: number) => FRUIT[n](m, x, y, z, 0.98, r() * 6);
  switch (u.trade) {
    case 'greens': {
      back(G.TINS, 1.2, H);
      const l = [...VEG].sort(() => r() - 0.5);
      m.mat(L.PLANKS, [172, 152, 126], 0.7);
      for (let q = 0; q < 3; q++) {
        const z = 1.0 - q * 0.5,
          y = 0.1 + q * 0.24;
        m.mat(L.PLANKS, [172, 152, 126], 0.7).box(X0 + 0.05, 0, z - 0.25, W - 0.75, y, z + 0.23, 16 | 1 | 2 | 4);
        for (let i = 0; i < 4; i++) veg(l[(i + q * 4) % l.length], X0 + 0.36 + (i * (S - 1.45)) / 3, y, z);
      }
      FRUIT.water(m, W - 0.42, 0, 0.62, 0.74, 1.57);
      if (!lite) {
        FRUIT.melon(m, X0 + 0.7, 0, -1.3, 0.95);
        FRUIT.cabbage(m, W - 0.7, 0, -1.2, 1);
        for (let i = 0; i < 4; i++) sack(m, X0 + 0.45 + i * 0.55, 0, D + 0.45, r, false, [226, 196, 150]);
        seat(m, w / 2, -2.2, r);
      }
      scale(m, X0 + 0.9, 1.35, 0.28, 0.6);
      rail(m, X0, W, 2.44, 0.12);
      for (let i = 0; i < 6; i++) {
        const x = X0 + 1.5 + i * 0.3;
        if (x > W - 0.2) break;
        m.mat(L.PLAIN, i % 2 ? [226, 218, 200] : [150, 36, 26]);
        for (let q = 0; q < 7; q++) m.lathe(x + (r() - 0.5) * 0.04, 1.85 + q * 0.075, 0.12, [0, 0, 0.03, 0.02, 0.026, 0.05, 0, 0.065], 5);
      }
      m.push().move(X0 + 0.04, 1.35, 0.1);
      pic(m, G.PAPERS, 0, 0, 0.34, 0.52, 0, ...PRICE);
      m.pop();
      break;
    }
    case 'spice': {
      back(G.DRY);
      side(G.TINS, -1);
      side(G.SMALL === 15 ? G.DRY : G.DRY, 1);
      const l = [...SPICE].sort(() => r() - 0.5);
      sacks(
        l.slice(0, 5).map((c) => cone(c, 0.21, 0.2)),
        0.85,
        0.36,
        0.22,
      );
      m.mat(L.PLANKS, [186, 164, 132], 0.8).box(X0 + 0.1, 0, 0.12, F - 0.1, 0.46, 0.56, 1 | 2 | 4 | 16);
      for (let i = 0; i < 7; i++) {
        const x = sx(i, 7, 0.36);
        basin(m, x, 0.46, 0.34, 0.2, 0.09, [196, 190, 176], 10);
        powder(m, x, 0.52, 0.34, 0.175, 0.15 + r() * 0.06, l[(i + 5) % 10]);
      }
      if (!lite) {
        desk(m, 1.15, W, -1.62, -1.1, 0.95, [150, 128, 98], k);
        for (let i = 0; i < 6; i++) jar(m, 1.35 + i * 0.22, 0.985, -1.22, l[i]);
        scale(m, W - 0.4, 0.985, -1.4);
        keeper(1.6, -2.1, 0.985);
      }
      hooks(3);
      break;
    }
    case 'grocer': {
      back(G.TINS);
      side(G.DRY, -1);
      side(G.BOTTLES, 1);
      sacks([cone([226, 214, 186], 0.21, 0.12), cone([150, 84, 40], 0.21, 0.13), cone([232, 228, 216], 0.21, 0.12)], 0.62, 0.42);
      for (let i = 0; i < 4; i++) {
        const x = W - 0.22 - (i % 2) * 0.27;
        tin(m, x, i > 1 ? 0.36 : 0, 1.0, 1.02, i % 3 ? [186, 148, 52] : [150, 52, 40]);
      }
      FRUIT.eggs(m, X0 + 0.4, 0.5, 0.2, 1.1);
      m.mat(L.PLANKS, [178, 154, 122], 0.85).box(X0 + 0.1, 0, 0.02, X0 + 0.75, 0.48, 0.36, 1 | 2 | 4 | 16);
      m.mat(L.BOXES).ubox(X0 + 0.85, 0, 0.02, X0 + 1.35, 0.36, 0.34, 21);
      if (!lite) {
        desk(m, 1.15, W, -1.62, -1.1, 0.95, [140, 160, 168], k);
        for (let i = 0; i < 5; i++)
          jar(
            m,
            1.3 + i * 0.21,
            0.985,
            -1.24,
            pick(r, [
              [190, 120, 50],
              [120, 60, 40],
              [214, 196, 160],
              [90, 110, 60],
            ] as RGB[]),
          );
        scale(m, W - 0.4, 0.985, -1.36);
        keeper(1.7, -2.15, 0.985);
        picSide(m, W - 0.24, -0.5, -0.05, 1.3, 1.98, -1, G.PAPERS, CREDIT, 0.9);
      }
      hooks(5);
      break;
    }
    case 'driedfruit': {
      back(G.TINS, 0.12, H);
      side(G.CHINA, lite ? 1 : 0);
      const l = [
        nut('apricot'),
        nut('walnut'),
        cone([88, 48, 34], 0.2, 0.12),
        cone([214, 196, 150], 0.2, 0.12),
        nut('walnut'),
        cone([150, 110, 70], 0.2, 0.13),
        nut('apricot'),
        cone([56, 38, 40], 0.2, 0.12),
        cone([118, 126, 70], 0.2, 0.12),
        cone([196, 150, 96], 0.2, 0.13),
      ];
      const o = (r() * 5) | 0;
      sacks(
        Array.from({ length: 5 }, (_, i) => l[(i + o) % 10]),
        0.95,
        0.36,
      );
      m.mat(L.PLANKS, [190, 168, 136], 0.75).box(X0 + 0.05, 0, 0.1, F - 0.05, 0.3, 0.62, 1 | 2 | 4 | 16);
      for (let i = 0; i < 5; i++) {
        const x = sx(i, 5, 0.3);
        openBag(m, x, 0.3, 0.36, 0.26, r, () => l[(i + o + 5) % 10](x, 0.53, 0.36), 0.22);
      }
      scale(m, W - 0.5, 1.4, 0.05, 0.55);
      if (!lite) {
        mat2(m, X0 + 0.5, -2.4, W - 0.5, -0.8, 0.01, [230, 200, 185]);
        seat(m, w / 2, -2, r, 0.2);
        tray(m, w / 2 + 0.55, 0.012, -1.75, teapot, cup, POTS[0]);
        picSide(m, X0 + 0.25, -0.5, -0.02, 1.2, 1.9, 1, G.PAPERS, CAL, 0.9);
      }
      break;
    }
    case 'butcher': {
      plain([222, 228, 226]);
      m.mat(L.PLAIN, [206, 210, 204], 0.62).face(X0, 0, W, 1.5, D + 0.02);
      m.mat(L.PLAIN, [150, 156, 154], 0.6);
      for (let x = X0 + 0.3; x < W; x += 0.3) m.box(x, 0, D + 0.02, x + 0.006, 1.5, D + 0.024, 16);
      for (let y = 0.3; y < 1.6; y += 0.3) m.box(X0, y, D + 0.02, W, y + 0.006, D + 0.024, 16);
      pic(m, G.PAPERS, w / 2 + 0.3, 1.62, w / 2 + 0.75, 2.3, D + 0.03, ...CAL, 0.8);
      rail(m, X0, W, 2.4, -0.42);
      for (let i = 0; i < 3; i++) {
        const x = X0 + 0.5 + i * 0.55;
        m.mat(L.METAL, [150, 150, 150]).rod(x, 2.4, -0.42, x, 2.2, -0.42, 0.007, 3);
        carcass(m, x, 1, -0.42, 0.8 + r() * 0.35, r);
      }
      {
        const c = pick(r, [
            [214, 206, 188],
            [196, 178, 150],
            [150, 176, 180],
          ] as RGB[]),
          z = 0.02;
        rail(m, X0, W, 2.46, z);
        for (const [a, b] of [
          [X0, X0 + S * 0.42],
          [W - S * 0.3, W],
        ]) {
          const n = 9;
          for (let i = 0; i < n; i++) {
            const p = a + ((b - a) * i) / n,
              q = a + ((b - a) * (i + 1)) / n,
              zz = (v: number) => z + 0.045 * Math.sin(v * 21);
            for (const s of [1, -1]) {
              m.mat(L.CLOTH, c, s > 0 ? 0.92 : 0.6);
              s > 0
                ? m.tq(p, 0.95, zz(p), q, 0.95, zz(q), q, 2.45, zz(q) * 0.8, p, 2.45, zz(p) * 0.8, p)
                : m.tq(q, 0.95, zz(q) - 0.008, p, 0.95, zz(p) - 0.008, p, 2.45, zz(p) * 0.8 - 0.008, q, 2.45, zz(q) * 0.8 - 0.008, q);
            }
          }
        }
      }
      m.mat(L.WOOD, [222, 196, 172]).lathe(X0 + 0.75, 0, 0.62, [0.27, 0, 0.29, 0.72, 0, 0.73], 13);
      m.mat(L.METAL, [150, 152, 154]).box(X0 + 0.68, 0.735, 0.55, X0 + 0.7, 0.86, 0.72);
      m.mat(L.WOOD).rod(X0 + 0.69, 0.8, 0.72, X0 + 0.69, 0.8, 0.86, 0.014, 5);
      if (!lite) {
        desk(m, 1.45, W, -1.2, -0.7, 0.92, [196, 204, 200], k);
        scale(m, W - 0.45, 0.955, -0.95);
        m.mat(L.MEAT).heap(1.8, 0.955, -0.95, 0.2, 0.15, 0.09);
        keeper(W - 0.7, -1.9, 0.955);
        picSide(m, X0 + 0.01, -1.9, -1.4, 1.2, 1.95, 1, G.PAPERS, CAL, 0.85);
      }
      break;
    }
    case 'bakery': {
      const n = Math.max(2, Math.floor((W - 0.9 - X0) / 0.78));
      if (!lite) {
        m.mat(L.MUD, [225, 205, 180], k).box(X0, 0, D, W, 0.95, D + 1.7);
        m.mat(L.PLAIN, [14, 10, 8]).lathe(w / 2, 0.955, D + 0.9, [0.3, 0, 0, 0.002], 14);
        m.mat(L.MUD, [214, 206, 196], k).lathe(w / 2, 0.93, D + 0.9, [0.52, 0, 0.45, 0.06, 0.33, 0.07, 0.3, 0.02], 16);
        const g = m.glow;
        m.mat(L.EMIT, [255, 120, 40]).glow = 60;
        m.lathe(w / 2, 0.965, D + 0.9, [0.22, 0, 0, 0.002], 10);
        m.glow = g;
        for (let i = 0; i < 15; i++)
          m.mat(L.PLAIN, [226, 216, 194]).heap(X0 + 0.25 + (i % 5) * 0.12, 0.95, D + 0.3 + ((i / 5) | 0) * 0.13, 0.052, 0.052, 0.05, 7);
        m.mat(L.PLANKS, [120, 104, 86]).box(W - 0.75, 0.95, D + 0.25, W - 0.3, 0.98, D + 1.2);
        basin(m, W - 0.45, 0, D + 2.1, 0.27, 0.22, [190, 186, 176]);
        for (let i = 0; i < 5; i++) sack(m, X0 + 0.45, (i % 3) * 0.3, D + 2.15 + ((i / 3) | 0) * 0.55, r, true, [238, 234, 222]);
      } else {
        plain([206, 186, 156]);
        m.mat(L.MUD, [225, 205, 180], k).box(X0, 0, D, W, 0.9, D + 0.7);
      }
      m.mat(L.PLANKS, [228, 206, 172], 0.9).box(X0, 0, -0.75, W - 0.9, 0.85, -0.1);
      m.swap(
        Array.from({ length: n }, (_, i): Prop => [K.BREAD, X0 + ((i + 0.5) * (W - 0.9 - X0)) / n, 0.852, -0.42, (i % 3) * 0.12 - 0.1, 0.92, 1, 1.05]),
        () => {
          for (let i = 0; i < 6; i++) {
            m.mat(L.BREAD, WHITE, 0.95);
            const x = X0 + 0.25 + i * ((W - 1.2 - X0) / 6),
              h = 1 + ((r() * 5) | 0);
            for (let q = 0; q < h; q++) m.ubox(x - 0.16, 0.85 + q * 0.028, -0.68 + r() * 0.05, x + 0.18, 0.874 + q * 0.028, -0.18 + r() * 0.05);
          }
        },
      );
      m.mat(L.WOOD).rod(X0, 2.42, -0.16, W, 2.42, -0.16, 0.02, 5);
      m.mat(L.BREAD);
      for (let x = X0 + 0.2; x < W - 0.3; x += 0.36) {
        const y = 1.72 + r() * 0.05;
        m.face(x, y, x + 0.27, 2.4, -0.14 + r() * 0.02);
        m.quad(x + 0.27, y, -0.165, x, y, -0.165, x, 2.4, -0.165, x + 0.27, 2.4, -0.165);
      }
      scale(m, W - 0.45, 1.3, -0.3, 0.6);
      break;
    }
    case 'cloth': {
      back(G.CLOTH);
      side(G.CLOTH);
      for (const [y, z] of lite
        ? [[2.34, 0.35]]
        : [
            [2.34, 0.35],
            [2.3, -0.3],
          ]) {
        rail(m, X0, W, y + 0.03, z);
        for (let x = X0 + 0.24; x < W - 0.15; x += 0.27) {
          m.mat(L.CLOTH, pick(r, CLOTHES), z > 0 ? 0.95 : 0.7);
          garment(m, x, y, z, r);
        }
      }
      m.mat(L.PLANKS, [190, 168, 136], 0.8).box(X0 + 0.15, 0, 0.72, F - 0.1, 0.34, 1.08, 1 | 2 | 4 | 16);
      for (let i = 0; i < 9; i++) {
        const x = X0 + 0.3 + (i % 5) * ((F - X0 - 0.3) / 5),
          y = 0.34 + (i > 4 ? 0.09 : 0);
        m.mat(L.FABRIC, pick(r, [WHITE, [235, 210, 190], [200, 215, 235]] as RGB[]), 0.9).ubox(x - 0.14, y, 0.76, x + 0.24, y + 0.085, 1.04, 21);
      }
      if (!lite) {
        mat2(m, X0 + 0.4, D + 0.5, W - 0.4, -0.7, 0.01, [220, 190, 180]);
        seat(m, w / 2, D + 0.75, r, 0.2);
      }
      break;
    }
    case 'tailor': {
      if (lite) back(G.CLOTH, 0.9);
      else back(G.CLOTH);
      const X = X0 + 0.15,
        zz = lite ? -0.3 : -0.95;
      desk(m, X, X + 1.3, zz - 0.6, zz, 0.76, [160, 132, 100], 0.85);
      m.mat(L.METAL, [26, 26, 28]).box(X + 0.45, 0.8, zz - 0.38, X + 0.92, 0.86, zz - 0.2);
      m.box(X + 0.82, 0.86, zz - 0.36, X + 0.9, 1.08, zz - 0.22);
      m.box(X + 0.47, 1.01, zz - 0.35, X + 0.9, 1.09, zz - 0.23);
      m.rod(X + 0.52, 0.86, zz - 0.29, X + 0.52, 1.01, zz - 0.29, 0.012, 5);
      m.mat(L.METAL, [176, 142, 70]).lathe(X + 0.55, 1.05, zz - 0.225, [0.02, 0, 0.02, 0.004], 6);
      m.push()
        .move(X + 0.95, 0.97, zz - 0.29)
        .rz(-1.5708);
      m.mat(L.METAL, [40, 40, 42]).lathe(0, 0, 0, [0.09, 0, 0.09, 0.022, 0.05, 0.022, 0.05, 0], 12);
      m.pop();
      m.mat(L.CLOTH, pick(r, CLOTHES), 0.95).tq(X + 0.1, 0.803, zz - 0.02, X + 0.75, 0.803, zz - 0.02, X + 0.7, 0.803, zz - 0.45, X + 0.2, 0.803, zz - 0.5);
      rail(m, X0, W, 2.4, -0.02);
      for (let x = X0 + 0.24; x < W - 0.15; x += 0.34) {
        /* the way in stays free */ if (!lite && x > X0 + S * 0.24 && x < W - S * 0.24) continue;
        m.mat(L.CLOTH, pick(r, [0xe4ded0, 0x5c6570, 0x9a8a6c, 0x3a4046, 0x4f6f88, 0x7a6248].map(hex)), 0.92);
        garment(m, x, 2.36, -0.02, r);
      }
      if (!lite) {
        rackSide(m, W - 0.01, D + 0.5, -1.2, 0.8, H, -1, G.CLOTH, k, r);
        mat2(m, X0 + 0.3, D + 0.6, W - 0.3, -1.7, 0.01, [220, 190, 180]);
        seat(m, X + 0.7, zz - 0.95, r, 0.36);
        m.mat(L.PLANKS, [170, 146, 112]).box(W - 0.55, 0, -0.95, W - 0.05, 0.7, -0.5);
        m.mat(L.METAL, [110, 100, 92]).box(W - 0.42, 0.7, -0.85, W - 0.24, 0.78, -0.62);
        m.mat(L.WOOD).rod(W - 0.33, 0.84, -0.84, W - 0.33, 0.84, -0.64, 0.014, 5);
        picSide(m, X0 + 0.01, -2.6, -2.1, 1.2, 1.95, 1, G.PAPERS, CAL, 0.85);
      }
      break;
    }
    case 'shoes': {
      back(G.SHOES);
      side(G.SHOES);
      for (let s = 0; s < 3; s++) m.mat(L.PLANKS, [200, 180, 150], 0.9).box(X0 + 0.1, 0.18 + s * 0.26, 0.8 - s * 0.32, F, 0.21 + s * 0.26, 1.1 - s * 0.32);
      for (const x of [X0 + 0.12, F - 0.06]) m.box(x, 0, 0.15, x + 0.04, 0.72, 0.19);
      for (let s = 0; s < 3; s++)
        for (let x = X0 + 0.24; x < F - 0.14; x += 0.25) {
          m.mat(L.PLAIN, pick(r, [0x1c1a1a, 0x4a3020, 0x7a5030, 0xb9b2a4, 0x2f4666, 0x6a2430, 0x2a2a2c].map(hex)));
          shoe(m, x, 0.21 + s * 0.26, 0.95 - s * 0.32);
          shoe(m, x + 0.095, 0.21 + s * 0.26, 0.955 - s * 0.32);
        }
      rail(m, X0, W, 2.42, 0.2);
      for (let x = X0 + 0.2; x < W - 0.15; x += 0.2) {
        const y = 1.9 + r() * 0.2;
        m.mat(L.PLAIN, [180, 170, 150]).rod(x, y + 0.1, 0.2, x, 2.42, 0.2, 0.003, 3);
        m.mat(L.PLAIN, pick(r, [0x23364c, 0x7a2c28, 0x2b2b2d, 0x5c6a44, 0xb08a4a].map(hex)));
        m.push().move(x, y, 0.2).rx(1.35);
        shoe(m, 0, 0, 0);
        m.pop();
      }
      if (!lite) {
        bench(m, w / 2 - 0.6, -1.2, 1.2, r);
        mat2(m, X0 + 0.6, D + 0.6, W - 0.6, -0.7, 0.01, [215, 190, 180]);
        picSide(m, X0 + 0.24, -0.48, -0.02, 1.2, 1.88, 1, G.PAPERS, CAL, 0.9);
      }
      break;
    }
    case 'mobile':
    case 'photo':
    case 'jewel': {
      const J = u.trade === 'jewel',
        ph = u.trade === 'photo';
      plain(J ? [120, 70, 80] : [186, 206, 214]);
      back(J ? G.CHINA : ph ? G.BOOKS : G.DRY, 1.0, H);
      if (J) {
        pic(m, G.JEWEL, X0 + 0.02, 1.0, W - 0.02, 2.05, D + 0.31, 0, 0, 1, 0.75, 0.9);
      }
      const zz = lite ? -0.3 : -0.9;
      desk(m, X0 + 0.05, W - 0.8, zz - 0.52, zz, 0.98, [96, 116, 128], 0.9, J ? G.JEWEL : G.PHONES);
      picSide(m, X0 + 0.012, lite ? D + 0.3 : D + 0.5, zz - 0.6, 0.9, 2.3, 1, J ? G.JEWEL : G.CASES, [0, 0, 0.8, 1], 0.9);
      picSide(m, W - 0.012, lite ? D + 0.3 : -2.6, -0.35, 0.8, 2.3, -1, J ? G.JEWEL : G.CASES, [0, 0, 1, 1], 0.95);
      tube(m, X0 + 0.4, W - 0.4, u.h1 - 0.66, zz - 0.3);
      if (!J) {
        pic(m, G.CASES, W - 0.72, 0.5, W - 0.02, 1.9, 0.03, 0, 0, 0.36, 1);
        m.mat(L.METAL, [170, 172, 170]).box(W - 0.75, 0.05, 0, W, 0.5, 0.02);
        for (let i = 0; i < 4; i++) strip(m, X0 + 0.1 + i * 0.2, 1.75 + r() * 0.2, 2.42, 0.05, r);
      }
      if (ph) {
        pic(m, G.PAPERS, X0 + 0.1, 0.35, X0 + 0.9, 0.95, 0.06, ...LAND);
        pic(m, G.PAPERS, X0 + 1, 0.35, X0 + 1.35, 0.95, 0.06, ...CAL);
      }
      if (!lite) {
        m.mat(L.PLAIN, [28, 30, 32]).box(X0 + 0.25, 1.0, zz - 0.4, X0 + 0.6, 1.02, zz - 0.15);
        m.push()
          .move(X0 + 0.42, 1.02, zz - 0.4)
          .rx(0.2);
        m.box(-0.18, 0, -0.012, 0.18, 0.24, 0);
        m.pop();
        if (J) scale(m, W - 1.2, 0.98, zz - 0.25);
        keeper(X0 + 0.9, zz - 1, 0.985);
      }
      break;
    }
    case 'carpet': {
      if (lite) {
        m.mat(L.CARPET, WHITE, 0.85).face(X0, 0.25, X0 + S * 0.48, H + 0.1, D + 0.03);
        m.mat(L.CARPET, [220, 190, 190], 0.8).face(X0 + S * 0.52, 0.25, W, H + 0.1, D + 0.03);
        for (let i = 0; i < 6; i++) m.mat(L.CARPET, [255, 240, 235], 0.7 + r() * 0.3).box(X0 + 0.1, i * 0.08, D + 0.2, X0 + 1.5, i * 0.08 + 0.075, -0.4);
      } else {
        // no two alike: knotted, flat-woven and striped ones; a folded stack, others spread out before the tea things
        const kind = [
            [L.CARPET, WHITE],
            [L.KILIM, WHITE],
            [L.CARPET, [206, 176, 196]],
            [L.STRIPE, WHITE],
            [L.CARPET, [255, 214, 160]],
            [L.KILIM, [204, 216, 226]],
            [L.CARPET, [168, 160, 206]],
          ] as [number, RGB][],
          o = (r() * 7) | 0,
          K2 = (i: number) => kind[(i + o) % 7];
        for (let i = 0; i < 3; i++) {
          const [t, c] = K2(i * 3 + 1),
            x = X0 + (i * S) / 3 + 0.03,
            e = X0 + ((i + 1) * S) / 3 - 0.05;
          if (B && x < B.x1 && e > B.x0) continue;
          m.mat(t, c, 0.8);
          t === L.CARPET ? m.face(x, 0.3, e, H + 0.2, D + 0.03 + i * 0.01) : m.face(x, 0.3, e, H + 0.2, D + 0.03 + i * 0.01, 0, 0, 1, 1.5);
        }
        let y = 0;
        for (let i = 0; i < 11; i++) {
          const [t, c] = K2(i * 2 + 3),
            h = 0.05 + r() * 0.035,
            u = r() * 0.12,
            v = r() * 0.12;
          m.mat(t, c, 0.72 + r() * 0.25);
          pad(m, X0 + 0.1 + u, y, D + 0.4 + v, X0 + 1.42 + u - r() * 0.1, y + h, -0.75 - v, 0.03, 0.004, 0.09, 0.012);
          y += h;
        }
        let q = 0.008;
        for (const [i, x, z, a, d2, turn] of [
          [0, W - 0.95, D + 1.15, 1.25, 1.9, 0.06],
          [3, W - 1.15, -1.25, 1.5, 1.0, -0.12],
        ] as number[][]) {
          const [t, c] = K2(i);
          rug(m, t, c, x, (q += 0.004), z, a, d2, turn, 0.92);
        }
        tray(m, W - 1.0, 0.02, D + 1.1, teapot, cup, POTS[1]);
        picSide(m, X0 + 0.012, -0.6, -0.1, 1.2, 1.95, 1, G.PAPERS, CAL, 0.9);
      }
      for (let i = 0; i < 6; i++) {
        m.mat(
          [L.CARPET, L.KILIM, L.STRIPE][i % 3],
          (
            [
              [255, 240, 235],
              [255, 236, 220],
              [236, 226, 236],
              [206, 190, 216],
              [214, 226, 230],
              [255, 220, 190],
            ] as RGB[]
          )[i],
          0.75 + r() * 0.25,
        );
        const z = -0.45 - (i % 3) * 0.27;
        m.rod(W - 0.2, i > 2 ? 0.2 : 0.02, z, W - 0.3, i > 2 ? 2 : 1.85, z - 0.05, 0.115, 16, 0.115, true);
      }
      m.swap(
        [
          [K.RUGHUNG, X0 + 0.7, 0.86, 0.1, 0, 0.93, 1, 1],
          [K.RUG, W - 0.52, 0.006, 0.95, 0, 0.82, 1, 0.68],
          [K.RUGROLL, X0 + 1, 0.02, 0.76, 0.05, 1.1, 1.15, 1.15],
          [K.RUGROLL, X0 + 1.05, 0.02, 1.06, 0.05, 1.05, 1.1, 1.1],
          [K.RUGROLL, X0 + 1, 0.23, 0.91, 0.05, 1.05, 1.1, 1.1],
        ],
        () => {
          m.mat(L.CARPET, u.biz ? HUNG[(u.biz.look ?? (u.s * 50) | 0) % HUNG.length] : WHITE);
          m.face(X0 + 0.05, 0.75, X0 + 1.35, 2.62, 0.09);
          m.quad(W - 1.1, 0.012, 1.4, W + 0.05, 0.012, 1.4, W + 0.05, 0.012, 0.2, W - 1.1, 0.012, 0.2, 0, 0, 1, 1);
          m.mat(L.CARPET, [235, 220, 230]).rod(X0 + 0.2, 0.13, 0.8, X0 + 1.8, 0.13, 0.72, 0.13, 9, 0.13, true);
          m.rod(X0 + 0.3, 0.13, 1.1, X0 + 1.8, 0.13, 1.02, 0.12, 9, 0.12, true);
        },
        u.biz ? HUNG[(u.biz.look ?? (u.s * 50) | 0) % HUNG.length] : undefined,
      );
      break;
    }
    case 'handicraft': {
      back(G.CLOTH, 0.12, 1.1);
      for (let i = 0; i < 3; i++)
        m.mat(L.CARPET, pick(r, [WHITE, [235, 225, 200], [190, 200, 220]] as RGB[]), 0.85).face(
          X0 + (i * S) / 3 + 0.04,
          1.15,
          X0 + ((i + 1) * S) / 3 - 0.04,
          H + 0.2,
          D + 0.04,
        );
      side(G.CHINA, 1);
      picSide(m, X0 + 0.012, lite ? D + 0.3 : -2.6, -0.4, 0.9, 2.2, 1, G.JEWEL, [0, 0, 1, 1], 0.9);
      m.mat(L.PLANKS, u.biz ? BENCH[(u.s * 71 * BENCH.length) % BENCH.length | 0] : [190, 164, 128], 0.85).box(X0 + 0.1, 0, 0.35, W - 0.95, 0.42, 0.95, 1 | 2 | 4 | 16);
      for (let i = 0; i < 10; i++) {
        const x = X0 + 0.3 + (i % 5) * ((S - 1.45) / 4.4),
          z = i > 4 ? 0.8 : 0.52,
          q = i % 4;
        if (q === 0) {
          m.mat(L.FABRIC, pick(r, CLOTHES)).lathe(x, 0.42, z, [0.085, 0, 0.09, 0.07, 0.06, 0.1, 0, 0.11], 10);
        } else if (q === 1) teapot(m, x, 0.42, z, [150, 104, 60], 1);
        else if (q === 2) {
          m.mat(L.WOOD, [220, 180, 130]).lathe(x, 0.42, z, [0.04, 0, 0.12, 0.05, 0.13, 0.055, 0.1, 0.03, 0, 0.012], 10);
        } else m.mat(L.CARPET, pick(r, CLOTHES)).box(x - 0.13, 0.42, z - 0.1, x + 0.13, 0.49, z + 0.1, 55);
      }
      m.mat(L.CARPET, u.biz ? HUNG[((u.biz.look ?? 0) + 2) % HUNG.length] : [255, 240, 230]).face(W - 0.95, 0.9, W - 0.05, 2.42, 0.1);
      m.quad(W - 0.05, 0.9, 0.09, W - 0.95, 0.9, 0.09, W - 0.95, 2.42, 0.09, W - 0.05, 2.42, 0.09);
      rail(m, X0, W, 2.44, 0.1);
      for (let i = 0; i < 4; i++) {
        const x = X0 + 0.25 + i * 0.36;
        m.mat(L.CLOTH, pick(r, CLOTHES));
        garment(m, x, 2.4, 0.1, r);
      }
      if (!lite) {
        mat2(m, X0 + 0.5, D + 0.6, W - 0.5, -0.6, 0.01, [235, 215, 190]);
        seat(m, w / 2, D + 0.8, r, 0.2);
        tray(m, w / 2 + 0.55, 0.012, D + 1.1, teapot, cup, POTS[2]);
      }
      break;
    }
    case 'pharmacy': {
      plain([226, 234, 228]);
      back(G.MEDS);
      side(G.MEDS);
      const zz = lite ? -0.3 : -0.9;
      desk(m, X0 + 0.05, W - 0.8, zz - 0.52, zz, 0.98, [206, 216, 212], 0.9, G.MEDS);
      tube(m, X0 + 0.4, W - 0.4, u.h1 - 0.66, zz - 0.3);
      {
        const g = m.glow;
        m.mat(L.EMIT, [70, 200, 110]).glow = 130;
        m.box(W - 0.02, 2.05, 0.55, W + 0.04, 2.45, 0.65);
        m.box(W - 0.02, 2.2, 0.4, W + 0.04, 2.3, 0.8);
        m.glow = g;
      }
      if (!lite) {
        keeper(X0 + 1, zz - 1, 0.985);
        bench(m, X0 + 0.15, 0.35, 1.4, r);
        m.mat(L.PLAIN, [214, 212, 204]).box(W - 1.2, 0.985, zz - 0.4, W - 0.95, 1.1, zz - 0.15);
      }
      break;
    }
    case 'books': {
      back(G.BOOKS);
      side(G.BOOKS);
      const zz = lite ? -0.25 : -0.7;
      desk(m, X0 + 0.05, W - 0.95, zz - 0.7, zz, 0.8, [150, 122, 90], k);
      const pile = (x: number, y: number, z: number, n: number) => {
        for (let q = 0; q < n; q++) {
          m.mat(L.PLAIN, pick(r, [0x6a2a26, 0x2c4664, 0x2f5240, 0xb0a070, 0x44384e, 0xcfc8b6, 0x8a4a30].map(hex)));
          const o = (r() - 0.5) * 0.03,
            h = 0.02 + r() * 0.02;
          m.box(x + o, y, z, x + o + 0.17, y + h, z + 0.24, 55);
          m.mat(L.PLAIN, [222, 214, 194]).box(x + o + 0.004, y + 0.004, z + 0.236, x + o + 0.166, y + h - 0.004, z + 0.2415, 16);
          y += h;
        }
      };
      for (let i = 0; i < 9; i++) {
        const x = X0 + 0.12 + i * 0.24;
        if (x < W - 1.2) pile(x, 0.835, zz - 0.35 - (i % 2) * 0.1, 2 + r() * 7);
      }
      m.mat(L.PLANKS, [186, 164, 130], 0.9).box(X0 + 0.15, 0, 0.4, W - 0.8, 0.5, 0.95, 1 | 2 | 4 | 16);
      for (let i = 0; i < 12; i++) {
        const x = X0 + 0.22 + (i % 6) * ((S - 1.2) / 6);
        pile(x, 0.5, i > 5 ? 0.68 : 0.42, 1 + r() * 6);
      }
      pic(m, G.PAPERS, W - 0.65, 0.95, W - 0.05, 1.5, 0.04, ...LAND);
      pic(m, G.PAPERS, W - 0.55, 1.55, W - 0.15, 2.2, 0.04, ...CAL);
      if (!lite) {
        m.mat(L.PLAIN, [206, 202, 190]).box(W - 0.8, 0, D + 0.6, W - 0.3, 0.9, D + 1.1);
        m.mat(L.PLAIN, [70, 74, 78]).box(W - 0.8, 0.9, D + 0.6, W - 0.3, 0.98, D + 1.1);
        keeper(X0 + 0.9, zz - 1.15, 0.835);
      }
      break;
    }
    case 'toys': {
      back(G.TOYS);
      side(G.TOYS);
      const zz = lite ? -0.25 : -0.7;
      desk(m, X0 + 0.05, W - 0.95, zz - 0.6, zz, 0.85, [120, 150, 160], k);
      rail(m, X0, W, 2.44, 0.15);
      for (let i = 0; i < 5; i++) {
        const x = sx(i, 5, 0.3);
        m.mat(L.PLAIN, [220, 214, 200]).rod(x, 2.1, 0.15, x, 2.44, 0.15, 0.004, 3);
        ball(m, x, 2.0, 0.15, 0.11 + r() * 0.03, pick(r, PLASTIC));
        if (i % 2) ball(m, x + 0.05, 1.74, 0.17, 0.12, pick(r, PLASTIC));
      }
      for (let i = 0; i < 3; i++) {
        const x = X0 + 0.5 + i * 0.85;
        if (x > W - 0.4) break;
        m.push()
          .move(x, 0, 0.7)
          .ry(0.3 + i * 0.9);
        const c = pick(r, PLASTIC);
        m.mat(L.PLAIN, c).rod(0, 0.085, -0.13, 0, 0.085, 0.13, 0.055, 10, 0.05, true);
        ball(m, 0, 0.085, 0.13, 0.05, c);
        ball(m, 0, 0.085, -0.13, 0.055, c);
        ball(m, 0, 0.135, -0.02, 0.052, c);
        m.mat(L.PLAIN, [30, 29, 28]);
        for (const a of [-0.055, 0.055]) for (const b of [-0.09, 0.09]) m.rod(a - 0.012, 0.036, b, a + 0.012, 0.036, b, 0.036, 9, 0.036, true);
        m.pop();
      }
      hooks(4);
      if (!lite) keeper(X0 + 0.9, zz - 1.05, 0.89);
      break;
    }
    case 'plastic': {
      back(G.CHINA);
      side(G.DRY, 1);
      for (let i = 0; i < 6; i++) {
        const x = sx(i, 6, 0.32),
          n = 3 + ((r() * 5) | 0),
          c = pick(r, PLASTIC);
        if (i % 3 === 1) {
          for (let q = 0; q < n; q++) basin(m, x, q * 0.05, 0.75, 0.25, 0.13, q % 2 ? c : pick(r, PLASTIC));
        } else for (let q = 0; q < n; q++) basin(m, x, q * 0.075, 0.72 + (i % 2) * 0.2, 0.155, 0.27, q % 3 ? c : pick(r, PLASTIC));
      }
      rail(m, X0, W, 2.44, 0.18);
      for (let i = 0; i < 8; i++) {
        const x = X0 + 0.2 + i * 0.4;
        if (x > W - 0.1) break;
        m.mat(L.PLAIN, [206, 200, 186]).rod(x, 2.2, 0.18, x, 2.44, 0.18, 0.003, 3);
        if (i % 3 === 0) {
          m.push().move(x, 2.05, 0.18).rx(1.5708);
          basin(m, 0, -0.06, 0, 0.18, 0.1, pick(r, PLASTIC));
          m.pop();
        } else if (i % 3 === 1) {
          const c = pick(r, PLASTIC);
          m.mat(L.PLAIN, c).lathe(x, 1.95, 0.18, [0.05, 0, 0.1, 0.03, 0.105, 0.12, 0.05, 0.19, 0.045, 0.25], 9);
          m.rod(x + 0.09, 2.03, 0.18, x + 0.2, 2.16, 0.18, 0.018, 5, 0.01);
        } else
          for (let q = 0; q < 3; q++)
            m.mat(L.PLAIN, pick(r, PLASTIC)).box(x - 0.05 + q * 0.03, 1.85, 0.16 + q * 0.02, x + 0.04 + q * 0.03, 2.2, 0.175 + q * 0.02);
      }
      if (r() < 0.8)
        for (let i = 0; i < 5; i++) {
          const x = W - 0.12 - i * 0.05;
          m.mat(L.WOOD, [230, 200, 150]).rod(x, 0.35, 0.3, x + 0.03, 1.5, 0.06, 0.012, 5);
          m.mat(L.STRAW, [214, 184, 120]).lathe(x, 0, 0.33, [0.09, 0, 0.05, 0.22, 0.02, 0.38], 7, 1, 0.45);
        }
      if (!lite) {
        for (let i = 0; i < 4; i++) {
          const n = 4 + ((r() * 4) | 0);
          for (let q = 0; q < n; q++) basin(m, X0 + 0.4, q * 0.08, D + 0.9 + i * 0.6, 0.2, 0.28, pick(r, PLASTIC));
        }
        mat2(m, w / 2 - 0.6, -2.4, w / 2 + 0.6, -1.2, 0.01, [210, 190, 180]);
        seat(m, w / 2 + 0.3, -2.1, r);
      }
      break;
    }
    case 'pots': {
      back(G.CHINA);
      side(G.CHINA, lite ? 1 : 0);
      for (let i = 0; i < 5; i++) {
        const x = sx(i, 5, 0.34),
          big = i % 2 === 0;
        deg(m, x, 0, 0.82, big ? 0.27 : 0.2, big ? [126, 125, 120] : [112, 74, 42]);
        if (big) deg(m, x + 0.02, 0.41, 0.82, 0.2);
        if (big && r() < 0.7) deg(m, x, 0.72, 0.82, 0.14);
      }
      samovar(m, X0 + 0.45, 0.36, 0.28, 0.62);
      m.mat(L.PLANKS, [180, 158, 126], 0.85).box(X0 + 0.1, 0, 0.08, F - 0.05, 0.36, 0.48, 1 | 2 | 4 | 16);
      for (let i = 0; i < 6; i++) {
        const x = X0 + 0.85 + i * 0.32;
        if (x > F - 0.2) break;
        i % 2 ? teapot(m, x, 0.36, 0.28, pick(r, POTS), 1.35) : thermos(m, x, 0.36, 0.28, pick(r, PLASTIC));
      }
      rail(m, X0, W, 2.44, 0.16);
      for (let i = 0; i < 9; i++) {
        const x = X0 + 0.2 + i * 0.36;
        if (x > W - 0.12) break;
        m.mat(L.METAL, [120, 118, 114]).rod(x, 2.24, 0.16, x, 2.44, 0.16, 0.003, 3);
        m.push().move(x, 2.08, 0.16).rx(1.5708);
        m.mat(L.METAL, i % 3 ? [122, 121, 117] : [52, 50, 48]).lathe(0, 0, 0, [0, 0, 0.12, 0.002, 0.155, 0.05, 0.15, 0.05, 0.115, 0.012, 0, 0.01], 12);
        m.pop();
        if (i % 2) m.mat(L.METAL, [170, 170, 166]).rod(x + 0.17, 1.8, 0.15, x + 0.17, 2.3, 0.15, 0.008, 4);
      }
      if (!lite) {
        mat2(m, w / 2 - 0.7, -2.4, w / 2 + 0.7, -1, 0.01, [220, 190, 180]);
        seat(m, w / 2, -2.1, r);
        tray(m, w / 2 + 0.55, 0.012, -1.6, teapot, cup, POTS[3]);
      }
      break;
    }
    case 'hardware':
    case 'solar':
    case 'moto':
    case 'tyres':
    case 'stoves': {
      const t = u.trade;
      back(G.PARTS);
      if (t === 'hardware' || t === 'stoves') picSide(m, X0 + 0.012, lite ? D + 0.3 : D + 0.5, -0.4, 0.7, H, 1, G.TOOLS, [0, 0, 1, 1], 0.95);
      else side(G.PARTS, -1);
      side(G.PARTS, 1);
      if (t === 'solar') {
        for (let i = 0; i < 3; i++) {
          const x = X0 + 0.5 + i * 0.95;
          if (x > F - 0.3) break;
          m.push().move(x, 0.03, 0.85).rx(-0.28);
          m.mat(L.SOLAR).face(-0.42, 0, 0.42, 1.25, 0.02);
          m.mat(L.METAL, [190, 192, 194]).box(-0.44, -0.02, -0.02, 0.44, 1.27, 0.015);
          m.pop();
        }
        for (let i = 0; i < 6; i++) {
          const x = W - 0.3 - (i % 2) * 0.36,
            y = ((i / 2) | 0) * 0.23,
            z = 0.2;
          m.mat(L.PLAIN, i % 3 ? [36, 38, 41] : [150, 48, 38]).box(x - 0.16, y, z - 0.09, x + 0.16, y + 0.2, z + 0.09);
          m.mat(L.METAL, [170, 150, 110]);
          for (const q of [-0.11, 0.11]) m.lathe(x + q, y + 0.2, z, [0.014, 0, 0.012, 0.022, 0, 0.022], 6);
        }
        for (let i = 0; i < 5; i++) {
          const x = X0 + 0.25 + i * 0.36;
          m.mat(L.PLAIN, i % 2 ? [150, 40, 34] : [30, 30, 32]);
          m.push().move(x, 2.18, 0.05).rx(1.5708);
          m.lathe(0, 0, 0, [0.09, 0, 0.14, 0, 0.14, 0.05, 0.09, 0.05, 0.09, 0], 12);
          m.pop();
        }
        if (!lite) {
          desk(m, X0 + 0.9, W - 0.3, -1.6, -1.1, 0.92, [110, 126, 134], k, G.CASES);
          m.mat(L.PLAIN, [44, 46, 50]).box(X0 + 1.1, 0.925, -1.5, X0 + 1.75, 1.35, -1.44);
          keeper(w / 2, -2.2, 0.925);
        }
      } else if (t === 'stoves') {
        for (let i = 0; i < 4; i++) {
          const x = sx(i, 4, 0.4),
            c: RGB = i & 1 ? [112, 113, 112] : [62, 58, 55],
            z = 0.7 + (i % 2) * 0.12;
          if (i % 3 === 2) {
            m.mat(L.METAL, c).box(x - 0.24, 0.16, z - 0.18, x + 0.24, 0.52, z + 0.18);
            for (const a of [-0.2, 0.2]) for (const b of [-0.14, 0.14]) m.rod(x + a, 0, z + b, x + a, 0.17, z + b, 0.012, 4);
            m.rod(x + 0.12, 0.52, z - 0.05, x + 0.12, 1.15, z - 0.05, 0.055, 9);
            m.mat(L.METAL, [34, 32, 30]).box(x - 0.18, 0.24, z + 0.18, x + 0.02, 0.44, z + 0.19);
          } else {
            m.mat(L.METAL, c).lathe(x, 0.12, z, [0.17, 0, 0.21, 0.03, 0.21, 0.42, 0.17, 0.46, 0.065, 0.47, 0.06, 0.5, 0.058, 0.95], 14);
            for (let q = 0; q < 3; q++)
              m.rod(x + Math.cos(q * 2.1) * 0.15, 0, z + Math.sin(q * 2.1) * 0.15, x + Math.cos(q * 2.1) * 0.13, 0.14, z + Math.sin(q * 2.1) * 0.13, 0.012, 4);
            m.mat(L.METAL, [38, 35, 33]).box(x - 0.08, 0.22, z + 0.195, x + 0.08, 0.36, z + 0.22);
          }
        }
        for (let i = 0; i < 7; i++)
          m.mat(L.METAL, [108, 109, 108], 0.9 + r() * 0.1).rod(X0 + 0.12 + i * 0.125, 0.02, 0.05, X0 + 0.08 + i * 0.125, 1.5 + (i % 3) * 0.12, -0.14, 0.052, 9);
        rail(m, X0, W, 2.44, 0.14);
        for (let i = 0; i < 5; i++) {
          const x = W - 0.25 - i * 0.34;
          m.mat(L.METAL, [112, 113, 112]);
          i % 2 ? m.lathe(x, 1.95, 0.14, [0.1, 0, 0.13, 0.22, 0.135, 0.22, 0.095, 0.01, 0, 0.01], 10) : m.rod(x, 1.95, 0.14, x + 0.02, 2.2, 0.14, 0.06, 9);
          m.rod(x, 2.15, 0.14, x, 2.44, 0.14, 0.003, 3);
        }
        if (!lite) {
          m.mat(L.WOOD).lathe(w / 2, 0, -1.8, [0.2, 0, 0.19, 0.45, 0, 0.46], 10);
          m.mat(L.METAL, [92, 88, 84]).box(w / 2 - 0.17, 0.45, -1.87, w / 2 + 0.12, 0.6, -1.73);
          m.rod(w / 2 + 0.1, 0.55, -1.8, w / 2 + 0.3, 0.58, -1.8, 0.05, 7, 0.01);
          seat(m, w / 2, -2.5, r, 0.26);
          m.mat(L.WOOD).rod(w / 2 - 0.4, 0.02, -1.4, w / 2 - 0.1, 0.02, -1.3, 0.015, 5);
        }
      } else if (t === 'hardware') {
        for (let q = 0; q < 8; q++) {
          const x = X0 + 0.15 + q * 0.1;
          m.mat(L.WOOD, [240, 214, 170]).rod(x, 0, 0.5 + (q % 3) * 0.06, x - 0.02, 1.45 + r() * 0.15, 0.03, 0.017, 6);
          m.mat(L.METAL, [112, 112, 114]);
          q % 3 === 2
            ? m.rod(x - 0.2, 1.5, 0.03, x + 0.18, 1.52, 0.03, 0.02, 5, 0.008)
            : m.tq(x - 0.1, 1.42, 0.05, x + 0.07, 1.42, 0.05, x + 0.04, 1.72, 0.02, x - 0.07, 1.72, 0.02);
        }
        m.swap(
          [
            [K.BUCKET, w / 2 - 0.1, 0, 0.75, 0.4],
            [K.BUCKET, w / 2 - 0.1, 0.09, 0.75, 0.9],
            [K.BUCKET, w / 2 - 0.09, 0.18, 0.75, 0.2],
            [K.BUCKET, w / 2 + 0.22, 0, 0.95, 1.2],
          ],
          () => {
            for (let q = 0; q < 4; q++)
              m.mat(L.METAL, [176, 180, 182]).lathe(w / 2 - 0.1, q * 0.1, 0.75, [0.14, 0, 0.19, 0.28, 0.2, 0.29, 0.18, 0.28, 0.13, 0.02, 0, 0.02], 12);
          },
        );
        for (let i = 0; i < 4; i++)
          m.mat(L.PLAIN, i % 2 ? [40, 74, 128] : [120, 124, 122]).lathe(
            W - 0.5 + (i % 2) * 0.04,
            i * 0.085,
            0.8,
            [0.12, 0, 0.29, 0, 0.3, 0.04, 0.29, 0.08, 0.12, 0.08],
            14,
          );
        for (let i = 0; i < 5; i++) m.mat(L.PLAIN, [196, 194, 186]).rod(W - 0.1 - i * 0.06, 0, 0.15, W - 0.12 - i * 0.06, 2.3, 0.02, 0.022, 6);
        if (!lite) {
          desk(m, X0 + 1, W - 0.3, -1.6, -1.1, 0.9, [140, 118, 90], k);
          scale(m, W - 0.7, 0.935, -1.35);
          keeper(w / 2, -2.15, 0.935);
          for (let i = 0; i < 4; i++) {
            basin(m, X0 + 1.25 + i * 0.2, 0.935, -1.25, 0.08, 0.06, [150, 150, 146], 8);
            powder(m, X0 + 1.25 + i * 0.2, 0.96, -1.25, 0.07, 0.03, [92, 90, 90]);
          }
        }
      } else {
        for (let c = 0; c < 2; c++) {
          const f = () => {
            for (let q = 0; q < 4 - c; q++) tyre(m, W - 0.36 - c * 0.66, q * 0.13, 0.7 - c * 0.05, t === 'tyres' ? 0.33 : 0.29, true);
          };
          if (c) m.swap([[K.TYRES, W - 0.36 - c * 0.7, 0, 0.75]], f);
          else f();
        }
        for (let q = 0; q < 4; q++) {
          const x = X0 + 0.35 + q * 0.6;
          if (x < W - 0.2) tyre(m, x, 2.12, 0.04, 0.27, false);
        }
        if (t === 'tyres') for (let q = 0; q < 4; q++) tyre(m, X0 + 0.35 + q * 0.12, 0.33, 0.35 + q * 0.13, 0.33, false);
        m.mat(L.METAL, [142, 46, 36]).box(X0 + 0.2, 0, 1.0, X0 + 0.75, 0.3, 1.25);
        m.mat(L.METAL, [150, 152, 154]);
        for (let q = 0; q < 6; q++) m.rod(X0 + 0.25 + q * 0.08, 0.31, 1.05, X0 + 0.28 + q * 0.07, 0.31, 1.22, 0.008, 4);
        m.mat(L.PLAIN, [150, 60, 46]).lathe(X0 + 1.05, 0, 0.9, [0.07, 0, 0.085, 0.02, 0.085, 0.55, 0.05, 0.6], 9);
        m.rod(X0 + 1.05, 0.6, 0.9, X0 + 1.05, 0.82, 0.9, 0.012, 5);
        m.rod(X0 + 0.95, 0.82, 0.9, X0 + 1.15, 0.82, 0.9, 0.012, 5);
        m.mat(L.PLAIN, [34, 29, 26]).lathe(X0 + 1.2, 0.006, 1.2, [0.5, 0, 0, 0.001], 11, 1.3, 0.6);
        if (!lite) {
          m.push()
            .move(w / 2, 0, -1.7)
            .ry(0.4);
          m.mat(L.METAL, [60, 62, 64]).box(-0.2, 0.18, -0.3, 0.2, 0.5, 0.3);
          m.lathe(0, 0.5, 0, [0.14, 0, 0.15, 0.1, 0.1, 0.18, 0, 0.19], 9);
          m.mat(L.WOOD).box(-0.3, 0, -0.35, 0.3, 0.18, -0.25);
          m.box(-0.3, 0, 0.25, 0.3, 0.18, 0.35);
          m.pop();
          seat(m, w / 2 + 0.7, -2.3, r, 0.3);
          barrel(m, X0 + 0.55, 0, D + 0.85, r);
        }
      }
      break;
    }
    case 'gas': {
      back(G.PARTS, 1.3);
      side(G.PARTS, 1);
      const c: RGB[] = [
        [176, 60, 46],
        [62, 104, 146],
        [188, 186, 176],
        [72, 122, 88],
      ];
      for (let i = 0; i < 10; i++) {
        const x = X0 + 0.28 + (i % 5) * 0.4;
        if (x < W - 0.7) cylinder(m, x, 0, i > 4 ? 0.42 : 0.86, pick(r, c));
      }
      if (!lite) for (let i = 0; i < 12; i++) cylinder(m, X0 + 0.3 + (i % 6) * 0.44, i > 5 ? 0.57 : 0, D + 0.55, pick(r, c));
      for (let i = 0; i < 3; i++) {
        const x = W - 0.35,
          y = i * 0.17;
        m.mat(L.METAL, [120, 118, 114]).lathe(x, y, 0.7, [0.15, 0, 0.17, 0.05, 0.05, 0.08, 0.05, 0.13, 0.12, 0.14, 0, 0.15], 11);
      }
      for (let i = 0; i < 3; i++) {
        m.push()
          .move(X0 + 0.4 + i * 0.5, 2.15, 0.05)
          .rx(1.5708);
        m.mat(L.PLAIN, i % 2 ? [176, 90, 40] : [40, 40, 42]).lathe(0, 0, 0, [0.11, 0, 0.16, 0, 0.16, 0.04, 0.11, 0.04, 0.11, 0], 12);
        m.pop();
      }
      if (!lite) {
        scale(m, W - 0.6, 1.25, -0.9, 0.7);
        seat(m, W - 0.8, -1.9, r);
      }
      break;
    }
    case 'firewood':
    case 'carpenter': {
      const wood = (x: number, y: number, z: number, l: number, R: number) =>
        m.mat(L.WOOD, [226, 200, 168], 0.65 + r() * 0.35).rod(x, y, z, x + l, y + (r() - 0.5) * 0.02, z + (r() - 0.5) * 0.06, R, 6, R * 0.9, true);
      if (u.trade === 'firewood') {
        plain([190, 170, 140]);
        for (let y = 0; y < 7; y++)
          for (let i = 0; i < 6; i++) wood(X0 + 0.08 + r() * 0.12, 0.09 + y * 0.16, D + 0.2 + i * (lite ? 0.14 : 0.24), S - 0.4, 0.07 + r() * 0.03);
        for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) wood(X0 + 0.1, 0.07 + y * 0.12, 0.35 + (i + y / 2) * 0.16, 0.75, 0.06);
        for (let i = 0; i < 3; i++) {
          const x = W - 0.3 - i * 0.5;
          openBag(m, x, 0, 0.7, 0.55, r, () => powder(m, x, 0.5, 0.7, 0.22, 0.16, [30, 28, 27]));
        }
        for (const x of [w / 2 - 0.35, w / 2 + 0.35]) m.rod(x, 0, -0.3, w / 2, 2.1, -0.3, 0.035, 6);
        scale(m, w / 2, 1.0, -0.3, 0.6);
        m.mat(L.WOOD).lathe(w / 2 + 0.1, 0, 0.95, [0.19, 0, 0.2, 0.36, 0, 0.37], 11);
        m.rod(w / 2 + 0.05, 0.4, 0.95, w / 2 - 0.35, 0.75, 1.0, 0.018, 5);
        m.mat(L.METAL, [110, 110, 112]).box(w / 2 + 0.02, 0.33, 0.87, w / 2 + 0.07, 0.5, 1.03);
        break;
      }
      picSide(m, X0 + 0.012, lite ? D + 0.2 : D + 0.5, -0.4, 0.95, H, 1, G.TOOLS, [0, 0, 1, 1], 0.95);
      plain([206, 186, 156]);
      for (let i = 0; i < 3; i++) {
        const x = X0 + 0.45 + i * 0.95;
        if (x > W - 0.4) break;
        m.push()
          .move(x, 0.01, 0.95 - i * 0.05)
          .rx(-0.12 - i * 0.02);
        if (i === 1) {
          m.mat(L.PLANKS, [235, 208, 168]);
          for (const [a, b, c, d] of [
            [-0.42, 0, 0.42, 0.09],
            [-0.42, 1.2, 0.42, 1.29],
            [-0.42, 0, -0.34, 1.29],
            [0.34, 0, 0.42, 1.29],
            [-0.04, 0, 0.04, 1.29],
            [-0.42, 0.62, 0.42, 0.68],
          ])
            m.box(a, b, -0.03, c, d, 0.03);
        } else {
          m.mat(L.DOORWOOD, i ? [226, 196, 150] : [250, 226, 186]).ubox(-0.42, 0, -0.025, 0.42, 1.95, 0.025, 63);
        }
        m.pop();
      }
      if (!lite) {
        m.mat(L.PLANKS, [214, 188, 150], k).box(X0 + 0.1, 0.75, D + 0.2, X0 + 0.75, 0.84, -0.6);
        for (const z of [D + 0.35, -0.8]) for (const x of [X0 + 0.15, X0 + 0.65]) m.box(x, 0, z, x + 0.06, 0.75, z + 0.06);
        m.mat(L.WOOD, [200, 160, 110]).box(X0 + 0.3, 0.84, -1.7, X0 + 0.38, 0.91, -1.4);
        m.mat(L.STRAW, [236, 206, 156]).heap(w / 2, 0, -1.5, 0.6, 0.45, 0.09, 11);
        for (let i = 0; i < 9; i++)
          m.mat(L.PLANKS, [226, 200, 164], 0.75 + r() * 0.25).box(
            W - 0.5 + (i % 5) * 0.09,
            0,
            D + 0.1 + i * 0.05,
            W - 0.42 + (i % 5) * 0.09,
            2 + r() * 0.35,
            D + 0.13 + i * 0.05,
          );
      }
      break;
    }
    case 'barber': {
      plain([190, 214, 216]);
      const x = W - 0.02;
      if (lite) {
        m.mat(L.WINALU, [170, 150, 100], 0.95).face(X0 + 0.4, 1, W - 0.4, 2, D + 0.02);
        m.mat(L.PLANKS, [214, 206, 192], k).box(X0 + 0.3, 0.8, D, W - 0.3, 0.86, D + 0.3);
      } else {
        m.push();
        m.move(x, 0, D + 0.5).ry(-1.5708);
        for (let i = 0; i < 2; i++) {
          const a = 0.05 + i * 1.25;
          m.mat(L.WOOD, [190, 150, 104]).box(a, 0.95, 0, a + 1.1, 2.05, 0.03, 63);
          m.mat(L.METAL, [150, 172, 178]).face(a + 0.05, 1, a + 1.05, 2, 0.034);
          m.mat(L.METAL, [196, 212, 214]).tq(a + 0.3, 1, 0.036, a + 0.5, 1, 0.036, a + 0.85, 2, 0.036, a + 0.65, 2, 0.036);
        }
        m.pop();
        pic(m, G.SMALL, X0 + 0.4, 1.35, X0 + 1.5, 2.05, D + 0.03, 0, 0, 1, 0.5, 0.85);
        pic(m, G.PAPERS, w / 2 + 0.2, 1.3, w / 2 + 1.1, 1.9, D + 0.03, ...LAND, 0.8);
        m.mat(L.PLANKS, [218, 210, 196], 0.85).box(W - 0.42, 0.8, D + 0.4, W, 0.86, -0.8);
        m.box(W - 0.38, 0, D + 0.45, W, 0.8, D + 0.5);
        m.box(W - 0.38, 0, -0.9, W, 0.8, -0.85);
        for (let i = 0; i < 9; i++) {
          const z = D + 0.6 + i * 0.27;
          m.mat(L.PLAIN, pick(r, [...PLASTIC, [230, 226, 214]])).lathe(W - 0.16 - (i % 2) * 0.1, 0.86, z, [0.028, 0, 0.032, 0.1, 0.012, 0.13, 0.012, 0.17], 7);
        }
        const cx = w / 2,
          cz = -1.85;
        m.mat(L.METAL, [172, 174, 176]).lathe(cx, 0, cz, [0.27, 0, 0.27, 0.04, 0.06, 0.07, 0.055, 0.42], 12);
        m.mat(L.PLAIN, [112, 32, 30]);
        m.box(cx - 0.27, 0.42, cz - 0.27, cx + 0.27, 0.56, cz + 0.27);
        m.push()
          .move(cx, 0.56, cz - 0.25)
          .rx(-0.14);
        m.box(-0.26, 0, -0.06, 0.26, 0.62, 0.05);
        m.box(-0.13, 0.66, -0.05, 0.13, 0.84, 0.05);
        m.pop();
        m.mat(L.METAL, [172, 174, 176]);
        for (const s of [-1, 1]) {
          m.rod(cx + s * 0.31, 0.72, cz - 0.24, cx + s * 0.31, 0.72, cz + 0.2, 0.022, 6);
          m.rod(cx + s * 0.31, 0.45, cz + 0.12, cx + s * 0.31, 0.72, cz + 0.12, 0.014, 5);
        }
        m.box(cx - 0.18, 0.14, cz + 0.42, cx + 0.18, 0.17, cz + 0.6);
        m.rod(cx, 0.16, cz + 0.5, cx, 0.4, cz + 0.2, 0.02, 5);
        picSide(m, X0 + 0.012, -2.5, -1.7, 1.25, 1.85, 1, G.PAPERS, LAND, 0.9);
        picSide(m, X0 + 0.012, -1.5, -1, 1.2, 1.95, 1, G.PAPERS, CAL, 0.9);
        bench(m, X0 + 0.05, -0.6, 0.9, r);
      }
      const free = m.slack;
      m.slack = (_x, y) => Math.max(0, (2.3 - y) * 0.8);
      /* towels on the rail */ for (let i = 0; i < 4; i++) {
        m.mat(
          L.CLOTH,
          pick(r, [
            [226, 222, 210],
            [150, 180, 190],
            [190, 120, 110],
          ] as RGB[]),
        ).tq(X0 + 0.2 + i * 0.35, 1.7, 0.1, X0 + 0.48 + i * 0.35, 1.7, 0.1, X0 + 0.48 + i * 0.35, 2.3, 0.1, X0 + 0.2 + i * 0.35, 2.3, 0.1);
        m.tq(X0 + 0.48 + i * 0.35, 1.7, 0.09, X0 + 0.2 + i * 0.35, 1.7, 0.09, X0 + 0.2 + i * 0.35, 2.3, 0.09, X0 + 0.48 + i * 0.35, 2.3, 0.09);
      }
      m.slack = free;
      rail(m, X0, W, 2.31, 0.095);
      bench(m, X0 + 0.1, 0.5, 1.5, r);
      break;
    }
    case 'kebab': {
      plain([222, 208, 180]);
      pic(m, G.PAPERS, w / 2 - 0.5, 1.4, w / 2 + 0.5, 2.1, D + 0.03, ...LAND, 0.8);
      m.mat(L.METAL, [96, 88, 80]).box(X0 + 0.1, 0.7, 0.35, X0 + 1.6, 0.9, 0.65, 63 - 4);
      for (const x of [0.2, 1.5]) for (const z of [0.4, 0.58]) m.box(X0 + x - 0.02, 0, z, X0 + x + 0.02, 0.7, z + 0.03);
      const g = m.glow;
      m.mat(L.ROOF, [60, 56, 54]).quad(X0 + 0.12, 0.86, 0.63, X0 + 1.58, 0.86, 0.63, X0 + 1.58, 0.86, 0.37, X0 + 0.12, 0.86, 0.37);
      m.mat(L.EMIT, [255, 84, 22]).glow = 55;
      for (let i = 0; i < 9; i++) m.heap(X0 + 0.24 + i * 0.155, 0.862, 0.5 + (r() - 0.5) * 0.1, 0.05, 0.04, 0.014, 6);
      m.glow = g;
      for (let i = 0; i < 9; i++) {
        const x = X0 + 0.25 + i * 0.15;
        m.mat(L.METAL, [180, 180, 178]).rod(x, 0.92, 0.3, x, 0.92, 0.84, 0.004, 3);
        m.mat(L.MEAT, [190, 130, 100]);
        for (let q = 0; q < 4; q++) m.lathe(x, 0.905, 0.38 + q * 0.075, [0.01, 0, 0.022, 0.014, 0.01, 0.03], 5);
      }
      m.mat(L.STRAW, [226, 196, 140]).lathe(X0 + 1.45, 0.92, 0.75, [0.02, 0, 0.13, 0.012, 0.02, 0.02], 8);
      deg(m, W - 0.5, 0.3, 0.62, 0.3, [160, 158, 152]);
      m.mat(L.METAL, [70, 66, 62]).lathe(W - 0.5, 0, 0.62, [0.26, 0, 0.25, 0.3, 0.2, 0.3], 11);
      thermos(m, W - 1.05, 0.75, -0.42, PLASTIC[1]);
      samovar(m, W - 0.5, 0.75, -0.6, 0.62);
      m.mat(L.PLANKS, [160, 140, 110], 0.85).box(W - 1.2, 0, -0.85, W - 0.1, 0.75, -0.3);
      if (!lite) {
        rackSide(m, W - 0.01, -1.35, -0.35, 1.35, 2.2, -1, G.CHINA, k, r, 0.2);
        picSide(m, X0 + 0.012, -1.25, -0.75, 1.2, 1.95, 1, G.PAPERS, CAL, 0.9);
        picSide(m, X0 + 0.012, -3, -2.1, 1.3, 1.9, 1, G.PAPERS, LAND, 0.85);
        picSide(m, W - 0.012, -2.7, -2.35, 1.3, 2, -1, G.PAPERS, CREDIT, 0.85);
        takht(m, X0 + 0.1, D + 0.2, W - 0.1, -1.4, 0.4, r);
        m.mat(L.CLOTH, [170, 60, 52], 0.85).box(w / 2 - 0.8, 0.42, -2.35, w / 2 + 0.8, 0.428, -1.75, 21);
        tray(m, w / 2, 0.43, -2.05, teapot, cup, POTS[0]);
      }
      break;
    }
    case 'flour': {
      plain([200, 184, 158]);
      const n = Math.max(4, Math.floor(S / 0.62));
      for (let q = 0; q < (lite ? 1 : 3); q++)
        for (let i = 0; i < n; i++)
          for (let y = 0; y < 5 - q; y++)
            if (y >= 3 - q * 2 && r() < 0.95)
              sack(
                m,
                X0 + 0.36 + i * ((S - 0.72) / (n - 1)),
                y * 0.3,
                D + 0.4 + q * 0.6,
                r,
                true,
                pick(r, [
                  [240, 236, 224],
                  [226, 212, 180],
                  [214, 222, 222],
                ] as RGB[]),
              );
      for (let q = 0; q < 2; q++)
        for (let i = 0; i < n; i++)
          for (let y = 0; y < 3 - q * 2 && !lite; y++) sack(m, X0 + 0.36 + i * ((S - 0.72) / (n - 1)), y * 0.3, D + 0.4 + q * 0.6, r, true, [236, 230, 214]);
      m.mat(L.METAL, [84, 104, 122]).box(W - 0.95, 0, 0.35, W - 0.35, 0.12, 0.85);
      m.rod(W - 0.65, 0.1, 0.4, W - 0.65, 1.05, 0.4, 0.03, 6);
      m.box(W - 0.9, 1.05, 0.38, W - 0.4, 1.12, 0.43);
      sacks(
        [cone([232, 226, 210], 0.21, 0.14), cone([208, 180, 126], 0.21, 0.14), cone([190, 160, 110], 0.21, 0.14), nut('potato')]
          .slice(0, S > 3.4 ? 4 : 3)
          .map((f) => f),
        0.95,
        0.4,
      );
      m.mat(L.PLAIN, [120, 84, 50]);
      if (!lite) {
        seat(m, w / 2, -1.0, r, 0.3);
        picSide(m, X0 + 0.012, -0.95, -0.45, 1.2, 1.95, 1, G.PAPERS, CAL, 0.9);
      }
      break;
    }
    default: {
      // tea room, hotel
      plain([170, 200, 186]);
      pic(m, G.PAPERS, w / 2 - 0.55, 1.45, w / 2 + 0.55, 2.15, D + 0.03, ...LAND, 0.8);
      m.mat(L.PLANKS, [84, 136, 150], 0.85).box(W - 1.05, 0, -1.0, W - 0.05, 0.75, -0.4);
      samovar(m, W - 0.5, 0.75, -0.7, 0.8);
      for (let i = 0; i < 4; i++) teapot(m, W - 0.92 + (i % 2) * 0.18, 0.75, -0.56 - ((i / 2) | 0) * 0.24, POTS[i]);
      for (let i = 0; i < 6; i++) cup(m, W - 0.3 + (i % 2) * 0.1, 0.75, -0.55 - ((i / 2) | 0) * 0.1);
      if (!lite) {
        takht(m, X0 + 0.05, D + 0.1, W - 0.05, -1.5, 0.42, r);
        tray(m, w / 2 - 0.3, 0.44, -1.95, teapot, cup, POTS[1]);
        tray(m, w / 2 + 0.8, 0.44, -2.1, teapot, cup, POTS[2]);
        rackSide(m, W - 0.01, -1.4, -0.35, 1.3, 2.2, -1, G.CHINA, k, r, 0.2);
        picSide(m, X0 + 0.012, -1.3, -0.8, 1.2, 1.95, 1, G.PAPERS, CAL, 0.9);
      }
      bench(m, X0 + 0.1, 0.5, 1.7, r);
      m.mat(L.PLANKS, [178, 150, 116]).box(X0 + 2, 0.36, 0.3, X0 + 2.4, 0.4, 0.7);
      for (const a of [2.03, 2.33]) for (const b of [0.33, 0.63]) m.box(X0 + a, 0, b, X0 + a + 0.04, 0.36, b + 0.04);
      tray(m, X0 + 2.2, 0.4, 0.5, teapot, cup, POTS[0]);
      break;
    }
  }
  m.glow = g0;
}
