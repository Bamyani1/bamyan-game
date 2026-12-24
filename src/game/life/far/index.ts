import type { Life } from '../index';
import type { Act } from '../act';
import { Line } from './line';
/** Work and small stories outside the town: the valleys and Band-e Amir (docs/VALLEY_JOBS.md). */
export const farJobs = (L: Life): Act[] => [new Line(L)];
