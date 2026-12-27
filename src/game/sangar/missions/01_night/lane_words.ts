import type { Pair } from '../../../../core/read';
import { MATE } from '../../words';
import { WOLF } from './words';
/** All that is shown in the lane before Latif's house. */
type Goal = [what: Pair, how: Pair];
/** The third round is gone. */
export const EMPTY: [Pair, Pair] = [['The rifle is empty'], ['You have only your fists now']];
/** The others in the street have heard it. */
export const COME: [Pair, Pair] = [['More men are coming'], ['They come out of the bazaar street, behind you']];
export const SAY = {
  lamp: [[`Take out the guards at ${MATE.name}'s door`], ['If they see you, more men come. Shoot out the lamp, or creep round the guest house']],
  men: [[`Stop the guards at ${MATE.name}'s door`], [`They have orders not to shoot. Rifle, fists, and ${WOLF.name}`]],
} as unknown as Record<'lamp' | 'men', Goal>;
export const KEYS = {
  lean: ['Hold {Q} or {E} to lean out'],
  lamp: ['Hold {RightClick} to aim at the lamp, {Click} to shoot'],
  behind: ['{C} to creep up, then {E} from behind'],
  hit: ['{Click} to hit, hold {Q} to guard'],
} as unknown as Record<'lean' | 'lamp' | 'behind' | 'hit', Pair>;
export const LOST = ['Five men are too many at once. Put out the lamp or come from behind, one by one, and send Gorgak at one of them.'] as unknown as Pair;
export const NAME = { lamp: ['The lamp'], knock: ['Knock him out'], sees: ['Somebody sees something'] } as unknown as Record<'lamp' | 'knock' | 'sees', Pair>;
