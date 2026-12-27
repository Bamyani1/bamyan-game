import type { Pair } from '../../../../core/read';
import { MATE, TAKEN } from '../../words';
import { WOLF } from './words';
/** All that is shown from the yard to the far bank; what is spoken stands in script.ts. */
type Goal = [what: Pair, how: Pair];
const HOUSE: Pair = [`Run to ${MATE.name}'s house`],
  ACROSS: Pair = ['Cross the river beside the west bridge'];
/** Each names a place or a thing he can see, on the map or before him; the second line says the one thing to do there. */
export const GOAL = {
  bread: [[`Give ${WOLF.name} his bread`], ['Your wolf sits by the lamp, here in the yard']],
  look: [['Look down into the valley'], ['From the yard gate you can see it. Your neighbour says the Dark Army is coming']],
  down: [['Run down the hill'], [`Your friend ${MATE.name} is on the phone. Listen while you run, and follow ${WOLF.name}`]],
  run: [HOUSE, [`Soldiers have come for his brother ${TAKEN.name}, the engineer. Follow ${WOLF.name}, he knows the way`]],
  corner: [HOUSE, ['Go between the houses in front of you, to the main road']],
  trucks: [['Hide behind this house'], ['Trucks with soldiers are coming. Go to the marked place and keep the wall between you and the road']],
  still: [['Stay behind the wall'], ['A soldier is searching with his light. If it falls on you he sees you, also when you crouch']],
  seen: [['He has seen something'], ['He is coming to look. Get away from there, out of his light, and put a wall between you']],
  off: [['Get off the road!'], ['They can see you. Back behind the house']],
  slip: [['Slip behind the last truck'], ['The soldier is coming to look. Go round the back of the house and over the road where nobody looks']],
  road: [['Go to the river near the west bridge'], [`${MATE.name} lives on the other side. Cross the main road and follow ${WOLF.name} behind the big house`]],
  guards: [['Stay on this bank'], ['Two guards and a light watch the water. In the water they would see you']],
  river: [[`Send ${WOLF.name} to the bridge`], ['He barks and draws the light away. Whoever goes into the water without him is shot']],
  back: [['Get out of the water!'], [`The light has you. ${WOLF.name} has to go first`]],
  wait: [['Wait until the light turns away'], [`Stay low here. ${WOLF.name} is drawing it to the bridge`]],
  alive: [['Get out of the water'], [`${WOLF.name} is alive. He is coming back to you`]],
  shallow: [ACROSS, ['Now! Wade straight through the water']],
} satisfies Record<string, Goal>;
/** While they roll past him. */
export const PASSED = (n: number, of: number): Pair => [`Stay behind the wall. ${n} of ${of} trucks have passed`];
export const TEACH = {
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
  corner: ['Behind the house'],
  over: ['Over the road'],
  far: ['The other bank'],
  send: [`Send ${WOLF.name}`],
} satisfies Record<string, Pair>;
