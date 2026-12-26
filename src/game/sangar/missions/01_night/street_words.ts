import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { K, N, type Line } from '../../words';
/** All that is spoken and shown in the burning bazaar, up to the mouth of the lane. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const STREET_SAY = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', '', 3],
} satisfies Record<string, Line>;
export const KAKA = {
  help: [K, 'Arman! Over here!', '', 1.8],
  beam: [K, 'Not my back. The beam.', '', 2],
  roof: [K, 'Forty years I said this roof needs repairing.', '', 3],
  father: [K, "It was my father's.", '', 2],
  three: [K, 'Three bullets. Bring it back.', '', 2.4],
  go: [N, "I'll go.", '', 1.4],
  course: [K, "Of course you'll go.", '', 2],
} satisfies Record<string, Line>;
export const SAY = {
  beam: [['Lift the beam off Kaka Rahim'], ['He lies in front of the burning house'], [K, 'Here, Arman! In front of the burning house!', '']],
  stay: [['Stay with Kaka Rahim'], ['He has something for you']],
  rifle: [['Take the rifle from Kaka Rahim'], ['He holds it out to you'], [K, 'Arman! The rifle.', '']],
} as unknown as Record<'beam' | 'stay' | 'rifle', Goal>;
export const KEYS = {
  rifle: ['Hold {RightClick} to aim. {V} puts the gun away'],
} as unknown as Record<'rifle', Pair>;
export const NAME = { kaka: [K], lift: ['Lift the beam'], rifle: ['Take the rifle'] } as unknown as Record<'kaka' | 'lift' | 'rifle', Pair>;
