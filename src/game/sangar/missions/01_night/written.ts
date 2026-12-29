import type { Pair } from '../../../../core/read';
import { K, MATE } from '../../words';
import { WOLF } from './words';
/** What he reads while he plays on, without a voice: who says it or what it is about, and the text. */
export const WRITTEN = {
  neighbour: [['Your neighbour'], ['Arman! The Dark Army is coming here tonight! They take teachers, doctors, engineers.']],
  road: [['Your neighbour'], [`${MATE.name} and his brother are still down there? Then go, my boy. God keep you!`]],
  guards: [['Two guards on the bridge'], ['One complains about his wet boots. The other keeps the light on the water, so that nobody gets across.']],
  send: [[`You tell ${WOLF.name}`], ['Go over there and make some noise. Then run, and come back quick. Good boy!']],
  kaka: [[K], [`Soldiers just went to ${MATE.name}'s house. Wait, I have something for you.`]],
  fourth: [['The box of bullets'], [`Three bullets, and room for a fourth. ${K} won't say what became of it.`]],
  goodbye: [[K], ['You promise to bring it back? Never mind the rifle, my boy. Be careful, and come back in one piece yourself.']],
  list: [["The soldiers' list"], ['Baker, tailor, teacher: all of them your own people. The last name is yours, and somebody has crossed it out. Who?']],
  door: [[`${MATE.name}, behind the door`], ["Arman? Where's Farhad? Is he all right? Did you see him? Why don't you say anything?"]],
} satisfies Record<string, [Pair, Pair]>;
