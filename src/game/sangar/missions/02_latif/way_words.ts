import type { Pair } from '../../../../core/read';
import { MATE } from '../../words';
/** What is shown on the dark road; what is heard there stands in script.ts. */
export const FOLLOW: [Pair, Pair] = [[`Follow ${MATE.name}`], ['He goes up on the low roof, before the first searchlight']],
  /** where the searchlight cannot see him */ CART: [Pair, Pair] = [['Get behind the cart'], ['The searchlight comes back. {C} to crouch']],
  CART_AT: Pair = ['The cart'],
  /** the whole way to the post */ REACH: [Pair, Pair] = [['Get to the police post'], ['Go from cover to cover. Wait when a light comes']],
  /** the same goal, close to it */ GUARDED: Pair = ['A guard stands at the hut. Creep up behind him, or throw a stone to lead him away'],
  /** as long as he can be seen up there */ ARM: Pair = [`Watch ${MATE.name} on the roof. Hand up: wait. A wave: go`];
