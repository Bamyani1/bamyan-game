import type { Run } from '../../../run';
import { told, type Cast } from '../../pieces/told';
import { N, THEM } from '../../words';
import { day } from './common';
import { LINES, type Role } from './lines';
/** What is said this morning, by number: `say(m, 'm3-12')` while he plays on, `await tell(m, 'm3-09')` until it has been said, `beat(m, 'm3-10', { cam })` in a scene. A later version of a line is called by its first number, and PICK and SET choose. */
export type Id = keyof typeof LINES;
/** Who has which id in `m.people`; the voice comes out of his mouth. */
export const WHO: Record<Role, Cast> = {
  me: { name: N },
  old: { name: 'The shepherd', id: 'herder' },
  one: { name: THEM.one, id: 'seeker0' },
  two: { name: THEM.one, id: 'seeker1' },
  three: { name: THEM.one, id: 'seeker2' },
  four: { name: THEM.one, id: 'seeker3' },
  radio: { name: 'Radio', id: 'seeker0' },
  load1: { name: THEM.one, id: 'loader0' },
  load2: { name: THEM.one, id: 'loader1' },
  driver: { name: THEM.one, id: 'driver' },
};
/** Whole sets that belong together, 1 to 3 each. In the third set of the drawing the third man stands there instead of the second. */
export const SET = { shepherd: 1, drawing: 1, bread: 1 };
/** Single lines that have another version: 'm3-06': 'm3-06b' takes it. */
const PICK: Partial<Record<Id, Id>> = {},
  SETS: Record<keyof typeof SET, Id[]> = {
    shepherd: ['m3-01', 'm3-03'],
    drawing: ['m3-63', 'm3-64', 'm3-70'],
    bread: ['m3-76', 'm3-77', 'm3-78'],
  };
const pick = (k: Id): Id => {
  const s = (Object.keys(SETS) as (keyof typeof SET)[]).find((q) => SETS[q].includes(k)),
    v = (s && SET[s] > 1 ? k + ' bc'[SET[s] - 1] : (PICK[k] ?? k)) as Id;
  return v in LINES ? v : k;
};
type Told = ReturnType<typeof told<Id, Role>>;
export const lines = (m: Run): Told => told(m, { id: 's03_bread', set: 's03', lines: LINES as Record<Id, [Role, string, never]>, who: WHO, pick });
export const say = (m: Run, ...a: Parameters<Told['say']>) => day(m).said.say(...a),
  tell = (m: Run, ...a: Parameters<Told['tell']>) => day(m).said.tell(...a),
  beat = (m: Run, ...a: Parameters<Told['beat']>) => day(m).said.beat(...a);
