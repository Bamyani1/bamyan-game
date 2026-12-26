import type { Blaze } from '../../../../world/fire';
import type { Pair } from '../../../../core/read';
import type { Runner } from '../../pieces/panic';
/** Every place of this night, on the real map of Bamyan: metres east and south of the middle of the valley. */
type P2 = [x: number, z: number];
/** Out through the gate of the yard, round its wall, to the edge of the fields. */
export const GATEWAY = { x: -643.5, z: -583.4 },
  CORNER = { x: -626.5, z: -582 },
  EDGE = { x: -622, z: -503 },
  RIDGE = { x: -560, z: -420 };
/** West of the main road, behind the houses there, the corner from which he sees the road, and where he comes out beyond it. */
export const WEST = { x: -362, z: -196, yaw: 1.0 },
  NOOK = { x: -317, z: -163.3 };
/** Behind the big house and out to the river road: its yard is closed on every side. */
export const DETOUR = [
  { x: -274, z: -164.5 },
  { x: -245.5, z: -157.3 },
  { x: -226, z: -143 },
  { x: -226.5, z: -135 },
];
/** On the track above the river, from where he sees the bridge, the far bank, and a gap between the shop houses. */
export const BANK = { x: -246.5, z: -129.5, yaw: 0.2 },
  SHORE = { x: -213, z: -112.5 },
  GAP = { x: -199.8, z: -112.8 },
  ROADSIDE = { x: -197.5, z: -108.5 };
/** The pickup with the lamp on the west bridge. It looks along the river. */
export const LAMP = { id: 'bridge', name: ['Bridge light', 'چراغ پل'] as Pair, x: -262, z: -85.5, yaw: 0.9, base: 2.42, swing: 0.62, round: 13, reach: 46 };
/** Where Gorgak barks. */
export const BARK: P2 = [-280, -107];
/** Guards on foot: their rounds. */
export const ROUNDS: P2[][] = [
  [
    [-275, -98],
    [-268, -95],
  ],
  [
    [-256, -86],
    [-248, -80],
  ],
];
/** Before the burning house, where the roof beam came down on Kaka Qurban: his head to the road. */
export const KAKA_AT = { x: -125.9, z: -155.4, yaw: -0.98 },
  LANE = { x: -53, z: -187.5, yaw: 0.4 };
/** From the bank through the gap to the road, along it, past the burning cart, to him. */
export const ALONG = [GAP, ROADSIDE, { x: -168, z: -121 }, { x: -138, z: -143.5 }, KAKA_AT];
/** A hand cart left in the middle of the road: the small fire there burns on it. */
export const CART = { x: -140.5, z: -139.5, yaw: 2.17 };
/** Clean cloth to bind a wound with, in the lane: before the second cover, where the men can see him. */
export const CLOTH = [{ x: -51.4, z: -177.2, yaw: 0.9 }];
/** The side of Latif's house on the lane beside the guest house; their truck before it, its nose to the bazaar; where they knock him down, and where he sits with Latif afterwards. */
export const DOOR = { x: -44, z: -157.4, yaw: 1.57 },
  TRUCK = { x: -42.8, z: -165, yaw: -2.85 },
  DOWN = { x: -41.3, z: -152.5 },
  SAT = { x: -42, z: -158.4 };
export const MEN: { x: number; z: number; yaw: number }[] = [
  { x: -43.4, z: -159.9, yaw: 0.25 },
  { x: -40.4, z: -155.8, yaw: 0.9 },
];
/** One more walks the way round the guest house, where one would like to come from behind. */
export const WAY = [
    { x: -72.5, z: -176, wait: 5, yaw: 2.6 },
    { x: -66, z: -160.5, wait: 4, yaw: 1.2 },
  ],
  /** Two who are still busy in the street. */ STREET_MEN = [
    { x: -93, z: -174, yaw: -1.1 },
    { x: -96, z: -168, yaw: 0.6 },
  ];
/** The column comes down the main road, over the bridge and into the bazaar. */
export const COLUMN: P2[] = [
  [-333, -620],
  [-318, -330],
  [-301, -120],
  [-262, -82],
  [-232, -76],
  [-157, -129],
  [-69, -190],
  [20, -209],
];
export const AWAY: P2[] = [
  [-42.8, -165],
  [-46.5, -175],
  [-50.5, -187],
  [-43, -197],
  [20, -209],
  [150, -223],
];
/** What burns in the bazaar: under the porches and in the arches of the shops along the road (street/west.ts), 1.5 m before their back walls. */
export const FIRES: (Blaze & { roof?: number })[] = [
  { x: -159, z: -136.8, yaw: 0.6, wide: 9, size: 3.2 },
  { x: -160.5, z: -139.8, yaw: 0.54, wide: 6, size: 3.4, roof: 3.4, smoke: 1.4 },
  { x: -151.1, z: -123, yaw: 0.6, wide: 6, size: 2.8 },
  { x: -140.5, z: -139.5, yaw: 0.6, wide: 1.5, size: 1.5, roof: 0.72, smoke: 0.7 },
  { x: -112, z: -168.8, yaw: 0.6, wide: 8, size: 3.6, sky: 70 },
  { x: -113.6, z: -171.8, yaw: 0.68, wide: 7, size: 4.4, roof: 3.3, smoke: 1.5 },
  { x: -115.1, z: -147.7, yaw: 0.6, wide: 5, size: 2.4 },
  { x: -83.9, z: -169, yaw: 0.6, wide: 9, size: 3.2 },
  { x: -61, z: -201.9, yaw: 0.57, wide: 7, size: 2.8 },
  /* a heap in the passage from the river: it shows the way between the houses */ { x: -206.5, z: -119.5, wide: 1.1, size: 1.3, smoke: 0.4 },
  { x: -38.6, z: -161.4, wide: 1.8, size: 2.3, smoke: 0.7, floor: 0.1 },
  { x: 62, z: -236, wide: 8, size: 6, smoke: 1.3, sky: 95 },
  { x: 252, z: -246, wide: 9, size: 7, smoke: 1.3 },
];
/** The house that goes up when he runs past. */
export const BLAST = { x: -123.6, z: -160.9, yaw: 0.6, wide: 6, size: 3 };
/** Neighbours on their way to the caves in the cliff. */
export const UPHILL: Runner[] = [
  {
    model: 'man_b',
    look: 3,
    from: [-617, -548],
    way: [
      [-624, -574],
      [-640, -596],
      [-668, -650],
    ],
  },
  {
    model: 'woman_a',
    look: 2,
    from: [-615, -545],
    way: [
      [-622, -572],
      [-638, -594],
      [-666, -650],
    ],
    at: 0.5,
  },
  {
    model: 'elder_man',
    look: 2,
    from: [-606, -484],
    way: [
      [-619, -506],
      [-622, -560],
      [-640, -600],
    ],
    at: 1.4,
    name: 'A neighbour',
  },
  {
    model: 'man_c',
    look: 1,
    from: [-604, -490],
    way: [
      [-617, -512],
      [-620, -562],
      [-638, -602],
    ],
    at: 5,
  },
  {
    model: 'woman_b',
    look: 1,
    from: [-602, -487],
    way: [
      [-615, -509],
      [-618, -560],
      [-636, -602],
    ],
    at: 5.7,
  },
];
/** The bazaar empties towards the fields in the west. */
export const STREET: Runner[] = [
  {
    model: 'man_a',
    look: 1,
    from: [-150, -131],
    way: [
      [-176, -113],
      [-212, -88],
      [-228, -66],
    ],
  },
  {
    model: 'woman_a',
    look: 3,
    from: [-147, -128],
    way: [
      [-174, -110],
      [-210, -86],
      [-226, -64],
    ],
    at: 0.6,
  },
  {
    model: 'man_c',
    look: 3,
    from: [-128, -144],
    way: [
      [-150, -130],
      [-184, -106],
      [-214, -84],
    ],
    at: 1.5,
  },
  {
    model: 'elder_man',
    look: 1,
    from: [-165, -128],
    way: [
      [-168, -119],
      [-196, -99],
      [-224, -72],
    ],
    at: 2.2,
  },
  {
    model: 'woman_c',
    look: 2,
    from: [-119, -150],
    way: [
      [-148, -131],
      [-182, -107],
      [-216, -83],
    ],
    at: 5,
  },
  {
    model: 'man_b',
    look: 2,
    from: [-116, -152],
    way: [
      [-146, -133],
      [-180, -109],
      [-214, -85],
    ],
    at: 5.5,
  },
  {
    model: 'man_a',
    look: 5,
    from: [-141, -140],
    way: [
      [-162, -124],
      [-192, -103],
      [-222, -78],
    ],
    at: 8,
  },
];
/** The carpet shop, whose door he comes out of with what is not his; where he hears the shout; and away. The man who shouts stands before his own burning shop. */
export const CARPETS = {
  from: [-141.2, -129.4] as P2,
  stop: [-146.5, -132.6] as P2,
  way: [
    [-172, -114],
    [-206, -89],
    [-228, -66],
  ] as P2[],
  owner: { x: -151.9, z: -127.6, yaw: 1.9 },
};
/** Kaka goes home over the bridge, he doesn't run. */
export const HOMEWARD: P2[] = [
  [-150, -131],
  [-184, -106],
  [-214, -84],
];
export const STREET2: Runner[] = [
  {
    model: 'man_b',
    look: 4,
    from: [-84, -176],
    way: [
      [-108, -160],
      [-150, -131],
      [-200, -96],
    ],
  },
  {
    model: 'woman_b',
    look: 3,
    from: [-82, -178],
    way: [
      [-106, -161],
      [-148, -132],
      [-198, -98],
    ],
    at: 0.7,
  },
  {
    model: 'man_a',
    look: 3,
    from: [-92, -170],
    way: [
      [-112, -156],
      [-152, -128],
      [-202, -94],
    ],
    at: 2,
  },
  {
    model: 'woman_a',
    look: 4,
    from: [-70, -186],
    way: [
      [-104, -164],
      [-146, -135],
      [-196, -100],
    ],
    at: 3.4,
  },
];
