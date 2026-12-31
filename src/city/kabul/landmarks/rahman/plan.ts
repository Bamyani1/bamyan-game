/**
 * Abdul Rahman mosque by Zarnegar park: where it stands and how large it is.
 * Ground plan: OpenStreetMap way 251882493 and the satellite picture of October 2022 (its lean and shadows taken out).
 * Heights: worked out from six photographs of 2006 to 2018 at once (Wikimedia Commons), whose cameras were solved together with the building;
 * they miss their marks by about a metre at the far ones, half a metre near by. Front of the hall, porches, wings, dome and minarets are measured.
 * Seen only in part, so partly guessed: the arcades round the two courts, their windows and their base. Guesses: the gate under the east dome
 * and its stair, the doors, the faces towards the courts, the height of the stair, the lanes and hedges.
 * Own axes: x from the wall towards Mecca out to the park (north of east), z to the south from the middle line, y over the ground.
 */
export const YAW = 0.4985;
const C = Math.cos(YAW),
  S = Math.sin(YAW);
/** The middle line lies 14.8 m along z from the corner of the map's outline. */
export const AT = { x: 3867.7 + S * 14.8, y: 11.75, z: 347.2 + C * 14.8 };
export const toWorld = (x: number, z: number): [number, number] => [AT.x + C * x + S * z, AT.z - S * x + C * z];
export const toOwn = (x: number, z: number): [number, number] => {
  const a = x - AT.x,
    b = z - AT.z;
  return [C * a - S * b, S * a + C * b];
};
/** The prayer hall, the block that stands out of it towards Mecca, the porches on both long sides. */
export const HALL = { x0: 2.8, x1: 33, z: 15.8, top: 14.75 },
  NOSE = { x: 0, z: 7.2, top: 14.65 },
  PORCH = { x0: 6.6, x1: 26.5, z: 18, y: 7.4, top: 11.7, bays: 5 },
  /** the great dome: foot of its skirt, ring of 44 windows */ DOME = { x: 17.35, r: 10.1, skirt: 13.7, sill: 19.1, y: 22.1, windows: 44 },
  /** the cross building behind the hall, its two wings */ CROSS = { x1: 45, top: 12.3 },
  WING = { x0: 30.5, x1: 43.5, z0: 14.6, z: 24.6, top: 11.3 },
  MID = { x: 38.5, z: 20.1, r: 3.1 },
  MINARET = { x: 46.3, z: 17.9, half: 2.6, r: 2.05, shaft: 1.6 },
  /** the arcades round the two courts and the roofed way between them */ RING = { x0: 48.9, x1: 73.2, z: 20.5, deep: 4.8, top: 7.4, bay: 4.72 },
  WAY = { z: 6.2, top: 8.3 },
  GATE = { x0: 68, x1: 77.5, z: 5.5, top: 11.4, dome: 73, r: 3.35 },
  /** floor of the main storey */ FLOOR = 1.4;
/** Small domes of one side: x, z. */
export const SMALL: [number, number][] = [...[0, 1, 2, 3, 4].map((i) => [70.85 - i * RING.bay, 18.1] as [number, number]), [70.85, 13.4], [70.85, 8.7]];
/** Stair before the gate, then paved ground: x from, to, z from, to. */
export const STAIR = { x: 81.6, z: 7.4, n: 8, deep: 0.32 };
export const PAVED: [number, number, number, number][] = [
  [-3.2, 46, -20.6, 20.6],
  [28, 50, -27, 27],
  [46, 76, -23, 23],
  [74, 87, -9.6, 9.6],
  [34, 47.5, 26, 33.2],
  [-3.2, 0.2, -27, -20],
];
/** The white way to the park, and two lanes: x, z at both ends, half width. */
export const LANES: [number, number, number, number, number][] = [
  [87, 0, 121, 0, 4],
  [45.7, 33, 44.4, 45.6, 1],
  [79, 9.5, 84.4, 25, 1],
  [84.4, 25, 84.6, 36, 0.8],
];
/** Fence round the grounds, x and z pairs, back to its first corner. The part along the streets is on the photos; the part towards the park is made up, for nobody enters. Shut gates: between the z of DOOR in its first piece, and all of piece PARK_GATE over the white way. */
export const FENCE = [-10.6, -27.5, -10.6, 19, -1.5, 29.5, 13, 38.5, 28, 46, 60, 46, 89, 36, 89, 4.8, 89, -4.8, 89, -27.5, -10.6, -27.5],
  DOOR = [0.4, 6.6],
  PARK_GATE = 7;
/** The outline of the house itself, stair included. */
export const HOUSE = ring([[0, -7.2], [2.8, -7.2], [2.8, -15.8], [6.6, -15.8], [6.6, -18.2], [30.4, -18.2], [30.4, -24.8], [45.5, -24.8], [45.5, -20.8], [73.5, -20.8], [73.5, -7.6], [81.6, -7.6]]);
/** Pavement up to the fence at the corner by the crossing, where the street's own ends short of it. */
export const CORNER = [-9.5, -32.5, 26, -32.5, 26, -27.8, -9.5, -27.8];
/** All of its ground. */
export const GROUND = [-11, -28, 86, -28, 88, -7, 121.5, -7, 121.5, 7, 90, 7, 88, 36, 60, 46.5, 27.8, 46.5, 12.6, 39, -2, 30, -11, 19.4];
/** One half of an outline, north of the middle line, and its mirror image. */
function ring(q: [number, number][]) {
  return [...q, ...q.map(([x, z]) => [x, -z]).reverse()].flat();
}
export const box = (x0: number, x1: number, z0: number, z1: number) => world([x0, z0, x1, z0, x1, z1, x0, z1]);
export const world = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => toWorld(p[i * 2], p[i * 2 + 1])).flat();
export const lane = ([x0, z0, x1, z1, w]: (typeof LANES)[number]) => {
  const l = Math.hypot(x1 - x0, z1 - z0),
    u = (-(z1 - z0) / l) * w,
    v = ((x1 - x0) / l) * w;
  return [[x0 - u, z0 - v], [x1 - u, z1 - v], [x1 + u, z1 + v], [x0 + u, z0 + v]] as [number, number][];
};
/** Pines and round bushes: x, z, height. The dark crowns of the picture of 2022, heights by the size of their crowns; bushes from the photo of 2018. */
export const PINES: [number, number, number][] = [[53, -26, 9.5], [61, -25.6, 11], [69, -26, 10], [77, -25, 9], [83, -19, 8.5], [84, -13.6, 7.5], [52, 27, 7.5], [59, 27.5, 9], [68, 28, 8], [30, 32, 8], [24, 27, 7], [12, 25, 7.5], [80, 33, 7]],
  BUSHES: [number, number, number][] = [[-5.4, -15.5, 3.4], [-5.8, -11.6, 3.9], [-5.2, -7.4, 2.3], [-5.6, -3, 1.7], [-5.4, 2.6, 1.6], [-5.2, 5.6, 2.5], [-5.6, 8.4, 2], [-5.4, 13, 1.7], [-1, 21.6, 2.1], [4.6, 23.6, 1.9], [90.5, 5.6, 1.1], [97, 5.6, 1.1], [104, 5.6, 1.1], [111, 5.6, 1.1], [90.5, -5.6, 1.1], [97, -5.6, 1.1], [104, -5.6, 1.1], [111, -5.6, 1.1]];
