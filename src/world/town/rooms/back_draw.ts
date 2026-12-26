/** Draws the rooms behind the shops, see back.ts. */
import { L, hex, noise3, pick, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { openWindow } from '../yards/rooms';
import { barrel, crate, garment } from '../shop';
import { bulb } from '../yards/wares';
import { openBag as sackOpen, CAL, LAND, pic, picSide, rack, rackSide, seat as stool } from './kit';
import { bag, clock, folds, jug, pad, pegs, pole, radio, rug, sheet, stove, tea, thermos, toshak, under, WINE } from './furn';
import { reveal, sack, wallGrid, type Op } from '../house';
import { daylight, type Open } from './daylight';
import { chips, grime, wire } from './wear';
import { G } from './atlas';
import { DOOR, OUT, SHOP, WALL, Z0, deep, high, loomZ, machines, piles, rear, tableZ, tinZ, type Back } from './back';
/** The back wall of the shop itself around the doorway; c is the colour that is set. */
export function backWall(m: MB, w: number, h: number, b: Back) {
  m.tq(0.2, 0, -SHOP, b.x0, 0, -SHOP, b.x0, h, -SHOP, 0.2, h, -SHOP);
  m.tq(b.x1, 0, -SHOP, w - 0.2, 0, -SHOP, w - 0.2, h, -SHOP, b.x1, h, -SHOP);
  m.tq(b.x0, DOOR, -SHOP, b.x1, DOOR, -SHOP, b.x1, h, -SHOP, b.x0, h, -SHOP);
}
/** The window in the outer wall, seen from behind the house. */
export const backWindow = (w: number): Op => ({ x0: w / 2 - 0.5, x1: w / 2 + 0.5, y0: 1.18, y1: 2.12, t: 'w', lit: 0 });
export function backRoom(m: MB, u: Unit, r: Rnd, frame: RGB) {
  const b = u.back!,
    w = u.w,
    X0 = 0.2,
    X1 = w - 0.2,
    z1 = rear(u),
    h = high(u),
    lx = X1 - X0,
    lz = Z0 - z1,
    g = m.glow,
    cast = m.cast,
    W = backWindow(w),
    c = (b.x0 + b.x1) / 2,
    cx = w / 2,
    cz = (Z0 + z1) / 2;
  m.glow = 0;
  m.weather();
  m.cast = 1;
  m.push().move(w, 0, -u.d).ry(Math.PI);
  m.mat(L.MUD, [240, 226, 206]);
  reveal(m, W, 0.12, () => 0);
  openWindow(m, W, frame, -0.12);
  m.pop();
  m.indoor = true;
  m.day = daylight(
    m,
    [[cx, (W.y0 + W.y1) / 2, z1 + 0.02, W.x1 - W.x0, W.y1 - W.y0, 0, 1] as Open, [c, 1, Z0 + 0.1, b.x1 - b.x0, 1.9, 0, -1] as Open],
    1.5 * (lx * lz + (lx + lz) * h),
  );
  m.cast = 0;
  // walls: window behind, doorway before
  const paint = pick(r, [
      [150, 176, 176],
      [176, 158, 128],
      [164, 178, 150],
      [178, 150, 134],
    ] as RGB[]),
    up: RGB = b.k === 'tin' ? [184, 172, 150] : [220, 212, 194],
    raw = b.k === 'store',
    door: Op = { x0: b.x0, x1: b.x1, y0: 0, y1: DOOR, t: 'o', lit: 0 };
  const S: [number, () => void, Op[]][] = [
    [lx, () => m.push().move(X0, 0, z1), [{ ...W, x0: W.x0 - X0, x1: W.x1 - X0 }]],
    [lx, () => m.push().move(X1, 0, Z0).ry(Math.PI), [{ ...door, x0: X1 - b.x1, x1: X1 - b.x0 }]],
    [
      lz,
      () =>
        m
          .push()
          .move(X0, 0, Z0)
          .ry(Math.PI / 2),
      [],
    ],
    [
      lz,
      () =>
        m
          .push()
          .move(X1, 0, z1)
          .ry(-Math.PI / 2),
      [],
    ],
  ];
  S.forEach(([l, at, ops], i) => {
    at();
    const f = (x: number, y: number) =>
        (0.9 + 0.14 * noise3(x * 0.9 + i * 4, y * 1.1, 2)) *
        (1 - 0.14 * Math.max(0, 1 - y / 0.3)) *
        grime(x, y, h, i * 3.3 + u.s * 40) *
        (b.k === 'tin' ? 0.86 : 1),
      grid = (y0: number, y1: number) => wallGrid(m, l, y0, y1, ops, 0.4, 0.4, () => 0, 0, 0, 0, 0, 0, { x: [], y: y0 ? [] : [0.3], f });
    if (raw) {
      m.mat(L.MUD, [246, 232, 212]);
      grid(0, h);
    } else {
      m.mat(L.PLASTER, paint);
      grid(0, 1.1);
      m.mat(L.PLASTER, up);
      grid(1.1, h);
      chips(m, l, h, ops, r, Math.floor(l * 0.6));
      if (i === 1) {
        const x = X1 - b.x1 > 0.4 ? X1 - b.x1 - 0.16 : X1 - b.x0 + 0.16;
        wire(m, x, h, l, r);
      }
    }
    for (const o of ops) {
      m.mat(raw ? L.MUD : L.PLASTER, raw ? [240, 226, 206] : up);
      reveal(m, o, o.t === 'w' ? OUT - 0.12 : WALL, () => 0);
      if (o.t === 'w') m.mat(L.PLASTER, up).box(o.x0 - 0.05, o.y0 - 0.05, -0.2, o.x1 + 0.05, o.y0 + 0.004, 0.05, 31);
    }
    m.pop();
  });
  b.k === 'tin' || raw ? m.mat(L.MUD, [206, 186, 160], 0.86) : m.mat(L.CONCRETE, [226, 214, 196], 0.86);
  sheet(m, X0, z1, X1, Z0, 0.004);
  sheet(m, b.x0, Z0, b.x1, -SHOP, 0.005);
  m.mat(L.PLANKS, [176, 152, 122], 0.85);
  under(m, X0, z1, X1, Z0, h);
  m.mat(L.WOOD, [214, 190, 160]);
  for (let z = z1 + 0.3; z < Z0 - 0.1; z += 0.52) pole(m, X0, h - 0.055, z, X1, h - 0.055, z + (r() - 0.5) * 0.06, 0.065, 0.055);
  // curtain in the doorway, drawn aside
  m.mat(L.WOOD, [160, 140, 114]).rod(b.x0 - 0.08, DOOR + 0.03, -SHOP + 0.06, b.x1 + 0.08, DOOR + 0.03, -SHOP + 0.06, 0.014, 6, 0.014, true);
  {
    const far = b.x0 > 1.5,
      a = far ? b.x1 - 0.2 : b.x0 - 0.06;
    folds(
      m,
      a,
      a + 0.26,
      0.08,
      DOOR + 0.02,
      -SHOP + 0.06,
      pick(r, [
        [120, 52, 50],
        [70, 88, 112],
        [150, 126, 84],
        [86, 108, 88],
      ] as RGB[]),
      r() < 0.5 ? L.QUILT : L.CLOTH,
      r,
    );
  }
  bulb(m, cx, h - 0.6, cz, 0.55);
  const wall = (i: number, f: (l: number) => void) => {
    S[i][1]();
    f(S[i][0]);
    m.pop();
  };
  ({ loom, sew, tin, store })[b.k](m, u, r, { X0, X1, z1, h, cx, cz, lz, wall });
  m.indoor = false;
  m.day = null;
  m.glow = g;
  m.cast = cast;
}
interface Box {
  X0: number;
  X1: number;
  z1: number;
  h: number;
  cx: number;
  cz: number;
  lz: number;
  wall: (i: number, f: (l: number) => void) => void;
}
const WOOL: RGB[] = [0x8a2028, 0x26345c, 0xd8c8a0, 0x4a5a34, 0xb0702c, 0x3a2420, 0x6a2a48, 0x9aa8a4].map(hex);
const wool = (m: MB, x: number, y: number, z: number, R: number, c: RGB) => {
  m.mat(L.CLOTH, c).lathe(x, y - R, z, [0, 0, R * 0.7, R * 0.3, R, R, R * 0.7, R * 1.7, 0, R * 2], 9);
};
/** Upright loom along the left wall, a carpet half done, balls of wool on strings over the heads of the weavers. */
function loom(m: MB, u: Unit, r: Rnd, q: Box) {
  const c = loomZ(u),
    x = 0.62,
    a = c - 1.1,
    b = c + 1.1,
    y1 = 0.98,
    H = 2.06;
  m.cast = 1;
  m.mat(L.WOOD, [206, 176, 138]);
  for (const z of [a - 0.09, b + 0.09]) {
    m.mat(L.PLANKS, [196, 168, 132]).box(x - 0.09, 0, z - 0.06, x + 0.09, H + 0.06, z + 0.06, 63);
    m.box(x - 0.3, 0, z - 0.05, x + 0.34, 0.09, z + 0.05, 63);
  }
  m.mat(L.WOOD, [196, 160, 118]);
  for (const y of [0.24, H - 0.06]) m.rod(x, y, a - 0.14, x, y, b + 0.14, 0.075, 12, 0.075, true);
  m.rod(x + 0.05, 1.5, a, x + 0.05, 1.5, b, 0.022, 7);
  m.cast = 0;
  const n = 90;
  for (let i = 0; i < n; i++) {
    const z = a + ((b - a) * (i + 0.5)) / n,
      X = x + (i % 2 ? 0.012 : -0.004);
    m.mat(L.CLOTH, [226, 216, 194], 0.86 + (i % 5) * 0.03);
    m.tq(X, y1 - 0.04, z + 0.004, X, y1 - 0.04, z - 0.004, X, H, z - 0.004, X, H, z + 0.004);
  }
  // the carpet as far as it is woven, its upper edge in steps where each of them works
  m.push()
    .move(x + 0.022, 0, b)
    .ry(Math.PI / 2);
  m.mat(L.CARPET, [255, 246, 238]);
  {
    const N = 11,
      k = (b - a) / N;
    for (let i = 0; i < N; i++) {
      const t = y1 + 0.012 * Math.round(3 * noise3(i * 0.9, 2, u.s * 9));
      m.face(i * k, 0.24, (i + 1) * k, t, 0, i / N, (t - 0.24) / 1.5, (i + 1) / N, 0);
    }
  }
  m.pop();
  m.push()
    .move(x - 0.02, 0, a)
    .ry(-Math.PI / 2);
  m.mat(L.CARPET, [170, 160, 150]).face(0, 0.24, b - a, y1, 0, 0, 0.5, 1, 0);
  m.pop();
  for (let i = 0; i < 13; i++) {
    const z = a + 0.1 + (i * (b - a - 0.2)) / 12,
      y = 1.66 + r() * 0.16,
      X = x + 0.13 + (i % 2) * 0.05,
      k = pick(r, WOOL);
    m.mat(L.CLOTH, k).rod(X, y, z, X - 0.05, H, z, 0.0025, 3);
    wool(m, X, y, z, 0.045 + r() * 0.012, k);
  }
  m.mat(L.PLANKS, [186, 160, 126]).box(1.13, 0.37, c - 0.95, 1.41, 0.415, c + 0.95, 63);
  for (const z of [c - 0.8, c + 0.8]) m.box(1.17, 0, z - 0.03, 1.37, 0.37, z + 0.03, 63);
  m.mat(L.KILIM, [240, 226, 214]);
  pad(m, 1.12, 0.415, c - 0.92, 1.42, 0.44, c + 0.92, 0.012, 0.004, 0.02);
  // comb and shears on the bench, the pattern on the wall
  m.mat(L.METAL, [150, 146, 140]).box(1.2, 0.44, c - 0.05, 1.3, 0.455, c + 0.05, 63);
  m.mat(L.WOOD).rod(1.25, 0.45, c + 0.05, 1.25, 0.45, c + 0.17, 0.012, 6);
  // the other side: skeins on pegs, baskets of balls, finished carpets rolled up
  q.wall(3, (l) => {
    m.mat(L.PLANKS, [172, 150, 120]).box(0.3, 1.7, 0, l - 0.3, 1.77, 0.03, 63);
    for (let z = 0.45; z < l - 0.4; z += 0.24) {
      const k = pick(r, WOOL),
        d = 0.55 + r() * 0.2;
      m.mat(L.WOOD).rod(z, 1.73, 0.02, z, 1.75, 0.12, 0.01, 5);
      folds(m, z - 0.055, z + 0.055, 1.74 - d, 1.75, 0.08, k, L.CLOTH, r);
    }
  });
  for (const [x2, z2, R] of [
    [q.X1 - 0.35, q.z1 + 1.75, 0.27],
    [q.X1 - 0.4, q.z1 + 2.4, 0.22],
  ]) {
    m.mat(L.STRAW, [214, 186, 138]).lathe(x2, 0, z2, [R * 0.75, 0, R, R * 0.9, R * 1.04, R, R * 0.92, R * 0.95, R * 0.8, R * 0.4], 16);
    for (let i = 0; i < 9; i++) {
      const t = r() * 6.28,
        d = r() * R * 0.6;
      wool(m, x2 + Math.cos(t) * d, R * 0.85 + r() * 0.05, z2 + Math.sin(t) * d, 0.06, pick(r, WOOL));
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = i < 3 ? 0.12 : 0.33,
      z = q.z1 + 0.16 + (i % 3) * 0.25 + (i > 2 ? 0.12 : 0);
    m.mat([L.CARPET, L.KILIM, L.STRIPE][i % 3], [236, 220, 214]).rod(q.X0 + 0.5, y, z, q.X1 - 0.12, y, z + 0.04, 0.12, 16, 0.12, true);
  }
  q.wall(0, (l) => {
    pic(m, G.PAPERS, 0.25, 1.3, 0.62, 1.8, 0.012, ...CAL);
    void l;
  });
  rug(m, L.KILIM, [236, 224, 214], q.X1 - 0.95, 0.012, q.cz + 0.3, 1.0, Math.min(2.2, q.lz - 1.6), 0.03);
  m.push().move(q.X1 - 0.8, 0, q.cz + 0.5);
  thermos(m, 0, 0.02, 0, 1);
  m.pop();
}
/** Hand-driven sewing machine, black with gold, facing +x: its wheel to the right of the tailor. */
function machine(m: MB, x: number, y: number, z: number, r: Rnd) {
  m.push()
    .move(x, y, z)
    .ry(Math.PI / 2);
  m.mat(L.WOOD, [176, 120, 70]).box(-0.25, 0, -0.11, 0.25, 0.05, 0.11, 63);
  m.mat(L.METAL, [30, 30, 33]).box(-0.22, 0.05, -0.085, 0.22, 0.075, 0.085, 63);
  m.box(0.1, 0.07, -0.06, 0.19, 0.25, 0.05, 63);
  m.box(-0.2, 0.235, -0.045, 0.19, 0.31, 0.045, 63);
  m.box(-0.21, 0.14, -0.035, -0.15, 0.3, 0.035, 63);
  m.mat(L.METAL, [170, 168, 160]).rod(-0.18, 0.15, 0, -0.18, 0.075, 0, 0.006, 5);
  m.mat(L.METAL, [178, 146, 74]).box(-0.1, 0.262, 0.0455, 0.08, 0.284, 0.047, 16);
  m.push()
    .move(0.2, 0.225, 0)
    .rz(-Math.PI / 2);
  m.mat(L.METAL, [52, 52, 54]).lathe(0, 0, 0, [0.075, 0, 0.082, 0.008, 0.075, 0.022, 0.055, 0.022, 0.05, 0.008, 0, 0.008], 16);
  m.pop();
  m.mat(L.METAL, [160, 158, 150]).rod(0.215, 0.225, 0.055, 0.29, 0.225, 0.055, 0.006, 5);
  m.mat(L.WOOD).rod(0.26, 0.225, 0.055, 0.31, 0.225, 0.055, 0.013, 7, 0.013, true);
  m.mat(L.CLOTH, pick(r, WOOL)).lathe(0.04, 0.31, 0, [0.02, 0, 0.022, 0.05, 0.012, 0.07, 0, 0.07], 8);
  m.pop();
}
/** Two tailors at a long table, finished clothes on a rail, bolts of cloth, an iron for coals. */
function sew(m: MB, u: Unit, r: Rnd, q: Box) {
  const [a, c] = tableZ(u);
  m.cast = 1;
  m.mat(L.PLANKS, [196, 168, 132]).box(0.22, 0.7, a, 0.86, 0.745, c, 63);
  for (const z of [a + 0.08, (a + c) / 2, c - 0.08]) for (const x of [0.28, 0.8]) m.box(x - 0.03, 0, z - 0.03, x + 0.03, 0.7, z + 0.03, 51);
  m.cast = 0;
  for (const z of machines(u)) {
    const k = pick(r, [
      [214, 208, 192],
      [74, 92, 112],
      [122, 134, 110],
      [96, 80, 72],
    ] as RGB[]);
    machine(m, 0.62, 0.745, z, r);
    /* the piece in work runs over the table and hangs down */ m.mat(L.CLOTH, k);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const z0 = z + 0.04 + (i * 0.42) / n,
        z2 = z + 0.04 + ((i + 1) * 0.42) / n,
        f = (v: number) => 0.83 + 0.012 * Math.sin(v * 31),
        g = (v: number) => 0.9 + 0.025 * Math.sin(v * 27 + 1);
      m.tq(0.42, f(z0) - 0.005, z2, 0.42, f(z0) - 0.005, z0, 0.42, f(z0), z0, 0.42, f(z2), z2);
      m.quad(0.42, f(z2), z2, 0.87, 0.775 + 0.01 * Math.sin(z2 * 31), z2, 0.87, 0.775 + 0.01 * Math.sin(z0 * 31), z0, 0.42, f(z0), z0);
      m.quad(g(z2), 0.42, z2, g(z0), 0.42, z0, 0.87, 0.775 + 0.01 * Math.sin(z0 * 31), z0, 0.87, 0.775 + 0.01 * Math.sin(z2 * 31), z2);
    }
    stool(m, 1.23, z, r, 0.43);
  }
  const mid = (a + c) / 2;
  m.mat(L.METAL, [70, 68, 66]).box(0.36, 0.745, mid - 0.11, 0.52, 0.8, mid + 0.11, 63);
  m.box(0.38, 0.8, mid - 0.09, 0.5, 0.87, mid + 0.07, 63);
  m.mat(L.WOOD, [170, 120, 76]).rod(0.44, 0.95, mid - 0.08, 0.44, 0.95, mid + 0.08, 0.016, 7, 0.016, true);
  for (const s of [-0.07, 0.07]) m.mat(L.METAL, [90, 88, 84]).rod(0.44, 0.87, mid + s, 0.44, 0.95, mid + s, 0.006, 4);
  for (let i = 0; i < 8; i++) m.mat(L.CLOTH, WOOL[i]).lathe(0.27 + (i % 2) * 0.05, 0.745, c - 0.4 + i * 0.045, [0.02, 0, 0.022, 0.06, 0.01, 0.09, 0, 0.09], 7);
  // cutting table by the right wall: cloth half cut, shears, a ruler, folded pieces under it
  if (q.lz > 3.6) {
    const x0 = q.X1 - 1.0,
      x1 = q.X1 - 0.36,
      z0 = q.z1 + 1.3,
      z1 = z0 + 1.5,
      T = 0.8;
    m.cast = 1;
    m.mat(L.PLANKS, [186, 158, 122]).box(x0, T - 0.04, z0, x1, T, z1, 63);
    for (const X of [x0 + 0.05, x1 - 0.05]) for (const Z of [z0 + 0.06, z1 - 0.06]) m.box(X - 0.03, 0, Z - 0.03, X + 0.03, T - 0.04, Z + 0.03, 51);
    m.box(x0 + 0.04, 0.26, z0 + 0.04, x1 - 0.04, 0.29, z1 - 0.04, 63);
    m.cast = 0;
    m.mat(L.CLOTH, [88, 104, 122]);
    pad(m, x0 - 0.01, T, z0 + 0.5, x1 - 0.05, T + 0.012, z1 - 0.1, 0.005, 0.004, 0.03, 0.02);
    m.mat(L.WOOD, [226, 196, 130]).box(x0 + 0.1, T + 0.014, z0 + 0.7, x0 + 0.13, T + 0.02, z0 + 1.3, 63);
    m.mat(L.METAL, [150, 150, 152]);
    for (const s of [-1, 1]) m.rod(x0 + 0.3 - s * 0.03, T + 0.022, z0 + 0.62, x0 + 0.3 + s * 0.02, T + 0.022, z0 + 0.86, 0.007, 5);
    for (let i = 0; i < 9; i++) {
      const Z = z0 + 0.22 + ((i / 3) | 0) * 0.48,
        Y = 0.29 + (i % 3) * 0.075;
      m.mat(
        L.CLOTH,
        pick(r, [
          [222, 214, 196],
          [92, 101, 112],
          [154, 138, 108],
          [79, 111, 136],
          [122, 98, 72],
        ] as RGB[]),
      );
      pad(m, x0 + 0.1, Y, Z - 0.17, x1 - 0.12, Y + 0.072, Z + 0.17, 0.03, 0.006, 0.04, 0.01);
    }
    for (let i = 0; i < 4; i++) {
      m.mat(L.CLOTH, pick(r, WOOL));
      pad(m, x0 + 0.08, T + i * 0.05, z0 + 0.05, x0 + 0.42, T + 0.048 + i * 0.05, z0 + 0.4, 0.02, 0.004, 0.04, 0.01);
    }
  }
  picSide(m, q.X0 + 0.012, a + 0.2, a + 0.6, 1.35, 1.9, 1, G.PAPERS, CAL, 0.95);
  q.wall(2, (l) => {
    clock(m, l * 0.5, 1.95);
  });
  // clothes ready to be fetched, bolts along the right wall
  m.mat(L.WOOD).rod(q.X1 - 1.45, 1.95, q.z1 + 0.42, q.X1, 1.95, q.z1 + 0.42, 0.018, 6);
  for (let x = q.X1 - 1.35; x < q.X1 - 0.12; x += 0.13) {
    m.mat(L.CLOTH, pick(r, [0xe4ded0, 0x5c6570, 0x9a8a6c, 0x3a4046, 0x4f6f88, 0x7a6248, 0xc9c2ae].map(hex)), 0.94);
    garment(m, x, 1.92, q.z1 + 0.42, r);
  }
  if (q.lz > 3.6) rackSide(m, q.X1 - 0.01, q.z1 + 1.1, Z0 - (u.back!.x0 > 1.5 ? 1.1 : 0.4), 0.15, 2.0, -1, G.CLOTH, 1, r, 0.3);
  m.mat(L.STRIPE, [220, 204, 196]);
  sheet(m, 0.95, q.z1 + 0.7, q.X1 - 0.5, Z0 - 0.5, 0.012);
  for (let i = 0; i < 26; i++) {
    const x = 0.95 + r() * 1.3,
      z = a + r() * (c - a);
    m.mat(L.CLOTH, pick(r, WOOL));
    m.push()
      .move(x, 0.018, z)
      .ry(r() * 6);
    m.quad(-0.05, 0, 0.012, 0.05, 0, 0.02, 0.04, 0.001, -0.012, -0.04, 0, -0.015);
    m.pop();
  }
}
/** Tin workshop: a stake to beat on, stove pipes and drums of stoves in the making, sheets against the wall. */
function tin(m: MB, u: Unit, r: Rnd, q: Box) {
  const x = q.cx - 0.1,
    z = tinZ(u),
    TIN: RGB = [150, 156, 160];
  m.cast = 1;
  m.mat(L.WOOD, [196, 166, 128]).lathe(x, 0, z + 0.55, [0.19, 0, 0.18, 0.4, 0, 0.401], 14);
  m.mat(L.METAL, [92, 92, 96]).rod(x, 0.38, z + 0.55, x, 0.72, z + 0.55, 0.03, 7);
  m.box(x - 0.2, 0.7, z + 0.5, x + 0.12, 0.77, z + 0.6, 63);
  m.push()
    .move(x + 0.12, 0.735, z + 0.55)
    .rz(-Math.PI / 2);
  m.lathe(0, 0, 0, [0.036, 0, 0.03, 0.08, 0.008, 0.19, 0, 0.195], 12);
  m.pop();
  m.mat(L.KILIM, [214, 200, 190]);
  pad(m, x - 0.32, 0.01, z - 0.3, x + 0.32, 0.22, z + 0.26, 0.05, 0.02, 0.08, 0.02);
  // stoves in rows behind, one without its lid; pipes standing in the corner
  for (let i = 0; i < 5; i++) {
    const X = q.X0 + 0.35 + i * 0.62;
    if (X > q.X1 - 0.3) break;
    for (let k = 0; k < (i % 2 ? 1 : 2); k++) {
      const y = k * 0.52;
      m.mat(L.METAL, TIN, 0.75 + r() * 0.25).lathe(
        X,
        y,
        q.z1 + 0.32,
        [
          0.2,
          0,
          0.215,
          0.015,
          0.215,
          0.24,
          0.222,
          0.25,
          0.215,
          0.26,
          0.21,
          0.46,
          0.22,
          0.47,
          ...(i === 2 ? [0.2, 0.47, 0.19, 0.1, 0, 0.1] : [0.2, 0.485, 0.06, 0.49, 0.06, 0.52, 0, 0.52]),
        ],
        18,
      );
      m.mat(L.PLAIN, [22, 19, 18]).box(X - 0.085, y + 0.1, q.z1 + 0.52, X + 0.085, y + 0.25, q.z1 + 0.54, 16);
    }
  }
  for (let i = 0; i < 14; i++) {
    const X = q.X1 - 0.1 - (i % 4) * 0.115,
      Z = q.z1 + 1.0 + ((i / 4) | 0) * 0.115;
    m.mat(L.METAL, TIN, 0.7 + r() * 0.3).lathe(X, 0, Z, [0.053, 0, 0.053, 1.0 + (i % 3) * 0.03, 0.05, 1.0 + (i % 3) * 0.03, 0.05, 0.6], 11);
  }
  q.wall(2, (l) => {
    for (let i = 0; i < 4; i++) {
      m.push()
        .move(l * 0.3 + i * 0.12, 0.01, 0.16 - i * 0.03)
        .rx(-0.12);
      m.mat(L.METAL, [168 - i * 8, 174 - i * 8, 178 - i * 8]).box(0, 0, 0, 1.0, 1.5 - i * 0.12, 0.003, 63);
      m.pop();
    }
    pic(m, G.TOOLS, 0.3, 1.2, 0.3 + Math.min(1, l * 0.25), 1.95, 0.02, 0, 0, 0.6, 1);
  });
  q.wall(3, (l) => {
    for (let i = 0; i < 6; i++) {
      const X = l - 0.5 - i * 0.24;
      if (X < 1.6) break;
      m.mat(L.METAL, [120, 118, 114]).rod(X, 1.85, 0.02, X, 1.88, 0.08, 0.006, 4);
      m.push()
        .move(X, 1.68, 0.05)
        .rx(Math.PI / 2);
      m.mat(L.METAL, TIN, 0.8 + r() * 0.2).lathe(
        0,
        0,
        0,
        i % 2 ? [0, 0, 0.1, 0.002, 0.13, 0.04, 0.125, 0.04, 0.1, 0.01, 0, 0.01] : [0.09, 0, 0.09, 0.05, 0.085, 0.05, 0.085, 0.005, 0, 0.005],
        14,
      );
      m.pop();
    }
  });
  // offcuts, a pail, dust of the trade
  for (let i = 0; i < 24; i++) {
    m.push()
      .move(x + (r() - 0.5) * 1.8, 0.012 + r() * 0.01, z + 0.5 + (r() - 0.3) * 1.3)
      .ry(r() * 6);
    m.mat(L.METAL, TIN, 0.8 + r() * 0.3).quad(-0.05, 0, 0.02, 0.06, 0.006, 0.012, 0.05, 0.002, -0.02, -0.04, 0, -0.012);
    m.pop();
  }
  jug(m, q.X0 + 0.3, 0, Z0 - 0.4, 1);
  barrel(m, q.X0 + 0.35, 0, Z0 - 0.95, r);
  q.wall(1, (l) => {
    if (u.back!.x0 > 1.5) pegs(m, l - 1.1, 3, r);
  });
}
/** Store: goods up to the ceiling, and a mattress, a carpet and tea where the shopkeeper rests at noon. */
function store(m: MB, u: Unit, r: Rnd, q: Box) {
  const left = u.back!.x0 < 1,
    food = u.trade === 'grocer' || u.trade === 'spice';
  q.wall(0, (l) => toshak(m, 0.03, l - 0.03, pick(r, WINE), r));
  rug(m, r() < 0.5 ? L.CARPET : L.KILIM, [246, 232, 224], q.cx, 0.012, q.z1 + 1.55, Math.min(2.1, q.X1 - q.X0 - 1.0), 1.25, 0.02);
  if (q.lz > 4) {
    m.push();
    tea(m, q.cx - 0.25, q.z1 + 1.5, r, 0.03, 0.05);
    m.pop();
  } else thermos(m, q.cx, 0.03, q.z1 + 1.2, 1);
  if (q.lz > 4) stove(m, q.X1 - 0.5, q.z1 + 1.9, q.h, q.z1, r);
  q.wall(0, () => {
    pic(m, G.PAPERS, 0.22, 1.32, 0.6, 1.85, 0.012, ...CAL);
    pic(m, G.PAPERS, q.X1 - q.X0 - 0.75, 1.4, q.X1 - q.X0 - 0.2, 1.8, 0.012, ...LAND);
  });
  // the wall opposite the doorway is stacked with goods, in front of it what came last
  const n = piles(u),
    from = Z0 - 0.35;
  m.cast = 1;
  for (let i = 0; i < n; i++) {
    const z = from - 0.3 - i * 0.62,
      x = left ? q.X1 - 0.38 : q.X0 + 0.38;
    if (food) {
      const k = 3 + ((r() * 3) | 0);
      for (let y = 0; y < k; y++) {
        if (i % 2)
          bag(
            m,
            x,
            y * 0.235,
            z,
            Math.PI / 2 + (r() - 0.5) * 0.12,
            pick(r, [
              [240, 232, 214],
              [232, 216, 184],
            ] as RGB[]),
            y % 2 === 0,
          );
        else
          sack(
            m,
            x,
            y * 0.3,
            z,
            r,
            true,
            pick(r, [
              [240, 214, 170],
              [236, 230, 216],
              [214, 196, 160],
            ] as RGB[]),
            Math.PI / 2,
          );
      }
    } else
      for (let y = 0; y < 4; y++) {
        const e = 0.24 + r() * 0.05;
        m.mat(L.BOXES, [255, 246, 232], 0.85 + r() * 0.15).box(x - 0.24, y * 0.42, z - e, x + 0.22 + r() * 0.05, y * 0.42 + 0.41, z + e, 63);
      }
  }
  m.cast = 0;
  if (food) {
    sackOpen(m, left ? q.X1 - 0.95 : q.X0 + 0.95, 0, from - 0.45, 0.42, r, () =>
      m.mat(L.NUTS).heap(left ? q.X1 - 0.95 : q.X0 + 0.95, 0.38, from - 0.45, 0.2, 0.2, 0.08),
    );
    crate(m, left ? q.X1 - 1.0 : q.X0 + 1.0, 0, from - 1.1, 0.5, 0.4, 0.2, -1, 0);
  }
  const s = left ? 2 : 3;
  q.wall(s, (l) => {
    const a = s === 2 ? 1.25 : 1.25,
      b = l - 1.35;
    if (b - a > 0.8 && !(s === 3 && q.lz > 4))
      rack(m, a, Math.min(b, a + 1.8), 0.5, 2.0, 0.01, food ? G.TINS : u.trade === 'hardware' ? G.PARTS : G.CHINA, 1, r, 0.26);
    else {
      m.mat(L.PLANKS, [178, 156, 126]).box(l * 0.6, 1.4, 0, l * 0.6 + 0.6, 1.43, 0.2, 63);
      radio(m, l * 0.6 + 0.3, 1.43, 0.1);
    }
  });
}
