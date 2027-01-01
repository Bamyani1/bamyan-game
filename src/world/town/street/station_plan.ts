/** Fuel stations of a city of tiles (City.stations): a roof on posts, pumps in rows under it, a cabin at one end. Where it stands, how large it is and which way it lies come from the satellite picture; pumps, posts and cabin stand by rule. */
import type { Station } from '../../../city/types';
import type { Misc, Town } from '../layout';
/** height of a pump's island and its half length */ export const ISLAND = { hx: 1.5, hz: 0.5, y: 0.16 };
/** A roof over sloping ground is built in pieces, so that none hangs too high. */ const DROP = 1.5;
/** Where pumps can stand: metres from the middle along and across. The end at -l / 2 is kept for the cabin. */
export function pumps(l: number, w: number): [number, number][] {
  const n = Math.max(1, Math.round((l - 5) / 7.5)),
    step = (l - 4.5) / n,
    rows = w >= 13 ? [-w / 4, w / 4] : [0];
  return rows.flatMap((b) => Array.from({ length: n }, (_, i): [number, number] => [-l / 2 + 4.5 + step * (i + 0.5), b]));
}
const at = (o: Misc, a: number, b: number): [number, number] => [o.x + Math.cos(o.yaw) * a + Math.sin(o.yaw) * b, o.z - Math.sin(o.yaw) * a + Math.cos(o.yaw) * b];
export interface Piece {
  /** from, to along the station */ a: [number, number];
  /** under the roof, in the town's metres */ y: number;
}
/** What stands on one station, as its ground and the roads through it allow. */
export function parts(T: Town, o: Misc) {
  const l = o.a!,
    w = o.b!,
    G = (a: number, b: number) => T.height(...at(o, a, b)),
    free = (a: number, b: number, d: number) => T.edge(...at(o, a, b)).d > d,
    ends = [-0.5, 0, 0.5].flatMap((u) => [-0.5, 0, 0.5].map((v) => G(u * l, v * w))),
    n = Math.max(1, Math.ceil((Math.max(...ends) - Math.min(...ends)) / DROP)),
    roof = Array.from({ length: n }, (_, i): Piece => {
      const a: [number, number] = [-l / 2 + (l * i) / n, -l / 2 + (l * (i + 1)) / n];
      return { a, y: 4.5 + Math.max(...a.flatMap((q) => [-0.5, 0, 0.5].map((v) => G(q, v * w)))) };
    }),
    open = (d: number) => (q: [number, number]) => free(q[0] - 1.5, q[1], d) && free(q[0] + 1.5, q[1], d),
    usual = pumps(l, w).filter(open(1.2)),
    /* a road down the middle: pumps along its sides */ pump = usual.length ? usual : pumps(l, w).map(([a, b]): [number, number] => [a, Math.sign(b) * (w / 2 - 0.6)]).filter(open(0.7)),
    /* posts at the cabin's end, and wherever a piece of the roof has no pump under it */ corner = (a: number) => [-1, 1].map((v): [number, number] => [a, v * (w / 2 - 0.5)]),
    post = [
      ...pump.map(([a, b]): [number, number] => [a + 1.2, b]),
      ...[...corner(-l / 2 + 0.5), ...roof.flatMap((r) => (pump.some(([a]) => a > r.a[0] && a < r.a[1]) ? [] : [...corner(r.a[0] + 0.5), ...corner(r.a[1] - 0.5)]))].filter(([a, b]) => free(a, b, 0.6)),
    ],
    cabin = free(-l / 2 + 2, 0, 2.6),
    wide = Math.min(4.6, w - 4.4);
  return { G, free, roof, pump, post, cabin: cabin ? Math.max(2.6, wide) : 0 };
}
export function stations(T: Town, X: number, Z: number, L: Station[]) {
  L.forEach((s, i) => {
    const x = s.x - X,
      z = s.z - Z;
    if (Math.abs(x) > 512 || Math.abs(z) > 512) return;
    const o = T.add('station', x, z, -s.turn, (i * 0.37) % 1, undefined, s.l, s.w, i),
      { G, roof, pump, post, cabin } = parts(T, o),
      solid = (a: number, b: number, y0: number, y1: number, ha: number, hb: number) => {
        const [px, pz] = at(o, a, b);
        T.box(px, (y0 + y1) / 2, pz, ha, (y1 - y0) / 2, hb, o.yaw);
      };
    for (const [a, b] of pump) {
      const y = G(a, b);
      solid(a, b, y - 0.3, y + ISLAND.y, ISLAND.hx, ISLAND.hz);
      solid(a, b, y, y + 1.65, 0.42, 0.3);
    }
    for (const [a, b] of post) solid(a, b, G(a, b), G(a, b) + 4.5, 0.17, 0.17);
    for (const r of roof) solid((r.a[0] + r.a[1]) / 2, 0, r.y, r.y + 0.6, (r.a[1] - r.a[0]) / 2, s.w / 2);
    if (cabin) solid(-s.l / 2 + 1.8, 0, G(-s.l / 2 + 2, 0) - 0.5, G(-s.l / 2 + 2, 0) + 2.9, 1.5, cabin / 2);
    for (const a of [-s.l / 4, s.l / 4]) {
      const [px, pz] = at(o, a, 0);
      T.out.lamps.push(px, G(a, 0) + 4.3, pz);
    }
    T.out.stats.stations = (T.out.stats.stations ?? 0) + 1;
  });
}
