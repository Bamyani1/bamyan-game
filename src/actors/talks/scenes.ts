import type { BAZAAR } from '../people';
/** What the people of the bazaar say aloud: where it happens, who speaks, what starts it. A new scene is a new entry in SCENES. */
export type Who = keyof typeof BAZAAR;
export interface Line {
  by: Who;
  /** the recording, public/assets/audio */ snd: string;
  /** when it begins, in seconds of the approved take */ at: number;
  /** Bamyani's words, for the mouth only; never shown */ said: string;
  /** he laughs without words from .. to */ laugh?: [number, number];
}
/** What sets a scene off. The tests are in cues.ts. */
export type Cue = 'near';
export interface Scene {
  id: string;
  place: string;
  cue: Cue;
  /** brings the whole scene to -20 LUFS, a little below the lines of a mission; tools/audio/say.py prints it */ vol: number;
  lines: Line[];
}
export interface Part {
  who: Who;
  /** along the front and out from it, in metres; without it he keeps the shop or the stall */ at?: [number, number];
  sits?: boolean;
  title?: string;
}
export interface Place {
  id: string;
  /** `shop`, `stall`: the one nearest to this point. `ground`: a corner of its own, its front along (ax, az) */ kind: 'shop' | 'stall' | 'ground';
  x: number;
  z: number;
  ax?: number;
  az?: number;
  /** when they are here; shops and stalls have hours of their own */ hours?: [number, number];
  men: Part[];
  /** a board between two who sit */ chess?: [number, number];
}
export const PLACES: Place[] = [
  { id: 'bakery', kind: 'shop', x: 196, z: -218.6, men: [{ who: 'baker' }, { who: 'neighbour', at: [3, 0.45], title: 'neighbour' }] },
  { id: 'potatoes', kind: 'stall', x: 146.5, z: -228.7, men: [{ who: 'seller' }, { who: 'customer', at: [0.3, 1.2] }] },
  {
    id: 'chess',
    kind: 'ground',
    x: 175.47,
    z: -237,
    ax: 0.996,
    az: -0.086,
    hours: [8.2, 17.2],
    men: [
      { who: 'first', at: [1.75, 0.9], sits: true },
      { who: 'second', at: [3.05, 0.9], sits: true },
    ],
    chess: [2.4, 0.9],
  },
];
export const SCENES: Scene[] = [
  {
    id: 'bread',
    place: 'bakery',
    cue: 'near',
    vol: 0.58,
    lines: [
      { by: 'baker', snd: 'say_bread_1', at: 0, said: 'هنوز یازده دانه نان قرضدار هستی' },
      { by: 'neighbour', snd: 'say_bread_2', at: 3.38, said: 'د قصیش نشو خدا مهربان است. دو دانه دگام اضافه کو.' },
      { by: 'baker', snd: 'say_bread_3', at: 7.99, said: 'کتابچه پر شد، تو سیر نشدی.', laugh: [0, 2.06] },
    ],
  },
  {
    id: 'potato',
    place: 'potatoes',
    cue: 'near',
    vol: 0.68,
    lines: [
      { by: 'seller', snd: 'say_potato_1', at: 0, said: 'پشت گپ نگرد. ای جنس د هیچ جای پیدا نمیشه. ای کچالو زیر برف کوه بابا کلان شده.' },
      { by: 'customer', snd: 'say_potato_2', at: 6.96, said: 'پس چرا ایقدر خورد مانده؟', laugh: [1.75, 2.58] },
      { by: 'seller', snd: 'say_potato_3', at: 9.79, said: 'یگان دانیشه خنک خورده. زیاد فی نگی.' },
    ],
  },
  {
    id: 'chess',
    place: 'chess',
    cue: 'near',
    vol: 0.82,
    lines: [
      { by: 'first', snd: 'say_chess_1', at: 0, said: 'ای دانه ره دیروز شور دادی.' },
      { by: 'second', snd: 'say_chess_2', at: 1.91, said: 'دیروز تو خَو بودی.' },
      { by: 'first', snd: 'say_chess_3', at: 3.61, said: 'خَو نبودم، فکر میکدم!' },
      { by: 'second', snd: 'say_chess_4', at: 5.52, said: 'خُرخُر هم فکر کدن است؟' },
    ],
  },
];
