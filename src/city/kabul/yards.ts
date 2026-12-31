/** Kabul's grounds laid out by hand (world/valley/yard.ts). */
import type { Yard } from '../../world/valley/yard';
import { YARDS as ARG } from './landmarks/arg/plan';
import { PARK as TIMUR } from './landmarks/timur/plan';
export const YARDS: Yard[] = [...ARG, TIMUR];
