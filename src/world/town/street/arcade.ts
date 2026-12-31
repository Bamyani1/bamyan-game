/** Shops in the ground floors of the houses along a street with life, for a city of tiles: the bazaar of Bamyan is laid out by layout.ts instead. */
import { here } from '../../../city';
import { inPoly, SIGN_V, Town, TRADES, type House, type Unit } from '../layout';
import { EXTRA, EXTRA0, EXTRA_V } from '../rooms/plan';
import { floorsOf, isTall } from '../yards/hotel';
import { pick, rng } from '../mb';
import { commerce } from './commerce';
export type { Business } from './commerce';
/** The bays of one wall and the way into the house beside them, seen along the wall. */
export interface Arcade {
  e: number;
  bays: Unit[];
  door: number;
}
/** Business blocks, the older centre's houses with shops below, and rows of shops. */ const SHOPS = /^T(08|10|11)$/;
/** What the older centre of Kabul sells: cloth, medicine and phones most of all (sangar/kabul/photo_notes.md). */
const GOODS = [
  'cloth',
  'pharmacy',
  'mobile',
  'cloth',
  'tailor',
  'shoes',
  'grocer',
  'photo',
  'pharmacy',
  'jewel',
  'carpet',
  'books',
  'cloth',
  'toys',
  'plastic',
  'mobile',
  'hardware',
  'pots',
  'barber',
  'bakery',
  'driedfruit',
  'spice',
  'solar',
  'greens',
  'kebab',
  'tea',
  'shoes',
  'butcher',
];
const sign = (t: string, v: number) => {
  const e = EXTRA.indexOf(t);
  return e < 0 ? TRADES.indexOf(t) * SIGN_V + (v % SIGN_V) : EXTRA0 + e * EXTRA_V + (v % EXTRA_V);
};
/** Metres of walk that shops need before them, and how far off the road may be. */ const WALK = 2.6,
  FAR = 26;
export function arcades(T: Town, X: number, Z: number) {
  if (here?.commerce) return commerce(T, X, Z);
  const S: number[] = [];
  for (const s of here?.streets ?? [])
    if (!here.shops || here.shops.includes(s.id))
      for (let q = 0; q < s.p.length - 3; q += 2) {
        const [a, b, c, d] = [s.p[q] - X, s.p[q + 1] - Z, s.p[q + 2] - X, s.p[q + 3] - Z];
        if (Math.min(a, c) < 640 && Math.max(a, c) > -640 && Math.min(b, d) < 640 && Math.max(b, d) > -640) S.push(a, b, c, d);
      }
  const off = (x: number, z: number) => {
    let o = 99;
    for (let q = 0; q < S.length; q += 4) {
      const dx = S[q + 2] - S[q],
        dz = S[q + 3] - S[q + 1],
        t = Math.max(0, Math.min(1, ((x - S[q]) * dx + (z - S[q + 1]) * dz) / (dx * dx + dz * dz || 1)));
      o = Math.min(o, Math.hypot(S[q] + dx * t - x, S[q + 1] + dz * t - z));
    }
    return o;
  };
  if (S.length)
    T.houses.forEach((H, id) => {
      if (H.t && SHOPS.test(H.t) && off(H.cx, H.cz) < 60) house(T, H, id, off);
    });
  T.who = null;
}
function house(T: Town, H: House, id: number, off: (x: number, z: number) => number) {
  const p = H.p,
    n = p.length / 2,
    r = rng((H.s * 3.71 + 0.13) % 1),
    up = isTall(H) ? H.h / floorsOf(H) : H.h > 5 ? H.h / 2 : H.h;
  let most = 0,
    last = '';
  T.who = H;
  for (let e = 0; e < n; e++) {
    const k = (e + 1) % n,
      dx = p[k * 2] - p[e * 2],
      dz = p[k * 2 + 1] - p[e * 2 + 1],
      l = Math.hypot(dx, dz),
      f = { x: p[e * 2], z: p[e * 2 + 1], ax: dx / l, az: dz / l, w: l };
    if (l < 3.6) continue;
    const way = (a: number) => {
        for (let d = 0.6; d < FAR; d += 0.7) {
          const [x, z] = Town.pt(f, l * a, d),
            h = T.houseAt(x, z);
          if (h >= 0 && (h !== id || d > 1)) return 0;
          if (T.edge(x, z).d < 0.2) return off(x, z) < 14 ? d : 0;
        }
        return 0;
      },
      room = Math.min(way(0.2), way(0.5), way(0.8));
    if (room < WALK) continue;
    // one floor along the whole wall where the ground allows it, else a step between two shops
    const c = Math.floor((l - 0.5) / 3.75),
      w = (l - 0.5) / c,
      top = H.y + H.h,
      ground = (x0: number, x1: number) => {
        let g = -1e9;
        for (let a = 0; a <= 3; a++) for (const d of [0.1, 1.1, 2.1]) g = Math.max(g, T.height(...Town.pt(f, x0 + ((x1 - x0) * a) / 3, d)));
        return g + 0.16;
      },
      G = Array.from({ length: c }, (_, i) => ground(0.25 + i * w, 0.25 + (i + 1) * w)),
      hi = Math.max(...G),
      flat = hi - Math.min(...G) < 0.45;
    const door = H.h > 5 && c > 2 && !H.shops ? 1 + Math.floor(r() * (c - 2)) : -1,
      bays: Unit[] = [];
    let prev: Unit | null = null;
    for (let i = 0; i < c; i++) {
      const fy = flat ? hi : G[i],
        [x, z] = Town.pt(f, 0.25 + i * w, 0),
        h1 = Math.min(3.25, (up > H.h - 0.1 ? top : H.y + up + 0.3) - fy);
      let d = 0.6;
      while (d < 4.6 && [0.1, 0.5, 0.9].every((a) => inPoly(...Town.pt(f, 0.25 + (i + a) * w, -d - 0.4), p))) d += 0.4;
      const seed = [r(), r(), r(), r(), r(), r()];
      if (i === door || h1 < 2.85 || d < 2.2 || H.y - fy > 1.4) {
        if (prev) prev.last = true;
        prev = null;
        continue;
      }
      let t = pick(r, GOODS);
      for (let q = 0; q < 6 && t === last; q++) t = pick(r, GOODS);
      last = t;
      const u: Unit = {
        x,
        z,
        ax: f.ax,
        az: f.az,
        w,
        d,
        fy,
        gy: fy - 0.16,
        lo: H.lo,
        h1,
        top: fy + h1,
        two: false,
        trade: t,
        style: [1, 1, 2, 3, 5][Math.floor(seed[0] * 5)],
        tint: seed[1],
        accent: seed[2],
        sign: sign(t, Math.floor(seed[3] * 64)),
        open: seed[4] > 0.1,
        lite: true,
        awn: [0, 1, 2, 4, 4, 4][Math.floor(seed[5] * 6)],
        s: r(),
        first: !prev || Math.abs(prev.fy - fy) > 0.12,
        last: i === c - 1,
        near: true,
        upSign: -1,
        of: H,
        walk: room,
      };
      if (prev && u.first) prev.last = true;
      prev = u;
      bays.push(u);
      T.shops.push(u);
      T.cellAt(...Town.pt(f, 0.25 + (i + 0.5) * w, -0.5)).units.push(u);
      T.fbox(u, 0, u.lo, 0, w, fy, 2.05);
    }
    if (!bays.length) continue;
    (H.shops ??= []).push({ e, bays, door: door < 0 ? -1 : 0.25 + (door + 0.5) * w });
    H.blind &= ~(1 << e);
    T.keep(f, 0.5, Math.min(room, 9));
    if (l > most && (door >= 0 || !most)) {
      most = l;
      H.fe = e;
      H.fx = -f.az;
      H.fz = f.ax;
    }
  }
}
