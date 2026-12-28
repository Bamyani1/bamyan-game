/** Side ravines cut into the ground behind the cliff, traced on satellite pictures. The height data is a coarse survey that closed them. */
import { without } from '../core/without';
import { noise3 } from './town/mb';
/** How steep the sides are, then the floor from the mouth up: x, z, height. The third is a little west of its real place, so that the halls beside the great niche stay inside the rock. */
const RAVINES = [
  [0.85, -533, -915, 45, -531, -948, 48, -546, -982, 58, -574, -1010, 74, -600, -1040, 94, -626, -1066, 118],
  [0.85, -531, -945, 48, -506, -954, 55, -480, -976, 70, -455, -1002, 90, -442, -1030, 110],
  [1.4, -1110, -650, 45, -1106, -700, 49, -1103, -735, 60, -1096, -768, 76, -1086, -802, 94],
  [1.1, 2, -945, 32, 0, -985, 39, -6, -1010, 54, -14, -1042, 76],
];
/** The wall steps down west of the great niche, as every photograph shows it and as Copernicus measured it; the older survey under the cliff has a horn there. Metres along the face from its west end, then the height of the rim. */
const SHOULDER = [-40, 58, 0, 74, 30, 86, 58, 98, 84, 112, 102, 126, 118, 150];
/** West end of the face, the direction of the face and how far back the low ground reaches before the hill climbs. */
const WEST = [-1120.6, -649.3, 0.868, -0.497, 120];
function lowerShoulder(h: Float32Array, res: number, half: number) {
  const cell = (2 * half) / (res - 1),
    [X, Z, tx, tz, back] = WEST,
    at = (v: number) => Math.round((v + half) / cell);
  for (let j = at(Z - 330); j <= at(Z + 30); j++)
    for (let i = at(X - 190); i <= at(X + 130); i++) {
      const x = i * cell - half - X,
        z = j * cell - half - Z,
        s = x * tx + z * tz,
        d = x * tz - z * tx,
        n = SHOULDER.length;
      if (d < 0 || s < SHOULDER[0] || s > SHOULDER[n - 2]) continue;
      let k = 0;
      while (k < n - 4 && SHOULDER[k + 2] < s) k += 2;
      const t = (s - SHOULDER[k]) / (SHOULDER[k + 2] - SHOULDER[k]),
        rib = Math.abs(noise3(x / 17, 8, z / 17) * 2 - 1),
        y = SHOULDER[k + 1] + (SHOULDER[k + 3] - SHOULDER[k + 1]) * t + Math.max(0, d - back) * 0.6 + (rib - 0.4) * 5 + (noise3(x / 6, 2, z / 6) - 0.5) * 2,
        o = j * res + i;
      if (y < h[o]) h[o] = y;
    }
}
/** Lowers the height grid along the ravines: narrow floor, steep sides broken by small water runs. */
export function carveRavines(h: Float32Array, res: number, half: number) {
  const cell = (2 * half) / (res - 1),
    R = 95;
  if (!without('h')) lowerShoulder(h, res, half);
  for (const [steep, ...p] of RAVINES)
    for (let k = 0; k < p.length - 3; k += 3) {
      const [x0, z0, y0, x1, z1, y1] = p.slice(k, k + 6),
        dx = x1 - x0,
        dz = z1 - z0,
        l2 = dx * dx + dz * dz,
        at = (v: number) => Math.round((v + half) / cell);
      for (let j = at(Math.min(z0, z1) - R); j <= at(Math.max(z0, z1) + R); j++)
        for (let i = at(Math.min(x0, x1) - R); i <= at(Math.max(x0, x1) + R); i++) {
          const x = i * cell - half,
            z = j * cell - half,
            t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / l2)),
            d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t),
            rib = Math.abs(noise3(x / 13, 3, z / 13) * 2 - 1),
            y = y0 + (y1 - y0) * t + Math.max(0, d - 3 - 3 * noise3(x / 20, 1, z / 20)) * steep * (1 + 0.85 * rib) + (noise3(x / 7, 6, z / 7) - 0.5) * 2;
          const o = j * res + i;
          if (y < h[o]) h[o] = y;
        }
    }
}
