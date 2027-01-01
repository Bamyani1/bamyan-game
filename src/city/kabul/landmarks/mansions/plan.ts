/**
 * Two old mansions with gardens: the National Archive on Salang Wat and the National Gallery in Asmai. Outlines: OpenStreetMap, roofs off the satellite picture of 29 October 2022.
 * Photos of a visit in the winter of 2010 (amitavghosh.com; looked at only). Archive: grey-blue walls, cream pilasters and mouldings, an open porch of arches one drives under, its name in the low pediment, a black-edged gable with a round window, a red lantern on the roof, hoods over the windows, a red iron fence.
 * Gallery: two white storeys, green windows, doors, pipes and balcony, round and square windows, a steep sheet roof (green then, red in 2022), a glazed summer house, tall pines. No landmark's wear is drawn beyond what its plaster brings.
 * Guesses: heights to half a metre, backs, which side of the gallery looks into the garden, lawns and trees one by one, the fence's gates.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import { KIND } from '../../../../world/plots';
import type { P } from '../../../brick/mesh';
import { Frame } from '../kit';
export const ARCHIVE = new Frame([3311, -86], 0.59),
  GALLERY = new Frame([3625.2, 699.75], 0.7),
  Y = { archive: 9.85, gallery: 13.55 },
  MID: P = [3460, 300],
  SUMMER: P = [3645.6, 716.2],
  FENCE = { v: 22.2, u0: -33, u1: 34, gates: [[-20, -14.5], [17, 22.5]] as P[] };
const flat = (l: P[]) => l.flat(),
  A = ARCHIVE,
  B = GALLERY;
/** x, y, z, height */
export const PINES: [number, number, number, number][] = [
  ...([[-10, 19, 8], [13, 17.5, 11], [22, 15, 9], [-22, 15.5, 10], [-29, 4, 12], [30, 2, 11], [18, -15, 13], [-16, -14, 12]] as const).map(([u, v, h]): [number, number, number, number] => [A.p(u, v)[0], Y.archive - 0.05, A.p(u, v)[1], h]),
  ...([[-16, 12, 13], [-9, 15, 15], [3, 16, 12], [16, 9.5, 14], [-17, -3, 15], [-6, -13, 14], [9, -13, 16], [18, -8, 12]] as const).map(([u, v, h]): [number, number, number, number] => [B.p(u, v)[0], Y.gallery - 0.05, B.p(u, v)[1], h]),
];
const wood = (f: Frame, y: number, l: number[][]) => l.flatMap(([u, v, k, s]) => [f.p(u, v)[0], y, f.p(u, v)[1], k, s]);
const LOT_A = flat(A.box(-34.5, 35, -21, 22.5)),
  LOT_B = flat([B.p(-18, -12), B.p(-18, 20), B.p(8, 24), B.p(22, 14), B.p(21, -6), B.p(12, -14), B.p(-10, -14.5)]);
export const GROUNDS: Yard[] = [
  {
    p: LOT_A,
    roads: 'gone',
    lawn: true,
    lay: [
      { s: 'tar', p: flat(A.box(-20, 22.5, 12, 17)) },
      { s: 'tar', p: flat(A.box(-20, -14.8, 16.5, 22.5)) },
      { s: 'tar', p: flat(A.box(17.3, 22.5, 16.5, 22.5)) },
    ],
    trees: wood(A, Y.archive, [[-31, 19, 1, 1.1], [-26, 20, 1, 0.9], [-9, 20.5, 1, 0.9], [12.5, 20.5, 1, 0.9], [27, 20, 1, 1.2], [32, 15, 1, 1.1], [32, -12, 2, 1.1], [25, -17, 1, 1.2], [-25, -16, 1, 1.3], [-32, -10, 1, 1.1], [-32, 12, 0, 1]]),
  },
  { p: LOT_B, roads: 'gone', lawn: true, trees: wood(B, Y.gallery, [[-14, 17, 1, 1.3], [-4, 19, 1, 1.2], [4, 21, 1, 1.1], [-15, 5, 1, 1.1], [-12, -11, 1, 1.3], [0, -12.5, 0, 1.1], [13, 17.5, 1, 1.1], [-13, 10, 0, 0.9], [18, 1, 2, 0.9]]) },
];
export const HANDS: ByHand[] = [
  { id: 'archive grounds', p: LOT_A, walk: true, level: Y.archive, soft: 3, grow: KIND.lawn },
  { id: 'archive', p: flat(A.box(-26.3, 26.9, -9.2, 8.6)) },
  { id: 'archive back', p: flat(A.box(-9.4, 7.7, -16.2, -9)) },
  { id: 'archive porch', p: flat(A.box(-4.7, 7.9, 8.4, 19.9)), walk: true },
  { id: 'gallery grounds', p: LOT_B, walk: true, level: Y.gallery, soft: 3, grow: KIND.lawn },
  { id: 'gallery', p: flat(B.box(-12, 16, -8.6, 8.6)) },
  { id: 'gallery summer house', p: Array.from({ length: 8 }, (_, i) => [SUMMER[0] + Math.sin((i / 8) * 6.2832) * 4.9, SUMMER[1] + Math.cos((i / 8) * 6.2832) * 4.9]).flat() },
];
