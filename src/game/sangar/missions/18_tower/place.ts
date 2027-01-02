import * as THREE from 'three';
import { Front } from '../../../chapter2/rope';
/**
 * The glass tower south of City Centre (`src/city/kabul/landmarks/citycentre`), as numbers of the real map. Its west front is 59 m of glass between white piers, from the paved yard at y 8.4 to the flat roof at y 66.5; a parapet of 1.5 m runs round the roof.
 * Places on the front are given on the face: x from its north end to the south, y up, z out of the glass.
 */
export type P2 = [x: number, z: number];
export const NORTH_END: P2 = [3103.1, -896.9],
  SOUTH_END: P2 = [3071.1, -847.3],
  LONG = Math.hypot(NORTH_END[0] - SOUTH_END[0], NORTH_END[1] - SOUTH_END[1]),
  YARD = 8.4,
  ROOF = 66.5,
  RIM = 68,
  /** the ledge over the shops, which sticks out of the glass */ LEDGE = { y0: 15.7, y1: 16.8, out: 0.9 },
  /** from pier to pier */ BAY = LONG / 6;
const ux = (SOUTH_END[0] - NORTH_END[0]) / LONG,
  uz = (SOUTH_END[1] - NORTH_END[1]) / LONG;
export const FRONT = new Front(NORTH_END[0], 0, NORTH_END[1], Math.atan2(-uz, ux));
/** A place on the face, in the world. */
export const face = (x: number, y: number, z = 0) => FRONT.out(new THREE.Vector3(x, y, z));
/** A place on the roof, by metres along the front and metres in from it. */
export const roof = (x: number, inn: number): P2 => {
  const p = face(x, 0, -inn);
  return [p.x, p.z];
};
/** How far the front stands out of its glass at a height: parapet and ledge. */
export const hull = (_x: number, y: number) => (y >= ROOF - 0.1 ? 0.5 : y > LEDGE.y0 && y < LEDGE.y1 ? LEDGE.out : 0);
/** The same for her body, which cannot follow a corner: it comes out before the ledge and goes back after it. */
export const round = (_x: number, y: number) => {
  const d = Math.max(LEDGE.y0 - y, y - LEDGE.y1, 0);
  return Math.max(y >= ROOF - 0.6 ? 0.5 : 0, LEDGE.out * Math.max(0, 1 - d / 1.3));
};
/** The rope hangs in the middle of the fifth bay, the cradle in the fourth. */
export const ROPE = { x: BAY * 4.5, sides: [BAY * 4 + 1.1, BAY * 5 - 1.1] as [number, number] },
  CRADLE = { x: BAY * 3.5 };
/** Somebody's place up there. */
export const spot = (x: number, inn: number, yaw = 0) => {
  const [X, Z] = roof(x, inn);
  return { x: X, z: Z, y: ROOF, yaw };
};
/** The white south end: 21 m of plain wall with small windows, which nobody on the roof looks down. Its face runs from the corner of the glass front to the east. */
const SE: P2 = [3088.7, -835.5],
  SL = Math.hypot(SE[0] - SOUTH_END[0], SE[1] - SOUTH_END[1]);
export const END = new Front(SOUTH_END[0], 0, SOUTH_END[1], Math.atan2(-(SE[1] - SOUTH_END[1]) / SL, (SE[0] - SOUTH_END[0]) / SL)),
  LINE = { x: SL / 2, sides: [2, SL - 2] as [number, number], foot: 8.35 };
/** On the roof, by metres along the front and in from it: the glass room beside the lift machine house, the camera on that house, the doors the waves come out of, where the cradle and the two ropes end. */
export const ROOM = { x: 23.5, inn: 30.5, long: 9, deep: 7 },
  EYE = { x: 22.2, inn: 22.5, up: 5.6 },
  STAIRS = { x: 18.2, inn: 7 },
  LIFT = { x: 44.5, inn: 14 },
  OURS = { x: 13, inn: 33.5 },
  CRADLE_TOP = { x: CRADLE.x, inn: 1.6 },
  LINE_TOP = { x: LONG - 1.6, inn: LINE.x },
  /** the goods door in the tower's north end, on Shah Bobo Jan street; yaw: the way it looks out */ GOODS = { x: 3112.9, z: -890, yaw: 2.527 },
  /** Sohrab waits with the car on the verge of that street, on the yard's side; they start beside it, on open ground between the street and the yard */ CAR = { x: 3092.2, z: -905.3, yaw: 0.927 },
  START = { x: 3087.5, z: -901.5, yaw: 0.45 };
