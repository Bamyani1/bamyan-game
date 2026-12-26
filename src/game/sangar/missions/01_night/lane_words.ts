import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, TAKEN, type Line } from '../../words';
import { WOLF } from './words';
/** All that is spoken and shown in the lane before Latif's house. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const MEN_SAY = {
  order: ['A guard', `The commander said no shooting. He wants ${TAKEN.name}, the engineer, without a scratch.`, '', 4.2],
  /* out of the house, calm and polite, while they take him */ voice: [`${TAKEN.name}, inside`, 'Mind the step. It is loose.', '', 3],
  young: ['Young guard', 'What did he do?', '', 1.9],
  old: ['A guard', 'He knows how things work. That is enough.', '', 3.2],
  tired: ['Second guard', 'And who pays for my shoes? I walked through a river.', '', 3.2],
  look: ['Second guard', "I can't see my own hands. You go first.", '', 2.6],
  who: ['A guard', "There he is! Don't shoot! Take him with your hands!", '', 2.8],
  come: ['A guard', 'You two in the street! Over here!', ''],
  /* over their heads */ dark: "The lamp! Who's there?",
  shot: 'That was close! Find him!',
  dog: 'Get it off me!',
} satisfies Record<string, Line | Said | string>;
/** To his own hands, when it is over. */
export const HANDS: Line = [N, 'Come on. Come on.', '', 2.2];
export const EMPTY: Said = [N, 'Empty. Fists.', ''];
export const SAY = {
  lamp: [
    [`Take out the guards at ${MATE.name}'s door`],
    ['If they see you, more men come. Shoot out the lamp, or creep round the guest house'],
    [N, 'One bullet for the lamp. Or round the guest house, past the small fire, to their backs.', ''],
  ],
  men: [
    [`Stop the guards at ${MATE.name}'s door`],
    [`They have orders not to shoot. Rifle, fists, and ${WOLF.name}`],
    [N, 'Hit them, and keep your guard up.', ''],
  ],
} as unknown as Record<'lamp' | 'men', Goal>;
export const KEYS = {
  lean: ['Hold {Q} or {E} to lean out'],
  lamp: ['Hold {RightClick} to aim at the lamp, {Click} to shoot'],
  behind: ['{C} to creep up, then {E} from behind'],
  hit: ['{Click} to hit, hold {Q} to guard'],
} as unknown as Record<'lean' | 'lamp' | 'behind' | 'hit', Pair>;
export const LOST = ['Five men are too many at once. Put out the lamp or come from behind, one by one, and send Gorgak at one of them.'] as unknown as Pair;
export const NAME = { lamp: ['The lamp'], knock: ['Knock him out'], sees: ['Somebody sees something'] } as unknown as Record<'lamp' | 'knock' | 'sees', Pair>;
