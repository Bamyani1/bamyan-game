/** Furniture and goods for shops, drawn with the town's mesh builder. Local frame: x along the front, z towards the street. */
import { L, SIGN_ROWS, hex, pick, type MB, type Prop, type RGB, type Rnd } from '../mb';
import { G, T0 } from './atlas';
import { P } from './kinds';
const ON = SIGN_ROWS >= 64;
/** Rows of goods in each picture and their real height in metres. */
const ROWS: Record<number, [number, number]> = {
  [G.DRY]: [4, 0.36],
  [G.TINS]: [4, 0.36],
  [G.BOTTLES]: [4, 0.36],
  [G.MEDS]: [6, 0.25],
  [G.BOOKS]: [4, 0.33],
  [G.SHOES]: [3, 0.46],
  [G.CLOTH]: [3, 0.48],
  [G.CHINA]: [5, 0.31],
  [G.PARTS]: [4, 0.38],
  [G.TOYS]: [3, 0.46],
};
/** Without the goods pictures (sign atlas still 48 rows): the old shelf textures. */
const OLD: Record<number, number> = {
  [G.DRY]: L.PACKS,
  [G.TINS]: L.PACKS,
  [G.BOTTLES]: L.BOTTLES,
  [G.MEDS]: L.PACKS,
  [G.BOOKS]: L.PACKS,
  [G.SHOES]: L.BOXES,
  [G.CLOTH]: L.FABRIC,
  [G.PHONES]: L.PHONES,
  [G.CASES]: L.PHONES,
  [G.TOOLS]: L.BOXES,
  [G.PARTS]: L.BOXES,
  [G.JEWEL]: L.BOTTLES,
  [G.TOYS]: L.PACKS,
  [G.CHINA]: L.BOTTLES,
  [G.SMALL]: L.PACKS,
};
/** Part of a goods picture on a wall. u and v run 0 to 1 over the tile, v from the top. */
export function pic(m: MB, t: number, x0: number, y0: number, x1: number, y1: number, z: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1, k = 1) {
  if (!ON) {
    if (t === G.PAPERS) m.mat(L.PLAIN, [206, 196, 172], k * 0.8).face(x0, y0, x1, y1, z);
    else m.mat(OLD[t], [226, 216, 200], k * 0.85).face(x0, y0, x1, y1, z, u0, v1, u1, v0);
    return;
  }
  const c = t % 4,
    a = (T0 + ((t / 4) | 0) * 3) / SIGN_ROWS,
    h = 3 / SIGN_ROWS,
    e = 0.004;
  m.mat(L.SIGN, [255, 255, 255], k).face(
    x0,
    y0,
    x1,
    y1,
    z,
    (c + e + u0 * (1 - 2 * e)) / 4,
    a + h * (e + v1 * (1 - 2 * e)),
    (c + e + u1 * (1 - 2 * e)) / 4,
    a + h * (e + v0 * (1 - 2 * e)),
  );
}
/** Shelves with goods against a wall, facing +z. Every board shows another stretch of the picture. */
export function rack(m: MB, x0: number, x1: number, y0: number, y1: number, z: number, t: number, k: number, r: Rnd, deep = 0.24, wood: RGB = [205, 184, 152]) {
  const [n, h0] = ON ? ROWS[t] : OLD[t] === L.BOXES ? [3, 0.5] : [4, 0.4],
    rows = Math.max(1, Math.round((y1 - y0) / h0)),
    h = (y1 - y0) / rows,
    tw = h * (512 / (384 / n)),
    segs = Math.max(1, Math.ceil((x1 - x0) / tw - 0.15)),
    sw = (x1 - x0) / segs,
    uw = Math.min(1, sw / tw),
    z1 = z + deep * 0.45;
  for (let i = 0; i < rows; i++) {
    const q = (i * 2 + ((r() * n) | 0)) % n,
      y = y0 + i * h;
    for (let s = 0; s < segs; s++) {
      const o = r() * (1 - uw),
        a = x0 + s * sw;
      pic(m, t, a, y, a + sw, y + h, z1, o, q / n, o + uw, (q + 1) / n, k * (0.86 + 0.14 * (i / rows)));
    }
  }
  m.mat(L.PLANKS, wood, k);
  for (let i = 0; i <= rows; i++) m.box(x0, y0 + i * h - 0.012, z, x1, y0 + i * h + 0.014, z + deep, 4 | 8 | 16);
  for (const x of [x0, (x0 + x1) / 2, x1 - 0.03]) m.box(x, y0 - 0.05, z, x + 0.03, y1 + 0.02, z + deep + 0.01, 1 | 2 | 16);
}
/** The same along a side wall: at x, from z0 (back) to z1 (front). dir 1 faces +x. */
export function rackSide(m: MB, x: number, z0: number, z1: number, y0: number, y1: number, dir: number, t: number, k: number, r: Rnd, deep = 0.22) {
  m.push();
  if (dir > 0) m.move(x, 0, z1).ry(1.5708);
  else m.move(x, 0, z0).ry(-1.5708);
  rack(m, 0, z1 - z0, y0, y1, 0.01, t, k, r, deep);
  m.pop();
}
export const picSide = (
  m: MB,
  x: number,
  z0: number,
  z1: number,
  y0: number,
  y1: number,
  dir: number,
  t: number,
  a: [number, number, number, number],
  k = 1,
) => {
  m.push();
  if (dir > 0) m.move(x, 0, z1).ry(1.5708);
  else m.move(x, 0, z0).ry(-1.5708);
  pic(m, t, 0, y0, z1 - z0, y1, 0.012, a[0], a[1], a[2], a[3], k);
  m.pop();
};
/** Wall calendar with a picture of the valley, price card, landscape print and the card about credit. */
export const CAL: [number, number, number, number] = [0.012, 0.016, 0.488, 0.984],
  LAND: [number, number, number, number] = [0.512, 0.021, 0.988, 0.463],
  PRICE: [number, number, number, number] = [0.512, 0.5, 0.742, 0.98],
  CREDIT: [number, number, number, number] = [0.766, 0.5, 0.988, 0.98];
/** Heap of round goods: single pieces close by, a plain heap further away. */
export const heap = (
  m: MB,
  kind: number,
  x: number,
  y: number,
  z: number,
  layer: number,
  tint: RGB,
  rx: number,
  rz: number,
  h: number,
  s = 1,
  ry = 0,
  tilt = 0,
) => {
  const g = m.glow;
  m.glow = Math.min(g, 120);
  m.swap([[kind, x, y, z, ry, s, s, s, tilt]], () => {
    m.push().move(x, y, z).ry(ry).rx(tilt);
    m.mat(layer, tint).heap(0, 0, 0, rx * s, rz * s, h * s, 10);
    m.pop();
  });
  m.glow = g;
};
export const FRUIT: Record<string, (m: MB, x: number, y: number, z: number, s?: number, ry?: number, tilt?: number) => void> = {
  potato: (m, x, y, z, s, a, t) => heap(m, P.POTATO, x, y, z, L.POTATO, [255, 255, 255], 0.23, 0.23, 0.13, s, a, t),
  onion: (m, x, y, z, s, a, t) => heap(m, P.ONION, x, y, z, L.POTATO, [196, 104, 84], 0.25, 0.2, 0.12, s, a, t),
  apple: (m, x, y, z, s, a, t) => heap(m, P.APPLE, x, y, z, L.REDFRUIT, [240, 200, 170], 0.25, 0.2, 0.12, s, a, t),
  tomato: (m, x, y, z, s, a, t) => heap(m, P.TOMATO, x, y, z, L.REDFRUIT, [255, 255, 255], 0.25, 0.2, 0.11, s, a, t),
  apricot: (m, x, y, z, s, a, t) => heap(m, P.APRICOT, x, y, z, L.APRICOT, [240, 214, 180], 0.2, 0.2, 0.11, s, a, t),
  walnut: (m, x, y, z, s, a, t) => heap(m, P.WALNUT, x, y, z, L.NUTS, [220, 200, 175], 0.21, 0.21, 0.12, s, a, t),
  pom: (m, x, y, z, s, a, t) => heap(m, P.POM, x, y, z, L.REDFRUIT, [225, 160, 150], 0.25, 0.2, 0.12, s, a, t),
  carrot: (m, x, y, z, s, a, t) => heap(m, P.CARROT, x, y, z, L.APRICOT, [230, 150, 90], 0.24, 0.16, 0.12, s, a, t),
  grape: (m, x, y, z, s, a, t) => heap(m, P.GRAPE, x, y, z, L.GREENS, [225, 230, 150], 0.23, 0.17, 0.07, s, a, t),
  eggs: (m, x, y, z, s, a, t) => heap(m, P.EGGS, x, y, z, L.PLAIN, [214, 196, 170], 0.15, 0.13, 0.05, s, a, t),
  melon: (m, x, y, z, s, a) => heap(m, P.MELON, x, y, z, L.PLAIN, [184, 146, 62], 0.48, 0.24, 0.42, s, a),
  water: (m, x, y, z, s, a) => heap(m, P.WATER, x, y, z, L.PLAIN, [66, 92, 48], 0.5, 0.38, 0.5, s, a),
  cabbage: (m, x, y, z, s, a) => heap(m, P.CABBAGE, x, y, z, L.GREENS, [225, 240, 195], 0.38, 0.28, 0.4, s, a),
};
const INK: RGB = [34, 31, 29];
/** Open sack with the edge rolled down. fill draws what is in it. */
export function openBag(m: MB, x: number, y: number, z: number, h: number, r: Rnd, fill: () => void, R = 0.24) {
  m.mat(L.SACK, pick(r, [0xeee8da, 0xdccfae, 0xe6dfcd, 0xcdbb94].map(hex)), 0.86 + r() * 0.12).lathe(
    x,
    y,
    z,
    [R * 0.86, 0, R * 1.06, h * 0.3, R * 0.98, h * 0.82, R * 1.14, h * 0.9, R * 1.16, h * 0.97, R * 1.06, h * 1.03, R * 0.9, h * 0.98],
    11,
  );
  fill();
}
/** Ground spices and grain in cones or low heaps. */
export const SPICE: RGB[] = [
  [196, 128, 28],
  [142, 36, 22],
  [122, 84, 44],
  [92, 74, 42],
  [176, 148, 96],
  [64, 48, 34],
  [108, 112, 52],
  [214, 198, 160],
  [160, 70, 34],
  [72, 86, 48],
];
export const powder = (m: MB, x: number, y: number, z: number, R: number, h: number, c: RGB) =>
  m.mat(L.ROOF, c).lathe(x, y, z, [R, 0, R * 0.82, h * 0.26, R * 0.4, h * 0.68, 0, h], 11);
/** Beam balance with two pans, as in the photo of the bakery, on a counter or hanging. */
export function scale(m: MB, x: number, y: number, z: number, hang = 0) {
  const b: RGB = [172, 138, 74];
  m.mat(L.METAL, [66, 64, 62]);
  if (hang) m.rod(x, y + 0.5, z, x, y + 0.5 + hang, z, 0.006, 4);
  else {
    m.lathe(x, y, z, [0.1, 0, 0.09, 0.025, 0.018, 0.04, 0.012, 0.5], 9);
  }
  m.rod(x - 0.24, y + 0.49, z, x + 0.24, y + 0.5, z, 0.011, 5);
  for (const s of [-1, 1]) {
    const px = x + s * 0.23;
    for (const [a, c] of [
      [0.09, 0.05],
      [-0.09, 0.05],
      [0, -0.1],
    ])
      m.rod(px, y + 0.49, z, px + a, y + 0.13, z + c, 0.003, 3);
    m.mat(L.METAL, b).lathe(px, y + 0.1, z, [0, 0, 0.09, 0.008, 0.12, 0.035, 0.125, 0.035, 0.09, 0.014, 0, 0.008], 12);
    m.mat(L.METAL, [66, 64, 62]);
  }
  for (let i = 0; i < 4; i++)
    m.lathe(
      x - 0.18 + i * 0.07,
      y,
      z + 0.17,
      [0.026 - i * 0.004, 0, 0.026 - i * 0.004, 0.05 - i * 0.008, 0.008, 0.055 - i * 0.008, 0.008, 0.07 - i * 0.008],
      7,
    );
}
/** Counter with a wooden top; glass gives it a lit show case with a picture of what lies in it. */
export function desk(m: MB, x0: number, x1: number, z0: number, z1: number, h: number, c: RGB, k: number, show = -1) {
  m.mat(L.PLANKS, c, k);
  if (show < 0) {
    m.box(x0, 0, z0, x1, h, z1, 63 - 8);
    m.mat(L.PLANKS, [222, 204, 172], k).box(x0 - 0.04, h, z0 - 0.03, x1 + 0.04, h + 0.035, z1 + 0.05);
    m.mat(L.PLANKS, c, k * 0.7);
    for (let x = x0 + 0.02; x < x1; x += 0.55) m.box(x, 0, z1, x + 0.05, h, z1 + 0.018, 1 | 2 | 16);
    return;
  }
  m.box(x0, 0, z0, x1, h * 0.36, z1, 63 - 8);
  m.mat(L.METAL, [186, 188, 188]);
  for (const x of [x0, x1 - 0.025]) for (const z of [z0, z1 - 0.025]) m.box(x, h * 0.36, z, x + 0.025, h, z + 0.025, 51);
  m.box(x0, h - 0.025, z1 - 0.025, x1, h + 0.005, z1 + 0.005);
  const w = x1 - x0,
    u = Math.min(1, w / 1.5);
  pic(m, show, x0 + 0.025, h * 0.36, x1 - 0.025, h - 0.03, z1 - 0.008, 0, 0, u, 0.5, 0.95);
  if (ON) {
    const q = m.f;
    m.push();
    m.move(0, h, z1).rx(-1.5708);
    pic(m, show, x0, 0, x1, z1 - z0, 0.004, 0, 0.5, u, 1, 1);
    m.pop();
    void q;
  }
}
/** Seat of the keeper: folded blanket on a crate or a stool, with tea beside it. */
export function seat(m: MB, x: number, z: number, r: Rnd, h = 0.34) {
  m.mat(L.PLANKS, [176, 150, 116], 0.8).box(x - 0.24, 0, z - 0.2, x + 0.24, h, z + 0.2, 63 - 8);
  m.mat(
    L.CARPET,
    pick(r, [
      [190, 80, 70],
      [120, 100, 120],
      [170, 140, 100],
    ] as RGB[]),
    0.85,
  ).box(x - 0.27, h, z - 0.23, x + 0.27, h + 0.06, z + 0.23, 63 - 8);
}
export function thermos(m: MB, x: number, y: number, z: number, c: RGB) {
  m.mat(L.PLAIN, c).lathe(x, y, z, [0.055, 0, 0.062, 0.02, 0.062, 0.21, 0.045, 0.25], 9);
  m.mat(L.PLAIN, [206, 200, 188]).lathe(x, y + 0.24, z, [0.045, 0, 0.045, 0.06, 0, 0.065], 9);
  m.mat(L.PLAIN, INK).rod(x + 0.062, y + 0.05, z, x + 0.1, y + 0.1, z, 0.008, 4);
  m.rod(x + 0.1, y + 0.1, z, x + 0.062, y + 0.2, z, 0.008, 4);
}
/** Tray with a pot, glasses and a bowl of sweets. */
export function tray(
  m: MB,
  x: number,
  y: number,
  z: number,
  pot: (m: MB, x: number, y: number, z: number, c: RGB, s?: number) => void,
  cup: (m: MB, x: number, y: number, z: number) => void,
  c: RGB,
) {
  m.mat(L.METAL, [196, 190, 176]).lathe(x, y, z, [0.17, 0, 0.19, 0.018, 0.18, 0.018, 0.16, 0.006, 0, 0.005], 14);
  pot(m, x - 0.05, y + 0.006, z - 0.03, c, 0.9);
  cup(m, x + 0.09, y + 0.006, z + 0.04);
  cup(m, x + 0.03, y + 0.006, z + 0.11);
  m.mat(L.PLAIN, [206, 210, 204]).lathe(x - 0.08, y + 0.006, z + 0.1, [0.025, 0, 0.045, 0.02, 0.04, 0.022, 0, 0.016], 8);
}
/** Tin of cooking oil, about 5 or 16 litres. */
export const tin = (m: MB, x: number, y: number, z: number, s: number, c: RGB) => {
  m.mat(L.METAL, c).box(x - 0.115 * s, y, z - 0.115 * s, x + 0.115 * s, y + 0.34 * s, z + 0.115 * s, 63 - 8);
  m.mat(L.PLAIN, [222, 208, 170]).face(x - 0.08 * s, y + 0.08 * s, x + 0.08 * s, y + 0.25 * s, z + 0.117 * s);
  m.mat(L.METAL, [182, 180, 172]);
  m.box(x - 0.12 * s, y + 0.335 * s, z - 0.12 * s, x + 0.12 * s, y + 0.35 * s, z + 0.12 * s, 55);
};
/** Cooking pot with lid (deg), washed aluminium or soot. */
export const deg = (m: MB, x: number, y: number, z: number, R: number, c: RGB = [128, 127, 122], lid = true) => {
  const h = R * 1.15;
  m.mat(L.METAL, c).lathe(
    x,
    y,
    z,
    [
      R * 0.72,
      0,
      R * 0.98,
      h * 0.2,
      R,
      h * 0.55,
      R * 0.86,
      h * 0.86,
      R * 0.98,
      h * 0.94,
      R * 0.98,
      h,
      ...(lid ? [R * 0.7, h * 1.1, R * 0.14, h * 1.16, R * 0.12, h * 1.3, 0, h * 1.32] : [R * 0.82, h * 0.96, R * 0.8, h * 0.3, 0, h * 0.16]),
    ],
    14,
  );
};
/** Basin or bucket of plastic. */
export const basin = (m: MB, x: number, y: number, z: number, R: number, h: number, c: RGB, seg = 12) =>
  m.mat(L.PLAIN, c).lathe(x, y, z, [R * 0.7, 0, R * 0.94, h * 0.94, R * 1.04, h * 0.95, R * 1.04, h, R * 0.92, h, R * 0.68, h * 0.06, 0, h * 0.05], seg);
export const PLASTIC: RGB[] = [
  [62, 93, 126],
  [139, 64, 59],
  [73, 113, 86],
  [179, 145, 71],
  [160, 97, 122],
  [96, 135, 145],
  [176, 172, 163],
];
/** Ball in a net. */
export const ball = (m: MB, x: number, y: number, z: number, R: number, c: RGB) => {
  m.mat(L.PLAIN, c).lathe(x, y - R, z, [0, 0, R * 0.7, R * 0.29, R, R, R * 0.7, R * 1.71, 0, R * 2], 9);
};
/** String of small bags hanging from the lintel. */
export const strip = (m: MB, x: number, y0: number, y1: number, z: number, r: Rnd, w = 0.13) => {
  const u = ((r() * 10) | 0) / 10;
  pic(m, G.SMALL, x, y0, x + w, y1, z, u, 0, u + 0.1, 0.99);
  m.push()
    .move(x + w, 0, z - 0.004)
    .ry(Math.PI);
  m.mat(L.SACK, [210, 200, 180], 0.7).face(0, y0, w, y1, 0);
  m.pop();
};
export const mat2 = (m: MB, x0: number, z0: number, x1: number, z1: number, y: number, c: RGB) => {
  /* carpet, kilim or striped cloth: the place decides */ const k = Math.abs(Math.round((x1 - x0) * 73 + z1 * 31 + c[1])) % 3;
  if (k === 0) m.mat(L.CARPET, c).quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, 0, 0, 1, 1);
  else m.mat(k === 1 ? L.KILIM : L.STRIPE, c).quad(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0, 0, 0, (x1 - x0) / 1.4, (z1 - z0) / 1.4);
};
export type { Prop };
