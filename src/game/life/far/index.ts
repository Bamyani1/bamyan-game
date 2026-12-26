import type { Life } from '../index';
import type { Act } from '../act';
import { Adrift } from './adrift';
import { Cans } from './cans';
import { Dig } from './dig';
import { Family } from './family';
import { Line } from './line';
import { Shore } from './shore';
import { Stuck } from './stuck';
import { RoadTea } from './tea';
import { Wood } from './wood';
/** Work and small stories outside the town: the valleys and Band-e Amir (docs/VALLEY_JOBS.md). */
export const farJobs = (L: Life): Act[] => [
  new Line(L),
  new Cans(L),
  new Dig(L),
  new Wood(L),
  new Stuck(L),
  new Shore(L),
  new RoadTea(L),
  new Family(L),
  new Adrift(L),
];
