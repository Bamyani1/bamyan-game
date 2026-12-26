import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, type Line } from '../../words';
import { WOLF } from './words';
/** All that is spoken and shown where four men search the shops, between Kaka and the lane. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const PATROL_SAY = {
  read: ['A guard', 'Baker. Tailor. Telephone engineer.', '', 3],
  have: ['Second guard', 'We have the engineer.', '', 2],
  why: ['A guard', 'Then why are we still here?', '', 2.2],
  long: ['Second guard', 'Because the list is long.', '', 2.4],
  too: ['The man', "I'm from Bamyan too.", '', 2.6],
  low: [N, `Rifles. Stay low, ${WOLF.name}.`, '', 2],
} satisfies Record<string, Line>;
/** `rows`: who, and whether they have been there. The name of the engineer is spelled wrong, as he says himself later. */
export const LIST = {
  head: 'BRING IN TONIGHT',
  rows: [
    ['Baker', true],
    ['Tailor', true],
    ['Farhat, telephones', true],
    ['Schoolteacher', false],
    ['Radio repairs', false],
    ['Bookseller', false],
    ['Nurse', false],
    ['Arman Mohsen', false],
  ] as [string, boolean][],
  take: ['Pick up the list'] as unknown as Pair,
};
export const LIST_SAY = {
  mine: [N, "The last one. That's my name.", '', 2.6],
  crossed: [N, 'Somebody has crossed it out.', '', 2.6],
} satisfies Record<string, Line>;
export const SAY = {
  past: [
    ['Get past the men with rifles'],
    ['Hide behind the carts and under the arches. Or take them from behind, one by one'],
    [N, "Let them walk past. When one turns his back, it's my turn.", ''],
  ],
  lose: [['They are shooting at you. Get behind something'], ['Stop them, or stay out of sight until they give up the search']],
  list: [['Pick up the list'], ['They have left it lying on the road, before the lane'], [N, 'What were they reading from?', '']],
  on: [[`Run to ${MATE.name}'s house`], ['Turn into the lane beside the big guest house'], [N, 'The lane beside the big guest house.', '']],
} as unknown as Record<'past' | 'lose' | 'list' | 'on', Goal>;
export const KEYS = {
  behind: ['{C} to creep, then {E} from behind'],
  lean: ['Hold {Q} or {E} to lean out'],
} as unknown as Record<'behind' | 'lean', Pair>;
export const LOST = ['Whoever runs is shot. Wait behind a cart until they have turned round, then creep.'] as unknown as Pair;
export const SEND = [`Send ${WOLF.name} at him`] as unknown as Pair;
