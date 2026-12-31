/**
 * Zarnegar park and the mausoleum of Amir Abdur Rahman in it: where they stand and how large they are.
 * Mausoleum: ground plan from OpenStreetMap way 251882442; heights and openings from six photographs of 1960 to 2021 (Wikimedia
 * Commons), whose cameras were worked out together with the building; most marks fit within 0.2 m. Its dome really stands off the middle.
 * Its colours are those of 2021: white below, brick red above. The front towards the town hall is built like the one towards the pond.
 * Guesses: the side with the open arches in part, the iron grilles that close them, the roofs seen from above.
 * Park: outline from OpenStreetMap way 201198534; pond, hill, clearing and the paths that show between the crowns from the satellite
 * picture of October 2022, trees from the canopy map of the city. Guesses: every path under the crowns, benches, lamps, flower beds,
 * the fence and its gates.
 * Axes of the mausoleum: x along the front (east of north), z out of it towards the pond (south of east), y over the ground round it.
 */
import { edge, inside, off, type ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import GROUND from './ground.json';
import GROWN from './trees.json';
export const YAW = 0.935;
const C = Math.cos(YAW),
  S = Math.sin(YAW);
export const AT = { x: 4102.7, y: 12.9, z: 268.6 };
export const toWorld = (x: number, z: number): [number, number] => [AT.x + C * x + S * z, AT.z - S * x + C * z];
export const toOwn = (x: number, z: number): [number, number] => {
  const a = x - AT.x,
    b = z - AT.z;
  return [C * a - S * b, S * a + C * b];
};
/** Half its length and depth, top of the base, floor of the terrace. */
export const HALL = { x: 13.14, z: 8.75, base: 0.73, y: 6.1 },
  /** the four corner houses: inner corner, top of their walls, of the eave, of the roof */ CORNER = { x: 7.44, z: 3.3, top: 9.8, eave: 10.25, roof: 11.6 },
  /** middle arches of the front */ ARCHES = [-4.82, 0, 4.82],
  /** round columns on the front */ COLUMN = { x: 2.44, r: 0.4, top: 7.05 },
  /** eight sides, half its width; the slim towers at its corners */ OCTAGON = { x: 2.89, r: 6.15, eave: 11.3, top: 11.85, tower: 0.4 },
  DOME = { r: 3.55, y: 15.45, cap: 17.75 };
/** Even paved ground round it: half its length and depth in its own axes. */
export const APRON = { x: 21, z: 14.5, soft: 8 };
/** The round basin: outer edge of its rim; the way round it up to `way`. */
export const POND = { x: 4138.7, z: 286, y: 13.5, r: 14.6, way: 17.4, soft: 6 };
/** The part of the park that is laid out here, in the city's metres: from the streets to the town hall and the mosque's grounds. */
export const PARK = [4001.5, 183.1, 4153, 265.7, 4157.8, 270.4, 4161, 279, 4161.7, 285.4, 4130.4, 411.5, 4125.7, 418, 4121.9, 421.1, 4115.8, 421.7, 4003, 398.5, 3975.7, 391.9, 3953.8, 387, 3952.5, 376, 3971.5, 349, 3960, 326, 3987, 309, 3980, 294, 3975, 284, 3975, 262, 3984, 234, 4000, 206];
export type P2 = [number, number];
/** Middle lines of the ways with half their width; the first six show in the satellite picture. */
export const WAYS: { w: number; p: P2[] }[] = [
  { w: 1.3, p: [[3977, 265], [3985, 277], [3991.5, 288], [3995.5, 299], [3997, 311]] },
  { w: 1.3, p: [[3983.5, 306], [3987.5, 320], [3987, 333], [3985.5, 347], [3983.5, 366], [3982, 380], [3981, 394]] },
  /* its upper end lies along the mosque's fence, up to the white way before the shut gate */ { w: 1, p: [[3957.8, 320.6], [3973, 348.3], [3976, 362], [3982, 376]] },
  { w: 1.5, p: [[4027.5, 194.5], [4027, 206], [4028.5, 220], [4035, 233], [4037, 247]] },
  { w: 1.2, p: [[4061, 350], [4068, 358], [4092, 362], [4098, 372], [4101, 382]] },
  { w: 1.3, p: [[4059, 334], [4070, 330], [4084, 316], [4101, 304]] },
  /* under the crowns: a guess from here on */ { w: 1.5, p: [[4101, 304], [4112, 296], [4123, 293]] },
  { w: 1.5, p: [[4101, 304], [4104, 290], [4110, 279]] },
  { w: 1.5, p: [[3997, 311], [4012, 317], [4026, 325], [4038, 333]] },
  { w: 1.3, p: [[3985.5, 306.5], [3997, 311]] },
  { w: 1.5, p: [[4037, 247], [4042, 262], [4051, 280], [4056, 300], [4055, 316], [4052, 330]] },
  { w: 1.3, p: [[4037, 247], [4056, 251], [4074, 262], [4086, 268]] },
  { w: 1.3, p: [[3977, 265], [3994, 258], [4016, 250], [4037, 247]] },
  { w: 1.5, p: [[4079.5, 224], [4083, 234], [4088, 246], [4095, 257]] },
  { w: 1.5, p: [[4061, 340], [4090, 341], [4120, 340], [4150, 337.5]] },
  { w: 1.5, p: [[4045, 355], [4049, 372], [4056, 390], [4059, 411]] },
  { w: 1.3, p: [[3983, 372], [4002, 366], [4024, 360], [4044, 355]] },
  { w: 1.3, p: [[4136, 303], [4131, 320], [4120, 340], [4112, 362], [4101, 382], [4092, 396], [4086, 404], [4060, 402]] },
  { w: 1.8, p: [[4147, 271.5], [4155, 265.5]] },
];
/** The clearing in the middle. */
export const CLEARING: P2[] = [[4041.5, 329], [4056, 332], [4062, 346], [4054, 357], [4039, 343]];
/** Before the mausoleum on the north, where the picture is pale. */
export const TERRACE: P2[] = [[4076, 239], [4096, 246], [4092, 262], [4081, 260]];
/** The rise in the middle with its short lawn, kept free of trees: middle, half its length and depth, turn. */
export const HILL = { x: 4021, z: 296, a: 21, b: 9, turn: 0.52 };
/** The fence stands so far inside the outline; its gates by the middle of their openings. */
export const FENCE = { p: [[4001.5, 183.3], [4153, 266], [4157.6, 270.6], [4160.8, 279], [4161.4, 285.4], [4130.1, 411.4], [4125.5, 417.8], [4121.8, 420.8], [4115.8, 421.4], [4003.1, 398.2], [3975.7, 391.6], [3954, 386.8]] as P2[], bay: 3.1 },
  GATES: P2[] = [[4027.4, 197.4], [4080.3, 226.3], [4154.4, 267.3], [4148.4, 337.6], [4058.8, 409.7], [3981.1, 392.9]];
/** Lines that bulge everywhere, for the paving: a piece of a way. */
export const strip = ([a, b]: P2, [c, d]: P2, w: number, more = 0.5): number[] => {
  const l = Math.hypot(c - a, d - b),
    u = (c - a) / l,
    v = (d - b) / l,
    [p, q] = [u * more, v * more];
  return [a - p - v * w, b - q + u * w, c + p - v * w, d + q + u * w, c + p + v * w, d + q - u * w, a - p + v * w, b - q - u * w];
};
const own = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => toWorld(p[i * 2], p[i * 2 + 1])).flat();
const block = (x: number, z: number) => own([-x, -z, x, -z, x, z, -x, z]);
export const round = (r: number, n = 28) => Array.from({ length: n }, (_, i) => [POND.x + Math.sin((i / n) * Math.PI * 2) * r, POND.z + Math.cos((i / n) * Math.PI * 2) * r]).flat();
/** The outline of the mausoleum itself, along the edge of its base. */
export const WALLS = block(HALL.x + 0.38, HALL.z + 0.38);
export const EVEN: { p: number[]; level: number; soft: number }[] = [
  { p: block(APRON.x, APRON.z), level: AT.y, soft: APRON.soft },
  { p: round(POND.way + 0.6), level: POND.y, soft: POND.soft },
];
/** Outlines of all that is paved. */
export const PAVED: number[][] = [
  ...WAYS.flatMap(({ w, p }) => p.slice(1).map((q, i) => strip(p[i], q, w))),
  CLEARING.flat(),
  TERRACE.flat(),
  block(APRON.x, APRON.z),
  ...Array.from({ length: 24 }, (_, i) => {
    const at = (j: number): P2 => [POND.x + Math.sin((j / 12) * Math.PI) * (POND.r + POND.way) * 0.5, POND.z + Math.cos((j / 12) * Math.PI) * (POND.r + POND.way) * 0.5];
    return strip(at(i), at(i + 1), (POND.way - POND.r) / 2 + 0.25, 0.25);
  }),
];
/** Metres from each corner of the fence to the edge of the street, read off the satellite picture. */
const REACH = [11, 11, 9.5, 10, 12.2, 13, 12, 11.5, 12.5, 11.8, 12.2, 12.5];
/** The fence's line moved outwards: by `d` metres, or by `more` past the edge of the street. */
const along = (d: number | null, more = 0): P2[] =>
  FENCE.p.map((p, i, l) => {
    const n = [l[i - 1], l[i + 1]].flatMap((q, k) => {
        if (!q) return [];
        const [a, b] = k ? [p, q] : [q, p],
          m = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [[(b[1] - a[1]) / m, -(b[0] - a[0]) / m]];
      }),
      x = n.reduce((t, q) => t + q[0], 0) / n.length,
      z = n.reduce((t, q) => t + q[1], 0) / n.length,
      by = (d ?? REACH[i] + more) / (x * x + z * z);
    return [p[0] + x * by, p[1] + z * by];
  });
/** The ground in the city's metres: the map's own heights every 6 m, evened out as world/valley does it. */
export function ground(x: number, z: number) {
  const { h, w, step } = GROUND,
    a = Math.min(w - 1.001, Math.max(0, (x - GROUND.x) / step)),
    b = Math.min(h.length / w - 1.001, Math.max(0, (z - GROUND.z) / step)),
    i = Math.floor(a),
    k = Math.floor(b),
    row = (q: number) => h[q * w + i] + (h[q * w + i + 1] - h[q * w + i]) * (a - i);
  let y = 9 + (row(k) + (row(k + 1) - row(k)) * (b - k)) / 100;
  for (const e of EVEN) {
    const t = 1 - Math.min(1, Math.max(0, (off(e.p, x, z) - 3) / e.soft));
    y += (e.level - y) * t * t * (3 - 2 * t);
  }
  return y;
}
const rows = (q: number[], n: number) => Array.from({ length: q.length / n }, (_, i) => q.slice(i * n, i * n + n));
/** x, y, z, kind, scale. */
const TREES = rows(GROWN.trees, 4).flatMap(([x, z, kind, s]) => [x, ground(x, z), z, kind, s]);
/** x, y, z, height. */
export const PINES = rows(GROWN.pines, 3).map(([x, z, h]) => [x, ground(x, z) - 0.05, z, h] as [number, number, number, number]);
/** Benches and lamps beside the ways, x, z and the heading of who sits there; none where a tree stands. */
const beside = (every: number, start: number, more: number, room: number) =>
  WAYS.flatMap(({ w, p }, n) => {
    const out: [number, number, number][] = [];
    let s = start + (n % 3) * 4;
    p.slice(1).forEach((q, i) => {
      const [a, b] = p[i],
        l = Math.hypot(q[0] - a, q[1] - b),
        [u, v] = [(q[0] - a) / l, (q[1] - b) / l];
      for (; s < l; s += every) {
        const side = (Math.floor(s) + i + n) % 2 ? 1 : -1,
          x = a + u * s - v * (w + more) * side,
          z = b + v * s + u * (w + more) * side;
        if (off(WALLS, x, z) > 9 && GATES.every((k) => Math.hypot(k[0] - x, k[1] - z) > 4) && PAVED.every((k) => off(k, x, z) > 0.25) && !TREES.some((t, k) => k % 5 === 0 && Math.hypot(t - x, TREES[k + 2] - z) < room)) out.push([x, z, Math.atan2(v * side, -u * side)]);
      }
      s -= l;
    });
    return out;
  });
export const BENCHES: [number, number, number][] = [
  ...beside(19, 9, 0.75, 1.7),
  ...[0.4, 1.3, 3.9, 4.8, 5.6].map((a): [number, number, number] => [POND.x + Math.sin(a) * (POND.way + 0.7), POND.z + Math.cos(a) * (POND.way + 0.7), a + Math.PI]),
];
export const LAMPS = beside(27, 3, 0.55, 1);
/** Small worn paving round the mausoleum, drawn in park.ts: metres inside its edge, below zero outside. */
export const court = (x: number, z: number) => Math.max(...COURT.map((q) => (inside(q, x, z) ? 1 : -1) * edge(q, x, z)));
const COURT = [block(APRON.x, APRON.z), TERRACE.flat()],
  hash = (a: number, b: number) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1,
  /** the ways end at that paving */ LAID = [
    ...WAYS.flatMap(({ w, p }) =>
      p.slice(1).flatMap((q, i) => {
        const [a, b] = [p[i], q].map((c): P2 => [...c]),
          [s, e] = [court(...a) > 0, court(...b) > 0];
        if (s && e) return [];
        if (s !== e) {
          let [t0, t1] = [0, 1];
          const at = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          for (let n = 0; n < 12; n++) {
            const t = (t0 + t1) / 2;
            if (court(...at(t)) > 0 === s) t0 = t;
            else t1 = t;
          }
          return [strip(s ? at(t1) : a, s ? b : at(t0), w, 0.15)];
        }
        return [strip(a, b, w)];
      }),
    ),
    ...PAVED.slice(WAYS.reduce((n, { p }) => n + p.length - 1, 0)).filter((_, i) => i !== 1 && i !== 2),
  ],
  /** trodden earth under every fourth larger tree */ TRODDEN = rows(TREES, 5)
    .filter(([x, , z, , s], i) => i % 4 === 0 && s > 0.9 && PAVED.every((q) => off(q, x, z) > 2))
    .map(([x, , z], i) => Array.from({ length: 9 }, (_, k) => [x + Math.sin((k / 9) * 6.283) * (2.3 + hash(i, 1) * 1.6), z + Math.cos((k / 9) * 6.283) * (2.3 + hash(i, 2) * 1.6)]).flat());
/** Loose bushes on the lawn, some in groups, and a row along the fence: x, y, z, height. How many and where is a guess after the photo of 2013. */
export const SHRUBS = (() => {
  const o: [number, number, number, number][] = [],
    put = (x: number, z: number, h: number) => {
      if (inside(PARK, x, z) && edge(PARK, x, z) > 1.6 && PAVED.every((q) => off(q, x, z) > 1.1) && Math.hypot(x - POND.x, z - POND.z) > POND.way + 3.6 && GATES.every((k) => Math.hypot(k[0] - x, k[1] - z) > 5) && [...BENCHES, ...LAMPS].every((k) => Math.hypot(k[0] - x, k[1] - z) > 1.8)) o.push([x, ground(x, z) - 0.03, z, h]);
    };
  for (let i = 0; i < 95; i++) {
    const [x, z] = [3960 + hash(i, 3) * 200, 185 + hash(i, 5) * 235],
      n = 1 + Math.floor(hash(i, 7) * 4);
    for (let k = 0; k < n; k++) put(x + (hash(i, k + 11) - 0.5) * 3.4, z + (hash(k, i + 13) - 0.5) * 3.4, 0.7 + hash(i, k + 17) * 0.9);
  }
  FENCE.p.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = FENCE.p[i],
      l = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 1; s < l; s += 2.1) if (hash(Math.floor(s / 13), i) > 0.55) put(x0 + ((x1 - x0) * s) / l - ((z1 - z0) / l) * 2.1, z0 + ((z1 - z0) * s) / l + ((x1 - x0) / l) * 2.1, 0.8 + hash(s, i) * 0.6);
  });
  return o;
})();
/** For yards.ts. */
export const GROUNDS: Yard[] = [{ p: PARK, lawn: 'worn', lay: [...TRODDEN.map((p) => ({ s: 'bare' as const, p })), ...[block(APRON.x + 1, APRON.z + 1), TERRACE.flat()].map((p) => ({ s: 'bare' as const, p })), ...LAID.map((p) => ({ s: 'slab' as const, p }))], trees: TREES }, /* no tree of the map on the pavement and in the street outside the fence */ { p: [...along(0.3), ...along(null, 1.4).reverse()].flat(), trees: [] }];
/** For byhand.ts. */
export const HANDS: ByHand[] = [...EVEN.map((e, i): ByHand => ({ id: `zarnegar even ${i}`, ...e, walk: true })), { id: 'zarnegar', holy: 0.3, p: WALLS }];
