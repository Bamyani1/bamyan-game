import type { Pair } from '../../../../core/read';
import { MATE } from '../../words';
import { WOLF } from './words';
/** All that is shown where four men search the shops, between Kaka and the lane. */
type Goal = [what: Pair, how: Pair];
/** `rows`: who, and whether they have been there. Baker, tailor, engineer (Farhad, misspelled), teacher, radio repairs, bookseller, nurse: the text under it and the page in mission two keep this order. 6.2 reads out the first three. */
export const LIST = {
  head: 'BRING IN TONIGHT',
  rows: [
    ['Aziz Noori', true],
    ['Khalil Sadiqi', true],
    ['Farhat', true],
    ['Karim Sultani', false],
    ['Nasir Ahmadi', false],
    ['Yusuf Hakimi', false],
    ['Halima Rasuli', false],
    ['Arman Mohsen', false],
  ] as [string, boolean][],
  take: ['Pick up the list'] as unknown as Pair,
};
export const SAY = {
  past: [['Get past the men with rifles'], ['Hide behind the carts and under the arches. Or take them from behind, one by one']],
  lose: [['They are shooting at you. Get behind something'], ['Stop them, or stay out of sight until they give up the search']],
  list: [['Pick up the list'], ['The one they were reading from. It lies on the road, before the lane']],
  on: [[`Run to ${MATE.name}'s house`], ['Turn into the lane beside the big guest house']],
} as unknown as Record<'past' | 'lose' | 'list' | 'on', Goal>;
export const KEYS = {
  behind: ['{C} to creep, then {E} from behind'],
  lean: ['Hold {Q} or {E} to lean out'],
} as unknown as Record<'behind' | 'lean', Pair>;
export const LOST = ['Whoever runs is shot. Wait behind a cart until they have turned round, then creep.'] as unknown as Pair;
export const SEND = [`Send ${WOLF.name} at him`] as unknown as Pair;
/** They have noticed something, but not him; and what is left to him without a bullet. */
export const MORE = {
  stir: [['They are searching the street'], ['Keep low and out of sight. They do not know where you are']],
  bare: [SAY.lose[0], [`Your rifle is empty. Send ${WOLF.name}, or hide until they give up the search`]],
} as unknown as Record<'stir' | 'bare', Goal>;
