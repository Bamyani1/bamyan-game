/** The kites one can have, and what is kept of the fights. Names, papers and the people are invented. Nothing is bet: a kite is lent, won by running for it, or given. */
import type { Bird } from '../../../../city/kabul/landmarks/hozori/kites/state';
import { LEN } from '../../../../city/kabul/landmarks/hozori/kites/flight';
import type { NpcModel } from '../../../../core/types';
import type { Temper } from './mind';
export interface Kite {
  id: string;
  name: string;
  note: string;
  paper: number;
  /** metres from tip to tip */ size: number;
  /** how steady in gusts, 0..1 */ calm: number;
  /** of its line: how well it cuts, how much it bears */ sharp: number;
  tough: number;
}
export const KITES: Kite[] = [
  { id: 'lent', name: 'The lent kite', note: 'Brown paper with a patch. Small and nervous.', paper: 0, size: 0.85, calm: 0.35, sharp: 1, tough: 1 },
  { id: 'blue', name: 'The blue kite', note: "Aref's. It stands in the sky like a picture on a wall.", paper: 1, size: 1.05, calm: 0.75, sharp: 1, tough: 1.06 },
  { id: 'red', name: 'The red kite', note: "Jamshid's. Small, quick to turn, and its line is sharp.", paper: 2, size: 0.9, calm: 0.45, sharp: 1.1, tough: 1 },
  { id: 'violet', name: 'The violet kite', note: "Haroon's. Large, it pulls hard and climbs well.", paper: 3, size: 1.2, calm: 0.6, sharp: 1.05, tough: 1.05 },
  { id: 'silk', name: 'The silk paper kite', note: 'A gift from the kite seller. Large and calm, with 30 m more line.', paper: 6, size: 1.4, calm: 0.85, sharp: 1.08, tough: 1.1 },
  { id: 'night', name: "The old master's kite", note: 'He made it himself. Nobody else has one.', paper: 7, size: 1.35, calm: 0.85, sharp: 1.14, tough: 1.1 },
];
export const kite = (id?: string) => KITES.find((k) => k.id === id) ?? KITES[0];
/** In the save: those that are his, the one in hand, how often he beat whom. */
export interface Kept {
  has: string[];
  use?: string;
  won: Partial<Record<Temper, number>>;
}
export interface Rival {
  how: Temper;
  name: string;
  /** his kite, from the list above */ kite: string;
  model: NpcModel;
  look: number;
  hello: string;
  again: string;
  lost: string;
  won: string;
}
export const RIVALS: Rival[] = [
  {
    how: 'waits',
    name: 'Aref',
    kite: 'blue',
    model: 'man_a',
    look: 1,
    hello: 'I am in no hurry. My line runs, and I watch.',
    again: 'You again. Good. I have all afternoon.',
    lost: 'I waited too long. Run, it is yours if you get it!',
    won: 'You see? Whoever waits, wins.',
  },
  {
    how: 'storms',
    name: 'Jamshid',
    kite: 'red',
    model: 'man_b',
    look: 5,
    hello: 'Here I come! Hold on to something!',
    again: 'This time I pull even faster!',
    lost: 'Already? Take it, take it! Run!',
    won: 'Ha! Did you even see me?',
  },
  {
    how: 'drops',
    name: 'Haroon',
    kite: 'violet',
    model: 'man_c',
    look: 1,
    hello: 'Look up. No, higher.',
    again: 'I have been up here a while already.',
    lost: 'From below! Nobody gets me from below!',
    won: 'The sky has an upstairs, my friend.',
  },
  {
    how: 'reads',
    name: 'Old Siddiq',
    kite: 'night',
    model: 'elder_man',
    look: 2,
    hello: 'You beat all three? Then show me that you feel the wind, and not only your hands.',
    again: 'Once more. My fingers still know how.',
    lost: 'Forty years I had that kite up. Run. It should be with somebody who can fly.',
    won: 'The wind told you. You did not listen.',
  },
];
/** Who comes next: the three in turn, and the old man too once all of them were beaten. */
export const next = (n: number, won: Kept['won']) => {
  const all = RIVALS.slice(0, 3).every((r) => won[r.how]),
    l = all ? [3, 0, 1, 2] : [0, 1, 2];
  return RIVALS[l[n % l.length]];
};
export const all3 = (won: Kept['won']) => RIVALS.slice(0, 3).every((r) => won[r.how]);
export function dress(b: Bird, k: Kite, seed: number) {
  b.paper = k.paper;
  Object.assign(b.w, { size: k.size, calm: k.calm, sharp: k.sharp, tough: k.tough, most: k.id === 'silk' ? LEN.big : LEN.plain, seed });
}
