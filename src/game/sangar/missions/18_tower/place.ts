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
/** The rope hangs in the middle of the fifth bay, the cradle in the second. */
export const ROPE = { x: BAY * 4.5, sides: [BAY * 4 + 1.1, BAY * 5 - 1.1] as [number, number] },
  CRADLE = { x: BAY * 1.5 };
