/**
 * Kabul University and Kabul Polytechnic. Outlines, avenues and footways: OpenStreetMap (ODbL). Number of floors: its tags, the shadows on the
 * satellite picture of 16 December 2022 (Satellogic EarthView, 1 m, CC BY 4.0; a shadow is 1.9 times as long as the house is high) and the houses of
 * the map tiles; good to about one floor. Shape and colour of the roofs, rows of skylights, white and sheet roofs, the running track, the tarred
 * ways, the dark grove of pines: that picture. Looks: the university's library from a photo of 2008 (Commons, "Kabul University Central Library"):
 * walls of rubble, white eaves, a concrete canopy; the Polytechnic's main house from a description of 2007 (calogero.us): a grille against the
 * sun in the west, glass in the north, a court. All looked at only.
 * Guesses: the walls, windows and doors of every other house and their colours, balconies of the dormitories, heights within a floor, benches and
 * lamps, forecourts, goals and hoops, how many windows are lit, the students. The tomb of Sayed Jamaluddin Afghan: its square and a white roof about
 * 11 m high are on the picture, pillars, stone and railing are a guess. Left out: the court of the new house in the west,
 * the Ministry and the schools in the south-east, which stay the map's own houses, everything inside.
 * The buildings stay shut. Made by tools/geo/city/campus.py (site.json).
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
import { PINE } from '../../../../world/treekinds';
import { TOMB } from './house';
import SITE from './site.json';
const MOSQUE = 'w870838804';
export const SITES = [SITE.uni, SITE.poly];
/** a white plate without any shadow on the picture, though the map has a house there: paved */
const PLAZA = [-273, 1075, -187, 1056, -179, 1091, -265, 1110];
/** the light paving before the Polytechnic's main house; covers the whole car park that the open map has there */
const SQUARE = [-1030.3, -1195.5, -994, -1201, -982, -1135, -1027.5, -1129.6];
/** edge of the Polytechnic's grounds in the open map: a wall, and no walled yards by rule within */
const RING = [
  -1001.1, -1490.8, -1003.6, -1520.9, -1004.6, -1540.2, -1009.4, -1649.1, -1119.7, -1649.3, -1164.6, -1650.7, -1206, -1650.3, -1316.3, -1649.4, -1322.1,
  -1499.3, -1322.4, -1490, -1323.8, -1432.1, -1323.4, -1409.6, -1317.1, -1410.2, -1318.6, -1382, -1317.8, -1379.5, -1312.8, -1379.3, -1316.3, -1268.5, -1321.2,
  -1135.9, -1323.7, -1040.9, -1326.4, -1040.7, -1332.5, -917.6, -1212.4, -942.7, -1210.3, -957.8, -1197.5, -957.6, -1186.3, -958.2, -1136.8, -958.7, -1136.6,
  -955.9, -1070.5, -964.2, -995.8, -986.5, -984.9, -991.9, -912.7, -1030.9, -858.7, -1045.1, -845.8, -1048.5, -841.3, -1191.5, -836.6, -1368, -846, -1419.9,
  -851.7, -1451.3, -855.5, -1455.1, -858.5, -1456, -1002.4, -1477.4, -1001.1, -1490.8,
];
/** gardens that the open map names */
const GARDENS = [
  [608, 929, 436, 968, 443, 1003, 617, 974],
  [-976, -1189, -924, -1198, -917, -1157, -969, -1149],
  [-986, -1444, -969, -1446, -971, -1469, -987, -1470],
];
const wide = (p: number[], by: number) => {
  const n = p.length / 2,
    [x, z] = [0, 1].map((e) => p.reduce((s, v, i) => (i % 2 === e ? s + v / n : s), 0));
  return p.map((v, i) => (i % 2 ? v + Math.sign(v - z) * by : v + Math.sign(v - x) * by));
};
/** For byhand.ts: trodden earth round every house, then the house. */
export const HANDS: ByHand[] = [
  ...SITES.flatMap((s, i) => s.aprons.map((p, k) => ({ id: `campus round ${i} ${k}`, p, walk: true, over: true, grow: 0 }))),
  ...SITES.flatMap((s) =>
    s.blocks.map((b) => ({ id: b.id === MOSQUE ? 'campus mosque' : `campus ${b.id}`, p: b.p, trees: 1.5, ...(b.id === MOSQUE ? { holy: 0.2 } : {}) })),
  ),
  { id: 'campus tomb', p: TOMB.ring, holy: 0.3, trees: 2, grow: 0 },
  { id: 'campus plaza', p: PLAZA, walk: true, grow: 0 },
  { id: 'campus square', p: SQUARE, walk: true, grow: 0, wall: RING },
  { id: 'campus track', p: SITE.uni.track[0], walk: true, trees: 2 },
  ...SITES.flatMap((s) =>
    s.fields.map((f, i) => {
      const [c, e] = [Math.cos(f.a), Math.sin(f.a)],
        more = f.kind === 'floor' ? 2.5 : 1,
        p = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].flatMap(([u, v]) => [f.x + u * (f.l + more) * c - v * (f.b + more) * e, f.z + u * (f.l + more) * e + v * (f.b + more) * c]);
      return {
        id: `campus field ${i} ${f.kind}`,
        p,
        walk: true,
        trees: 2,
        grow: f.kind === 'football' ? KIND.lawn : 0,
        ...(f.kind === 'floor' ? { level: f.y, soft: 3 } : {}),
      };
    }),
  ),
];
/** For yards.ts. */
export const GROUNDS: Yard[] = [
  { p: RING },
  ...GARDENS.map((p) => ({ p, lawn: 'worn' as const })),
  ...SITES.flatMap((s) => [
    { p: s.tar, roads: 'asphalt' as const },
    { p: s.foot, roads: 'paved' as const, wide: 2.8 },
    ...s.groves.map((p, i) => ({ p, trees: s.pines[i].flatMap((v, q, T) => (q % 4 === 3 ? [PINE, v] : q % 4 < 3 ? [v] : T)) })),
    ...s.lay.map((p) => ({ p: wide(p, 1), lay: [{ s: 'slab' as const, p }] })),
  ]),
  { p: wide(PLAZA, 2), lay: [{ s: 'slab', p: PLAZA }] },
  { p: wide(SQUARE, 2), lay: [{ s: 'slab', p: SQUARE }] },
  { p: SITE.uni.track[0], lay: [{ s: 'bare', p: SITE.uni.track[0] }] },
  { p: SITE.uni.track[1], lawn: 'worn' },
];
