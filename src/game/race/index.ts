import type { Act } from '../life/act';
import type { Life } from '../life';
import { Climb } from './climb';
import { LakeRace } from './lakes';
import { RingRace } from './ring';
import { timed } from './timed';
import { ValleyRace } from './valley';
/** Races in free play (docs/ARCHITECTURE.md, Races). */
export const races = (L: Life): Act[] => [new ValleyRace(L), ...timed(L), new Climb(L), new LakeRace(L), ...L.g.world.tracks.map((t) => new RingRace(L, t))];
