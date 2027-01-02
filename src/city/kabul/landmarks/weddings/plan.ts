/**
 * Five of Kabul's large wedding halls. Names and spots: tools/geo/cities/kabul_business.csv; outlines: OpenStreetMap; roofs on the satellite pictures of 2022. Which house is Stayesh's is a guess between two beside its spot.
 * News photos of Kabul's halls (stripes.com, dawn.com, others; looked at only) show fronts of dark mirror glass hung with strings of coloured light, rows of columns, small domes, rings and arches of light, large letters on the roof.
 * No photo of these five was found: every front here is made up in that manner. Colours, columns, letters, light trees and car parks are guesses, the outlines are not.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { HUE, P, Skin, V } from '../../../brick/mesh';
import { pairs, way } from '../kit';
type Hue = keyof typeof HUE;
export interface Hall {
  id: string;
  name: string;
  /** outlines of its bodies */ body: number[][];
  /** the front, its left end first as one looks at it */ front: [P, P];
  /** how deep the front block is, if it stands before the bodies */ deep?: number;
  y: number;
  h: number;
  /** sheet roof along the front's depth, else flat */ sheet?: boolean;
  stone: Skin;
  hue: Hue;
  edge: Hue;
  crown: 'domes' | 'ring' | 'arches';
  /** how far the portal comes out, 4.6 m if not given */ out?: number;
  /** a car park as on the picture of 2022: its two walls from the house round to the gate on the road, x, ground, z */ yard?: [V[], V[]];
  /** metres between the light trees of the forecourt, and how far out it goes */ court: [number, number];
}
export const HALLS: Hall[] = [
  { id: 'stayesh', name: 'STAYESH', body: [[651.3, 2070.5, 626.4, 2075.4, 636.7, 2127.5, 661.6, 2122.6]], front: [[651.3, 2070.5], [626.4, 2075.4]], y: 20.45, h: 11.5, stone: 'white', hue: 'blue', edge: 'gold', crown: 'domes', court: [6, 13.5] },
  { id: 'marriott', name: 'MARRIOTT', body: [[695.2, 2062, 673.8, 2066.2, 682.1, 2108.5, 703.5, 2104.3]], front: [[695.2, 2062], [673.8, 2066.2]], y: 20.6, h: 13, stone: 'tan', hue: 'warm', edge: 'red', crown: 'arches', out: 2.6, court: [7, 4.6] },
  {
    id: 'taj',
    /* the real hall is the Taj Continental; a job steals cars in its yard, so it goes without its name */ name: 'WEDDING HALL',
    body: [[1021.8, -1601.3, 1012.4, -1577.4, 1064.1, -1557, 1073.5, -1580.9], [1030.9, -1623.6, 1022.5, -1602.2, 1073.4, -1582.1, 1081.9, -1603.5]],
    front: [[1066.2, -1554.8], [1085, -1603.6]],
    deep: 5,
    y: 4,
    h: 15,
    sheet: true,
    stone: 'white',
    hue: 'violet',
    edge: 'white',
    crown: 'domes',
    court: [9, 20],
    yard: [
      [[1068.5, 4.53, -1555.8], [1110, 4.98, -1560.5], [1114.6, 4.95, -1572.2]],
      [[1085.8, 3.7, -1604.2], [1121, 4.72, -1588], [1117.6, 4.86, -1579.5]],
    ],
  },
  {
    id: 'shahrnaw',
    name: 'SHAHR-E NAW',
    body: [[3276.4, -1798.4, 3227.2, -1834.4, 3188, -1780.7, 3202.2, -1770.4, 3211.7, -1783.4, 3246.7, -1757.8]],
    front: [[3227.2, -1834.4], [3188, -1780.7]],
    y: 4.75,
    h: 11.5,
    sheet: true,
    stone: 'sand',
    hue: 'blue',
    edge: 'white',
    crown: 'arches',
    court: [9, 7],
  },
  { id: 'dubai', name: 'KABUL DUBAI', body: [[1263.1, 2586.2, 1254.7, 2581.1, 1268, 2559.1, 1276.5, 2564.2, 1280.6, 2557.4, 1236, 2530.4, 1214.3, 2566.2, 1258.9, 2593.2]], front: [[1254.7, 2581.1], [1268, 2559.1]], y: 18.9, h: 14, stone: 'white', hue: 'red', edge: 'gold', crown: 'ring', court: [7, 14] },
];
/** The outline of a walled car park. */
const lot = ([a, b]: [V[], V[]]) => [...a, ...[...b].reverse()].flatMap(([x, , z]) => [x, z]);
/** Metres along the front and out of it. */
export const before = (h: Hall) => {
  const [a, b] = h.front,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    [x, z] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return Object.assign((u: number, d: number): P => [a[0] + x * u - z * d, a[1] + z * u + x * d], { l });
};
const KINDS = ['corolla', 'corolla', 'van', 'corolla', 'taxi'];
/** Guests' cars, square to the front, on the forecourts deep enough for them, clear of the door. */
const parked = (h: Hall): NonNullable<ByHand['cars']> => {
  const f = before(h),
    [a, b] = [f(0, 0), f(0, 1)],
    l: NonNullable<ByHand['cars']> = [];
  if (h.court[1] < 13) return l;
  if (h.yard) return [0, 1, 2, 3].map((i) => [1083 + i * 3.1 + (i === 3 ? 6 : 0), -1561.2 - i * 0.35 - (i === 3 ? 0.7 : 0), 0.1 + i * 0.03, KINDS[i]]);
  for (let i = 0; i < 7; i++) {
    const u = 2.2 + (i * (f.l - 4.4)) / 6;
    if (Math.abs(u - f.l / 2) < 5 || i === 5) continue;
    l.push([...f(u, h.court[1] - 3.2), Math.atan2(b[0] - a[0], b[1] - a[1]) + (i % 2) * Math.PI + 0.04 * i, KINDS[i % 5]]);
  }
  return l;
};
export const HANDS: ByHand[] = HALLS.flatMap((h): ByHand[] => {
  const f = before(h),
    c = h.court[1],
    m = f.l / 2,
    o = (h.out ?? 4.6) + 0.9;
  return [
    ...h.body.map((p, i) => ({ id: `hall ${h.id} ${i}`, p })),
    { id: `hall ${h.id} front`, p: [f(0, -(h.deep ?? 2)), f(0, 1), f(m - 8, 1), f(m - 8, o), f(m + 8, o), f(m + 8, 1), f(f.l, 1), f(f.l, -(h.deep ?? 2))].flat() },
    /* guests' cars, square to the front */ { id: `hall ${h.id} court`, walk: true, over: true, trees: 1, cars: parked(h), p: h.yard ? lot(h.yard) : [f(0.5, 1), f(0.5, c), f(f.l - 0.5, c), f(f.l - 0.5, 1)].flat() },
  ];
});
export const GROUNDS: Yard[] = HALLS.map((h) => {
  if (h.yard) return { p: lot(h.yard), lay: [{ s: 'tar', p: lot(h.yard) }], trees: [] };
  const f = before(h),
    c = h.court[1];
  return { p: [f(0, 0.2), f(0, c + 1), f(f.l, c + 1), f(f.l, 0.2)].flat(), lay: [{ s: 'slab', p: way(...f(f.l / 2, 0), ...f(f.l / 2, c), f.l - 1) }], trees: [] };
});
