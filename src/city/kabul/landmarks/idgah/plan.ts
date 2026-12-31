/**
 * Id Gah mosque: where it stands and how large it is.
 * Place and length: satellite picture of October 2022 (its domes stand 5.455 m apart, 19 in each half, the front row 18), laid on the park paths
 * of OpenStreetMap. Heights and depths: a photograph of 2007 (public domain) whose camera was worked out from the 38 arches;
 * they fit to 2 cm in the plane of the arches. Colours: 2007, a little paler as in 2013. Park: the satellite picture of 2022.
 * Check: the shadow of the north end in that picture gives 7.9 m over the park, the model has 8.2.
 * Guesses: the back, the corner minarets' height, the north half of the steps, the basin without water. Not built: the street fence of 2013.
 * Own axes: x out of the front towards the street (north of east), z to the south along it, y over the terrace.
 */
export const AT = { x: 5357.2, y: 5.75, z: 662.48 },
  YAW = 0.3182,
  /** the lawns lie lower than the terrace */ LAWN = -1.05;
const C = Math.cos(YAW),
  S = Math.sin(YAW);
export const toWorld = (x: number, z: number): [number, number] => [AT.x + C * x + S * z, AT.z - S * x + C * z];
export const toOwn = (x: number, z: number): [number, number] => {
  const a = x - AT.x,
    b = z - AT.z;
  return [C * a - S * b, S * a + C * b];
};
export const BAY = 5.455,
  BAYS = 19,
  /** where the arches begin beside the gate, where the front ends with a minaret, and the end of the last bay, which has only its back half */ FROM = 14.13,
  FRONT = FROM + BAY * (BAYS - 1),
  END = FROM + BAY * BAYS,
  NOTCH = -5.6,
  BACK = -14.2,
  EAVE = 7.15;
/** The high gate, the lower screens beside it, the hall behind with its dome. */
export const GATE = { x: 2.97, z: 6.92, top: 12.95, back: 1.8 },
  WING = { x: 1.3, z: 14.13, top: 8.86, back: 0.7 },
  HALL = { x: 1.7, back: -15.4, z: 7.5, top: 10.15 },
  DOME = { x: -7.3, r: 7.1, y: 10.1, top: 13.5 };
export const TERRACE = { x: 10.7, z: 118.3 },
  STEPS = { z: 6.1, n: 7, deep: 0.3 };
/** The park: corners towards the street, drive, squares of paths (x, z, half their sizes), long and cross paths. */
export const PARK = { x: 13, z0: -137.6, z1: 139.9, far: (z: number) => 105.7 + ((z + 137.6) * 18.5) / 277.5 },
  DRIVE = { z: 7.35, basin: { x0: 43, x1: 93, z: 2.7 } },
  SQUARES = [-1, 1].flatMap((s) => [[42.9, s * 82.7], [68.2, s * 48.3], [68.2, s * 116.8], [93.2, s * 82.7]] as [number, number][]),
  SQUARE = { x: 9.5, z: 10.2, in: [5.8, 5.6] };
/** Paths of the park on both sides of the drive: across at |z|, along at x from |z| to |z|; half their width. */
export const ACROSS = [[48.3, 1.1], [82.7, 1.8], [116.8, 1.1]],
  ALONG = [[42.9, 48.3, 116.8], [68.2, 7.35, 137], [93.2, 7.35, 116.8]],
  NARROW = 0.9;
/** Outline of a box, x and z pairs of the city. */
export const box = (x0: number, x1: number, z0: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => toWorld(x, z));
