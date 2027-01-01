/**
 * City Park ("Park-e Shahr", opened in October 2014) between Asmayi Road and the river. Laid out in its own axes: s metres along the road from its west end, o metres from there to the river.
 * From OpenStreetMap: the outline and the roofs. From the open satellite picture of 29 October 2022: where the airliner lies, its length (45 m) and span (33 m), the round lawn beside it, the paved ways, beds, kiosks.
 * From press photos of 2014 and 2017, only looked at: the airliner on blue lattice posts about 6 m over the plaza, white with a wide orange sash; the big wheel with 18 round cabins; bumper cars; the chair swing;
 * white walls round the beds with a green top, white fences with green rails, arches hung with flower pots, red and cream paving. Press reports name carousel, teacups and a drop tower of 45 m, too.
 * Guesses: which ride stands where (the wheel's place fits one photo and a narrow pale strip from above), its height (23.5 m, by the size of its cabins), every gate, the inside of the airliner, where the drop
 * tower stands, all prices and hours after 21:00, trees. Not known: which of the rides still stand today. Left out: writing, the train on its high track, the dragon slide, the octopus.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import { MULBERRY, PINE } from '../../../../world/treekinds';
import { rising, type Rise, type Yard } from '../../../../world/valley/yard';
export type P = [number, number];
const A: P = [2665, 1510],
  U: P = [0.851543639265913, -0.5242837308421504];
/** Turns its own axes into the city's: for a group at MID. */
export const TURN = Math.atan2(-U[1], U[0]);
export const world = (s: number, o: number): P => [A[0] + U[0] * s - U[1] * o, A[1] + U[1] * s + U[0] * o];
export const own = (x: number, z: number): P => [(x - A[0]) * U[0] + (z - A[1]) * U[1], (z - A[1]) * U[0] - (x - A[0]) * U[1]];
/** yaw in the city of a yaw in the park's axes */ export const facing = (a: number) => a + TURN;
export const ORIGIN = A;
const flat = (l: P[]) => l.flatMap(([s, o]) => world(s, o));
/** Along the road, then back along the river. */
export const EDGE: P[] = [[1.4, 8], [-0.4, -6], [282.5, -6.8], [291.5, -4.4], [298.4, 1.8], [301, 12], [304.3, 46.8], [292, 54], [168.6, 34.5], [75, 18.6]];
/** s, height at the road, height at the river: even ground between the two, where the map has a ditch of up to 2 m. */
const FALL = [
  [-2, 14.75, 14.3],
  [40, 15.55, 15],
  [60, 15.75, 15.1],
  [100, 15.75, 14.9],
  [120, 15.55, 14.5],
  [140, 15.25, 14.1],
  [160, 14.85, 13.8],
  [180, 14.45, 13.6],
  [200, 14.35, 13.5],
  [260, 14.35, 13.45],
  [280, 14.5, 13.6],
  [306, 14.75, 14],
];
/** how far it is to the river's side at s */ const deep = (s: number) => 8 + Math.max(0, s - 1.4) * 0.1455;
const RISE: Rise = {
  at: A,
  way: U,
  y: FALL.flatMap(([s, a, b]) => [s, a + ((b - a) * 6.5) / (deep(s) + 6.5)]),
  side: FALL.map(([s, a, b]) => (b - a) / (deep(s) + 6.5)),
  sharp: true,
};
/** Height of the ground, in the park's axes. */
export const ground = (s: number, o: number) => rising(RISE, ...world(s, o));
/** The highest ground under a rectangle, for a floor that lies level. */
export const level = (s0: number, s1: number, o0: number, o1: number) => Math.max(...[s0, s1, (s0 + s1) / 2].flatMap((s) => [ground(s, o0), ground(s, o1)]));
export const box = (s0: number, s1: number, o0: number, o1: number): P[] => [[s0, o0], [s1, o0], [s1, o1], [s0, o1]];
export const disc = (s: number, o: number, r: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [s + Math.cos((i / n) * 2 * Math.PI) * r, o + Math.sin((i / n) * 2 * Math.PI) * r]);
/** The airliner, an MD-80 (real: length 45.06, span 32.87, fuselage 3.35 wide): its nose, its heading back to the tail, height of its belly. */
export const PLANE = { s: 158.2, o: -1.6, turn: -0.022, y: 20.35, wide: 1.67, floor: 1.2 };
/** Stairs up to its front door on the side of the plaza: two flights. */
export const STAIR = { s0: 155.6, s1: 161, top: 164.2, o0: 0.45, w: 1.5, y: PLANE.y + PLANE.floor };
/** The big wheel turns along o. r: to the axles of the cabins. */
export const WHEEL = { s: 260, o: 12.5, r: 10.3, hub: 12.5, cabins: 18, cabin: 1.02, wide: 1.5, secs: 150, pad: [254.5, 265.5, 1.5, 24] as const };
/** The bumper cars: the floor they drive on, and its roof. */
export const HALL = { s0: 282, s1: 301, o0: 36.2, o1: 48.4, high: 3.3, edge: 0.9 };
export const CAROUSEL = { s: 150.7, o: 21.6, r: 5.2 },
  CUPS = { s: 171, o: 15.4, r: 4.9 },
  SWING = { s: 271.3, o: 38, r: 3.6 },
  TOWER = { s: 241.5, o: 34.2, h: 45, half: 0.9 };
/** Roofs of the map: from, to, height of the eaves, colour of the roof, which sides are open. */
export interface House {
  s: [number, number];
  o: [number, number];
  h: number;
  roof: 'red' | 'grey' | 'white' | 'green';
  open?: boolean;
  /** side of the door: n towards the road, s, e, w */ door: 'n' | 's' | 'e' | 'w';
}
export const HOUSES: House[] = [
  { s: [28, 38.5], o: [0, 9.6], h: 3, roof: 'grey', door: 'n' },
  { s: [41, 60], o: [1.5, 12.6], h: 3.4, roof: 'red', door: 'n' },
  { s: [92, 106], o: [4, 17.5], h: 3.4, roof: 'red', door: 'n' },
  { s: [108.5, 118], o: [-1.2, 19.5], h: 3.2, roof: 'white', door: 'w' },
  { s: [226.6, 234], o: [-4.6, 2.9], h: 3.1, roof: 'white', door: 's' },
  { s: [274, 283], o: [-5.2, 6.8], h: 3.8, roof: 'white', door: 's' },
  { s: [286, 300.2], o: [19.6, 33], h: 4, roof: 'red', door: 'w' },
];
/** Kiosks: middle, half width, heading of the hatch in the park's axes (0: to the river), roof. */
export const KIOSKS: [number, number, number, number, House['roof']][] = [
  [138.4, -2.6, 1.15, 0.35, 'green'],
  [141.6, -3.1, 1.15, 0.2, 'green'],
  [155.4, -3.4, 1.15, -0.2, 'green'],
  [121, 14, 1.6, -1.2, 'grey'],
  [165.4, 26.6, 2, Math.PI, 'green'],
  [170.4, 23.4, 1.7, Math.PI, 'green'],
  [238.7, 11, 1.7, -Math.PI / 2, 'white'],
  [243.2, 24.5, 1.9, -Math.PI / 2, 'white'],
  [250.8, 2, 1.3, 1.2, 'green'],
  [283.6, 32.4, 1.3, -1.2, 'green'],
  ...[229, 234, 239.5, 245].map((s): [number, number, number, number, House['roof']] => [s, deep(s) - 2.4, 1.7, Math.PI, s === 234 ? 'red' : 'grey']),
];
/** The awnings on four posts over tables, seen from above beside the airliner. */
export const AWNINGS: [number, number, number, number, 'red' | 'blue'][] = [
  [167.6, 177.8, 2.2, 9.6, 'red'],
  [14.5, 27, -2.5, 9.5, 'blue'],
];
/** Gates in the fence: a side of EDGE, metres along it, width. */
export const GATES: [number, number, number][] = [
  [1, 148.6, 6],
  [1, 224.3, 5],
  [5, 2.6, 5],
];
/** Ways and squares of slabs; they bulge outwards everywhere. */
export const SLABS: P[][] = [
  box(1, 146, -5.6, -2.2),
  box(120, 146, -2.4, 1.3),
  box(60.4, 62.8, -2.4, 10.8),
  box(61, 91, 8.6, 10.8),
  box(120, 146, 6, 9),
  [[145.5, -5.7], [205.5, -5.7], [205.5, 11.8], [203.8, 33.5], [172, 32], [145.5, 28.4]],
  box(205, 254.5, 2.5, 6.9),
  box(221.2, 226.9, -5.9, 36),
  box(203.5, 283, 30.4, 34.6),
  box(282.6, 301.6, 33.2, 36.4),
  box(252.7, 268.5, -1.5, 31.4),
  box(236.7, 246.3, 26.4, 31.4),
  box(268, 301.4, 9.6, 17.6),
  box(279.5, 285.8, 17, 36),
  disc(SWING.s, SWING.o, 9.6, 20),
];
/** Beds and lawns behind low walls: nobody walks there. */
export const BEDS: P[][] = [
  box(63, 90, -1.6, 8),
  box(63, 90, 11.4, 17),
  box(121, 144.4, 1.5, 5.4),
  box(124, 144.4, 9.6, 25),
  box(206.2, 211, 11.4, 29.6),
  box(212.6, 220.6, 11.4, 29.6),
  box(228, 236.5, 7, 30.4),
  box(236.5, 246.5, 7, 26.2),
  box(246.5, 252.4, 7, 30.4),
  box(206.4, 220.4, -5, 2.2),
  box(235, 252.6, -5, 2.2),
  box(269.4, 278.6, 18.6, 30),
];
/** The round lawn beside the airliner. */
export const LAWN = { s: 192, o: 8.6, r: 6.6 };
/** The fountain in the west garden. */
export const POND = { s: 72.3, o: 3.4, r: 2.3 };
/** benches: s, o, heading of who sits there */ export const BENCHES: [number, number, number][] = [
  ...[67.5, 76, 84.5].map((s): [number, number, number] => [s, 8.9, 0]),
  ...[126, 133, 140].map((s): [number, number, number] => [s, 6.4, 0]),
  ...[182, 188, 194, 200].map((s): [number, number, number] => [s, 31.4, Math.PI]),
  ...[209, 215].map((s): [number, number, number] => [s, 30.6, 0]),
  ...[231, 238, 245].map((s): [number, number, number] => [s, 3.1, 0]),
  ...[13, 19].map((o): [number, number, number] => [227.5, o, -Math.PI / 2]),
  ...[10, 18].map((o): [number, number, number] => [253.9, o, Math.PI / 2]),
  [272, 10.2, 0],
  [290, 10.2, 0],
];
/** round-headed lamps */ export const LAMPS: P[] = [
  ...[8, 32, 56, 80, 104, 128].map((s): P => [s, -2]),
  [146.5, 5], [146.5, 15], [159, 12], [163.5, 20], [180.5, 17], [180, 26], [199.5, 16], [193, 31], [204.5, 3],
  [214, 6.7], [229, 6.6], [246, 6.6], [220.9, 14], [220.9, 25], [227.3, -5], [215, 31], [234, 31], [252.5, 31], [268.9, 2], [268.9, 22], [276, 18], [292, 9.4], [285.6, 30],
];
/** hoops over the way, hung with flower pots: s, o, half width */ export const HOOPS: [number, number, number][] = [-2, 2, 9, 14, 19, 24].map((o) => [224.05, o, 2.9]);
/** What stands in the way of a thing of radius r. */
const inBox = (s: number, o: number, r: number) =>
  HOUSES.some((h) => s > h.s[0] - r && s < h.s[1] + r && o > h.o[0] - r && o < h.o[1] + r) ||
  KIOSKS.some(([a, b, w]) => Math.hypot(a - s, b - o) < w * 1.4 + r) ||
  [CAROUSEL, CUPS].some((c) => Math.hypot(c.s - s, c.o - o) < c.r + r) ||
  Math.hypot(SWING.s - s, SWING.o - o) < 8.5 + r ||
  Math.hypot(TOWER.s - s, TOWER.o - o) < 4 + r;
const dice = (i: number) => Math.abs(Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1;
/** Broad and dark trees in the gardens; x, y, z, kind, scale as in World.trees. Where they stand in a garden is a guess, the gardens with trees are seen from above. */
const TREES = (() => {
  const t: number[] = [];
  BEDS.forEach((b, n) => {
    const [[s0, o0], , [s1, o1]] = b,
      many = Math.round(((s1 - s0) * (o1 - o0)) / 42);
    for (let i = 0; i < many; i++) {
      const k = n * 50 + i,
        s = s0 + 1.3 + dice(k) * (s1 - s0 - 2.6),
        o = o0 + 1.3 + dice(k + 0.5) * (o1 - o0 - 2.6);
      if (inBox(s, o, 1.5) || Math.hypot(s - POND.s, o - POND.o) < 4.5) continue;
      let near = false;
      for (let q = 0; q < t.length; q += 5) {
        const [a, c] = own(t[q], t[q + 2]);
        if (Math.hypot(a - s, c - o) < 3.6) near = true;
      }
      if (near) continue;
      const [x, z] = world(s, o);
      t.push(x, ground(s, o) - 0.05, z, ...(dice(k + 0.7) < 0.35 ? [PINE, 0.6 + dice(k + 0.3) * 0.35] : [MULBERRY, 0.65 + dice(k + 0.3) * 0.4]));
    }
  });
  return t;
})();
export const PARK = flat(EDGE);
/** The trees of Asmayi Road (squares/plan.ts) without those inside the park, before its gates and under the wing. */
export const kept = (T: number[]) => {
  const l: number[] = [];
  for (let e = 0; e < T.length; e += 5) {
    const [s, o] = own(T[e], T[e + 2]);
    if (s > -2 && s < 303 && o > -24 && o < 55 && (o > -6.9 || [148.2, 223.9].some((g) => Math.abs(s - g) < 6.5) || (s > 172 && s < 193))) continue;
    l.push(...T.slice(e, e + 5));
  }
  return l;
};
/** For yards.ts. */
export const GROUNDS: Yard[] = [
  {
    p: PARK,
    lawn: true,
    rise: RISE,
    lay: SLABS.map((p) => ({ s: 'slab' as const, p: flat(p) })),
    shut: [...BEDS.map(flat), ...HOUSES.map((h) => flat(box(h.s[0], h.s[1], h.o[0], h.o[1]))), ...[CAROUSEL, CUPS].map((c) => flat(disc(c.s, c.o, c.r + 1.3))), flat(disc(SWING.s, SWING.o, 8.3)), flat(disc(LAWN.s, LAWN.o, LAWN.r + 0.4))],
    trees: TREES,
  },
  /* the ground before the east gate comes up to it */ { p: flat([[300.6, 3], [303, 3], [306.4, 41], [303.6, 41]]), rise: { ...RISE, sharp: false } },
];
/** For byhand.ts: nothing of the map stands in the park, and no lamp or tree of the street under the wing. */
export const HANDS: ByHand[] = [
  { id: 'citypark', p: PARK, walk: true, trees: 2 },
  ...[148.2, 223.9].map((s) => ({ id: 'citypark gate', p: flat([[s - 5, -5.8], [s - 5, -14], [s + 5, -14], [s + 5, -5.8]]), walk: true, over: true, trees: 2 })),
  { id: 'citypark wing', p: flat([[174, -6], [184, -21], [191, -21], [191, -6]]), walk: true, over: true, trees: 3 },
];
