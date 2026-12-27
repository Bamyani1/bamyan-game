import type { Pair } from '../../../../core/read';
import { K, MATE, TAKEN } from '../../words';
import { STUCK } from './words';
/** What stands on the papers, the goals and the buttons of the story scenes. What is spoken is in words.ts. */
const p = (a: string, b?: string) => (b ? [[a], [b]] : [a]) as unknown;
type Goal = [Pair, Pair];
const KAKA = K.split(' ')[0];
export const AIM = {
  page: p('Read the list of the prisoners', 'It lies on the desk, beside the telephone'),
  tear: p('Take the list of the prisoners', `${MATE.name} has to see it`),
  list: p("Take the soldiers' list", 'Your own name is on it'),
  lift: p('The telephone is ringing', 'Lift the receiver'),
  down: p('Put the receiver down', 'He has hung up'),
  hide: p(`Hide ${TAKEN.name}'s eyeglasses`, `${MATE.name} has them in his hand, and a soldier is coming`),
  still: p('Stand still', 'Let the soldier drink his tea'),
  give: p(`Give ${MATE.name} the eyeglasses back`, `They are his brother's`),
  hut: p('Go to the police post', `${TAKEN.name} must be in the hut`),
  come: p(`Wait for ${MATE.name} and ${KAKA}`, 'They are running to the hut'),
  call: p(`Let ${KAKA} answer the telephone`, 'Stay quiet, the caller must take him for a guard'),
  talk: p(`Listen to ${KAKA}`, 'The caller believed him'),
  tell: p(`Give ${MATE.name} the list of the prisoners`, `His brother's name is on it`),
  gun: p(`Give ${KAKA} his rifle`, 'It is on your back'),
} as Record<'page' | 'tear' | 'list' | 'lift' | 'down' | 'hide' | 'still' | 'give' | 'hut' | 'come' | 'call' | 'talk' | 'tell' | 'gun', Goal>;
export const ACT = {
  page: p('Read the list'),
  tear: p('Take it'),
  list: p('Take it'),
  lift: p('Lift the receiver'),
  down: p('Put it down'),
  book: p('List of the prisoners'),
  paper: p("The soldiers' list"),
  phone: p('Telephone'),
  hide: p(`Hide ${TAKEN.name}'s eyeglasses`),
  give: p('Give them back'),
  drink: p('Drink your tea'),
  tell: p('Give him the list'),
  gun: p('Give him the rifle'),
} as Record<'page' | 'tear' | 'list' | 'lift' | 'down' | 'book' | 'paper' | 'phone' | 'hide' | 'give' | 'drink' | 'tell' | 'gun', Pair>;
/** The visit in the tea house went wrong. */
export const SPOILT = {
  why: p('The soldier called the others.'),
  tip: p('Stand still or walk slowly while he is there. He drinks his tea and goes.'),
} as Record<'why' | 'tip', Pair>;
/** What Kaka got for his rifle. */
export const RECEIPT = ['RECEIPT', 'Rahim, tea house', 'One old rifle'];
/** The prisoners of the post, in the hand of a guard who can't spell. Kaka's neighbour is the last of them. */
export const PAGE = {
  head: 'PRISONERS',
  wrong: 'Farhat',
  who: TAKEN.name,
  what: ['Telephone engineer', 'Refuses to work for us'],
  north: 'Taken north today, 6:00',
  rows: ['Karim, schoolteacher', 'Nasir, radio repairs', 'Yusuf, bookseller', 'and the neighbour who hid them'],
  all: 'All north, 6:00',
};
export { MATE, STUCK };
