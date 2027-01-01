/** The kites over the field: kept by the landmark (index.ts), borrowed by whoever flies or chases one (game/life/kabul/kites). */
import * as THREE from 'three';
import { Loose, Wing } from './flight';
/** One kite in the sky, on its line or without. */
export class Bird {
  w: Wing;
  on = false;
  /** somebody else moves it: the landmark leaves it alone */ lent = false;
  loose: Loose | null = null;
  /** it is in somebody's hands, or hangs: its middle and how it is turned */ held: { p: THREE.Vector3; q: THREE.Quaternion } | null = null;
  /** where the line goes on behind the hand, to the one who holds the reel */ reel: THREE.Vector3 | null = null;
  /** where another line saws at this one: how far up, the place, and 0..1 until it parts */ knot: { s: number; x: number; y: number; z: number; hot: number } | null = null;
  /** colour of the line, 0..1 */ line: [number, number, number] = [0.93, 0.9, 0.82];
  constructor(
    seed: number,
    public paper: number,
    size: number,
  ) {
    this.w = new Wing(seed);
    this.w.size = size;
  }
}
/** Somebody who flies on this field, whether the player is there or not. */
export interface Flyer {
  id: string;
  at: [number, number];
  /** metres to the right of the wind, height angle, metres of line */ side: number;
  el: number;
  len: number;
  /** hours of the day; `rare`: only on Fridays and on windy days */ hours: [number, number];
  rare?: boolean;
  bird: Bird;
  /** 0 on the ground, 1 up */ up: number;
}
const flyer = (id: string, at: [number, number], paper: number, size: number, side: number, el: number, len: number, hours: [number, number], rare = false): Flyer => {
  const bird = new Bird(at[0] * 0.37 + paper, paper, size),
    dye = [[0.95, 0.72, 0.78], [0.72, 0.9, 0.74], [0.98, 0.84, 0.55], [0.75, 0.84, 0.98]][paper % 4] as [number, number, number];
  bird.line = dye;
  return { id, at, side, el, len, hours, rare, bird, up: 0 };
};
export const air = {
  /** hour and weather let kites fly */ good: false,
  /** a mission wants the sky over the field empty */ shut: false,
  /** the four he can fight stand first; places are a guess, the field and the flying are not */
  flyers: [
    flyer('waits', [5774.8, 989.4], 1, 1.05, -4, 0.75, 58, [8.8, 18.6]),
    flyer('storms', [5760.8, 1021.5], 2, 0.9, 5, 0.66, 64, [8.8, 18.6]),
    flyer('drops', [5781.6, 973.8], 3, 1.2, -6, 0.95, 72, [8.8, 18.6]),
    flyer('reads', [5753.6, 1038], 7, 1.35, 8, 0.85, 88, [8.8, 18.6]),
    flyer('a', [5738, 1052.5], 4, 1.1, 10, 0.8, 96, [12.5, 18]),
    flyer('b', [5792, 935], 5, 0.95, -12, 0.72, 70, [14, 18.3]),
    flyer('c', [5808, 912], 1, 1.3, -5, 0.9, 115, [14.5, 18.4], true),
    flyer('d', [5757, 1068], 2, 1.15, 6, 1, 108, [13.5, 18.2], true),
    flyer('e', [5798, 952], 4, 0.9, 4, 0.6, 84, [10, 17.5], true),
  ],
  /** every kite that is drawn: the ones above, and those of the player's round */ birds: [] as Bird[],
  /** bits of straw that show the wind round this place, 0..1 of them */ straw: 0,
  /** where two lines rub, and how hard, m/s × pressure */ rub: null as { x: number; y: number; z: number; k: number } | null,
};
air.birds = air.flyers.map((f) => f.bird);
