/** Outlines of Kabul's hand-built places, in the city's metres: the map's own houses, walls, trees, poles and lamps are left out inside them (world/valley/byhand.ts). */
import type { ByHand } from '../../world/valley/byhand';
import { ARG } from './landmarks/arg/plan';
import { ASMAI } from './landmarks/asmai/plan';
export const BYHAND: ByHand[] = [...ARG, ...ASMAI];
