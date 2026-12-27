import type { Pair } from '../../../../core/read';
/** What stands on the screen while they get off the hill. */
type Goal = [what: Pair, how: Pair];
export const GOAL: Record<'pass' | 'net' | 'shake', Goal> = {
  pass: [['Get to the pass with Gorgak'], ['Go from rock to rock. Gorgak can pull the men away']],
  net: [['Cut Gorgak free'], ['They are dragging him away. Go to him and press {E}']],
  shake: [['Shake them off'], ['They must not see which way you go down. Get behind a rock and out of their eyes, or beat them']],
};
export const PASS_SIGN: Pair = ['The pass'];
/** What Gorgak does there where Arman looks. */
export const SEND: Record<'past' | 'howl' | 'there', Pair> = {
  past: ['Gorgak: run past him'],
  howl: ['Gorgak: howl from there'],
  there: ['Gorgak: go there'],
};
export const TEACH: Record<'low' | 'send' | 'near' | 'rest', Pair> = {
  low: ['Crouch with {C}: they see you later'],
  send: ['Look at a man, at the ridge or at the ground, {E}: Gorgak runs there'],
  rest: ['He limps. After a short run he has to lie down: wait beside him'],
  near: ['Gorgak beside you: from afar they do not shoot, they want him alive'],
};
export const CUT: Pair = ['Cut the net'];
export const SEES: Pair = ['They see something'];
/** After a loss. */
export const TAKEN: [why: Pair, tip: Pair] = [
  ['They dragged Gorgak away in a net.'],
  ['Run to him at once and cut the net. While you are beside him they do not shoot from afar.'],
];
export const TIP: Pair = ['Keep Gorgak beside you: they want him alive and do not shoot from afar. If you shoot, he runs for cover.'];
