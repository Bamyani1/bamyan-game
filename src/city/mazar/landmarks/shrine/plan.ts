/** Where the shrine stands. Ground plan after OpenStreetMap (ways 633376524, 903003313, 140233019). Its own axes: u to its east, v to its south, turned by YAW. */
export const MID = { x: -52.5, y: 22.25, z: 6166.5 }, YAW = 0.1955;
export const toWorld = (u: number, v: number): [number, number] => [MID.x + 0.98095 * u + 0.19423 * v, MID.z - 0.19423 * u + 0.98095 * v];
export const toOwn = (x: number, z: number): [number, number] => { const a = x - MID.x, b = z - MID.z; return [0.98095 * a - 0.19423 * b, 0.19423 * a + 0.98095 * b]; };
/** The ground there: a gentle fall to the north. */
export const lay = (u: number, v: number) => -0.004 * u + 0.01 * v;
/** Pairs u, v. The garden wall and its four ways in: side by side, from where to where along the wall's line. */
export const WALL = [-167.7, -180, -167.1, -85.8, -166.4, 0, -166, 27.3, -164, 165.6, -17.5, 163.6, -9.1, 163.5, 165.9, 160.8, 163.2, 8, 161.4, -182.8, -1.6, -181.1];
export const GATES: [number, number, number][] = [[-1.8, -181.1, 7], [-166.5, 0, 5], [-13.3, 163.5, 4.6], [163.2, 8, 5]];
/** The court of marble round the shrine. */
export const COURT = [-41.7, 56.6, -41, -66.3, 68.2, -65.6, 67.4, 57.1];
/** Lawns and beds. */
export const LAWNS: number[][] = [
  [-77.7, 97.6, -77.7, 158.1, -39.2, 158.2, -39.2, 97.6], [34.2, 108.8, 44.8, 108.8, 44.8, 100.8, 78.3, 100.8, 78.3, 158.1, 34.2, 158], [95.9, 32.2, 156.2, 32.7, 156, 59.2, 95.7, 58.7], [64.1, -172.9, 63, -93.6, 37.8, -93.9, 38.9, -173.3], [-33.9, -175.1, -20.8, -175.2, -20.4, -96.4, -33.5, -96.3], [-44.8, -153.4, -44.9, -97.6, -59.3, -97.6, -71.9, -109.5, -71.8, -153.4], [-159.7, -20.8, -159.6, -14.3, -134.9, -14.8, -135, -21.2], [-161.1, 13.3, -160.5, 24.1, -130.8, 22.4, -131.4, 11.6], [-129.8, 66, -162.5, 65.6, -162.9, 30, -131.2, 29.6], [-64.4, 73.1, -73.3, 88.1, -20.2, 89.7, -20, 84, -38.8, 72.8],
  [-13.8, 97.4, 7.6, 97.4, 7.8, 157.9, -13.7, 157.9], [16.9, 108.2, 27.6, 108.1, 28, 157.2, 17.3, 157.3], [29.9, 63.9, 18.7, 82.6, 76.2, 85.6, 51.2, 64.5], [57.5, 64.3, 79.7, 63.5, 80.4, 82.1], [72.5, 20.7, 83.3, 10, 72, -7.8], [85.5, 13.6, 84.1, 57, 70.9, 56.6, 71.7, 30.9], [71.7, -60.1, 71.8, -29.1, 87.9, -26.6, 88.2, -40.1], [75.4, -23, 75.6, -12.3, 87.2, 2.9, 86.8, -23.1], [-34.1, 108.7, -23.4, 108.6, -23, 157.6, -33.7, 157.7],
  [-163.6, -174.5, -88.6, -174.1, -88.9, -91.9, -138, -90, -133.4, -29.5, -164.2, -29.6], [-161.2, 78.7, -160, 160, -87.8, 160.1, -88.7, 97.4, -110.1, 97.7, -110.4, 78.1], [91.5, 95.6, 91.5, 157.9, 149.7, 157.9, 161.1, 145.2, 161.1, 76.6, 110, 76.6, 110, 95.6], [95.4, -50.2, 157.6, -50.2, 157.4, -163.2, 143, -177.4, 72.5, -177.3, 72.6, -113.1, 95.3, -113.1], [86.6, -83.2, 86.9, -108.9, 73.2, -109.1, 72.8, -72.4], [87.1, -76.6, 87.3, -52.7, 75.7, -68.1], [16.8, -175.1, 29.9, -175.2, 30.3, -96.4, 17.2, -96.3], [-159, 0.7, -158.9, 7.1, -134.2, 6.6, -134.3, 0.2],
];
/** Round pools: middle and radius; long pools: outline. */
export const ROUND = [[57.6, 128.2, 6.9], [-58.7, 128.3, 6.6], [-58.8, -134.5, 5.8], [51.5, -132.8, 5.8]], LONG = [[-6.6, -167.1, 1.3, -167.2, 2, -135.4, -5.9, -135.2], [-5.4, -132.4, 1.5, -132.5, 1.9, -100.4, -5, -100.3], [-147.9, -10.4, -132.1, -11.1, -131.7, -4.3, -147.5, -3.5]];
/** The pigeons' place south of the court, and the bench beside it. */
export const PIGEONS = { u: -36, v: 65.5, r: 9 }, BENCH = { u: -45.5, v: 71.2 };
export const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if (zi > z !== zj > z && x < ((p[j * 2] - p[i * 2]) * (z - zi)) / (zj - zi) + p[i * 2]) c = !c; } return c; };
/** Height of what one walks on over the ground of the map: court, lawn, paving; null outside the garden. */
export const RISE = { pave: 0.05, court: 0.17, lawn: 0.2 };
export const rise = (u: number, v: number) => (u < -168 || u > 166 || v < -183 || v > 166 || !inside(WALL, u, v) ? null : inside(COURT, u, v) ? RISE.court : LAWNS.some((l) => inside(l, u, v)) ? RISE.lawn : RISE.pave);
/** Place of peace: no weapon in the hand, no fight, no chase. */
export const HOLY = { x: MID.x, z: MID.z, r: 230 };
