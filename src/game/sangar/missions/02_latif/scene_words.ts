import type { Pair } from '../../../../core/read';
import { MATE, N, TAKEN, THEM } from '../../words';
import { STUCK } from './words';
/** What stands on the papers, the goals and the buttons of the story scenes. What is spoken is in words.ts. */
const p = (a: string, b?: string) => (b ? [[a], [b]] : [a]) as unknown;
type Goal = [Pair, Pair];
export const AIM = {
  page: p('Read their book', 'It lies open under the lamp, beside the telephone'),
  tear: p(`Take ${TAKEN.name}'s page`, 'Tear it out of the book'),
  list: p('Take the list', 'It lay in the book, beside the page'),
  lift: p('The telephone is ringing', 'Lift the receiver'),
  down: p('Put the receiver down', 'He has hung up'),
  give: p(`Give ${MATE.name} the glasses back`, `They are his brother's`),
} as Record<'page' | 'tear' | 'list' | 'lift' | 'down' | 'give', Goal>;
export const ACT = {
  page: p('Read the book'),
  tear: p('Tear the page out'),
  list: p('Take the list'),
  lift: p('Lift the receiver'),
  down: p('Put it down'),
  book: p('Their book'),
  phone: p('Telephone'),
  hide: p(`Hide ${TAKEN.name}'s glasses`),
  give: p('Give them back'),
  drink: p('Drink your tea'),
} as Record<'page' | 'tear' | 'list' | 'lift' | 'down' | 'book' | 'phone' | 'hide' | 'give' | 'drink', Pair>;
/** The visit in the tea house went wrong. */
export const SPOILT = {
  why: p('The soldier called the others.'),
  tip: p('Stand still or walk slowly while he is there. He drinks his tea and goes.'),
} as Record<'why' | 'tip', Pair>;
/** The book of the post, in the hand of a guard who can't spell. */
export const PAGE = {
  head: 'PRISONERS AND GOODS',
  first: ['Rahim, tea house', 'One old rifle. Receipt given.'],
  wrong: 'Farhat',
  who: TAKEN.name,
  what: ['Engineer', 'Refuses to work for us'],
  north: 'NORTH',
  hour: '6:00',
  by: `by order of ${THEM.leader}`,
};
/** The same list as on the first night: now everybody on it has a tick, only he has none. */
export const DONE = N;
export { MATE, STUCK };
