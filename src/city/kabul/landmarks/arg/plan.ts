/** The Arg of Kabul: where its walls, towers and gates stand, in the city's metres. Lines and circles are those of the open map (ways 1337110271, 570273634, 93807814, 1494767316, 1494767346); heights are measured on two photos of 2013 and checked by their shadows on the satellite picture of October 2022 (within a metre or so). Gardens, paving and trees are read off that picture (Satellogic EarthView) and the canopy heights of Meta and WRI, both CC BY 4.0. Pure: the city's list and the worker use it. */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Rise, Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import GROWN from './trees.json';
/** Straight walls against the clock, first point and last; ground at both ends. */
export const WALLS: { id: 'north' | 'west' | 'south' | 'east'; a: P; b: P; g: [number, number] }[] = [
  { id: 'north', a: [4522.1, -53.8], b: [4427.3, -102.8], g: [8, 9.3] },
  { id: 'north', a: [4410.8, -112], b: [4319, -159.6], g: [9.7, 9.6] },
  { id: 'west', a: [4291.9, -150], b: [4244.9, -63.5], g: [9.4, 9.9] },
  { id: 'west', a: [4229.2, -35.4], b: [4179.9, 51], g: [9.8, 9.3] },
  { id: 'south', a: [4188.1, 81], b: [4277.7, 128.9], g: [9.7, 10.4] },
  { id: 'south', a: [4305.6, 143.4], b: [4391.1, 188.5], g: [10.3, 10] },
  { id: 'east', a: [4419.1, 183.5], b: [4465.5, 97.8], g: [9.6, 8.9] },
  { id: 'east', a: [4485.9, 61.7], b: [4530.8, -21.8], g: [9.1, 8.1] },
];
/** Round towers on a paved bank. bare: the old entrances in the south and west wall have lost their roofs. */
export const TOWERS: { id: 'north' | 'west' | 'south' | 'east'; c: P; g: number; bare?: boolean }[] = [
  { id: 'north', c: [4530.3, -38.9], g: 8 },
  { id: 'west', c: [4302.4, -163.4], g: 9.2 },
  { id: 'west', c: [4177.3, 67.8], g: 9.3 },
  { id: 'south', c: [4406.8, 195.3], g: 9.8 },
  { id: 'south', c: [4294.7, 130.1], g: 10.3, bare: true },
  /* a ruin on the pictures of 2022 */ { id: 'west', c: [4239, -48.4], g: 9.7, bare: true },
];
/** Plain round bastions as high as the wall: middle, and the ends of their arcs. */
export const BASTIONS: { id: 'north'; c: P; r: number; a: P; b: P; g: number }[] = [
  { id: 'north', c: [4419.2, -107.6], r: 9.5, a: [4427.3, -102.8], b: [4410.8, -112], g: 9.4 },
];
export const FOOT = 17.1,
  DRUM = 9,
  THICK = 1.8;
/** A gate's own axes: s to the right as seen from outside, d out of the gate. */
export interface Axes {
  c: P;
  u: P;
  n: P;
}
const axes = (x: number, z: number): Axes => ({ c: [x, z], u: [0.492, -0.8706], n: [0.8706, 0.492] });
export const GATE = axes(4470.3, 75.75),
  OUTER = axes(4549.9, 118.4);
export const at = (A: Axes, s: number, d: number): P => [A.c[0] + A.u[0] * s + A.n[0] * d, A.c[1] + A.u[1] * s + A.n[1] * d];
/** The round fronts beside the clock tower: middle (s, d) and radius. */
export const LOBE = { s: 13, d: 0, r: 10.3 };
const poly = (A: Axes, l: P[]) => l.flatMap(([s, d]) => at(A, s, d));
const disc = ([x, z]: P, r: number) =>
  Array.from({ length: 24 }, (_, i) => [x + Math.sin((i * Math.PI) / 12) * r, z + Math.cos((i * Math.PI) / 12) * r]).flat();
/** What the map's own houses and walls have to leave free. */
export const ARG: ByHand[] = [
  ...WALLS.map(({ a, b }, i) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      x = (b[0] - a[0]) / l,
      z = (b[1] - a[1]) / l,
      q = (p: P, e: number) => [p[0] - z * e, p[1] + x * e];
    return { id: `arg_wall_${i}`, p: [...q(a, 0.5), ...q(b, 0.5), ...q(b, -THICK - 0.1), ...q(a, -THICK - 0.1)] };
  }),
  ...TOWERS.map((t, i) => ({ id: `arg_tower_${i}`, p: disc(t.c, FOOT + (t.bare ? 2.4 : 0.3)) })),
  /* the outer side only: houses stand against the inner one */
  ...BASTIONS.map((t, i) => {
    const l = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]),
      x = (t.b[0] - t.a[0]) / l,
      z = (t.b[1] - t.a[1]) / l,
      arc = Array.from({ length: 13 }, (_, q) => {
        const g = (Math.PI * q) / 12;
        return [t.c[0] - (x * Math.cos(g) + z * Math.sin(g)) * (t.r + 0.4), t.c[1] - (z * Math.cos(g) - x * Math.sin(g)) * (t.r + 0.4)];
      });
    return { id: `arg_bastion_${i}`, p: arc.flat() };
  }),
  {
    id: 'arg_gate',
    p: poly(GATE, [
      [-24.3, -26],
      [22.8, -26],
      [23.4, 3],
      [19.5, 8.5],
      [13, 11],
      [6, 9],
      [-6, 9],
      [-13, 11],
      [-19.5, 8.5],
      [-23.9, 3],
    ]),
  },
  {
    id: 'arg_outer_north',
    p: poly(OUTER, [
      [6.4, -4.8],
      [16, -4.8],
      [36.3, -3],
      [36.3, 22.8],
      [26.4, 22.8],
      [26.4, 6.6],
      [6.4, 6.2],
    ]),
  },
  /* the open map has one more house here; the pictures of 2013 and 2022 show grass */
  {
    id: 'arg_outer_lawn',
    walk: true,
    p: poly(OUTER, [
      [36.4, -11],
      [43.5, -11],
      [43.5, 14.5],
      [36.4, 14.5],
    ]),
  },
  {
    id: 'arg_outer_south',
    p: poly(OUTER, [
      [-6.4, 6.2],
      [-27.6, 5],
      [-27.6, 19.2],
      [-36.6, 19.2],
      [-36.6, -7.4],
      [-27, -7.4],
      [-14.5, -4.9],
      [-6.4, -4.9],
    ]),
  },
];
/** The two gardens before the gate and the way between them, in the outer gate's own axes: read off the satellite picture of 2022 (Satellogic EarthView, 1 m, CC BY 4.0). Their ground is made even; the height map holds the crowns of the trees. */
export const GARDEN: Rise = {
  at: OUTER.c,
  way: OUTER.u,
  y: [-119, 9.65, -60, 9.5, -25, 9.05, -6, 8.95, 6, 9, 22, 9.1, 60, 8.65, 90, 8.15, 122, 8],
};
const quad = (s0: number, s1: number, d0: number, d1: number): P[] => [
    [s0, d0],
    [s1, d0],
    [s1, d1],
    [s0, d1],
  ],
  lay = (s: 'tar' | 'slab', ...l: P[][]) => l.map((q) => ({ s, p: poly(OUTER, q) }));
/** Hedges round the lawns, open where a path begins: s from and to, d from and to. */
export const HEDGES: [number, number, number, number][] = [
  [-105.5, -64, -25.3, -24.6],
  [-105.5, -64, -75.6, -74.9],
  [-59.5, -19.5, -25.3, -24.6],
  [-59.5, -19.5, -75.6, -74.9],
  [-105.6, -104.9, -74, -50.6],
  [-105.6, -104.9, -46.2, -26],
  [107.6, 108.3, -67.6, -39.5],
  [107.6, 108.3, -24.5, 3.5],
  [44, 108, -72.3, -71.7],
];
/** The upper part of the square before the outer gate. */
const SQUARE: P[] = [
  [-34, 56],
  [-33, 44],
  [-30, 29],
  [-18, 17],
  [-6, 8],
  [6, 8],
  [17, 13],
  [25, 28],
  [30, 44],
  [30, 56],
];
/** Streets round it that the open map does not call paved: a street that lies in one of these for the most part gets tar. */
const TARRED: P[][] = [
  quad(-42, -28, 40, 142),
  quad(-2, 30, 90, 178),
  quad(-5, 165, 38, 52),
  quad(112, 165, 44, 176),
  quad(152, 182, -522, 26),
  quad(158, 312, -45, 2),
];
export const YARDS: Yard[] = [
  {
    p: poly(OUTER, [
      [-119, -84],
      [112, -84],
      [121, -78],
      [121.5, 4.5],
      [46, 4.5],
      [37.4, -4.5],
      [6, -5],
      [6, 8],
      [-6, 8],
      [-6, -6],
      [-26, -8],
      [-119, -12],
    ]),
    roads: 'gone',
    lawn: true,
    rise: GARDEN,
    lay: [
      ...lay(
        'tar',
        quad(-10.6, 7, -76, 7.9),
        quad(-24, 24, -84, -72.5),
        quad(-119, -24, -84, -76.8),
        quad(-118, -109, -76.8, -18.5),
        quad(-109, -10.6, -23.5, -18.7),
      ),
      ...lay(
        'slab',
        quad(24, 112, -84, -78.2),
        quad(17.6, 19.9, -72.5, -11),
        quad(35, 109, -71, -68.6),
        quad(39, 42.4, -68.6, -42),
        quad(51, 109, -34, -29.6),
        [
          [109, -78.2],
          [112, -84],
          [121, -78],
          [121, 4],
          [109, 4],
        ],
        quad(-109, -106.6, -76.8, -23.5),
        quad(-63, -60.4, -76.8, -23.5),
        quad(-106.6, -18, -49.6, -47.2),
        quad(-18.4, -14.4, -18.7, -8),
      ),
    ],
    /* hedges, the strip in the avenue, its rows of bushes, the white block */ shut: [
      ...HEDGES,
      [-3, 0.4, -62, -14],
      [11.8, 13, -70, -10],
      [-14.2, -13, -70, -28],
      [-66.4, -56.6, -51.2, -44.2],
    ].map(([a, b, c, d]) => poly(OUTER, quad(a, b, c, d))),
    trees: GROWN.trees,
  },
  {
    /* the way from the north tower to the street */ p: poly(OUTER, [
      [121, -78],
      [142, -82],
      [163, -91],
      [160, -58],
      [142, -65],
      [121, -69],
    ]),
    roads: 'gone',
    lay: lay(
      'slab',
      [
        [121, -78],
        [142, -82],
        [142, -65],
        [121, -69],
      ],
      [
        [142, -82],
        [163, -91],
        [160, -58],
        [142, -65],
      ],
    ),
  },
  {
    /* the square before the outer gate, and where the streets leave it */ p: poly(OUTER, [
      ...SQUARE,
      [29, 70],
      [26, 75],
      [27, 96],
      [20, 96],
      [16, 75],
      [-27, 75],
      [-30, 94],
      [-39, 94],
      [-36, 75],
    ]),
    roads: 'gone',
    lay: lay(
      'tar',
      SQUARE,
      [
        [30, 56],
        [29, 70],
        [26, 75],
        [-36, 75],
        [-34, 56],
      ],
      [
        [-36, 75],
        [-27, 75],
        [-30, 94],
        [-39, 94],
      ],
      [
        [16, 75],
        [26, 75],
        [27, 96],
        [20, 96],
      ],
    ),
    /* open where a street comes in */ kerbs: [
      [-6, 8.2, -18, 17, -30, 29],
      [6, 8.2, 17, 13, 25, 28, 29, 40.5],
      [30, 48, 30, 56, 29, 70, 26, 75, 27, 96],
      [-34, 51.5, -34, 56, -36, 75, -39, 94],
      [-30, 94, -27, 75, 16, 75, 20, 96],
    ].map((l) =>
      poly(
        OUTER,
        Array.from({ length: l.length / 2 }, (_, q): P => [l[q * 2], l[q * 2 + 1]]),
      ),
    ),
  },
  /* the grass between the wings and the square, and the green south of it */
  ...(
    [
      [
        [-27, 5.5],
        [-6, 5.5],
        [-6, 8],
        [-18, 17],
        [-30, 29],
        [-29, 21],
        [-27, 20],
      ],
      [
        [6, 5.5],
        [27, 5.5],
        [27, 23],
        [36, 24],
        [30, 44],
        [25, 28],
        [17, 13],
        [6, 8],
      ],
      [
        [-27, 75],
        [16, 75],
        [20, 96],
        [-30, 94],
      ],
    ] as P[][]
  ).map((l) => ({ p: poly(OUTER, l), lawn: true, trees: [] })),
  {
    /* the trees along the front of the south wing */ p: poly(OUTER, [
      [-38, 22],
      [-34, 30],
      [-36, 66],
      [-105, 66],
      [-105, 12],
      [-60, 12],
      [-40, 17],
    ]),
    trees: [],
  },
  /* tar on the photos of 2013 and the picture of 2022 */
  ...TARRED.map((l) => ({ p: poly(OUTER, l), roads: 'tar' as const })),
  {
    /* inside the walls; its drives are those of the open map */ p: [
      4522.1, -53.8, 4302, -162, 4177, 67.8, 4406.8, 195.3, 4465.5, 97.8, 4456, 61.3, 4485.9, 61.7,
    ],
    roads: 'paved',
    lawn: true,
    lay: [{ s: 'slab', p: [4431.7, -40, 4473.3, -16.7, 4453.3, 11.7, 4416, -10] }],
    trees: [],
  },
  {
    /* the double row of old trees east of the garden */ p: poly(OUTER, [
      [46, 4.5],
      [95, 4.5],
      [95, 26],
      [175, 26],
      [175, 62],
      [31, 62],
      [31, 44],
      [37, 24],
      [38, 4.5],
    ]),
    lawn: true,
    trees: [],
  },
];
/** Dark pines: x, y, z, height. */
export const PINES = Array.from(
  { length: GROWN.pines.length / 4 },
  (_, i) => (GROWN.pines as number[]).slice(i * 4, i * 4 + 4) as [number, number, number, number],
);
