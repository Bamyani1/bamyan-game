/** Outlines of Kabul's hand-built places, in the city's metres: the map's own houses, walls, trees, poles and lamps are left out inside them (world/valley/byhand.ts). */
import type { ByHand } from '../../world/valley/byhand';
import { ARG } from './landmarks/arg/plan';
import { AT, COURT, toWorld } from './landmarks/khishti/plan';
/** with its stone yard towards the river; the place is in landmarks/shamshira */
const SHAMSHIRA: ByHand = { id: 'shamshira', p: [3638.6, 891.8, 3661.5, 881.6, 3663.4, 886, 3671.5, 882.4, 3678.2, 897.6, 3647.3, 911.3] };
/** the mosque and its court: even marble */
const KHISHTI: ByHand = {
  id: 'khishti',
  p: Array.from({ length: COURT.length / 2 }, (_, i) => toWorld(COURT[i * 2], COURT[i * 2 + 1])).flat(),
  walk: true,
  level: AT.y - 0.12,
  trees: 6,
};
export const BYHAND: ByHand[] = [...ARG, SHAMSHIRA, KHISHTI];
