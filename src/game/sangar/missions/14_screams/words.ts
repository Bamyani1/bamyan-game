import { digits, type Pair } from '../../../../core/read';
import { B, K, THEM } from '../../words';
/** All that is spoken and shown in City of Screams. Who leads and who is his friend is chosen by the player: ME and PAL stand for their names, JAN and LATIF for the two whoever leads. */
export const ME = '@me',
  PAL = '@pal',
  JAN = '@jan',
  LATIF = '@latif',
  H = 'Bibi Hawa',
  WOMAN = 'A woman of Joy-e Shahr',
  MARZIA = 'Marzia',
  TEACHER = 'Ustad Parwin',
  YUNUS = 'Yunus',
  MAN = THEM.one,
  VOICE = 'A voice on the telephone';
type Said = readonly [who: string, en: string, fa?: string];
const n = (k: number) => digits(k);
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'City of Screams',
  dari: 'شهر غلغله',
  sub: ['Night and the first snow. The whole valley goes up to Shahr-e Gholghola.', 'شب و برف اول. تمام دره طرف شهر غلغله بالا می‌رود.'],
  why: [
    'The explosives are harmless, the guns are silent and the road is ours. Tonight Jawad is alone on his hill. Take his hill and bring him down alive.',
    'مواد انفجاری از کار افتاده، توپ‌ها خاموش است و سرک بسته است. امشب هیچ‌کس به کمک قادر نمی‌آید و او هیچ چیز را تهدید کرده نمی‌تواند. تپه‌اش را می‌گیریم و خودش را زنده پایین می‌آوریم.',
  ],
};
export const HINT: Pair = [
  'Jawad sits on Shahr-e Gholghola. Tonight the valley comes for him, out of the ground.',
  'قادر سر شهر غلغله شیشته است. امشب دره از زیر زمین پشتش می‌آید.',
];
/** The friends who can go up with him, all grown men of the bazaar. */
export const FRIENDS: Record<string, Pair> = { yusuf: ['Yusuf', 'یوسف'], sattar: ['Sattar', 'ستار'], daud: ['Daud', 'داوود'], anwar: ['Anwar', 'انور'] };

export const CARPET = {
  sit: [K, "Sit down, all of you. I'll say it once, and then we go.", 'همه بشینید. یک بار می‌گویم، باز می‌رویم.'],
  cliff: [
    K,
    "The explosives in the cliff are harmless. He can't hurt the Buddha cliff any more.",
    'مواد انفجاری صخره از کار افتاده. دیگر به صخره بودا ضرر رسانده نمی‌تواند.',
  ],
  guns: [K, "The three guns on the hills are silent. He can't shoot at the cliff or at the town.", 'سه توپ سر تپه‌ها خاموش است. سر شهر فیر کرده نمی‌تواند.'],
  road: [K, 'The road from Kabul is ours. Nobody is coming to help him.', 'سرک کابل بسته است. هیچ‌کس به کمکش نمی‌آید.'],
  alone: [ME, "So tonight he's alone on his hill, and he has no threats left.", 'پس امشب سر تپه‌اش تنها است، و هیچ چیز را تهدید کرده نمی‌تواند.'],
  paths: [
    PAL,
    'He knows every path up that hill. We played there as boys, the three of us.',
    'هر راه آن تپه را بلد است. هر سه ما در خوردی همان‌جا بازی می‌کردیم.',
  ],
  tunnel: [
    H,
    "But he doesn't know my potatoes. Our tunnel ends under Joy-e Shahr, behind his back.",
    'کچالوی مره نمی‌شناسد. تونل ما زیر جوی شهر تمام می‌شود، پشت سر او.',
  ],
  glasses: [
    K,
    "Each glass on the carpet is six of us. Three things are still open, and you'll decide them.",
    'هر گیلاس سر قالین شش نفر ما است. سه چیز هنوز معلوم نیست، و تو فیصله می‌کنی.',
  ],
  said: [K, "Then it's settled. It's eight o'clock. We go into the tunnel.", 'پس گپ خلاص شد. ساعت هشت زیر زمین می‌رویم.'],
  alive: [
    ME,
    'One more thing. Jawad comes down that hill alive. The valley will judge him, not a bullet.',
    'یک گپ دیگر. قادر از آن تپه زنده پایین می‌آید. دره سرش فیصله می‌کند، نه مرمی.',
  ],
  joke: [LATIF, 'Alive. I have a question for him about my brother.', 'زنده. مه فقط می‌خواهم پرسان کنم که برادرم کجاست.'],
} satisfies Record<string, Said>;

/** The three open things. Each answer has its good and its bad side written beside it. */
export type Where = 'west' | 'south';
export type Light = 'wolf' | 'shot';
export type With = 'four' | 'two';
export interface Answer {
  name: Pair;
  good: Pair;
  bad: Pair;
}
export const ASK = {
  title: ['The plan for tonight', 'پلان امشب'] as Pair,
  good: ['Good', 'خوبی'] as Pair,
  bad: ['Price', 'قیمت'] as Pair,
  key: ['Choose this', 'همین را انتخاب کن'] as Pair,
  done: ['Decided', 'فیصله شد'] as Pair,
  where: ['1. Where do our lamps and our noise go?', '۱. چراغ‌ها و سر و صدای ما کجا باشد؟'] as Pair,
  light: ['2. Who takes the searchlight at the gate?', '۲. نورافگن دروازه را کی از کار می‌اندازد؟'] as Pair,
  with: ['3. Who goes up the path with you?', '۳. کی با تو از راه بالا می‌رود؟'] as Pair,
  goal: [
    ['Make the three decisions', 'سه چیز را فیصله کن'],
    ['Go to a glass on the carpet and press {E}', 'پیش یک گیلاس سر قالین برو و {E} را بزن'],
  ] as [Pair, Pair],
  nudge: [
    K,
    'Two glasses stand apart from the others. Read what each one costs, then take one.',
    'دو گیلاس سر قالین است. بخوان که هر کدام چه قیمت دارد، پیش یکی برو و بگیرش.',
  ] as Said,
};
export const WHERE: Record<Where, Answer> = {
  west: {
    name: ['West, on the Sayedabad road', 'غرب، سر سرک سیدآباد'],
    good: ['His gun trucks will go there, away from the gate.', 'موترهای ماشیندارش آنجا می‌روند، دور از دروازه.'],
    bad: ['They will pass close to us, and they will come back when the shooting begins.', 'از نزدیک راه ما تیر می‌شوند، و وقتی جنگ شروع شد پس می‌آیند.'],
  },
  south: {
    name: ['South, below the car park', 'جنوب، پایین پارکینگ'],
    good: ['Half of the guards will run down from the gate.', 'نیم پیره‌دارها از دروازه پایین می‌دوند.'],
    bad: ['The gun trucks stay at the car park, a hundred steps from the gate.', 'موترهای ماشیندار در پارکینگ می‌مانند، صد قدم از دروازه.'],
  },
};
export const LIGHT: Record<Light, Answer> = {
  wolf: {
    name: ['Gorgak', 'گرگک'],
    good: ['He runs in the beam and it follows him. Nobody hears a shot.', 'در روشنی می‌دود و نور از پشتش می‌رود. هیچ‌کس صدای فیر را نمی‌شنود.'],
    bad: ['He will not be back with you until you are on the hill.', 'باز فقط بالای تپه پیشت پس می‌آید.'],
  },
  shot: {
    name: ['Your friend, with the long rifle', 'رفیقت، با تفنگ دراز'],
    good: ['One shot from a distance, and it is dark for good.', 'یک فیر از دور، و برای همیشه تاریک می‌شود.'],
    bad: ['The gate will hear the shot and wake up.', 'دروازه صدای فیر را می‌شنود و بیدار می‌شود.'],
  },
};
export const WITH: Record<With, Answer> = {
  four: {
    name: ['Yusuf, Sattar, Daud and Anwar: four rifles', 'یوسف، ستار، داوود و انور: چهار تفنگ'],
    good: ['Five guns beside you at the gate.', 'پنج تفنگ پیش دروازه پهلویت است.'],
    bad: ['Every sangar on the path is full.', 'تمام سنگرهای سر راه پر است.'],
  },
  two: {
    name: ['Daud and Anwar, with the machine gun', 'داوود و انور، با ماشیندار'],
    good: [
      'Yusuf and Sattar climb the back of the hill and take the upper sangar from behind.',
      'یوسف و ستار از پشت تپه بالا می‌شوند و سنگر بالا را از پشت می‌گیرند.',
    ],
    bad: ['Only three guns beside you at the gate.', 'پیش دروازه فقط سه تفنگ پهلویت است.'],
  },
};

export const TUNNEL = {
  later: ['Two hours later, under the fields of Joy-e Shahr', 'دو ساعت بعد، زیر کشتزارهای جوی شهر'] as Pair,
  long: [
    PAL,
    "Six hundred metres under the potato fields. And every sack of this earth went out past his taxman's scale.",
    'شش‌صد متر زیر زمین کچالو. و هر بوجی این خاک از پیش ترازوی مالیه‌گیر او بیرون رفته.',
  ],
  quiet: [ME, 'Quiet now. His road is over our heads.', 'حالا چپ باشید. سرک او بالای سر ما است.'],
  scratch: [PAL, "Something's scratching at the hatch.", 'یک چیز سر دریچه را می‌خراشد.'],
  wolf: [ME, 'Gorgak. He came over the fields by himself.', 'گرگک است. خودش از سر کشتزارها آمده.'],
  back: [PAL, "Don't go back. The others are right behind us.", 'پس نرو. دیگران از پشت ما می‌آیند.'],
} satisfies Record<string, Said | Pair>;

export const JOY = {
  snow: [ME, 'The first snow.', 'برف اول.'],
  good: [PAL, 'Good. Snow swallows every sound.', 'خوب است. برف هر صدا را می‌خورد.'],
  lamps: [
    PAL,
    'There! Thirty coats on thirty sticks, and hammers on tin. Tonight Kaka is three hundred men.',
    'آنه! سی بالاپوش سر سی چوب، و چکش سر حلبی. امشب کاکا سه‌صد نفر است.',
  ],
  roofs: [PAL, 'The roofs pass it on. One lamp after the other.', 'بام‌ها اشاره را تیر می‌کنند. یک چراغ پشت دیگر.'],
  door: [WOMAN, 'You brought Musa to safety. Come in!', 'موسی را به جای امن رساندید. بیایید داخل!'],
  bandage: [PAL, "Not tonight. But we'll take your bandages up the hill with us.", 'امشب نی. مگر پتی‌هایت را با خود سر تپه می‌بریم.'],
  west: [PAL, 'Look at the road. His trucks are driving to the lamps.', 'سرک را سیل کن. موترهایش طرف چراغ‌ها می‌روند.'],
  south: [
    PAL,
    'Shooting in the south. His guards are running down there. But I hear no engine: the trucks are staying.',
    'در جنوب فیر است. پیره‌دارهایش آنجا پایین می‌دوند. مگر صدای ماشین نیست: موترها ایستاد است.',
  ],
} satisfies Record<string, Said>;

export const FOOT = {
  trucks: [PAL, "Lights on the road! Down, and don't move.", 'چراغ سر سرک! خم شو و شور نخور.'],
  passed: [PAL, 'They saw nothing. Go on.', 'هیچ چیز ندیدند. برو.'],
  seen: [MAN, "There's someone in the field! Turn round!", 'کسی در کشتزار است! دور بخور!'],
  turned: [PAL, "One of them has seen us. It's driving back to the gate.", 'یکی‌شان ما را دید. پس طرف دروازه می‌رود.'],
  ditch: [PAL, 'From here the searchlight sees everything. Wait in this ditch.', 'از اینجا به بعد نورافگن همه چیز را می‌بیند. در همین جویچه صبر کن.'],
} satisfies Record<string, Said>;

export const BEAM = {
  go: [ME, 'Gorgak. Run!', 'گرگک. بدو!'],
  follows: [PAL, "The light's following him. Now, while it's off us!", 'نور از پشتش رفت. حالا، تا طرف دیگر سیل می‌کند!'],
  still: [PAL, 'I need a steady hand. Stay behind me.', 'دست آرام کار دارم. پشت سر مه باش.'],
  out: [PAL, "It's out. But they all heard that.", 'تاریک شد. مگر حالا همه‌شان شنیدند.'],
  found: [MAN, 'There, at the wall! Everybody out!', 'آنه، پیش دیوار! همه بیرون!'],
  awake: [MAN, 'The light! Everybody to the sandbags!', 'نورافگن! همه پشت سنگر!'],
} satisfies Record<string, Said>;

export const YARD = {
  gate: [PAL, "The gate. They're behind sandbags, row after row.", 'دروازه. پشت بوجی‌های ریگ استند، یک قطار پشت دیگر.'],
  lie: [
    PAL,
    "Fewer than I thought. Musa's last lie sent some to the wrong side of the hill.",
    'از فکرم کمتر استند. دروغ آخر موسی چند نفر را به طرف غلط تپه روان کرده.',
  ],
  truck: [PAL, 'An engine! A gun truck is coming to the car park.', 'صدای ماشین! یک موتر ماشیندار طرف پارکینگ می‌آید.'],
  more: [PAL, 'And another one behind it.', 'و یکی دیگر از پشتش.'],
  last: [PAL, 'That was his last truck.', 'همین آخرین موترش بود.'],
  ours: [PAL, 'The yard is ours.', 'حویلی از ما شد.'],
  yunus: [YUNUS, "Don't shoot! I'm Yunus, Musa's son. I never wanted to stand here.", 'فیر نکنید! مه یونس استم، بچه موسی. هیچ وقت نمی‌خواستم اینجا باشم.'],
  home: [
    ME,
    "We promised your father we'd bring you home. Go down to Joy-e Shahr. He's waiting.",
    'به پدرت وعده داده بودم که خانه می‌برمت. پایین به جوی شهر برو. منتظرت است.',
  ],
} satisfies Record<string, Said>;

export const CLIMB = {
  path: [PAL, 'Now the path. Two sangars, and then the top.', 'حالا راه. دو سنگر، و باز سر تپه.'],
  low: [PAL, 'The lower one is empty. Up!', 'سنگر پایین خالی شد. بالا!'],
  back: [PAL, 'Shots behind them. That is Yusuf! They came up the back of the hill.', 'از پشت‌شان فیر است. یوسف است! از پشت تپه بالا شده‌اند.'],
  high: [PAL, 'The upper one too. Only Jawad is left.', 'سنگر بالا هم. فقط خودش مانده.'],
  wolf: [ME, 'Gorgak! You found us.', 'گرگک! پیدا کردی ما را.'],
  push: [PAL, "They won't move. We're going in. Cover us!", 'از جای‌شان نمی‌خیزند. ما پیش می‌رویم. پشت ما را بگیر!'],
  bullets: [PAL, 'Take their magazines. You will need them.', 'شاجورهای‌شان را بگیر. به کارت می‌آید.'],
  empty: [PAL, 'Empty? Here, take two of mine!', 'خالی شد؟ بگیر، دو شاجور از مه!'],
} satisfies Record<string, Said>;

export const TOP = {
  taught: [
    B,
    'Arman Mohsen! Sohrab! I showed you this hill when you were boys. I know where you put your feet.',
    'جان محسن! لطیف! این تپه را مه در خوردی به شما نشان دادم. می‌دانم پای‌تان را کجا می‌مانید.',
  ],
  left: [B, 'First the wall, then the gap. You did that when you were ten.', 'اول دیوار، باز رخنه. ده‌ساله که بودی همین کار را می‌کردی.'],
  knows: [PAL, 'He knows everything we did as boys. Do something we never did.', 'هر کاری که در خوردی می‌کردیم یادش است. یک کاری کن که هیچ وقت نکرده باشیم.'],
  never: [ME, 'We never asked anybody for help.', 'ما هیچ وقت از کسی کمک نخواستیم.'],
  ask: [
    PAL,
    "Then ask. Send me to the empty sangar on the left. He can't look both ways.",
    'پس بخواه. مره به سنگر خالی دست راست روان کن. دو طرف را یک‌جا دیده نمی‌تواند.',
  ],
  going: [PAL, 'Going. Keep his eyes on you until I am there.', 'رفتم. تا مه می‌رسم، چشمش را طرف خود نگاه کن.'],
  turns: [B, 'You? On my right? Since when do you two...', 'تو؟ طرف راست مه؟ از کی شما دو نفر...'],
  safe: [PAL, 'Your bullets only hit his sandbags. And we want him alive.', 'مرمی‌هایت در بوجی‌هایش می‌ماند. و ما او را زنده می‌خواهیم.'],
  now: [PAL, "He's looking at me. Now, the wolf!", 'طرف مه سیل می‌کند. حالا، گرگ!'],
  off: [B, 'Take him off! Take the wolf off me!', 'دورش کنید! گرگ را از سرم دور کنید!'],
  over: [ME, "It's over, Jawad.", 'خلاص شد، قادر.'],
  clever: [B, 'You were never this clever alone.', 'تو تنها هیچ وقت این‌قدر هوشیار نبودی.'],
  alone: [ME, 'No. And tonight I was not alone.', 'نه. و امشب تنها نبودم.'],
} satisfies Record<string, Said>;

export const END = {
  cliff: [
    K,
    'Jawad. You put explosives in the Buddha cliff and called this valley your hostage.',
    'قادر. تو به صخره بودا مواد انفجاری بسته کردی و گفتی این دره گروگان تو است.',
  ],
  flour: [
    MARZIA,
    'You took the flour of forty families before the winter. It is all in my book, sack by sack.',
    'آرد چهل خانواده را پیش از زمستان بردی. همه‌اش در کتابچه‌ام نوشته است، بوجی به بوجی.',
  ],
  list: [
    TEACHER,
    'You wrote my name on a list because I teach. Twenty-three of us lived in a cave.',
    'نام مره در لست نوشتی، چون معلم استم. بیست و سه نفر ما در مغاره زندگی کردیم.',
  ],
  brother: [LATIF, 'And my brother? Is Farhad still alive?', 'و برادرم؟ عنایت کجاست؟'],
  north: [B, 'In the north. Alive. They need him more than they ever needed me.', 'در شمال. زنده است. او را از مه کرده زیادتر کار دارند.'],
  receipt: [
    MARZIA,
    "Your men gave us a paper for every sack they took. Here's yours. Received: one commander.",
    'نفرهایت برای هر بوجی که بردند یک رسید دادند. این هم رسید تو. تسلیم شد: یک قومندان.',
  ],
  judge: [
    K,
    "Nobody here will shoot you. You'll sit in a cellar and eat our potatoes until the valley can judge you.",
    'اینجا هیچ‌کس تو را نمی‌زند. در زیرزمینی می‌شینی و کچالوی ما را می‌خوری، تا دره سرت فیصله کند.',
  ],
  rings: [LATIF, 'His telephone.', 'تیلفون او.'],
  bamyan: [VOICE, 'Bamyan? ... Bamyan, answer!', 'بامیان؟ ... بامیان، جواب بده!'],
  nobody: [ME, 'Nobody answers.', 'هیچ‌کس جواب نمی‌دهد.'],
  roofs: [K, 'Look down. A lamp on every roof.', 'پایین را سیل کن. سر هر بام یک چراغ.'],
  key: [LATIF, "After Gholghola, I said. I have Farhad's glasses. Now I drive.", 'گفته بودم، بعد از غلغله. حالا مه دریوری می‌کنم.'],
  where: [JAN, 'North.', 'شمال.'],
} satisfies Record<string, Said>;

export const GOAL = {
  tunnel: [
    ['Follow the tunnel to the cellar under Joy-e Shahr', 'از تونل تا زیرزمینی جوی شهر برو'],
    ['Your friends walk behind you', 'رفیق‌هایت از پشتت می‌آیند'],
  ],
  ladder: [
    ['Climb up into Joy-e Shahr', 'به جوی شهر بالا شو'],
    ['Go to the ladder and press {E}', 'پیش زینه برو و {E} را بزن'],
  ],
  sign: [
    ['Give Kaka Rahim the signal with your lamp', 'با چراغت به کاکا قربان اشاره بده'],
    ['Go to the edge of the houses and press {E}', 'تا لب خانه‌ها برو و {E} را بزن'],
  ],
  foot: [
    ['Go along the foot of the hill to the last ditch', 'از پای تپه تا جویچه آخر برو'],
    ['Follow the line on the ground. Hold {Shift} to run', 'از خط روی زمین برو. {Shift} را بگیر و بدو'],
  ],
  hide: [
    ['Keep down until the trucks have passed', 'تا تیر شدن موترها خم باش'],
    ['{C} to crouch. Do not move', 'با {C} خم شو. شور نخور'],
  ],
  cross: [
    ['Reach the ticket office while the light follows Gorgak', 'تا نور پشت گرگک است، به دفتر تکت برس'],
    ['Run, and keep out of the beam', 'بدو، و در روشنی نیا'],
  ],
  wait: [
    ['Wait for the shot', 'منتظر فیر باش'],
    ['Stay in the ditch', 'در جویچه بمان'],
  ],
  office: [
    ['Reach the ticket office', 'به دفتر تکت برس'],
    ['It is dark now. Run', 'حالا تاریک است. بدو'],
  ],
  yard: (left: number): [Pair, Pair] => [
    ['Take the gate and the yard', 'دروازه و حویلی را بگیر'],
    [
      `Guards left: ${left}. Shoot from behind cover. {Z} sends your friends ahead`,
      `پیره‌دار مانده: ${n(left)}. از پشت پناه فیر کن. {Z} رفیق‌ها را پیش روان می‌کند`,
    ],
  ],
  truck: (k: number, of: number): [Pair, Pair] => [
    ['Stop the gun truck', 'موتر ماشیندار را ایستاد کن'],
    [
      `Truck ${k} of ${of}. Shoot the man at the gun while he loads, or the truck itself`,
      `موتر ${n(k)} از ${n(of)}. مرد پشت ماشیندار را وقت پر کردن بزن، یا خود موتر را`,
    ],
  ],
  low: (left: number): [Pair, Pair] => [
    ['Take the lower sangar', 'سنگر پایین را بگیر'],
    [`Guards left: ${left}. The path goes on behind it`, `پیره‌دار مانده: ${n(left)}. راه از پشتش بالا می‌رود`],
  ],
  high: (left: number): [Pair, Pair] => [
    ['Take the upper sangar', 'سنگر بالا را بگیر'],
    [`Guards left: ${left}. After it comes the top`, `پیره‌دار مانده: ${n(left)}. بعد از آن سر تپه است`],
  ],
  yunus: [
    ['Go to the man with his hands up', 'پیش مردی برو که دست‌هایش بالا است'],
    ['He is standing in the yard and is not shooting', 'در حویلی ایستاده و فیر نمی‌کند'],
  ],
  qader: [
    ['Get to Jawad at the top', 'سر تپه پیش قادر برو'],
    ['He shoots well. Stay behind the walls', 'خوب فیر می‌کند. پشت دیوارها باش'],
  ],
  send: [
    ['Send your friend to the empty sangar on the left', 'رفیقت را به سنگر خالی دست راست روان کن'],
    ['Hold {Z}, look at the marked sandbags and choose "Go there"', '{Z} را بگیر، طرف بوجی‌های نشانی‌شده سیل کن و «آنجا بروین» را انتخاب کن'],
  ],
  wolf: [
    ['Send Gorgak at Jawad', 'گرگک را سر قادر روان کن'],
    ['Press {1} while Jawad looks at your friend', 'تا قادر طرف رفیقت سیل می‌کند، {1} را بزن'],
  ],
  take: [
    ["Take Jawad's rifle", 'تفنگ قادر را بگیر'],
    ['He is down and alive. Go to him and press {E}', 'افتاده و زنده است. پیشش برو و {E} را بزن'],
  ],
  phone: [
    ['Answer his telephone', 'تیلفون او را جواب بده'],
    ['It is ringing in the sangar. Press {E}', 'در سنگر زنگ می‌زند. {E} را بزن'],
  ],
} satisfies Record<string, [Pair, Pair] | ((...k: number[]) => [Pair, Pair])>;
export const KEY = {
  climb: ['Climb up', 'بالا شو'],
  lamp: ['Raise the lamp', 'چراغ را بالا کن'],
  rifle: ['Take his rifle', 'تفنگش را بگیر'],
  answer: ['Lift the handset', 'گوشی را بردار'],
} satisfies Record<string, Pair>;
export const NUDGE = {
  tunnel: [PAL, "Straight on. There's only one way.", 'مستقیم برو. همین یک راه است.'],
  ladder: [PAL, 'The ladder is in the corner, under the hatch.', 'زینه در کنج است، زیر دریچه.'],
  sign: [
    PAL,
    'Go past the last house, where the valley can see you, and raise the lamp. Then Kaka will begin.',
    'از خانه آخر تیر شو، جایی که دره تو را می‌بیند، و چراغ را بالا کن. باز کاکا شروع می‌کند.',
  ],
  foot: [PAL, 'Keep the hill on your left and go on. The marker shows the ditch.', 'تپه را طرف دست چپ بگیر و برو. نشانی جویچه را نشان می‌دهد.'],
  cross: [PAL, "Run to the ticket office now. The light's coming back.", 'حالا طرف دفتر تکت بدو. نور پس می‌آید.'],
  yard: [PAL, "Stay in cover and shoot when they look out. I'll shoot with you.", 'پشت یک چیز باش و وقتی سر بالا می‌کنند فیر کن. مه هم با تو فیر می‌کنم.'],
  truck: [PAL, 'When the big gun is quiet he stands up to reload. Then shoot!', 'وقتی ماشیندار کلان چپ شد، برای پر کردن می‌خیزد. همان وقت فیر کن!'],
  yunus: [PAL, 'One of them stands in the yard with his hands up. Go and see who he is.', 'یکی‌شان در حویلی دست‌بالا ایستاده. برو ببین کی است.'],
  path: [
    PAL,
    'Follow the path up. Send us ahead with a hand signal if they pin you down.',
    'از راه بالا برو. اگر نگذاشتند سر بالا کنی، با اشاره دست ما را پیش روان کن.',
  ],
  send: [PAL, 'Hold the signal key, look at the marked sandbags, and send me there.', 'دکمه اشاره را بگیر، طرف بوجی‌های نشانی‌شده سیل کن و مره آنجا روان کن.'],
  wolf: [PAL, "Now! Send Gorgak, he isn't looking at you!", 'حالا! گرگک را روان کن، طرف تو سیل نمی‌کند!'],
  take: [PAL, "He's down. Go and take his rifle.", 'افتاد. برو و تفنگش را بگیر.'],
  phone: [PAL, "It's ringing behind the sandbags, on the crate.", 'پشت بوجی‌ها، سر صندوق زنگ می‌زند.'],
} satisfies Record<string, Said>;
export const MARK = {
  one: ['Glass 1', 'گیلاس ۱'] as Pair,
  two: ['Glass 2', 'گیلاس ۲'] as Pair,
  ladder: ['Ladder', 'زینه'] as Pair,
  lamp: ['Give the signal here', 'همین‌جا اشاره بده'] as Pair,
  ditch: ['Last ditch', 'جویچه آخر'] as Pair,
  cellar: ['Cellar under Joy-e Shahr', 'زیرزمینی جوی شهر'] as Pair,
  office: ['Ticket office', 'دفتر تکت'] as Pair,
  gate: ['Gate', 'دروازه'] as Pair,
  low: ['Lower sangar', 'سنگر پایین'] as Pair,
  high: ['Upper sangar', 'سنگر بالا'] as Pair,
  top: ['The top', 'سر تپه'] as Pair,
  wall: ['Empty sangar', 'سنگر خالی'] as Pair,
  boss: [B, THEM.bossDari] as Pair,
  phone: ['Telephone', 'تیلفون'] as Pair,
  light: ['Searchlight', 'نورافگن'] as Pair,
  guard: [MAN, 'پیره‌دار'] as Pair,
};
export const TEACH = {
  hide: ['{C} to crouch. If you keep still in the dark, they cannot see you', '{C}: خم شو. کسی که در تاریکی شور نخورد دیده نمی‌شود'],
  shoot: ['Hold {RightClick} to aim, {Click} to shoot, {R} to reload', '{RightClick} را بگیر تا نشانه بگیری، {Click} فیر، {R} پر کردن'],
  cover: ['{C} behind sandbags or a wall: they cannot hit you there', 'پشت بوجی یا دیوار {C}: آنجا به تو نمی‌خورد'],
  help: ['A friend is down: go to him and press {E} to help him up', 'رفیقت افتاده: پیشش برو و {E} را بزن تا بلند شود'],
  sign: ['Hold {Z}, look at a place and choose "Go there"', '{Z} را بگیر، طرف یک جا سیل کن و «آنجا بروین» را انتخاب کن'],
  wolf: ['{1}: Gorgak pulls Jawad down', '{1}: گرگک قادر را می‌اندازد'],
  guard: ['{1}: Gorgak pulls the nearest guard down', '{1}: گرگک نزدیک‌ترین پیره‌دار را می‌اندازد'],
} satisfies Record<string, Pair>;
export const METER = { light: ['The light follows Gorgak', 'نور پشت گرگک است'] as Pair, aim: ['Your friend aims', 'رفیقت نشانه می‌گیرد'] as Pair };
/** What to do next time, said after he fell. */
export const TIP = {
  foot: [
    'Keep down with {C} when lights come near, and do not move until they have passed.',
    'وقتی چراغ نزدیک می‌شود با {C} خم شو، و تا تیر نشده شور نخور.',
  ] as Pair,
  yard: [
    'Stay behind the sandbags and let your friends shoot with you. The man on the truck can be hit while he loads.',
    'پشت بوجی‌ها باش و بگذار رفیق‌هایت هم فیر کنند. مرد سر موتر را وقت پر کردن زده می‌توانی.',
  ] as Pair,
  climb: [
    'Send your friends ahead with {Z}, and shoot while the guards look at them.',
    'با {Z} رفیق‌هایت را پیش روان کن، و تا پیره‌دارها طرف آن‌ها سیل می‌کنند فیر کن.',
  ] as Pair,
  runner: ['Runners come round your side while you hide. Watch both sides: they are light, and in the open while they run.'] as Pair,
  gunner: ['Keep off the open path while the machine gun fires. Go left behind the ruined walls to his side, or run while he loads.'] as Pair,
  sharp: ['When his glass glints, take a few steps at once. Go up on the right from wall to wall, until you are close to him.'] as Pair,
  pair: ['When the glass glints, take a few steps. And watch your sides: a runner comes round while you hide.'] as Pair,
  top: [
    'Do not go up to Jawad alone. Send your friend to the empty sangar on the left with {Z}, then Gorgak with {1}.',
    'تنها پیش قادر بالا نرو. با {Z} رفیقت را به سنگر خالی دست راست روان کن، باز با {1} گرگک را.',
  ] as Pair,
};
/** Why it was lost. */
export const LOST = {
  alone: ['Jawad was faster. He knew which way you would come.', 'قادر تیزتر بود. می‌داند که تو چطور می‌آیی.'] as Pair,
  down: ['You fell on the hill.', 'سر تپه افتادی.'] as Pair,
};
/** After the end, for the card with the numbers. */
export const FACTS = { carried: ['Friends out of the fight', 'رفیق‌هایی که بردند'], help: ['Asked for help', 'چند بار کمک خواستی'] } satisfies Record<
  string,
  Pair
>;
/** The row of the key help that only this mission has. Its Dari is in src/ui/dari.ts. */
export const WOLF_KEY = 'Gorgak: pull a guard down';
export const DAWN: Pair = ['At dawn, on top of Shahr-e Gholghola', 'دم صبح، سر شهر غلغله'];
