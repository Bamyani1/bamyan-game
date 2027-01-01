import type { Pair } from '../../../../core/read';
import { HERO, LEADS, TAKEN, THEM } from '../../words';
/** All that is spoken and shown in The Glass Tower. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0],
  FARHAD = TAKEN.name;
export type Said = [who: string, en: string];
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'The Glass Tower',
  sub: ['Dusk in Shahr-e Naw. One room on a roof watches the whole city.'],
  why: [`${THEM.Group} watches Kabul through thousands of street cameras and has cut its mobile internet. Both are run from one room on top of the glass tower. Take that room.`],
};
export const HINT: Pair = ['Take the room on top of the glass tower: cameras off, internet on, and down the glass by rope.'];
export const GOAL = {
  down: [['Go down the glass on the rope'], ['{S} down, {Space} to push off, {A}{D} sideways.']] as [Pair, Pair],
};
