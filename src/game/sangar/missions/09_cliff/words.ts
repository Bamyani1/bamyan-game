import { readTime, type Pair } from '../../../../core/read';
import { HERO, MATE, THEM } from '../../words';
/** Every text of this mission, English and Dari side by side. A spoken line: who, what, in Dari. */
export type { Pair };
export type Said = readonly [who: string, en: string, dari?: string];
const N = HERO,
  L = MATE.name,
  B = THEM.boss,
  G = THEM.one;
/** `slow` for the rules: whoever hears of the numbers for the first time also has to think. */
export const secs = (l: Said, slow = false) => (slow ? 0.4 + 1.15 * readTime(l[1], l[2]) : readTime(l[1], l[2]));

export const TITLE: Pair = ['Fifty-Five and Thirty-Eight', 'پنجاه و پنج و سی و هشت'];
export const SUB: Pair = [
  'Make the explosives in the Buddha cliff harmless at night, without one shot.',
  'مواد انفجاری را شبانه از کوه بودا بیرون کن، بی یک مرمی.',
];
/** Who wants what, and why now: under the title and in the pause menu. */
export const WHY: Pair = [
  'If the valley rises, Qader will blow up the Buddha cliff. Tonight we make his explosives harmless, without a shot.',
  'قادر می‌گوید: اگر مردم بخیزند، کوه بودا را می‌پراند. امشب باید مواد انفجاری او بی‌خطر شود، بی یک مرمی.',
];
export const HINT: Pair = [
  `The Dark Army has put explosives in the Buddha cliff. ${L} is waiting for you at the great niche.`,
  `${THEM.dari} در کوه بودا مواد انفجاری مانده است. ${MATE.dari} پیش تاق کلان منتظر توست.`,
];

export const FOOT = [
  [
    L,
    "Kaka heard it on Qader's line: five boxes of explosives in this cliff. If the valley rises, Qader will blow it up.",
    'قادر پنج صندوق مواد انفجاری در این کوه مانده است. اگر مردم بخیزند، کوه را می‌پراند.',
  ],
  [N, "Then we'll make them harmless tonight, without a shot. And he mustn't notice.", 'پس امشب آنها را بی‌خطر می‌کنیم، بی یک مرمی. او نباید خبر شود.'],
  [L, "Go up the stairs in the rock. I'll help you on the radio.", 'از زینه داخل کوه بالا برو. مه در رادیو کمکت می‌کنم.'],
] as const satisfies readonly Said[];

export const STAIRS = {
  first: [
    L,
    'There are three guards inside. The first is right above you. Wait until he turns his back.',
    'سه پیره‌دار داخل است. اولی بالای سرت است. صبر کن تا پشتش را بگرداند.',
  ],
  cable: [N, "This black cable goes from box to box. I'll follow it.", 'این سیم سیاه از یک صندوق به صندوق دیگر می‌رود. از پشتش می‌روم.'],
  held: [N, "Quiet. I won't hurt you. Someone will find you in the morning.", 'آرام باش. چیزی نمی‌شود. صبح کسی پیدایت می‌کند.'],
  asleep: [L, 'The second one is asleep. Stay crouched and walk past him.', 'دومی خواب است. خمیده از پیشش تیر شو.'],
  third: [L, "Now the third guard. He's looking out of the windows. Walk past behind him.", 'حالا پیره‌دار سوم. از کلکین بیرون را می‌بیند. از پشت سرش برو.'],
} as const satisfies Record<string, Said>;

export const BOX = {
  /** The rules, told in pictures before his first box. */
  rules: [
    [
      N,
      'The first box. The number on its lid is fifty-five, as on one of the crates I found. Every cord has a number too.',
      'این صندوق اول است. سر سرپوشش نمبر پنجاه و پنج است، و هر تار هم یک نمبر دارد.',
    ],
    [
      N,
      "It's our old game. You, me and Qader played it with stones when we were boys.",
      'این بازی قدیم ماست. وقتی بچه بودیم، قادر و تو و مه با سنگ بازی می‌کردیم.',
    ],
    [
      L,
      'I remember. Two of the numbers add up to the number on the lid. Those two cords are the right ones.',
      'یادم است. دو نمبر یکجا نمبر سرپوش می‌شود. همان دو تار درست است.',
    ],
    [N, "The other cord is a trap. It rings a bell at the guard post. I'll leave it alone.", 'تار دیگر دام است. در پوسته زنگ می‌زند. به آن دست نمی‌زنم.'],
    [L, 'And work only while the red lamp is dark. When it lights up, let go.', 'و فقط وقتی کار کن که چراغ سرخ گل است. وقتی روشن شد، ایلا کن.'],
  ],
  /** At the first box a mistake costs nothing. */
  learn: {
    cord: [N, 'Not this cord. I need the two that add up to fifty-five.', 'این تار جور نمی‌آید. دو تایی کار است که یکجا پنجاه و پنج شود.'],
    lamp: [L, 'Let go while the lamp is on. Pull again when it is dark.', 'وقتی چراغ روشن است، تار را ایلا کن. وقتی گل شد باز بکش.'],
  },
  firstDone: [
    [
      N,
      'The first box is harmless. My battery keeps its lamp blinking, so nobody will notice.',
      'صندوق اول بی‌خطر است. با بتری مه چراغش چشمک می‌زند، پس کسی خبر نمی‌شود.',
    ],
    [L, 'Good. Follow the cable to the second one.', 'خوب است. از پشت سیم تا صندوق دوم برو.'],
  ],
  second: [[N, 'Four cords now. Two of them make fifty-five again.', 'حالا چهار تار است. باز دو تایش پنجاه و پنج می‌شود.']],
  secondDone: [[N, "That's two. The third is higher up, behind the Buddha's head.", 'دو صندوق بی‌خطر است. سومی بالاتر است، پشت سر بودا.']],
  third: [[N, 'Careful. The number on this lid is thirty-eight, not fifty-five.', 'احتیاط. نمبر این سرپوش سی و هشت است، نی پنجاه و پنج.']],
  fourth: [[N, 'Box four. Thirty-eight again.', 'صندوق چهارم. باز سی و هشت.']],
  fifth: [[N, 'Box five, the last one. Fifty-five.', 'صندوق پنجم، آخری. پنجاه و پنج.']],
  last: [
    [N, "There's no number on this lid. And it has five cords.", 'سر این سرپوش نمبر نیست. و پنج تار دارد.'],
    [L, 'We only ever used two numbers: fifty-five and thirty-eight.', 'ما همیشه فقط دو نمبر داشتیم: پنجاه و پنج و سی و هشت.'],
    [N, "Then he wants both together. That's ninety-three, with three cords.", 'پس هر دو را یکجا می‌خواهد. می‌شود نود و سه، با سه تار.'],
  ],
  lies: [N, 'Wrong cord. That was the trap. One more mistake, and the bell rings.', 'تار غلط است. این دام بود. یک بار دیگر، و زنگ می‌زند.'],
} as const satisfies Record<string, Said | readonly Said[] | Record<string, Said>>;

export const HEAD = [
  [N, 'The three boxes in the great niche are harmless. Two are left, at the small niche.', 'سه صندوق تاق کلان بی‌خطر است. دو تای دیگر در تاق خرد مانده است.'],
  [L, "There are two guards at the foot of the small niche. You can't go in from below.", 'دو پیره‌دار پای تاق خرد نشسته. از پایین رفته نمی‌توانی.'],
  [N, "Then I'll climb down from the top. Bring your rope.", 'پس از بالا پایین می‌شوم. ریسمانت را بیاور.'],
] as const satisfies readonly Said[];

export const EDGE = [
  [L, 'One box hangs halfway down this rock. The other stands on a ledge below it.', 'یک صندوق در نیم راه این سنگ آویزان است. دیگری پایین‌تر سر یک لبه است.'],
  [
    L,
    "I'll hold the rope. Your hands will get tired, so rest at every red ribbon.",
    'مه ریسمان را می‌گیرم. دست‌هایت مانده می‌شود، پس پیش هر فیته سرخ دم بگیر.',
  ],
  [N, 'And the two guards below?', 'و دو پیره‌دار پایین؟'],
  [
    L,
    "If their torch comes, don't move. And keep off the dark rock: it breaks, and they'll hear it.",
    'اگر چراغ‌شان آمد، شور نخور. و از سنگ سیاه دور باش: می‌شکند، و صدایش را می‌شنوند.',
  ],
] as const satisfies readonly Said[];
export const ROPE = {
  stone: [G, "Who's up there?", 'کی آنجا بالا است؟'],
  still: [L, "Don't move until the light is gone! They heard you.", 'صدایت را شنیدند. تا چراغ نرفته، شور نخور.'],
  slip: [L, "I've got you. Rest at the next red ribbon.", 'محکمت گرفته‌ام. پیش فیته سرخ دیگر دم بگیر.'],
} as const satisfies Record<string, Said>;

export const CAVE = {
  needle: [
    [
      N,
      'All five boxes are harmless, but my tester still shows current. There must be a sixth box.',
      'هر پنج صندوق بی‌خطر است، مگر آله مه هنوز برق نشان می‌دهد. باید یک صندوق ششم باشد.',
    ],
    [L, 'Where would he hide it?', 'کجا پنهانش کرده باشد؟'],
    [
      N,
      "Where we hid everything as boys: in our old cave. It's close. There's a guard walking in front of it.",
      'جایی که ما در بچگی همه چیز را پنهان می‌کردیم: در مغاره کهنه ما. نزدیک است. یک پیره‌دار پیش رویش می‌گردد.',
    ],
  ],
  stone: [
    [
      N,
      'Our three hands on the stone: mine, yours and his. He came back to our cave.',
      'سه دست ما سر سنگ: از مه، از تو و از قادر. او به مغاره ما پس آمده است.',
    ],
  ],
  done: [
    [N, 'The tester shows nothing now. All six boxes are harmless. The cliff is safe.', 'حالا آله هیچ نشان نمی‌دهد. هر شش صندوق بی‌خطر است. کوه در امان است.'],
    [L, "Come back. I'm waiting in front of the great niche.", 'پایین بیا. پیش روی تاق کلان منتظرت استم.'],
  ],
} as const satisfies Record<string, readonly Said[]>;

export const END = [
  [G, 'Cliff to Commander Qader. All the lamps on the boxes are blinking.', `از کوه به ${THEM.bossDari}. چراغ همه صندوق‌ها چشمک می‌زند.`],
  [B, 'Good. As long as they blink, nobody in this valley will fight me.', 'خوب است. تا وقتی چشمک می‌زنند، در این دره هیچ کس با مه جنگ نمی‌کند.'],
  [L, "He doesn't know. He can't hurt the cliff with those boxes any more.", 'او خبر ندارد. دیگر با آن صندوق‌ها به کوه ضرر رسانده نمی‌تواند.'],
  [
    N,
    "But there are three big guns on the hills, and they can still hit it. We'll silence them before sunrise.",
    'مگر سه توپ کلان سر تپه‌هاست، و هنوز کوه را زده می‌تواند. پیش از آفتاب‌برآمد خاموش‌شان می‌کنیم.',
  ],
] as const satisfies readonly Said[];

/** Goals and hints: what to do, and how. */
export const GOAL = {
  stairs: [
    ['Go to the stairs in the cliff', 'به زینه‌های کوه برو'],
    ['The door is in the rock, to the right of the great niche', 'دروازه‌اش در سنگ است، طرف راست تاق کلان'],
  ],
  climb: [
    ['Climb the stairs without being seen', 'بی آن که دیده شوی از زینه بالا برو'],
    ['Crouch. When a guard turns his back, come up close behind him and press {E}', 'خم شو. وقتی پیره‌دار پشتش را گرداند، از پشت نزدیکش شو و {E} را بزن'],
  ],
  gallery: [
    ['Go through the tunnel to box 1 of 5', 'از دهلیز تا صندوق ۱ از ۵ برو'],
    ['Crouch and pass behind the guard at the windows, or press {E} at his back', 'خمیده از پشت پیره‌دار پیش کلکین تیر شو، یا از پشتش {E} را بزن'],
  ],
  first: [
    ['Kneel at box 1 of 5', 'پیش صندوق ۱ از ۵ زانو بزن'],
    ['Go to the box and press {E}', 'پیش صندوق برو و {E} را بزن'],
  ],
  second: [
    ['Go to box 2 of 5', 'تا صندوق ۲ از ۵ برو'],
    ['Follow the black cable on the wall', 'از پشت سیم سیاه سر دیوار برو'],
  ],
  third: [
    ['Go to box 3 of 5', 'تا صندوق ۳ از ۵ برو'],
    ['Up the slope, behind the head of the Buddha', 'از سربالایی بالا، پشت سر بودا'],
  ],
  rope: [
    ['Tie yourself to the rope', 'خود را به ریسمان بسته کن'],
    ['Go to the edge of the rock and press {E}', 'لب سنگ برو و {E} را بزن'],
  ],
  down: [
    ['Climb down to box 4 of 5', 'تا صندوق ۴ از ۵ پایین شو'],
    ['{S} down, {W} up, {A} {D} sideways. Rest at the red ribbons', '{S} پایین، {W} بالا، {A} {D} پهلو. پیش فیته‌های سرخ دم بگیر'],
  ],
  shelf: [
    ['Climb down to box 5 of 5', 'تا صندوق ۵ از ۵ پایین شو'],
    ['It stands on a ledge below you, to the right', 'سر یک لبه پایین‌تر از توست، طرف راست'],
  ],
  fifth: [
    ['Kneel at box 5 of 5', 'پیش صندوق ۵ از ۵ زانو بزن'],
    ['Press {E}', '{E} را بزن'],
  ],
  needle: [
    ['Find the sixth box in the old cave', 'صندوق ششم را در مغاره کهنه پیدا کن'],
    ['The needle rises as you get closer. Keep away from the guard', 'هر چه نزدیک شوی، سوزن بالا می‌رود. از پیره‌دار دور باش'],
  ],
  last: [
    ['Kneel at the sixth box', 'پیش صندوق ششم زانو بزن'],
    ['It is at the back of the cave. Press {E}', 'در آخر مغاره است. {E} را بزن'],
  ],
} satisfies Record<string, [goal: Pair, how: Pair]>;
export const WORK = {
  goal: (n: number | null): Pair =>
    n === null
      ? ['Pull the three cords that add up to 93 (55 + 38)', 'سه تاری را بکش که یکجا ۹۳ می‌شوند (۵۵ + ۳۸)']
      : [`Pull the two cords that add up to ${n}`, `دو تاری را بکش که یکجا ${n.toLocaleString('fa-AF')} می‌شوند`],
  keys: ['{A} {D}: choose a cord. Hold {E} while the lamp is dark. {S}: step back', '{A} {D}: تار را انتخاب کن. وقتی چراغ گل است {E} را محکم بگیر. {S}: پس شو'],
  dark: ['The lamp is dark: pull now', 'چراغ گل است: حالا بکش'],
  lit: ['The lamp is on: let go!', 'چراغ روشن است: ایلا کن!'],
  wait: ['The lamp is on: wait', 'چراغ روشن است: صبر کن'],
  lies: ['Wrong cord', 'تار غلط'],
  done: ['This box is harmless', 'این صندوق بی‌خطر است'],
} satisfies Record<string, Pair | ((n: number | null) => Pair)>;
/** What a friend says when he gets no nearer for a while: where to go, or what to do. */
export const NUDGE = {
  stairs: [L, 'The door to the stairs is in the rock, to the right of the great niche.', 'دروازه زینه در سنگ است، طرف راست تاق کلان.'],
  climb: [
    L,
    'Go up the stairs. If a guard looks your way, step back and wait. If he turns his back, walk up behind him.',
    'از زینه بالا برو. اگر پیره‌دار طرفت دید، پس شو و صبر کن. اگر پشتش را گرداند، از پشت نزدیکش شو.',
  ],
  gallery: [
    L,
    'The third guard is at the windows. Crouch, get behind him and hold him. Then go on to the end of the tunnel.',
    'پیره‌دار سوم پیش کلکین‌هاست. خم شو، از پشت محکمش بگیر. باز تا آخر دهلیز برو.',
  ],
  box: [L, 'Follow the black cable on the wall. It ends at the next box.', 'از پشت سیم سیاه سر دیوار برو. آخرش صندوق دیگر است.'],
  kneel: [L, 'The box is right beside you. Kneel down and look at the numbers.', 'صندوق پهلویت است. زانو بزن و نمبرها را ببین.'],
  cords: [
    L,
    'Add up the numbers on the cords. Two of them make the number on the lid. Hold one of these while the lamp is dark.',
    'نمبرهای تارها را جمع کن. دو تایش نمبر سرپوش می‌شود. یکی از همان‌ها را وقتی چراغ گل است محکم بگیر.',
  ],
  three: [L, 'Three cords this time. Add up the numbers until they make ninety-three.', 'این بار سه تار. نمبرها را جمع کن تا نود و سه شود.'],
  rope: [L, 'The rope is tied at the edge. Go there and take it.', 'ریسمان لب سنگ بسته است. آنجا برو و بگیرش.'],
  down: [
    L,
    'The box is below you. Let yourself down slowly, and rest at the red ribbons.',
    'صندوق پایین‌تر از توست. آهسته پایین شو، و پیش فیته‌های سرخ دم بگیر.',
  ],
  cave: [
    L,
    'Our cave is at the foot of the cliff, to the east. Go round the guard, along the trees.',
    'مغاره ما پای کوه است، طرف آفتاب‌برآمد. پیره‌دار را دور بزن، از پهلوی درخت‌ها برو.',
  ],
} as const satisfies Record<string, Said>;
export const LABEL = {
  up: ['Up the stairs', 'از زینه بالا'],
  stairs: ['Stairs', 'زینه'],
  edge: ['Rope', 'ریسمان'],
  box: ['Kneel at the box', 'پیش صندوق زانو بزن'],
  hold: ['Hold him from behind', 'از پشت محکمش بگیر'],
  heard: ['A guard notices you', 'پیره‌دار متوجه می‌شود'],
  rope: ['Take the rope', 'ریسمان را بگیر'],
  needle: ['The tester', 'آله'],
  cave: ['Our old cave', 'مغاره کهنه ما'],
  next: ['Box', 'صندوق'],
  way: ['This way', 'از این راه'],
} satisfies Record<string, Pair>;
export const HANDS = {
  rest: ['Good foothold. Your hands rest', 'پایت جای خوب دارد. دست‌ها دم می‌گیرند'],
  fresh: ['Your hands are fresh', 'دست‌هایت دم گرفته'],
  tired: ['Your hands are getting tired', 'دست‌هایت مانده می‌شود'],
  burn: ['Your hands burn. Find a red ribbon', 'دست‌هایت می‌سوزد. یک فیته سرخ پیدا کن'],
  still: ['The torch is searching. Hang still', 'چراغ دستی می‌پالد. شور نخور'],
} satisfies Record<string, Pair>;
/** Lost: what happened, and what to do next time. */
export const LOST = {
  seen: [
    ['A guard saw you and called the others.', 'پیره‌دار ترا دید و دیگران را صدا کرد.'],
    ['Stay crouched, and move only when he looks away.', 'خمیده باش، و فقط وقتی برو که او طرف دیگر می‌بیند.'],
  ],
  bell: [
    ['The bell rang and the guards came.', 'زنگ زد و پیره‌دارها آمدند.'],
    [
      'Pull only the cords that make the number on the lid, and only while the lamp is dark.',
      'فقط تارهایی را بکش که نمبر سرپوش می‌شوند، و فقط وقتی چراغ گل است.',
    ],
  ],
  rock: [
    ['The guards below saw you on the rock.', 'پیره‌دارهای پایین ترا سر سنگ دیدند.'],
    ['When their torch comes, do not move.', 'وقتی چراغ‌شان آمد، شور نخور.'],
  ],
  hands: [
    [`Your hands gave up, and ${L} pulled you up.`, `دست‌هایت دیگر تاب نیاورد و ${MATE.dari} بالایت کشید.`],
    ['Rest at every red ribbon.', 'پیش هر فیته سرخ دم بگیر.'],
  ],
} satisfies Record<string, [why: Pair, tip: Pair]>;
/** One button at a time, at the first box and at the first guard. */
export const TEACH = {
  creep: ['{C} to crouch: then they cannot hear you', '{C} خم رفتن: آن وقت صدایت را نمی‌شنوند'],
  cord: ['{A} {D}: choose a cord', '{A} {D}: تار را انتخاب کن'],
  pull: ['Hold {E} while the lamp is dark, let go when it lights up', 'وقتی چراغ گل است {E} را محکم بگیر، وقتی روشن شد ایلا کن'],
} satisfies Record<string, Pair>;
export const FACTS = { boxes: ['Boxes', 'صندوق‌ها'], shots: ['Shots', 'فیر'], lamps: ['Lamps still blinking', 'چراغ‌هایی که چشمک می‌زنند'] } satisfies Record<
  string,
  Pair
>;
