/** Which trade stands where along the bazaar, and what is solid inside the shops. Runs once in the town worker. */
import type { Town, Unit } from '../layout';
import { TRADES, SIGN_V } from '../layout';
import { glassy } from './front';
/** Main street, z at every 50 m of x (from the mapped road). */
const ROAD = [-207.2, -212.4, -217.7, -222.1, -226.4, -231, -237.3, -243.6, -249.2, -254.5, -259.7, -265, -270.2, -275.9, -281.7, -287.4, -293, -287.9, -275.5, -255.2, -234.8, -214.4, -194.1, -173.7, -153.3, -133];
export const roadZ = (x: number) => { const q = Math.max(0, Math.min(ROAD.length - 1.001, x / 50)), i = q | 0; return ROAD[i] + (ROAD[i + 1] - ROAD[i]) * (q - i); };
/** Trades that layout.ts does not know; their signs start at EXTRA0 in the atlas. */
export const EXTRA = ['spice', 'pots', 'plastic', 'carpenter', 'handicraft', 'toys', 'gas', 'firewood'];
export const EXTRA0 = 96, EXTRA_V = 2;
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
const REAL: [number, number, string, number][] = [[2, 1, 'greens', 0], [160, 1, 'cloth', 1], [361, -1, 'shoes', 0], [452, 1, 'books', 0], [499, 1, 'kebab', 1], [553, 1, 'jewel', 0], [668, 1, 'solar', 0], [751, 1, 'moto', 0]];
const signOf = (t: string, v: number) => { const e = EXTRA.indexOf(t); return e >= 0 ? EXTRA0 + e * EXTRA_V + (v % EXTRA_V) : TRADES.indexOf(t) * SIGN_V + (v % SIGN_V); };
/** 1 = south side of the main street, -1 north, 0 elsewhere. */
export function sideOf(u: Unit) { const x = u.x + (u.ax * u.w) / 2, z = u.z + (u.az * u.w) / 2, d = z - roadZ(x); return x > -60 && x < 1290 && Math.abs(d) < 14.5 && Math.sign(d) === (u.ax < 0 ? 1 : -1) ? Math.sign(d) : 0; }
const done = new WeakSet<Unit>();
/** Gives the shops of the main street their trades. */
export function trades(L: Unit[]) {
  const main = L.filter((u) => !done.has(u) && sideOf(u)).map((u) => ({ u, x: u.x + (u.ax * u.w) / 2, s: sideOf(u) })).sort((a, b) => a.s - b.s || a.x - b.x); let last = '';
  main.forEach(({ u, x, s }, i) => {
    let z = 0; while (z < ZONES.length - 1 && ZONES[z + 1][0] <= x) z++; const l = ZONES[z][1]; let t = l[(Math.round(x / 3.95) + (s > 0 ? 4 : 0)) % l.length]; if (t === last) t = l[(l.indexOf(t) + 3) % l.length]; let v = Math.floor(u.s * 64);
    for (const [rx, rs, rt, rv] of REAL) if (rs === s && Math.abs(rx - x) < 5 && Math.abs(rx - x) <= Math.min(...main.filter((q) => q.s === s).map((q) => Math.abs(q.x - rx))) + 0.01) { t = rt; v = rv; u.open = true; u.lite = false; }
    last = t; u.trade = t; u.sign = signOf(t, v); if (t === 'flour' || t === 'firewood' || t === 'carpenter') u.lite = false; if (u.upSign >= 0 && i % 3) u.upSign = -1; done.add(u);
  });
}
/** Tables, boxes and sacks on the step: z from, z to, height, less at the right end, or the free width at the right end. */
const FRONT: Record<string, number[]> = { greens: [-0.25, 1.23, 0.5, -0.2], spice: [0.1, 1.08, 0.45], driedfruit: [0.1, 1.2, 0.4], cloth: [0.72, 1.08, 0.45, 0.1], shoes: [0.15, 1.1, 0.5], plastic: [0.5, 1.05, 0.5], pots: [0.08, 1.08, 0.45], solar: [0.5, 0.95, 1], grocer: [0.02, 0.85, 0.42], stoves: [0.5, 1.0, 0.9], flour: [0.72, 1.2, 0.45], handicraft: [0.35, 0.95, 0.42, 0, 0.95], books: [0.4, 0.95, 0.5, 0, 0.8] };
/** Solid furniture of a walk-in shop, in the frame of the shop: x0 y0 z0 x1 y1 z1. The shapes are in trades.ts. */
export function solids(u: Unit): number[][] {
  if (!u.open) return []; const w = u.w, D = -Math.min(u.d - 0.4, 4), W = w - 0.2, o: number[][] = [], back = (d = 0.42) => o.push([0.2, 0, D, W, 2.2, D + d]), cnt = (a: number, b: number, z0: number, z1: number, h = 0.95) => o.push([a, 0, z0, b, h, z1]), f = FRONT[u.trade];
  if (f) o.push([0.2, 0, f[0], f[4] ? W - f[4] : (u.lite ? W : W - 0.95) - (f[3] ?? 0), f[2], f[1]]); if (u.trade === 'kebab') cnt(0.28, 1.82, 0.32, 0.68, 0.92); if (u.lite) return o;
  switch (u.trade) {
    case 'grocer': case 'spice': back(); cnt(1.15, W, -1.62, -1.1); break; case 'pharmacy': case 'mobile': case 'photo': case 'jewel': back(); cnt(0.25, W - 0.8, -1.42, -0.9); break;
    case 'books': case 'toys': back(); cnt(0.25, W - 0.95, -1.4, -0.7); break; case 'tailor': back(0.5); cnt(0.35, 1.65, -1.55, -0.95, 0.8); break; case 'cloth': case 'shoes': case 'plastic': case 'pots': case 'hardware': case 'solar': case 'moto': case 'tyres': case 'stoves': case 'handicraft': case 'driedfruit': case 'greens': case 'gas': back(); break;
    case 'carpet': cnt(0.25, 1.75, D + 0.3, -0.7, 0.62); break; case 'butcher': back(0.1); cnt(1.45, W, -1.2, -0.7, 0.92); break; case 'bakery': cnt(0.2, W, D, D + 1.7, 0.95); cnt(0.2, W - 0.9, -0.75, -0.1, 0.86); break;
    case 'barber': cnt(W - 0.42, W, D + 0.4, -0.8, 0.86); cnt(w / 2 - 0.35, w / 2 + 0.35, -2.2, -1.5, 0.6); break; case 'kebab': cnt(0.3, W - 0.1, D, -1.4, 0.4); break; case 'tea': case 'hotel': cnt(0.25, W - 0.05, D, -1.5, 0.42); break;
    case 'flour': cnt(0.2, W, D, D + 1.9, 1.5); break; case 'carpenter': cnt(0.3, 0.95, D + 0.2, -0.6, 0.85); cnt(w - 0.7, W, D, -0.5, 2); break; case 'firewood': cnt(0.2, W, D, D + 1.6, 1.4); break;
  } if (glassy(u)) o.push([0.2, 0, -0.1, W - 1.25, 2.2, 0]); return o;
}
/** An open shop as the main thread sees it (g.world.shops): frame x along the front, z to the street, floor fy. */
export interface ShopAt { x: number; z: number; ax: number; az: number; w: number; d: number; fy: number; trade: string; lite: boolean; s: number }
const TAG = 'shop|';
/** The worker sends the open shops along with the named places; readShops takes them out again. */
export function readShops(a: Map<string, { x: number; y: number; z: number }>): ShopAt[] { const o: ShopAt[] = []; for (const [n, p] of [...a]) if (n.startsWith(TAG)) { const [, , trade, lite, ax, az, w, d, s] = n.split('|'); o.push({ x: p.x, z: p.z, ax: +ax, az: +az, w: +w, d: +d, fy: p.y, trade, lite: lite === '1', s: +s }); a.delete(n); } return o; }
/** Call once after the town is laid out: trades and colliders of all shops. */
export function shopPlan(T: Town) { const L = [...T.out.cells.values()].flatMap((c) => c.units); trades(L); L.forEach((u, i) => { if (u.open) T.out.anchors.push([[TAG.slice(0, -1), i, u.trade, u.lite ? 1 : 0, u.ax, u.az, u.w, u.d, u.s].join('|'), u.x, u.z, Math.atan2(-u.az, u.ax), u.fy]); }); for (const u of L) for (const [a, b, c, d, e, f] of solids(u)) T.fbox(u, a, u.fy + b, c, d, u.fy + e, f); }
