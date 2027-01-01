/**
 * Shahr-e Naw Park. Outline and every path from OpenStreetMap (ways.json), trees and the open places without any from the satellite pictures of
 * October and December 2022 (tools/geo/city/green.py). The height map saw the crowns and made a hill of 8 m: here the ground runs level between
 * the streets round it. Guesses: benches and lamps, which trees are pines and which broad-leaved, the width of the paved ring (3.4 m).
 * Not known: what the municipality has rebuilt since 2022.
 */
import { edge, inside, type ByHand } from '../../../../world/valley/byhand';
import { rising, type Rise, type Yard } from '../../../../world/valley/yard';
import GROWN from '../../pines.json';
import W from './ways.json';
export const PARK = [3407.7, -1298.3, 3453, -1265.4, 3510.1, -1223.9, 3601.8, -1158.4, 3563.1, -1104.1, 3408.1, -886.5, 3397.3, -894.4, 3394.2, -890.1, 3351, -907.5, 3324.9, -870, 3260.5, -916, 3179.9, -973.6, 3292.4, -1134.7];
/** Fitted to the heights 5 m outside the outline, 0.3 m off as a rule. */
const RISE: Rise = {
  at: [3290, -900],
  way: [0.5618, -0.8273],
  y: [-11.15, 7.34, 47.81, 7.39, 106.77, 7.67, 165.72, 7.33, 224.68, 6.78, 283.64, 6.16, 342.6, 5.83, 401.55, 4.93],
  side: [-0.0124, -0.0061, -0.0027, -0.0033, 0.0003, 0, 0.0002, -0.0034],
};
export const ground = (x: number, z: number) => rising(RISE, x, z);
/** Trodden or paved ground without trees, with room for games. */
export const OPEN = [
  [3436, -1241, 3442, -1263, 3452, -1266, 3482, -1247, 3466, -1211, 3451, -1219],
  [3387, -1167, 3432, -1194, 3441, -1179, 3477, -1182, 3480, -1163, 3441, -1161, 3411, -1152],
  [3494, -1184, 3506, -1207, 3534, -1194, 3564, -1179, 3589, -1157, 3577, -1134, 3561, -1112, 3531, -1134, 3504, -1151],
  [3479, -1077, 3504, -1097, 3521, -1087, 3559, -1104, 3549, -1077, 3522, -1049, 3504, -1064],
  [3317, -1147, 3331, -1171, 3351, -1169, 3342, -1157],
  [3344, -1197, 3351, -1211, 3367, -1214, 3384, -1191, 3379, -1174, 3357, -1171],
];
const RING = 1.7,
  PATH = 0.9,
  ways = [...W.ring.map((p) => ({ p, w: RING })), ...W.paths.map((p) => ({ p, w: PATH }))],
  /** metres from the edge of the nearest way */ free = (x: number, z: number) => Math.min(...ways.map(({ p, w }) => line(p, x, z) - w));
function line(p: number[], x: number, z: number) {
  let d = 1e9;
  for (let q = 0; q + 3 < p.length; q += 2) {
    const [a, b, c, e] = p.slice(q, q + 4),
      t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 || 1)));
    d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t));
  }
  return d;
}
const TREES = (() => {
  const T = GROWN.find((o) => o.id === 'shahrnaw')!.trees,
    o: number[] = [];
  for (let q = 0; q < T.length; q += 5) if (free(T[q], T[q + 2]) > 0.5) o.push(T[q], ground(T[q], T[q + 2]) - 0.05, T[q + 2], T[q + 3], T[q + 4]);
  return o;
})();
/** Things beside the ways: x, z and the heading of who sits there. */
const beside = (l: typeof ways, every: number, start: number, more: number, room: number) => {
  const out: [number, number, number][] = [];
  l.forEach(({ p, w }, n) => {
    let s = start + (n % 3) * 5;
    for (let q = 0; q + 3 < p.length; q += 2) {
      const [a, b, c, e] = p.slice(q, q + 4),
        len = Math.hypot(c - a, e - b),
        [u, v] = [(c - a) / len, (e - b) / len];
      for (; s < len; s += every) {
        const side = (Math.floor(s) + n) % 2 ? 1 : -1,
          x = a + u * s - v * (w + more) * side,
          z = b + v * s + u * (w + more) * side;
        if (inside(PARK, x, z) && edge(PARK, x, z) > 3 && free(x, z) > more - 0.1 && out.every((k) => Math.hypot(k[0] - x, k[1] - z) > every * 0.6) && !TREES.some((t, k) => k % 5 === 0 && Math.hypot(t - x, TREES[k + 2] - z) < room)) out.push([x, z, Math.atan2(v * side, -u * side)]);
      }
      s -= len;
    }
  });
  return out;
};
export const BENCHES = beside(ways, 17, 6, 0.75, 1.5),
  LAMPS = beside(ways.slice(0, W.ring.length), 24, 12, 0.6, 1).filter(([x, z]) => BENCHES.every((b) => Math.hypot(b[0] - x, b[1] - z) > 2));
/** For yards.ts: the map draws the paths. */
export const GROUNDS: Yard[] = [{ p: PARK, rise: RISE, wide: 2 * RING, trees: TREES }];
/** For byhand.ts. */
export const HANDS: ByHand[] = OPEN.map((p, i) => ({ id: `shahrnaw open ${i}`, p, walk: true, over: true, grow: 0 }));
