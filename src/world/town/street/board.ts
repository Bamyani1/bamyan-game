/** Boards with real names. No picture for each name: signs_city.ts draws every letter once in each pair of colours, and a board lays them side by side. Runs in the worker; the page only takes the measures from here. */
import { floorsOf, isTall } from '../yards/hotel';
import { outOf } from './facade';
import { FA_LINE, FA_ROWS, halvesFa, lay, longFa } from './dari';
import { cool, shopSeed } from '../lamps';
import type { Unit } from '../layout';
import { L, SIGN_ROWS, type MB, type RGB } from '../mb';
import type { Business } from './commerce';
import { KINDS } from './kinds';
/** Ground and letters of a board. */
export const PAIRS: [string, string][] = [
  ['#e9eae6', '#1c4688'],
  ['#ece8df', '#b3231f'],
  ['#e8ece6', '#1d6b41'],
  ['#1f6f45', '#f4f3ea'],
  ['#1f4f96', '#f5f5f0'],
  ['#173c80', '#ffd23e'],
  ['#b4241f', '#ffd94f'],
  ['#ba2a24', '#f8f4ec'],
  ['#1b1d20', '#efece4'],
  ['#2a1b14', '#d9b050'],
  ['#5e3a24', '#f0dfb8'],
  ['#8d2560', '#f8eef2'],
  ['#1f8583', '#f4f6ee'],
  ['#f2c62c', '#b01a18'],
];
export const FACES = 3,
  /** height of one line of letters in the picture, its first empty stretch, room round a letter */ STRIP = 64,
  EM = 63,
  BLANK = 40,
  PAD = 6,
  /** first row of pictures of goods, sixteen in a row */ PICS = Math.ceil((PAIRS.length * FACES) / 2),
  PIC = 128,
  WIDE = 2048,
  TALL = SIGN_ROWS * 128,
  /** upper edge of the Dari letters, below the pictures of goods; they end above the shelves of rooms/atlas.ts */ FA_TOP = (PICS + Math.ceil(Object.keys(KINDS).length / 16)) * 128;
/** Letters with their widths in thousandths of an em; every face is drawn to these. */
const W: Record<string, number> = {};
const put = (s: string, w: number[]) => [...s].forEach((c, i) => (W[c] = w[i]));
put('ABCDEFGHIJKLMNOPQRSTUVWXYZ', [722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611]);
put("0123456789&'-.,()/+", [556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 722, 238, 333, 278, 278, 333, 333, 278, 584]);
const SPACE = 270;
/** Where each letter stands: left edge and width in the picture. */ export const GLYPHS = new Map<string, [number, number]>();
{
  let x = BLANK + PAD;
  for (const [c, w] of Object.entries(W)) {
    const p = (w * EM) / 1000;
    GLYPHS.set(c, [x, p]);
    x += p + PAD;
  }
}
/** Capitals the picture has; an accent goes, a sign it lacks becomes a gap. */
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .toUpperCase()
    .replace(/[^A-Z0-9&'\-.,()/+]+/g, ' ')
    .trim();
const long = (s: string) => [...s].reduce((n, c) => n + (GLYPHS.get(c)?.[1] ?? (SPACE * EM) / 1000), 0);
const CAP = 0.716 * EM;
const strip = (pair: number, face: number) => (pair * FACES + face) * STRIP;
/** One line of capitals h metres high, round cx, never wider than w. */
export function letters(m: MB, s: string, cx: number, y: number, h: number, w: number, z: number, pair: number, face: number) {
  const n = long(s),
    k = Math.min(h / CAP, w / n),
    v = strip(pair, face),
    a = (STRIP / 2 - 3) * k,
    v0 = (v + STRIP - 3) / TALL,
    v1 = (v + 3) / TALL;
  let x = cx - (n * k) / 2;
  for (const c of s) {
    const g = GLYPHS.get(c);
    if (g) m.face(x, y - a, x + g[1] * k, y + a, z, g[0] / WIDE, v0, (g[0] + g[1]) / WIDE, v1);
    x += (g?.[1] ?? (SPACE * EM) / 1000) * k;
  }
}
/** One line of Dari in a strip h metres high, round cx, never wider than w. */
export function lettersFa(m: MB, s: string, cx: number, y: number, h: number, w: number, z: number, pair: number) {
  const n = longFa(s),
    k = Math.min(h / FA_LINE, w / n),
    x = cx - (n * k) / 2,
    a = (FA_LINE / 2 - 1) * k,
    top = FA_TOP + pair * FA_ROWS * FA_LINE;
  lay(s, (x0, x1, row, at) => {
    const v = top + row * FA_LINE;
    m.face(x + x0 * k, y - a, x + x1 * k, y + a, z, at / WIDE, (v + FA_LINE - 1) / TALL, (at + x1 - x0) / WIDE, (v + 1) / TALL);
  });
}
/** A plain piece of a board. */
const flat = (m: MB, x0: number, y0: number, x1: number, y1: number, z: number, pair: number, face = 0) => {
  const v = strip(pair, face);
  m.face(x0, y0, x1, y1, z, 6 / WIDE, (v + 44) / TALL, (BLANK - 8) / WIDE, (v + 20) / TALL);
};
const KEYS = Object.keys(KINDS);
/** The picture of what a kind sells, u from a to b. */
export function goods(m: MB, kind: string, x0: number, y0: number, x1: number, y1: number, z: number, a = 0.03, b = 0.97) {
  const i = KEYS.indexOf(kind),
    X = (i % 16) * PIC,
    Y = PICS * 128 + ((i / 16) | 0) * PIC;
  m.face(x0, y0, x1, y1, z, (X + a * PIC) / WIDE, (Y + PIC - 3) / TALL, (X + b * PIC) / WIDE, (Y + 3) / TALL);
}
/** Two lines of much the same length. */
const halves = (s: string): string[] => {
  const p = s.split(' ');
  let best = [s],
    d = 1e9;
  for (let i = 1; i < p.length; i++) {
    const a = [p.slice(0, i).join(' '), p.slice(i).join(' ')],
      e = Math.max(...a.map(long));
    if (e < d) {
      d = e;
      best = a;
    }
  }
  return best;
};
export const pairOf = (b: Pick<Business, 'kind'>, s: number) => {
  const c = KINDS[b.kind].c;
  return c[Math.floor(((s * 7.31) % 1) * c.length)];
};
/** The pair whose letters serve as a stencil for a company's own colours: dark ground, light letters. */ const STENCIL = 8;
/** Light of a company's board by night; from 148 on material.ts would make it shine by day too. */ export const LIT = 145;
/** Two colours as #rrggbb in one corner colour, 4 bits a channel; the layer BRAND of material.ts takes them apart. */
export const twoColours = (ground: string, ink: string): RGB => [1, 3, 5].map((i) => (Math.round(parseInt(ground.slice(i, i + 2), 16) / 17) << 4) | Math.round(parseInt(ink.slice(i, i + 2), 16) / 17)) as unknown as RGB;
/** Board and letters change places. */ const turned = (c: RGB) => c.map((q) => ((q & 15) << 4) | (q >> 4)) as unknown as RGB;
/** Sets the colours of what is written for a business and gives the pair to write with. */
export function inkOf(m: MB, b: Pick<Business, 'kind' | 'brand'>, s: number, k: number) {
  if (b.brand) m.mat(L.BRAND, b.brand);
  else m.mat(L.SIGN, [255, 255, 255], k);
  return b.brand ? STENCIL : pairOf(b, s);
}
const FRAME: RGB[] = [
  [150, 152, 150],
  [96, 94, 90],
  [196, 194, 186],
];
/** A board facing +z. The name is above and the trade below it; where the Dari name is known (Business.dari), it stands big above and the English one below. lod 0 near, 1 middle, 2 far; glow: lit from inside at night. */
export function board(m: MB, b: Omit<Business, 'step'>, x0: number, y0: number, x1: number, y1: number, z: number, lod: number, s: number, glow = 0) {
  const w = x1 - x0,
    h = y1 - y0,
    face = b.brand ? 0 : Math.floor(((s * 13.7) % 1) * FACES),
    g = m.glow,
    cast = m.cast,
    seed = m.seed;
  m.cast = 0;
  m.weather(-1e9, y1 + 0.5);
  const p = inkOf(m, b, s, 0.8 + ((s * 29.3) % 1) * 0.2);
  /* a company leaves its board lit, by a white tube, long after its doors are shut */ if (b.brand && glow) for (m.seed = shopSeed(22 + s * 0.7, 0); !cool(m.seed); ) m.seed -= 2;
  m.glow = glow;
  flat(m, x0, y0, x1, y1, z, p);
  if (b.bare && lod < 2) {
    const e = lod ? 0.03 : 0.008,
      n = b.bare === 'goods' ? Math.max(1, Math.min(3, Math.floor(w / h / 1.6))) : 0,
      q = h * 0.94;
    /* one, two or three pictures of the goods, or a stripe along the foot */ for (let i = 0; i < n; i++) goods(m, b.kind, x0 + (w * (i + 0.5)) / n - q / 2, y0 + h * 0.03, x0 + (w * (i + 0.5)) / n + q / 2, y1 - h * 0.03, z + e);
    if (!n) flat(m, x0, y0 + h * 0.08, x1, y0 + h * 0.24, z + e, (p + 3 + face) % PAIRS.length);
  } else if (lod < 2) {
    const q = (s * 53.9) % 1,
      sq = h * 0.94,
      side = !b.brand && w > h * 2.4 && q < 0.72 ? sq : 0,
      both = side && w > h * 5 && q < 0.3,
      e = lod ? 0.03 : 0.008;
    if (side) {
      const left = both || q > 0.5;
      if (left) goods(m, b.kind, x0, y0, x0 + side, y1, z + e);
      if (!left || both) goods(m, b.kind, x1 - side, y0, x1, y1, z + e);
    }
    const a0 = x0 + (side && (both || q > 0.5) ? side : 0) + 0.08 * h,
      a1 = x1 - (side && (both || q <= 0.5) ? side : 0) - 0.08 * h,
      cx = (a0 + a1) / 2,
      W = (a1 - a0) * 0.94,
      name = plain(b.name),
      line = plain(b.line),
      one = (long(name) * h * 0.4) / CAP < W * 1.25 || !name.includes(' '),
      rows = one ? [name] : halves(name),
      /* share of the height: one line, two, and the small one below */ H = rows.length > 1 ? (line ? 0.24 : 0.3) : line ? 0.38 : 0.44,
      Y = rows.length > 1 ? (line ? [0.77, 0.45] : [0.72, 0.29]) : [line ? 0.65 : 0.5];
    if (b.brand) {
      m.mat(L.BRAND, turned(b.brand));
      flat(m, x0, y0, x1, y0 + h * 0.05, z + e, p);
      m.mat(L.BRAND, b.brand);
    }
    if (b.dari && b.brand && w > h * 5.5) {
      /* a wide board of a company: both names side by side, each as large as it goes */
      const k = W * 0.47;
      lettersFa(m, b.dari, a1 - W * 0.03 - k / 2, y0 + h * 0.56, h * 0.74, k, z + e * 1.6, p);
      const two = (long(name) * h * 0.36) / CAP > k && name.includes(' ');
      (two ? halves(name) : [name]).forEach((t, i) => letters(m, t, a0 + W * 0.03 + k / 2, y0 + h * (two ? 0.76 - i * 0.42 : 0.54), h * (two ? 0.28 : 0.42), k, z + e * 1.6, p, 0));
    } else if (b.dari) {
      const two = longFa(b.dari) * h * 0.6 > W * FA_LINE * 1.35 && b.dari.includes(' ');
      (two ? halvesFa(b.dari) : [b.dari]).forEach((t, i) => lettersFa(m, t, cx, y0 + h * (two ? 0.78 - i * 0.35 : 0.65), h * (two ? 0.35 : 0.62), W, z + e * 1.6, p));
      letters(m, name, cx, y0 + h * (two ? 0.14 : 0.18), h * (two ? 0.15 : 0.19), W, z + e * 1.6, p, face === 1 ? 0 : face);
    } else {
    if (line && !b.brand && q > 0.62 && w > 1.5) flat(m, x0 + (a0 > x0 + side * 0.9 && side ? side : 0), y0, side && !both && q <= 0.5 ? x1 - side : x1, y0 + h * 0.3, z + e * 0.6, p, face);
    rows.forEach((t, i) => letters(m, t, cx, y0 + h * Y[i], h * H, W, z + e * 1.6, p, face));
    if (line && (!lod || h > 1)) letters(m, line, cx, y0 + h * 0.18, h * 0.16, W, z + e * 1.6, p, 0);
    }
  }
  m.weather();
  m.glow = g;
  m.cast = cast;
  m.seed = seed;
  if (lod) return;
  m.mat(L.METAL, FRAME[Math.floor(((s * 91.3) % 1) * 3)]);
  const t = 0.03;
  m.box(x0 - t, y0 - t, z - 0.12, x1 + t, y0, z + 0.02);
  m.box(x0 - t, y1, z - 0.12, x1 + t, y1 + t, z + 0.02);
  m.box(x0 - t, y0, z - 0.12, x0, y1, z + 0.02, 63 - 12);
  m.box(x1, y0, z - 0.12, x1 + t, y1, z + 0.02, 63 - 12);
}
/** Height of the opening of a shop, as everywhere. */ export const openOf = (u: Unit) => Math.min(2.55, u.h1 - 0.7);
const slabOf = (u: Unit) => u.of!.y + u.of!.h / (isTall(u.of!) ? floorsOf(u.of!) : 2) - u.fy;
/** A company hangs its board on the front of the balcony above, not in its shadow: how far out it stands then, else 0. */
export const aloft = (u: Unit) => (u.biz?.brand && u.of && outOf(u.of) > 0.4 && slabOf(u) < 4.6 ? outOf(u.of) + 0.16 : 0);
/** Lower edge of the board of a shop, over its floor. */
export const footOf = (u: Unit) => (aloft(u) ? slabOf(u) - 0.16 : openOf(u) + (u.biz!.gate ? 0.03 : 0.1));
/** Upper edge of the board of a shop, over its floor. A low house carries it on the edge of the roof. */
export function topOf(u: Unit) {
  if (aloft(u)) return footOf(u) + 1;
  const oh = openOf(u),
    q = (u.s * 37) % 1,
    top = u.of ? u.of.y + u.of.h - u.fy : u.h1;
  const y = oh + (u.biz!.gate ? 0.03 : 0.1);
  if (top < 4.4) return y + 0.85 + q * 0.25;
  let h = Math.min(0.92, Math.max(0.62, u.h1 + 0.22 - oh));
  /* balconies above: the board ends under their floor */ if (u.of && outOf(u.of) > 0.4) h = Math.max(0.42, Math.min(h, slabOf(u) - 0.16 - y));
  return y + h;
}
