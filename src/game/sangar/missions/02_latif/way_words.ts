import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE } from '../../words';
/** What is heard and shown on the dark road. */
export const RADIO: Pair = ['Radio'],
  /** stands in until the voice is recorded */ LAW: Said = ['Radio', 'One law. One voice.'];
/** Behind his friend, to the roof. */
export const FOLLOW: [Pair, Pair] = [[`Follow ${MATE.name}`], ['He goes up on the low roof, before the first searchlight']],
  /** the whole way to the post */ REACH: [Pair, Pair] = [['Get to the police post'], ['Go from cover to cover. Wait when a light comes']],
  /** at the light, to a man who wants to leave the town */ CART = { stop: 'Stop! Nobody leaves the town!', shot: 'Leave the cart! Go home!' },
  /** before he goes in and up */ ARM: Said = [MATE.name, "I'm going up on the roof. Watch my arm: held up, you wait. When I wave you on, go."];
