import type { Pair } from '../../../../core/read';
import { MATE } from '../../words';
/** What is heard and shown on the dark road. */
export const RADIO: Pair = ['Radio'],
  /** the voice out of every window: they take turns, and each one hides his steps as long as it lasts */ LAW = [
    'One law. One voice. Do not switch off your radio. We will find the silent house.',
    'One law. One voice. You need not speak. We speak for you.',
    'One law. One voice. The night is for sleeping. Whoever is outside has something to hide.',
    'One law. One voice. Do you know your neighbour? So do we.',
    'One law. One voice. Everybody is happy. Whoever is not happy, report to the post.',
  ];
/** What two guards say to each other while nobody is after him. He hears it only when he is near and they do not know it. */
export const OVERHEARD = [
  ["It's ten o'clock. Now he'll ring.", 'Every night?', "Every night. I wish he'd fall asleep just once."],
  ['That engineer corrected my spelling.', 'Well, was he right?', '… Yes.'],
];
/** Behind his friend, to the roof. */
export const FOLLOW: [Pair, Pair] = [[`Follow ${MATE.name}`], ['He goes up on the low roof, before the first searchlight']],
  /** the whole way to the post */ REACH: [Pair, Pair] = [['Get to the police post'], ['Go from cover to cover. Wait when a light comes']],
  /** at the light, to a man who wants to leave the town; a call that the guards have already (combat/calls.ts) */ CART = 'Stay where you are!',
  /** as long as he can be seen up there; he says nothing */ ARM: Pair = [`Watch ${MATE.name} on the roof. Arm up: wait. A wave: go`];
