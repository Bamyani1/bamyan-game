import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { K, MATE, N, TAKEN, type Line } from '../../words';
/** All that is spoken and shown from the burning bazaar to the men at Latif's door. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
export const KAKA = {
  help: [K, 'Jan! Over here! This beam is lying on my good coat.', '', 3.2],
  lift: [K, 'Not my back. The beam.', '', 2],
  why: [K, `They want ${TAKEN.name} alive. He built every telephone in this country.`, '', 3.8],
  rifle: [K, "It was my father's. Three bullets. Bring it back.", '', 4],
  go: [N, "I'll go.", '', 1.6],
  course: [K, "Of course you'll go.", '', 2],
} satisfies Record<string, Line>;
export const MEN_SAY = {
  order: ['A guard', 'The commander said no shooting near the engineer. He wants him without a scratch.', '', 4.2],
  tired: ['Second guard', 'And who pays for my shoes? I walked through a river.', '', 3.2],
  dark: ['A guard', "The lamp! Who's there?", '', 2],
  look: ['Second guard', "I can't see my own hands. You go first.", '', 2.6],
  shot: ['A guard', 'That was close! Find him!', '', 2],
  who: ['A guard', "There he is! Don't shoot! Take him with your hands!", '', 2.8],
  dog: ['Second guard', 'Get it off me!', '', 2],
} satisfies Record<string, Line>;
export const EMPTY: Said = [N, 'Empty. Fists.', ''];
export const SAY = {
  beam: [['Help Kaka Qurban'], ['Lift the beam off him'], [K, 'Here, Jan! In front of the burning house!', '']],
  lamp: [[`Get to ${MATE.name}'s door`], ['The lamp first. In the dark they see badly'], [N, 'The lamp on the truck. One bullet.', '']],
  dark: [['Stop the two men at the door'], ['It is dark. They are looking for you'], [N, 'From behind, one after the other.', '']],
  men: [['Stop the two men at the door'], ["They mustn't shoot, but they hit hard"], [N, 'Hit them, and keep your guard up.', '']],
} as unknown as Record<'beam' | 'lamp' | 'dark' | 'men', Goal>;
export const KEYS = {
  rifle: ['{V} takes the gun, hold {RightClick} to aim, {Click} to shoot'],
  lamp: ['Hold {RightClick} to aim at the lamp, {Click} to shoot'],
  behind: ['{C} to creep up, then {E} from behind'],
  hit: ['{Click} to hit, hold {Q} to guard'],
} as unknown as Record<'rifle' | 'lamp' | 'behind' | 'hit', Pair>;
export const LOST = {
  gate: ['Shoot the lamp from the lane, then wait in the dark. Knock one man out from behind before the other sees you.'],
} as unknown as Record<'gate', Pair>;
export const NAME = { kaka: [K], lamp: ['The lamp'] } as unknown as Record<'kaka' | 'lamp', Pair>;
