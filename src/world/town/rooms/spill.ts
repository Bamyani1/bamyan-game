/** Goods that spill out of the shops: piles on both ends of the walk and things that hang from the roof over it. Nothing here is solid; the way in stays free. */
import { L, hex, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { openSack, sack } from '../house';
import { barrel, crate, cylinder, garment, shoe, tyre } from '../shop';
import { PLASTIC, ball, basin, deg, strip, tin } from './kit';
import { benched, spills, stepOf, type ShopAt } from './plan';
export { spills };
import { kindOf, roofline } from './awning';
const WEAR: RGB[] = [0x7a3a38, 0x3a5470, 0x9a7a48, 0x446650, 0xc8bda8, 0x5a4460, 0x456f74, 0x35383c, 0x93596c].map(hex);
type Pile = (m: MB, r: Rnd) => void;
const cartons: Pile = (m, r) => {
  let y = 0;
  for (let i = 0, n = 3 + r() * 3; i < n; i++) {
    const a = 0.18 + r() * 0.06,
      d = 0.14 + r() * 0.04,
      h = 0.19 + r() * 0.13,
      o = (r() - 0.5) * 0.08,
      k = 0.82 + r() * 0.18;
    m.mat(
      L.PLAIN,
      pick(r, [
        [178, 142, 98],
        [190, 156, 112],
        [166, 134, 98],
        [206, 200, 186],
      ] as RGB[]),
      k,
    ).box(o - a, y, -d, o + a, y + h, d, 55);
    m.mat(L.PLAIN, [142, 112, 76], k).box(o - 0.022, y, -d - 0.002, o + 0.022, y + h + 0.002, d + 0.002, 52);
    if (r() < 0.6)
      m.mat(
        L.PLAIN,
        pick(r, [
          [150, 48, 40],
          [44, 84, 126],
          [58, 110, 72],
        ] as RGB[]),
        k,
      ).box(o - a * 0.8, y + h * 0.3, d, o - 0.04, y + h * 0.7, d + 0.003, 16);
    y += h + 0.003;
  }
};
const bottles: Pile = (m, r) => {
  for (let i = 0; i < 6; i++) {
    const x = (i % 2) * 0.27 - 0.13,
      y = ((i / 2) | 0) * 0.29,
      z = (r() - 0.5) * 0.04;
    m.mat(L.BOTTLES, [235, 245, 250], 0.95).ubox(x - 0.125, y, z - 0.15, x + 0.125, y + 0.28, z + 0.15, 55);
  }
};
const crates =
  (...g: number[]): Pile =>
  (m, r) => {
    const n = 2 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++)
      crate(m, (r() - 0.5) * 0.05, i * 0.25, (r() - 0.5) * 0.05, 0.5, 0.36, 0.24, i === n - 1 ? pick(r, g) : -1, 0, i & 1 ? [235, 225, 205] : [255, 255, 255]);
  };
const bags =
  (g: number, tint: RGB = [255, 255, 255]): Pile =>
  (m, r) => {
    openSack(m, -0.16, 0, 0.02, r, g, tint, 0.42);
    sack(m, 0.2, 0, -0.12, r);
    if (r() < 0.6) sack(m, 0.1, 0.42, -0.14, r, true);
  };
const tubs: Pile = (m, r) => {
  for (let i = 0, y = 0; i < 6; i++, y += 0.055) basin(m, -0.1, y, 0, 0.21 - i * 0.004, 0.13, pick(r, PLASTIC));
  for (let i = 0, y = 0; i < 4; i++, y += 0.07) basin(m, 0.26, y, 0.04, 0.12, 0.24, pick(r, PLASTIC), 10);
};
const pans: Pile = (m, r) => {
  for (let i = 0, y = 0, R = 0.24; i < 4; i++) {
    deg(m, 0, y, 0, R, i & 1 ? [150, 148, 142] : [120, 118, 112], i === 3);
    y += R * 0.95;
    R *= 0.82;
  }
  void r;
};
const tins: Pile = (m, r) => {
  for (let i = 0; i < 7; i++)
    tin(
      m,
      i < 4 ? (i % 2) * 0.25 - 0.12 : (i % 3) * 0.02,
      i < 4 ? 0 : i < 6 ? 0.345 : 0.69,
      i < 4 ? ((i / 2) | 0) * 0.25 - 0.12 : i === 4 ? 0.12 : -0.12,
      1,
      pick(r, [
        [186, 148, 52],
        [170, 56, 44],
        [66, 108, 140],
      ] as RGB[]),
    );
};
const wheels: Pile = (m, r) => {
  for (let i = 0, n = 3 + r() * 3; i < n; i++) tyre(m, (r() - 0.5) * 0.06, i * 0.18, (r() - 0.5) * 0.05, 0.29, true);
};
const pipes: Pile = (m, r) => {
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.075;
    m.mat(i % 3 ? L.METAL : L.PLAIN, i % 3 ? [140, 142, 142] : [92, 120, 150]).rod(x, 0, 0.16, x * 0.8, 1.2 + r() * 0.6, -0.14, 0.024 + r() * 0.02, 7);
  }
  basin(m, 0.38, 0, 0, 0.14, 0.26, [120, 122, 122], 9);
};
const panels: Pile = (m, r) => {
  for (let i = 0; i < 3; i++) {
    m.push()
      .move((r() - 0.5) * 0.08, 0.02, i * 0.07 - 0.12)
      .rx(-0.2);
    m.mat(L.METAL, [176, 180, 184]).box(-0.29, 0, -0.022, 0.29, 0.98, 0.012);
    m.mat(L.SOLAR).face(-0.265, 0.03, 0.265, 0.95, 0.015, 0, 0, 1, 1);
    m.pop();
  }
};
const gas: Pile = (m, r) => {
  const c = pick(r, [
    [190, 60, 45],
    [60, 110, 160],
    [70, 130, 90],
  ] as RGB[]);
  for (const [x, y, z] of [
    [-0.18, 0, 0],
    [0.17, 0, 0.02],
    [0, 0.56, 0],
  ])
    cylinder(m, x, y, z, c);
};
const logs: Pile = (m, r) => {
  for (let i = 0; i < 10; i++) {
    const row = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3,
      k = i - [0, 4, 7, 9][row],
      x = (k - (3 - row) / 2) * 0.115;
    m.mat(L.WOOD, [206, 184, 152], 0.75 + r() * 0.3).rod(x, 0.06 + row * 0.1, -0.24, x, 0.06 + row * 0.1, 0.2 + r() * 0.08, 0.052, 6, 0.048, true);
  }
};
/** Sawn planks in a stack, some on end beside it. */
const boards: Pile = (m, r) => {
  for (let y = 0; y < 5; y++)
    for (let i = 0; i < 3; i++) m.mat(L.WOOD, [222, 192, 150], 0.72 + r() * 0.28).box(-0.62 + r() * 0.06, 0.03 + y * 0.055, -0.24 + i * 0.16, 0.6 + r() * 0.1, 0.075 + y * 0.055, -0.1 + i * 0.16);
  for (let i = 0; i < 4; i++) m.mat(L.WOOD, [214, 180, 136], 0.75 + r() * 0.25).rod(-0.5 + i * 0.3, 0, 0.2, -0.46 + i * 0.3 + r() * 0.05, 1.7 + r() * 0.5, -0.34, 0.045, 4);
};
const drums: Pile = (m, r) => barrel(m, 0, 0, 0, r);
const chairs: Pile = (m, r) => {
  const c = pick(r, PLASTIC);
  for (let i = 0; i < 5; i++) {
    const y = i * 0.075;
    m.mat(L.PLAIN, c, 0.9 + (i & 1) * 0.08).box(-0.2, 0.4 + y, -0.2, 0.2, 0.425 + y, 0.2, 63);
    m.box(-0.2, 0.42 + y, -0.21, 0.2, 0.84 + y, -0.185, 63);
  }
  for (const x of [-0.19, 0.16]) for (const z of [-0.19, 0.16]) m.box(x, 0, z, x + 0.03, 0.42, z + 0.03, 51);
};
const rail: Pile = (m, r) => {
  m.mat(L.METAL, [128, 130, 132]);
  for (const x of [-0.42, 0.42]) {
    m.rod(x, 0, 0, x, 1.5, 0, 0.014, 5);
    m.rod(x, 0.02, -0.2, x, 0.02, 0.2, 0.014, 4);
  }
  m.rod(-0.44, 1.5, 0, 0.44, 1.5, 0, 0.014, 5);
  for (let x = -0.34; x < 0.38; x += 0.17) {
    m.push()
      .move(x, 1.48, 0)
      .ry(1.1 + r() * 0.5);
    m.mat(L.CLOTH, pick(r, WEAR), 0.92);
    m.slack = (_x, y) => Math.min(0.4, -y * 0.45);
    garment(m, 0, 0, 0, r);
    m.slack = null;
    m.pop();
  }
};
const bolts: Pile = (m, r) => {
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.12;
    m.mat(
      L.FABRIC,
      pick(r, [
        [255, 255, 255],
        [235, 205, 185],
        [195, 212, 235],
      ] as RGB[]),
      0.92,
    ).rod(x, 0, 0.1, x * 0.9, 0.95 + r() * 0.2, -0.12, 0.058, 8, 0.058, true);
  }
};
const shoes: Pile = (m, r) => {
  cartons(m, r);
  for (let i = 0; i < 4; i++) {
    m.mat(L.PLAIN, pick(r, [0x1c1a1a, 0x4a3020, 0x7a5030, 0x2f4666].map(hex)));
    shoe(m, 0.3 + (i % 2) * 0.1, 0, i > 1 ? 0.18 : -0.12);
  }
};
/** The way in goes here. */ const none: Pile = () => {};
const PILES: Record<string, Pile[]> = {
  grocer: [bottles, cartons, tins, bags(L.NUTS)],
  greens: [crates(L.POTATO, L.REDFRUIT, L.GREENS, L.APRICOT), bags(L.POTATO), crates(L.REDFRUIT, L.GREENS)],
  driedfruit: [bags(L.NUTS), cartons, crates(L.APRICOT, L.NUTS)],
  spice: [bags(L.NUTS, [230, 190, 130]), tins],
  flour: [bags(L.NUTS, [250, 235, 200]), bags(L.POTATO)],
  bakery: [bags(L.NUTS, [250, 240, 220]), logs],
  cloth: [rail, bolts],
  tailor: [rail, bolts],
  shoes: [shoes, cartons],
  hardware: [pipes, tins, tubs],
  pots: [pans, tubs],
  plastic: [tubs, chairs],
  stoves: [pipes, pans],
  moto: [wheels, tins, drums],
  tyres: [wheels, drums],
  solar: [panels, cartons],
  gas: [gas],
  firewood: [logs, bags(L.NUTS, [70, 62, 58])],
  toys: [chairs, cartons],
  books: [cartons],
  mobile: [cartons],
  photo: [cartons],
  pharmacy: [cartons],
  carpet: [bolts],
  handicraft: [bolts, tubs],
  butcher: [drums],
  kebab: [bottles, chairs],
  tea: [bottles, chairs],
  hotel: [chairs, bottles],
  barber: [chairs],
  carpenter: [pipes, logs],
  jewel: [cartons],
};
export function spill(m: MB, u: Unit, oh: number) {
  if (!spills(u)) return;
  const w = u.w,
    r = rng((u.s * 211.7) % 1),
    P = (u.biz?.kind === 'timber' ? [boards, logs, boards] : PILES[u.trade]) ?? [cartons],
    z = 1.55;
  m.glow = 60;
  m.cast = 1;
  const way = stepOf(u as unknown as ShopAt).way,
    at = (x: number, f: Pile) => {
      if (way !== null && Math.abs(x - way) < 0.55) {
        f = none;
      }
      m.push()
        .move(x, 0, z + (r() - 0.5) * 0.12)
        .ry((r() - 0.5) * 0.3);
      f(m, r);
      m.pop();
    },
    o = (r() * P.length) | 0;
  at(w - 0.52, P[o]);
  if (w > 3.4 && r() < 0.6) at(w - 1.2, P[(o + 1) % P.length]);
  if (!benched(u) && r() < 0.75) at(0.5, P[(o + 1) % P.length]);
  // on strings under the front beam
  if (kindOf(u) === 5) return void (m.glow = 0);
  const R = roofline(u, oh),
    Z = R.d - 0.14,
    hang = (x: number, l: number) => {
      const y = R.at(x, Z) - 0.1;
      m.mat(L.PLAIN, [180, 170, 150]).rod(x, y - l, Z, x, y, Z, 0.003, 3);
      return y - l;
    };
  for (let x = 0.35 + r() * 0.2; x < w - 0.3; x += 0.24 + r() * 0.22) {
    switch (u.trade) {
      case 'cloth':
      case 'tailor':
        if (r() < 0.7) {
          m.mat(L.CLOTH, pick(r, WEAR), 0.94);
          garment(m, x, hang(x, 0.02), Z, r);
        }
        break;
      case 'plastic':
      case 'toys':
      case 'hardware': {
        const y = hang(x, 0.08 + r() * 0.2),
          c = pick(r, PLASTIC);
        if (r() < 0.45) ball(m, x, y - 0.1, Z, 0.1, c);
        else basin(m, x, y - 0.22, Z, 0.11, 0.21, c, 9);
        break;
      }
      case 'pots':
      case 'stoves': {
        const y = hang(x, 0.05 + r() * 0.15);
        m.push()
          .move(x, y - 0.13, Z)
          .rx(1.45);
        m.mat(L.METAL, [156, 154, 146]).lathe(0, 0, 0, [0.1, 0, 0.13, 0.05, 0.125, 0.05, 0.095, 0.01, 0, 0.01], 11);
        m.pop();
        break;
      }
      case 'shoes': {
        const y = hang(x, 0.12 + r() * 0.2);
        m.mat(L.PLAIN, pick(r, WEAR));
        m.push()
          .move(x, y - 0.05, Z)
          .rx(1.35);
        shoe(m, 0, 0, 0);
        m.pop();
        break;
      }
      case 'grocer':
      case 'spice':
      case 'driedfruit':
        if (r() < 0.6) {
          const y = R.at(x, Z) - 0.1;
          strip(m, x, y - 0.4 - r() * 0.2, y, Z, r);
        }
        break;
      default:
        if (r() < 0.12) {
          const y = hang(x, 0.1);
          m.mat(
            L.PLAIN,
            pick(r, [
              [214, 208, 196],
              [120, 150, 170],
              [190, 110, 100],
            ] as RGB[]),
          ).lathe(x, y - 0.24, Z, [0.02, 0, 0.09, 0.05, 0.085, 0.15, 0.02, 0.24], 7, 1, 0.6);
        }
    }
  }
  m.glow = 0;
  m.cast = 2;
}
