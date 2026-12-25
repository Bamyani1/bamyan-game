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
export const meetings = (L: Life): Act[] => [
  new Skip(L),
  new Spring(
    L,
    'shafa',
    [486.9, 18832.5],
    [
      ['This spring is called Shafa. It means healing. And it is ice cold!', 'نام این چشمه شفا است. و آبش یخ یخ است!'],
      ['As cold as last time.', 'مثل دفعه پیش سرد است.'],
    ],
  ),
  new Spring(
    L,
    'spring',
    [447, 18653],
    [
      ['Clean, cold water, straight out of the ground.', 'آب پاک و سرد، راست از زیر زمین.'],
      ['It is still running, day and night.', 'هنوز روان است، شب و روز.'],
    ],
  ),
  new Echo(L),
  new Niche(L),
  new Hoof(L),
  new Bundle(L),
  new Steam(L),
  ...[0, 1, 2, 3].map((n) => new Climb(L, n)),
];
