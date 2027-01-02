/** The businesses of a city as they stand today: known ones on the walls where the map has them, and between them what the street sells. Boards are drawn by board.ts. */
import { here } from '../../../city';
import { SIZES, type Commerce } from '../../../city/types';
import { inPoly, Town, type House, type Unit } from '../layout';
import { floorsOf, isTall } from '../yards/hotel';
import { pick, rng, type RGB, type Rnd } from '../mb';
import { twoColours } from './board';
import { dariOf } from './dari';
import { ABOVE, KINDS } from './kinds';
import { saraiOf } from './sarai_plan';
import { stations } from './station_plan';
import { cloths, kerbside, markets, tents } from './tents_plan';
import type { Sign } from './upstairs';
export interface Business {
  /** key of KINDS */ kind: string;
  /** what the board says, and the line below it: the place of the Dari name */ name: string;
  line: string;
  dari?: string;
  /** on the map, not made up to fill the row */ real: boolean;
  /** a board without words: pictures of the goods, plain paint, or none at all */ bare?: 'goods' | 'plain' | 'none';
  /** metres of its step before the wall */ step: number;
  /** a big company's own colours: board and letters, 4 bits for each of red, green and blue */ brand?: RGB;
  /** the entrance of a market, a mall or a big house */ gate?: 'market' | 'mall' | 'house';
  /** on a street of traders: sets out goods, 'rail' with carpets over a balcony (outside.ts) */ trader?: 'step' | 'rail';
  /** its place in the row: neighbours show other goods */ look?: number;
}
type At = Commerce['at'][number];
/** Business blocks, houses of the older centre with shops below, and rows of shops. */ const ROWS = /^T(08|10|11)$/;
/** metres of a bay */ const BAY = 3.6,
  /** how far off the road may be */ FAR = 26,
  /** a spot of the list lies so far before its wall */ OFF = 0.3,
  CELL = 32;
let grid: Map<string, At[]> | null = null;
const near = (C: Commerce, x: number, z: number, r: number) => {
  if (!grid) {
    grid = new Map();
    for (const q of C.at) {
      const k = `${Math.floor(q[0] / CELL)},${Math.floor(q[1] / CELL)}`,
        l = grid.get(k);
      l ? l.push(q) : grid.set(k, [q]);
    }
  }
  const o: At[] = [];
  for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++)
    for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) o.push(...(grid.get(`${a},${b}`) ?? []));
  return o;
};
/** The mix of a spot: a street with one of its own, the smallest ring, or everywhere else. */
export function mixAt(C: Commerce, x: number, z: number, road: string) {
  const i = C.roads[road] ?? C.rings.find((q) => Math.hypot(q[0] - x, q[1] - z) < q[2])?.[3] ?? 0;
  return C.mix[i];
}
const draw = (C: Commerce, m: number[], r: Rnd) => {
  let s = 0;
  for (let q = 1; q < m.length; q += 2) s += m[q];
  s *= r();
  for (let q = 0; q < m.length; q += 2) if ((s -= m[q + 1]) <= 0) return C.kinds[m[q]];
  return C.kinds[m[0]];
};
type Board = Omit<Business, 'step'>;
/** Boards without words, of all small shops. */ const QUIET = 0.2;
/** A front without a name of its own: it writes what it sells, in other words than its neighbours do. A Dari word that hangs next door already is not written again. */
function nobody(kind: string, r: Rnd, near: Set<string> = new Set()): Board {
  const say = KINDS[kind].say,
    other = say.filter((q) => !near.has(q)),
    name = pick(r, other.length ? other : say),
    dari = dariOf(name, say[0]),
    quiet = r() < QUIET || near.has(dari ?? name);
  return { kind, name, line: '', dari, real: false, ...(quiet && { bare: r() < 0.7 ? 'goods' : 'plain' }) };
}
/** Words of a name that tell what the place is. */
const TELLS =
  /\b(hotel|inn|house|restaurant|kitchens?|burger|pizza|pizzeria|grill|steak\w*|noodles|biryani|kebab|kabab|chicken|food|cafe|coffee|bak\w+|pastry|sweets|cream|juice|stores?|shop\w*|market|mart|bazaa?r|mall|plaza|tower|cent(re|er)|gallery|studio|photo\w*|academy|institute|schools?|university|faculty|courses?|clinics?|hospital|dr|dental|dentist|medical|polyclinic|pharma\w*|lab|laborator\w+|radiology|travels?|tours?|air\w*|cargo|logistics?|express|consult\w+|engineering|construction|insurance|tech\w*|solutions?|services?|company|group|trading|ltd|bank|exchange|mobiles?|telecom|phones?|comput\w+|electr\w+|solar|carpets?|jewel\w*|gem\w*|flowers?|florist|plants|furniture|decor\w*|tailor\w*|fashion|boutique|cloth\w*|wear|honey|almonds|super\w*|hyper\w*|grocery|fuel|petrol|oil|tyres|batteries|parts|pump|steel|iron|metal|workshop|print\w*|advertising|sign|book\w*|stationery|gym|bowling|pool|saunas?|yoga|sports?|snooker|hair\w*|barber|salon|laundry|optics?|curtains|houseware|embroidery|paints?|pvc|tools|hardware)\b/i;
/** The word under a name, unless the name says it already. */
export function wordOf(kind: string, name: string) {
  const w = KINDS[kind].say[0],
    stem = (s: string) => s.toLowerCase().slice(0, 5);
  return TELLS.test(name) || name.split(/[^a-z]+/i).some((n) => n.length > 3 && w.split(' ').some((q) => stem(n) === stem(q))) ? '' : w;
}
const known = (C: Commerce, [, , k, , name, dari, no]: At, r: Rnd, near?: Set<string>): Board => {
  const kind = C.kinds[k],
    big = no === undefined ? undefined : C.brands?.[no];
  if (name) return { kind, name, dari: dari || undefined, line: big?.[2] ?? wordOf(kind, name), real: true, brand: big?.[0] ? twoColours(big[0], big[1]) : undefined };
  const b = nobody(kind, r, near);
  return { ...b, dari: dari || b.dari, real: true, ...(dari && { bare: undefined }) };
};
/** What boards say, in both languages. */
const words = (l: Board[]) => new Set(l.filter((b) => !b.bare).flatMap((b) => (b.dari ? [b.name, b.dari] : [b.name])));
/** What the boards within a few steps say. */
const saidNear = (T: Town, x: number, z: number) => words(T.shops.filter((u) => u.biz && Math.abs(u.x - x) < 13 && Math.abs(u.z - z) < 13).map((u) => u.biz!));
/** A small business upstairs: the house does not say the same word twice. */
const upstairs = (b: Board): Board => (b.bare ? { ...b, bare: 'none' } : b);
/** One more shop of the street's mix; if its neighbours have used up all its words, it sells something else. */
function another(C: Commerce, m: number[], r: Rnd, near: Set<string>) {
  let k = draw(C, m, r);
  for (let i = 0; i < 4 && (KINDS[k].say.every((q) => near.has(q)) || (i < 2 && near.has(dariOf(KINDS[k].say[0], '') ?? ''))); i++) k = draw(C, m, r);
  return nobody(k, r, near);
}
/** Metres of free ground before a wall, up to the road; 0 if there is none or something stands between. */
function room(T: Town, f: { x: number; z: number; ax: number; az: number }, l: number, id: number): [number, string] {
  let road = '';
  const way = (a: number) => {
      for (let d = 0.6; d < FAR; d += 0.7) {
        const [x, z] = Town.pt(f, l * a, d),
          h = T.houseAt(x, z);
        if (h >= 0 && (h !== id || d > 1)) return 0;
        if (d < YARD && laneAt(x, z) < 0.3) {
          road = LANE;
          return d;
        }
        const e = T.edge(x, z);
        if (e.d < 0.2) {
          const r = T.m.j.roads[e.id];
          road ||= r?.en ?? '';
          return d;
        }
      }
      return 0;
    },
    w = Math.min(way(0.2), way(0.5), way(0.8));
  return [w, road];
}
/** how far behind the kerb a house may stand on a street of traders and still have shops */ const YARD = 7;
let lines: { of: unknown; p: number[][] } | null = null;
const LANE = 'a lane of traders';
/** the corner of the tile being built */ let OX = 0,
  OZ = 0;
/** Metres to the middle of the nearest lane of City.traders. */
function laneAt(x: number, z: number) {
  let d = 99;
  for (const p of here!.traders ?? [])
    if (typeof p !== 'string')
      for (let q = 0; q + 3 < p.length; q += 2) {
        const [a, b, c, e] = [p[q], p[q + 1], p[q + 2] - p[q], p[q + 3] - p[q + 1]],
          t = Math.min(1, Math.max(0, ((x + OX - a) * c + (z + OZ - b) * e) / (c * c + e * e)));
        d = Math.min(d, Math.hypot(x + OX - a - c * t, z + OZ - b - e * t));
      }
  return d;
}
/** Does a street of traders pass within r metres? */
function trades(T: Town, x: number, z: number, r: number) {
  const names = here!.traders,
    R = T.m.j.roads;
  if (!names) return false;
  if (lines?.of !== R) lines = { of: R, p: R.flatMap((q) => (q.en && names.includes(q.en) ? [q.p] : [])) };
  return laneAt(x, z) < r || lines.p.some((p) => p.some((_, q) => q % 3 === 0 && Math.hypot(p[q] - x, p[q + 2] - z) < r + 5));
}
/** Hands the stalls and the lanes of a roofed market to the cells they lie in. */
function market(T: Town, H: House) {
  const I = H.sarai!;
  T.stalls.push(...I.stalls);
  for (const u of I.stalls) T.cellAt(...Town.pt(u, u.w / 2, -0.5)).units.push(u);
  I.parts.forEach(([a, b, c, d], q) => {
    const [x, z] = Town.pt(I.f, (a + c) / 2, -(b + d) / 2);
    T.add('sarai', x, z, 0, H.s, I.y, q).of = I;
  });
}
export function commerce(T: Town, X: number, Z: number) {
  OX = X;
  OZ = Z;
  const C = here!.commerce!;
  T.out.stats.known = T.out.stats.fronts = T.out.stats.carts = 0;
  T.houses.forEach((H, id) => {
    if (H.k === 'ruined' || H.k === 'mosque' || H.k === 'construction') return;
    T.who = H;
    if (here!.sarais && (H.sarai = saraiOf(T, H, here!.sarais, X, Z) ?? undefined)) market(T, H);
    house(T, C, H, id, X, Z);
  });
  T.who = null;
  if (here!.bazaars) tents(T, X, Z);
  if (here!.hawkers) kerbside(T, X, Z, here!.hawkers);
  if (here!.markets) markets(T, X, Z, here!.markets);
  if (here!.traders) cloths(T, X, Z, here!.traders);
  if (here!.stations) stations(T, X, Z, here!.stations);
}
/** A tree of the map stands before these bays, near enough for its crown to reach an awning. */
function shaded(T: Town, f: { x: number; z: number; ax: number; az: number }, x0: number, w: number) {
  const t = T.trunks;
  for (let q = 0; q < t.length; q += 2) {
    const a = t[q] - f.x,
      b = t[q + 1] - f.z,
      out = b * f.ax - a * f.az,
      x = a * f.ax + b * f.az;
    if (out > 0 && out < 4.4 && x > x0 - 1.6 && x < x0 + w + 1.6) return true;
  }
  return false;
}
function house(T: Town, C: Commerce, H: House, id: number, X: number, Z: number) {
  const p = H.p,
    n = p.length / 2,
    row = !!H.t && ROWS.test(H.t);
  let R = 0;
  for (let q = 0; q < p.length; q += 2) R = Math.max(R, Math.hypot(p[q] - H.cx, p[q + 1] - H.cz));
  const list = near(C, H.cx + X, H.cz + Z, R + 1),
    /* a street of traders: shops under every house, whatever kind the map makes of it */ traders = H.k !== 'mud' && trades(T, H.cx, H.cz, R + YARD);
  if (!row && !list.length && !traders) return;
  const r = rng((H.s * 3.71 + 0.13) % 1),
    floors = isTall(H) ? floorsOf(H) : H.h > 5 ? 2 : 1,
    fh = H.h / floors;
  let most = 0;
  for (let e = 0; e < n; e++) {
    const k = (e + 1) % n,
      dx = p[k * 2] - p[e * 2],
      dz = p[k * 2 + 1] - p[e * 2 + 1],
      l = Math.hypot(dx, dz);
    if (l < 2.6) continue;
    const f = { x: p[e * 2], z: p[e * 2 + 1], ax: dx / l, az: dz / l, w: l },
      here2 = list
        .map((q): [number, At] | null => {
          const a = q[0] - X - f.x,
            b = q[1] - Z - f.z,
            x = a * f.ax + b * f.az;
          return Math.abs(b * f.ax - a * f.az - OFF) < 0.25 && x > 0 && x < l ? [x, q] : null;
        })
        .filter((q) => !!q)
        .sort((a, b) => a[0] - b[0]);
    if (!here2.length && ((!row && !traders) || l < 3)) continue;
    const [walk, road] = room(T, f, l, id),
      ours = traders && walk < YARD && (road === LANE || here!.traders!.includes(road)),
      lined = row || ours,
      at = (a: number) => Town.pt(f, a, 0),
      put = (s: Omit<Sign, 'e'>) => void (H.boards ??= []).push({ e, ...s });
    const said = () => words(H.boards?.map((b) => b.b) ?? []);
    /* a board between the windows, on another floor or further along where one hangs already */ const hang = (x: number, f: number, w: number, b: Board) => {
      const up = Math.max(1, floors - 1),
        clear = (f: number, x: number) => x > w / 2 && x < l - w / 2 && !H.boards?.some((q) => q.e === e && q.f === f && Math.abs(q.x - x) < (q.w + w) / 2 + 0.2);
      for (const s of [0, 1, -1, 2, -2])
        for (let i = 0; i < up; i++) {
          const g = 1 + ((f - 1 + i) % up);
          if (clear(g, x + s * (w + 0.3))) return put({ x: x + s * (w + 0.3), f: g, w, b });
        }
      put({ x, f, w, b });
    };
    T.out.stats.known += here2.length;
    // what goes above the shops or beside a door
    const high = here2.filter(([, q]) => SIZES[q[3]] === 'up'),
      low = here2.filter(([, q]) => SIZES[q[3]] !== 'up'),
      c = Math.floor((l - 0.4) / (l < 7.6 ? 3 : BAY)),
      shops = walk >= 1.2 && c > 0 && H.k !== 'mud' && (lined || low.some(([, q]) => SIZES[q[3]] !== 'house'));
    for (const [x, q] of high) hang(x, floors > 1 ? 1 + Math.floor(r() * Math.min(3, floors - 1)) : 1, 2.8, upstairs(known(C, q, r, said())));
    if (!here2.length && !lined) continue;
    if (!shops) {
      for (const [x, q] of low) put({ x, f: SIZES[q[3]] === 'house' && floors > 2 ? floors - 1 : 0, w: SIZES[q[3]] === 'house' ? 5 : 3, b: known(C, q, r) });
      if (low.length) H.blind &= ~(1 << e);
      continue;
    }
    const w = (l - 0.4) / c,
      step = Math.min(1.15, walk - 0.35),
      top = H.y + H.h,
      ground = (x0: number, x1: number) => {
        let g = -1e9;
        for (let a = 0; a <= 3; a++) for (const d of [0.1, step]) g = Math.max(g, T.height(...Town.pt(f, x0 + ((x1 - x0) * a) / 3, d)));
        return g + 0.18;
      },
      G = Array.from({ length: c }, (_, i) => ground(0.2 + i * w, 0.2 + (i + 1) * w)),
      hi = Math.max(...G),
      flat = hi - Math.min(...G) < 0.45,
      tall = (i: number) => Math.min(3.3, (floors < 2 ? top : H.y + fh + 0.25) - (flat ? hi : G[i])),
      fits = (i: number) => tall(i) >= 2.65 && H.y - (flat ? hi : G[i]) < 1.5;
    // the known ones take the bays nearest to their spot, the wide ones first
    const own: (number | null)[] = Array(c).fill(null),
      big = (q: At) => (SIZES[q[3]] === 'shop' ? 1 : SIZES[q[3]] === 'wide' ? (c > 4 ? 3 : 2) : 2);
    low
      .map(([x, q], i) => ({ x, q, i, n: Math.min(c, big(q)) }))
      .sort((a, b) => b.n - a.n || a.x - b.x)
      .forEach(({ x, q, i, n }) => {
        for (; n > 0; n--) {
          let best = -1,
            d = 1e9;
          for (let s = 0; s + n <= c; s++) {
            const m = Math.abs(0.2 + (s + n / 2) * w - x);
            if (m < d && Array.from({ length: n }, (_, j) => s + j).every((j) => own[j] === null && fits(j))) {
              d = m;
              best = s;
            }
          }
          if (best < 0) continue;
          for (let j = 0; j < n; j++) own[best + j] = i;
          return;
        }
        if (floors > 1) hang(x, 1, 2.8, known(C, q, r));
        else put({ x, f: 0, w: 2.8, b: known(C, q, r) });
      });
    const free = own.map((_, i) => i).filter((i) => own[i] === null && i > 0 && i < c - 1),
      hole = H.sarai?.holes.find((h) => h.e === e),
      way = hole ? Math.floor(((hole.x0 + hole.x1) / 2 - 0.2) / w) : -1,
      front = hole && H.sarai!.steps.find((q) => q.out > 0),
      door = floors > 1 && !H.shops && free.length ? free[Math.floor(r() * free.length)] : -1,
      bays: Unit[] = [],
      mix = mixAt(C, at(l / 2)[0] + X, at(l / 2)[1] + Z, road);
    if (front) front.walk = walk;
    let prev: Unit | null = null;
    for (let i = 0, N = 1; i < c; i += N) {
      const who = own[i];
      N = 1;
      if (who !== null) while (i + N < c && own[i + N] === who && i + N !== way) N++;
      const seed = [r(), r(), r(), r(), r()],
        fy = flat ? hi : Math.max(...G.slice(i, i + N)),
        h1 = tall(i) - (flat ? 0 : fy - G[i]),
        W = w * N;
      let d = 0.6;
      while (d < 4.6 && [0.1, 0.5, 0.9].every((a) => inPoly(...Town.pt(f, 0.2 + i * w + a * W, -d - 0.4), p))) d += 0.4;
      if (i === way || (who === null && (!lined || i === door)) || !fits(i) || d < 1.4) {
        if (who !== null) put({ x: 0.2 + i * w + W / 2, f: 0, w: Math.min(W - 0.3, 4), b: known(C, low[who][1], r) });
        if (prev) prev.last = true;
        prev = null;
        continue;
      }
      const size = who === null ? 'shop' : SIZES[low[who][1][3]],
        near = saidNear(T, ...at(0.2 + i * w)),
        biz: Business = {
          ...(who === null ? another(C, mix, r, near) : known(C, low[who][1], r, near)),
          step,
          gate: size === 'market' || size === 'mall' || size === 'house' ? size : undefined,
        },
        K = KINDS[biz.kind],
        [x, z] = at(0.2 + i * w),
        u: Unit = {
          x,
          z,
          ax: f.ax,
          az: f.az,
          w: W,
          d,
          fy,
          gy: fy - 0.18,
          lo: H.lo,
          h1,
          top: fy + h1,
          two: false,
          trade: K.t,
          style: 1,
          tint: seed[0],
          accent: seed[1],
          sign: 0,
          open: !!biz.gate || seed[2] > (biz.real ? 0.04 : 0.09),
          lite: true,
          /* cloth, tarpaulin or sheets over most open shops, a cloth blind before a third of the glass fronts, none under a tree */ awn: biz.brand || shaded(T, f, 0.2 + i * w, W) ? 5 : K.f === 'g' ? (seed[3] < 0.32 ? 2 : 5) : [0, 1, 2, 2, 2, 4, 4, 5][Math.floor(seed[3] * 8)],
          s: seed[4],
          first: !prev || Math.abs(prev.fy - fy) > 0.12,
          last: i + N >= c,
          near: true,
          upSign: -1,
          of: H,
          walk,
          biz,
        };
      /* room for benches and piles before an open shop */ if (K.f !== 'g' && walk > 2.6 && [0.1, 0.5, 0.9].every((a) => T.height(...Town.pt(u, W * a, 2.05)) < fy - 0.08)) biz.step = 2.05;
      if (prev && u.first) prev.last = true;
      prev = u;
      bays.push(u);
      T.shops.push(u);
      T.cellAt(...Town.pt(f, 0.2 + i * w + W / 2, -0.5)).units.push(u);
      T.fbox(u, 0, u.lo, 0, W, fy, biz.step);
      T.out.stats.fronts++;
      if (biz.gate && floors > 1) put({ x: 0.2 + i * w + W / 2, f: Math.min(floors - 1, 2), w: Math.min(l - 0.6, 4 + 2 * r() + (size === 'mall' ? 3 : 0)), b: biz, big: true });
    }
    if (lined) above(H, floors, l, w, c, r, put);
    if (ours)
      for (const [i, u] of bays.entries()) {
        u.biz!.look = i + ((H.s * 97) | 0);
        const x = (u.x - f.x) * f.ax + (u.z - f.z) * f.az + u.w / 2,
          free = !u.biz!.gate && floors > 1 && /carpet|handicraft/.test(u.biz!.kind) && !H.boards?.some((b) => b.e === e && b.f === 1 && Math.abs(b.x - x) < (b.w + u.w) / 2);
        u.biz!.trader = free && (u.s * 53) % 1 < 0.55 ? 'rail' : 'step';
      }
    if (!bays.length) continue;
    (H.shops ??= []).push({ e, bays, door: door < 0 ? -1 : 0.2 + (door + 0.5) * w });
    H.blind &= ~(1 << e);
    carts(T, f, bays, walk, r, !!here!.hawkers?.includes(road));
    T.keep(f, 0.5, Math.min(walk, 9));
    if (l > most && (door >= 0 || !most)) {
      most = l;
      H.fe = e;
      H.fx = -f.az;
      H.fz = f.ax;
    }
  }
}
/** Carts and mats at the kerb: kind, half its room along the kerb, half sizes of its solid box. */ const CARTS: Record<string, [string, number, number, number]> = {
    fruit: ['s_fruit', 1, 0.95, 0.6],
    cart: ['cart', 1, 0.95, 0.65],
    bolani: ['s_bolani', 1.1, 0.95, 0.6],
    juice: ['s_juice', 1.1, 0.95, 0.6],
    cobbler: ['s_cobbler', 1, 0.5, 0.35],
    cards: ['s_phone', 0.7, 0.45, 0.3],
    cans: ['s_cans', 1, 0.8, 0.45],
    shoes: ['s_shoes', 1.25, 0, 0],
    tools: ['s_tools', 1, 0, 0],
  },
  /** what stands before which shop */ BY: Record<string, string[]> = {
    greens: ['fruit', 'cart', 'cart'],
    driedfruit: ['fruit', 'cart'],
    clothes: ['shoes', 'shoes', 'cards'],
    shoes: ['shoes', 'cobbler'],
    cloth: ['shoes', 'cart'],
    mobile: ['cards'],
    hardware: ['tools'],
    household: ['cart', 'cans'],
    grocer: ['cart', 'fruit'],
    restaurant: ['bolani', 'juice'],
    bakery: ['bolani'],
  };
/** Street sellers between the shops and the kerb, more of them where the shops sell to the crowd. The way along the shops and into them stays free. */
function carts(T: Town, f: { x: number; z: number; ax: number; az: number }, bays: Unit[], walk: number, r: Rnd, hawk = false) {
  for (const u of bays) {
    const by = BY[u.biz!.kind],
      p = r(),
      kind = r(),
      turn = (r() - 0.5) * 0.24,
      s = r();
    if (p > (hawk ? (by ? 0.5 : 0.3) : by ? 0.34 : 0.07)) continue;
    const [t, q, hx, hz] = CARTS[pick(() => kind, by ?? ['bolani', 'juice', 'fruit', 'cards', 'cobbler'])],
      d = Math.min(walk - 0.95, u.biz!.step + 3.2),
      [x, z] = Town.pt(u, u.w, d),
      yaw = Math.atan2(-f.az, f.ax);
    if (d < u.biz!.step + 1.9 || T.solidAt(x, z, q) || T.edge(x, z).d < 0.85 || T.river(x, z) < 3 || T.houseAt(x, z) >= 0) continue;
    const y = T.height(x, z);
    if ([-q, q].some((a) => Math.abs(T.height(x + f.ax * a, z + f.az * a) - y) > 0.12)) continue;
    T.add(t, x, z, yaw + turn, s);
    if (hx) T.box(x, y + 0.5, z, hx, 0.5, hz, yaw + turn);
    T.out.stats.carts++;
  }
}
/** Doctors, lawyers and courses in the rooms over the shops: a board under the window, more of them the busier the house is. */
function above(H: House, floors: number, l: number, w: number, c: number, r: Rnd, put: (s: Omit<Sign, 'e'>) => void) {
  const busy = floors < 2 ? 0 : (0.1 + 0.5 * r() ** 2) * (H.t === 'T11' ? 0.6 : 1);
  for (let f = 1; f < Math.min(floors, 5); f++)
    for (let i = 0; i < c; i++) {
      const x = 0.2 + (i + 0.5) * w,
        said = words(H.boards?.map((b) => b.b) ?? []);
      if (r() > busy * (f === 1 ? 1.2 : 0.8) || x < 1.4 || x > l - 1.4 || H.boards?.some((b) => b.f === f && Math.abs(b.x - x) < b.w / 2 + 1.5)) continue;
      put({ x, f, w: 1.7 + r() * 1.1, b: upstairs(nobody(pick(r, ABOVE), r, said)) });
    }
}
