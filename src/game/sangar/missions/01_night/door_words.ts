import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { B, MATE, N, TAKEN, type Line } from '../../words';
const L = MATE.name,
  E = TAKEN.name;
/** Nobody reads his name before Jan Mohsen says it. */
export const SOMEONE = 'A man at the door';
/** At the door of the brothers. */
export const TAKE = {
  hands: [SOMEONE, 'Careful with his hands.', '', 2.4],
  spelled: [E, 'You have spelled my name wrong on your list.', '', 3.4],
  not: [SOMEONE, "Not that one. He's from here.", '', 2.8],
  who: [N, '... Jawad?', '', 2.2],
  roof: [B, 'Go home, Arman. How is your roof?', '', 3.2],
  marble: [N, 'Our marble. He still has it.', '', 2.6],
  key: [E, 'Arman. The key to the storeroom is under the step. He will be angry.', '', 4.6],
  wolf: [N, 'Gorgak!', '', 1.6],
} satisfies Record<string, Line>;
/** At the storeroom. */
export const STORE_SAY = {
  lens: [N, 'One lens is cracked.', '', 1.9],
  call: [L, 'Farhad? Is it over?', '', 2.4],
  me: [N, "Sohrab. It's me.", '', 1.8],
  shout: [L, 'Farhad!', '', 1.8],
} satisfies Record<string, Line>;
/** At the wall of the house, afterwards. */
export const AFTER = {
  locked: [L, 'He locked me in. He made tea, he said "fetch the sugar", and he locked me in.', '', 5.6],
  who: [L, 'Did you see who led them?', '', 2.4],
  dark: [N, 'It was dark.', '', 2.2],
  see: [L, "He can't see a thing without these.", '', 3],
  bring: [N, "Then we'll bring them to him.", '', 3],
  many: [L, 'How many bullets have you got?', '', 2.6],
  none: [N, 'None.', '', 1.6],
  start: [L, 'Then we start with that.', '', 2.8],
} satisfies Record<string, Line>;
export const LATER = 'Eleven nights later';
export type Goal = [what: Pair, how: Pair, nudge?: Said];
export const NEAR: Pair = ["Go back to the brothers' house", ''];
/** He walks off while they talk. */
export const BACK: Pair = [`Go back to ${L}`, ''];
export const GOAL = {
  door: [
    [`Go to ${L}'s door`, ''],
    [`${L} and his brother ${E} live in this house`, ''],
  ],
  glasses: [
    [`Pick up ${E}'s glasses`, ''],
    ['They glint in the dust, to the right of the front door', ''],
    [N, 'His glasses.', ''],
  ],
  key: [
    ['Get the key to the storeroom', ''],
    ['Under the step of the smaller door, left of the front door', ''],
    [N, 'Under the step, he said.', ''],
  ],
  open: [
    ['Open the storeroom door', ''],
    ['The key fits. Somebody hammers on it from inside', ''],
  ],
  mate: [
    [`Follow ${L}`, ''],
    ['He ran up the lane after the truck', ''],
    [N, "He won't catch it.", ''],
  ],
  back: [
    [`Walk back with ${L}`, ''],
    ['He is going back to the house', ''],
  ],
} satisfies Record<string, Goal>;
export const LABEL = {
  glasses: ['Pick up the glasses', ''],
  key: ['Feel under the step', ''],
  open: ['Open the door', ''],
  mate: [L, ''],
} satisfies Record<string, Pair>;
/** Twelve seconds after the blow. */
export const STAND: Pair = ['{C} Stand up', ''];
