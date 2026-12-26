import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, type Line } from '../../words';
import { WOLF } from './words';
/** What is heard in the burning bazaar on the way to Kaka. */
export const STREET_SAY = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', '', 3],
  radio: ['A radio in the fire', 'One law. One voice.', '', 2.8],
} satisfies Record<string, Line>;
/** He has the rifle and goes on. */
export const ONWARD: [what: Pair, how: Pair, nudge?: Said] = [
  [`Run to ${MATE.name}'s house`],
  [`Down the bazaar street. ${WOLF.name} runs ahead`],
  [N, `${MATE.name} is waiting. Down the street.`, ''],
];
