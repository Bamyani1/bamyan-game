/**
 * Towers, malls and hotels of central Kabul. Outlines: OpenStreetMap. Roofs and shadows: Satellogic's 1 m pictures of 16 December and 29 October 2022 (CC BY 4.0). Photos were looked at only.
 *
 * Azim Tower at Dehan-e Bagh (19 floors, 88 m, finished 2025; en.wikipedia.org, list of tallest buildings):
 * Measured: the podium from the open map, drawn 10 m further to the front; wings and nose from their roofs, put back by the lean of the picture (both pictures agree within 2 m); 78 to 80 m from the tips of both shadows.
 * From photos (katawazai.com/portfolio/azim-tower, azimtowers.com): white panels, a ground floor of glass, three floors of ribbon windows, 15 floors above, the nose with its white A, dark balconies between the legs, the crown, the road front with glass strip, windows and balconies, the black sign on the lawn.
 * Guesses: the back towards the east and the court between the wings, the roofs, where the sign and the lawn lie exactly.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { Frame, pairs, way } from '../kit';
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
  /** the sign: middle, turn */ sign: new Frame([1762, -1092], 1.95),
};
const nose = (r: number, n = 12): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const g = Math.atan2(AZIM.N[0], AZIM.N[1]) + ((i / n) * 2 - 1) * 1.45;
    return [AZIM.C[0] + Math.sin(g) * r, AZIM.C[1] + Math.cos(g) * r];
  });
/** The open ground between the two roads at the roundabout. */
const FORE = [1753, -1099, 1782, -1103, 1800, -1099, 1817.9, -1085.8, 1805, -1067.6, 1789.4, -1053.3, 1781, -1049, 1760, -1069, 1752, -1086],
  LAWN = [1754, -1097.5, 1777, -1101, 1776, -1093, 1765, -1076, 1762, -1070.5, 1760.5, -1070.5, 1753.5, -1086];
export const HANDS: ByHand[] = [
  { id: 'azim tower', p: flat([...AZIM.podium, ...nose(AZIM.foot)]) },
  { id: 'azim forecourt', p: FORE, walk: true, trees: 1, cars: [[1776.5, -1079, 0.85, 'corolla'], [1779.2, -1082, 0.85, 'taxi'], [1773.9, -1076, 0.87, 'corolla'], [1785.2, -1089.2, 0.83, 'van']] },
  { id: 'azim sign', p: flat(AZIM.sign.box(-1.8, 7, -0.5, 1.6)) },
];
export const GROUNDS: Yard[] = [
  {
    p: FORE,
    lay: [{ s: 'slab', p: way(1783, -1112, 1776, -1036, 60) }],
    trees: [[1784, -1099, 0.55], [1796, -1096, 0.6], [1766, -1067, 0.5], [1773, -1060, 0.55], [1779, -1054, 0.5]].flatMap(([x, z, s]) => [x, 4.1, z, 6, s]),
  },
  { p: LAWN, lawn: true, lay: [], trees: [1758, 4.4, -1094, 6, 0.6, 1771, 4.4, -1098, 6, 0.75, 1758.5, 4.2, -1080, 1, 0.5, 1769, 4.2, -1091, 1, 0.5] },
];
