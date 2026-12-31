/**
 * The Sakhi shrine at the foot of Koh-e Asmai: where it stands and how large it is.
 * Ground plan: OpenStreetMap way 793260749. Heights and openings: photographs 12, 18 and 19 of Milad Hamadi (2021, CC BY 4.0),
 * whose three cameras were worked out together with the building; two of them agree on the domes to about 0.2 m, and the shadow
 * in the satellite picture of October 2022 fits the height of the roof. Yard, terraces and walls: that picture; their heights
 * from steps counted in photographs and from the height map. Guesses: the north and east side of the shrine, everything
 * behind the terraces' walls, the backs of the gate and the buildings.
 * City axes: x to the east, z to the south. The front looks west. y counts from the foot of the front, AT.y in the city.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
export const AT = { x: 1359.2, y: 38.4, z: 424.7 };
/** Half its width along the front, its depth, floor over the yard, top of the walls. */
export const HALF = 13.5,
  DEEP = 17.2,
  FLOOR = 1.1,
  WALL = 8.38,
  /** the high front in the middle: half its width, how far it stands out, its top; the lower part beside it */ PORTAL = { z: 3.05, x: -2.92, top: 9.76 },
  FLANK = { z: 4.75, x: -0.88, top: 9.62 },
  /** radius at its widest and height of that, top; from old to new: the two in the middle are the oldest */ DOMES = [
    { x: 4.3, z: 0, r: 4.86, y: 13.5, top: 18.7, tip: 21.1 },
    { x: 12.9, z: 0, r: 4.5, y: 13.4, top: 18.5, tip: 20.7 },
    { x: 4.6, z: -9.9, r: 3.36, y: 11, top: 13.65, tip: 15.65 },
    { x: 4.6, z: 9.9, r: 3.36, y: 11, top: 13.65, tip: 15.65 },
    { x: 12.9, z: -9.9, r: 3.2, y: 10.9, top: 13.6, tip: 15.5 },
    { x: 12.9, z: 9.9, r: 3.2, y: 10.9, top: 13.6, tip: 15.5 },
  ],
  MINARET = { x: -0.58, z: 5.28 },
  CORNER = { x: 0.38, z: 13.5 };
/** The wall round it all, x and z in the city, clockwise on the map from the north-west; o: the ground outside. */
export const RING: { x: number; z: number; o: number }[] = [
  { x: 1326, z: 371, o: 35.2 },
  { x: 1336, z: 379.5, o: 36.5 },
  { x: 1348, z: 379.9, o: 38 },
  { x: 1360, z: 380.2, o: 39.9 },
  { x: 1370, z: 380.5, o: 42 },
  { x: 1380, z: 380.8, o: 44.3 },
  { x: 1390, z: 381.1, o: 46.6 },
  { x: 1400, z: 381.4, o: 49 },
  { x: 1411, z: 381.7, o: 52 },
  { x: 1421.5, z: 382, o: 55.6 },
  { x: 1421.5, z: 420, o: 56.5 },
  { x: 1421.5, z: 460, o: 55.5 },
  { x: 1421, z: 501, o: 55.6 },
  { x: 1410, z: 501, o: 53 },
  { x: 1400, z: 501, o: 50.5 },
  { x: 1390, z: 501, o: 48.1 },
  { x: 1381, z: 501, o: 46 },
  { x: 1373, z: 501, o: 43.9 },
  { x: 1373, z: 490, o: 43.6 },
  { x: 1358, z: 490, o: 40.7 },
  { x: 1343.4, z: 490, o: 38.2 },
  { x: 1342.4, z: 507.1, o: 38 },
  { x: 1325.3, z: 506.6, o: 35.6 },
  { x: 1310, z: 500.5, o: 32.4 },
  { x: 1300, z: 497, o: 31.1 },
  { x: 1288, z: 491.5, o: 29.7 },
  { x: 1278, z: 485, o: 28.6 },
  { x: 1268, z: 477.5, o: 27.4 },
  { x: 1257.5, z: 470, o: 26 },
  { x: 1268, z: 457.5, o: 26.7 },
  { x: 1278.6, z: 446, o: 27.9 },
  { x: 1290.6, z: 432, o: 29.6 },
  { x: 1299.4, z: 419.4, o: 31.2 },
  { x: 1308, z: 401, o: 32.5 },
  { x: 1315, z: 385.5, o: 33.7 },
];
/** The road wall between these two corners has the gate, `at` metres from the first. */
export const GATE = { from: 31, at: 9.6, half: 2.15 };
/** Steps of the ground from west to east: lower yard, middle terrace, the shrine's court. */
export const LOW = 1325,
  MID = 1333,
  EAST = 1373,
  FAR = 1388,
  MID_Y = 35.3,
  /** strips of the planted slope: west edge, height */ SLOPE = [[1393, 43.4], [1400, 46.8], [1407, 50.2], [1414, 53.4]] as const;
/** z of the way from the gate, of the south part of the lower yard, of the terrace beyond the blue wall. */
export const WAY = { z0: 418.5, z1: 430.6 },
  SOUTH = 461,
  TERRACE = 441;
/** Flights of steps: they climb from x0 to x1 between z0 and z1. */
export const FLIGHTS = [
  { x0: 1336.6, x1: 1341.6, z0: 420.2, z1: 429.2, y0: 35.3, y1: 37.53, n: 13 },
  { x0: MID - 3.9, x1: MID, z0: 450, z1: 454.6, y0: MID_Y, y1: 37.1, n: 11 },
  { x0: LOW - 1.75, x1: LOW, z0: 450, z1: 454.6, y0: 34.08, y1: MID_Y, n: 6 },
  { x0: LOW - 1.75, x1: LOW, z0: 463.6, z1: 467.8, y0: 34.48, y1: MID_Y, n: 5 },
];
/** The green hall with its two storeys: x0, z0 to x1, z1. */
export const HALL = { x0: 1325.4, z0: 468.6, x1: 1343, z1: 506.4, y: 34.7, top: 7.1, bays: 11 };
/** Where the pigeons are fed behind a fence. */
export const PEN = { x0: 1301, z0: 465, x1: 1315, z1: 476.5 };
const plane = (x: number) => 34.3 + 0.125 * (x - LOW),
  court = (x: number) => AT.y - 0.05 * Math.max(0, AT.x - 1.2 - x),
  bank = (z: number, k: number, s: number) => Math.max(0, 400 - z) * k + Math.max(0, z - 470) * s;
/** The ground inside the wall, in the city's metres; `plain` leaves out the steps. */
export function ground(x: number, z: number, plain = false) {
  const way = z > WAY.z0 && z < WAY.z1;
  if (!plain) for (const f of FLIGHTS) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) return f.y0 + ((x - f.x0) / (f.x1 - f.x0)) * (f.y1 - f.y0);
  const main = FLIGHTS[0];
  if (z > main.z0 && z < main.z1 && x >= LOW && x < main.x0) return Math.min(main.y0, plane(x));
  if (x < LOW) return plane(x) + (z > SOUTH ? 0.4 : 0);
  if (x < MID) return way ? Math.min(MID_Y, plane(x)) : MID_Y;
  let k = SLOPE.length - 1;
  for (; k >= 0; k--) if (x >= SLOPE[k][0]) return SLOPE[k][1] + bank(z, [0.22, 0.15, 0.1, 0.06][k], [0.17, 0.12, 0.09, 0.04][k]);
  if (z > TERRACE && x > EAST) return 40 + Math.max(0, z - 489) * 0.25;
  if (x > FAR) return 40 + bank(z, 0.28, 0);
  /* a planted bank against the high ground to the north */ if (x > 1364 && z < 396) return court(x) + ((396 - z) / 15) * Math.min(1, (x - 1364) / 6) * (x - 1356) * 0.24;
  return court(x);
}
/** Trees on the slope, thick in the satellite picture; which kind they are is a guess. x, y, z, kind, scale. */
const TREES = (() => {
  const out: number[] = [];
  let n = 7;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let z = 387; z < 498; z += 6.4)
    for (const x of [1396.5, 1403.5, 1410.5, 1417.5, 1381]) {
      const X = x + (r() - 0.5) * 3,
        Z = z + (r() - 0.5) * 4,
        kind = r() < 0.75 ? 2 : 0,
        s = 0.55 + r() * 0.4;
      if (r() < 0.34 || (x === 1381 && Z > 395 && Z < 446)) continue;
      out.push(X, ground(X, Z), Z, kind, kind ? s : s * 0.7);
    }
  return out;
})();
/** The outline cut off at one side of a line. */
export function clip(p: number[][], keep: (q: number[]) => number) {
  const out: number[][] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      u = keep(a),
      v = keep(b);
    if (u >= 0) out.push(a);
    if (u >= 0 !== v >= 0) out.push([a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]);
  });
  return out;
}
/** The outline moved inwards. */
function inset(d: number) {
  const n = RING.length,
    line = (i: number) => {
      const a = RING[(i + n) % n],
        b = RING[(i + 1) % n],
        l = Math.hypot(b.x - a.x, b.z - a.z),
        u = [(b.x - a.x) / l, (b.z - a.z) / l];
      return { x: a.x - u[1] * d, z: a.z + u[0] * d, u };
    };
  return RING.map((_, i) => {
    const a = line(i - 1),
      b = line(i),
      c = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(c) < 0.05) return [b.x, b.z];
    const t = ((b.x - a.x) * b.u[1] - (b.z - a.z) * b.u[0]) / c;
    return [a.x + a.u[0] * t, a.z + a.u[1] * t];
  });
}
const rect = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1];
/** For byhand.ts: the whole place, what one can't walk through, and the ground of the map brought under the paving, the high parts first. */
export const SAKHI: ByHand[] = [
  { id: 'sakhi', p: RING.flatMap((q) => [q.x, q.z]), walk: true, gate: true, holy: -0.2 },
  { id: 'sakhi shrine', p: rect(AT.x - 0.3, AT.z - HALF - 0.6, AT.x + DEEP + 0.3, AT.z + HALF + 0.6) },
  { id: 'sakhi hall', p: rect(HALL.x0, HALL.z0, HALL.x1, HALL.z1) },
  ...[...SLOPE].reverse().map(([x, y], i, l) => ({ id: `sakhi slope ${i}`, p: rect(x, 384, l[i - 1]?.[0] ?? 1419.5, 499), walk: true, level: y - 0.6, soft: 1 })),
  { id: 'sakhi terrace', p: rect(EAST + 1, TERRACE, 1393, 499), walk: true, level: 39.4, soft: 1 },
  { id: 'sakhi strip', p: rect(FAR, 383, 1393, TERRACE), walk: true, level: 39.4, soft: 1 },
  { id: 'sakhi court east', p: rect(1358, 382.5, FAR, TERRACE), walk: true, level: 37.8, soft: 1 },
  { id: 'sakhi court', p: rect(MID, 382.5, 1358, 487.5), walk: true, level: 36.6, tilt: [0.05, 0], soft: 1 },
  { id: 'sakhi court south', p: rect(1358, TERRACE, EAST, 487.5), walk: true, level: 37.8, soft: 1 },
  { id: 'sakhi steps', p: rect(MID, 419, 1342, 430.5), walk: true, level: 34.7, soft: 1 },
  { id: 'sakhi yard north', p: [1316.5, 388, 1326.5, 373.5, 1333, 379, 1333, 392], walk: true, level: 32.6, tilt: [0.125, 0], soft: 1 },
  { id: 'sakhi yard', p: [LOW, 440, ...clip(inset(3), (q) => MID - q[0]).flat()], walk: true, level: 33.75, tilt: [0.125, 0], soft: 1 },
];
/** The street before the wall: tar right up to it (photographs 1, 8 and 9). First the wall from south to north, then a line inside the road's own tar, whose edge is worn. */
const WALL_FOOT = [28, 29, 30, 31, 32, 33, 34, 0].map((i) => [RING[i].x, RING[i].z]),
  TAR = [[1252.7, 464.8], [1263.7, 453.6], [1273.8, 442.1], [1284.8, 427.6], [1292.7, 415.5], [1302.8, 398.0], [1311.3, 383.4], [1320.2, 367.7]];
/** Line of the blue rails along that road, a point every 6 m with the height of the street. */
const KERB = [[1271, 449.4, 26.93], [1275.1, 444.6, 27.39], [1278.8, 439.8, 27.85], [1282.5, 435, 28.37], [1286.1, 430.2, 28.87], [1289.7, 425.2, 29.58], [1293.2, 419.8, 30.39], [1296.2, 414.6, 30.46], [1299.2, 409.4, 30.91], [1302.2, 404.2, 31.34], [1305.2, 399, 31.86], [1308.3, 393.8, 32.37], [1311.3, 388.6, 32.95]],
  along = (m: number) => {
    const i = Math.min(KERB.length - 2, Math.floor(m / 6)),
      t = m / 6 - i;
    return KERB[i].map((v, k) => v + (KERB[i + 1][k] - v) * t);
  };
/** Rails of 3 m with gaps to walk through, open before both gates; two turn in towards the gate. x, z, y of both ends. How many there are and where each stands is a guess. */
export const RAILS = [
  ...[13.5, 17.5, 21.5, 25.5, 29.5, 34, 47, 51, 55, 59, 63].map((m) => [along(m), along(m + 3)]),
  ...[29.5, 37].map((m) => {
    const [x, z, y] = along(m);
    return [[x, z, y], [x + 2.4, z + 1.7, y + 0.1]];
  }),
];
/** For yards.ts. */
export const GROUNDS: Yard[] = [
  { p: RING.flatMap((q) => [q.x, q.z]), trees: TREES },
  {
    p: [...WALL_FOOT, ...[...TAR].reverse()].flat(),
    lay: TAR.slice(1).map((q, i) => ({ s: 'tar', p: [...WALL_FOOT[i], ...WALL_FOOT[i + 1], ...q, ...TAR[i]] })),
    shut: RAILS.map(([a, b]) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        [u, v] = [((b[0] - a[0]) / l) * 0.12, ((b[1] - a[1]) / l) * 0.12];
      return [a[0] - v, a[1] + u, b[0] - v, b[1] + u, b[0] + v, b[1] - u, a[0] + v, a[1] - u];
    }),
  },
];
