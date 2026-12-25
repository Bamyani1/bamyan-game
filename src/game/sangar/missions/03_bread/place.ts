import type { Sign } from '../../pieces/trail';
/** Every place of this morning, on the real map: metres east and south of the middle of the valley. */
type P2 = [x: number, z: number];
const signs = (p: P2[], kinds: Record<number, Sign['kind']> = {}): Sign[] => p.map(([x, z], i) => ({ x, z, kind: kinds[i] ?? 'print' }));
export const BRIDGE = { x: -313, z: -86, yaw: -1.65 }, HERD = { x: -372, z: -98.5, yaw: 1.37 };
/** From the road into the fields south of Tolwara. */
export const FIELDS = signs([[-425, -103], [-455, -88], [-483, -70], [-512, -55], [-541, -45], [-571, -38], [-600, -26], [-628, -12], [-655, 5]], { 2: 'wool', 5: 'bread', 7: 'wool' });
/** An hour later and two kilometres further west, up to the sheep. */
export const WEST = { x: -2216, z: 0, yaw: -1.2 };
export const PASTURE = signs([[-2243, -11], [-2273, -27], [-2304, -41], [-2335, -52], [-2366, -62], [-2392, -69]], { 1: 'bread', 4: 'bed' });
/** The tracks that the sheep must tread out, from the east to the west. */
export const STRIP = signs([[-2402, -72], [-2408, -73.5], [-2414, -75], [-2420, -76.5], [-2426, -78], [-2432, -79.5], [-2438, -81], [-2444, -82.5]]);
export const FLOCK = { x: -2453, z: -85 }, BEHIND = { x: -2462, z: -87.5 }, STAND = { x: -2424, z: -73.5, yaw: 1.3 };
/** The two hunters come the same way as he did. */
export const COME: P2[] = [[-2250, -15], [-2304, -41], [-2366, -62], [-2402, -72]];
/** Up to the caves of Qoul-i Akram. */
export const START = { x: -2472, z: -89, yaw: -1.57 };
export const HILL = signs([[-2500, -92], [-2530, -88], [-2560, -82], [-2590, -78], [-2620, -74], [-2650, -72], [-2680, -70], [-2711, -70], [-2741, -82], [-2768, -90], [-2788, -83]], { 2: 'wool', 6: 'bread', 9: 'wool' });
export const MOUTH = { x: -2796, z: -72, yaw: -2.4 }, WOLF = { x: -2826, z: -54, yaw: 1.1 }, MEET = { x: -2824.4, z: -53, yaw: -1.9 };
/** Their crates stand at the way in from the east, behind a knoll. */
export const CRATES = { x: -2791, z: -39.5, yaw: 0.15 }, MEN = [{ x: -2802, z: -38, yaw: -1.1 }, { x: -2799.5, z: -35, yaw: -2.2 }], WHEELS = { x: -2808, z: -38.5 };
/** Where Gorgak looks from, where he barks, and how he runs off from there. */
export const LOOK: P2 = [-2817, -42], BARK: P2 = [-2843, -29], OFF: P2 = [-2806, -64], SMELL: P2[] = [[-2804, -39], [-2798, -38], [-2793.5, -37.6]];
