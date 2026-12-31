/** Kabul's grounds laid out by hand (world/valley/yard.ts). */
import type { Yard } from '../../world/valley/yard';
import { YARDS as ARG } from './landmarks/arg/plan';
import { YARDS as BABUR } from './landmarks/babur/plan';
import { GATE_YARDS } from './landmarks/gates/plan';
import { GROUNDS as SAKHI } from './landmarks/sakhi/plan';
import { GROUNDS as GHAZI } from './landmarks/ghazi/plan';
import { GROUNDS as ZARNEGAR } from './landmarks/zarnegar/plan';
import { PLANTED } from './landmarks/squares/plan';
import { CORNER, world } from './landmarks/rahman/plan';
import { PARK as TIMUR } from './landmarks/timur/plan';
export const YARDS: Yard[] = [...ARG, ...SAKHI, TIMUR, ...BABUR, ...ZARNEGAR, ...GATE_YARDS, ...GHAZI, ...PLANTED, { p: world(CORNER), lay: [{ s: 'slab', p: world(CORNER) }] }];
