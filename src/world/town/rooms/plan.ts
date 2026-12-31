/** Which trade stands where along the bazaar, and what is solid inside the shops. Runs once in the town worker. */
import type { Town, Unit } from '../layout';
import { TRADES, SIGN_V } from '../layout';
import { glassy } from './front';
import { backRooms } from './back';
import { shopSeed } from '../lamps';
import { hoursOf } from '../hours';
import { METALS } from '../yards/palette';
/** Main street, z at every 50 m of x (from the mapped road). */
const ROAD = [
  -207.2, -212.4, -217.7, -222.1, -226.4, -231, -237.3, -243.6, -249.2, -254.5, -259.7, -265, -270.2, -275.9, -281.7, -287.4, -293, -287.9, -275.5, -255.2,
  -234.8, -214.4, -194.1, -173.7, -153.3, -133,
];
export const roadZ = (x: number) => {
  const q = Math.max(0, Math.min(ROAD.length - 1.001, x / 50)),
    i = q | 0;
  return ROAD[i] + (ROAD[i + 1] - ROAD[i]) * (q - i);
};
/** Trades that layout.ts does not know; their signs start at EXTRA0 in the atlas. */
export const EXTRA = ['spice', 'pots', 'plastic', 'carpenter', 'handicraft', 'toys', 'gas', 'firewood'];
export const EXTRA0 = 96,
  EXTRA_V = 2;
/** From x on, these trades in turn. Order after the Smithsonian walk (spices, fruit, dry goods, books, handicrafts) and the mapped shops. */
const ZONES: [number, string[]][] = [
  [-99, ['greens', 'spice', 'grocer', 'driedfruit', 'greens', 'butcher', 'tea', 'flour', 'greens', 'plastic']],
  [70, ['spice', 'driedfruit', 'grocer', 'butcher', 'greens', 'kebab', 'spice', 'pharmacy', 'grocer', 'barber']],
  [140, ['cloth', 'tailor', 'cloth', 'shoes', 'grocer', 'cloth', 'toys', 'tailor', 'bakery']],
  [205, ['stoves', 'pots', 'hardware', 'plastic', 'stoves', 'firewood', 'gas', 'hardware', 'carpenter', 'pots']],
  [300, ['grocer', 'plastic', 'shoes', 'cloth', 'shoes', 'mobile', 'toys', 'pharmacy', 'tailor', 'cloth']],
  [400, ['flour', 'books', 'grocer', 'photo', 'mobile', 'barber', 'books', 'kebab', 'driedfruit', 'pharmacy']],
  [520, ['jewel', 'handicraft', 'carpet', 'tea', 'handicraft', 'carpet', 'photo', 'jewel', 'cloth', 'carpet']],
  [620, ['mobile', 'solar', 'mobile', 'grocer', 'solar', 'hotel', 'barber', 'mobile', 'pharmacy', 'toys']],
  [715, ['tyres', 'moto', 'hardware', 'moto', 'gas', 'tyres', 'carpenter', 'solar', 'moto', 'stoves']],
  [830, ['pharmacy', 'grocer', 'kebab', 'greens', 'tea', 'pharmacy', 'plastic', 'mobile', 'barber', 'hardware']],
  [960, ['carpenter', 'flour', 'hardware', 'grocer', 'firewood', 'tyres', 'stoves', 'tea', 'gas']],
];
/** Mapped shops (OpenStreetMap): x, side of the street (1 south), trade, sign. */
const REAL: [number, number, string, number][] = [
  [2, 1, 'greens', 0],
  [160, 1, 'cloth', 1],
  [361, -1, 'shoes', 0],
  [452, 1, 'books', 0],
  [499, 1, 'kebab', 1],
  [553, 1, 'jewel', 0],
  [668, 1, 'solar', 0],
  [751, 1, 'moto', 0],
];
const signOf = (t: string, v: number) => {
  const e = EXTRA.indexOf(t);
  return e >= 0 ? EXTRA0 + e * EXTRA_V + (v % EXTRA_V) : TRADES.indexOf(t) * SIGN_V + (v % SIGN_V);
};
/** 1 = south side of the main street, -1 north, 0 elsewhere. */
export function sideOf(u: Unit) {
  const x = u.x + (u.ax * u.w) / 2,
    z = u.z + (u.az * u.w) / 2,
    d = z - roadZ(x);
  return x > -60 && x < 1290 && Math.abs(d) < 14.5 && Math.sign(d) === (u.ax < 0 ? 1 : -1) ? Math.sign(d) : 0;
}
const done = new WeakSet<Unit>();
/** Gives the shops of the main street their trades. */
export function trades(L: Unit[]) {
  const main = L.filter((u) => !done.has(u) && sideOf(u))
    .map((u) => ({ u, x: u.x + (u.ax * u.w) / 2, s: sideOf(u) }))
    .sort((a, b) => a.s - b.s || a.x - b.x);
  let last = '';
  main.forEach(({ u, x, s }, i) => {
    let z = 0;
    while (z < ZONES.length - 1 && ZONES[z + 1][0] <= x) z++;
    const l = ZONES[z][1];
    let t = l[(Math.round(x / 3.95) + (s > 0 ? 4 : 0)) % l.length];
    if (t === last) t = l[(l.indexOf(t) + 3) % l.length];
    let v = Math.floor(u.s * 64);
    for (const [rx, rs, rt, rv] of REAL)
      if (rs === s && Math.abs(rx - x) < 5 && Math.abs(rx - x) <= Math.min(...main.filter((q) => q.s === s).map((q) => Math.abs(q.x - rx))) + 0.01) {
        t = rt;
        v = rv;
        u.open = true;
        u.lite = false;
      }
    last = t;
    u.trade = t;
    u.sign = signOf(t, v);
    if (t === 'flour' || t === 'firewood' || t === 'carpenter') u.lite = false;
    if (u.upSign >= 0 && i % 5 > 2) u.upSign = -1;
    done.add(u);
  });
}
/** Tables, boxes and sacks on the step: z from, z to, height, less at the right end, or the free width at the right end. */
const FRONT: Record<string, number[]> = {
  greens: [-0.25, 1.23, 0.5, -0.2],
  spice: [0.1, 1.08, 0.45],
  driedfruit: [0.1, 1.2, 0.4],
  cloth: [0.72, 1.08, 0.45, 0.1],
  shoes: [0.15, 1.1, 0.5],
  plastic: [0.5, 1.05, 0.5],
  pots: [0.08, 1.08, 0.45],
  solar: [0.5, 0.95, 1],
  grocer: [0.02, 0.85, 0.42],
  stoves: [0.5, 1.0, 0.9],
  flour: [0.72, 1.2, 0.45],
  handicraft: [0.35, 0.95, 0.42, 0, 0.95],
  books: [0.4, 0.95, 0.5, 0, 0.8],
};
/** Hard goods on the step besides FRONT: x0 z0 x1 z1 height; a negative x counts from the right end. Only what leaves a way in. */
const STEP: Record<string, number[][]> = {
  gas: [[0.28, 0.25, 2.32, 1.05, 0.6]],
  hardware: [
    [0.3, 0.05, 1.15, 0.65, 1.2],
    [1.65, 0.55, 2.3, 1.1, 0.5],
  ],
  moto: [[-1.35, 0.4, -0.06, 1.02, 0.5]],
  tyres: [
    [-1.4, 0.36, -0.04, 1.05, 0.5],
    [0.3, 0.2, 1.25, 1.05, 0.66],
  ],
  butcher: [[0.9, 0.35, 1.42, 0.92, 0.7]],
  kebab: [[-0.85, 0.32, -0.12, 0.98, 0.7]],
  carpenter: [[0.25, 0.62, 3.1, 1, 0.8]],
  firewood: [
    [0.28, 0.33, 1.2, 0.85, 0.5],
    [-1.45, 0.45, -0.05, 0.98, 0.55],
  ],
  tea: [
    [0.3, 0.34, 2, 0.66, 0.45],
    [2.2, 0.3, 2.6, 0.7, 0.4],
  ],
  barber: [[0.5, 0.34, 2, 0.66, 0.45]],
  flour: [[-0.95, 0.35, -0.35, 0.85, 1.1]],
};
STEP.hotel = STEP.tea;
const LITE: Record<string, number[]> = { solar: [-0.85, 0.1, -0.12, 0.3, 0.66], grocer: [-0.62, 0.88, -0.08, 1.15, 0.7] };
/** Is there room for piles and a bench on its step? In a city of today some have only a stair. */
const deep = (u: { biz?: { step: number }; step?: number }) => (u.biz?.step ?? u.step ?? 2.05) > 2;
/** How far the two door leaves stand open (left, right; 1.57 = straight out), null where a shop has none. shop.ts draws them so. */
export const leaves = (u: Unit): number[] | null =>
  !u.open || u.biz || glassy(u) || (u.lite ? (u.s * 133) % 1 < 0.3 : (u.s * 57.3) % 1 > 0.55)
    ? null
    : [313, 571].map((k) => (u.lite ? 1.5 + ((u.s * k) % 1) * 0.3 : 1.35 + ((u.s * k) % 1) * 0.5));
/** A bench at the edge of the step. */
export const benched = (u: Unit) => (u.s * 419) % 1 < 0.35 && deep(u);
/** Open leaves as boxes: x from, x to, reach. The glass door of a glassy front stands open too. */
function leafBox(u: Unit, right: boolean): number[] | null {
  if (u.open && glassy(u)) return right ? [u.w - 0.49, u.w - 0.2, 1.08] : null;
  const a = leaves(u),
    l = (u.w - 0.4) / 4,
    c = a ? Math.cos(a[+right]) * l : 0,
    x = right ? u.w - 0.2 - c : 0.2 + c,
    b = right ? u.w - 0.2 : 0.2;
  return a && [Math.min(x, b) - 0.03, Math.max(x, b) + 0.03, l];
}
/** The two leaves on both sides of a pier become one box: nobody fits between them. */
function doorBoxes(T: Town, L: Unit[]) {
  const at = new Map<string, Unit>(),
    key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
  for (const u of L) at.set(key(u.x, u.z), u);
  const paired = new Set<Unit>(),
    put = (u: Unit, a: number, b: number, z: number, v?: Unit, y = u.fy) => {
      T.leaves.push([u.x + (u.ax * (a + b)) / 2 - (u.az * z) / 2, u.z + (u.az * (a + b)) / 2 + (u.ax * z) / 2, u.no!, v?.no ?? -1]);
      T.fbox(u, a, y, 0, b, y + Math.min(2.55, u.h1 - 0.7), z);
    };
  for (const u of L) {
    const R = leafBox(u, true);
    if (!R) continue;
    const X = u.x + u.ax * u.w,
      Z = u.z + u.az * u.w;
    let v: Unit | undefined;
    for (let i = -1; i <= 1 && !v; i++)
      for (let k = -1; k <= 1 && !v; k++) {
        const q = at.get(key(X + i * 0.5, Z + k * 0.5));
        if (q && q !== u && Math.hypot(q.x - X, q.z - Z) < 0.12 && q.ax * u.ax + q.az * u.az > 0.995 && Math.abs(q.fy - u.fy) < 0.25) v = q;
      }
    const l = v && leafBox(v, false);
    if (v && l) {
      paired.add(v);
      put(u, R[0], u.w + l[1], Math.max(R[2], l[2]), v);
    } else put(u, R[0], R[1], R[2]);
  }
  for (const u of L) {
    const l = paired.has(u) ? null : leafBox(u, false);
    if (l) put(u, l[0], l[1], l[2]);
  }
}
/** Solid furniture of a walk-in shop, in the frame of the shop: x0 y0 z0 x1 y1 z1. The shapes are in trades.ts. */
export function solids(u: Unit): number[][] {
  if (!u.open) return [];
  const w = u.w,
    D = -Math.min(u.d - 0.4, 4),
    W = w - 0.2,
    o: number[][] = [],
    B = u.back,
    back = (d = 0.42) =>
      void (B
        ? o.push([0.2, 0, D, B.x0, 2.2, D + (B.x0 > 0.7 ? d : 0.02)], [B.x1, 0, D, W, 2.2, D + (W - B.x1 > 0.5 ? d : 0.02)])
        : o.push([0.2, 0, D, W, 2.2, D + d])),
    cnt = (a: number, b: number, z0: number, z1: number, h = 0.95) => o.push([a, 0, z0, b, h, z1]),
    f = FRONT[u.trade];
  if (f) o.push([0.2, 0, f[0], f[4] ? W - f[4] : (u.lite ? W : W - 0.95) - (f[3] ?? 0), f[2], f[1]]);
  if (u.trade === 'kebab') cnt(0.28, 1.82, 0.32, 0.68, 0.92);
  for (const [a, b, c, d, h] of [...(STEP[u.trade] ?? []), ...(u.lite && LITE[u.trade] ? [LITE[u.trade]] : [])])
    cnt(a < 0 ? W + a : a, c < 0 ? W + c : Math.min(c, W), b, d, h);
  if (benched(u)) cnt(0.3, 1.5, 1.59, 1.91, 0.45);
  if (u.lite) return o;
  switch (u.trade) {
    case 'grocer':
    case 'spice':
      back();
      cnt(1.15, W, -1.62, -1.1);
      break;
    case 'pharmacy':
    case 'mobile':
    case 'photo':
    case 'jewel':
      back();
      cnt(0.25, W - 0.8, -1.42, -0.9);
      break;
    case 'books':
    case 'toys':
      back();
      cnt(0.25, W - 0.95, -1.4, -0.7);
      break;
    case 'tailor':
      back(0.5);
      cnt(0.35, 1.65, -1.55, -0.95, 0.8);
      break;
    case 'cloth':
    case 'shoes':
    case 'plastic':
    case 'pots':
    case 'hardware':
    case 'solar':
    case 'moto':
    case 'tyres':
    case 'stoves':
    case 'handicraft':
    case 'driedfruit':
    case 'greens':
    case 'gas':
      back();
      break;
    case 'carpet':
      cnt(0.25, 1.75, D + 0.3, -0.7, 0.62);
      break;
    case 'butcher':
      back(0.1);
      cnt(1.45, W, -1.2, -0.7, 0.92);
      break;
    case 'bakery':
      cnt(0.2, W, D, D + 1.7, 0.95);
      cnt(0.2, W - 0.9, -0.75, -0.1, 0.86);
      break;
    case 'barber':
      cnt(W - 0.42, W, D + 0.4, -0.8, 0.86);
      cnt(w / 2 - 0.35, w / 2 + 0.35, -2.2, -1.5, 0.6);
      break;
    case 'kebab':
      cnt(0.3, W - 0.1, D, -1.4, 0.4);
      break;
    case 'tea':
    case 'hotel':
      cnt(0.25, W - 0.05, D, -1.5, 0.42);
      break;
    case 'flour':
      cnt(0.2, W, D, D + 1.9, 1.5);
      break;
    case 'carpenter':
      cnt(0.3, 0.95, D + 0.2, -0.6, 0.85);
      cnt(w - 0.7, W, D, -0.5, 2);
      break;
    case 'firewood':
      cnt(0.2, W, D, D + 1.6, 1.4);
      break;
  }
  if (glassy(u)) o.push([0.2, 0, -0.1, W - 1.25, 2.2, 0]);
  return o;
}
/** Shops with piles at the edge of the walk; the street leaves its own small things out there. */
export const spills = (u: { open?: boolean; s: number; biz?: { step: number }; step?: number }) => u.open !== false && (u.s * 149.3) % 1 < 0.72 && deep(u);
/** The ends of the walk where those piles stand (spill.ts), 1.55 m from the wall. */
export const pilesAt = (w: number) => [w - 0.52, ...(w > 3.4 ? [w - 1.2] : []), 0.5];
/** Would somebody at x along the front stand in a pile? */
export const piled = (u: { open?: boolean; s: number; w: number }, x: number, r = 0.27) => spills(u) && pilesAt(u.w).some((q) => Math.abs(q - x) < 0.3 + r);
/** Where the goods on the step stand and the free way in beside them, for a tarpaulin at night and for the keeper: [x0, z0, x1, z1, height][], and the x of the way (null: nobody gets through). */
export function stepOf(u: ShopAt): { goods: number[][]; way: number | null } {
  if (u.roofed) return { goods: [], way: null };
  const W = u.w - 0.2,
    goods = solids({ ...u, open: true } as unknown as Unit)
      .filter((b) => b[2] > -0.05 && b[2] < 1.3 && b[5] > 0.3 && b[4] < 1.3)
      .map((b) => [b[0], Math.max(0.12, b[2]), b[3], b[5], b[4]]);
  if (u.lite) return { goods, way: null };
  /* as near to the middle as the goods allow, and not through a pile if there is another way */ let way: number | null = null,
    best = 1e9;
  for (let x = W - 0.36; x > 0.5; x -= 0.08)
    if (!goods.some((q) => x > q[0] - 0.27 && x < q[2] + 0.27)) {
      const c = Math.abs(x - u.w / 2) + (piled(u, x) ? 10 : 0);
      if (c < best) {
        best = c;
        way = x;
      }
    }
  return { goods, way };
}
/** An open shop as the main thread sees it (g.world.shops): frame x along the front, z to the street, floor fy. */
export interface ShopAt {
  x: number;
  z: number;
  ax: number;
  az: number;
  w: number;
  d: number;
  fy: number;
  trade: string;
  lite: boolean;
  s: number;
  /** height of the opening */ oh: number;
  /** colour of its metal, 0xrrggbb */ col: number;
  /** how far the roof over the walk reaches, 0: none */ roof: number;
  /** metres of its step, 2.05 if absent */ step?: number;
  /** its number in takenIn if that is not its place in the list, see valley/evening.ts */ no?: number;
  /** a stall in a roofed market: nothing stands before it */ roofed?: boolean;
}
const TAG = 'shop|';
/** The worker sends the open shops along with the named places; readShops takes them out again. */
export function readShops(a: Map<string, { x: number; y: number; z: number }>): ShopAt[] {
  const o: ShopAt[] = [];
  for (const [n, p] of [...a])
    if (n.startsWith(TAG)) {
      const [, , trade, lite, ax, az, w, d, s, oh, col, roof] = n.split('|');
      o.push({ x: p.x, z: p.z, ax: +ax, az: +az, w: +w, d: +d, fy: p.y, trade, lite: lite === '1', s: +s, oh: +oh, col: +col, roof: +roof });
      a.delete(n);
    }
  return o;
}
const openAt = (u: Unit) => Math.min(2.55, u.h1 - 0.7),
  metal = (u: Unit) => METALS[(u.accent * METALS.length) | 0].reduce((n, v) => n * 256 + v, 0),
  roofOut = (u: Unit) => (u.biz && u.awn > 4 ? 0 : u.face ? 1.9 : u.awn < 4 || (u.s * 77.7) % 1 < 0.55 ? 1.35 + 0.6 * ((u.s * 31.7) % 1) : 0);
/** Goods and doors of these shops as boxes. */
const solid = (T: Town, L: Unit[]) => {
  for (const u of L) for (const [a, b, c, d, e, f] of solids(u)) T.fbox(u, a, u.fy + b, c, d, u.fy + e, f);
  doorBoxes(T, L);
};
/** Call once after the town is laid out: trades and colliders of all shops. */
export function shopPlan(T: Town) {
  const L = [...T.out.cells.values()].flatMap((c) => c.units);
  trades(L);
  backRooms(T, L);
  let no = 0;
  L.forEach((u, i) => {
    if (u.open) u.no = no++;
    if (u.open) T.out.shops.push(u.x, u.fy, u.z, u.ax, u.az, u.w, shopSeed(hoursOf(u)[1], u.s));
    if (u.open)
      T.out.anchors.push([
        [TAG.slice(0, -1), i, u.trade, u.lite ? 1 : 0, u.ax, u.az, u.w, u.d, u.s, openAt(u), metal(u), roofOut(u)].join('|'),
        u.x,
        u.z,
        Math.atan2(-u.az, u.ax),
        u.fy,
      ]);
  });
  solid(T, L);
}
/** Nothing of these stands before the door. */ const NOWHERE = new Set(['office', 'clinic', 'hospital', 'cafe', 'electro', 'furniture', 'garage', 'wear']);
/** The same for the shops of one tile, whose trades street/arcade.ts has given. */
export function tileShops(T: Town, X: number, Z: number): ShopAt[] {
  const L = [...T.shops, ...T.stalls],
    o: ShopAt[] = [],
    /* a quarter of the tile has a quarter of the numbers: the same number comes back 512 m away or farther (valley/evening.ts) */ used = [0, 0, 0, 0];
  let mate: Unit | null = null;
  for (const u of L)
    if (u.open) {
      u.no = o.length;
      if (u.biz) {
        const k = (u.x < 0 ? 0 : 1) + (u.z < 0 ? 0 : 2);
        u.no = NOWHERE.has(u.trade) || u.biz.gate || u.inside ? undefined : used[k] < 256 ? k * 256 + used[k]++ : mate?.of === u.of && mate?.ax === u.ax ? mate?.no : undefined;
        if (u.no !== undefined) mate = u;
      }
      o.push({
        x: u.x + X,
        z: u.z + Z,
        ax: u.ax,
        az: u.az,
        w: u.w,
        d: u.d,
        fy: u.fy,
        trade: u.trade,
        lite: !!u.lite,
        s: u.s,
        oh: openAt(u),
        col: metal(u),
        roof: roofOut(u),
        ...(u.biz && { step: u.biz.step, no: u.no ?? -1 }),
        ...(u.inside && { roofed: true }),
      });
    }
  solid(T, T.shops);
  return o;
}
