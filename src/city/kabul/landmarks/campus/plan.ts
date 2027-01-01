/**
 * Kabul University and Kabul Polytechnic. Outlines, avenues and footways: OpenStreetMap (ODbL). Number of floors: its tags, the shadows on the
 * satellite picture of 16 December 2022 (Satellogic EarthView, 1 m, CC BY 4.0; a shadow is 1.9 times as long as the house is high) and the houses of
 * the map tiles; good to about one floor. Shape and colour of the roofs, rows of skylights, white and sheet roofs, the running track, the tarred
 * ways, the dark grove of pines: that picture. Looks: the university's library from a photo of 2008 (Commons, "Kabul University Central Library"):
 * walls of rubble, white eaves, a concrete canopy; the Polytechnic's main house from a description of 2007 (calogero.us): a grille against the
 * sun in the west, glass in the north, a court. All looked at only.
 * Guesses: the walls, windows and doors of every other house and their colours, balconies of the dormitories, heights within a floor, benches and
 * lamps, forecourts, goals and hoops, how many windows are lit, the students. The tomb of Sayed Jamaluddin Afghan: its square and a white roof about
 * 11 m high are on the picture, pillars, stone and railing are a guess. Left out: the court and the slanting glass hall of the new house in the west,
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
/** the light paving before the Polytechnic's main house */
const SQUARE = [-1022, -1196, -991, -1199, -981, -1131, -1020, -1126];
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
  ...SITES.flatMap((s) => [
    { p: s.tar, roads: 'tar' as const },
    { p: s.foot, roads: 'paved' as const },
    ...s.groves.map((p, i) => ({ p, trees: s.pines[i].flatMap((v, q, T) => (q % 4 === 3 ? [PINE, v] : q % 4 < 3 ? [v] : T)) })),
    ...s.lay.map((p) => ({ p: wide(p, 1), lay: [{ s: 'slab' as const, p }] })),
  ]),
  { p: wide(PLAZA, 2), lay: [{ s: 'slab', p: PLAZA }] },
  { p: wide(SQUARE, 2), lay: [{ s: 'slab', p: SQUARE }] },
  { p: SITE.uni.track[0], lay: [{ s: 'bare', p: SITE.uni.track[0] }] },
  { p: SITE.uni.track[1], lawn: 'worn' },
];
