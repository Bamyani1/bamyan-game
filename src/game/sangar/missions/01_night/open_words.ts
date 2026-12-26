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
  [LP, "Arman! They're at our gate!", '', 2.2],
  [N, 'Whose gate? Yours? Why?', '', 2],
  [EP, 'Good evening, Arman. Come and take my brother away from here. Not me. Him.', '', 4.8],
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
const ROAD: Pair = ['Run down to the main road'],
  ACROSS: Pair = ['Cross the river beside the west bridge'],
  UNDER: Pair = ['Go under the bridge'],
  STREET: Pair = ['Run to the bazaar road'];
/** Each names a place or a thing he can see, on the map or before him; the second line says the one thing to do there. */
export const GOAL = {
  bread: [[`Give ${WOLF.name} his bread`], ['He sits by the lamp, here in the yard'], [N, 'Come, eat.']],
  radio: [['Listen to the radio'], ['It stands beside the lamp, on the doorstep']],
  look: [['Go to the yard gate'], [`${WOLF.name} hears something. Look down into the valley`], [N, 'Something is out there. From the gate we can see it.']],
  down: [ROAD, ['Round the wall, down through the fields and over the stream'], [N, 'Down through the fields and over the stream.']],
  run: [ROAD, [`Your friend ${MATE.name} needs you. His house is across the river`], [N, 'Round the house, down through the fields and over the stream.']],
  corner: [ROAD, ['Go between the houses in front of you'], [N, 'Between the houses, to the road.']],
  trucks: [['Hide behind the corner of this house'], ['Trucks are coming. Go to the marked corner and stay low'], [N, "Get down behind the corner. They mustn't see us."]],
  road: [
    ['Go to the river near the west bridge'],
    ['Cross the main road and go behind the big house'],
    [N, 'Over the road, behind the big house, then down to the river.'],
  ],
  river: [
    ACROSS,
    [`The bridge is guarded. Send ${WOLF.name} to draw the light away, or sneak under the bridge alone`],
    [N, `${WOLF.name} can draw the light away. Or I go under the bridge.`],
  ],
  wait: [['Wait until the light turns away'], [`Stay low here. ${WOLF.name} is drawing it to the bridge`]],
  shallow: [ACROSS, ['Now! Wade straight through the water'], [N, 'Through the water, straight across.']],
  under: [UNDER, ['Stay low and wait until the guard walks off'], [N, 'When he turns his back.']],
  under_go: [UNDER, ['Now! Into the water, close to the bridge'], [N, 'Now. Into the water.']],
  below: [UNDER, ['Stay low and go round the pillar to the other side'], [N, 'Round the pillar, close to the bridge.']],
  leave: [['Wait under the bridge'], ['The light is on the bank. Let it pass'], [N, 'Not yet. The light.']],
  leave_go: [['Run to the houses on the bank'], ['Now! Along the bank, before the light comes back'], [N, 'Now. To the houses.']],
  bank: [['Wait behind the house'], ['The light is on the bank. Let it pass'], [N, 'Not yet. The light.']],
  bank_go: [STREET, ['Now! Round the last house'], [N, 'Now. Round the last house.']],
} satisfies Record<string, Goal>;
/** While they roll past him. */
export const PASSED = (n: number, of: number): Pair => [`Stay low. ${n} of ${of} trucks have passed`];
export const TEACH = {
  give: ['{E} to give him the bread'],
  walk: ['{W}{A}{S}{D} to walk, {Mouse} to look'],
  run: ['Hold {Shift} to run'],
  map: ['The small map shows the way. {M} opens the big one'],
  down: ['{C} to crouch'],
} satisfies Record<string, Pair>;
export const TIP = {
  trucks: ['Stay behind the corner and keep down until all five trucks are past.'],
  river: [`The light can't see under the bridge. In the shallows, let ${WOLF.name} bark first.`],
} satisfies Record<string, Pair>;
export const LABEL = {
  wolf: [WOLF.name],
  bread: ['Give him the bread'],
  radio: ['The radio'],
  yard: ['The gate'],
  road: ['The main road'],
  bank: ['The river'],
  corner: ['Behind the corner'],
  shallow: ['The shallows'],
  under: ['Under the bridge'],
  out: ['Behind the houses'],
  far: ['The other bank'],
  street: ['To the bazaar road'],
  send: [`Send ${WOLF.name}`],
} satisfies Record<string, Pair>;
