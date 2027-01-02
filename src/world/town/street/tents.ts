/** Draws the stalls of tents_plan.ts: umbrellas and tarpaulins over tables. */
import type { Misc } from '../layout';
import { hex, L, pick, rng, type MB, type RGB } from '../mb';
import { across } from './birds';
import { booth } from './booth';
import { ACROSS, BOOTH, MONEY, ROOFED, SACKS } from './tents_plan';
import { bulb } from '../shop';
import { bed, parasol } from './draw';
import { openSack, sack } from '../house';
import { SHEETS } from './sarai';
import { counterful } from './sarai_ware';
/** Mostly red as seen from above, some orange, white and blue. */ const TOPS: RGB[] = [0xb8382f, 0xa93232, 0xc4473a, 0xd06a34, 0xdcd8cc, 0x35609a, 0xd9d4c4].map(hex),
  GOODS = ['cloth', 'socks', 'house', 'yarn', 'hats', 'cosmetics', 'trims', 'socks'];
const JUTE: RGB[] = [0xf2efe6, 0xe6dcc4, 0xd8c8a0, 0xeae6da, 0xc8b48c].map(hex),
  CART: RGB[] = [[120, 160, 190], [215, 195, 165], [140, 175, 140], [200, 120, 90]];
/** Flour, rice and sugar by the sack: in a pile on boards, or on a hand cart (karachi) that somebody pushes away. */
function sacks(m: MB, o: Misc, lod: number) {
  const r = rng((o.s * 9.1 + 0.37) % 1),
    cart = r() < 0.5,
    c = pick(r, JUTE),
    rows = cart ? 2 + ((r() * 2) | 0) : 3 + ((r() * 3) | 0),
    y = cart ? 0.77 : 0.1;
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.cast = lod ? 0 : 1;
  if (cart) bed(m, r, pick(r, CART), lod);
  else m.mat(L.PLANKS, [186, 164, 134]).box(-1, 0, -0.5, 1, 0.1, 0.5, 63 - 8);
  const from = m.vn;
  if (lod) m.mat(L.SACK, c, 0.9).box(-0.84, y, -0.44, 0.84, y + rows * 0.27, 0.44, 63 - 8);
  else {
    for (let k = 0; k < rows; k++) for (let i = 0; i < 4 - (k === rows - 1 ? ((r() * 3) | 0) : 0); i++) sack(m, -0.63 + i * 0.42, y + k * 0.27 - 0.03, 0.02, r, true, r() < 0.8 ? c : pick(r, JUTE), 1.5708 + (r() - 0.5) * 0.12);
    if (!cart) openSack(m, 1.25, 0, 0.2, r, L.NUTS, [236, 226, 200], 0.55);
  }
  if (o.pack) m.owned(from, o.pack);
}
/** x runs along the lane; buyers come from both sides. */
/** Along a street, after the videos of Jada-e Maiwand: pink, red, yellow, green and blue, faded. */ const KERB: RGB[] = [0xc96a8c, 0xb8382f, 0xd0a83a, 0x3f7a52, 0x35609a, 0xc4473a, 0xd9d4c4].map(hex);
export function tent(m: MB, o: Misc, lod: number) {
  if (o.a === BOOTH) return booth(m, o, lod);
  if (o.a === ACROSS) return across(m, o, lod);
  if (o.a === SACKS) return sacks(m, o, lod);
  const money = o.a === MONEY || o.a === ROOFED,
    r = rng((o.s * 7.7 + 0.13) % 1),
    top = pick(r, o.a ? KERB : TOPS),
    flat = r() < 0.3,
    /* at the kerb no pale cloth: from the street it reads as a block of concrete */ c = pick(r, o.a ? SHEETS.filter((_, i) => i !== 2 && i !== 5 && i !== 6) : SHEETS);
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.cast = 2;
  if (flat && o.a !== ROOFED) {
    /* a tarpaulin on four poles, lower at the back */ const a = 1.5,
      b = 1.15,
      h = (x: number, z: number) => 2.35 + z * 0.12 + 0.05 * x;
    m.mat(L.WOOD, [206, 190, 166]);
    for (const x of [-a, a]) for (const z of [-b, b]) m.rod(x, 0, z, x, h(x, z) + 0.05, z, 0.028, lod ? 3 : 5);
    const n = lod ? 1 : 4,
      sag = (i: number, j: number) => (lod ? 0 : -0.16 * (1 - (2 * i - 1) ** 2) * (1 - (2 * j - 1) ** 2));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const P = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]].map(([s, t]) => {
          const x = -a - 0.15 + ((2 * a + 0.3) * s) / n,
            z = -b - 0.15 + ((2 * b + 0.3) * t) / n;
          return [x, h(x, z) + sag(s / n, t / n), z] as const;
        });
        m.mat(L.CLOTH, top).tq(...P[0], ...P[1], ...P[2], ...P[3]);
        m.mat(L.CLOTH, top, 0.6).tq(P[1][0], P[1][1] - 0.012, P[1][2], P[0][0], P[0][1] - 0.012, P[0][2], P[3][0], P[3][1] - 0.012, P[3][2], P[2][0], P[2][1] - 0.012, P[2][2]);
      }
  } else if (o.a !== ROOFED) parasol(m, (r() - 0.5) * 0.5, 0.36, 0, 1.45 + r() * 0.3, top, r() < 0.65 ? top : hex(0xe2ded2), (r() - 0.5) * 0.1, lod);
  // a table with a cloth down to the ground, goods on it and cartons beneath
  const w = 0.92,
    d = 0.42,
    y = 0.82;
  m.cast = lod ? 0 : 1;
  m.mat(L.CLOTH, c, 0.85).box(-w, 0.08, -d, w, y, d, 1 | 2 | 16 | 32);
  m.mat(L.PLANKS, [186, 164, 134]).box(-w - 0.03, y - 0.02, -d - 0.03, w + 0.03, y + 0.01, d + 0.03, 4);
  const from = m.vn;
  if (lod) {
    /* from further away the goods are one heap of their colour */ if (o.a) m.mat(L.CLOTH, money ? hex(0xa9a08c) : pick(r, KERB), 0.9).box(-w + 0.07, y + 0.01, -d + 0.06, w - 0.07, y + 0.13 + r() * 0.1, d - 0.06, 1 | 2 | 4 | 16 | 32);
    if (o.pack) m.owned(from, o.pack);
    return;
  }
  const g = money ? 'money' : pick(r, GOODS);
  for (const s of [0, 1]) {
    m.push();
    if (s) m.ry(Math.PI);
    m.move(0, 0, d + 0.02);
    counterful(m, g, -w + 0.04, w - 0.04, y + 0.012, 0.42, r);
    m.pop();
  }
  if (!money) m.mat(L.BOXES, [220, 200, 170]).ubox(w + 0.06, 0, -0.3, w + 0.44, 0.34, 0.1, 63);
  if (o.a !== ROOFED && (r() < 0.6 || o.pack)) bulb(m, 0.2, 1.75, 0.05, 0.4);
  /* goods, cartons and bulb are gone once the seller has packed up; the table and its umbrella stay */ if (o.pack) m.owned(from, o.pack);
}
