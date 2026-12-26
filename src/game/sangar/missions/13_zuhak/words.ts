import { digits, type Pair } from '../../../../core/read';
import { LEADS, MATE, TAKEN, THEM } from '../../words';
/** All that is spoken and shown in The Thousand of Zuhak. Who leads and who is his friend is chosen by the player: ME and PAL stand for their names. */
export const ME = '@me',
  PAL = '@pal',
  MAN = THEM.one,
  CAPTAIN = 'Captain',
  PLACES = 5,
  COATS = 6,
  LAMP = 8,
  MOTOR = 25,
  NEED = 300,
  MOST = 340;
type Said = readonly [who: string, en: string, fa?: string];
const n = (k: number) => digits(k);
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'The Thousand of Zuhak',
  dari: 'هزار نفر ضحاک',
  sub: [
    'Evening, the old fort on the road from Kabul. Twelve people must look like three hundred.',
    'شام، قلعه کهنه سر راه کابل. دوازده نفر باید مثل سه‌صد نفر معلوم شوند.',
  ],
  why: [
    'Help for Jawad comes on the road from Kabul, and forty men hold it. There are twelve of us. If they think we are three hundred, they will leave without a fight.',
    'چهل نفر یگانه سرک کابل را گرفته‌اند. ما دوازده نفر استیم. اگر فکر کنند سه‌صد نفر استیم، بی‌جنگ می‌روند.',
  ],
};
export const HINT: Pair = [
  'Forty men hold the road from Kabul. Make twelve people look like three hundred.',
  'چهل نفر سرک کابل را گرفته‌اند. دوازده نفر را مثل سه‌صد نفر نشان بده.',
];
export const PLAN = {
  forty: [
    PAL,
    'Forty men are up there, in the Red City of Zuhak. They keep the road from Kabul open for Jawad. And there are twelve of us.',
    'آن بالا، در قلعه کهنه ضحاک، چهل نفر است. یگانه سرک کابل دست آن‌هاست. و ما دوازده نفر استیم.',
  ],
  count: [
    ME,
    'Tonight we are three hundred. Nobody can count men in the dark. They count lamps.',
    'امشب سه‌صد نفر استیم. در تاریکی هیچ‌کس نفر را حساب کرده نمی‌تواند. چراغ‌ها را حساب می‌کنند.',
  ],
  eight: [
    PAL,
    'They see one lamp and think of eight men around it. We have thirty lamps, thirty old coats and four cars.',
    'یک چراغ که ببینند، فکر می‌کنند هشت نفر دورش است. ما سی چراغ داریم، سی بالاپوش کهنه و چهار موتر.',
  ],
  leave: [ME, "They'll get scared, and they'll leave. Nobody has to die here.", 'باز می‌ترسند و می‌روند. لازم نیست کسی اینجا بمیرد.'],
} satisfies Record<string, Said>;
export const HANG = {
  first: [
    PAL,
    'The sticks are already in the ground, at five places along this road. Hang a coat and a lamp on each.',
    'چوب‌ها را در زمین زده‌ایم، در پنج جای این راه. سر هر کدام یک بالاپوش و یک چراغ می‌مانیم.',
  ],
  good: [PAL, "From a distance, that's a man on guard. On to the next place.", 'از دور مثل یک پیره‌دار معلوم می‌شود. به جای دیگر برو.'],
  half: [ME, 'This one looks like my teacher.', 'این یکی مثل معلم مکتب مه است.'],
  joke: [PAL, 'And it listens better than you did.', 'و از تو کرده خوبتر گوش می‌کند.'],
  all: [PAL, 'Thirty lamps! But they hear nothing. Three hundred men would have cars.', 'سی چراغ! حالا صدا کم است. سه‌صد نفر موتر هم دارد.'],
} satisfies Record<string, Said>;
export const START = {
  go: [
    PAL,
    'There are four old cars between the lamps. Start all four, and leave the lights on.',
    'چهار موتر کهنه در بین چراغ‌ها ایستاد است. هر چهارش را چالان کن و چراغ‌هایش را روشن بمان.',
  ],
  old: [PAL, 'This one is older than both of us. Try again.', 'این یکی از هر دوی ما پیرتر است. باز چالانش کن.'],
  runs: [PAL, "It's running! They're all at the wall up there now.", 'چالان شد! حالا همه‌شان بالا پیش دیوار استند.'],
} satisfies Record<string, Said>;
export const LOOK = {
  comes: [
    PAL,
    "There's a lantern coming from the fort. They're sending a scout for a closer look.",
    'یک چراغ از قلعه می‌آید. یک دیده‌بان روان کرده‌اند که ما را از نزدیک ببیند.',
  ],
  sticks: [
    ME,
    "Up close he'll see sticks. So we have to be where he looks. Everybody with me!",
    'از نزدیک چوب‌ها را می‌بیند. پس هر جا که او سیل کند، ما باید آنجا باشیم. همه با مه!',
  ],
  walk: [ME, 'Walk around! Between the lamps! Talk!', 'بگردید! بین چراغ‌ها! گپ بزنید!'],
  many: [MAN, 'They are everywhere. How many are there?', 'هر طرف استند. چند نفر است؟'],
  doubt: [MAN, "That one isn't moving. Is that a stick?", 'آن یکی شور نمی‌خورد. چوب است؟'],
  second: [
    PAL,
    "He's going back. But there's another lantern. This one's going to place five!",
    'پس می‌رود. مگر یک چراغ دیگر می‌آید. این یکی طرف جای پنجم می‌رود!',
  ],
  third: [
    PAL,
    "One more, and he's coming right up to place three. He wants to touch the coats!",
    'یکی دیگر هم می‌آید، تا پیش جای سوم. می‌خواهد به بالاپوش‌ها دست بزند!',
  ],
  near: [ME, 'Too close. Now, Gorgak.', 'بسیار نزدیک است. حالا، گرگک.'],
  wolf: [MAN, 'A wolf! They have wolves!', 'گرگ! این‌ها گرگ دارند!'],
  over: [
    PAL,
    "He's running. Tonight he'll tell them about a thousand men, and a wolf as big as a horse.",
    'می‌گریزد. امشب به آن‌ها از هزار نفر قصه می‌کند، و از گرگی که مثل اسپ کلان است.',
  ],
} satisfies Record<string, Said>;
export const PATH = {
  phone: [
    PAL,
    'They believe it. Before they leave, their captain will telephone Gholghola for help.',
    'باور کردند. مگر پیش از رفتن، کلان‌شان به غلغله تیلفون می‌کند و کمک می‌خواهد.',
  ],
  take: [
    ME,
    "Every call goes through the telephone at their gate. Gorgak and I will take it, and I'll answer.",
    'پس مه و گرگک تیلفون را می‌گیریم. وقتی زنگ زد، مه جواب می‌دهم.',
  ],
  chain: [PAL, "And I'll wait with the others at the chain, on the road below. Go quietly.", 'مه با دیگرها پایین سر سرک، پیش زنجیر می‌باشم. بی‌صدا برو.'],
  guards: [
    ME,
    "Five guards on the path, and each one is alone. I'll stay low, and come from behind.",
    'پنج پیره‌دار در راه است، و هر کدام تنهاست. خم می‌روم، و از پشت سر می‌آیم.',
  ],
  tower: [ME, "That's the old tower. Halfway.", 'این برج کهنه است. نیم راه.'],
  breath: [ME, 'Gorgak has to get his breath back first.', 'گرگک باید اول دم بگیرد.'],
  slip: [ME, 'The edge is steep. I must stay in the middle of the path.', 'لب راه تیز است. باید از میان راه بروم.'],
  seen: [MAN, "Who's there? Stop!", 'کی است؟ ایستاد شو!'],
  gate: [ME, 'The gate. The telephone is behind it, on the flat ground.', 'دروازه است. تیلفون پشت آن است، در جای هموار.'],
} satisfies Record<string, Said>;
export const CALL = {
  help: [
    CAPTAIN,
    'Gholghola? Zuhak here. There are three hundred men across the river, with cars and wolves! Send help!',
    'غلغله؟ اینجا ضحاک است. آن طرف دریا سه‌صد نفر است، با موتر و گرگ! کمک روان کنید!',
  ],
  none: [
    ME,
    'Gholghola here. We can see their lamps from here. Nobody can get to you.',
    'اینجا غلغله است. چراغ‌های‌شان را از اینجا می‌بینیم. هیچ‌کس پیش شما آمده نمی‌تواند.',
  ],
  what: [CAPTAIN, 'Nobody? What do we do then?', 'هیچ‌کس؟ پس ما چی کنیم؟'],
  home: [ME, 'Leave your rifles at the gate and go home. All of you, on foot.', 'تفنگ‌های‌تان را پیش دروازه بمانید و خانه بروید. همه‌تان، پیاده.'],
  long: [CAPTAIN, "Home? That's the first good order I've had this year.", 'خانه؟ امسال این اولین امر خوب است.'],
} satisfies Record<string, Said>;
export const WALKOUT = {
  rifles: [ME, 'Forty rifles, and not one shot.', 'چهل تفنگ، و یک فیر هم نشد.'],
  trucks: [CAPTAIN, "The two gun trucks won't listen to me! They're driving to Gholghola!", 'دو موتر ماشیندار به گپ مه نمی‌کنند! طرف غلغله می‌روند!'],
  chain: [PAL, 'I can hear them. Come down to the chain, quick!', 'صدای‌شان می‌آید. زود پایین بیا، پیش زنجیر!'],
} satisfies Record<string, Said>;
export const CHAIN = {
  why: [
    PAL,
    "If they get through, we'll meet them at Gholghola tomorrow. The chain won't hold them for long.",
    'اگر تیر شوند، صبا در غلغله ایستاد استند و منتظر ما می‌باشند. زنجیر تنها کمی وقت ایستادشان می‌کند.',
  ],
  second: [PAL, 'One is stopped! Here comes the second.', 'یکی ایستاد شد! حالا دومی می‌آید.'],
  after: [PAL, 'Here comes the second one! Load your rifle.', 'دومی می‌آید! تفنگت را پر کن.'],
  through: [PAL, "One got through! We'll meet it again at Gholghola.", 'زنجیر کنده شد، تیر شد! در غلغله باز روبه‌رویش می‌شویم.'],
  done: [PAL, "It's quiet. Listen, only the river.", 'آرام شد. گوش کن، تنها صدای دریا.'],
} satisfies Record<string, Said>;
const J = LEADS.jan[0],
  L = MATE.name;
export const END = {
  open: [J, 'The road is open, to Kabul and to the north.', 'راه باز است، هم طرف کابل و هم طرف شمال.'],
  go: [
    J,
    `Your brother is in the north, and you have a car. Go and find ${TAKEN.name}, Sohrab.`,
    `برادرت در شمال است، و موتر داری. برو ${TAKEN.dari} را پیدا کن، لطیف.`,
  ],
  key: [L, "I've had this key in my hand all night.", 'تمام شب همین کلید در دستم بود.'],
  after: [L, 'After Gholghola.', 'بعد از غلغله.'],
} satisfies Record<string, Said>;
/** Goals: the line, and what helps with it. */
export const GOAL = {
  coats: (place: number, burn: number): [Pair, Pair] => [
    ['Hang coats and lamps at the five places', 'در پنج جا بالاپوش و چراغ آویزان کن'],
    [`Place ${place}: ${burn} of ${COATS} lamps lit. {E} at a stick`, `جای ${n(place)}: ${n(burn)} از ${n(COATS)} چراغ روشن است. پیش چوب {E}`],
  ],
  engines: (k: number): [Pair, Pair] => [
    ['Start the four cars', 'چهار موتر را چالان کن'],
    [`{E} at the engine. Running: ${k} of 4`, `پیش ماشین {E}. چالان: ${n(k)} از ۴`],
  ],
  look: (place: number): [Pair, Pair] => [
    [`Get to place ${place} before the scout looks`, `پیش از دیده‌بان به جای ${n(place)} برو`],
    ['Your people run with you. Hold {Shift} to run', 'نفرهایت با تو می‌دوند. {Shift} را بگیر و بدو'],
  ],
  stay: [
    ['Stay here until the scout leaves', 'تا رفتن دیده‌بان همین‌جا باش'],
    ['He must see real people between the lamps', 'باید بین چراغ‌ها نفرهای راستی را ببیند'],
  ],
  howl: [
    ['Frighten the scout before he touches a coat', 'دیده‌بان را بترسان پیش از آنکه به بالاپوش دست بزند'],
    ['{1}: Gorgak howls', '{1}: گرگک زوزه می‌کشد'],
  ],
  bridge: [
    ['Cross the bridge to the foot of the fort', 'از پل تیر شو و پای قلعه برو'],
    ['Gorgak comes with you', 'گرگک با تو می‌آید'],
  ],
  tower: [
    ['Creep up the path to the old tower', 'خم خم از راه پیاده تا برج کهنه بالا برو'],
    [
      '{E} from behind: knock a guard out. {1}: Gorgak pulls one down. {3}: throw a stone',
      'از پشت سر {E}: پیره‌دار را بی‌هوش کن. {1}: گرگک یکی را می‌اندازد. {3}: سنگ بینداز',
    ],
  ],
  gate: [
    ['Creep up to the gate of the fort', 'خم خم تا دروازه قلعه بالا برو'],
    ['{E} from behind, {1} Gorgak, {3} a stone', '{E} از پشت سر، {1} گرگک، {3} سنگ'],
  ],
  man: [
    ['Knock out the guard at the telephone', 'پیره‌دار پیش تیلفون را بی‌هوش کن'],
    ['Come from behind and press {E}', 'از پشت سر بیا و {E} را بزن'],
  ],
  phone: [
    ['Answer the telephone', 'تیلفون را جواب بده'],
    ['It rings. Press {E}', 'زنگ می‌زند. {E} را بزن'],
  ],
  bags: [
    ['Get behind the sandbags', 'پشت سنگر برو'],
    ['Behind the chain, next to the road', 'پشت زنجیر، پهلوی سرک'],
  ],
  stop: (k: number): [Pair, Pair] => [
    ['Stop the gun truck before the chain breaks', 'موتر ماشیندار را پیش از کنده شدن زنجیر ایستاد کن'],
    [`Truck ${k} of 2. Shoot the man at the gun, or the truck`, `موتر ${n(k)} از ۲. مرد پشت ماشیندار یا خود موتر را بزن`],
  ],
} satisfies Record<string, [Pair, Pair] | ((...k: number[]) => [Pair, Pair])>;
export const KEY = {
  hang: ['Hang up coat and lamp', 'بالاپوش و چراغ را آویزان کن'],
  start: ['Start the engine', 'موتر را چالان کن'],
  again: ['Try again', 'باز چالانش کن'],
  answer: ['Pick up the telephone', 'گوشی تیلفون را بردار'],
} satisfies Record<string, Pair>;
export const NUDGE = {
  coats: [
    PAL,
    'Go to the marker. Find a stick without a coat and hang one on it.',
    'طرف نشانی روشن برو. پیش چوبی که بالاپوش ندارد ایستاد شو و یکی را آویزان کن.',
  ],
  engines: [
    PAL,
    'The cars are along the road, between the lamps. Go to the marked one.',
    'موترها سر همین راه در بین چراغ‌ها ایستاد است. پیش موتر نشانی‌شده برو.',
  ],
  look: [PAL, "Run along the road to the marked place. We'll come with you.", 'از همین راه به جای نشانی‌شده بدو. ما با تو می‌آییم.'],
  howl: [PAL, 'Let Gorgak howl. That man is afraid of him.', 'بگذار گرگک زوزه بکشد. آن مرد از او می‌ترسد.'],
  bridge: [PAL, 'Down to the road, and over the small bridge. The fort is on the other side.', 'پایین به سرک، و از پل خورد تیر شو. قلعه پشت آن است.'],
  path: [ME, "I have to follow the path up. When a guard turns his back, I'll go.", 'باید از همین راه بالا بروم. وقتی پیره‌دار پشتش را گشتاند، می‌روم.'],
  help: [
    ME,
    "Gorgak can pull a man down for me. Or I throw a stone, and they'll go and look.",
    'گرگک می‌تواند یک نفر را برایم بیندازد. یا سنگ می‌اندازم، و می‌روند که ببینند.',
  ],
  man: [ME, "He's sitting at the table with the telephone. I have to come from behind.", 'پیش میز تیلفون است. باید از پشت سرش بیایم.'],
  phone: [ME, "It's ringing. I have to pick it up.", 'زنگ می‌زند. باید گوشی را بردارم.'],
  bags: [PAL, 'Here, next to me, behind the sandbags!', 'اینجا، پهلوی مه، پشت سنگر!'],
  stop: [PAL, 'When the gun is quiet he stands up to reload. Then shoot!', 'وقتی ماشیندار چپ شد، برای پر کردن می‌خیزد. همان وقت فیر کن!'],
} satisfies Record<string, Said>;
export const MARK = {
  place: (k: number): Pair => [`Place ${k}`, `جای ${n(k)}`],
  car: ['Car', 'موتر'] as Pair,
  scout: ['Scout', 'دیده‌بان'] as Pair,
  bridge: ['Bridge', 'پل'] as Pair,
  tower: ['Old tower', 'برج کهنه'] as Pair,
  gate: ['Gate', 'دروازه'] as Pair,
  phone: ['Telephone', 'تیلفون'] as Pair,
  bags: ['Sandbags', 'سنگر'] as Pair,
};
export const TEACH = {
  hang: ['{E}: hang up a coat and light its lamp', '{E}: بالاپوش را آویزان و چراغش را روشن کن'],
  run: ['Hold {Shift} to run', '{Shift} را بگیر تا بدوی'],
  howl: ['{1}: Gorgak howls', '{1}: گرگک زوزه می‌کشد'],
  creep: ['{C} to crouch: they hear and see you less', '{C}: خم شو تا کمتر دیده و شنیده شوی'],
  out: ['Behind him, press {E} to knock him out', 'پشت سرش {E} را بزن تا بی‌هوش شود'],
  wolf: ['{1}: Gorgak pulls the nearest guard down', '{1}: گرگک نزدیک‌ترین پیره‌دار را می‌اندازد'],
  stone: ['Hold {3} to aim a stone, let go to throw it', '{3} را بگیر و نشانه بگیر، ایلا کن تا سنگ بیفتد'],
  down: ['{C} behind the sandbags: the gun cannot hit you', 'پشت سنگر {C}: ماشیندار به تو نمی‌خورد'],
  shoot: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر تا نشانه بگیری، {Click} تا فیر کنی'],
} satisfies Record<string, Pair>;
export const METER = {
  comes: (s: number): Pair => [`The scout gets there in ${s} s`, `دیده‌بان ${n(s)} ثانیه بعد می‌رسد`],
  sees: ['A guard sees something', 'یک پیره‌دار چیزی را می‌بیند'] as Pair,
  looks: ['The scout is looking', 'دیده‌بان سیل می‌کند'] as Pair,
  chain: ['The chain holds', 'زنجیر هنوز محکم است'] as Pair,
};
export const BELIEF = {
  sum: (k: number): Pair => [`They believe: ${k} men`, `به فکر آن‌ها: ${n(k)} نفر`],
  need: (k: number): Pair => [`${k} are needed`, `${n(k)} نفر لازم است`],
};
/** Why it was lost, and what to do next time. */
export const LOST = {
  fake: [
    [
      'The scout saw coats on sticks and no people. Now they know how few we are.',
      'دیده‌بان بالاپوش‌های سر چوب را دید و هیچ آدم نبود. حالا می‌دانند که کم استیم.',
    ],
    ['Run to the marked place at once, and stay there until the scout goes away.', 'زود به جای نشانی‌شده بدو، و تا رفتن دیده‌بان همان‌جا باش.'],
  ],
  touch: [
    ['The scout took a coat off its stick. Now they know how few we are.', 'دیده‌بان یک بالاپوش را از چوب گرفت. حالا می‌دانند که کم استیم.'],
    ['When he comes up to the coats, press {1}. Gorgak frightens him away.', 'وقتی نزدیک بالاپوش‌ها آمد، {1} را بزن. گرگک او را می‌ترساند.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const TIP = {
  path: [
    'Crouch with {C} and follow a guard when he walks away. If one is in your way, {1} sends Gorgak.',
    'با {C} خم برو و وقتی پیره‌دار دور می‌شود از پشتش برو. اگر یکی در راهت بود، با {1} گرگک را روان کن.',
  ] as Pair,
  chain: [
    'Stay down behind the sandbags while the gun shoots. Stand up when it is quiet.',
    'تا ماشیندار فیر می‌کند پشت سنگر خم باش. وقتی چپ شد، بخیز.',
  ] as Pair,
};
/** After the end, for the card with the numbers. */
export const BELIEVED: Pair = ['They believed', 'به فکر آن‌ها'],
  MEN = (k: number): Pair => [`${k} men`, `${n(k)} نفر`];
