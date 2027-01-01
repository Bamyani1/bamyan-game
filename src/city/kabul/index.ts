/** Kabul, 8 by 6 tiles from Pul-e Sokhta to Bala Hissar. */
import { levelOf, tileCity } from '../tiles';
import { BYHAND, GLAZED, PALE } from './byhand';
import { BAZAARS, SARAIS } from './sarais';
import { YARDS } from './yards';
import { RIVER } from './landmarks/river/plan';
import L from './level.json';
import shops from './shops.json';
import signs from './streets.json';
import type { Commerce } from '../types';
const frame = { lat: 34.54224, lon: 69.10934, i: 0, k: 0 };
export default tileCity({
  id: 'kabul',
  name: ['Kabul', 'کابل'],
  frame,
  base: 1790,
  size: [8, 6],
  commerce: shops as unknown as Commerce,
  signs,
  /* where the minivan from Bamyan lets people out, before Kote Sangi (world/amir/stops.ts) */ start: { x: -1483, z: 1109, yaw: 0.95 },
  season: 'spring',
  /* so that the east side of Ghazi Stadium and the road along it can be reached */ margin: 240,
  /* the north half of Bagh-e Bala's hill and the main road at its foot */ nearer: [{ x0: -900, z0: -2048, x1: 300, z1: -1700, margin: 70 }],
  lamps: true,
  night: 1,
  farmless: true,
  green: 'assets/nature/kabul_green.webp',
  wear: 1,
  byhand: BYHAND,
  pale: PALE,
  glazed: GLAZED,
  sarais: SARAIS,
  bazaars: BAZAARS,
  /* seen in the videos of 2026; which table stands where is by rule */ hawkers: ['Jada-e Maiwand'],
  yards: YARDS,
  banks: RIVER,
  rivers: [[1937, 6144, 'Kabul River', '', 12, 50]],
  ...levelOf(frame, L),
});
