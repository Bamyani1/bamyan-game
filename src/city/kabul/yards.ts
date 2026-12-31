/** Kabul's grounds laid out by hand (world/valley/yard.ts). */
import type { Yard } from '../../world/valley/yard';
import { YARDS as ARG } from './landmarks/arg/plan';
import { YARDS as BABUR } from './landmarks/babur/plan';
export const YARDS: Yard[] = [...ARG, ...BABUR];
