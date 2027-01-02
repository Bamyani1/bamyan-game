import type { Site } from '../../lights';
import type { Way } from './words';
/** Bala Hissar as numbers of the real map (metres, x east, z south). The yard is the wedge inside the east gate, between the north wall and the inner wall; the track from the hilltop runs through it and out of the gate, then north down the hill. The store, the trucks, the cellar and the tanker are invented and stand on ground that was probed to be free. */
export type P2 = [x: number, z: number];
export interface At {
  x: number;
  z: number;
  yaw: number;
}
/** one metre along the north wall to the east, and one from it into the yard */ const ALONG: P2 = [0.957, -0.288],
  IN: P2 = [0.288, 0.957];
/** `a` metres along the north wall from the store's middle, `i` metres into the yard from the wall's middle line. */
export const by = (a: number, i: number): P2 => [5520 + ALONG[0] * a + IN[0] * i, 1909.5 + ALONG[1] * a + IN[1] * i];
export const EASTWARD = Math.atan2(ALONG[0], ALONG[1]),
  TO_WALL = Math.atan2(-IN[0], -IN[1]);
/** Where it begins: the end of the road at the north foot of the hill, looking up at the wall. */
export const START: At = { x: 5373, z: 1879, yaw: 0.85 };
export const PICK: Record<Way, P2> = { tunnel: [5379.3, 1880.4], wall: [5378.5, 1882.4], tanker: [5377.1, 1884.1] };
/** The builders' hut at the foot, the man who keeps it, and the hatch beside the empty house. */
export const CAMP: P2 = [5424, 1872],
  CAMP_MAN: At = { x: 5421.5, z: 1875, yaw: 0.4 },
  PICKS: P2 = [5425.6, 1870.6],
  HATCH: P2 = [5400, 1884];
/** Under the ground: the cellar of the empty house, the old drain, and the cellar under the north wall. */
export const ROOMS = {
  cellar: { x: 5400, z: 1886, yaw: 0.75 },
  under: { x: 5455, z: 1944, yaw: 0.75 },
};
/** Where she comes up: behind the western light, in the shadow of the wall. */
export const UP: At = { x: 5452, z: 1950, yaw: 1.4 };
/** The low north end of the west wall, and the place inside it. The track to the yard begins on the hilltop behind. */
export const FOOT_WEST: P2 = [5338, 2022],
  BREACH: P2 = [5340, 2034],
  TRACK: P2 = [5440, 1989];
/** The water tanker on the road east of the fort, its driver, and where it stops in the yard. */
export const TANKER: At = { x: 5628, z: 1860, yaw: 0 },
  TANKER_START: At = { x: 5627.5, z: 1838, yaw: 0 },
  DRIVER: At = { x: 5630.6, z: 1864.5, yaw: 0 },
  TANKER_IN: At = { x: 5504, z: 1973.5, yaw: -1.13 },
  OUT: At = { x: 5503, z: 1977.5, yaw: -1.3 };
/** The store under the arches of the north wall, and the fort's two trucks beside it, noses to the gate. */
export const STORE = by(0, 8),
  CRATES: P2[] = [by(-7, 7.6), by(-5.4, 7.6), by(-3.8, 7.6), by(-2.2, 7.6), by(1.5, 7.4), by(3.1, 7.4), by(4.7, 7.4), by(6.3, 7.4)],
  TRUCKS: At[] = [
    { x: by(4, 17)[0], z: by(4, 17)[1], yaw: EASTWARD },
    { x: by(-9, 20)[0], z: by(-9, 20)[1], yaw: EASTWARD },
  ];
/** The two searchlights: one south of the gate that sweeps the middle of the yard, one in the west that looks along the north wall. */
export const LIGHTS: Site[] = [
  { id: 'light_gate', name: ['Searchlight'], x: 5538, z: 1961, yaw: -1.9, base: -2, swing: 0.5, round: 15, away: 5, reach: 34 },
  { id: 'light_west', name: ['Searchlight'], x: 5470, z: 1941, yaw: 1.86, base: 1.6, swing: 0.4, round: 13, away: 5, reach: 42 },
];
export interface Round {
  at: { x: number; z: number; wait?: number; yaw?: number }[];
}
/** Five men on their rounds, the first of them at the store; then the two at the gate. */
export const ROUNDS: Round[] = [
  {
    at: [
      { x: by(-6, 11.5)[0], z: by(-6, 11.5)[1], wait: 12 },
      { x: by(6, 11.5)[0], z: by(6, 11.5)[1], wait: 12 },
    ],
  },
  {
    at: [
      { x: 5446, z: 1992, wait: 10 },
      { x: 5476, z: 1986, wait: 10 },
    ],
  },
  {
    at: [
      { x: 5469, z: 1962, wait: 8 },
      { x: 5469, z: 1986, wait: 8 },
    ],
  },
  {
    at: [
      { x: 5500, z: 1964, wait: 10 },
      { x: 5526, z: 1960, wait: 10 },
    ],
  },
  { at: [{ x: 5541.5, z: 1957.5, yaw: -1.8, wait: 30 }] },
  { at: [{ x: 5550, z: 1951.6, yaw: -1.57, wait: 30 }] },
  { at: [{ x: 5550, z: 1958.6, yaw: -1.57, wait: 30 }] },
];
/** Out of the barracks in the north-east ward, when the alarm is up. */
export const DOORS: P2[] = [
  [5572, 1932],
  [5568, 1926],
  [5576, 1938],
];
/** The gate in the east wall: the bar across it, sandbags beside it, and the road outside. */
export const GATE: P2 = [5554.5, 1955],
  BAR: At = { x: 5553.5, z: 1955.2, yaw: Math.PI / 2 },
  BAGS: { at: P2; yaw: number; n: number }[] = [
    { at: [5549.5, 1948.8], yaw: 1.57, n: 4 },
    { at: [5549.5, 1961.8], yaw: 1.57, n: 4 },
  ],
  OUTSIDE: P2 = [5590, 1955],
  ROAD: At[] = [
    { x: 5584, z: 1955, yaw: Math.PI / 2 },
    { x: 5569, z: 1955.5, yaw: Math.PI / 2 },
  ];
/** Where the track from the fort meets the big road to the north, 600 m on: there their patrol stands, and from there its way is hers. */
export const HUNT: [number, number][] = [
  [5934, 1659],
  [4108, 1000],
];
/** Mandawi: where the lane to the bazaar leaves the road, and where the porters stand. The bazaar's own lanes are closed to cars. */
export const MANDAWI: P2 = [4108, 1000],
  PORTERS: At[] = [
    { x: 4112, z: 991, yaw: -0.35 },
    { x: 4115.5, z: 993.5, yaw: -0.85 },
    { x: 4109, z: 988.5, yaw: 0 },
    { x: 4118, z: 990, yaw: -0.8 },
  ];
/** The shore of the lake behind the fort: the shells stand on the flat ground by the water, the firing box up on the road. The nearest wall of the fortress is 160 m away. */
export const SHORE = {
  truck: { x: 5450, z: 2279, yaw: Math.PI / 2 } as At,
  hero: { x: 5446, z: 2244, yaw: 0 } as At,
  box: [5449.5, 2246.5] as P2,
};
