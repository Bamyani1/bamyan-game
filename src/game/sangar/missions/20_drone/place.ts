/** Their drone in numbers of the real map: three open yards near Kote Sangi, the way through the gap at Deh Mazang, the two places to land, and the ways out of the city. The ground, the streets, the gap, Chaman-e Hozori and the lake are real; that the Dark Army keeps its van in one of these yards is invented. */
export type P2 = [x: number, z: number];
export interface At {
  x: number;
  z: number;
  yaw: number;
  y?: number;
}
export interface Yard extends At {
  /** Sohrab's truck in the street, where it begins */ truck: At;
}
/** Middle of each yard; `yaw` is the way out through its gate. Found on the map: flat, without a house, beside a street. */
export const YARDS: Yard[] = [
  { x: -1588, z: 888, yaw: Math.PI, truck: { x: -1604, z: 827.5, yaw: 0.53 } },
  { x: -1335, z: 120, yaw: -0.7, truck: { x: -1322, z: 188, yaw: -2.47 } },
  { x: -1004, z: 122, yaw: -2.1, truck: { x: -1040, z: 62, yaw: 0.15 } },
];
/** Half the yard from the middle to the gate, and to its sides, m. */
export const DEEP = 16,
  WIDE = 19,
  /** the gate, and the loose sheet at the back: metres to the left of the middle, and how wide */ GATE = { l: 0, w: 6 },
  HOLE = { l: 9, w: 1.9 };
/** `f` metres towards the gate and `l` metres to the left of it. */
export const inYard = (y: At, f: number, l: number): P2 => [y.x + Math.sin(y.yaw) * f + Math.cos(y.yaw) * l, y.z + Math.cos(y.yaw) * f - Math.sin(y.yaw) * l];
/** What stands where: [f, l, turned against the gate's direction]. */
export const STANDS = {
  van: [-6, -9, 0.5] as const,
  mast: [-12, -14.5, 0] as const,
  dish: [-11, -9.5, 0.4] as const,
  power: [-13, 2, 0.2] as const,
  rack: [-2, 15, Math.PI / 2] as const,
  cloth: [-3, 6, 0] as const,
  lamp: [0.5, 1.5, 0] as const,
  bags: [
    [12.5, 6.2, 0],
    [12.5, -6.2, 0],
  ] as const,
};
/** Where she flies: from the west of the city through the gap to the landing place. */
export type Land = 'field' | 'lake';
export const FROM = { x: 250, z: 1080, yaw: 1.45, high: 165 };
const WEST: P2[] = [
  [250, 1080],
  [1100, 1230],
  [1950, 1500],
  [2650, 1450],
  [3574, 1212],
];
export const PATH: Record<Land, P2[]> = {
  field: [...WEST, [4190, 1000], [4900, 940], [5500, 900]],
  lake: [...WEST, [4300, 1060], [5250, 1230], [5800, 1850], [5760, 2450]],
};
/** Signs in the air on the way, [x, z, metres over the ground]. */
export const SIGNS: Record<Land, [number, number, number][]> = {
  field: [
    [1950, 1500, 60],
    [3574, 1212, 60],
    [4900, 940, 60],
  ],
  lake: [
    [1950, 1500, 60],
    [3574, 1212, 60],
    [5250, 1230, 60],
  ],
};
export interface Guns {
  both: P2[];
  /** the whole city knows of it */ loud: P2[];
}
/** Gun pickups on the roads under the way; each goes to the nearest road that is wide enough. */
export const FLAK: Record<Land, Guns> = {
  field: {
    both: [
      [1000, 1120],
      [1560, 1420],
      [2260, 1560],
      [2960, 1310],
      [3760, 1020],
      [4560, 1120],
    ],
    loud: [
      [1300, 1080],
      [2600, 1360],
      [4200, 860],
    ],
  },
  lake: {
    both: [
      [1000, 1120],
      [1560, 1420],
      [2260, 1560],
      [2960, 1310],
      [3760, 1020],
      [4700, 1300],
    ],
    loud: [
      [1300, 1080],
      [2600, 1360],
      [5400, 1450],
    ],
  },
};
export interface Field {
  /** both ends of the middle line, m */ a: P2;
  b: P2;
  /** half its width */ half: number;
  /** how far from its middle a drone on its wheels still counts as theirs */ near: number;
  /** a crash as near as this leaves the camera to fetch */ wreck: number;
  /** in the air before it: where the step begins */ start: { x: number; z: number; yaw: number; high: number };
  /** where their men come from, and where their pickup stops */ foes: P2[];
  pickup: P2;
  /** seconds until the first of them are there, and the pickup */ soon: [number, number];
  /** the way of the two pickups that hunt her, and where on it they are first seen */ hunt: P2[];
  rise: P2;
  /** her own way leads by that place: they come once she is past it */ pass?: boolean;
  /** the street she has to reach first: the nearest one on the map lies behind walls */ road?: P2;
  out: P2;
}
/** Chaman-e Hozori: the free strip of 450 by 25 m. The north-east shore of Kol-e Hashmat Khan: 238 m of open field between yard walls, the nearest 7 m from its middle line, the water 55 m before its south end, a street across it. Read off the map. */
export const FIELDS: Record<Land, Field> = {
  field: {
    a: [5795.1, 713.7],
    b: [5974.9, 1126.3],
    half: 12.5,
    near: 290,
    wreck: 420,
    start: { x: 4980, z: 930, yaw: 1.6, high: 85 },
    foes: [
      [5725, 985],
      [5742, 1040],
      [5960, 800],
    ],
    pickup: [5690, 980],
    soon: [14, 48],
    hunt: [
      [5700, 1290],
      [6080, -387],
    ],
    rise: [5790, 1322],
    out: [5990, -319],
  },
  lake: {
    a: [5898.3, 2538.2],
    b: [5803.1, 2320.2],
    half: 7,
    near: 170,
    wreck: 300,
    start: { x: 5640, z: 1620, yaw: 0.3, high: 90 },
    foes: [
      [5948, 2462],
      [5952, 2440],
      [5935, 2478],
    ],
    pickup: [5930, 2474],
    soon: [55, 85],
    hunt: [
      [5722, 2266],
      [5691, 2298],
    ],
    rise: [5705, 2284],
    pass: true,
    road: [5858, 2496],
    out: [5980, 1734],
  },
};
/** `s` metres along the strip from its first end, `l` metres to the left. */
export const onStrip = (k: Land, s: number, l = 0): At => {
  const { a, b } = FIELDS[k],
    n = Math.hypot(b[0] - a[0], b[1] - a[1]),
    x = (b[0] - a[0]) / n,
    z = (b[1] - a[1]) / n;
  return { x: a[0] + x * s + z * l, z: a[1] + z * s - x * l, yaw: Math.atan2(x, z) };
};
export const LONG = (k: Land) => Math.hypot(FIELDS[k].b[0] - FIELDS[k].a[0], FIELDS[k].b[1] - FIELDS[k].a[1]);
export const MID = (k: Land): P2 => [(FIELDS[k].a[0] + FIELDS[k].b[0]) / 2, (FIELDS[k].a[1] + FIELDS[k].b[1]) / 2];
/** Metres from a place to a line of points. */
export function off(line: P2[], x: number, z: number) {
  let d = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      dx = line[i][0] - ax,
      dz = line[i][1] - az,
      k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(ax + dx * k - x, az + dz * k - z));
  }
  return d;
}
