import type { Sign } from '../../pieces/trail';
/** Every place of this morning, on the real map: metres east and south of the middle of the valley. */
type P2 = [x: number, z: number];
const signs = (p: P2[], kinds: Record<number, Sign['kind']> = {}): Sign[] => p.map(([x, z], i) => ({ x, z, kind: kinds[i] ?? 'print' }));
export const WEST = { x: -2216, z: 0, yaw: -1.2 },
  /** the shepherd on the path, where the tracks begin */ HERD = { x: -2230, z: -7.5, yaw: 1.08 };
export const PASTURE = signs(
  [
    [-2243, -11],
    [-2273, -27],
    [-2304, -41],
    [-2335, -52],
    [-2366, -62],
    [-2392, -69],
  ],
  { 1: 'bread', 4: 'bed' },
);
/** The tracks that the sheep must tread out, from the east to the west. */
export const STRIP = signs([
  [-2403, -72.3],
  [-2407.3, -73.4],
  [-2411.5, -74.4],
  [-2415.8, -75.5],
  [-2420, -76.6],
  [-2424.3, -77.6],
  [-2428.6, -78.7],
  [-2432.8, -79.8],
]);
export const FLOCK = { x: -2442, z: -82 },
  BEHIND = { x: -2451, z: -84.5 },
  STAND = { x: -2424, z: -73.5, yaw: 1.3 };
/** The two hunters come the same way as he did. */
export const COME: P2[] = [
  [-2250, -15],
  [-2304, -41],
  [-2366, -62],
  [-2402, -72],
];
/** Past the last birches, so that no trunk stands before the camera. */
export const START = { x: -2734, z: -79.2, yaw: -1.9 };
export const HILL = signs(
  [
    [-2741, -82],
    [-2768, -90],
    [-2788, -83],
  ],
  { 1: 'wool' },
);
export const MOUTH = { x: -2796, z: -72, yaw: -2.4 },
  WOLF = { x: -2826, z: -54, yaw: 1.1 },
  /** he has found him and stands before him */ NEAR = { x: -2821.6, z: -55.5, yaw: -1.23 },
  MEET = { x: -2824.4, z: -53, yaw: -1.9 };
/** Their crates stand at the way in from the east, behind a knoll. */
export const CRATES = { x: -2791, z: -39.5, yaw: 0.15 },
  MEN = [
    { x: -2802, z: -38, yaw: -1.1 },
    { x: -2799.5, z: -35, yaw: -2.2 },
  ],
  WHEELS = { x: -2808, z: -38.5 };
/** The ridge above the men, seen by both of them and by him: there Gorgak stands against the sky. And the rock that hides him from them while he stays low. */
export const RIDGE: P2 = [-2804, -47],
  ROCK = { x: -2819, z: -40 };
/** Where Gorgak looks from, where he barks, and how he runs off from there. */
export const LOOK: P2 = [-2817, -42],
  BARK: P2 = [-2843, -29],
  OFF: P2 = [-2806, -64],
  SMELL: P2[] = [
    [-2804, -39],
    [-2798, -38],
    [-2793.5, -37.6],
  ];
