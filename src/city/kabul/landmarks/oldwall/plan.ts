/**
 * The old city wall of Kabul on the ridge of Koh-e Sher Darwaza, from the gorge to the saddle before Bala Hissar.
 * Line: the open map (way 199518021) on the ridge, beyond it the satellite picture of December 2022, where the wall goes on for 1.6 km more on both sides; tools/geo/city/oldwall.mjs
 * lays it on the ground of the tiles (line.json: x, z, top, lowest ground). Thickness 3 m and height 7 m: the foreign ministry's page on the wall. Its shadows show how much is left:
 * long ones on the ridge, hardly any on the slope to Bala Hissar, so it is 6 to 7 m here and 2 m there. Guesses: every single gap and step, the narrow walk behind the breastwork.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
import type { Stop } from '../hissar/plan';
import line from './line.json';
export const STOPS = line as Stop[],
  THICK = 3,
  /** stops of a block */ RUN = 24,
  MID: P = [3650, 2200];
export const OLDWALL: ByHand[] = Array.from({ length: Math.ceil((STOPS.length - 1) / 6) }, (_, i) => {
  const s = STOPS.slice(i * 6, i * 6 + 7),
    side = (e: number) =>
      s.map(([x, z], j) => {
        const a = s[Math.max(0, j - 1)],
          b = s[Math.min(s.length - 1, j + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [x - ((b[1] - a[1]) / l) * e, z + ((b[0] - a[0]) / l) * e];
      });
  return { id: `old wall ${i}`, p: [...side(2.2), ...side(-2.2).reverse()].flat() };
});
