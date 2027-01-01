/** What the park does just now: written by its landmark (index.ts), read by the rides one can take part in (game/life/kabul/citypark.ts). */
import { Cars } from './cars';
import type { Turns } from './draw';
export const park = {
  /** it stands */ there: false,
  /** open, and the rides run */ open: false,
  turns: { wheel: 0.1, carousel: 0, cups: 0, swing: 0, tower: 0 } as Turns,
  /** of the chair swing, 0 to 1 */ speed: 0,
  /** the cabin he rides in himself */ mine: -1,
  cars: new Cars(),
  /** called after everything has moved: who rides is put on his seat now */ moved: null as ((dt: number) => void) | null,
};
/** From when to when: until the evening in press photos; the closing hour is a guess. */
export const HOURS: [number, number] = [9, 23];
/** afghani; guesses, the reports only name an entrance fee */ export const PRICE = { wheel: 50, cars: 50 };
