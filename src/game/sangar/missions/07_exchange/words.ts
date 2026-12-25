import { type Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import type { HeroId } from '../../info';
import { B, K, MATE, N, TAKEN, THEM, type Line } from '../../words';
/** All that is spoken and shown in Wrong Number. ME is whoever leads, PAL the friend outside; what only one of the two can say carries his own name. */
export const ME = 'me',
  PAL = 'pal',
  JAN = N,
  LATIF = MATE.name,
  GUARD = 'Guard',
  GUNNER = 'Man on the hill';
/** The name that stands over a line. */
export const speaker = (who: string, hero: HeroId) => (who === ME ? (hero === 'latif' ? LATIF : JAN) : who === PAL ? (hero === 'latif' ? JAN : LATIF) : who);
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Wrong Number',
  dari: 'نمبر غلط',
  sub: ['Qader threatens the cliff. His telephone can tell us what he has done to it.', 'قادر صخره را تهدید می‌کند. تلفونش به ما می‌گوید که با آن چی کرده.'],
  why: [
    'Qader said: look at your cliff. Nobody knows what he has done to it. Listen to his telephone and find out.',
    'قادر گفت: طرف صخره‌تان سیل کنید. هیچ‌کس نمی‌داند با آن چی کرده. به تلفونش گوش کن و بفهم.',
  ],
};
export const HINT: Pair = [
  'Qader said: look at your cliff. Listen to his telephone and find out what he means.',
  'قادر گفت: طرف صخره‌تان سیل کنید. به تلفونش گوش کن تا بفهمی مقصدش چیست.',
];
export const TEA = {
  heard: [K, 'Qader said on the loudspeaker: "Look at your cliff." What has he done to it?', 'قادر در بلندگو گفت: «طرف صخره‌تان سیل کنید.» با آن چی کرده؟', 5],
  house: [
    LATIF,
    'He gives his orders by telephone. And all the wires meet in one house: the telephone exchange.',
    'او امرهایش را با تلفون می‌دهد. و همه سیم‌ها به یک خانه می‌رسد: به مخابرات.',
    6,
  ],
  plan: [
    ME,
    "Then we go in and join Qader's line to Kaka's telephone. So Kaka hears every order.",
    'پس داخل می‌شویم و لین قادر را با تلفون کاکا وصل می‌کنیم. باز کاکا هر امر را می‌شنود.',
    6,
  ],
} satisfies Record<string, Line>;
export const ROAD = {
  wire: [LATIF, 'See the wire on the poles? It goes to the exchange. Follow it.', 'سیم سر پایه‌ها را می‌بینی؟ به مخابرات می‌رود. از پشتش برو.', 4.6],
  news: [JAN, `${MATE.name}, is there any news of your brother ${TAKEN.name}?`, `${MATE.dari}، از برادرت ${TAKEN.dari} احوالی است؟`, 3.6],
  spell: [
    LATIF,
    'No, they took him north. But he never writes a wrong letter. If one is wrong, he means it.',
    'نی، به شمال بردندش. مگر او هیچ حرف را غلط نمی‌نویسد. اگر یک حرف غلط بود، قصدی است.',
    7,
  ],
  guard: [
    PAL,
    'One guard. He has no rifle. He walks to the corner and comes back, again and again.',
    'یک پیره‌دار است. تفنگ ندارد. تا کنج خانه می‌رود و پس می‌آید، همیشه همین‌طور.',
    5,
  ],
  stay: [
    PAL,
    'I stay out here and watch the road. When somebody comes, I tell you on the radio.',
    'مه بیرون می‌مانم و سرک را می‌بینم. اگر کسی آمد، در مخابره برایت می‌گویم.',
    5.4,
  ],
} satisfies Record<string, Line>;
export const LINES = {
  torn: [
    LATIF,
    `Twelve lines, and no names on them. My brother built all this. He tore the names off, so that ${THEM.group} would not find its way.`,
    `دوازده لین، و هیچ نام رویش نیست. همه این‌ها را برادرم ساخته. او نام‌ها را کند تا ${THEM.dari} راهش را پیدا نکند.`,
    7,
  ],
  rule: [
    LATIF,
    'It is easy: in the evening all the guards call Qader. In each call two lamps light up. The lamp that lights most often is his.',
    'آسان است: شبانه همه پیره‌دارها به قادر زنگ می‌زنند. در هر زنگ دو چراغ روشن می‌شود. چراغی که از همه زیادتر روشن می‌شود، از او است.',
    8,
  ],
  found: [B, 'Qader here. Who is this? Speak!', 'قادر استم. کی استی؟ گپ بزن!', 3.4],
  ours: [
    ME,
    "That is his line. Now I join it to Kaka's telephone. Kaka is ringing: his lamp blinks.",
    'لین او همین است. حالا با تلفون کاکا وصلش می‌کنم. کاکا زنگ می‌زند: چراغش چشمک می‌زند.',
    6.4,
  ],
} satisfies Record<string, Line>;
export const CALL = {
  hill: [B, 'First hill, Qader here. Do you see the cliff?', 'تپه اول، قادر استم. صخره را می‌بینی؟', 4],
  gun: [
    GUNNER,
    'Yes, Commander. Our big gun points at the big niche. The guns on the other two hills are ready too.',
    'بلی، قومندان صاحب. توپ ما طرف طاق کلان است. توپ‌های دو تپه دیگر هم آماده است.',
    7,
  ],
  charge: [B, 'And the explosives?', 'و مواد انفجاری؟', 2.8],
  both: [GUNNER, 'They lie in both niches. The wires are ready.', 'در هر دو طاق است. سیم‌هایش آماده است.', 4.4],
  word: [
    B,
    'Good. If this valley rises against us, I say one word on this telephone. Then the cliff falls.',
    'خوب. اگر این دره در برابر ما بخیزد، مه در همین تلفون یک کلمه می‌گویم. باز صخره می‌افتد.',
    7,
  ],
  sum: [
    ME,
    'So that is what he did: explosives in both niches, three big guns on the hills. One word from him, and our cliff falls.',
    'پس کارش این است: در هر دو طاق مواد انفجاری، سر تپه‌ها سه توپ. یک کلمه از او، و صخره ما می‌افتد.',
    8,
  ],
  kaka: [K, 'I heard it too. From now on I hear every order he gives.', 'مه هم شنیدم. از حالا هر امرش را می‌شنوم.', 4.6],
} satisfies Record<string, Line>;
export const ORDER = {
  types: [
    ME,
    'Wait. The machine in the corner is typing. That is an order from the north, from Mazar-e Sharif.',
    'صبر کن. ماشین گوشه اتاق نوشته می‌کند. این یک امر از شمال است، از مزار شریف.',
    6.4,
  ],
  wrong: [ME, 'There are spelling mistakes in it.', 'در آن غلطی املایی است.', 3],
  means: [
    LATIF,
    `Mistakes? They made ${TAKEN.name} work for them, and he never writes a wrong letter. If one is wrong, he means it. We need the wrong letters.`,
    `غلطی؟ ${TAKEN.dari} را به کار گرفته‌اند، و او هیچ حرف را غلط نمی‌نویسد. اگر یک حرف غلط است، قصدی است. حرف‌های غلط به کار ما است.`,
    9,
  ],
  read: [ME, 'A, L, I, V. That is "alive", without its last letter.', 'ز، ن، د. این «زنده» است، بی حرف آخرش.', 5],
  forgot: [JAN, 'He forgot the last letter.', 'حرف آخر را فراموش کرده.', 3],
  never: [
    LATIF,
    'My brother never forgets a letter. Somebody came into the room, and he had to stop.',
    'برادرم هیچ حرف را فراموش نمی‌کند. کسی به اتاق آمده، و او مجبور شده بس کند.',
    6.4,
  ],
  lives: [JAN, `But he is alive. ${TAKEN.name} is alive, and he is in Mazar.`, `مگر زنده است. ${TAKEN.dari} زنده است، و در مزار است.`, 4.6],
} satisfies Record<string, Line>;
export const RELIEF = {
  come: [
    PAL,
    'Two men are coming with a lamp. They are too early! Put out the light and hide.',
    'دو نفر با چراغ می‌آیند. وقت‌شان نیست! چراغ را گل کن و پنهان شو.',
    5.4,
  ],
  dark: [GUARD, 'Why is it dark in here? Look between the shelves.', 'چرا اینجا تاریک است؟ بین الماری‌ها را ببین.', 4],
  bright: [GUARD, 'The light is on. Is somebody in here? Look between the shelves.', 'چراغ روشن است. کسی اینجاست؟ بین الماری‌ها را ببین.', 4.6],
  out: [PAL, 'They walk round the shelves. When their backs are turned, go to the door.', 'دور الماری‌ها می‌گردند. وقتی پشت‌شان طرفت شد، طرف دروازه برو.', 5.4],
} satisfies Record<string, Line>;
export const END = {
  copper: [
    PAL,
    'I took a roll of copper wire from the yard. Now they think a thief was here, and they will not look at the lines.',
    'از حویلی یک حلقه سیم مس گرفتم. حالا فکر می‌کنند دزد آمده بود، و لین‌ها را سیل نمی‌کنند.',
    7.6,
  ],
  know: [
    ME,
    'Now we know it all. There are explosives in the cliff, and three big guns point at it. Qader needs only one word.',
    'حالا همه چیز را می‌دانیم. در صخره مواد انفجاری است، و سه توپ طرفش است. قادر تنها یک کلمه کار دارد.',
    8,
  ],
  mine: [LATIF, 'And my brother is alive.', 'و برادرم زنده است.', 3],
  first: [
    JAN,
    `First we save the cliff. Then we go to Mazar and get ${TAKEN.name}.`,
    `اول صخره را نجات می‌دهیم. بعد به مزار می‌رویم و ${TAKEN.dari} را می‌آریم.`,
    5.4,
  ],
} satisfies Record<string, Line>;
/** What a guard calls when he sees somebody. */
export const HEY: Pair[] = [
  ['Hey! Who are you?', 'او! تو کی استی؟'],
  ['Stop! Thief!', 'ایستاد شو! دزد!'],
];
export const NOTICED: Pair = ['Who is there?', 'کی است آنجا؟'];

/** The twelve lines on the wall map: where on the map (0 to 1), whose it is, what one hears there. The posts call Qader. */
export interface Phone {
  id: string;
  x: number;
  y: number;
  name: Pair;
  says: Pair;
  post?: boolean;
}
export const PHONES: Phone[] = [
  {
    id: 'hill1',
    x: 0.12,
    y: 0.2,
    name: ['Gun on the first hill', 'توپ تپه اول'],
    says: ['First hill. Yes, Commander?', 'تپه اول. بلی، قومندان صاحب؟'],
    post: true,
  },
  { id: 'clinic', x: 0.34, y: 0.17, name: ['Clinic', 'کلینیک'], says: ['This is the clinic. Is somebody ill?', 'کلینیک است. کسی مریض است؟'] },
  {
    id: 'police',
    x: 0.62,
    y: 0.15,
    name: ['Police post', 'پوسته پولیس'],
    says: ['Police post. All quiet, Commander.', 'پوسته پولیس. خیریت است، قومندان صاحب.'],
    post: true,
  },
  {
    id: 'hospital',
    x: 0.87,
    y: 0.2,
    name: ['Hospital', 'شفاخانه'],
    says: ['Hospital. Please speak quietly, people sleep.', 'شفاخانه است. آرام گپ بزنید، مردم خواب استند.'],
  },
  { id: 'bakery', x: 0.1, y: 0.5, name: ['Bakery', 'نانوایی'], says: ['Bakery. The bread is ready at five.', 'نانوایی است. نان ساعت پنج تیار می‌شود.'] },
  {
    id: 'kaka',
    x: 0.37,
    y: 0.47,
    name: ["Kaka's tea house", 'چایخانه کاکا'],
    says: ['It is me, Kaka! First find Qader, then join him to me.', 'مه استم، کاکا! اول قادر را پیدا کن، باز با مه وصلش کن.'],
  },
  {
    id: 'hill2',
    x: 0.6,
    y: 0.5,
    name: ['Gun on the second hill', 'توپ تپه دوم'],
    says: ['Second hill. We are awake, Commander!', 'تپه دوم. بیدار استیم، قومندان صاحب!'],
    post: true,
  },
  { id: 'qader', x: 0.88, y: 0.52, name: ['Qader', 'قادر'], says: ['Qader here. Who is this? Speak!', 'قادر استم. کی استی؟ گپ بزن!'] },
  { id: 'hotel', x: 0.14, y: 0.81, name: ['Hotel', 'هوتل'], says: ['Hotel. We have no guests, only soldiers.', 'هوتل است. مهمان نداریم، تنها عسکر داریم.'] },
  {
    id: 'airport',
    x: 0.38,
    y: 0.79,
    name: ['Guards at the airport', 'پیره‌دارهای میدان هوایی'],
    says: ['Airport. Nothing to report, Commander.', 'میدان هوایی. گپی نیست، قومندان صاحب.'],
    post: true,
  },
  {
    id: 'hill3',
    x: 0.63,
    y: 0.82,
    name: ['Gun on the third hill', 'توپ تپه سوم'],
    says: ['Third hill. The gun is ready, Commander.', 'تپه سوم. توپ آماده است، قومندان صاحب.'],
    post: true,
  },
  { id: 'school', x: 0.86, y: 0.84, name: ['School', 'مکتب'], says: ['Nobody answers. The school is closed.', 'کسی جواب نمی‌دهد. مکتب بسته است.'] },
];
/** Who rings whom, again and again. One call is between two houses, so that not every call is his. */
export const CALLS: [string, string][] = [
  ['police', 'qader'],
  ['hill2', 'qader'],
  ['bakery', 'hospital'],
  ['airport', 'qader'],
  ['hill3', 'qader'],
  ['hill1', 'qader'],
];

/** The order. In each wrong word one letter is wrong (`at`); `was` is the right one. The wrong letters, one after the other, are the hidden word. */
export interface Wrong {
  word: number;
  at: number;
  was: string;
}
export interface Sheet {
  from: string;
  words: string[];
  wrong: Wrong[];
  hidden: string;
}
export const EN: Sheet = {
  from: 'MAZAR-E SHARIF TO BAMYAN',
  words: 'TOMORRAW MORNINL TEN TRUCKS OF BRIAD ARRIVE FROM THE NORVH . COMMANDER QADER MUST SEND GUARDS .'.split(' '),
  wrong: [
    { word: 0, at: 6, was: 'O' },
    { word: 1, at: 6, was: 'G' },
    { word: 5, at: 2, was: 'E' },
    { word: 9, at: 3, was: 'T' },
  ],
  hidden: 'ALIV',
};
export const FA: Sheet = {
  from: 'از مزار شریف به بامیان',
  words: 'فرزا صبن ده لاری نان از شماد می‌رسد . قومندان قادر باید پیره‌دار روان کند .'.split(' '),
  wrong: [
    { word: 0, at: 2, was: 'د' },
    { word: 1, at: 2, was: 'ح' },
    { word: 6, at: 3, was: 'ل' },
  ],
  hidden: 'زند',
};

/** The goals, each with how it is done. */
export const GOAL = {
  follow: [
    ['Follow the telephone wire to the exchange', 'از پشت سیم تلفون تا مخابرات برو'],
    ['The poles with the wire lead you there', 'پایه‌های سیم راه را نشان می‌دهد'],
  ],
  door: [
    ['Get to the door without the guard seeing you', 'خود را به دروازه برسان، پیره‌دار ترا نبیند'],
    ['Wait until he walks away from you, then go', 'صبر کن تا از تو دور شود، باز برو'],
  ],
  board: [
    ['Go to the wall map with the lamps', 'پیش نقشه دیوار با چراغ‌ها برو'],
    ['Every lamp is a telephone line', 'هر چراغ یک لین تلفون است'],
  ],
  find: [
    ["Find Qader's line", 'لین قادر را پیدا کن'],
    [
      'All his guards call him, so his lamp gets the most red strokes. Choose it and press {E}',
      'همه پیره‌دارها به او زنگ می‌زنند، پس چراغش زیادترین خط‌های سرخ را می‌گیرد. انتخابش کن و {E} را بزن',
    ],
  ],
  join: [
    ["Join Qader's line to Kaka's telephone", 'لین قادر را با تلفون کاکا وصل کن'],
    ['Kaka is ringing. Choose the lamp that blinks and press {E}', 'کاکا زنگ می‌زند. چراغی را که چشمک می‌زند انتخاب کن و {E} را بزن'],
  ],
  order: [
    ['Read the order in the corner', 'امر گوشه اتاق را بخوان'],
    ['Go to the typing machine and press {E}', 'پیش ماشین نوشته برو و {E} را بزن'],
  ],
  spell: [
    ['Find the words with a wrong letter', 'کلمه‌هایی را پیدا کن که یک حرف‌شان غلط است'],
    ['Choose a word and press {E}. The wrong letters make a new word', 'یک کلمه را انتخاب کن و {E} را بزن. حرف‌های غلط یک کلمه نو می‌سازد'],
  ],
  light: [
    ['Put out the light', 'چراغ را گل کن'],
    ['The switch is on the wall. Press {E}', 'سویچ سر دیوار است. {E} را بزن'],
  ],
  out: [
    ['Get to the door. Do not be seen', 'خود را به دروازه برسان. ترا نبینند'],
    ['Keep the shelves between you and their lamp', 'الماری‌ها بین تو و چراغ‌شان باشد'],
  ],
  fight: [
    ['They have seen you. Knock them down', 'ترا دیدند. بزن‌شان'],
    ['Then the way is free', 'باز راه آزاد است'],
  ],
  friend: [
    ['Go back to your friend', 'پیش رفیقت برو'],
    ['He waits where the wire comes from the road', 'آنجا که سیم از سرک می‌آید، منتظر است'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const DO = {
  corner: ['The exchange', 'مخابرات'],
  friend: ['Your friend', 'رفیقت'],
  back: ['Go back to the exchange', 'پس طرف مخابرات برو'],
  door: ['The door of the exchange', 'دروازه مخابرات'],
  enter: ['Go in', 'داخل شو'],
  map: ['Wall map', 'نقشه دیوار'],
  look: ['Look at the lamps', 'چراغ‌ها را ببین'],
  order: ['Read the order', 'امر را بخوان'],
  light: ['Put out the light', 'چراغ را گل کن'],
  out: ['Go out', 'بیرون شو'],
  knock: ['Knock him out', 'بی‌هوشش کن'],
  machine: ['Typing machine', 'ماشین نوشته'],
  switch: ['Light switch', 'سویچ چراغ'],
} satisfies Record<string, Pair>;
/** What a friend says when the player gets no further. */
export const STUCK = {
  follow: [
    PAL,
    'Go down the road, along the poles. The exchange is the big white house on the left.',
    'در سرک پایین برو، پهلوی پایه‌ها. مخابرات همان خانه کلان سفید دست چپ است.',
  ],
  door: [
    [PAL, 'When he walks to the corner, his back is turned. Then go to the door.', 'وقتی طرف کنج خانه می‌رود، پشتش طرفت است. همان وقت طرف دروازه برو.'],
    [PAL, 'Or go behind him quietly and knock him out.', 'یا بی‌صدا از پشتش برو و بی‌هوشش کن.'],
  ],
  board: [PAL, 'The map with the lamps hangs on the wall, behind the shelves.', 'نقشه با چراغ‌ها سر دیوار است، پشت الماری‌ها.'],
  order: [PAL, 'The typing machine stands in the corner of the room. Read what it writes.', 'ماشین نوشته در گوشه اتاق است. ببین چی می‌نویسد.'],
  light: [PAL, 'The switch is on the wall, beside the typing machine. Quick!', 'سویچ سر دیوار است، پهلوی ماشین نوشته. زود شو!'],
  out: [
    [PAL, 'They walk round the shelves. Go the other way round, to the door.', 'دور الماری‌ها می‌گردند. تو از طرف دیگر برو، تا دروازه.'],
    [PAL, 'If one turns his back, you can knock him out from behind.', 'اگر یکی پشتش را گرداند، می‌توانی از پشت بی‌هوشش کنی.'],
  ],
  friend: [PAL, 'I am at the corner, where the wire comes from the road. Come!', 'مه در کنج استم، آنجا که سیم از سرک می‌آید. بیا!'],
} satisfies Record<string, Said | Said[]>;
/** A button at the moment it is needed. */
export const TEACH = {
  creep: ['Press {C} to creep. Then the guards see and hear you less', '{C} را بزن و خم و بی‌صدا برو. باز پیره‌دارها ترا کمتر می‌بینند و می‌شنوند'],
  punch: ['{Click} to punch, {RightClick} to hit hard, hold {Q} to guard', '{Click} مشت، {RightClick} مشت محکم، {Q} را بگیر تا خود را نگاه کنی'],
} satisfies Record<string, Pair>;
/** What to do better after a loss. */
export const TIP = {
  door: [
    'Wait behind the trees until the guard walks away. If he sees you, hold {Q} to guard, then hit him.',
    'پشت درخت‌ها صبر کن تا پیره‌دار دور شود. اگر ترا دید، {Q} را بگیر و خود را نگاه کن، باز بزنش.',
  ],
  room: ['Put out the light first. Then keep the shelves between you and the two men.', 'اول چراغ را گل کن. باز الماری‌ها بین تو و آن دو نفر باشد.'],
  far: ['Stay near the exchange.', 'نزدیک مخابرات باش.'],
} satisfies Record<string, Pair>;
type Note = [title: Pair, text: Pair];
export const NOTE = {
  wary: ['The guard grows suspicious', 'پیره‌دار شکی می‌شود'] as Pair,
  bar: [
    ['The yellow bar', 'خط زرد'],
    ['It fills while a guard sees you. Get out of his sight before it is full.', 'تا وقتی پیره‌دار ترا می‌بیند پر می‌شود. پیش از پر شدن از چشمش گم شو.'],
  ] as Note,
  know: [
    ['What the call said', 'در تلفون چی گفتند'],
    [
      'Explosives in both niches. Three big guns on the hills. One word from Qader, and the cliff falls.',
      'در هر دو طاق مواد انفجاری. سر تپه‌ها سه توپ. یک کلمه از قادر، و صخره می‌افتد.',
    ],
  ] as Note,
  alive: [
    [`${TAKEN.name} is alive`, `${TAKEN.dari} زنده است`],
    ['He hid this word in an order from Mazar-e Sharif.', 'این کلمه را در یک امر از مزار شریف پنهان کرده بود.'],
  ] as Note,
};
export const FAR: Pair = ['You went too far from the exchange', 'از مخابرات زیاد دور رفتی'];
/** Words on the wall map and on the order. */
export const BOARD = {
  title: ['Telephone lines of Bamyan', 'لین‌های تلفون بامیان'],
  ring: ['Ring this line', 'به این لین زنگ بزن'],
  join: ['Join it to this line', 'با این لین وصل کن'],
  choose: ['Choose a lamp', 'یک چراغ را انتخاب کن'],
  call: ['A call: two lamps light up. Every call leaves a red stroke under both.', 'یک زنگ: دو چراغ روشن می‌شود. هر زنگ زیر هر دو چراغ یک خط سرخ می‌ماند.'],
  wrong: ["This is not Qader's line. Look for the lamp with the most red strokes.", 'این لین قادر نیست. چراغی را پیدا کن که زیادترین خط‌های سرخ را دارد.'],
  help: ['Look at the lamp with the ring. It has the most red strokes.', 'چراغ حلقه‌دار را ببین. زیادترین خط‌های سرخ را دارد.'],
  kaka: ['Qader is found. Now choose the lamp that blinks: Kaka.', 'قادر پیدا شد. حالا چراغی را انتخاب کن که چشمک می‌زند: کاکا.'],
  notKaka: ["This is not Kaka's telephone. Kaka's lamp is the one that blinks.", 'این تلفون کاکا نیست. چراغ کاکا همان است که چشمک می‌زند.'],
} satisfies Record<string, Pair>;
export const PAPER = {
  title: ['The order from Mazar', 'امر از مزار'],
  choose: ['Choose a word', 'یک کلمه را انتخاب کن'],
  pick: ['This word is wrong', 'این کلمه غلط است'],
  letters: ['The wrong letters', 'حرف‌های غلط'],
  either: [
    'Both sheets say the same, one is enough: English on the left, Dari on the right.',
    'هر دو ورق یک چیز می‌گوید، یکی کافی است: انگلیسی طرف چپ، دری طرف راست.',
  ],
  right: [
    'This word is written correctly. Look for a word with one letter that does not belong.',
    'این کلمه درست نوشته شده. کلمه‌ای را پیدا کن که یک حرفش جایش نیست.',
  ],
  help: ['Look at the word with the line under it.', 'کلمه‌ای را ببین که زیرش خط است.'],
  should: ['It should be', 'باید باشد'],
  is: [`${TAKEN.name} wrote`, `${TAKEN.dari} نوشته`],
} satisfies Record<string, Pair>;
/** The facts on the last card. */
export const TRIED: Pair = ['Lines tried', 'لین‌هایی که زنگ زدی'];
