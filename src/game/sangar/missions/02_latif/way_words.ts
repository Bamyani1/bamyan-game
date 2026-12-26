import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE } from '../../words';
/** What is heard and shown on the dark road. */
export const RADIO: Pair = ['Radio'],
  /** stands in until the voice is recorded */ LAW: Said = ['Radio', 'One law. One voice.'];
/** Behind his friend, to the roof. */
export const FOLLOW: [Pair, Pair] = [[`Follow ${MATE.name}`], ['He goes up on the low roof, before the first searchlight']],
  /** the whole way to the post */ REACH: [Pair, Pair] = [['Get to the police post'], ['Go from cover to cover. Wait when a light comes']],
  /** at the light, to a man who wants to leave the town; a call that the guards have already (combat/calls.ts) */ CART = 'Stay where you are!',
  /** a hint, he says nothing */ ARM: Pair = [`${MATE.name} is on the roof. His arm up: wait. He waves: go`];
