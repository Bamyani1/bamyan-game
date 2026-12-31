/** Outlines of Kabul's hand-built places, in the city's metres: the map's own houses, walls, trees, poles and lamps are left out inside them (world/valley/byhand.ts). */
import type { ByHand } from '../../world/valley/byhand';
import { AT, COURT, toWorld } from './landmarks/khishti/plan';
export const BYHAND: ByHand[] = [
  {
    id: 'khishti',
    p: Array.from({ length: COURT.length / 2 }, (_, i) => toWorld(COURT[i * 2], COURT[i * 2 + 1])).flat(),
    level: AT.y - 0.12,
    trees: 6,
  },
];
