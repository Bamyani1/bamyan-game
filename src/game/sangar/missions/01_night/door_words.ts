import type { Pair } from '../../../../core/read';
import { MATE, TAKEN } from '../../words';
const L = MATE.name,
  E = TAKEN.name;
export const LATER = 'Eleven nights later';
export type Goal = [what: Pair, how: Pair];
export const NEAR: Pair = ["Go back to the brothers' house", ''];
export const GOAL = {
  door: [[`Go to ${L}'s door`], [`${L} and his brother ${E} live in this house`]],
  him: [[`They have ${E}`], ['Stay where you are and keep your rifle down. There are too many of them']],
  lies: [['You are too weak to get up'], [`They are taking ${E} away`]],
  things: [[`Pick up the key and ${E}'s glasses`], ['He let them fall in the dust in front of you']],
  open: [[`Let ${L} out of the storeroom`], ['The smaller door, left of the front door. Somebody hammers on it from inside']],
  mate: [[`Go to ${L}`], ['He stands before the storeroom']],
  rifle: [["Pick up Kaka's rifle"], ['It lies in the dust, where they struck you down']],
} satisfies Record<string, Goal>;
export const LABEL = {
  things: ['Pick up the key and the glasses'],
  open: ['Open the door'],
  mate: [L],
  rifle: ['Pick up the rifle'],
} satisfies Record<string, Pair>;
export const STAND: Pair = ['{C} Stand up', ''];
/** Whoever still has bullets loses them here. */
export const TAKES: [Pair, Pair] = [['They empty your rifle'], ['A soldier takes the last bullets out of it']];
