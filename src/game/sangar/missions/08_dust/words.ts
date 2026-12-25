import { digits, type Pair } from '../../../../core/read';
import { B, THEM } from '../../words';
/** All that is spoken and shown in Twenty-Three in the Dust. Who leads and who walks last is chosen by the player: ME and PAL stand for their names, so no line names either of them. */
export const ME = '@me',
  PAL = '@pal',
  ALL = 23;
export const PARWIN = 'Ustad Parwin',
  DOCTOR = 'Doctor Sohrab',
  HABIB = 'Baba Habib',
  MAN = THEM.one;
type Said = readonly [who: string, en: string, fa?: string];
const n = (k: number) => digits(k);
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Twenty-Three in the Dust',
  dari: 'بیست‌وسه نفر در گرد و خاک',
  sub: [
    'Noon, a dust storm. Lead twenty-three wanted people from the school to the caves.',
    'چاشت، گرد و خاک. بیست‌وسه نفر را که لشکر تاریک می‌پالد از مکتب تا مغاره‌ها ببر.',
  ],
  why: [
    `${B}'s men search house by house for twenty-three people on a list. Nobody searches the caves of the cliff.`,
    `نفرهای ${THEM.bossDari} خانه به خانه بیست‌وسه نفر را می‌پالند که نام‌شان در لست است. مغاره‌های صخره را هیچ‌کس نمی‌پالد.`,
  ],
};
export const HINT: Pair = [
  `${B}'s men search house by house. Take 23 people through the dust to the caves.`,
  `نفرهای ${THEM.bossDari} خانه به خانه می‌پالند. ۲۳ نفر را از بین گرد و خاک به مغاره‌ها ببر.`,
];
/** In the yard of the school: why, where to, and how. */
export const YARD = {
  list: [
    PARWIN,
    `${B}'s men search every house for twenty-three people: my teachers, a doctor.`,
    `نفرهای ${THEM.bossDari} هر خانه را برای بیست‌وسه نفر می‌پالند: معلم‌های مه، یک داکتر.`,
  ],
  here: [PARWIN, 'They are all here. Where can we hide?', 'همه اینجا استند. کجا پنهان شویم؟'],
  caves: [ME, 'In the caves. Nobody searches there.', 'در مغاره‌ها. آنجا را هیچ‌کس نمی‌پالد.'],
  gun: [
    PAL,
    'Their gun on Yurt Hill sees the whole field. But in this dust it is blind.',
    'توپ‌شان سر تپه خرگاه‌ها تمام دشت را می‌بیند. مگر در این گرد کور است.',
  ],
  rope: [PAL, 'Everybody holds this rope. You go first.', 'همه این ریسمان را می‌گیرند. تو پیش برو.'],
} satisfies Record<string, Said>;
export const WALK = {
  tins: [
    PAL,
    'Last night I put up six poles with empty tins. The wind shakes them. Go where it rattles.',
    'دیشب شش پایه با قطی‌های خالی ایستاد کردم. باد شورشان می‌دهد. طرفی برو که صدایش می‌آید.',
  ],
  wolf: [ME, 'Gorgak runs ahead to every pole and howls. We follow him.', 'گرگک پیش از ما به هر پایه می‌رود و زوزه می‌کشد. از پشتش می‌رویم.'],
  clear: [PAL, 'The wind drops. The dust gets thin! Everybody down!', 'باد کم شد. گرد هم کم می‌شود! همه بشینید!'],
  thick: [PAL, 'The dust is back. Up, and on!', 'گرد پس آمد. بخیزید، برویم!'],
  shot: [PAL, 'The gun has seen somebody. Down, down!', 'توپ کسی را دید. بشینید، بشینید!'],
  far: [PARWIN, 'I hold the rope with one hand and the class book with the other.', 'به یک دست ریسمان را گرفته‌ام، به دست دیگر کتاب حاضری را.'],
} satisfies Record<string, Said>;
export const FIELD = {
  open: [
    PAL,
    'From here the field is open. Twenty-three people on one rope are too many. We cross in three groups.',
    'از اینجا دشت باز است. بیست‌وسه نفر سر یک ریسمان بسیار است. در سه گروپ تیر می‌شویم.',
  ],
  how: [
    PAL,
    'You take the rope to the next pole and tie it. Then you call the groups, one after the other.',
    'تو ریسمان را تا پایه دیگر ببر و بسته کن. باز گروپ‌ها را یکی پس از دیگر صدا کن.',
  ],
  sign: [PAL, 'Pull the rope twice: a group comes. Pull it once: they lie down.', 'ریسمان را دو بار کش کن: یک گروپ می‌آید. یک بار کش کن: می‌شینند.'],
  thin: [PAL, 'It gets thin and they are still on the rope. Pull once!', 'گرد کم می‌شود و هنوز سر ریسمان استند. یک بار کش کن!'],
  first: [DOCTOR, 'That was the first group. Eight people, and nobody lost his shoes.', 'این گروپ اول بود. هشت نفر، و بوت هیچ‌کس گم نشد.'],
  over: [PAL, 'I am the last. All twenty-three are here.', 'مه نفر آخر استم. هر بیست‌وسه نفر اینجاست.'],
} satisfies Record<string, Said>;
export const ROAD = {
  hear: [
    PAL,
    'Now comes the road. Their trucks drive on it. You hear them before you see them.',
    'حالا سرک می‌آید. موترهای‌شان در آن می‌گردد. پیش از دیدن صدایش را می‌شنوی.',
  ],
  truck: [PAL, 'An engine! Nobody on the road now!', 'صدای موتر! حالا هیچ‌کس سر سرک نباشد!'],
  gone: [PAL, 'It is past. Go on.', 'تیر شد. برو.'],
} satisfies Record<string, Said>;
export const BELL = {
  count: [PAL, 'Wait. I count twenty-two. Baba Habib is missing.', 'صبر کن. بیست‌ودو نفر می‌شمارم. بابه حبیب نیست.'],
  who: [PARWIN, 'He has our school bell with him. Listen, he rings it!', 'زنگ مکتب ما پیشش است. گوش کن، می‌زند!'],
  here: [HABIB, 'I am here! The book fell out of my hand, and then the rope was gone.', 'مه اینجا استم! کتاب از دستم افتاد، باز ریسمان گم شد.'],
  up: [ME, 'Hold my arm, Baba. Leave the bell quiet now.', 'بازویم را بگیر، بابه. حالا زنگ را نزن.'],
  knee: [HABIB, 'Forty years I rang it for the school. My knee is old, but I come.', 'چهل سال برای مکتب زدمش. زانویم پیر است، مگر می‌آیم.'],
} satisfies Record<string, Said>;
export const PATROL = {
  heard: [
    PAL,
    'Four guards heard the bell. They are lost in the dust and come this way. Sit down and keep still!',
    'چهار پیره‌دار صدای زنگ را شنیدند. در گرد راه را گم کرده‌اند و این طرف می‌آیند. بشین و شور نخور!',
  ],
  call1: [MAN, 'Where is the road? I see nothing!', 'سرک کجاست؟ هیچ چیز نمی‌بینم!'],
  call2: [MAN, 'There was a bell. Here, somewhere.', 'صدای یک زنگ بود. همین‌جاها.'],
  rope: [MAN, 'A rope. Here is a rope! Somebody is here!', 'یک ریسمان. اینجا ریسمان است! کسی اینجاست!'],
  fight: [
    PAL,
    'They have found us! Take the rifle. Gorgak smells them, look where he looks!',
    'ما را یافتند! تفنگ را بگیر. گرگک بوی‌شان را می‌گیرد، طرفی سیل کن که او می‌بیند!',
  ],
  end: [PAL, 'That was the last one. Is anybody hurt? No? Then up, all of you.', 'این آخری‌شان بود. کسی افگار است؟ نی؟ پس همه بخیزید.'],
} satisfies Record<string, Said>;
export const CLIMB = {
  on: [
    PAL,
    'All together on one rope now. The caves are up there, behind three more poles.',
    'حالا همه با هم سر یک ریسمان. مغاره‌ها آن بالاست، پشت سه پایه دیگر.',
  ],
  ends: [
    PAL,
    'The storm is ending! When the sky is blue, the gun sees this whole slope. Hurry!',
    'گرد و خاک خلاص می‌شود! آسمان که آبی شد، توپ تمام این بلندی را می‌بیند. زود شو!',
  ],
  door: [PARWIN, 'There is the door of the cave! In, all of you, in!', 'دروازه مغاره آنجاست! داخل شوید، همه داخل!'],
} satisfies Record<string, Said>;
/** In the cave: they are safe, this is the team's place from now on, and somebody has pulled a wire through it. */
export const CAVE = {
  all: [PARWIN, 'Twenty-three. I have read out every name, and every one said: here.', 'بیست‌وسه. هر نام را خواندم، و هر کس گفت: حاضر.'],
  school: [
    PARWIN,
    'We sleep in the caves next to this one. And tomorrow at eight there is school.',
    'ما در مغاره‌های پهلوی این خواب می‌شویم. و صبا ساعت هشت مکتب است.',
  ],
  stay: [ME, 'And this room is ours. From here we fight.', 'و این اتاق از ماست. از اینجا می‌جنگیم.'],
  boys: [PAL, 'We played here as boys, you and I and Qader. He was always the king.', 'در بچگی اینجا بازی می‌کردیم، مه و تو و قادر. پادشاه همیشه او بود.'],
  wire: [HABIB, 'Whose wire is this? It is new. It goes up through the rock.', 'این سیم از کیست؟ نو است. از بین سنگ بالا می‌رود.'],
  doctor: [DOCTOR, 'Up there is only rock, as far as the great niche.', 'آن بالا تنها سنگ است، تا طاق کلان.'],
  end: [ME, 'Then what does Qader need a wire for?', 'پس قادر سیم را چی می‌کند؟'],
} satisfies Record<string, Said>;
/** Goals: the line, and what helps with it. */
export const GOAL = {
  walk: [
    ['Lead them to the first pole', 'آن‌ها را تا پایه اول ببر'],
    ['23 people hold the rope behind you', '۲۳ نفر از پشتت ریسمان را گرفته‌اند'],
  ],
  carry: [
    ['Take the rope to the next pole', 'ریسمان را تا پایه دیگر ببر'],
    ['Go where the tins rattle', 'طرف صدای قطی‌ها برو'],
  ],
  take: [
    ['Take the rope to the next pole', 'ریسمان را تا پایه دیگر ببر'],
    ['First take its end with {E}', 'اول سرش را با {E} بگیر'],
  ],
  tie: [
    ['Tie the rope to the pole', 'ریسمان را به پایه بسته کن'],
    ['Press {E} at the pole', 'پیش پایه {E} را بزن'],
  ],
  bring: (k: number): [Pair, Pair] => [
    ['Bring the three groups over', 'هر سه گروپ را تیر کن'],
    [`Here: ${k} of ${ALL}`, `اینجا: ${n(k)} از ${n(ALL)} نفر`],
  ],
  bell: [
    ['Find Baba Habib', 'بابه حبیب را پیدا کن'],
    ['Follow the sound of his bell', 'طرف صدای زنگش برو'],
  ],
  back: [
    ['Bring him to the others', 'او را پیش دیگرها ببر'],
    ['He walks behind you', 'از پشتت می‌آید'],
  ],
  still: [
    ['Sit down and keep still until the guards are past', 'بشین و شور نخور تا پیره‌دارها تیر شوند'],
    ['{C}: sit down', '{C}: بشین'],
  ],
  fight: (k: number): [Pair, Pair] => [
    ['Stop the guards', 'پیره‌دارها را ایستاد کن'],
    [`${k} left`, `${n(k)} نفر مانده`],
  ],
  up: [
    ['Lead them up to the caves', 'آن‌ها را به مغاره‌ها ببر'],
    ['First take the rope with {E}', 'اول ریسمان را با {E} بگیر'],
  ],
  climb: (k: number): [Pair, Pair] => [
    ['Lead them up to the caves', 'آن‌ها را به مغاره‌ها ببر'],
    [`Pole ${k} of 6`, `پایه ${n(k)} از ۶`],
  ],
  cave: (k: number): [Pair, Pair] => [
    ['Get everybody into the cave', 'همه را داخل مغاره ببر'],
    [`Safe: ${k} of ${ALL}`, `در امان: ${n(k)} از ${n(ALL)} نفر`],
  ],
} satisfies Record<string, [Pair, Pair] | ((k: number) => [Pair, Pair])>;
export const KEY = {
  tie: ['Tie the rope', 'ریسمان را بسته کن'],
  take: ['Take the rope', 'ریسمان را بگیر'],
  come: ['Pull twice: the next group comes', 'دو بار کش کن: گروپ دیگر بیاید'],
  on: ['Pull twice: go on', 'دو بار کش کن: بروید'],
  stop: ['Pull once: everybody down', 'یک بار کش کن: همه بشینید'],
  help: ['Help him up', 'بالایش کن'],
} satisfies Record<string, Pair>;
/** What his friend says when he does not get on. The key stands in the goal, spoken lines cannot show one. */
export const NUDGE = {
  pole: [
    PAL,
    'Go to the light mark ahead of you. There stands the pole, and the wolf waits there.',
    'طرف نشانی پیش رویت برو. پایه آنجاست، و گرگ هم آنجا منتظر است.',
  ],
  take: [PAL, 'Go to the pole and take the end of the rope.', 'پیش پایه برو و سر ریسمان را بگیر.'],
  tie: [PAL, 'You are at the pole. Tie the rope to it.', 'پیش پایه استی. ریسمان را به آن بسته کن.'],
  pull: [PAL, 'Stand at the pole and pull the rope twice. Then the next group comes.', 'پیش پایه ایستاد شو و ریسمان را دو بار کش کن. باز گروپ دیگر می‌آید.'],
  bell: [PAL, 'He sits at the mark, and he rings. Go to him and help him up.', 'پیش نشانی نشسته و زنگ می‌زند. پیشش برو و بالایش کن.'],
  back: [PAL, 'Come back to pole three with him.', 'با او پس به پایه سوم بیا.'],
  fight: [PAL, 'Stay behind the stones of the pole. The red marks are the guards.', 'پشت سنگ‌های پایه بمان. نشانی‌های سرخ پیره‌دارها استند.'],
  cave: [PAL, 'Up the slope to the mark! The door of the cave is there.', 'در بلندی طرف نشانی بالا برو! دروازه مغاره آنجاست.'],
} satisfies Record<string, Said>;
/** Names on the map and in the picture. */
export const MARK = { pole: (k: number): Pair => [`Pole ${k}`, `پایه ${n(k)}`], bell: ['The bell', 'زنگ'] as Pair, cave: ['The cave', 'مغاره'] as Pair };
/** The key for the moment it is needed. */
export const TEACH = {
  down: ['{C}: sit down. Everybody behind you does the same', '{C}: بشین. هر کس که پشتت است هم می‌شیند'],
  up: ['{C}: stand up and go on', '{C}: بخیز و برو'],
  run: ['Hold {Shift} to go faster', '{Shift} را بگیر تا تیزتر بروی'],
  aim: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر تا نشانه بگیری، {Click} تا فیر کنی'],
  frag: [
    'Hold {3} to aim a grenade, let go to throw. {RightClick} puts it away',
    '{3} را بگیر تا با بم دستی نشان بگیری، ایلا کن تا پرتاب شود. {RightClick} پس می‌ماندش',
  ],
} satisfies Record<string, Pair>;
export const METER = {
  dust: ['Dust: it hides you', 'گرد: پنهان‌تان می‌کند'],
  seen: ['The gun sees somebody standing', 'توپ یک نفر ایستاد را می‌بیند'],
  truck: ['A truck comes', 'یک موتر می‌آید'],
  end: ['The storm is ending', 'گرد و خاک خلاص می‌شود'],
} satisfies Record<string, Pair>;
/** Why it was lost, and what to do next time. */
export const LOST = {
  gun: [
    ['The dust was thin, somebody was standing, and the gun on Yurt Hill saw it.', 'گرد کم بود، یک نفر ایستاد بود، و توپ تپه خرگاه‌ها او را دید.'],
    ['When the wind drops, sit everybody down at once.', 'باد که کم شد، زود همه را بنشان.'],
  ],
  road: [
    ['The truck met your people on the road.', 'موتر سر سرک با نفرهایت روبه‌رو شد.'],
    ['When you hear an engine, keep everybody off the road until it is past.', 'صدای موتر را که شنیدی، تا تیر شدنش هیچ‌کس را سر سرک نمان.'],
  ],
  late: [
    ['The air was clear before all were in the cave.', 'پیش از آنکه همه داخل مغاره شوند هوا صاف شد.'],
    ['Do not stop on the last slope. Hold {Shift} to go faster.', 'در بلندی آخر ایستاد نشو. {Shift} را بگیر تا تیزتر بروی.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const TIP = {
  fight: [
    'Stay behind the stones of the pole and let them come. They see no further than you.',
    'پشت سنگ‌های پایه بمان و بگذار بیایند. آن‌ها هم دورتر از تو نمی‌بینند.',
  ] as Pair,
};
/** After the end, for the card with the numbers. */
export const FACTS = { people: ['Safe in the caves', 'در مغاره‌ها در امان'], seen: ['Shots of the gun', 'فیرهای توپ'] } satisfies Record<string, Pair>;
