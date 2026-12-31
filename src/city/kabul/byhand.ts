/** Outlines of Kabul's hand-built places, in the city's metres: the map's own houses, walls, trees, poles and lamps are left out inside them (world/valley/byhand.ts). */
import type { ByHand } from '../../world/valley/byhand';
import { ARG } from './landmarks/arg/plan';
import { HISSAR } from './landmarks/hissar/plan';
import { ASMAI } from './landmarks/asmai/plan';
import { AT, COURT, FRONT, HALL, toWorld } from './landmarks/khishti/plan';
import { SHAMSHIRA } from './landmarks/shamshira/plan';
/** the mosque and its court: even marble */
const KHISHTI: ByHand = {
  id: 'khishti',
  p: Array.from({ length: COURT.length / 2 }, (_, i) => toWorld(COURT[i * 2], COURT[i * 2 + 1])).flat(),
  walk: true,
  level: AT.y - 0.12,
  trees: 6,
};
const HALL_OF_IT: ByHand = {
  id: 'khishti hall',
  p: [[0, 0], [HALL.x, 0], [HALL.x, FRONT.z0], [FRONT.x, FRONT.z0], [FRONT.x, FRONT.z1], [HALL.x, FRONT.z1], [HALL.x, HALL.z], [0, HALL.z]].flatMap(([x, z]) => toWorld(x, z)),
};
/** The palace grounds and the offices round them: white, cream and light grey on the photos of 2013 from the clock tower's side. */
export const PALE = [[4085, -250, 4330, -290, 4700, -110, 4700, 330, 4420, 330, 4085, 150]];
export const BYHAND: ByHand[] = [...ARG, ...SHAMSHIRA, KHISHTI, HALL_OF_IT, ...ASMAI, ...HISSAR];
