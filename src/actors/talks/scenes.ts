import type { BAZAAR } from '../people';
/** What the people of the bazaar say aloud: where it happens, who speaks, what starts it. A new scene is a new entry in SCENES. */
/** Those of the bazaar with a face of their own. */
export type Who = keyof typeof BAZAAR;
export type Kind = 'man' | 'young' | 'old' | 'woman' | 'keeper' | 'seller';
/** Somebody who happens to be there. `voice`: one voice belongs to one person as long as he is about. */
export const STREET = {
  stranger: { kind: 'man', voice: 'orus' },
  merchant: { kind: 'keeper', voice: 'orus' },
  mate: { kind: 'man', voice: 'umbriel' },
  hawker: { kind: 'seller', voice: 'algieba' },
  idler: { kind: 'man', voice: 'sadachbia' },
  young: { kind: 'young', voice: 'achird' },
  caller: { kind: 'man', voice: 'rasalgethi' },
  woman: { kind: 'woman', voice: 'kore' },
  shopkeeper: { kind: 'keeper', voice: 'schedar' },
  early: { kind: 'keeper', voice: 'riko' },
  late: { kind: 'keeper', voice: 'sami' },
  whisperer: { kind: 'man', voice: 'enceladus' },
  buyer: { kind: 'man', voice: 'sadaltager' },
} satisfies Record<string, { kind: Kind; voice: string }>;
/** Voices that somebody of the bazaar shares with people of the street. */
export const SHARED: Partial<Record<Who, string>> = { repairman: 'umbriel' };
export type Voice = Who | keyof typeof STREET;
export interface Line {
  by: Voice;
  /** the recording, public/assets/audio */ snd: string;
  /** when it begins, in seconds of the approved take */ at: number;
  /** Bamyani's words, for the mouth only; never shown */ said: string;
  /** he laughs without words from .. to */ laugh?: [number, number];
  /** he turns to the player, not to the other one */ to?: 'him';
}
/** What sets a scene off. Who can say it then is found in cues.ts. */
export type Cue =
  'near' | 'tea' | 'wolf' | 'guard' | 'bump' | 'run' | 'drive' | 'gun' | 'shot' | 'stand' | 'morning' | 'wet' | 'evening' | 'whisper' | 'after' | 'free';
export interface Scene {
  id: string;
  /** where its people are at home; without it whoever fits says it */ place?: string;
  cue: Cue;
  /** brings the whole scene to -20 LUFS, as loud as the lines of a mission; tools/audio/say.py prints it */ vol: number;
  lines: Line[];
}
export interface Part {
  who: Who;
  /** along the front and out from it, in metres; without it he keeps the shop or the stall */ at?: [number, number];
  sits?: boolean;
  title?: string;
  /** he walks through the bazaar with this in his arms, or stands there with it */ has?: 'eggs' | 'tray';
  walks?: boolean;
}
/** Something that lies or stands there: along the front, out from it, turned by so much. */
export type Thing = [what: 'chess_board' | 'radio_bench' | 'donkey', a: number, c: number, yaw?: number];
export interface Place {
  id: string;
  /** `shop`, `stall`: the one nearest to this point. `ground`: a corner of its own, its front along (ax, az) */ kind: 'shop' | 'stall' | 'ground';
  x: number;
  z: number;
  ax?: number;
  az?: number;
  /** when they are here; shops and stalls have hours of their own */ hours?: [number, number];
  /** forbidden where the Dark Army rules */ banned?: boolean;
  men: Part[];
  thing?: Thing;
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
    thing: ['chess_board', 2.4, 0.9],
  },
  {
    id: 'radio',
    kind: 'ground',
    x: 206.8,
    z: -239.4,
    ax: 0.996,
    az: -0.086,
    hours: [8.6, 17.4],
    banned: true,
    men: [
      { who: 'repairman', at: [2, 2.35], title: 'radio repairman' },
      { who: 'owner', at: [1.75, 4.1] },
    ],
    thing: ['radio_bench', 2, 3.05],
  },
  {
    id: 'tray',
    kind: 'ground',
    x: 182.9,
    z: -237.6,
    ax: 0.996,
    az: -0.086,
    hours: [8, 17.6],
    /* no child is in the street then */ banned: true,
    men: [{ who: 'teaboy', at: [2.2, 4.3], has: 'tray' }],
  },
  {
    id: 'donkey',
    kind: 'ground',
    x: 230.2,
    z: -241.6,
    ax: 0.996,
    az: -0.086,
    hours: [8.4, 17.2],
    men: [{ who: 'drover', at: [3.7, 4.7] }],
    thing: ['donkey', 2.2, 4.2],
  },
  /* he comes along the street, wherever the player is in the bazaar */ {
    id: 'eggs',
    kind: 'ground',
    x: 190,
    z: -227.5,
    hours: [7.8, 17.6],
    men: [{ who: 'eggs', at: [0, 0], has: 'eggs', walks: true }],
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
  {
    id: 'radio',
    place: 'radio',
    cue: 'near',
    vol: 0.43,
    lines: [
      { by: 'owner', snd: 'say_radio_1', at: 0, said: 'رادیویم جور شد؟' },
      { by: 'repairman', snd: 'say_radio_2', at: 1.6, said: 'جور شد. حالی تنها خبر خوش میگه.' },
      { by: 'owner', snd: 'say_radio_3', at: 4.95, said: 'پس هنوز خراب است!' },
    ],
  },
  {
    id: 'tea',
    place: 'tray',
    cue: 'tea',
    vol: 0.56,
    lines: [
      { by: 'teaboy', snd: 'say_tea_1', at: 0, said: 'سه چای بری خیاط. گفت پیسهشه تو میتی.' },
      { by: 'stranger', snd: 'say_tea_2', at: 2.5, said: 'مه خو خیاط ره نمیشناسم!' },
      { by: 'teaboy', snd: 'say_tea_3', at: 4.35, said: 'او هم همی ره گفت!' },
    ],
  },
  /* waits for the day when Gorgak goes with him in free play, see Talks.wolf */ {
    id: 'wolf',
    cue: 'wolf',
    vol: 0.8,
    lines: [{ by: 'buyer', snd: 'say_wolf_1', at: 0, said: 'گرگت گشنه است یا تنها طرف مه سیل میکنه؟', to: 'him' }],
  },
  { id: 'wolf2', cue: 'wolf', vol: 0.43, lines: [{ by: 'buyer', snd: 'say_wolf_2', at: 0, said: 'اگه گشنه است، قصاب ره نشانش بتی!', to: 'him' }] },
  {
    id: 'guard',
    place: 'bakery',
    cue: 'guard',
    vol: 0.53,
    lines: [
      { by: 'baker', snd: 'say_guard_1', at: 0, said: 'دیشب معلم ره بُر... بلی، پیاز تازه است!' },
      { by: 'neighbour', snd: 'say_guard_2', at: 4.95, said: 'پیاز؟ تو خو نانوا استی!' },
    ],
  },
  { id: 'eggs', place: 'eggs', cue: 'bump', vol: 0.36, lines: [{ by: 'eggs', snd: 'say_eggs_1', at: 0, said: 'تخما ره میده کدی!', to: 'him' }] },
  {
    id: 'run',
    cue: 'run',
    vol: 0.52,
    lines: [
      { by: 'young', snd: 'say_run_1', at: 0, said: 'از کی قرضدار است که ایقه تیز میدوه؟' },
      { by: 'idler', snd: 'say_run_2', at: 2.65, said: 'از نانوا. مام جایش  می بودم میدویدم!' },
    ],
  },
  {
    id: 'donkey',
    place: 'donkey',
    cue: 'drive',
    vol: 1.3,
    lines: [{ by: 'drover', snd: 'say_donkey_1', at: 0, said: 'خر مه از تو کده خوب می دوه.', to: 'him' }],
  },
  { id: 'half', cue: 'gun', vol: 0.47, lines: [{ by: 'hawker', snd: 'say_half_1', at: 0, said: 'امروز همه چیز نیم قیمت است، برادر!', to: 'him' }] },
  {
    id: 'down',
    cue: 'shot',
    vol: 0.5,
    lines: [
      { by: 'caller', snd: 'say_down_1', at: 0, said: 'بخوابین! سرتانه پایین کنین!' },
      { by: 'woman', snd: 'say_down_2', at: 1.55, said: 'دروازه ره بسته کو، زود!' },
    ],
  },
  {
    id: 'guarding',
    cue: 'stand',
    vol: 0.65,
    lines: [{ by: 'shopkeeper', snd: 'say_guarding_1', at: 0, said: 'چیزی میخری یا دکان مه ره پیره میکنی؟', to: 'him' }],
  },
  {
    id: 'morning',
    cue: 'morning',
    vol: 0.49,
    lines: [
      { by: 'early', snd: 'say_morning_1', at: 0, said: 'امروز مه اول دکان ره واز کدم!' },
      { by: 'late', snd: 'say_morning_2', at: 2.6, said: 'دکانت واز بود، چشمایت بسته!' },
    ],
  },
  { id: 'roof', cue: 'wet', vol: 0.62, lines: [{ by: 'idler', snd: 'say_roof_1', at: 0, said: 'بامم هر جای چکک میکنه، تنها بالای خسرم نی!', to: 'him' }] },
  {
    id: 'closing',
    cue: 'evening',
    vol: 0.55,
    lines: [
      { by: 'merchant', snd: 'say_closing_1', at: 0, said: 'بسته میکنم، برادر.' },
      { by: 'young', snd: 'say_closing_2', at: 2.2, said: 'تنها سیل میکنم. او بالایی ره هم نشان بتی!' },
    ],
  },
  {
    id: 'whisper',
    cue: 'whisper',
    vol: 0.75,
    lines: [{ by: 'whisperer', snd: 'say_whisper_1', at: 0, said: 'از او کوچه نرو. امشب پیرهدار زیاد است.', to: 'him' }],
  },
  {
    id: 'after',
    cue: 'after',
    vol: 0.57,
    lines: [
      { by: 'hawker', snd: 'say_after_1', at: 0, said: 'تو چیزی دیدی؟' },
      { by: 'mate', snd: 'say_after_2', at: 2.15, said: 'نی. ولی او آخری ره خوب زد!' },
    ],
  },
  {
    id: 'freed',
    place: 'chess',
    cue: 'free',
    vol: 0.85,
    lines: [
      { by: 'second', snd: 'say_free_1', at: 0, said: 'بامیان آزاد شد! حالی خو بازی ره خلاص کو!' },
      { by: 'first', snd: 'say_free_2', at: 4.3, said: 'صبر کو، فکر میکنم!' },
    ],
  },
];
