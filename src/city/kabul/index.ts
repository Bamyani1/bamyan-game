/** Kabul: 8 by 6 tiles from Pul-e Sokhta to Bala Hissar, and since 2027 Dasht-e Barchi west of them and Darulaman south (the box has no ground in its corners). */
import { levelOf, tileCity } from '../tiles';
import { BYHAND, GLAZED, PALE } from './byhand';
import { STATIONS } from './fuel';
import { BAZAARS, KA_FAROSHI, SARAIS } from './sarais';
import { YARDS } from './yards';
import { COUNTERS, WHOLESALE } from './landmarks/bazaars/plan';
import { MARKETS } from './landmarks/hozori/plan';
import { RIVER } from './landmarks/river/plan';
import { MAP_NAMES, RENAMED } from './mapnames';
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
  size: [13, 10],
  at: [-5, 0],
  commerce: shops as unknown as Commerce,
  signs,
  /* where the minivan from Bamyan lets people out, before Kote Sangi (world/amir/stops.ts) */ start: { x: -1483, z: 1109, yaw: 0.95 },
  season: 'spring',
  /* so that the east side of Ghazi Stadium and the road along it can be reached */ margin: 240,
  /* the whole of Chaman-e Hozori with the market on its south side, and two fuel stations north of it; the north side of Kolola Pushta; south of that the big road as far as the track from Bala Hissar's foot joins it */ nearer: [
    { x0: 5700, z0: -400, x1: 6144, z1: 1760, margin: 85 },
    /* the north-east shore of the lake and the road from there to the north */ { x0: 5600, z0: 1760, x1: 6144, z1: 3400, margin: 85 },
    { x0: 2640, z0: -2048, x1: 3020, z1: -1600, margin: 100 },
    /* the north half of Bagh-e Bala's hill and the main road at its foot */ { x0: -900, z0: -2048, x1: 300, z1: -1700, margin: 70 },
  ],
  lamps: true,
  cameras: true,
  night: 1,
  farmless: true,
  plate: 'KBL',
  /* Bamyani, 2027-01-01: "there is no zarang bikes in kabul" */ zarangless: true,
  green: 'assets/nature/kabul_green.webp',
  wear: 1,
  byhand: BYHAND,
  pale: PALE,
  glazed: GLAZED,
  sarais: SARAIS,
  bazaars: BAZAARS,
  /* seen in the videos of 2026; which table stands where is by rule */ hawkers: ['Jada-e Maiwand'],
  traders: ['Chicken Street', 'Flower Street', ...KA_FAROSHI],
  markets: [...MARKETS, ...COUNTERS, ...WHOLESALE],
  stations: STATIONS,
  marks: [
    { n: 'Chaman-e Hozori', x: 5820, z: 930, k: 'ball', r: 260 },
    { n: 'Kolola Pushta', x: 2827, z: -1779, k: 'fort', r: 130 },
    ...MAP_NAMES,
  ],
  renamed: RENAMED,
  yards: YARDS,
  banks: RIVER,
  rivers: [[1937, 6144, 'Kabul River', '', 12, 50]],
  ...levelOf(frame, L),
});
