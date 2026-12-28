import type { Pair } from '../../../../core/read';
import { K, MATE } from '../../words';
import { WOLF } from './words';
/** All that is shown in the burning bazaar, up to the mouth of the lane. */
type Goal = [what: Pair, how: Pair];
export const SAY = {
  beam: [['Lift the beam off Kaka Rahim'], ['Your old friend is stuck under it. Take hold of the free end, by the road']],
  up: [['Help Kaka Rahim up'], ['Give him your hand']],
  stay: [['Stay with Kaka Rahim'], ['He has something for you']],
  rifle: [['Take the rifle from Kaka Rahim'], ['He holds it out to you']],
} satisfies Record<string, Goal>;
/** He has the rifle and goes on. */
export const ONWARD: Goal = [[`Run to ${MATE.name}'s house`], [`Down the bazaar street. ${WOLF.name} runs ahead`]];
export const KEYS = {
  rifle: ['The rifle is on your back. Hold {RightClick} to aim it, {V} puts it away'],
} as unknown as Record<'rifle', Pair>;
export const NAME = { kaka: [K], lift: ['Hold to lift the beam'], up: ['Help him up'], rifle: ['Take the rifle'] } as unknown as Record<
  'kaka' | 'lift' | 'up' | 'rifle',
  Pair
>;
