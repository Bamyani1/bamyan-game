import { digits, type Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { B, MATE, N, TAKEN, THEM } from '../../words';
/** All that is spoken and shown in The Road North. Jan and Latif speak as themselves, whoever of them is at the wheel. */
const L = MATE.name,
  MAN = THEM.one,
  n = (k: number) => digits(k);
export const FARMER = 'Old farmer',
  TEACHER = 'Teacher',
  MASON = 'Mason',
  GRANNY = 'Grandmother',
  TRUCKER = 'Truck driver',
  SHEPHERD = 'Old shepherd',
  NURSE = 'Nurse',
  POSTMAN = 'Postman';
type Line = Said;
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'The Road North',
  dari: 'راه شمال',
  sub: ['Dusk. Drive past three posts and look at the gate of the Red City.', 'شام. از سه پوسته تیر شو و دروازه شهر ضحاک را ببین.'],
  why: [
    'They took Farhad north. We drive to the Red City to see if the road is open.',
    'عنایت را طرف شمال بردند. تا شهر ضحاک می‌رویم و می‌بینیم که راه باز است یا نی.',
  ],
};
export const HINT: Pair = ['Three posts on the road down the valley, and one question at each of them.', 'سه پوسته در راه پایین دره، و در هر کدام یک سوال.'];
export const START = {
  now: [
    L,
    `They drove north with ${TAKEN.name}. Why are we standing here? To Mazar, now!`,
    `${TAKEN.dari} را طرف شمال بردند. چرا اینجا ایستاد استیم؟ همین حالا طرف مزار!`,
  ],
  look: [
    N,
    'First we see if the road is open. It all depends on the gate at the Red City.',
    'اول می‌بینیم که راه باز است یا نی. دروازه شهر ضحاک این را نشان می‌دهد.',
  ],
  posts: [
    L,
    'Before the gate there are three posts. At each one a guard asks: where does this passenger live?',
    'پیش از دروازه سه پوسته است. در هر کدام پیره‌دار می‌پرسد: این مسافر در کجا زندگی می‌کند؟',
  ],
  two: [
    N,
    'There are two ways. We take the van with real passengers, and remember where each one lives.',
    'دو راه است. یا موتر مسافرها را می‌رانیم و یاد می‌گیریم که هر کس در کجا زندگی می‌کند.',
  ],
  truck: [
    N,
    'Or we take the car and stay behind the potato truck, without lights, hidden in its dust.',
    'یا موتر خرد را می‌گیریم و بی‌چراغ پشت لاری کچالو می‌مانیم، پت در گردش.',
  ],
} satisfies Record<string, Line>;
export const BOARD = {
  all: [FARMER, 'Four of us, going down the valley. Is there room?', 'چهار نفر، پایین دره. جای است؟'],
  in: [N, "Get in, all of you. We'll take everybody home.", 'همه بالا شوید. هر کس را خانه‌اش می‌رسانیم.'],
  nails: [L, "The mechanic gave me a box of old nails. Who knows what they're good for.", 'مستری یک قطی میخ کهنه برایم داد. کی می‌داند به چی درد می‌خورد.'],
  trucker: [
    TRUCKER,
    "My potatoes come straight from the field, full of dry earth. Behind me you can't see your own hand.",
    'کچالویم راست از زمین می‌آید، پر از خاک خشک. پشت سرم کسی دست خود را هم نمی‌بیند.',
  ],
  close: [
    TRUCKER,
    'Stay close behind me. They lift the pole for me, and it comes down fast.',
    'نزدیک پشتم بمان. میله را برای مه بالا می‌کنند، و زود پایین می‌آید.',
  ],
  lights: [N, 'Lights off. From now on nobody sees us.', 'چراغ‌ها گل. حالا دیگر کسی ما را نمی‌بیند.'],
} satisfies Record<string, Line>;
/** The villages where they get out. The names are those of the real map. */
export const PLACE: Record<'mollayan' | 'ahangaran' | 'toopchi' | 'jarastooghi' | 'bamyan' | 'sumara', Pair> = {
  mollayan: ['Mollayan', 'ملایان'],
  ahangaran: ['Dahan Ahangaran', 'دهن آهنگران'],
  toopchi: ['Toopchi', 'توپچی'],
  jarastooghi: ['Jarastooghi', 'جرستوقی'],
  bamyan: ['Bamyan', 'بامیان'],
  sumara: ['Sumara', 'سوماره'],
};
export const WHO: Record<string, Pair> = {
  farmer: ['The farmer', 'دهقان'],
  teacher: ['The teacher', 'معلم'],
  mason: ['The mason', 'گلکار'],
  granny: ['The grandmother', 'بی‌بی'],
  jan: ['Arman Mohsen', 'جان محسن'],
  latif: ['Sohrab', 'لطیف'],
};
/** What they say about themselves on each part of the way: always with the name of the village in it. */
export const TELL: Record<string, Line[]> = {
  farmer: [[FARMER, "I'm getting out in Mollayan. My cow has been alone since this morning.", 'مه در ملایان پایین می‌شوم. گاوم از صبح تنها است.']],
  teacher: [
    [
      TEACHER,
      'I live in Dahan Ahangaran, right beside my school. They closed it, but I still have the key.',
      'مه در دهن آهنگران زندگی می‌کنم، پهلوی مکتبم. زنگ را از جای خو می‌شنوم.',
    ],
    [
      TEACHER,
      "Forty-one children learn in my kitchen in Dahan Ahangaran now. Don't tell the guards.",
      'در دهن آهنگران صبا چهل و یک شاگرد منتظرم است. اگر بمانند که تیر شویم.',
    ],
  ],
  mason: [
    [MASON, 'My house is in Toopchi. I built it myself, and it stands straight.', 'خانه‌ام در توپچی است. خودم ساخته‌ام، و راست ایستاد است.'],
    [MASON, 'When you see a straight wall, you are in Toopchi. That one is mine.', 'دیوار راست را که دیدی، در توپچی استی. همان از مه است.'],
    [MASON, 'There is my wall. Stop in Toopchi, please.', 'دیوارم آنجاست. لطفاً در توپچی ایستاد کن.'],
  ],
  granny: [
    [GRANNY, "I'm going to Jarastooghi, my son. My door is the blue one.", 'مه به جرستوقی می‌روم، بچیم. دروازه خانه‌ام آبی است.'],
    [
      GRANNY,
      "I took my daughter some apricots. Now I'm going home to Jarastooghi with an empty basket.",
      'به دخترم زردآلو بردم. حالا با سبد خالی پس به خانه‌ام در جرستوقی می‌روم.',
    ],
  ],
};
/** What the grandmother plans for the last post: who sits beside the driver is asked about there. */
export const SON = {
  jan: [
    GRANNY,
    "They're looking for young men. If they ask about Arman, say he's my son and lives with me in Jarastooghi.",
    'جوان‌ها را می‌پالند. اگر از جان پرسان کردند، بگو: بچه مه است، و با مه در جرستوقی زندگی می‌کند.',
  ],
  latif: [
    GRANNY,
    "They're looking for young men. If they ask about Sohrab, say he's my son and lives with me in Jarastooghi.",
    'جوان‌ها را می‌پالند. اگر از لطیف پرسان کردند، بگو: بچه مه است، و با مه در جرستوقی زندگی می‌کند.',
  ],
} satisfies Record<string, Line>;
export const ASK = {
  stop: [MAN, 'Stop! One question, then you can drive on.', 'ایستاد شو! یک سوال، باز برو.'],
  farmer: [MAN, 'The old man there. Where does he live?', 'آن مرد پیر. در کجا زندگی می‌کند؟'],
  teacher: [MAN, 'The young woman there. Where does she live?', 'آن زن جوان. در کجا زندگی می‌کند؟'],
  mason: [MAN, 'The man with the dusty hands. Where does he live?', 'آن مرد با دست‌های خاک‌پر. در کجا زندگی می‌کند؟'],
  granny: [MAN, 'The old woman there. Where does she live?', 'آن زن پیر. در کجا زندگی می‌کند؟'],
  beside: [MAN, 'And the young man beside you? Where does he live?', 'و این جوان پهلویت؟ در کجا زندگی می‌کند؟'],
  good: [MAN, 'Good. Lift the pole!', 'خوب. میله را بالا کنید!'],
  odd: [MAN, "That's not what I'm hearing from the back. I'll ask once more.", 'از پشت چیز دیگر می‌شنوم. یک بار دیگر می‌پرسم.'],
  slow: [MAN, "Are you asleep? I'll ask once more.", 'خو استی؟ یک بار دیگر می‌پرسم.'],
  son: [GRANNY, 'My son! And always hungry. Do you have bread for him?', 'بچیم است! و همیشه گشنه. شما نان دارید برایش؟'],
} satisfies Record<string, Line>;
export const BYE: Record<string, Line> = {
  farmer: [FARMER, 'God bless you. There she is, waiting for me!', 'خیر ببینید. آنجاست، ایستاد است و انتظار مرا می‌کشد!'],
  teacher: [
    TEACHER,
    "Thank you. Don't trust the gate at the Red City. Nobody has come through it today.",
    'تشکر. به دروازه شهر ضحاک اعتماد نکنید. امروز هیچ‌کس از آن تیر نشد.',
  ],
  mason: [MASON, 'If you ever need a wall that holds, ask for me.', 'اگر روزی دیوار محکم کار داشتید، مرا پرسان کنید.'],
  granny: [GRANNY, 'You are both my sons now. Come home alive.', 'حالا هر دوی شما بچه‌هایم استید. زنده پس بیایید.'],
};
export const DUST = {
  how: [
    L,
    "As long as we're in his dust, nobody can see us. Not too close, or he'll hear us.",
    'تا که در گردش باشیم، کسی ما را نمی‌بیند. زیاد نزدیک نرو، که صدای ما را می‌شنود.',
  ],
  post: [N, 'The post! Stay close behind him now.', 'پوسته! حالا نزدیک پشتش بمان.'],
  past: [L, "We're through. They counted one truck.", 'تیر شدیم. یک لاری حساب کردند.'],
  third: [L, 'That was the last one. Now only the gate.', 'این آخری بود. حالا تنها دروازه مانده.'],
  bump: [TRUCKER, 'Hey! That is my truck, not a wall!', 'او بچه! این لاری مه است، دیوار نیست!'],
  far: [L, "He's getting away from us. Faster!", 'از ما دور می‌شود. تیزتر!'],
  on: [L, "We could just drive on. We'd be in Mazar tomorrow.", 'می‌توانیم همین‌طور برویم. صبا در مزار می‌باشیم.'],
  first: [N, 'And if the gate is shut? First we look.', 'و اگر دروازه بسته باشد؟ اول می‌بینیم.'],
  hungry: [L, "A whole truck of potatoes. And I haven't eaten since this morning.", 'یک لاری پر کچالو. و مه از صبح هیچ نخورده‌ام.'],
  eat: [N, "We'll eat when he's free. All three of us.", 'وقتی او آزاد شد، نان می‌خوریم. هر سه ما.'],
} satisfies Record<string, Line>;
export const GATE = {
  stop: [N, "That's the Red City. We can't drive any closer. We'll look from here.", 'این شهر ضحاک است. با موتر پیش‌تر نمی‌رویم. از اینجا می‌بینیم.'],
  shut: [N, 'The gate is shut. Two pickups with guns, and a grey van.', 'دروازه بسته است. دو پیکپ با ماشیندار، و یک موتر خاکستری.'],
  van: [
    L,
    `There are people in the van! ${TAKEN.name} could be in there. We're driving through, now!`,
    `در آن موتر آدم است! شاید ${TAKEN.dari} هم باشد. همین حالا تیر می‌شویم!`,
  ],
  no: [N, "Two guns against one car. We'd be dead before we reached the pole. No.", 'دو ماشیندار در برابر یک موتر. پیش از میله می‌مردیم. نی.'],
  brother: [L, 'He is my brother, Arman. Not yours.', 'او برادر مه است، جان. از تو نیست.'],
  seen: [MAN, "There, on the road! Who's that? Bring me that car!", 'آنجا، سر سرک! او کی است؟ آن موتر را برایم بیارید!'],
  back: [
    TRUCKER,
    'They sent me back with all my potatoes. The rifle you hid under them is still there.',
    'مرا با تمام کچالویم پس روان کردند. و تفنگت هنوز زیرش است.',
  ],
  run: [N, "They've seen us. Onto the truck! Sohrab, you drive. I'll get in the back.", 'ما را دیدند. به لاری! لطیف، تو بران. مه پشتش بالا می‌شوم.'],
} satisfies Record<string, Line>;
export const CHASE = {
  nails: [
    N,
    'The nails! Throw when a pickup is close. Never at the van!',
    'میخ‌ها! بمان که یک پیکپ نزدیک شود، باز پرتاب کن. مگر هیچ وقت پیش آن موتر پرتاب نکن!',
  ],
  tyre: [L, "A tyre's gone! It's falling back, but it'll come again.", 'یک تایرش کفید! پس می‌ماند. باز می‌آید.'],
  one: [L, "That one's stopped! Now the other pickup.", 'این یکی ایستاد شد! حالا پیکپ دیگر.'],
  both: [N, 'Now the van. Get in front of it and brake slowly!', 'هر دو ایستاد شدند. حالا آن موتر. پیشش شو و آهسته برک بگیر. در آن آدم است.'],
  far: [L, "Too far. Throw when they're right behind us.", 'بسیار دور است. باید نزدیک پشت ما باشند، ورنه از پهلوی میخ‌ها تیر می‌شوند.'],
  pole: [L, 'The pole is up! They lifted it for their own van.', 'میله بالا است! برای موتر خود باز کرده‌اند.'],
  runs: ['Driver', "I'm only the driver! I did nothing! I'm going!", 'مه تنها موتروان استم! هیچ کار نکرده‌ام! رفتم!'],
} satisfies Record<string, Line>;
/** On the bed of the truck. */
export const RIDE = {
  why: [L, "They're shooting! Get behind the sacks and hit their tyres!", 'فیر می‌کنند! پشت بوجی‌ها شو و تایرهای‌شان را بزن!'],
  low: [N, 'Only tyres and radiators! The prisoners are right behind.', 'تنها تایر و رادیاتور. پشت سرشان موتر بندی‌ها می‌آید.'],
  lower: [L, 'Lower! The front tyres, or the radiator between the lights!', 'پایین‌تر! تایرهای پیش رو، یا رادیاتور بین چراغ‌ها!'],
  front: [L, "The radiator! It's smoking. Once more!", 'رادیاتورش! دود می‌کند. یک بار دیگر!'],
  van: [L, 'Not the van! There are people in it!', 'آن موتر را نی! در آن آدم است!'],
  both: [N, "Slower, Sohrab. One shot over the van, and he'll stop.", 'هر دو ایستاد شدند. آهسته‌تر، لطیف. یک فیر از سر آن موتر می‌کنم، باز ایستاد می‌شود.'],
  calm: [N, 'Keep it steady, Sohrab, and I can hit their tyres.', 'آرام بران، لطیف! لاری که نجنبد، تایرهای‌شان را می‌زنم.'],
  hit: [N, 'Hit! Got a tyre!', 'خورد! یک تایر کم شد.'],
} satisfies Record<string, Line>;
export const FREE = {
  open: [L, `${TAKEN.name}? ${TAKEN.name}!`, `${TAKEN.dari}؟ ${TAKEN.dari}!`],
  three: [
    NURSE,
    "There are three of us. A nurse, a postman and a shepherd. There's nobody else in here.",
    'ما سه نفر استیم. یک نرس، یک پسته‌رسان و یک چوپان. کس دیگر اینجا نیست.',
  ],
  not: [
    POSTMAN,
    `I know ${TAKEN.name}. We haven't seen him, not in this van and not at the gate.`,
    `عنایت را می‌شناسم. ما او را ندیده‌ایم، نه در این موتر و نه پیش دروازه.`,
  ],
  path: [
    SHEPHERD,
    "I went over the hills, on the shepherds' path. Guards stood there too. Who told them about it?",
    'مه از راه چوپان‌ها از سر کوه رفتم. آنجا هم پیره‌دار بود. کی برای‌شان گفته؟',
  ],
  boys: [
    N,
    `Three boys knew that path. You, me and ${B}. We played there together, and he remembered it.`,
    `سه بچه آن راه را بلد بودند. تو، مه، و ${THEM.bossDari}. یادش بود.`,
  ],
  chose: [L, 'We could have driven through. You chose the valley.', 'می‌توانستیم تیر شویم. تو دره را گرفتی.'],
  three2: [N, "I chose three people. And I haven't forgotten him. First we free the valley, then we go north.", 'مه سه نفر را گرفتم. و او را فراموش نکرده‌ام.'],
} satisfies Record<string, Line>;
/** Goals: the line, and what helps with it. */
export const GOAL = {
  choose: [
    ['Choose a car', 'یک موتر را بگیر'],
    ['Van: remember the passengers. Small car: hide in the dust. {F}: get in', 'موتر مسافرها: مسافرها را یاد بگیر. موتر خرد: در گرد پت شو. {F}: بالا شو'],
  ],
  wait: [
    ['Wait for everybody to get in', 'صبر کن تا همه بنشینند'],
    ['They use the side door', 'از پهلو بالا می‌شوند'],
  ],
  post: (k: number): [Pair, Pair] => [
    [`Drive to post ${k}`, `تا پوسته ${n(k)} بران`],
    ['Listen to where they live. {T}: the list', 'گوش کن که در کجا زندگی می‌کنند. {T}: لست'],
  ],
  answer: [
    ['Say where the passenger lives', 'بگو که مسافر در کجا زندگی می‌کند'],
    ['{T}: look at the list', '{T}: لست را ببین'],
  ],
  drop: (p: Pair): [Pair, Pair] => [
    [`Stop in ${p[0]}`, `در ${p[1]} ایستاد کن`],
    ['Somebody is getting out here', 'یک نفر اینجا پایین می‌شود'],
  ],
  truck: (k: number): [Pair, Pair] => [
    [`Follow the truck past post ${k}`, `از پشت لاری از پوسته ${n(k)} تیر شو`],
    ['Stay in its dust, 14 to 26 m behind it', 'در گردش بمان، ۱۴ تا ۲۶ متر پشتش'],
  ],
  gate: [
    ['Stop at the last bend before the gate', 'در گولایی آخر پیش از دروازه ایستاد کن'],
    ['The gate is below the Red City', 'دروازه پایین شهر ضحاک است'],
  ],
  look: [
    ['Look at the gate from the roadside', 'از لب سرک دروازه را ببین'],
    ['Press {E} at the mark', 'پیش نشانی {E} را بزن'],
  ],
  car: [
    ['Get back in the car', 'پس به موتر بالا شو'],
    ['{F} beside it', 'پهلویش {F}'],
  ],
  pickups: (k: number): [Pair, Pair] => [
    ['Stop the two pickups', 'هر دو پیکپ را ایستاد کن'],
    [`Drive steadily so Arman can aim. {Q}: nails when one is close. Tyres left: ${k}`, `آرام بران، باز جان می‌زند. {Q}: نزدیک که شد، میخ. تایر مانده: ${n(k)}`],
  ],
  shoot: (k: number): [Pair, Pair] => [
    ['Stop the two pickups', 'هر دو پیکپ را ایستاد کن'],
    [`Shoot at the front tyres or the radiator. Hits left: ${k}`, `به تایرهای پیش رو یا رادیاتور فیر کن. مانده: ${n(k)}`],
  ],
  over: [
    ['Shoot once over the grey van', 'یک بار از سر موتر خاکستری فیر کن'],
    ['Wait until it is close, then aim above its roof', 'صبر کن تا نزدیک شود، باز بالاتر از بامش نشان بگیر'],
  ],
  van: [
    ['Stop the grey van', 'موتر خاکستری را ایستاد کن'],
    ['Drive in front of it and brake slowly', 'پیش رویش بران و آهسته برک بگیر'],
  ],
  door: [
    ['Open the grey van', 'موتر خاکستری را باز کن'],
    ['Press {E} at its side door', 'پیش دروازه پهلویش {E} را بزن'],
  ],
} satisfies Record<string, [Pair, Pair] | ((k: never) => [Pair, Pair])>;
export const KEY = {
  say: ['Say it', 'بگو'],
  choose: ['Choose', 'انتخاب کن'],
  list: ['The list', 'لست'],
  shut: ['Put the list away', 'لست را بمان'],
  look: ['Look', 'ببین'],
  open: ['Open the door', 'دروازه را باز کن'],
} satisfies Record<string, Pair>;
export const LIST = {
  title: ['Who lives where', 'کی در کجا زندگی می‌کند'],
  empty: ['Nobody has told you yet', 'هنوز کسی نگفته'],
  where: (p: Pair): Pair => [`${p[0]} lives in ...`, `${p[1]} زندگی می‌کند در ...`],
} satisfies Record<string, Pair | ((p: Pair) => Pair)>;
export const TEACH = {
  list: ['{T}: the list of who lives where', '{T}: لست که کی در کجا زندگی می‌کند'],
  pick: ['{W} {S}: choose, {E}: say it', '{W} {S}: انتخاب کن، {E}: بگو'],
  nails: ['{Q}: throw nails now', '{Q}: حالا میخ پرتاب کن'],
  shoot: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر و نشان بگیر، با {Click} فیر کن'],
  sacks: ['{C}: crouch behind the sacks', '{C}: پشت بوجی‌ها بشین'],
} satisfies Record<string, Pair>;
export const METER = {
  wait: ['The guard is waiting', 'پیره‌دار منتظر است'],
  dust: ['Dust: it hides you', 'گرد: پت‌تان می‌کند'],
  grab: ['They are grabbing your door', 'دست‌شان به دروازه‌ات می‌رسد'],
  aim: ['Arman takes aim', 'جان نشان می‌گیرد'],
} satisfies Record<string, Pair>;
export const MARK = {
  van: ['Van with passengers', 'موتر مسافرها'],
  car: ['Small car', 'موتر خرد'],
  truck: ['Potato truck', 'لاری کچالو'],
  post: (k: number): Pair => [`Post ${k}`, `پوسته ${n(k)}`],
  gate: ['Stop here', 'اینجا ایستاد کن'],
  look: ['Look from here', 'از اینجا ببین'],
  pickup: ['Pickup', 'پیکپ'],
  grey: ['Grey van', 'موتر خاکستری'],
  door: ['Side door', 'دروازه پهلو'],
} satisfies Record<string, Pair | ((k: number) => Pair)>;
export const NUDGE = {
  choose: [N, 'The van is on the right, the small car is behind the truck. Take one of them.', 'موتر مسافرها این طرف است، موتر خرد پشت لاری. یکی‌اش را بگیر.'],
  drive: [L, 'Follow the arrows, always down the valley.', 'تیرها را بگیر و برو، همیشه پایین دره.'],
  drop: [L, "We're nearly there. Stop at the mark and let them out.", 'نزدیک رسیده‌ایم. پیش نشانی ایستاد کن و بمان که پایین شوند.'],
  look: [N, 'Walk to the mark at the roadside. From there we can see the gate.', 'پیاده پیش نشانی لب سرک برو. از آنجا دروازه معلوم می‌شود.'],
  shoot: [L, 'Wait until one is close, then aim at its front tyre.', 'صبر کن تا یکی نزدیک شود، باز به تایر پیش رویش نشان بگیر.'],
  over: [L, 'Over the roof, Arman! He only has to hear it.', 'از سر بامش، جان! تنها باید صدایش را بشنود.'],
  nails: [L, 'Drive a little slower, so a pickup gets close behind you. Then throw.', 'کمی آهسته‌تر بران که یک پیکپ نزدیک پشتت شود. باز پرتاب کن.'],
  van: [N, 'Get past the van, then brake slowly in front of it.', 'آن موتر نشانی دارد. از پهلویش تیر شو، باز پیش رویش آهسته ایستاد کن.'],
  door: [N, 'The side door of the van! Open it.', 'دروازه پهلوی موتر! بازش کن.'],
} satisfies Record<string, Line>;
/** Why it was lost, and what to do next time. */
export const LOST = {
  wrong: [
    ['Two wrong answers. They took everybody out of the van.', 'دو جواب غلط. همه را از موتر پایین کردند.'],
    ['On the way they tell you where they live. Press {T} to read it again.', 'در راه می‌گویند که در کجا زندگی می‌کنند. {T} را بزن و باز بخوان.'],
  ],
  ram: [
    ['You drove into the pole.', 'به میله زدی.'],
    ['Stop before the pole. The guard comes to your window.', 'پیش از میله ایستاد شو. پیره‌دار پیش کلکینت می‌آید.'],
  ],
  seen: [
    ['The guards saw a car without lights.', 'پیره‌دارها یک موتر بی‌چراغ را دیدند.'],
    ['At a post stay 14 to 26 m behind the truck. There the dust is thick.', 'پیش پوسته ۱۴ تا ۲۶ متر پشت لاری بمان. آنجا گرد غلیظ است.'],
  ],
  lost: [
    ['The truck is gone, and the dust with it.', 'لاری رفت، و گردش هم.'],
    ['Stay behind it. The bar shows how well the dust hides you.', 'پشتش بمان. خط نشان می‌دهد که گرد چقدر پت‌ات می‌کند.'],
  ],
  bump: [
    ['The truck driver stopped, and the guards came to look.', 'لاری‌وان ایستاد شد، و پیره‌دارها به دیدن آمدند.'],
    ['Do not touch the truck. Stay at least 14 m behind it.', 'به لاری نزن. حداقل ۱۴ متر پشتش بمان.'],
  ],
  wreck: [
    ['Your car is wrecked.', 'موترت شکست، و آن‌ها پشتت بودند.'],
    ['Drive more slowly where the road is bad.', 'سر سرک بمان و نمان که تیله‌ات کنند.'],
  ],
  held: [
    ['They pulled you out of the car.', 'از موتر کشیدندت.'],
    ['Do not stop. They cannot open your door while you drive.', 'ایستاد نشو. وقتی روان باشی، دروازه‌ات را باز نمی‌توانند.'],
  ],
  people: [
    ['The van drove over your nails and went off the road with the prisoners in it.', 'میخ‌ها پیش موتر افتاد، و با بندی‌ها از سرک برآمد.'],
    ['Throw only when a pickup is right behind you, not the grey van.', 'تنها وقتی پرتاب کن که پیکپ پشتت باشد، نه موتر خاکستری.'],
  ],
  shot: [
    ['A bullet hit the van with the prisoners in it.', 'یک مرمی به موتر بندی‌ها خورد.'],
    ['Shoot only when nothing is between you and the pickup.', 'تنها وقتی فیر کن که بین تو و پیکپ چیزی نباشد.'],
  ],
  gone: [
    ['The grey van got away with the prisoners.', 'موتر خاکستری با بندی‌ها گریخت.'],
    ['Stay near it on the road. It is taking the same road home.', 'در سرک نزدیکش بمان. راه او هم همین است.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const FACTS = {
  way: ['Way', 'راه'],
  van: ['The van', 'موتر مسافرها'],
  truck: ['In the dust', 'در گرد'],
  wrong: ['Wrong answers', 'جواب‌های غلط'],
  free: ['Freed', 'آزادشده'],
} satisfies Record<string, [string, string]>;
