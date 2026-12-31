/**
 * Pul-e Khishti mosque: where it stands and how large it is.
 * Ground plan: OpenStreetMap ways 199569685 (mosque) and 199569687 (its ground). Heights, bays and bands: measured in two
 * photographs (Casimiri 2006, postcard of the 1960s) whose cameras were worked out from the ground plan. Dome colour and
 * court: satellite picture of October 2022, after the repair of 2019. The side to the west is on no photograph: a guess.
 * Own axes: x from the wall towards Mecca out to the street (north of east), z to the south along it, y over the court.
 */
export const AT = { x: 4453.13, y: 10.8, z: 895.87 },
  YAW = 0.3756;
const C = Math.cos(YAW),
  S = Math.sin(YAW);
export const toWorld = (x: number, z: number): [number, number] => [AT.x + C * x + S * z, AT.z - S * x + C * z];
export const toOwn = (x: number, z: number): [number, number] => {
  const a = x - AT.x,
    b = z - AT.z;
  return [C * a - S * b, S * a + C * b];
};
/** The hall, and the front that stands out of it towards the street. */
export const HALL = { x: 31.6, z: 46 },
  FRONT = { x: 41, z0: 5.5, z1: 42.3 },
  /** the high gate in the middle of the front */ GATE = { z0: 20.4, z1: 27.4, x: 42.2, back: 34, top: 14.25 },
  EAVE = 13,
  /** the square storey under the dome */ LOFT = { x0: 1.2, x1: 26.6, z0: 11.4, z1: 38.6, y: 15.9 },
  DOME = { x: 13.9, z: 25, r: 11.1, y: 17.1, h: 9.9 },
  MINARET = { x: 1.75, z: 1.75, r: 1.68, balcony: 38, arches: 39, shaft: 44.2, top: 50.2, ball: 51.9 };
/** The court, x and z pairs, clockwise on the map from the south-west. North of it stands the market row of the map. */
export const COURT = [-11.6, 85.9, -13.9, -10.6, -1.2, -14.4, 34.6, -26.3, 40.4, -27.6, 49.4, -8.6, 58.2, 9.6, 61.6, 14.8, 63.7, 19.8, 64.3, 28.2, 63.8, 38.3, 46.7, 94.6, 39.7, 94.4];
/** From which corner to which the wall with niches runs along the streets; the other sides are plain. */
export const ARCADE: [number, number] = [4, 12];
/** The gate in that wall, in line with the middle of the front. */
export const DOOR = { z: 23.9, half: 2.3 };
