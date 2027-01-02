/** Stalls under umbrellas and tarpaulins down the middle of a bazaar lane that no car takes (City.bazaars). Where the lanes are is known from the satellite picture; the single stalls stand by rule. */
import type { Market } from '../../../city/types';
import type { Town } from '../layout';
/** `a` of a 'tent' that is a booth (booth.ts) */
export const BOOTH = 2,
  /** or a cloth from wall to wall over a lane (birds.ts) */ ACROSS = 3,
  /** or a money changer's table, under an umbrella or under a roof */ MONEY = 4,
  ROOFED = 5,
  /** or what a wholesaler has before his door */ SACKS = 6;
const hash = (x: number, z: number, k: number) => Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + k) * 43758.5453) % 1;
export function tents(T: Town, X: number, Z: number) {
  const R = T.m.j.roads,
    own = new Set(R.flatMap((r, i) => (r.cls === 'pedestrian' ? [i] : [])));
  let n = 0;
  for (const i of own) {
    const p = R[i].p;
    for (let q = 0; q + 5 < p.length; q += 3) {
      const dx = p[q + 3] - p[q],
        dz = p[q + 5] - p[q + 2],
        l = Math.hypot(dx, dz);
      if (l < 3) continue;
      const mx = (p[q] + p[q + 3]) / 2,
        mz = (p[q + 2] + p[q + 5]) / 2,
        u = hash(mx + X, mz + Z, 1),
        v = hash(mx + X, mz + Z, 2),
        /* a wide street without cars has its sellers along both sides */ o = (v - 0.5) * 1.3 + (R[i].w > 10 ? (q & 1 ? 1 : -1) * (R[i].w / 2 - 1.6) : 0),
        x = mx - (dz / l) * o,
        z = mz + (dx / l) * o,
        y = T.height(x, z),
        yaw = Math.atan2(-dz, dx) + (u - 0.4) * 0.12;
      if (u > 0.8 || T.edge(x, z, undefined, (id) => own.has(id)).d < 3 || T.solidAt(x, z, 1.2)) continue;
      /* somebody with a load gets by on both sides */ if ([-1, 1].some((s) => [1.4, 2, 2.7].some((d) => T.houseAt(x - (dz / l) * s * d, z + (dx / l) * s * d) >= 0))) continue;
      if ([-1, 1].some((s) => Math.abs(T.height(x + (dx / l) * s, z + (dz / l) * s) - y) > 0.14)) continue;
      T.add('tent', x, z, yaw, v, y);
      T.box(x, y + 0.45, z, 0.95, 0.45, 0.45, yaw);
      n++;
    }
  }
  T.out.stats.tents = n;
}
/** Sellers' tables under umbrellas along the kerbs of a crowded street (City.hawkers), where the pavement is deep enough for them and for the way along the houses. Each stands with its seller's back to the cars. */
export function kerbside(T: Town, X: number, Z: number, names: string[]) {
  const R = T.m.j.roads;
  R.forEach((r) => {
    if (!r.en || !names.includes(r.en)) return;
    const p = r.p;
    for (let q = 0; q + 5 < p.length; q += 3) {
      const dx = p[q + 3] - p[q],
        dz = p[q + 5] - p[q + 2],
        l = Math.hypot(dx, dz);
      for (let a = 2; a < l - 1; a += 4.3)
        /* a one-way road is half of the street: its pavement is on the outer side, where the lamps stand */ for (const side of r.oneway ? [1] : [-1, 1]) {
          const nx = (-dz / l) * side,
            nz = (dx / l) * side,
            at = (d: number): [number, number] => [p[q] + (dx / l) * a + nx * (r.w / 2 + d), p[q + 2] + (dz / l) * a + nz * (r.w / 2 + d)],
            [x, z] = at(1.5),
            u = hash(x + X, z + Z, 3),
            v = hash(x + X, z + Z, 4);
          if (u > 0.74) continue;
          /* a pavement before houses: nothing built for 5 m, no other road, and a wall not far behind */ let wall = 0;
          for (let d = 0.4; d < 15 && !wall; d += 0.6) {
            const c = at(d);
            if (T.houseAt(...c) >= 0) wall = d;
            else if (d > 0.9 && d < 6.5 && T.edge(...c).d < 0.4) break;
          }
          if (wall < 4.8 || !T.mine(x, z) || T.solidAt(x, z, 1, false) || T.edge(x, z).d < 1.1 || T.river(x, z) < 3) continue;
          const y = T.height(x, z);
          if ([-0.9, 0.9].some((s) => Math.abs(T.height(x + (dx / l) * s, z + (dz / l) * s) - y) > 0.12)) continue;
          if (T.cellAt(x, z).misc.some((m) => Math.hypot(m.x - x, m.z - z) < 1.9) || T.posts.some(([a, b]) => Math.hypot(a - x, b - z) < 1.4) || /* its roof would stand in a tree's crown */ T.trunks.some((a, q) => !(q & 1) && Math.hypot(a - x, T.trunks[q + 1] - z) < 3.2)) continue;
          /* customers on the side of the houses */ const yaw = Math.atan2(nx, nz) + (v - 0.5) * 0.16;
          T.add('tent', x, z, yaw, v, y, 1);
          T.box(x, y + 0.45, z, 0.95, 0.45, 0.45, yaw);
          T.out.stats.tents = (T.out.stats.tents ?? 0) + 1;
        }
    }
  });
}
/** Rows of stalls on open ground (City.markets): booths, and between them umbrellas and tarpaulins. */
export function markets(T: Town, X: number, Z: number, L: Market[]) {
  const lanes = new Set(T.m.j.roads.flatMap((r, i) => (r.cls === 'pedestrian' ? [i] : [])));
  for (const { p, side, every, full, loose, goods, roofed } of L)
    for (let q = 0; q + 3 < p.length; q += 2) {
      const [a, b, c, d] = p.slice(q, q + 4),
        l = Math.hypot(c - a, d - b),
        [ux, uz] = [(c - a) / l, (d - b) / l],
        n = Math.floor(l / every);
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) * l) / n,
          u = hash(a + ux * s, b + uz * s, 5),
          v = hash(a + ux * s, b + uz * s, 6);
        if (u > full) continue;
        const o = (v - 0.5) * (loose ? 1.6 : 0.3),
          x = a + ux * s - uz * o - X,
          z = b + uz * s + ux * o - Z;
        if (Math.abs(x) > 520 || Math.abs(z) > 520 || T.edge(x, z, undefined, goods === 'sacks' ? (id) => lanes.has(id) : undefined).d < 2 || T.houseAt(x, z) >= 0) continue;
        if (goods === 'sacks' && ([-1.1, 1.1].some((s) => T.houseAt(x + ux * s, z + uz * s) >= 0 || T.houseAt(x - uz * s, z + ux * s) >= 0) || T.solidAt(x, z, 1.2))) continue;
        const yaw = Math.atan2(-uz * side, ux * side) + (u - full / 2) * (loose ? 0.3 : 0.05),
          tent = goods ? true : loose ? u < full * 0.55 : u < full * 0.1,
          y = T.height(x, z);
        T.add('tent', x, z, yaw, v, y, goods === 'sacks' ? SACKS : goods ? (roofed ? ROOFED : MONEY) : tent ? 1 : BOOTH);
        T.box(x, y + 0.45, z, tent ? 0.95 : 1.35, 0.45, 0.45, yaw);
        T.out.stats.tents = (T.out.stats.tents ?? 0) + 1;
      }
    }
}
/** Cloths over the lanes of traders, wherever a wall stands on both sides; b: half the way between the walls. */
export function cloths(T: Town, X: number, Z: number, L: (string | number[])[]) {
  for (const p of L)
    if (typeof p !== 'string')
      for (let q = 0; q + 3 < p.length; q += 2) {
        const [dx, dz] = [p[q + 2] - p[q], p[q + 3] - p[q + 1]],
          l = Math.hypot(dx, dz);
        for (let a = 2; a < l - 1; a += 4.4) {
          const x = p[q] + (dx / l) * a - X,
            z = p[q + 1] + (dz / l) * a - Z,
            v = hash(x + X, z + Z, 7),
            wall = (s: number) => {
              for (let d = 0.8; d < 5; d += 0.1) if (T.houseAt(x - (dz / l) * s * d, z + (dx / l) * s * d) >= 0) return d;
              return 0;
            },
            [b, c] = [wall(1), wall(-1)];
          if (v > 0.72 || !b || !c || !T.mine(x, z)) continue;
          const o = (b - c) / 2;
          T.add('tent', x - (dz / l) * o, z + (dx / l) * o, Math.atan2(-dx, -dz), v, undefined, ACROSS, (b + c) / 2);
        }
      }
}
