/** The road from the bazaar to the cliff: concrete slabs between two close rows of old poplars, as on every video of it. The map has only some of the trees. */
import type { Road } from './world';
import type { Steps } from '../core/steps';
/** End nodes of its long piece, and the metres of it that are free of trees at the lamp square. */
const A = 482,
  B = 494,
  FREE = 46;
const hash = (i: number, k: number) => {
  const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return q - Math.floor(q);
};
/** Pieces of the wide road over the hill to the new town and on past the square of the martyrs, and of the road beside the airfield: end nodes. */
const TOWN: [number, number][] = [
  [177, 178],
  [178, 179],
  [561, 179],
  [560, 561],
  [552, 560],
  [382, 383],
  [383, 384],
  [384, 385],
  [385, 386],
  [386, 387],
  [387, 388],
  [388, 389],
  [389, 390],
  [554, 737],
  [579, 554],
  [589, 579],
];
export const townWays = (roads: Road[]) => TOWN.map(([a, b]) => roads.find((r) => r.a === a && r.b === b)).filter((r): r is Road => !!r);
export const avenueOf = (roads: Road[]) => roads.find((r) => r.a === A && r.b === B);
/** Calls f every `step` metres: place, direction of the road, metres from its start. */
export function along(r: Road, step: number, f: (x: number, z: number, tx: number, tz: number, s: number) => void) {
  let s = 0,
    next = 0;
  for (let k = 0; k + 5 < r.p.length; k += 3) {
    const x = r.p[k],
      z = r.p[k + 2],
      dx = r.p[k + 3] - x,
      dz = r.p[k + 5] - z,
      l = Math.hypot(dx, dz) || 1;
    while (next < s + l) {
      const t = (next - s) / l;
      f(x + dx * t, z + dz * t, dx / l, dz / l, next);
      next += step;
    }
    s += l;
  }
}
/** Young poplars behind the kerb of the wide roads of the new town, where no other road, house or tree stands. */
function* young(roads: Road[], trees: Float32Array, plots: number[][], add: number[]): Steps<void> {
  const ways = townWays(roads),
    other = roads.filter((r) => !ways.includes(r) && ways.some((w) => Math.hypot(w.p[0] - r.p[0], w.p[2] - r.p[2]) < 1500)),
    near = (x: number, z: number) =>
      other.some((r) => {
        for (let k = 0; k + 5 < r.p.length; k += 3) {
          const ax = r.p[k],
            az = r.p[k + 2],
            dx = r.p[k + 3] - ax,
            dz = r.p[k + 5] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + 1.6) return true;
        }
        return false;
      });
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (const r of ways)
    for (let k = 0; k < r.p.length; k += 3) {
      x0 = Math.min(x0, r.p[k] - 60);
      x1 = Math.max(x1, r.p[k] + 60);
      z0 = Math.min(z0, r.p[k + 2] - 60);
      z1 = Math.max(z1, r.p[k + 2] + 60);
    }
  plots = plots.filter((p) => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1);
  const built = (x: number, z: number) =>
    plots.some((p) => {
      let a = 1e9,
        b = -1e9,
        c = 1e9,
        d = -1e9;
      for (let k = 0; k < p.length; k += 2) {
        a = Math.min(a, p[k]);
        b = Math.max(b, p[k]);
        c = Math.min(c, p[k + 1]);
        d = Math.max(d, p[k + 1]);
      }
      return x > a - 1.4 && x < b + 1.4 && z > c - 1.4 && z < d + 1.4;
    });
  const stands = (x: number, z: number) => {
    for (let i = 0; i < trees.length; i += 6) if (Math.abs(trees[i] - x) < 2.4 && Math.abs(trees[i + 2] - z) < 2.4) return true;
    return false;
  };
  for (const [w, r] of ways.entries())
    for (const side of [-1, 1]) {
      yield;
      let i = w * 131 + side;
      along(r, 5.2, (x, z, tx, tz) => {
        i++;
        if (hash(i, side) < 0.16) return;
        const d = r.w / 2 + 2 + hash(i, 3) * 0.7,
          q = (hash(i, 5) - 0.5) * 1.8,
          X = x - tz * side * d + tx * q,
          Z = z + tx * side * d + tz * q;
        if (near(X, Z) || built(X, Z) || stands(X, Z)) return;
        add.push(X, 0, Z, 0, 0.42 + hash(i, 7) * 0.34, hash(i, 9) * 6.283);
      });
    }
}
/** The trees of the map with both rows closed up. Rows as in World.trees. */
/** In steps: it takes long, and the menu is up meanwhile. */
export function* rows(roads: Road[], trees: Float32Array, plots: number[][]): Steps<Float32Array> {
  const r = avenueOf(roads);
  if (!r) return trees;
  const add: number[] = [];
  yield* young(roads, trees, plots, add);
  const line: [number, number][] = [];
  along(r, 4, (x, z, _a, _b, s) => {
    if (s > FREE) line.push([x, z]);
  });
  const own = (x: number, z: number) => x > -420 && x < -270 && z < -90 && z > -660 && line.some(([a, b]) => Math.hypot(a - x, b - z) < 9.5),
    keep: number[] = [];
  for (let i = 0; i < trees.length; i += 6) {
    if (!(i % 3072)) yield;
    if (!own(trees[i], trees[i + 2])) for (let k = 0; k < 6; k++) keep.push(trees[i + k]);
  }
  for (const side of [-1, 1]) {
    yield;
    let i = side + 2;
    along(r, 3.6, (x, z, tx, tz, s) => {
      i++;
      if (s < FREE || hash(i, side) < 0.07) return;
      const d = r.w / 2 + 1.75 + hash(i, 3) * 0.8,
        q = (hash(i, 5) - 0.5) * 1.3;
      add.push(x - tz * side * d + tx * q, 0, z + tx * side * d + tz * q, 0, 0.92 + hash(i, 7) * 0.45, hash(i, 9) * 6.283);
    });
  }
  return new Float32Array([...keep, ...add]);
}
/** Bare earth lies under the planted rows of these roads, as on the videos: no thicket grows there. */
export function swept(roads: Road[]) {
  const C = 4,
    key = (x: number, z: number) => Math.round(x / C + 4096) * 8192 + Math.round(z / C + 4096),
    S = new Set<number>(),
    r = avenueOf(roads);
  for (const w of r ? [r, ...townWays(roads)] : [])
    along(w, C, (x, z, tx, tz) => {
      for (let d = -w.w / 2 - 5; d <= w.w / 2 + 5; d += C / 2) S.add(key(x - tz * d, z + tx * d));
    });
  return (x: number, z: number) => S.has(key(x, z));
}
/** The lamp square is laid with the same slabs as the road to the cliff. */
export function slabs(roads: Road[]) {
  for (const r of roads) {
    let all = true;
    for (let k = 0; k < r.p.length; k += 3)
      if (Math.hypot(r.p[k] + 296, r.p[k + 2] + 91) > 24) {
        all = false;
        break;
      }
    if (all) r.s = 'concrete';
  }
}
/** How much taller than measured poplars and willows stand: everywhere, and in the rows along a road. The height map from space is a mean of crown and gaps and comes out low. */
const TALLER = [1.1, 1.22];
/** Changes the scale of the trees (rows as in World.trees) in place. */
export function taller(trees: Float32Array, roads: Road[]) {
  const C = 6,
    key = (x: number, z: number) => Math.floor(x / C + 8192) * 16384 + Math.floor(z / C + 8192),
    beside = new Set<number>();
  for (const r of roads)
    if (r.w >= 3.5)
      along(r, C, (x, z, tx, tz) => {
        for (let d = -r.w / 2 - 6; d <= r.w / 2 + 6; d += C / 2) beside.add(key(x - tz * d, z + tx * d));
      });
  for (let i = 0; i < trees.length; i += 6) if (trees[i + 3] < 2) trees[i + 4] *= TALLER[+beside.has(key(trees[i], trees[i + 2]))];
}
