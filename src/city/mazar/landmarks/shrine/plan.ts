/** Where the shrine stands. Ground plan after OpenStreetMap (ways 633376524, 903003313, 140233019). Its own axes: u to its east, v to its south, turned by YAW. */
export const MID = { x: -52.5, y: 22.25, z: 6166.5 }, YAW = 0.1955;
export const toWorld = (u: number, v: number): [number, number] => [MID.x + 0.98095 * u + 0.19423 * v, MID.z - 0.19423 * u + 0.98095 * v];
export const toOwn = (x: number, z: number): [number, number] => { const a = x - MID.x, b = z - MID.z; return [0.98095 * a - 0.19423 * b, 0.19423 * a + 0.98095 * b]; };
/** The ground there: a gentle fall to the north. */
export const lay = (u: number, v: number) => -0.004 * u + 0.01 * v;
