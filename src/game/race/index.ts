import type { Act } from '../life/act';
import type { Life } from '../life';
import { timed } from './timed';
import { ValleyRace } from './valley';
/** Races in free play (docs/ARCHITECTURE.md, Races). */
export const races = (L: Life): Act[] => [new ValleyRace(L), ...timed(L)];
