/**
 * Towers, malls and hotels of central Kabul. Outlines: OpenStreetMap. Roofs and shadows: Satellogic's 1 m pictures of 16 December and 29 October 2022 (CC BY 4.0). Photos were looked at only.
 *
 * Azim Tower at Dehan-e Bagh (19 floors, 88 m, finished 2025; en.wikipedia.org, list of tallest buildings):
 * Measured: the podium from the open map, drawn 10 m further to the front; wings and nose from their roofs, put back by the lean of the picture (both pictures agree within 2 m); 78 to 80 m from the tips of both shadows.
 * From photos (katawazai.com/portfolio/azim-tower, azimtowers.com): white panels, a ground floor of glass, three floors of ribbon windows, 15 floors above, the nose with its white A, dark balconies between the legs, the crown, the road front with glass strip, windows and balconies, the black sign on the lawn.
 * Guesses: the back towards the east and the court between the wings, the roofs, where the sign and the lawn lie exactly.
 *
 * Gulbahar Center at Malik Asghar (gi.com.af; mall below, flats above):
 * Measured: the three towers from the open map, moved by nothing; podium, portals, mosque and heights from the picture taken from the air (gi.com.af), whose camera was worked out from the towers' corners: podium 17.5 m, terraces 53 m.
 * From photos: cream walls, pink balconies, the filled-in storeys, brown portals with stone lattice, balustrade, yellow mosque with gilded dome, stalls beside it.
 * Guesses: court sides and back, the north and west front of the mall, the wall towards the street.
 *
 * Kabul Tower, the Ministry of Communications (Andrej Riabow, 1980s; 18 floors, 75 m; skyscrapercenter.com/building/kabul-tower, platformspace.net "Modern Kabul"):
 * Measured: outline of the open map, 28 by 30 m (the stripes beside its roof on the satellite picture are its leaning south-west front, no second house), 75 m from the shadow. From photos: the concrete grid, solid corners, open storey under the heavy band. Guesses: everything below the fourth floor.
 * Spinzar Hotel: outline of the open map; from a photo of 2010 (platformspace.net): green walls, red strip and roof edge, upright letters. Guesses: height (floors counted), sides and back, whether it is still painted so.
 * Ariana Cinema: torn down in December 2025 for a shopping centre (dawn.com/news/1961927): red sheets and green net from the photo; board, earth and columns are a guess.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { Frame, pairs } from '../kit';
import { HOUSES } from './houses';
export const MID: P = [3000, -500];
const flat = (l: P[]) => l.flat();
/** C: middle of the round nose, N: the way it looks; A: the wing on the road, B: the other, each from the front on; the podium's corners from the west corner along the road */
export const AZIM = {
  G: 4.2,
  C: [1805, -1067.6] as P,
  N: [-0.75, -0.66] as P,
  r: 13.8,
  foot: 16.3,
  podium: pairs([1789.4, -1053.3, 1835.4, -993.7, 1879.3, -1042.1, 1860, -1059.1, 1817.9, -1085.8]),
  tower: pairs([1792.55, -1053.4, 1814.5, -1024.9, 1827.2, -1034.7, 1812.0, -1054.5, 1823.9, -1060.0, 1856.0, -1039.7, 1864.0, -1052.4, 1817.55, -1081.8]),
  /** heights over the sea of the map: top of the podium, wings, crown, mast */ H: { podium: 24.7, wings: 83.4, crown: 86, mast: 89.5 },
  /** the sign: middle, turn */ sign: new Frame([1761, -1086], 1.95),
};
const nose = (r: number, n = 12): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const g = Math.atan2(AZIM.N[0], AZIM.N[1]) + ((i / n) * 2 - 1) * 1.45;
    return [AZIM.C[0] + Math.sin(g) * r, AZIM.C[1] + Math.cos(g) * r];
  });
export const GUL = {
  G: 10,
  ST: 3.22,
  H: { podium: 27.5, terrace: 27.5 + 11 * 3.22 },
  /** front left and right corner of each tower */ legs: [
    pairs([3800.2, 52.5, 3818, 54]),
    pairs([3832.2, 59.3, 3856.4, 61.3]),
    pairs([3869.1, 61.7, 3886.9, 63.2]),
  ],
  links: [pairs([3820.9, 19.4, 3835.5, 20.6]), pairs([3859.6, 22.6, 3872.3, 23.7])],
  /** from the north-west corner against the clock */ podium: pairs([3798.6, -7.3, 3787.5, 50.5, 3799.5, 63, 3806.5, 60.8, 3878.5, 65, 3882.3, 59, 3889.8, 53.2, 3893, 50, 3900, 0.1]),
  mosque: pairs([3835.5, 74, 3849.5, 77.4, 3856.8, 67.6, 3838.6, 65.4]),
  stalls: pairs([3811.5, 68.6, 3834, 73.2]),
  /** x, z, ground */ fence: [
    [[3852, 79.9, 10.4], [3858, 80.4, 10.6], [3867, 80.3, 10.8], [3876, 77.9, 11.1]],
    [[3886, 73.2, 11.4], [3894, 66.2, 11.5], [3900.4, 53.2, 11.6], [3904.6, 2, 12]],
  ] as [number, number, number][][],
};
const MALL = [3790.8, 54.1, 3829.6, 73, 3843.5, 77.8, 3857.4, 80.6, 3866.9, 80.6, 3876, 78.2, 3885.6, 73.8, 3894.2, 66.5, 3900.7, 53.4, 3905.1, 0.5, 3864.7, -2.5, 3798.6, -7.3];
export const KT = { G: 11.4, st: 3.64, p: pairs([4006.6, 458.1, 4021.5, 484.4, 4046.2, 470.5, 4031.3, 444.2]) };
/** end: which side looks at the river */
export const SPIN = { G: 11, st: 3.35, n: 5, end: 2, p: pairs([3939.5, 494, 3956, 507.6, 3962.1, 509.5, 3974, 503.5, 3971.7, 498.9, 3976.8, 496.1, 3974.5, 474.5, 3961.4, 481.7, 3962.3, 493.6, 3961.7, 493.9, 3952.1, 487]) };
/** front: sides with the net */
export const ARIANA = {
  G: 9.7,
  front: [0, 1],
  p: pairs([4459.3, 450.6, 4452.6, 464.6, 4456.5, 480.7, 4477.1, 473.8, 4490.5, 475, 4490.5, 461.2, 4478.3, 460.4]),
  piles: [[4461, 460, 3.4, 1.7], [4463.5, 471, 4, 2.1], [4484, 465, 2.6, 1.3], [4480, 470.5, 2, 0.9]] as [number, number, number, number][],
};
/** The open ground between the two roads at the roundabout: lawn in front, parking before the door. */
const FORE = [1753, -1099, 1782, -1103, 1800, -1099, 1817.9, -1085.8, 1805, -1067.6, 1789.4, -1053.3, 1781, -1049, 1760, -1069, 1752, -1086],
  PARK = [1790, -1102, 1800, -1099, 1817.9, -1085.8, 1805, -1067.6, 1789.4, -1053.3, 1781, -1049, 1764.5, -1071];
/** the low hedge round the lawn, open where a path leads in */
export const HEDGE: P[][] = [pairs([1765.5, -1073, 1775, -1084.3]), pairs([1777.5, -1087.3, 1788, -1099.8]), pairs([1787, -1101.3, 1754.5, -1097.6, 1753.5, -1087, 1763.5, -1073])];
export const HANDS: ByHand[] = [
  { id: 'azim tower', p: flat([...AZIM.podium, ...nose(AZIM.foot)]) },
  { id: 'azim forecourt', p: FORE, walk: true, trees: 1, cars: [[1776.5, -1079, 0.85, 'corolla'], [1779.2, -1082, 0.85, 'taxi'], [1773.9, -1076, 0.87, 'corolla'], [1785.2, -1089.2, 0.83, 'van']] },
  { id: 'gulbahar', p: flat(GUL.podium) },
  { id: 'gulbahar yard', p: MALL, walk: true, trees: 2 },
  { id: 'gulbahar mosque', p: flat(GUL.mosque), holy: 0.3 },
  { id: 'kabul tower', p: flat(KT.p) },
  { id: 'spinzar hotel', p: flat(SPIN.p) },
  { id: 'ariana site', p: flat(ARIANA.p), lay: 'free', grow: 0, trees: 1 },
  ...Object.entries(HOUSES).flatMap(([k, l]) => l.map((b, i) => ({ id: `${k} ${i}`, p: flat(b.p) }))),
  { id: 'azim sign', p: flat(AZIM.sign.box(-1.8, 7, -0.5, 1.6)) },
];
export const GROUNDS: Yard[] = [
  { p: MALL, lay: [{ s: 'slab', p: MALL }], trees: [3868, 10.9, 74, 1, 0.55, 3872, 11, 71, 1, 0.6, 3883, 11.3, 70, 1, 0.5] },
  {
    p: FORE,
    lawn: true,
    lay: [{ s: 'slab', p: PARK }],
    trees: [[1762, -1095.6, 0.6], [1772, -1097.2, 0.8], [1781, -1098.4, 0.65], [1769, -1063, 0.6], [1775, -1057, 0.7], [1781.5, -1051.5, 0.6]].flatMap(([x, z, s]) => [x, 4.3, z, 6, s]),
  },
];
