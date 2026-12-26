import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { K, MATE, type Line } from '../../words';
/** All that is spoken and shown in the burning bazaar, up to the mouth of the lane. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const STREET_SAY = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', '', 3],
} satisfies Record<string, Line>;
export const KAKA = {
  help: [K, 'Arman! Over here!', '', 1.8],
  beam: [K, 'Not my back. The beam.', '', 2],
  glasses: [K, 'Sixty glasses. I washed them this evening.', '', 3.2],
  legs: [K, `I have two legs. ${MATE.name} has nobody.`, '', 3],
  three: [K, 'Three bullets.', '', 1.6],
  father: [K, 'My father never fired it at a man. I was proud of that.', '', 3.8],
  ask: [K, "Don't ask.", '', 1.6],
  back: [K, 'Bring it back yourself.', '', 2.4],
} satisfies Record<string, Line>;
export const SAY = {
  beam: [['Lift the beam off Kaka Rahim'], ['At the free end of the beam, by the road'], [K, 'Here, Arman! In front of the burning house!', '']],
  up: [['Help Kaka Rahim up'], ['Give him your hand']],
  stay: [['Stay with Kaka Rahim'], ['He has something for you']],
  rifle: [['Take the rifle from Kaka Rahim'], ['He holds it out to you'], [K, 'Arman! The rifle.', '']],
} as unknown as Record<'beam' | 'up' | 'stay' | 'rifle', Goal>;
export const KEYS = {
  rifle: ['Hold {RightClick} to aim. {V} puts the gun away'],
} as unknown as Record<'rifle', Pair>;
export const NAME = { kaka: [K], lift: ['Hold to lift the beam'], up: ['Help him up'], rifle: ['Take the rifle'] } as unknown as Record<
  'kaka' | 'lift' | 'up' | 'rifle',
  Pair
>;
