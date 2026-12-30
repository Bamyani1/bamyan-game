/** Shops round the two squares at the west bridge and along the first stretch of the bazaar, which the map draws as plain mud houses.
 *  Where they stand is measured on the map and the satellite picture, how they look on videos of 2025 and 2026. */
import { Town, type Unit } from '../layout';
import { rng } from '../mb';
import { along, avenueOf, townWays } from '../../avenue';
import type { Road } from '../../world';
import { HEAD, OUT, STEPS, terrace } from '../rooms/arches';
import type { Frame } from '../sites';
interface Line {
  /** end nodes of the road */ a: number;
  b: number;
  /** or the shop fronts themselves, x and z */ p?: number[];
  /** metres along it */ s0: number;
  s1: number;
  /** 1 right, -1 left of its direction */ side: number;
  /** distance from its middle to the shop fronts, at both ends */ D: [number, number];
  d: number;
  face: number;
  two: number;
  /** free gaps between buildings, share */ gap: number;
  tint?: number;
  /** containers and sheds behind */ backs?: boolean;
  trades: string[];
}
const FOOD = ['greens', 'greens', 'driedfruit', 'grocer', 'flour', 'butcher', 'greens', 'tea', 'kebab', 'bakery', 'shoes', 'cloth'],
  TOWN = [
    'pharmacy',
    'mobile',
    'photo',
    'grocer',
    'tailor',
    'hardware',
    'moto',
    'tyres',
    'stoves',
    'cloth',
    'barber',
    'solar',
    'books',
    'driedfruit',
    'hotel',
    'tea',
    'shoes',
    'carpet',
  ];
const LINES: Line[] = [
  { a: 478, b: 521, s0: 17, s1: 196, side: -1, D: [9.6, 8.1], d: 4.2, face: 1, two: 0, gap: 0.05, tint: 0.1, backs: true, trades: FOOD },
  { a: 478, b: 521, s0: 17, s1: 188, side: 1, D: [9.4, 10.6], d: 7, face: 2, two: 0.62, gap: 0.12, trades: TOWN },
  { a: 472, b: 473, s0: -78, s1: -15, side: 1, D: [8.2, 8.8], d: 3.6, face: 1, two: 0, gap: 0.12, tint: 0.6, trades: FOOD },
  { a: 472, b: 473, s0: -96, s1: -17, side: -1, D: [8, 8.6], d: 5, face: 1, two: 0, gap: 0.16, tint: 0.35, trades: TOWN },
  {
    a: 482,
    b: 494,
    s0: 13,
    s1: 40,
    side: 1,
    D: [8.4, 7.6],
    d: 6,
    face: 0,
    two: 0,
    gap: 0,
    trades: ['pharmacy', 'photo', 'butcher', 'pharmacy', 'mobile', 'barber'],
  },
  { a: 483, b: 495, s0: 11, s1: 24, side: 1, D: [6.2, 5.6], d: 4, face: 1, two: 0, gap: 0.1, tint: 0.6, trades: TOWN },
  { a: 0, b: 0, p: [-246.5, -84.5, -238.5, -84.3, -227.5, -91.3], s0: 0, s1: 0, side: -1, D: [0, 0], d: 4.2, face: 1, two: 0, gap: 0, tint: 0.1, trades: FOOD },
  { a: 0, b: 0, p: [-299.5, -71.5, -289, -76.3, -279.5, -74], s0: 0, s1: 0, side: 1, D: [0, 0], d: 3.4, face: 1, two: 0, gap: 0, tint: 0.8, trades: FOOD },
];
/** Solar street lamps on the kerb: x, z, turn. */
const LAMPS: [number, number, number][] = [
  [-309.5, -101, 0.9],
  [-284, -72.5, -2.5],
  [-249.5, -57.5, -2.4],
  [-222, -91.5, 0.95],
  [-187.5, -115.5, 0.95],
  [-151.5, -141, 0.95],
  [-114, -166.5, 0.95],
  [-79, -191, 0.95],
  [-329, -58, 0.9],
  [-310, -57, -2.3],
];
/** The way from the river bank to the bazaar stays open: the first night goes through it. */ const WAY: [number, number][] = [
  [-213, -112.5],
  [-206, -112.7],
  [-199.8, -112.8],
  [-197.5, -108.5],
];
/** Containers west of the road to the cliff. */ const BOXES: [number, number, number][] = [
  [-309.5, -112.5, 1.62],
  [-310, -119.5, 1.6],
  [-310.4, -127, 1.63],
];
/** Barrows and heaps before the shops of the river side: kind, half width, half depth. */
const STALLS: [string, number, number][] = [
  ['s_fruit', 0.95, 0.6],
  ['cart', 0.9, 0.55],
  ['stall', 0.9, 0.55],
  ['s_fruit', 0.95, 0.6],
  ['crates', 0.6, 0.4],
  ['cart', 0.9, 0.55],
  ['sacks', 0.6, 0.4],
  ['s_juice', 0.95, 0.6],
  ['s_shoes', 0, 0],
];
/** Painted kerb on both sides of a road, open where other ways join it. from: metres of it that stay free; solid: wheels feel it. */
function kerb(T: Town, rd: Road, own: Set<number>, from: number, solid: boolean) {
  for (const side of [-1, 1]) {
    let a: [number, number] | null = null,
      n = 0;
    along(rd, 5.58, (x, z, tx, tz, s) => {
      const D = rd.w / 2 + 0.28,
        b: [number, number] = [x - tz * side * D, z + tx * side * D],
        p = a;
      a = b;
      if (!p || s < from) return;
      const clear = [0, 0.5, 1].every((t) => T.edge(p[0] + (b[0] - p[0]) * t, p[1] + (b[1] - p[1]) * t, T.segs, (q) => own.has(q)).d > 0.6);
      if (!clear) return;
      const [q, e] = side > 0 ? [b, p] : [p, b],
        l = Math.hypot(e[0] - q[0], e[1] - q[1]),
        o = T.add('s_kerb', q[0], q[1], Math.atan2(-(e[1] - q[1]), e[0] - q[0]), (n * 0.137) % 1, undefined, l, 0);
      n++;
      const mx = (q[0] + e[0]) / 2,
        mz = (q[1] + e[1]) / 2;
      if (solid) T.box(mx, T.height(mx, mz) - 0.02, mz, l / 2, 0.2, 0.11, o.yaw);
    });
  }
}
function solar(T: Town, x: number, z: number, yaw: number) {
  const o = T.add('s_solar', x, z, yaw, 0.5),
    X = x + Math.sin(yaw) * 1.4,
    Z = z + Math.cos(yaw) * 1.4;
  T.box(x, o.y + 3.25, z, 0.075, 3.25, 0.075);
  T.out.street.push(X, o.y + 6.1, Z);
  T.out.night.push(X, o.y + 6.1, Z, 0.95);
}
/** Kerbs on the road to the cliff and on the wide roads of the new town, those with solar lamps on alternate sides. */
function kerbs(T: Town) {
  const R = T.m.j.roads as Road[],
    ids = (l: Road[]) => new Set(l.map((r) => R.indexOf(r))),
    cliff = avenueOf(R),
    ways = townWays(R),
    own = ids(ways);
  if (cliff) kerb(T, cliff, ids([cliff]), 46, true);
  let k = 0,
    last = -99,
    run = 0;
  for (const r of ways) {
    kerb(T, r, own, 0, false);
    let len = 0;
    along(r, 4, (x, z, tx, tz, s) => {
      len = s + 4;
      if (run + s - last < 34) return;
      const side = k % 2 ? 1 : -1,
        D = r.w / 2 + 0.75,
        X = x - tz * side * D,
        Z = z + tx * side * D;
      if (T.edge(X, Z, T.segs, (q) => own.has(q)).d < 1 || T.houseAt(X, Z) >= 0) return;
      last = run + s;
      k++;
      solar(T, X, Z, Math.atan2(x - X, z - Z));
    });
    run += len;
  }
}
export function west(T: Town) {
  let n = 0;
  const front: [Frame, number][] = [];
  LINES.forEach((L, li) => {
    const rd = L.p ?? T.m.j.roads.find((q) => q.a === L.a && q.b === L.b)?.p.filter((_, i) => i % 3 !== 1);
    if (!rd) return;
    const p: [number, number, number][] = [];
    for (let k = 0; k < rd.length; k += 2) {
      const [x, z] = [rd[k], rd[k + 1]],
        q = p[p.length - 1];
      p.push([x, z, q ? q[2] + Math.hypot(x - q[0], z - q[1]) : 0]);
    }
    const len = p[p.length - 1][2],
      s0 = L.s0 < 0 ? len + L.s0 : L.s0,
      s1 = L.s1 <= 0 ? len + L.s1 : L.s1,
      r = rng(0.271 + li * 0.113);
    const at = (s: number): [number, number] => {
      let k = 1;
      while (k < p.length - 1 && p[k][2] < s) k++;
      const [a, b] = [p[k - 1], p[k]],
        t = (s - a[2]) / (b[2] - a[2]),
        l = b[2] - a[2],
        D = L.D[0] + ((L.D[1] - L.D[0]) * (s - s0)) / (s1 - s0),
        tx = (b[0] - a[0]) / l,
        tz = (b[1] - a[1]) / l;
      return [a[0] + (b[0] - a[0]) * t - tz * L.side * D, a[1] + (b[1] - a[1]) * t + tx * L.side * D];
    };
    let prev: Unit | null = null;
    for (let s = s0; s < s1 - 3;) {
      const N = 3 + Math.floor(r() * 4),
        two = r() < L.two,
        o = {
          h1: L.face === 2 ? 3.3 : 3 + r() * 0.1,
          two,
          style: L.face === 1 ? [6, 6, 3, 0, 6][Math.floor(r() * 5)] : L.face ? 1 + Math.floor(r() * 3) : 1,
          tint: L.tint ?? r(),
          accent: r(),
          near: false,
          shut: 0.12,
          face: L.face,
          trades: L.trades,
          up: L.face === 1 ? 0.12 : r() * 0.4,
        },
        w = 3.3 + r() * 0.5;
      prev = null;
      for (let i = 0; i < N && s < s1 - 3; i++, s += w) {
        const [A, B] = [at(s), at(s + w)],
          [q, e] = L.side > 0 ? [B, A] : [A, B],
          l = Math.hypot(e[0] - q[0], e[1] - q[1]),
          f = { x: q[0], z: q[1], ax: (e[0] - q[0]) / l, az: (e[1] - q[1]) / l, w: l };
        const way = WAY.map(([x, z]) => [(x - f.x) * f.ax + (z - f.z) * f.az, (z - f.z) * f.ax - (x - f.x) * f.az]);
        if (way.some(([a, b]) => a > -1.5 && a < l + 1.5 && b > -L.d - 1.2 && b < 3) || !T.fits(f, L.d, 2.3)) {
          if (prev) prev.last = true;
          prev = null;
          continue;
        }
        const u: Unit = T.bay(f, L.d, prev, i === N - 1, L.face === 1 ? { ...o, accent: r() } : o);
        if (prev && u.first) prev.last = true;
        prev = u;
        T.taken(f, L.d);
        front.push([f, L.p ? 3 : L.D[0] - 4.8]);
        n++;
        if (L.trades === FOOD && r() < 0.6) {
          const [k, hx, hz] = STALLS[Math.floor(r() * STALLS.length)],
            along = w * (0.2 + r() * 0.3),
            out = Math.min(3.55, T.edge(...Town.pt(f, along, 0)).d - 1.2),
            /* whole on the ground beside the road, no wheel on it */ [x, z] = Town.pt(f, along, out),
            yaw = Math.atan2(-f.az, f.ax) + (r() - 0.5) * 0.25;
          if (out > 2.9) {
            const c = T.add(k, x, z, yaw, r());
            if (hx) T.box(x, c.y + 0.5, z, hx, 0.5, hz, yaw);
          }
        }
        if (L.backs && i % 2 && r() < 0.8) {
          const [x, z] = Town.pt(f, 0, -L.d - 1.5),
            yaw = Math.atan2(-f.az, f.ax);
          if (T.river(x, z) > 1.6 && !way.some(([a, b]) => Math.abs(a) < 4.4 && b < -L.d + 0.8)) {
            const c = T.add('pl_cabin', x, z, yaw, r(), T.height(x, z), 1 + Math.floor(r() * 5));
            T.box(x, c.y + 1.3, z, 3, 1.4, 1.25, yaw);
          }
        }
      }
      if (prev) prev.last = true;
      s += r() < L.gap ? 2.5 + r() * 3 : 0.04;
    }
  });
  for (const [f, D] of front) T.keep(f, 0, D);
  for (const [x, z, a] of BOXES) {
    const c = T.add('pl_cabin', x, z, a, 0.5, undefined, 1 + (Math.abs(Math.round(z)) % 5));
    T.box(x, c.y + 1.3, z, 3, 1.4, 1.25, a);
  }
  for (const [x, z, yaw] of LAMPS) if (T.edge(x, z).d > 0.15) solar(T, x, z, yaw);
  kerbs(T);
  T.out.stats.units = (T.out.stats.units ?? 0) + n;
  T.out.stats.west = n;
}
/** Floors and rails of the terraces over the walk, and outside stairs to some of them where the street is wide enough. */
export function terraces(T: Town) {
  const L = T.shops.filter((u) => u.face === 2 && terrace(u)),
    up: Unit[] = [];
  for (const u of L) {
    const [ex, ez] = Town.pt(u, u.w, 0),
      v = L.find((q) => q !== u && Math.hypot(q.x - ex, q.z - ez) < 0.3 && q.tint === u.tint && Math.abs(q.fy - u.fy) < 0.35);
    if (!v || (u.s * 47.9) % 1 > 0.6 || up.some((q) => q.tint === u.tint && Math.hypot(q.x - u.x, q.z - u.z) < 26)) continue;
    const free = [0, 0.5, 1, 1.25].every((k) => {
      const [x, z] = Town.pt(u, u.w * k, 2.55),
        [a, b] = Town.pt(u, u.w * k, 3.1);
      return (
        T.edge(a, b).d > 0.15 &&
        ![x - 60, x + 60].some((X) =>
          T.cellAt(X, z)
            .misc.concat(T.cellAt(x, z).misc)
            .some((m) => Math.hypot(m.x - x, m.z - z) < 1.3),
        )
      );
    });
    if (!free) continue;
    up.push(u);
    u.stair = 1;
    v.stair = 2;
    const y0 = u.gy - 0.05,
      H = u.fy + u.h1 + HEAD - y0;
    for (let i = 0; i < STEPS; i++) {
      const a = 0.1 + ((u.w - 0.2) * i) / STEPS,
        y = y0 + (H * (i + 1)) / STEPS;
      T.fbox(u, a, y - 0.24, OUT + 0.06, a + (u.w - 0.2) / STEPS, y, OUT + 0.86);
    }
    T.fbox(v, -0.1, y0 + H - 0.14, OUT, 0.8, y0 + H, OUT + 0.86);
    /* its rail, or he runs through it and falls */ T.fbox(v, 0.7, y0 + H, OUT, 0.78, y0 + H + 0.95, OUT + 0.86);
    T.fbox(v, 0, y0 + H, OUT + 0.8, 0.7, y0 + H + 0.95, OUT + 0.86);
  }
  for (const u of L) {
    const y = u.fy + u.h1 + HEAD;
    T.fbox(u, 0, y - 0.3, 0, u.w, y - 0.03, OUT);
    T.fbox(u, u.stair === 2 ? 0.85 : 0, y, OUT - 0.12, u.w, y + 0.95, OUT - 0.04);
  }
}
