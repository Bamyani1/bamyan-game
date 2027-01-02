import { TAJ_FIVE } from '../../pieces/convoy';
/**
 * The car park of the Taj Continental and a yard in the car dealers' row at Deh Buri, as numbers of the real map.
 * Real: the hall, its walled car park and the gate on the road (src/city/kabul/landmarks/weddings), four car dealers along the road at Deh Buri (tools/geo/cities/kabul_business.csv), the open lot between their houses.
 * Invented: the wedding, the bar and the hut at the gate, the drivers' rug, which lot is the yard.
 */
export type P2 = [x: number, z: number];
/** The gate's northern post, a metre along the wall to the north and a metre out to the road. */
export const POST: P2 = [1117.6, -1579.5],
  ALONG: P2 = [0.38, -0.925],
  OUT: P2 = [0.925, 0.38];
/** `a` metres north of that post along the wall, `o` metres out to the road (inside is negative). */
export const by = (a: number, o: number): P2 => [POST[0] + ALONG[0] * a + OUT[0] * o, POST[1] + ALONG[1] * a + OUT[1] * o];
export const EAST = Math.atan2(OUT[0], OUT[1]),
  WEST = EAST + Math.PI,
  NORTH = Math.atan2(ALONG[0], ALONG[1]);
export const GATE = by(-3.95, 0),
  /** the bar turns at the northern post and is this long */ BAR = {
    at: by(-0.55, -0.5),
    l: 7.2,
  },
  HUT = by(2.1, -1.9),
  /** the board with the keys on the hut's wall, and where one stands before it */ BOARD = by(2.1, -3.12),
  TAKE = by(2.1, -3.8),
  /** where the drivers sit at tea */ RUG = by(3.6, -8.6),
  /** from where the drivers watch the fireworks, before the hall's door */ SKY: P2 = [1090, -1588];
/** The five cars, the first with its nose to the gate. */
export const CARS = TAJ_FIVE;
/** Beside a car on the side that looks away from the drivers' rug, far enough from its doors to walk along the row; `i` the car. */
export const lee = (i: number, along = 0): P2 => [CARS[i][0] + along, CARS[i][1] + 2.25];
export const GUARDS: { at: P2; yaw: number }[] = [
  { at: by(-0.9, -1.5), yaw: EAST },
  /* beside the way in, not in it */ { at: by(-8.1, -2), yaw: EAST },
];
/** The third man walks round the yard: past the cars on their dark side and back along the hall's front, ten metres at least from where one lands behind the south wall. */
export const ROUND: P2[] = [
  [1106, -1571.5],
  [1082, -1571.5],
  [1088, -1592],
  [1104, -1590],
];
/** Where each way begins, and where she starts once inside. */
export const START = {
  plan: { x: 1131, z: -1590, yaw: WEST + 0.5 },
  staff: { x: 1121, z: -1556, yaw: Math.PI },
  guest: { x: 1131, z: -1528, yaw: Math.PI },
  wall: { x: 1112, z: -1551.5, yaw: -Math.PI / 2 },
  inside: { x: 1107, z: -1562.3, yaw: Math.PI },
};
/** The marks on the ground where she chooses. */
export const PICK: Record<'staff' | 'guest' | 'wall', P2> = {
  staff: [1128.5, -1588.5],
  guest: [1130.5, -1587.7],
  wall: [1132.5, -1587],
};
/** Where her friends wait inside, in the dark along the wall. West of it stands her own car when she came as a guest. */
export const SHADE = (i: number): P2 => [1108.2 + i * 0.55, -1562.3 - i * 1.5];
/** Her own car as a guest: where it waits, and the bay beside the other guests' cars. */
export const OWN = { x: 1131, z: -1533, yaw: Math.PI },
  BAY = { x: 1102.5, z: -1563.4, yaw: 0.16 };
/** Over the south wall, between two of the guests' cars: crates outside, and where she lands. */
export const CRATES: P2 = [1093.8, -1557.55],
  LAND: P2 = [1093.8, -1561.3];
/** Behind the hall's corner at the back: where her false order sends the gate's men. */
export const BACK: P2 = [1072, -1560];
/** On the side road before the gate, nose the way its traffic goes (south): where the cars stand when play goes on from there. */
export const LINE = [0, 1, 2, 3, 4].map((i): [x: number, z: number, yaw: number] => [1121.8 + i * 4.5, -1542.9 - i * 5.85, -0.656]);
/** Where the pickups come from: the road before the hall, going south with her. */
export const ROAD: [number, number][] = [
  [1121, -1574],
  [760, 490],
  [-1170, 587],
];
/** The yard at Deh Buri: open ground of 29 by 15 m between the dealers' houses, open to the side road in the south. */
export const YARD = {
  gate: [-463, 1458.3] as P2,
  /** half the width of the gate */ wide: 3.8,
  west: -480,
  east: -451,
  /** where the five stand in the end, nose to the houses */ bays: [0, 1, 2, 3, 4].map((i): [number, number, number] => [-474.5 + i * 4.2, 1448.5, Math.PI]),
  /** in the gate at the end, she and the dealer before the row of cars */ her: [-463.6, 1457.4] as P2,
  dealer: [-462.2, 1455.4] as P2,
};
