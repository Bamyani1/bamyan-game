import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, TAKEN, type Line } from '../../words';
/** All that is spoken and shown in the lane before Latif's house. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const MEN_SAY = {
  order: ['A guard', `The commander said no shooting. He wants ${TAKEN.name}, the engineer, without a scratch.`, '', 4.2],
  tired: ['Second guard', 'And who pays for my shoes? I walked through a river.', '', 3.2],
  look: ['Second guard', "I can't see my own hands. You go first.", '', 2.6],
  who: ['A guard', "There he is! Don't shoot! Take him with your hands!", '', 2.8],
  /* over their heads */ dark: "The lamp! Who's there?",
  shot: 'That was close! Find him!',
  dog: 'Get it off me!',
} satisfies Record<string, Line | string>;
export const EMPTY: Said = [N, 'Empty. Fists.', ''];
export const SAY = {
  lamp: [
    [`Get past the two guards at ${MATE.name}'s door`],
    ['Shoot out the lamp, or go round the guest house'],
    [N, 'One bullet for the lamp. Or round the guest house, past the small fire, to their backs.', ''],
  ],
  men: [['Stop the two guards at the door'], ['They have orders not to shoot. Use the rifle or your fists'], [N, 'Hit them, and keep your guard up.', '']],
} as unknown as Record<'lamp' | 'men', Goal>;
export const KEYS = {
  lean: ['Hold {Q} or {E} to lean out'],
  lamp: ['Hold {RightClick} to aim at the lamp, {Click} to shoot'],
  behind: ['{C} to creep up, then {E} from behind'],
  hit: ['{Click} to hit, hold {Q} to guard'],
} as unknown as Record<'lean' | 'lamp' | 'behind' | 'hit', Pair>;
export const LOST = ["They have orders not to shoot. Put out the lamp first, or come from behind."] as unknown as Pair;
export const NAME = { lamp: ['The lamp'], knock: ['Knock him out'], sees: ['Somebody sees something'] } as unknown as Record<
  'lamp' | 'knock' | 'sees',
  Pair
>;
