/** Every place of this morning, on the real hill (Qoul-i Akram): metres east and south of the middle of the valley, all measured on foot. */
export interface P2 {
  x: number;
  z: number;
  yaw?: number;
}
const way = (...l: [x: number, z: number][]): P2[] => l.map(([x, z]) => ({ x, z }));
/** Edge of the lower meadow, the valley behind him. */
export const START: P2 = { x: -2676, z: -166, yaw: -1.26 },
  /** the shepherd under one tree: fire, radio, blanket, dog */ HERD: P2 = { x: -2701, z: -158, yaw: 1.88 },
  /** up a bare slope between the trees */ UP = way([-2704, -161], [-2719, -162], [-2722.5, -159], [-2732, -164], [-2750, -164.5]),
  /** they come up out of the valley */ LANTERNS = way([-2600, -172], [-2615, -170]),
  /** the prints that the sheep tread out, across the high meadow */ STRIP = way([-2762, -160], [-2796, -165]),
  /** the ground falls 15 m here: the false trail goes there */ RAVINE: P2 = { x: -2783, z: -198 },
  RAVINE_WAY = way([-2791, -183], [-2783, -198]),
  /** the grass ends, bare rock begins, the trail is gone */ END: P2 = { x: -2857, z: -176, yaw: 0.42 },
  /** 8 m deeper than its edge */ HOLLOW: P2 = { x: -2830, z: -118 },
  /** his low rock, open to the west and downhill */ ROCK: P2 = { x: -2808, z: -118, yaw: -1.57 },
  /** the highest place, 3 m above the rock: from here one sees the cliff */ CREST: P2 = { x: -2797, z: -121, yaw: 1.9 },
  /** in the west of the bare top stands a small steep ridge */ RIDGE = way([-2783, -98], [-2804, -47]),
  /** behind it he sees down the other side */ PASS: P2 = { x: -2768, z: -54, yaw: 1.45 },
  DOWN = way([-2768, -54], [-2712.5, -46.5], [-2708.5, -43], [-2690, -40]),
  /** on a flat shelf above the field path, hidden from the pass by the trees */ TRUCK: P2 = { x: -2665, z: -2, yaw: Math.PI / 2 },
  /** down between the trees, then the long way through the valley */ ROAD = way([-2665, -2], [-2656.5, -4.2], [-2653.5, -11.5], [-2651.5, -23], [-2523, -757]);
/** Two kinds of rock, 1 broad and 2 higher; where, turned how, and how big. From the crest down through the dip, along the foot of the ridge and up to the pass, and a second way behind the ridge. */
export const BOULDERS: [kind: 1 | 2, x: number, z: number, yaw: number, size: number][] = [
  [1, -2793.5, -117.5, 0.9, 0.95],
  [2, -2788, -108.5, 2.1, 0.8],
  [1, -2781.5, -101.5, 0.2, 0.95],
  [2, -2773.5, -94, 1.2, 0.85],
  [1, -2775, -84, 1.7, 1],
  [2, -2780.5, -75.5, 0.4, 0.85],
  [1, -2773.5, -67, 1.1, 0.95],
  [2, -2806.5, -107, 0.6, 0.85],
  [1, -2812, -94, 1.5, 0.95],
  [2, -2812.5, -78, 2.6, 0.9],
  [1, -2815.5, -61, 0.5, 1],
  [2, -2799, -43, 1, 0.85],
  [1, -2784.5, -47, 2, 0.95],
];
/** Where Gorgak howls: both ends and the back of the small ridge, and the rocks above the hollow. */
export const HOWLS = way([-2783, -97], [-2794, -72], [-2804, -48], [-2806, -128]);
