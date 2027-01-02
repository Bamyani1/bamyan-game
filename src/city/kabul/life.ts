/** Street life of Kabul. Vehicles: shares and hours counted for JICA's survey of Kabul's traffic (openjicareport.jica.go.jp/pdf/12373098.pdf). People: nobody has counted them, so these numbers are estimates by the kind of quarter. */
import { level } from '../index';
import { curve, type Life, type Mix } from '../life';
import { PARK } from './landmarks/citypark/plan';
import { ASMAI } from './landmarks/asmai/plan';
import { off } from '../../world/valley/byhand';
import Z from './zones.json';
import { CROWD, PORTERS } from './landmarks/bazaars/plan';
import { COMMONS } from './landmarks/hozori/plan';
import { squares, strips } from './squares';
type Hours = [number, number][];
export const TRADE: Hours = [[0, 0.02], [4.5, 0.04], [6, 0.25], [7.5, 0.6], [9, 0.95], [11, 1], [13, 0.85], [16, 1], [17.5, 0.9], [19, 0.6], [20.5, 0.36], [22, 0.08], [24, 0.02]];
/** Shahr-e Naw lives in the evening, with its restaurants, ice cream and clothes shops. Nobody has counted it: an estimate for a mild night */ const EVENING: Hours = [[0, 0.03], [4.5, 0.03], [6, 0.18], [7.5, 0.45], [9, 0.75], [11, 0.9], [13, 0.85], [16, 0.95], [18, 1.05], [20, 1], [21.3, 0.75], [22.5, 0.25], [24, 0.05]];
const HOMES: Hours = [[0, 0.02], [4.5, 0.08], [6, 0.5], [7.5, 0.95], [9, 0.65], [12, 0.75], [14, 0.6], [16.5, 1], [18.5, 0.85], [20, 0.35], [22, 0.06], [24, 0.02]];
const OFFICE: Hours = [[0, 0.03], [6, 0.2], [7.5, 1], [9, 0.7], [12.5, 0.9], [14, 0.6], [16, 1], [17.5, 0.5], [20, 0.12], [24, 0.03]];
/** people at the best hour within 95 m, 0..1 town, hours, share of motorbikes and bicycles in the traffic */
const KIND: Record<string, [people: number, town: number, hours: Hours, bikes: number]> = {
  BAZAAR: [74, 1, TRADE, 0.26],
  NAW: [52, 0.75, EVENING, 0.1],
  OLD: [34, 0.6, TRADE, 0.28],
  PANEL: [18, 0.25, HOMES, 0.14],
  INFORMAL: [16, 0.2, HOMES, 0.2],
  PLANNED: [12, 0.15, HOMES, 0.17],
  HILL: [10, 0.1, HOMES, 0.3],
  CAMPUS: [26, 0.15, OFFICE, 0.15],
  DIPLO: [7, 0.05, OFFICE, 0.08],
  GOV: [6, 0.05, OFFICE, 0.09],
  GREEN: [6, 0.1, HOMES, 0.17],
  MIL: [2, 0, OFFICE, 0.12],
  OPEN: [3, 0, HOMES, 0.17],
};
const OPEN = KIND.OPEN,
  keys = Z.keys as Record<string, string>;
export const zone = (x: number, z: number) => keys[Z.rows[Math.floor((z - Z.z0) / Z.cell)]?.[Math.floor((x - Z.x0) / Z.cell)]] ?? 'OPEN';
/** One value of the quarters round a place, so that nothing jumps at their borders. */
const around = (x: number, z: number, f: (k: (typeof KIND)[string]) => number) => {
  let s = 0;
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) s += f(KIND[zone(x + a * Z.cell, z + b * Z.cell)] ?? OPEN);
  return s / 9;
};
const CARS: Hours = [[0, 0.1], [4, 0.1], [5.5, 0.35], [6.5, 0.8], [7.5, 1.2], [8.5, 1.15], [10.5, 1.1], [12.5, 0.85], [13.5, 0.82], [14.5, 0.9], [16.5, 1.08], [17.5, 1.06], [18.5, 1], [19.5, 0.9], [20.5, 0.78], [21.5, 0.55], [22.5, 0.3], [23.5, 0.15], [24, 0.1]];
/** more people on a square */ const MEET = 34,
  /** and along a crowded street */ ALONG = 44,
  by = (L: typeof squares, x: number, z: number, fade: number) => L.reduce((m, s) => Math.max(m, 1 - Math.max(0, Math.hypot(s.x - x, s.z - z) - s.r) / fade), 0),
  near = (x: number, z: number) => Math.max(by(squares, x, z, 60), (ALONG / MEET) * by(strips, x, z, 40));
const STREET = { full: [16, 0.6], road: [7, 0.32], quiet: [0, 0] } as const;
/** more on the field of Hozori and in its market */ const GROUND = 40,
  /** and among the money changers */ MONEY = 26;
/** City Park is open from nine, and fullest before and after sunset: a guess, press photos only show it well visited */ const RIDES: Hours = [[0, 0], [8.8, 0], [9.5, 0.35], [12, 0.6], [15, 0.8], [17, 1], [20, 1], [21.3, 0.75], [22.5, 0.3], [23, 0.05], [24, 0]];
const STATIONS = ASMAI.filter((o) => o.walk);
const life: Life = {
  people(x, z, h, crowd, friday) {
    const [more] = STREET[level(x, z)],
      fun = Math.max(0, 1 - off(PARK, x, z) / 45);
    return Math.max(
      84 * fun * curve(RIDES, h) * (friday ? 1.15 : 0.95),
      /* hardly anybody is up at the transmitters on the photos */ (STATIONS.some((o) => off(o.p, x, z) < 60) ? 0.3 : 1) *
      around(x, z, ([n, , c]) => n * curve(c, h) * (c === TRADE || c === EVENING ? crowd : c === OFFICE && friday ? 0.3 : 1)) + (more + MEET * near(x, z)) * around(x, z, (k) => curve(k[2] === EVENING ? EVENING : TRADE, h)) * (0.4 + 0.6 * crowd) +
      GROUND * Math.max(0, 1 - off(COMMONS.p, x, z) / 60) * curve(HOMES, h) +
      MONEY * Math.max(0, 1 - off(CROWD.p, x, z) / 30) * curve(TRADE, h)
    );
  },
  town: (x, z) => Math.max(STREET[level(x, z)][1], around(x, z, (k) => k[1])),
  mix(x, z, h) {
    const bikes = around(x, z, (k) => k[3]),
      day = h > 6 && h < 21,
      centre = around(x, z, (k) => (k[2] === HOMES ? 0 : 1)),
      /* lorries come into the city at night */ truck = day ? 0.045 * (1 - 0.8 * centre) : 0.2 * (1 - 0.4 * centre),
      rest = 1 - bikes - truck,
      /* the survey counted the whole city. Where people trade, the videos show more taxis among the cars: how many more is a guess. The survey's three-wheelers (2.5 %) are left out: Kabul has none (City.zarangless) */ trade = around(x, z, (k) => k[1]);
    /* the survey's shares without two wheels and lorries: cars and jeeps, taxis, small buses */ return [
      ['motorbike', bikes],
      ['truck', truck],
      ['corolla', rest * (0.675 - 0.22 * trade)],
      ['hilux', rest * 0.115],
      ['taxi', rest * (0.095 + 0.22 * trade)],
      ['van', rest * 0.115],
    ] satisfies Mix;
  },
  cars: (h) => curve(CARS, h),
  most: 25,
  squares,
  strips,
  commons: [COMMONS, CROWD, PORTERS],
  parked: [
    ['corolla', 0.44],
    ['motorbike', 0.2],
    ['hilux', 0.1],
    ['van', 0.07],
    ['taxi', 0.12],
  ],
  /* the videos of 2026 show many light blue saloons and estates among the white, silver, maroon and green: the usual paints and three faded blues. How many is a guess */ paint: {
    corolla: [0xd9d6cc, 0xc9c5b8, 0x9a9da0, 0x5c6066, 0x7d1f1d, 0x24324a, 0x8d8468, 0x3c4a3e, 0xe4e0d4, 0x6aa6d6, 0x7db8e0, 0x5a96c8],
    wagon: [0xe6e3da, 0xd9d3c0, 0x8f8a72, 0x5a6b7c, 0x7a3a28, 0x4a5744, 0x6aa6d6, 0x7db8e0],
  },
};
export default life;
