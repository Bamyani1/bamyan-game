import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import type { Said } from '../../../run';
import { B, K, MATE, N, TAKEN, TEAM, THEM, type Line } from '../../words';
/** All that is spoken and shown in Latif's Roof. */
const L = MATE.name;
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: `${MATE.name}'s Roof`,
  dari: `بام ${MATE.dari}`,
  sub: ['Eleven nights later. Past the checkpoint and the searchlights, to the police post.', 'یازده شب بعد. از پیش تلاشی و نورافگن‌ها تا پوسته پولیس.'],
  why: [
    `${THEM.group.replace(/^the/, 'The')} took ${MATE.name}'s brother ${TAKEN.name}. Look for him in the police post, and bring back Kaka's rifle.`,
    `${THEM.dari} ${TAKEN.dari}، برادر ${MATE.dari} را برد. در پوسته پولیس بپالش، و تفنگ کاکا را پس بیار.`,
  ],
};
export const HINT: Pair = [
  `${THEM.Group} took ${MATE.name}'s brother ${TAKEN.name} to the police post. The town's rifles are there too.`,
  `${THEM.dari} ${TAKEN.dari}، برادر ${MATE.dari} را به پوسته پولیس برد. تفنگ‌های شهر هم آنجاست.`,
];
export const TEA = {
  came: [
    K,
    `Eleven nights ago ${THEM.group} took our town. They closed the school, and they forbid music.`,
    `یازده شب پیش ${THEM.dari} شهر ما را گرفت. مکتب را بستند و موسیقی را منع کردند.`,
    5,
  ],
  took: [
    L,
    `And they took my brother ${TAKEN.name}. He is an engineer, and they want him to work for them.`,
    `برادرم ${TAKEN.dari} را هم بردند. او انجنیر است، و می‌خواهند برایشان کار کند.`,
    5,
  ],
  where: [
    L,
    'He must be in the police post at the end of the bazaar. They keep our rifles there too.',
    'باید در پوسته پولیس باشد، در آخر بازار. تفنگ‌های ما هم آنجاست.',
    5,
  ],
  tonight: [
    N,
    `Then we go there tonight. We look for ${TAKEN.name}, and we bring back your rifle, Kaka.`,
    `پس امشب آنجا می‌رویم. ${TAKEN.dari} را می‌پالیم و تفنگت را پس می‌آریم، کاکا.`,
    4,
  ],
  teapot: [K, 'And how will you fight them? With my teapot?', 'و همرای‌شان با چی می‌جنگی؟ با چاینک مه؟', 3],
} satisfies Record<string, Line>;
export const ROAD = {
  /** said on the way to the roofs */
  roof: [
    L,
    'There is a checkpoint and three searchlights before the post. I sit on a roof and tell you by radio when it is safe.',
    'پیش از پوسته یک تلاشی و سه نورافگن است. مه سر یک بام می‌شینم و در مخابره می‌گویم چی وقت امن است.',
    6,
  ],
  radio: [
    L,
    'You only listen. If you talk, the guards hear you. If you need me, lift your arm.',
    'تو تنها گوش کن. اگر گپ بزنی، پیره‌دارها می‌شنوند. اگر کارم داشتی، دستت را بالا کن.',
    5,
  ],
  book: [
    L,
    `In the post they write every prisoner in a book. Look for ${TAKEN.name}'s name.`,
    `در پوسته نام هر بندی را در یک کتاب می‌نویسند. نام ${TAKEN.dari} را بپال.`,
    5,
  ],
  /** at the first searchlight */
  pass: [L, 'Look, a searchlight. Wait behind a car until the light has gone by. Then go.', 'سیل کن، نورافگن. پشت یک موتر باش تا نور تیر شود. باز برو.', 4],
  see: [L, 'I am up. When a light comes your way, I tell you.', 'بالا شدم. چراغ که طرفت آمد، برایت می‌گویم.', 4],
  low: [
    L,
    "From this roof I see you as far as the grocer's shop, half way. After that you are alone.",
    'از این بام ترا تا دکان بقالی می‌بینم، تا نیم راه. بعد از آن تنها استی.',
    4.6,
  ],
  tall: [L, 'From this roof I see the police post. If somebody comes, I warn you.', 'از این بام پوسته پولیس را می‌بینم. اگر کسی آمد، خبرت می‌کنم.', 4.6],
} satisfies Record<string, Line>;
/** His friend in his ear: short, and only when it helps him. */
export const EAR = {
  light: [
    ['The light. Get down!', 'چراغ آمد. خم شو!'],
    ['The light is coming back.', 'چراغ پس می‌آید.'],
    ["Down. Don't move.", 'خم شو. شور نخور.'],
  ],
  turns: [
    ['He is looking your way.', 'طرف تو سیل می‌کند.'],
    ['Careful, he is turning round.', 'احتیاط، رویش را می‌گرداند.'],
  ],
  now: [
    ['Now. Go.', 'حالا. برو.'],
    ['The light has passed. Go.', 'چراغ تیر شد. برو.'],
  ],
} as const;
export const POST = {
  gun: [N, 'Here is their book. "Qurban, tea house. One old rifle. Receipt given."', 'کتاب‌شان اینجاست. «قربان، چایخانه. یک تفنگ کهنه. رسید داده شد.»', 4.6],
  taken: [
    N,
    `And here the guard writes: "${TAKEN.name}, engineer. He refuses to work for us. He also corrected my spelling."`,
    `و اینجا پیره‌دار نوشته: «${TAKEN.dari}، انجنیر. برای ما کار نمی‌کند. املای مرا هم اصلاح کرد.»`,
    5.4,
  ],
  north: [
    N,
    `"Taken north at six, by order of ${THEM.leader}." ${THEM.leader} leads ${THEM.group}. So ${TAKEN.name} is not here any more.`,
    `«ساعت شش به امر ${THEM.leaderDari} به شمال برده شد.» ${THEM.leaderDari} کلان ${THEM.dari} است. پس ${TAKEN.dari} دیگر اینجا نیست.`,
    6.4,
  ],
  call: [B, `Commander Qader here. Why did you not call me at ten?`, `قومندان قادر استم. چرا ساعت ده زنگ نزدی؟`, 3.6],
  asleep: [N, 'Everybody here is asleep.', 'اینجا همه خو استند.', 2.4],
  mine: [
    B,
    `You are not my guard. Listen, boy: this country has only one voice now, the voice of ${THEM.leader}.`,
    `تو پیره‌دار مه نیستی. گوش کن، بچه: این وطن حالا تنها یک صدا دارد، صدای ${THEM.leaderDari}.`,
    5.6,
  ],
  truck: [
    B,
    'I am sending my gun truck to you. In three minutes it is there, and then…',
    'موتر ماشیندارم را پیشت روان می‌کنم. سه دقیقه بعد می‌رسد، و باز…',
    3.8,
  ],
  wrong: [N, 'Wrong number.', 'نمبر غلط است.', 2.2],
  /** he took the rifle with them behind him: the radio of a guard calls them all */
  all: [
    B,
    'Commander Qader here. All men to the police post! Somebody is taking the rifles.',
    'قومندان قادر استم. همه به پوسته پولیس بیایید! کسی تفنگ‌ها را می‌برد.',
    4,
  ],
  coming: [B, 'And send the gun truck.', 'موتر ماشیندار را هم روان کنید.', 2.2],
} satisfies Record<string, Line>;
export const FIGHT = {
  stay: [N, 'If I run now, they catch me on the road. I stay and fight.', 'اگر حالا بگریزم، سر سرک گیرم می‌کنند. می‌مانم و می‌جنگم.', 3],
  seen: [L, 'They are coming from both sides. Get behind the sandbags!', 'از دو طرف می‌آیند. پشت سنگر شو!', 3.4],
  alone: [N, 'Behind the sandbags. Breathe. Then shoot.', 'پشت سنگر. دم بگیر. بعد فیر کن.', 3],
  heavy: [L, 'All of them are down. But I hear an engine. That is the gun truck.', 'همه‌شان افتادند. مگر صدای ماشین می‌آید. موتر ماشیندار است.', 4.4],
} satisfies Record<string, Line>;
export const AFTER = {
  bamyan: ['A voice on the telephone', 'This is the night call. Bamyan, is all quiet?', 'زنگ شب است. بامیان، خیریت است؟', 3],
  quiet: [K, 'All quiet here.', 'اینجا خیریت است.', 2.2],
  like: [N, 'You sound just like one of their guards.', 'بیخی مثل پیره‌دارهای‌شان گپ می‌زنی.', 3],
  voice: [
    K,
    "Forty years of guests who shout and don't pay. I know how they talk.",
    'چهل سال مهمان‌هایی داشتم که چیغ می‌زنند و پیسه نمی‌دهند. گپ زدن‌شان را یاد دارم.',
    4.4,
  ],
  scratch: [K, 'Is that my rifle? You scratched it.', 'این تفنگ مه است؟ خط انداختی‌اش.', 3],
  late: [
    N,
    `${TAKEN.name} was here. They took him north at six. We came four hours too late.`,
    `${TAKEN.dari} اینجا بود. ساعت شش به شمال بردندش. ما چهار ساعت ناوقت رسیدیم.`,
    4.6,
  ],
  alive: [
    L,
    'But he is alive. He built the telephones of this country, and he does not work for them. That is my brother.',
    'مگر زنده است. تلفون‌های این وطن را او ساخته، و برایشان کار نمی‌کند. برادر مه همین است.',
    4.2,
  ],
  road: [
    L,
    'So we go north and get him. But every town on the road has a post like this, and a commander like Qader.',
    'پس به شمال می‌رویم و می‌آریمش. مگر هر شهر سر راه یک پوسته مثل این دارد، و یک قومندان مثل قادر.',
    6,
  ],
  every: [N, 'Then we free every town on the road.', 'پس هر شهر سر راه را آزاد می‌کنیم.', 3],
  who: [K, 'And when they ask me who did this?', 'و اگر پرسیدند این کار کی بود؟', 3],
  wolf: [N, `Say it was the Grey Wolf, ${TEAM.name}. That is our name from today.`, `بگو کار ${TEAM.dari} بود. از امروز نام ما همین است.`, 4],
} satisfies Record<string, Line>;
export const LIGHTS: Record<'light1' | 'light2' | 'light3', Pair> = {
  light1: ['Checkpoint light', 'نورافگن تلاشی'],
  light2: ['Lane light', 'نورافگن کوچه'],
  light3: ['Post light', 'نورافگن پوسته'],
};
export const SOUNDS: Record<'shutter' | 'generator' | 'hammer', Pair> = {
  shutter: ['Shutter', 'دروازه دکان'],
  generator: ['Generator', 'جنراتور'],
  hammer: ['Hammer', 'چکش'],
};
export const ROOFS: Record<'low' | 'tall', { name: Pair; note: Pair; send: Pair }> = {
  low: {
    name: ['Low roof', 'بام پست'],
    note: ['Near. He sees the road as far as the bakery and the grocer.', 'نزدیک است. سرک را تا نانوایی و بقالی می‌بیند.'],
    send: [`Send ${L} up: low roof`, `${MATE.dari} را به بام پست روان کن`],
  },
  tall: {
    name: ['Tall house', 'خانه بلند'],
    note: ['Far. He sees the tinsmith, the police post and everybody who comes there.', 'دور است. حلبی‌ساز، پوسته پولیس و هر کسی را که آنجا بیاید می‌بیند.'],
    send: [`Send ${L} up: tall house`, `${MATE.dari} را به خانه بلند روان کن`],
  },
};
/** The goals, each with how it is done. */
export const GOAL = {
  roof: [
    [`Take ${L} to the low roof`, `${MATE.dari} را به بام پست ببر`],
    ['From up there he sees the road and warns you by radio', 'از آن بالا سرک را می‌بیند و در مخابره خبرت می‌کند'],
  ],
  choose: [
    [`Send ${L} up here, or go on to the tall house`, `${MATE.dari} را اینجا بالا کن، یا تا خانه بلند برو`],
    ['From here he sees half of the way. From the tall house he sees the police post', 'از اینجا نیم راه را می‌بیند. از خانه بلند پوسته پولیس را می‌بیند'],
  ],
  rifle: [
    ["Take back Kaka's rifle", 'تفنگ کاکا را پس بگیر'],
    ['It lies in the crate beside the hut', 'در صندوق پهلوی اتاقک است'],
  ],
  cover: [
    ['Get behind the sandbags', 'پشت بوجی‌های ریگ برو'],
    ['The guards come from both sides of the road', 'پیره‌دارها از دو طرف سرک می‌آیند'],
  ],
  hold: [
    ['Beat the guards from behind the sandbags', 'از پشت بوجی‌های ریگ پیره‌دارها را شکست بده'],
    ['The clock above shows when the gun truck comes', 'ساعت بالا نشان می‌دهد موتر ماشیندار چی وقت می‌رسد'],
  ],
  ready: [
    ['Get behind the wall', 'پشت دیوار شو'],
    ['The gun truck is coming. The clock above shows when', 'موتر ماشیندار می‌آید. ساعت بالا وقتش را نشان می‌دهد'],
  ],
  stop: [
    ['Stop the gun truck', 'موتر ماشیندار را ایستاد کن'],
    [
      'Stay behind a wall while it shoots. While it loads, shoot at the engine in front',
      'تا فیر می‌کند پشت دیوار باش. وقتی پر می‌کند، به ماشینش در پیش رو فیر کن',
    ],
  ],
} satisfies Record<string, [Pair, Pair]>;
const LIGHT: Pair = ['Get past the first searchlight', 'از نورافگن اول تیر شو'],
  GUARD: Pair = ['Get past the guard', 'از پیره‌دار تیر شو'];
/** How he gets past the checkpoint, step by step. */
export const WAY: [Pair, Pair][] = [
  [LIGHT, ['Get down behind the parked car', 'پشت موتر ایستاده خم شو']],
  [LIGHT, ['Stay down here until the light turns away', 'همین‌جا خم باش تا نور طرف دیگر بگردد']],
  [LIGHT, ['Now go to the sandbags', 'حالا پیش بوجی‌های ریگ برو']],
  [GUARD, ['Get down behind the sandbags', 'پشت بوجی‌های ریگ خم شو']],
  [GUARD, ['Stay down here until the guard turns his back', 'همین‌جا خم باش تا پیره‌دار پشتش را بگرداند']],
  [GUARD, ['Now go behind his back to the generator', 'حالا از پشت سرش پیش جنراتور برو']],
  [
    ['Go to the generator', 'پیش جنراتور برو'],
    ['Its noise covers your steps', 'صدایش قدم‌هایت را پنهان می‌کند'],
  ],
  [
    ['Get away from the guards', 'از پیره‌دارها دور شو'],
    ['Get out of their sight and stay low until they give up', 'از پیش چشم‌شان گم شو و خم بمان تا دست بکشند'],
  ],
];
/** Said when he does not get on. */
export const STUCK = {
  roof: [L, 'Follow the yellow light. The low roof is on this road, before the searchlight.', 'طرف روشنی زرد برو. بام پست سر همین سرک است، پیش از نورافگن.'],
  choose: [L, 'Come to the door, then I climb up here.', 'پیش دروازه بیا، باز مه اینجا بالا می‌شوم.'],
  past: [
    [L, 'When the light turns away from you, go to the next dark place.', 'وقتی نور از طرفت گشت، به جای تاریک دیگر برو.'],
    [
      L,
      'Wait behind the sandbags. When the guard turns his back, go. Or throw a stone, then he goes to look.',
      'پشت بوجی‌های ریگ صبر کن. وقتی پیره‌دار پشتش را گشتاند، برو. یا یک سنگ بینداز، باز برای دیدن می‌رود.',
    ],
    [L, 'Get behind a house or a car, down, and wait. They forget you after a while.', 'پشت یک خانه یا موتر خم شو و صبر کن. بعد از مدتی از یادشان می‌روی.'],
  ],
  post: [
    N,
    'The police post is at the end of this road. I go from one cover to the next, and wait when the light comes.',
    'پوسته پولیس در آخر همین سرک است. از یک پناه تا پناه دیگر می‌روم، و وقتی نور آمد صبر می‌کنم.',
  ],
  rifle: [N, "Kaka's rifle is in the long wooden crate beside the hut.", 'تفنگ کاکا در صندوق دراز چوبی پهلوی اتاقک است.'],
  hold: [
    [N, 'Somebody is still out there. I look over the sandbags and find him.', 'کسی هنوز آنجاست. از سر بوجی‌ها سیل می‌کنم و پیدایش می‌کنم.'],
    [L, 'They hide behind the corners of the houses. Wait until one comes out.', 'پشت کنج خانه‌ها پنهان می‌شوند. صبر کن تا یکی بیرون شود.'],
  ],
  stop: [
    [L, 'Shoot at the engine, in front, while they load the gun!', 'وقتی ماشیندار را پر می‌کنند، به ماشین موتر در پیش رو فیر کن!'],
    [L, 'Or shoot the man who stands behind the big gun.', 'یا نفری را بزن که پشت ماشیندار ایستاد است.'],
  ],
} satisfies Record<string, Said | Said[]>;
/** The buttons, each at the moment he needs it. */
export const TEACH = {
  creep: ['{C} to crouch. The ring shows how far the guards hear you', '{C} خم رفتن. حلقه نشان می‌دهد پیره‌دارها تا کجا صدایت را می‌شنوند'],
  noise: ['Inside the green ring the noise covers your steps. Nobody hears you', 'در داخل حلقه سبز سر و صدا قدم‌هایت را می‌پوشاند. کسی نمی‌شنودت'],
  dark: [`{2}: ${L} puts out the street lamps for a while`, `{2}: ${MATE.dari} چراغ‌های سرک را برای مدتی گل می‌کند`],
  stone: ['Hold {3}, aim and let go: the guards go where the stone falls', '{3} را بگیر، نشان بگیر و ایلا کن: پیره‌دارها به جایی می‌روند که سنگ می‌افتد'],
  down: ['{C} to get down behind the sandbags', '{C} پشت بوجی‌های ریگ خم شدن'],
  shoot: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر و نشان بگیر، با {Click} فیر کن'],
  load: ['{R} loads the rifle', '{R} تفنگ را پر می‌کند'],
} satisfies Record<string, Pair>;
/** After a loss: what to do next time. */
export const TIP = {
  light: [
    'A light found you. When the next one comes, get down behind a car or a wall and wait until it has gone by.',
    'چراغ ترا پیدا کرد. وقتی باز آمد، پشت یک موتر یا دیوار خم شو و صبر کن تا تیر شود.',
  ],
  man: [
    'A guard saw you. Go round behind them, and if they see you, get behind a wall at once.',
    'یک پیره‌دار ترا دید. از پشت سرشان برو، و اگر ترا دیدند، زود پشت یک دیوار شو.',
  ],
  hurt: [
    'When you are hit, get behind a wall and wait. Where nobody hits you, your strength comes back.',
    'وقتی زخمی شدی، پشت یک دیوار شو و صبر کن. جایی که کسی ترا نزند، توانت پس می‌آید.',
  ],
  fight: [
    'Get down behind the sandbags first. Stand up only to shoot, then get down again.',
    'اول پشت بوجی‌های ریگ خم شو. تنها برای فیر کردن بالا شو، باز خم شو.',
  ],
  truck: ['Stay behind a wall while the gun truck shoots. Shoot while it loads.', 'تا موتر ماشیندار فیر می‌کند پشت دیوار باش. وقتی پر می‌کند، فیر کن.'],
} satisfies Record<string, Pair>;
/** What E does, and the names on the marks and bars. */
export const DO = {
  post: ['Police post', 'پوسته پولیس'],
  past: ['Generator', 'جنراتور'],
  hide: ['Wait here', 'اینجا صبر کن'],
  crate: ["Kaka's rifle", 'تفنگ کاکا'],
  bags: ['Sandbags', 'بوجی‌های ریگ'],
  wall: ['Wall', 'دیوار'],
  rifle: ['Take the rifle', 'تفنگ را بگیر'],
  bullets: ['Take bullets', 'مرمی بگیر'],
  cable: ['Pull the battery cable', 'سیم بطری را بکش'],
  bottle: ['Take the gas bottle', 'بالون گاز را بگیر'],
  put: ['Put the bottle down', 'بالون را بمان'],
  gas: ['Gas bottle', 'بالون گاز'],
  here: ['It will stop here', 'اینجا ایستاد می‌شود'],
  truck: ['Gun truck', 'موتر ماشیندار'],
} satisfies Record<string, Pair>;
const men = (n: number): Pair => (n === 1 ? ['One man comes', 'یک نفر'] : ['Two men come', 'دو نفر']);
type Note = [title: Pair, text: Pair];
const note = (a: string, b: string, c: string, d: string): Note => [
  [a, b],
  [c, d],
];
export const NOTE = {
  goal: (k: number, near: boolean): Note => [
    ['Get to the police post', 'خود را به پوسته پولیس برسان'],
    near
      ? ['Two guards stand there. Come up from behind, or lead them away with a stone', 'دو پیره‌دار آنجا ایستاد استند. از پشت بیا، یا با یک سنگ دورشان کن']
      : k
        ? [`${k} of 3 searchlights are dark`, `${digits(k)} از ۳ نورافگن گل است`]
        : ['Go from cover to cover. Wait when a light comes', 'از یک پناه تا پناه دیگر برو. وقتی نور آمد، صبر کن'],
  ],
  cable: note(
    'The pickup with the light',
    'پیکپ نورافگن',
    'Pull the cable behind it, and this light goes out for good.',
    'سیم پشتش را بکش، باز این نورافگن برای همیشه گل می‌شود.',
  ),
  /** a searchlight has found him: once, and again soon after */
  found: (name: Pair, n: number): Note => [
    [`${name[0]}: it sees you`, `${name[1]} ترا دید`],
    n
      ? [`${men(n)[0]} to look. Do not be there.`, `${men(n)[1]} برای دیدن می‌آید. از آنجا دور شو.`]
      : ['Nobody is near enough to look.', 'کسی نزدیک نیست که بیاید.'],
  ],
  known: (name: Pair): Note => [
    [`${name[0]}: they know where you are`, `${name[1]}: جایت را یاد گرفتند`],
    ['It saw you twice. Get away from here.', 'دو بار ترا دید. از اینجا دور شو.'],
  ],
  dark: (name: Pair, k: number): Note => [
    [`${name[0]} is dark`, `${name[1]} گل شد`],
    [`${k} of 3. This pickup cannot bring guards to the fight any more.`, `${digits(k)} از ۳. این پیکپ دیگر پیره‌دار به جنگ آورده نمی‌تواند.`],
  ],
  shotOut: (name: Pair): Note => [
    [`${name[0]} is dark`, `${name[1]} گل شد`],
    ['They shoot worse when no light is on you.', 'وقتی نور سرت نباشد، بدتر فیر می‌کنند.'],
  ],
  coming: note(
    'A gun truck is on its way',
    'یک موتر ماشیندار در راه است',
    'It needs three minutes. It drives to where they last saw you.',
    'سه دقیقه بعد می‌رسد. به جایی می‌رود که بار آخر ترا دیدند.',
  ),
  seen: note(
    'They have seen you',
    'ترا دیدند',
    'Get out of their sight and stay low. After a while they give up.',
    'از پیش چشم‌شان گم شو و خم بمان. بعد از مدتی دست می‌کشند.',
  ),
  lost: ['They have lost you', 'گمت کردند'] as Pair,
  still: ['The gun truck still comes.', 'موتر ماشیندار باز هم می‌آید.'] as Pair,
  leaves: note('The gun truck drives off', 'موتر ماشیندار رفت', 'They did not find you.', 'ترا پیدا نکردند.'),
  trap: note(
    'Set a trap',
    'دام بمان',
    'The gun truck will stop in the ring. Put the gas bottle there, get away, and shoot it when they stand beside it.',
    'موتر ماشیندار در حلقه ایستاد می‌شود. بالون گاز را آنجا بمان، دور شو، و وقتی پهلویش ایستاد شدند فیر کن.',
  ),
  fight: (n: number, k: number): Note => [
    [`${n} guards are coming`, `${digits(n)} پیره‌دار می‌آید`],
    k
      ? [
          `Each pickup that still runs brings two more. ${k} still ${k === 1 ? 'runs' : 'run'}.`,
          `هر پیکپ که هنوز کار می‌کند دو نفر دیگر می‌آرد. ${digits(k)} تا کار می‌کند.`,
        ]
      : ['None of their pickups runs any more. Nobody else comes.', 'هیچ پیکپ‌شان دیگر کار نمی‌کند. کس دیگر نمی‌آید.'],
  ],
  few: note('Few bullets left', 'مرمی کم مانده', 'There are more in the crate beside the hut.', 'در صندوق پهلوی اتاقک زیادتر است.'),
  bottle: note(
    'The gas bottle',
    'بالون گاز',
    'One stands at the bolani stall. Take it, and you will see where the gun truck is going to stop.',
    'یکی پیش کراچی بولانی است. بگیرش، باز می‌بینی موتر ماشیندار کجا ایستاد می‌شود.',
  ),
  truck: note(
    'The gun truck',
    'موتر ماشیندار',
    'A red arc round the cross shows where it is about to shoot from. Get behind a wall. Run when it stops shooting.',
    'یک کمان سرخ گرد نشان می‌گوید که از کدام طرف فیر می‌کند. پشت دیوار شو. وقتی فیرش بس شد، بدو.',
  ),
  far: note('The tinsmith cannot see you from here', 'حلبی‌ساز از اینجا ترا نمی‌بیند', 'Come nearer to his door.', 'نزدیک دروازه‌اش بیا.'),
  roofFar: note(
    `${L} cannot see you from here`,
    `${MATE.dari} از اینجا ترا نمی‌بیند`,
    'He sees about a hundred metres from his roof.',
    'از بامش تا صد متر را می‌بیند.',
  ),
  left: (n: number): Pair => [`${THEM.count}: ${n} left`, `${THEM.dari}: ${digits(n)} نفر مانده`],
  sees: ['Somebody sees something', 'کسی چیزی را می‌بیند'] as Pair,
  onYou: ['The light is on you', 'نور سر تو است'] as Pair,
  behind: ['Hidden from the light', 'از نور پنهان استی'] as Pair,
  unheard: ['Nobody hears you', 'کسی صدایت را نمی‌شنود'] as Pair,
};
/** What the card at the end counts. */
export const LAMPS_OUT: [string, string] = ['Searchlights dark', 'نورافگن‌های خاموش'];
