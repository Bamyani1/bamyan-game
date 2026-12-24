import type { Life } from '../index';
import type { Act } from '../act';
import { Bundle } from './bundle';
import { Climb } from './climb';
import { Echo } from './echo';
import { Hoof } from './hoof';
import { Niche } from './niche';
import { Skip } from './skip';
import { Spring } from './spring';
import { Steam } from './steam';
/** Small meetings and finds in the valleys and at the lakes (docs/VALLEY_JOBS.md). None of them is on the map. */
export const meetings = (L: Life): Act[] => [new Skip(L), new Spring(L, 'shafa', [486.9, 18832.5], ['Shafa. It means healing. My teeth do not feel healed, they feel frozen.', 'The same cold as last time. That is a kind of promise.']), new Spring(L, 'spring', [447, 18653], ['It comes out of the ground as if somebody had left it on.', 'Still running. Somebody really should tell them.']), new Echo(L), new Niche(L), new Hoof(L), new Bundle(L), new Steam(L), ...[0, 1, 2, 3].map((n) => new Climb(L, n))];
