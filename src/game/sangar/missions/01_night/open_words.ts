import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, TAKEN, type Line } from '../../words';
import { WOLF } from './words';
/** All that is spoken and shown from the yard to the far bank. */
const LP = `${MATE.name} (phone)`,
  EP = `${TAKEN.name} (phone)`;
const RADIOS = "The neighbours' radios";
export const YARD = {
  slow: [N, "Slowly. It isn't going anywhere.", '', 2.4],
  law: ['Radio', 'One law. One voice.', '', 2.8],
  all: [RADIOS, 'One law. One voice.', '', 3],
  what: [N, `What is it, ${WOLF.name}?`, '', 1.8],
  trucks: [N, 'Trucks.', '', 1.8],
  roof: [N, 'Who is that, up on the roof?', '', 2.4],
} satisfies Record<string, Line>;
export const CALL = {
  gate: [LP, "Arman! They're at our gate!", '', 2.2],
  calm: [EP, 'Good evening, Arman. Come and take my brother away from here. Not me. Him.', '', 4.8],
  open: [LP, `${TAKEN.name}, don't open!`, '', 1.8],
} satisfies Record<string, Line>;
export const CAVES: Line = ['A neighbour', 'Wrong way, son! To the caves!', '', 2.6];
/** While the third truck stands beside him. */
export const HALT = {
  now: [N, 'Not now. Not now.', '', 2.2],
  saw: ['A soldier', 'I saw something.', '', 1.9],
  village: ['The driver', 'You saw a village. Get in.', '', 2.4],
  inside: [N, 'Somebody is in there.', '', 2],
  road: ['A soldier', 'Somebody on the road!', ''] as Said,
  there: ['A soldier', 'There! By the wall!', ''] as Said,
} satisfies Record<string, Line | Said>;
export const BRIDGE = {
  sock: ['A guard', 'My left sock is wet. Only the left.', '', 2.8],
  stand: ['Second guard', 'Then stand on the right one.', '', 2.4],
  see: [N, "In the water they'd see me at once.", '', 2.4],
  go: [N, "Bark, and then run. Don't be brave.", '', 2.8],
  thanks: [N, 'Yes. Thank you.', '', 2],
} satisfies Record<string, Line>;
/** He is in the water without Gorgak. */
export const ALONE_SAY: Said = [N, `Back! Not without ${WOLF.name}!`, ''];
type Goal = [what: Pair, how: Pair, nudge?: Said];
const HOUSE: Pair = [`Run to ${MATE.name}'s house`],
  ACROSS: Pair = ['Cross the river beside the west bridge'];
/** Each names a place or a thing he can see, on the map or before him; the second line says the one thing to do there. */
export const GOAL = {
  bread: [[`Give ${WOLF.name} his bread`], ['He sits by the lamp, here in the yard'], [N, 'Come, eat.']],
  look: [['Look down into the valley'], [`${WOLF.name} hears something. Go to the yard gate`], [N, 'Something is out there. From the gate we can see it.']],
  down: [[`${MATE.name} is calling you`], [`Listen while you run. Follow ${WOLF.name} down the hill`]],
  run: [
    HOUSE,
    [`Soldiers have come for his brother ${TAKEN.name}. Follow ${WOLF.name}, he knows the way`],
    [N, 'Round the house, down through the fields and over the stream.'],
  ],
  corner: [HOUSE, ['Go between the houses in front of you, to the main road'], [N, 'Between the houses, to the road.']],
  trucks: [
    ['Hide behind this house'],
    ['Trucks with soldiers are coming. Go to the marked place and keep the wall between you and the road'],
    [N, "Get down behind the corner. They mustn't see us."],
  ],
  still: [['Stay behind the wall'], ['A soldier is searching with his light. If it falls on you he sees you, also when you crouch']],
  seen: [['He has seen something'], ['He is coming to look. Get away from there, out of his light, and put a wall between you']],
  off: [['Get off the road!'], ['They can see you. Back behind the house']],
  road: [
    ['Go to the river near the west bridge'],
    [`Cross the main road and go behind the big house. Follow ${WOLF.name}`],
    [N, 'Over the road, behind the big house, then down to the river.'],
  ],
  river: [
    [`Send ${WOLF.name} to the bridge`],
    ['He barks and draws the light away. Whoever goes into the water without him is shot'],
    [N, `${WOLF.name} can draw the light away.`],
  ],
  back: [['Get out of the water!'], [`The light has you. ${WOLF.name} has to go first`]],
  wait: [['Wait until the light turns away'], [`Stay low here. ${WOLF.name} is drawing it to the bridge`]],
  shot: [['Listen'], [`Was that for ${WOLF.name}?`]],
  shallow: [ACROSS, ['Now! Wade straight through the water'], [N, 'Through the water, straight across.']],
} satisfies Record<string, Goal>;
/** While they roll past him. */
export const PASSED = (n: number, of: number): Pair => [`Stay behind the wall. ${n} of ${of} trucks have passed`];
export const TEACH = {
  give: ['{E} to give him the bread'],
  walk: ['{W}{A}{S}{D} to walk, {Mouse} to look'],
  run: ['Hold {Shift} to run'],
  map: ['The small map shows the way. {M} opens the big one'],
  down: ['{C} to crouch'],
} satisfies Record<string, Pair>;
/** He has run, but they are after him. */
export const CAUGHT: Pair = ['The soldiers have found you.'];
export const TIP = {
  trucks: ['Stay behind the house until all five trucks are past. In the open they see you, also when you crouch.'],
  lit: ['His light was on you. Crouching makes you smaller, but it does not hide you. Keep the wall between you and him.'],
  close: ['He came close enough to see you in the dark. When he walks towards you, go back behind the house.'],
  river: [`Send ${WOLF.name} first. When the light has turned to him, go straight through the water.`],
} satisfies Record<string, Pair>;
export const LABEL = {
  wolf: [WOLF.name],
  bread: ['Give him the bread'],
  yard: ['The gate'],
  road: ['The main road'],
  bank: ['The river'],
  corner: ['Behind the corner'],
  light: ['The light on the bridge'],
  far: ['The other bank'],
  send: [`Send ${WOLF.name}`],
} satisfies Record<string, Pair>;
