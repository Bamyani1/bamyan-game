import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, type Line } from '../../words';
import { WOLF } from './words';
/** All that is spoken and shown where three men search the shops, between Kaka and the lane. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const PATROL_SAY = {
  order: ['A guard', 'Every shop. Whoever runs, shoot.', '', 2.6],
  low: [N, `Rifles. Stay low, ${WOLF.name}.`, '', 2],
} satisfies Record<string, Line>;
export const SAY = {
  past: [
    ['Get past the three men with rifles'],
    ['Hide behind the carts and under the arches. Or take them from behind, one by one'],
    [N, "Let them walk past. When one turns his back, it's my turn.", ''],
  ],
  lose: [['They are shooting at you. Get behind something'], ['Stop them, or stay out of sight until they give up the search']],
  on: [[`Run to ${MATE.name}'s house`], ['Turn into the lane beside the big guest house'], [N, 'The lane beside the big guest house.', '']],
} as unknown as Record<'past' | 'lose' | 'on', Goal>;
export const KEYS = {
  behind: ['{C} to creep, then {E} from behind'],
  lean: ['Hold {Q} or {E} to lean out'],
} as unknown as Record<'behind' | 'lean', Pair>;
export const LOST = ['Whoever runs is shot. Wait behind a cart until they have turned round, then creep.'] as unknown as Pair;
export const SEND = [`Send ${WOLF.name} at him`] as unknown as Pair;
