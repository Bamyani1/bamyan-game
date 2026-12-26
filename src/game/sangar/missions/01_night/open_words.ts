import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, TAKEN, type Line } from '../../words';
import { WOLF } from './words';
/** All that is spoken and shown from the yard to the far bank. */
const LP = `${MATE.name} (phone)`,
  EP = `${TAKEN.name} (phone)`,
  FAR = 'A guard';
export const YARD = {
  slow: [N, "Slowly. It isn't going anywhere.", '', 2.4],
  law: ['Radio', 'One law. One voice.', '', 2.8],
  what: [N, `What is it, ${WOLF.name}?`, '', 1.8],
  trucks: [N, 'Trucks.', '', 1.8],
} satisfies Record<string, Line>;
export const CALL = [
  [LP, "Jan! They're at our gate!", '', 2.2],
  [N, 'Whose gate? Yours? Why?', '', 2],
  [EP, 'Good evening, Jan. Come and take my brother away from here. Not me. Him.', '', 4.8],
] satisfies Line[];
export const DEAD = [
  [N, `${TAKEN.name}? ${TAKEN.name}!`, '', 1.8],
  [N, `${TAKEN.name} built the telephones of this whole country. What do they want from him?`, '', 4.6],
] satisfies Line[];
export const CAVES: Line = ['A neighbour', 'Wrong way, son! To the caves!', '', 2.6];
export const BRIDGE = {
  see: [N, "Two guards and a lamp. And it's dark under the bridge.", '', 3],
  stay: [N, `Stay, ${WOLF.name}. Wait for me.`, '', 2],
  go: [N, `Go, ${WOLF.name}. Make some noise.`, '', 2],
  dog: [FAR, 'There! Ah. Only a dog.', '', 2],
  sock: [FAR, 'My left sock is wet. Only the left.', '', 2.8],
  dry: ['Second guard', 'Then stand on the right one.', '', 2.4],
} satisfies Record<string, Line>;
type Goal = [what: Pair, how: Pair, nudge?: Said];
const HOME: Pair = [`Get to ${MATE.name}'s house`];
export const GOAL = {
  bread: [[`Give ${WOLF.name} his bread`], ['He is by the lamp'], [N, 'Come, eat.']],
  look: [[`See what ${WOLF.name} hears`], ['From the gate you can see the valley'], [N, 'Something is out there.']],
  yard: [HOME, ['Out through the yard gate'], [N, "The gate's open. Now."]],
  run: [HOME, ['Across the river, by the bus station'], [N, 'Round the house and down through the fields.']],
  down: [HOME, ['Across the river, by the bus station'], [N, 'Over the stream, then to the main road.']],
  corner: [HOME, ['The main road is behind these houses'], [N, 'Between the houses, to the road.']],
  trucks: [['Let the trucks pass'], ['Stay down behind the corner'], [N, "Get down. They mustn't see us."]],
  road: [HOME, ['Cross the road'], [N, 'Over the road, then to the river.']],
  round: [HOME, ['Behind the big house, to the river'], [N, 'Behind the big house, then down to the river.']],
  river: [['Get across the river'], [`Send ${WOLF.name} to draw the light, or go under the bridge alone`], [N, 'The shallows, or under the bridge.']],
  wait: [['Wait until the light turns away'], ['Stay down on the bank']],
  shallow: [['Get across the river'], ['Now! Straight through the water'], [N, 'Through the water, straight across.']],
  under: [['Get under the bridge'], ['Stay low and wait until the guard walks off'], [N, 'When he turns his back.']],
  under_go: [['Get under the bridge'], ['Now! Into the water, close to the bridge'], [N, 'Now. Into the water.']],
  below: [['Get through under the bridge'], ['Stay low in the dark, round the pillar'], [N, 'Round the pillar, close to the bridge.']],
  leave: [['Wait until the light has passed'], ['Stay under the bridge'], [N, 'Not yet. The light.']],
  leave_go: [['Get away from the bridge'], ['Now! Run along the bank to the houses'], [N, 'Now. To the houses.']],
  bank: [['Get to the street'], ['Wait behind the house until the light has passed'], [N, 'Not yet. The light.']],
  bank_go: [['Get to the street'], ['Now! Round the last house'], [N, 'Now. Round the last house.']],
} satisfies Record<string, Goal>;
export const TEACH = {
  give: ['{E} to give him the bread'],
  walk: ['{W}{A}{S}{D} to walk, {Mouse} to look'],
  run: ['Hold {Shift} to run'],
  down: ['{C} to crouch'],
} satisfies Record<string, Pair>;
export const TIP = {
  trucks: ['Stay behind the corner and keep down until all five trucks are past.'],
  river: [`The light can't see under the bridge. In the shallows, let ${WOLF.name} bark first.`],
} satisfies Record<string, Pair>;
export const LABEL = {
  wolf: [WOLF.name],
  bread: ['Give him the bread'],
  yard: ['The gate'],
  home: ['This way'],
  corner: ['Behind the corner'],
  shallow: ['The shallows'],
  under: ['Under the bridge'],
  out: ['Behind the houses'],
  far: ['Other bank'],
  send: [`Send ${WOLF.name}`],
} satisfies Record<string, Pair>;
