/** What the traders of Chicken Street set out before their shops (City.traders): carpets over the rail upstairs and under the awning, rolled and folded ones on the step, cases of silver and lapis, embroidered coats, brass and blue glazed ware. Local frame as in front.ts; nothing here is solid. */
import { L, hex, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { kindOf, roofline } from '../rooms/awning';
import { pad } from '../rooms/furn';
import { birdShop } from './birds';
import { topOf } from './board';
import { flowers } from './flowers';
import { beads, counterful } from './sarai_ware';
const set = (...a: number[]) => a.map(hex),
  RUGS: [number, RGB][] = [
    [L.CARPET, [255, 255, 255]],
    [L.KILIM, [255, 246, 236]],
    [L.CARPET, [206, 176, 196]],
    [L.CARPET, [255, 214, 160]],
    [L.STRIPE, [236, 226, 236]],
    [L.CARPET, [150, 140, 196]],
    [L.KILIM, [204, 216, 226]],
    [L.CARPET, [216, 150, 140]],
  ],
  COAT = set(0x6a2430, 0x23405e, 0x2e5a44, 0x4a2c58, 0x8a5a2a, 0x2a2a30, 0xb08a50),
  TRIM = set(0xd8b45a, 0xe6dcc4, 0xb8322c, 0x3aa6a0),
  BLUE = set(0x2fa39c, 0x2f8fb0, 0x3fb3a0, 0x2b6fa8),
  LAPIS = set(0x1d3c94, 0x24479f, 0x16307a),
  SKIN = set(0xd9c8a4, 0xb58e5c, 0x8a6238),
  PAINT = set(0x8fb8cc, 0xa9c4c0, 0xd8cdb4, 0x7f9fb8),
  BRASS: RGB = [202, 164, 84];
const q = (u: Unit, k: number) => (u.s * k) % 1;
/** A carpet hanging from y1 down to y0, with its fringe; `back` where one sees behind it. */
function hungRug(m: MB, [t, c]: [number, RGB], x0: number, x1: number, y0: number, y1: number, z: number, k: number, lod: number, back = false) {
  m.mat(t, c, k);
  if (t === L.CARPET) m.face(x0, y0, x1, y1, z);
  else m.face(x0, y0, x1, y1, z, 0, 0, 1, (y1 - y0) / (x1 - x0));
  if (lod) return;
  m.mat(L.CLOTH, [214, 202, 176], k);
  const n = Math.round((x1 - x0) / 0.1);
  for (let i = 0; i < n; i++) m.face(x0 + ((i + 0.2) * (x1 - x0)) / n, y0 - 0.06, x0 + ((i + 0.75) * (x1 - x0)) / n, y0, z);
  if (back) m.mat(t, c, k * 0.45).quad(x1, y0, z - 0.012, x0, y0, z - 0.012, x0, y1, z - 0.012, x1, y1, z - 0.012, 0, 0, 1, 1);
}
/** A narrow balcony over the board with carpets over its rail, which come in with the other goods: gives the mark from which on. */
function balcony(m: MB, u: Unit, lod: number) {
  const r = rng(q(u, 71.3)),
    y = topOf(u) + 0.06,
    top = y + 1.02,
    w = u.w,
    c = PAINT[(q(u.of ? { ...u, s: u.of.s } : u, 31) * PAINT.length) | 0];
  m.mat(L.PLAIN, c).box(0, y - 0.1, 0, w, y, 0.62, lod ? 8 | 16 : 4 | 8 | 16 | 3);
  m.mat(L.METAL, c).box(0, top, 0.57, w, top + 0.04, 0.61, lod ? 16 : 63 - 3);
  if (!lod) for (let i = 0; i <= 8; i++) m.box((i * (w - 0.03)) / 8, y, 0.58, (i * (w - 0.03)) / 8 + 0.03, top, 0.6, 1 | 2 | 16);
  const a = m.here();
  for (let x = 0.12 + r() * 0.25; u.open && x < w - 0.8; ) {
    const l = Math.min(w - 0.08 - x, 0.85 + r() * 0.6),
      rug = pick(r, RUGS),
      k = 0.86 + r() * 0.14;
    hungRug(m, rug, x, x + l, y - 0.06 + r() * 0.2, top + 0.05, 0.635, k, lod);
    if (!lod) m.mat(rug[0], rug[1], k).quad(x, top + 0.05, 0.635, x + l, top + 0.05, 0.635, x + l, top + 0.05, 0.55, x, top + 0.05, 0.55, 0, 0, 1, 0.1);
    x += l + 0.06 + (r() < 0.3 ? 0.7 : r() * 0.15);
  }
  return a;
}
/** Folded carpets, one on the other, on two beams. */
function folded(m: MB, x: number, z: number, w: number, d: number, n: number, r: Rnd) {
  m.mat(L.WOOD, [150, 116, 78]);
  for (const a of [0.12, w - 0.2]) m.box(x + a, 0, z, x + a + 0.08, 0.08, z + d, 1 | 2 | 16 | 4);
  for (let i = 0, y = 0.08; i < n; i++) {
    const h = 0.055 + r() * 0.03,
      o = r() * 0.07;
    m.mat(...pick(r, RUGS), 0.8 + r() * 0.2);
    pad(m, x + o, y, z + r() * 0.05, x + w - r() * 0.07, y + h, z + d - r() * 0.05, 0.025, 0.004, 0.06);
    y += h;
  }
}
function rolled(m: MB, x: number, z: number, n: number, r: Rnd) {
  for (let i = 0; i < n; i++) m.mat(...pick(r, RUGS), 0.85 + r() * 0.15).rod(x + i * 0.22, 0, z + (i & 1) * 0.1, x + i * 0.2 - 0.05, 1.5 + r() * 0.5, z - 0.25, 0.1, 10, 0.1, true);
}
/** A case of glass on a wooden foot: silver and stones on three boards. The pane itself is not drawn. */
function vitrine(m: MB, x0: number, x1: number, z1: number, r: Rnd, stones: boolean) {
  const d = 0.42,
    z0 = z1 - d,
    c = pick(r, set(0xc9b084, 0x8a5a38, 0xc4c6c4));
  m.mat(L.WOOD, c).box(x0, 0, z0, x1, 0.52, z1, 1 | 2 | 4 | 16);
  m.mat(L.VELVET, pick(r, set(0x3a2030, 0x26304e, 0xd9cfb8, 0x4a1c24))).face(x0 + 0.02, 0.52, x1 - 0.02, 1.8, z0 + 0.015);
  m.mat(L.METAL, pick(r, set(0xb89a58, 0x9a9c9a, 0x5a4a3a)));
  for (const x of [x0, x1 - 0.025]) for (const z of [z0, z1 - 0.025]) m.box(x, 0.52, z, x + 0.025, 1.8, z + 0.025, 1 | 2 | 16 | 32);
  m.box(x0, 1.8, z0, x1, 1.84, z1, 63);
  for (const [i, y] of [0.54, 0.96, 1.38].entries()) {
    if (i) m.mat(L.PLAIN, [150, 172, 172]).box(x0 + 0.02, y - 0.014, z0 + 0.02, x1 - 0.02, y, z1 - 0.04, 4 | 16);
    m.push().move(0, 0, z1 - 0.05);
    if (stones && i !== 1) lapis(m, x0 + 0.05, x1 - 0.05, y, d - 0.1, r);
    else counterful(m, i === 1 && r() < 0.5 ? 'beads' : 'jewel', x0 + 0.05, x1 - 0.04, y, d - 0.1, r);
    m.pop();
  }
}
/** Bowls, boxes, eggs and raw pieces of lapis lazuli. */
function lapis(m: MB, a: number, b: number, y: number, d: number, r: Rnd) {
  for (let x = a + 0.07; x < b - 0.05; x += 0.15) {
    const k = r(),
      z = -d * (0.3 + r() * 0.3);
    m.mat(L.PLAIN, pick(r, LAPIS), 1.1);
    if (k < 0.3) m.lathe(x, y, z, [0.03, 0, 0.065, 0.05, 0.058, 0.05, 0.02, 0.015, 0, 0.012], 9);
    else if (k < 0.55) {
      m.box(x - 0.06, y, z - 0.04, x + 0.06, y + 0.055, z + 0.04, 55);
      m.mat(L.METAL, BRASS).box(x - 0.062, y + 0.036, z - 0.042, x + 0.062, y + 0.042, z + 0.042, 51);
    } else if (k < 0.75) m.lathe(x, y, z, [0.012, 0, 0.034, 0.035, 0.026, 0.075, 0, 0.095], 8);
    else for (let i = 0; i < 3; i++) m.mat(L.PLAIN, pick(r, LAPIS), 0.9 + r() * 0.4).lathe(x + (i - 1) * 0.045, y, z + (i % 2) * 0.04, [0.03, 0, 0.034, 0.02, 0.015, 0.05, 0, 0.052], 5);
  }
}
/** An embroidered coat or a sheepskin on a hanger; its middle at x, the shoulders at y. */
function coat(m: MB, x: number, y: number, z: number, turn: number, r: Rnd) {
  const skin = r() < 0.35,
    stripe = !skin && r() < 0.3,
    c = pick(r, skin ? SKIN : COAT),
    e = skin ? hex(0xe9e0cc) : pick(r, TRIM),
    l = skin || r() < 0.6 ? 0.95 + r() * 0.2 : 0.62,
    W = 0.2,
    D = 0.07;
  m.push().move(x, y, z).ry(turn);
  m.mat(L.METAL, [90, 90, 90]).rod(0, 0.02, 0, 0, 0.1, 0, 0.006, 3);
  m.mat(stripe ? L.STRIPE : skin ? L.PLAIN : L.CLOTH, stripe ? [150, 170, 140] : c).lathe(0, -l, 0, [1.12, 0, 0.95, l * 0.45, 1, l * 0.86, 0.72, l * 0.95, 0.22, l, 0, l], 10, W, D);
  for (const s of [-1, 1]) {
    m.mat(stripe ? L.STRIPE : skin ? L.PLAIN : L.CLOTH, stripe ? [150, 170, 140] : c, 0.94).rod(s * W * 0.84, -0.07, 0, s * W * 1.35, -0.56, 0.02, 0.052, 6, 0.045);
    m.mat(L.CLOTH, e).rod(s * W * 1.31, -0.52, 0.018, s * W * 1.37, -0.58, 0.02, skin ? 0.06 : 0.05, 6);
  }
  /* the worked edge down the front, round the neck and the hem */ m.mat(L.CLOTH, e);
  m.face(-0.03, -l + 0.02, 0.03, -0.05, D * 1.14);
  m.lathe(0, -l - 0.005, 0, [1.15, 0, 1.13, 0.055], 10, W, D);
  m.lathe(0, -0.05, 0, [0.5, 0, 0.3, 0.06], 8, W, D * 1.5);
  if (!skin) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.box(s * 0.09 - 0.022, -0.2 - i * 0.1, D * 0.9, s * 0.09 + 0.022, -0.16 - i * 0.1, D * 1.06, 16 | 4);
  m.pop();
}
function coats(m: MB, x0: number, x1: number, z: number, r: Rnd) {
  m.mat(L.METAL, [150, 152, 152]);
  for (const x of [x0, x1]) {
    m.rod(x, 0, z, x, 1.62, z, 0.016, 5);
    m.rod(x, 0.02, z - 0.22, x, 0.02, z + 0.22, 0.016, 4);
  }
  m.rod(x0, 1.62, z, x1, 1.62, z, 0.014, 5);
  for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.15) coat(m, x, 1.54, z, 1.15 + r() * 0.35, r);
}
/** An ewer with a long neck, a handle and a spout. */
function ewer(m: MB, x: number, y: number, z: number, s: number, c: RGB, r: Rnd) {
  const a = r() * 6;
  m.push().move(x, y, z).ry(a);
  m.mat(L.METAL, c).lathe(0, 0, 0, [0.06 * s, 0, 0.035 * s, 0.03 * s, 0.09 * s, 0.12 * s, 0.08 * s, 0.18 * s, 0.025 * s, 0.25 * s, 0.022 * s, 0.34 * s, 0.045 * s, 0.37 * s, 0.01, 0.42 * s, 0, 0.43 * s], 9);
  m.rod(0.08 * s, 0.12 * s, 0, 0.16 * s, 0.33 * s, 0, 0.014 * s, 4, 0.008 * s);
  m.rod(-0.03 * s, 0.34 * s, 0, -0.12 * s, 0.25 * s, 0, 0.007 * s, 4);
  m.rod(-0.12 * s, 0.25 * s, 0, -0.085 * s, 0.14 * s, 0, 0.007 * s, 4);
  m.pop();
}
/** Two steps of planks with brass and blue glazed bowls, big trays leaning behind. */
function antiques(m: MB, x0: number, x1: number, z1: number, r: Rnd) {
  const row = (y: number, z: number, h: number) => {
    for (let x = x0 + 0.12; x < x1 - 0.06; x += 0.2 + r() * 0.06) {
      const k = r();
      if (k < 0.36) ewer(m, x, y, z, 0.7 + r() * 0.5, r() < 0.7 ? BRASS : [150, 96, 66], r);
      else if (k < 0.82) {
        const c = pick(r, BLUE),
          R = 0.07 + r() * 0.04,
          n = 1 + ((r() * 4) | 0),
          pr = [R * 0.4, 0];
        for (let i = 0; i < n; i++) pr.push(R, 0.05 + i * 0.026, R * 0.92, 0.054 + i * 0.026);
        m.mat(L.PLAIN, c).lathe(x, y, z, [...pr, R * 0.35, n * 0.026, 0, n * 0.026], 10);
      } else m.mat(L.PLAIN, pick(r, BLUE), 0.9).lathe(x, y, z, [0.045, 0, 0.085, 0.08, 0.075, 0.15, 0.035, 0.19, 0.05, h], 9);
    }
  };
  m.mat(L.PLANKS, [176, 140, 98]).box(x0, 0, z1 - 0.34, x1, 0.34, z1, 1 | 2 | 4 | 16);
  m.box(x0, 0, z1 - 0.7, x1, 0.68, z1 - 0.34, 1 | 2 | 4 | 16);
  row(0.34, z1 - 0.16, 0.24);
  row(0.68, z1 - 0.48, 0.24);
  for (const s of [0.2, 0.75]) {
    m.push().move(x0 + (x1 - x0) * s, 0.9, z1 - 0.66).rx(1.4);
    m.mat(L.METAL, r() < 0.7 ? BRASS : [160, 104, 70]).lathe(0, 0, 0, [0.24, 0.012, 0.23, 0.02, 0.19, 0.004, 0, 0.008], 14);
    m.pop();
  }
}
/** A lamp of pierced brass or coloured glass on a chain. */
function lantern(m: MB, x: number, y1: number, z: number, r: Rnd) {
  const y = y1 - 0.42 - r() * 0.15;
  m.mat(L.METAL, BRASS, 0.8).rod(x, y + 0.24, z, x, y1, z, 0.004, 3);
  m.lathe(x, y, z, [0, 0, 0.05, 0.03, 0.02, 0.05], 6);
  m.mat(L.PLAIN, pick(r, set(0x2f8f9a, 0xb5562e, 0x2f4f9a, 0x4f8a4a))).lathe(x, y + 0.04, z, [0.04, 0, 0.075, 0.06, 0.04, 0.14], 8);
  m.mat(L.METAL, BRASS, 0.9).lathe(x, y + 0.17, z, [0.055, 0, 0.03, 0.06, 0, 0.08], 6);
}
/** Goods under the front edge of the awning, clear of the way in. */
function under(m: MB, u: Unit, oh: number, r: Rnd, f: (x: number, y: number, z: number) => void, d: number) {
  const R = roofline(u, oh),
    Z = R.d - 0.16;
  for (let x = 0.3; x < u.w - 0.25; x += d * (0.85 + r() * 0.4)) f(x, R.at(x, Z) - 0.12, Z);
}
/** Sets out the goods of a shop and gives the mark of the first of them, so that the common piles stay away; null if it leaves the shop to those. */
export function outside(m: MB, u: Unit, oh: number, lod: number): number[] | null {
  const b = u.biz!,
    w = u.w,
    t = b.kind,
    roof = kindOf(u) !== 5,
    wide = b.step >= 2,
    r = rng(q(u, 97.7));
  if (!b.trader) return null;
  m.cast = lod ? 0 : 1;
  m.glow = 0;
  const a = b.trader === 'rail' ? balcony(m, u, lod) : m.here();
  if (!u.open || !/carpet|handicraft|jewel|birds|florist/.test(t)) return null;
  m.glow = 60;
  if (t === 'birds' || t === 'florist') {
    if (lod) return a;
    const R = roofline(u, oh);
    if (t === 'florist') flowers(m, u, r);
    else birdShop(m, u, oh, r, roof ? R.d : 0, (x) => R.at(x, R.d - 0.2));
    return a;
  }
  if (t === 'carpet') {
    /* beside the way in, and two small ones from the board where nobody has painted a name */ hungRug(m, pick(r, RUGS), w - 1.2, w - 0.16, 0.42, oh - 0.02, 0.13, 0.95, lod);
    if (lod) return a;
    if (wide) {
      folded(m, w - 1.45, 1.2, 1.25, 0.75, 6 + ((r() * 6) | 0), r);
      if (r() < 0.6) rolled(m, 0.3, 1.5, 3 + ((r() * 3) | 0), r);
    }
    if (roof && r() < 0.7) {
      const R = roofline(u, oh),
        Z = R.d - 0.1,
        x = 0.1 + r() * 0.2;
      hungRug(m, pick(r, RUGS), x, x + 0.95, 0.75, R.at(x, Z) - 0.08, Z, 1, 0, true);
    }
  } else if (t === 'jewel') {
    if (lod) return a;
    vitrine(m, 0.28, Math.min(1.65, w - 1.6), Math.min(0.72, b.step - 0.1), r, (b.look ?? 0) % 2 > 0);
  } else {
    const k = (b.look ?? 0) % 3;
    if (lod) return a;
    if (k === 0) {
      if (wide) antiques(m, 0.2, 1.5, 2, r);
      if (roof) under(m, u, oh, r, (x, y, z) => lantern(m, x, y, z, r), 0.45);
    } else if (k === 1) {
      if (wide) coats(m, w - 1.6, w - 0.25, 1.6, r);
      if (roof) under(m, u, oh, r, (x, y, z) => coat(m, x, y, z, (r() - 0.5) * 0.5, r), 0.62);
      else for (const x of [0.5, 1]) coat(m, x, oh - 0.12, 0.2, 0, r);
    } else {
      if (wide) vitrine(m, w - 1.55, w - 0.2, 1.9, r, true);
      if (roof) under(m, u, oh, r, (x, y, z) => beads(m, x, y, z, 0.25 + r() * 0.2, pick(r, [...LAPIS, ...BLUE, ...TRIM]), r), 0.16);
    }
  }
  return a;
}
