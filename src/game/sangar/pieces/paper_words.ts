import { digits, type Pair } from '../../../core/read';
import type { Sheet } from '../missions/07_exchange/words';
import type { ForgeSpec, Part } from './forge';
import type { Ask, Paper } from './papers';
/** Every text of papers.ts and forge.ts, and the papers of Mazar's missions that are known by now. */
export const PAPERS = {
  yours: ['Your papers', 'کاغذهایت'],
  choose: ['Choose', 'انتخاب کن'],
  take: ['Take this one', 'همین را بگیر'],
  show: ['Show this one', 'همین را نشان بده'],
  leave: ['Leave them here', 'همین‌جا بمان'],
  close: ['Put away', 'پس بمان'],
  look: ['Look at the papers', 'کاغذها را ببین'],
  read: ['Read the paper', 'کاغذ را بخوان'],
  reason: ['Reason', 'دلیل'],
  none: ['You have no paper', 'هیچ کاغذ نداری'],
} satisfies Record<string, Pair>;
export const no = (n: number): Pair => [`No. ${n}`, `نمبر ${digits(n)}`];

export const PART: Record<Part, Pair> = {
  paper: ['Paper', 'کاغذ'],
  seal: ['Seal', 'مهر'],
  number: ['Number', 'نمبر'],
  words: ['Words', 'نوشته'],
  reason: ['Reason', 'دلیل'],
};
/** Each part is one goal, with how it is done. */
export const GOAL: Record<Part | 'stamp', [Pair, Pair]> = {
  paper: [
    ['Choose the right paper', 'کاغذ درست را انتخاب کن'],
    ['Compare the colour and the holes with the real order', 'رنگ و سوراخ‌ها را با امر اصلی مقایسه کن'],
  ],
  seal: [
    ['Choose the right potato seal', 'مهر کچالویی درست را انتخاب کن'],
    ['{E} presses it on the scrap paper. {E} once more takes it', '{E} آن را سر کاغذ باطله می‌زند. باز {E} همان را می‌گیرد'],
  ],
  number: [
    ['Write the number of the order', 'نمبر امر را بنویس'],
    ['Look at the number of the last real order', 'نمبر آخرین امر اصلی را ببین'],
  ],
  words: [
    ['Write what they must do', 'بنویس که چی کار کنند'],
    ['Choose the sentence that belongs in an order', 'جمله‌ای را انتخاب کن که در یک امر می‌آید'],
  ],
  reason: [
    ['Write a reason, or leave it empty', 'دلیل بنویس، یا جایش را خالی بمان'],
    ['Does the real order give a reason?', 'در امر اصلی دلیل نوشته شده؟'],
  ],
  stamp: [
    ['Press the seal on the order', 'مهر را سر امر بزن'],
    ['Press {E}', '{E} را بزن'],
  ],
};
export const FORGE = {
  real: ['The real order', 'امر اصلی'],
  ours: ['Our order', 'امر ما'],
  print: ['Press it', 'بزنش'],
  stamp: ['Press the seal', 'مهر را بزن'],
  empty: ['Leave it empty', 'خالی بمان'],
  pressed: ['Compare this print with the seal on the real order.', 'این چاپ را با مهر امر اصلی مقایسه کن.'],
  ready: ['Every part is there. Now the seal comes on it.', 'همه چیزش تیار است. حالا مهر سرش می‌آید.'],
  good: ['Everything is right. Nobody will see that it is not real.', 'همه چیز درست است. هیچ‌کس نمی‌فهمد که اصلی نیست.'],
} satisfies Record<string, Pair>;
/** The friend finds a wrong part before the order goes out. She says which part it is, not what is wrong with it. */
export const WRONG: Record<Part, Pair> = {
  paper: ['Wait. The paper is not right. Look at it again.', 'صبر کن. کاغذش درست نیست. باز ببینش.'],
  seal: ['Wait. The seal is not right. Look at it again.', 'صبر کن. مهرش درست نیست. باز ببینش.'],
  number: ['Wait. The number is not right. Look at it again.', 'صبر کن. نمبرش درست نیست. باز ببینش.'],
  words: ['Wait. The words are not right. Read them again.', 'صبر کن. نوشته‌اش درست نیست. باز بخوانش.'],
  reason: ['Wait. Something is wrong with the reason. Look at the real order again.', 'صبر کن. در جای دلیل یک چیز درست نیست. امر اصلی را باز ببین.'],
};
/** For who does not find it: after two mistakes in one part, or after a long time. */
export const HELP: Record<Exclude<Part, 'words'>, Pair> = {
  paper: [
    'Take the paper that has the same colour as the real order, and the same two holes.',
    'همان کاغذ را بگیر که رنگش مثل امر اصلی است و همان دو سوراخ را دارد.',
  ],
  seal: [
    'On the potato everything must stand the wrong way round, as in a mirror. Then the print is right.',
    'در کچالو همه چیز باید چپه باشد، مثل آیینه. باز چاپش درست می‌آید.',
  ],
  number: ['The next order has the next number: one more than the last one.', 'امر بعدی نمبر بعدی را دارد: یکی زیادتر از امر آخر.'],
  reason: ['The real order gives no reason. Then ours gives none.', 'امر اصلی دلیل ندارد. پس از ما هم ندارد.'],
};

const HEAD: Pair = ['THE DARK ARMY · MAZAR', 'لشکر تاریک · مزار'],
  SEALED = {};
/** Mission 17. The order in the messenger's bag: the wrong letters are Enayat's, and make W I R E or س ی م. */
export const WIRE: [Sheet, Sheet] = [
  {
    from: 'MAZAR-E SHARIF, NO. 212',
    words: 'SEND MEW AND RIFLIS TO THE YARR IN THE NORTH TOMORREW'.split(' '),
    wrong: [
      { word: 1, at: 2, was: 'N' },
      { word: 3, at: 4, was: 'E' },
      { word: 6, at: 3, was: 'D' },
      { word: 10, at: 6, was: 'O' },
    ],
    hidden: 'WIRE',
  },
  {
    from: 'مزار شریف، نمبر ۲۱۲',
    words: 'به میدان سمال فریا نفر و تفنم روان کنید'.split(' '),
    wrong: [
      { word: 2, at: 0, was: 'ش' },
      { word: 3, at: 2, was: 'د' },
      { word: 6, at: 3, was: 'گ' },
    ],
    hidden: 'سیم',
  },
];
const typed = (s: Sheet) => s.words.join(' ') + '.';
export const REAL: Paper = {
  id: 'order212',
  name: ['Order No. 212', 'امر نمبر ۲۱۲'],
  color: 'yellow',
  holes: true,
  head: HEAD,
  number: 212,
  words: [typed(WIRE[0]), typed(WIRE[1])],
  reason: null,
  seal: SEALED,
};
/** Mission 17. The order that sends thirty men away. */
export const POTATO: ForgeSpec = {
  title: ['A letter for thirty men', 'یک خط برای سی نفر'],
  friend: ['Roya', 'رویا'],
  real: REAL,
  blank: { id: 'order213', name: ['Our order', 'امر ما'], head: HEAD },
  paper: { of: [{ color: 'grey', holes: true }, { color: 'white' }, { color: 'yellow', holes: true }], good: [2] },
  seal: { of: [{}, { mirror: true, fault: 'dot' }, { mirror: true, fault: 'swap' }, { mirror: true }], good: [3] },
  number: { of: [212, 213, 312], good: [1] },
  words: {
    of: [
      { text: ['Ten men to the yard at Gur-e Mar. The others stay.', 'ده نفر به میدان گور مار. دیگران بمانند.'] },
      { text: ['All men and weapons to the yard at Gur-e Mar. Now.', 'همه نفر و سلاح به میدان گور مار. همین حالا.'] },
      { text: ['Please come to the yard at Gur-e Mar when you have time.', 'لطفاً هر وقت که وقت داشتید، به میدان گور مار بیایید.'] },
    ],
    good: [1],
    help: ['All of them must go, with everything, and at once.', 'همه‌شان باید بروند، با همه چیز، و همین حالا.'],
  },
  reason: { of: [['The enemy is near', 'دشمن نزدیک است'], null, ['The post must be cleaned', 'پوسته باید پاک شود']], good: [1] },
};

/** Mission 15. The turn slips on the nail in the guards' hut: only the last one is for today, for this direction, and for a truck that can be made to fit. */
const slip = (id: string, day: Pair, way: Pair, truck: number, load: Pair): Paper => ({
  id,
  name: ['Turn slip', 'کاغذ نوبت'],
  color: 'grey',
  head: ['TURN SLIP · THE GORGE', 'کاغذ نوبت · تنگی'],
  rows: [
    ['day', ['Day', 'روز'], day],
    ['way', ['Direction', 'طرف'], way],
    ['truck', ['Truck', 'لاری'], [String(truck), digits(truck)]],
    ['load', ['Load', 'بار'], load],
  ],
  seal: SEALED,
});
const TUESDAY: Pair = ['Tuesday', 'سه‌شنبه'],
  NORTH: Pair = ['To the north', 'طرف شمال'];
export const SLIPS: Paper[] = [
  slip('slip1', ['Monday', 'دوشنبه'], NORTH, 27, ['Onions', 'پیاز']),
  slip('slip2', TUESDAY, ['To the south', 'طرف جنوب'], 31, ['Flour', 'آرد']),
  slip('slip3', TUESDAY, NORTH, 44, ['Potatoes, one sheep', 'کچالو، یک گوسفند']),
];
const is = (part: string, want: string) => (p: Paper) => p.rows?.find((r) => r[0] === part)?.[2][0] === want;
/** What the guard at the rope looks at, one after the other, and what he says when it is wrong. */
export const ROPE: Ask[] = [
  { part: 'seal', ok: (p) => !!p.seal, bad: ['No stamp, no gorge.', 'مهر نباشد، راه هم نیست.'] },
  { part: 'day', ok: is('day', 'Tuesday'), bad: ['This one is from yesterday. Today is Tuesday.', 'این از دیروز است. امروز سه‌شنبه است.'] },
  { part: 'way', ok: is('way', 'To the north'), bad: ['This one is for the south. You drive to the north.', 'این برای طرف جنوب است. تو طرف شمال می‌روی.'] },
  { part: 'truck', ok: is('truck', '44'), bad: ['Your truck has another number.', 'نمبر لاری‌ات دیگر است.'] },
];
export const ROPE_GOOD: Pair = ['It has a stamp. Go.', 'مهر دارد. برو.'];
/** Mission 20. The load of the train, carriage by carriage: L A S T, or آ خ ر. A line break ends each carriage. */
export const LOADS: [Sheet, Sheet] = [
  {
    from: 'TRAIN 7, NINE CARRIAGES',
    words: '1 FLOUL \n 2 CEMANT \n 3 SUGSR \n 4 SALT \n 5 RICE \n 6 TIMBET \n 7 COAL \n 8 OIL \n 9 TOOLS'.split(' '),
    wrong: [
      { word: 1, at: 4, was: 'R' },
      { word: 4, at: 3, was: 'E' },
      { word: 7, at: 3, was: 'A' },
      { word: 16, at: 5, was: 'R' },
    ],
    hidden: 'LAST',
  },
  {
    from: 'ریل ۷، نه واگون',
    words: '۱ آرد \n ۲ سمنت \n ۳ شکآ \n ۴ نمخ \n ۵ برنر \n ۶ چوب \n ۷ زغال \n ۸ تیل \n ۹ سامان'.split(' '),
    wrong: [
      { word: 7, at: 2, was: 'ر' },
      { word: 10, at: 2, was: 'ک' },
      { word: 13, at: 3, was: 'ج' },
    ],
    hidden: 'آخر',
  },
];
