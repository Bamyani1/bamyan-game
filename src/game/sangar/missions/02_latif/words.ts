import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import type { Said } from '../../../run';
import { K, MATE, N, TAKEN, TEAM, THEM, type Line } from '../../words';
/** All that is spoken and shown in Latif's Roof. */
const L = MATE.name,
  /** the man on the telephone: nobody says who he is */ VOICE = 'A voice on the telephone';
/** Over every goal, and on the sign at the post. */
export const PURPOSE: Pair = [`Find ${TAKEN.name}`];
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
/** Which version of a line is spoken and shown, 0 the first one of the script. Change a number here, and the words on the screen and the voice change together. */
export const PICK = { came: 0, took: 0, north: 0, mine: 0, truck: 0, wrong: 0, quiet: 0, wolf: 0, alive: 0, scratch: 0 };
const one = (k: keyof typeof PICK, ...versions: string[]) => versions[PICK[k]] ?? versions[0];
export const TEA = {
  came: [
    K,
    one(
      'came',
      'Eleven nights now. They closed the school, they banned music. Now only this radio talks.',
      'Eleven nights the same man has been talking. Let him talk under the tea cosy.',
    ),
    `یازده شب پیش ${THEM.dari} شهر ما را گرفت. مکتب را بستند و موسیقی را منع کردند.`,
    5,
  ],
  took: [
    L,
    one(
      'took',
      `And they took my brother ${TAKEN.name}. He's an engineer, and they want him to work for them.`,
      `They took ${TAKEN.name}, and I've got his glasses. What use is an engineer without his glasses?`,
    ),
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
    `Then we go there tonight. We'll look for ${TAKEN.name} and bring back your rifle, Kaka.`,
    `پس امشب آنجا می‌رویم. ${TAKEN.dari} را می‌پالیم و تفنگت را پس می‌آریم، کاکا.`,
    4,
  ],
  teapot: [K, 'And how will you fight them? With my teapot?', 'و همرای‌شان با چی می‌جنگی؟ با چاینک مه؟', 3],
} satisfies Record<string, Line>;
export const ROAD = {
  /** in the tea house, over the plan */
  roof: [
    L,
    "There's a checkpoint and three searchlights before the post.",
    'پیش از پوسته یک تلاشی و سه نورافگن است. مه سر یک بام می‌شینم و در مخابره می‌گویم چی وقت امن است.',
    4,
  ],
  /** on the way to his roof */
  book: [
    L,
    `They write down every prisoner in a book at the post. Look for ${TAKEN.name}'s name.`,
    `در پوسته نام هر بندی را در یک کتاب می‌نویسند. نام ${TAKEN.dari} را بپال.`,
    5,
  ],
} satisfies Record<string, Line>;
export const POST = {
  gun: [N, 'Here\'s their book. "Rahim, tea house. One old rifle. Receipt given."', 'کتاب‌شان اینجاست. «قربان، چایخانه. یک تفنگ کهنه. رسید داده شد.»', 4.6],
  taken: [
    N,
    `And here the guard wrote: "${TAKEN.name}, engineer. Refuses to work for us. Also corrected my spelling."`,
    `و اینجا پیره‌دار نوشته: «${TAKEN.dari}، انجنیر. برای ما کار نمی‌کند. املای مرا هم اصلاح کرد.»`,
    5.4,
  ],
  north: [
    N,
    one(
      'north',
      `At six, by order of ${THEM.leader}, they took him north. So ${TAKEN.name} isn't here any more.`,
      `Six o'clock. North… We came too late, ${L}.`,
    ),
    `«ساعت شش به امر ${THEM.leaderDari} به شمال برده شد.» ${THEM.leaderDari} کلان ${THEM.dari} است. پس ${TAKEN.dari} دیگر اینجا نیست.`,
    6.4,
  ],
  mine: [
    VOICE,
    one(
      'mine',
      "You're not one of my guards. My guards don't stand under the lamp.",
      `You're not one of my guards. Listen, boy: this country has only one voice now, the voice of ${THEM.leader}.`,
      'You came too late. They took him at six. Go home.',
    ),
    `تو پیره‌دار مه نیستی. گوش کن، بچه: این وطن حالا تنها یک صدا دارد، صدای ${THEM.leaderDari}.`,
    5.6,
  ],
  truck: [
    VOICE,
    one(
      'truck',
      "I've sent the gun truck. You have a few minutes. If I were you, I'd run…",
      "I'm sending you my gun truck. It'll be there in a few minutes, and then…",
    ),
    'موتر ماشیندارم را پیشت روان می‌کنم. سه دقیقه بعد می‌رسد، و باز…',
    3.8,
  ],
  wrong: [N, 'Wrong number.', 'نمبر غلط است.', 2.2],
  /** he took the rifle with them behind him: the radio of a guard calls them all */
  all: [VOICE, 'All men to the police post! Somebody is stealing the rifles.', 'قومندان قادر استم. همه به پوسته پولیس بیایید! کسی تفنگ‌ها را می‌برد.', 4],
  coming: [VOICE, 'And send the gun truck.', 'موتر ماشیندار را هم روان کنید.', 2.2],
} satisfies Record<string, Line>;
export const FIGHT = {
  stay: [N, "If I run now, they'll catch me on the road. I'll stay and fight.", 'اگر حالا بگریزم، سر سرک گیرم می‌کنند. می‌مانم و می‌جنگم.', 3],
} satisfies Record<string, Line>;
export const AFTER = {
  bamyan: ['The night call', 'This is the night call. Bamyan, is all quiet?', 'زنگ شب است. بامیان، خیریت است؟', 3],
  quiet: [K, one('quiet', 'All quiet here.', "All quiet. We're only out of tea."), 'اینجا خیریت است.', 2.2],
  like: [N, 'You sound just like one of their guards.', 'بیخی مثل پیره‌دارهای‌شان گپ می‌زنی.', 3],
  voice: [
    K,
    "Forty years of guests who shout and don't pay. I know how they talk.",
    'چهل سال مهمان‌هایی داشتم که چیغ می‌زنند و پیسه نمی‌دهند. گپ زدن‌شان را یاد دارم.',
    4.4,
  ],
  scratch: [K, one('scratch', 'Is that my rifle? You scratched it.', 'You scratched it… Well. You brought it back.'), 'این تفنگ مه است؟ خط انداختی‌اش.', 3],
  late: [
    N,
    `${TAKEN.name} was here. They took him north at six. We were four hours too late.`,
    `${TAKEN.dari} اینجا بود. ساعت شش به شمال بردندش. ما چهار ساعت ناوقت رسیدیم.`,
    4.6,
  ],
  alive: [
    L,
    one(
      'alive',
      `He corrected his own name. Look. That's ${TAKEN.name} all over… He's alive.`,
      "But he's alive. He built this country's telephones, and he won't work for them. That's my brother.",
    ),
    'مگر زنده است. تلفون‌های این وطن را او ساخته، و برایشان کار نمی‌کند. برادر مه همین است.',
    4.2,
  ],
  who: [K, 'And when they ask me who did this?', 'و اگر پرسیدند این کار کی بود؟', 3],
  wolf: [
    N,
    one('wolf', "Say it was a wolf. The Grey Wolf. From tonight that's our name.", `Say it was the Grey Wolf, ${TEAM.name}. That's our name from now on.`),
    `بگو کار ${TEAM.dari} بود. از امروز نام ما همین است.`,
    4,
  ],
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
/** The goals, each with how it is done. */
export const GOAL = {
  home: [[`Walk home with ${L}`], ['Past the checkpoint, the way you came']],
  roof: [[`Go to the low roof with ${L}`], ['It is on this road, before the first searchlight. He goes up alone']],
  rifle: [
    ["Take back Kaka's rifle", 'تفنگ کاکا را پس بگیر'],
    ["It's in the crate beside the hut", 'در صندوق پهلوی اتاقک است'],
  ],
  cover: [
    ['Get behind the sandbags', 'پشت بوجی‌های ریگ برو'],
    ['The guards are coming from both sides of the road', 'پیره‌دارها از دو طرف سرک می‌آیند'],
  ],
  hold: [
    ['Fight off the guards from behind the sandbags', 'از پشت بوجی‌های ریگ پیره‌دارها را شکست بده'],
    ['The clock above shows when the gun truck comes', 'ساعت بالا نشان می‌دهد موتر ماشیندار چی وقت می‌رسد'],
  ],
  ready: [
    ['Get behind the wall', 'پشت دیوار شو'],
    ['The gun truck is coming. The clock above shows when', 'موتر ماشیندار می‌آید. ساعت بالا وقتش را نشان می‌دهد'],
  ],
  stop: [
    ['Stop the gun truck', 'موتر ماشیندار را ایستاد کن'],
    [
      'Stay behind a wall while it shoots. While it reloads, shoot the engine at the front',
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
  post: [
    N,
    "The police post is at the end of this road. I'll go from cover to cover, and wait when the light comes.",
    'پوسته پولیس در آخر همین سرک است. از یک پناه تا پناه دیگر می‌روم، و وقتی نور آمد صبر می‌کنم.',
  ],
  rifle: [N, "Kaka's rifle is in the long wooden crate beside the hut.", 'تفنگ کاکا در صندوق دراز چوبی پهلوی اتاقک است.'],
  hold: [N, "Somebody's still out there. I'll look over the sandbags and find him.", 'کسی هنوز آنجاست. از سر بوجی‌ها سیل می‌کنم و پیدایش می‌کنم.'],
} satisfies Record<string, Said>;
/** The buttons, each at the moment he needs it. */
export const TEACH = {
  creep: ['{C} to crouch. The ring shows how far away the guards can hear you', '{C} خم رفتن. حلقه نشان می‌دهد پیره‌دارها تا کجا صدایت را می‌شنوند'],
  noise: ['Inside the green ring the noise covers your steps. Nobody can hear you', 'در داخل حلقه سبز سر و صدا قدم‌هایت را می‌پوشاند. کسی نمی‌شنودت'],
  dark: [`{2}: ${L} puts out the street lamps for a while`, `{2}: ${MATE.dari} چراغ‌های سرک را برای مدتی گل می‌کند`],
  stone: ['Hold {3}, aim and let go: the guards go to where the stone lands', '{3} را بگیر، نشان بگیر و ایلا کن: پیره‌دارها به جایی می‌روند که سنگ می‌افتد'],
  down: ['{C} to crouch behind the sandbags', '{C} پشت بوجی‌های ریگ خم شدن'],
  shoot: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر و نشان بگیر، با {Click} فیر کن'],
  load: ['{R} to reload', '{R} تفنگ را پر می‌کند'],
} satisfies Record<string, Pair>;
/** After a loss: what to do next time. */
export const TIP = {
  light: [
    'A searchlight found you. When the next one comes, get down behind a car or a wall and wait until it has gone by.',
    'چراغ ترا پیدا کرد. وقتی باز آمد، پشت یک موتر یا دیوار خم شو و صبر کن تا تیر شود.',
  ],
  man: [
    'A guard saw you. Go round behind them, and if they see you, get behind a wall at once.',
    'یک پیره‌دار ترا دید. از پشت سرشان برو، و اگر ترا دیدند، زود پشت یک دیوار شو.',
  ],
  hurt: ['Wounds stay tonight. Get behind a wall and bandage yourself before you go on.'],
  fight: [
    'Get down behind the sandbags first. Stand up only to shoot, then get down again.',
    'اول پشت بوجی‌های ریگ خم شو. تنها برای فیر کردن بالا شو، باز خم شو.',
  ],
  truck: ['Stay behind a wall while the gun truck shoots. Shoot while it reloads.', 'تا موتر ماشیندار فیر می‌کند پشت دیوار باش. وقتی پر می‌کند، فیر کن.'],
} satisfies Record<string, Pair>;
/** What E does, and the names on the marks and bars. */
export const DO = {
  post: ['Police post', 'پوسته پولیس'],
  roof: ['Low roof', 'بام پست'],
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
const men = (n: number): Pair => (n === 1 ? ['One man is coming', 'یک نفر'] : ['Two men are coming', 'دو نفر']);
type Note = [title: Pair, text: Pair];
const note = (a: string, b: string, c: string, d: string): Note => [
  [a, b],
  [c, d],
];
export const NOTE = {
  goal: (k: number, near: boolean): Note => [
    ['Get to the police post', 'خود را به پوسته پولیس برسان'],
    near
      ? ['Two guards are there. Creep up from behind, or lure them away with a stone', 'دو پیره‌دار آنجا ایستاد استند. از پشت بیا، یا با یک سنگ دورشان کن']
      : k
        ? [`Searchlights dark: ${k} of 3`, `${digits(k)} از ۳ نورافگن گل است`]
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
    [`${name[0]}: it can see you`, `${name[1]} ترا دید`],
    n
      ? [`${men(n)[0]} to look. Get away from here.`, `${men(n)[1]} برای دیدن می‌آید. از آنجا دور شو.`]
      : ['Nobody is near enough to come and look.', 'کسی نزدیک نیست که بیاید.'],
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
    'It will be here in a few minutes, where they last saw you.',
    'سه دقیقه بعد می‌رسد. به جایی می‌رود که بار آخر ترا دیدند.',
  ),
  seen: note(
    'They have seen you',
    'ترا دیدند',
    'Get out of their sight and stay low. After a while they give up.',
    'از پیش چشم‌شان گم شو و خم بمان. بعد از مدتی دست می‌کشند.',
  ),
  lost: ['They have lost you', 'گمت کردند'] as Pair,
  still: ['The gun truck is still coming.', 'موتر ماشیندار باز هم می‌آید.'] as Pair,
  leaves: note('The gun truck is leaving', 'موتر ماشیندار رفت', 'They did not find you.', 'ترا پیدا نکردند.'),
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
      : ['None of their pickups are running. Nobody else is coming.', 'هیچ پیکپ‌شان دیگر کار نمی‌کند. کس دیگر نمی‌آید.'],
  ],
  few: note('Low on bullets', 'مرمی کم مانده', 'There are more in the crate beside the hut.', 'در صندوق پهلوی اتاقک زیادتر است.'),
  bottle: note(
    'The gas bottle',
    'بالون گاز',
    'There is one at the bolani stall. Take it, and you will see where the gun truck is going to stop.',
    'یکی پیش کراچی بولانی است. بگیرش، باز می‌بینی موتر ماشیندار کجا ایستاد می‌شود.',
  ),
  truck: note(
    'The gun truck',
    'موتر ماشیندار',
    'A red arc round the crosshair shows where it is about to shoot from. Get behind a wall. Run when it stops shooting.',
    'یک کمان سرخ گرد نشان می‌گوید که از کدام طرف فیر می‌کند. پشت دیوار شو. وقتی فیرش بس شد، بدو.',
  ),
  roofFar: note(
    `${L} cannot see you from here`,
    `${MATE.dari} از اینجا ترا نمی‌بیند`,
    'From his roof he can see about a hundred metres.',
    'از بامش تا صد متر را می‌بیند.',
  ),
  left: (n: number): Pair => [`${THEM.count}: ${n} left`, `${THEM.dari}: ${digits(n)} نفر مانده`],
  sees: ['Somebody sees something', 'کسی چیزی را می‌بیند'] as Pair,
  onYou: ['The light is on you', 'نور سر تو است'] as Pair,
  behind: ['Hidden from the light', 'از نور پنهان استی'] as Pair,
  unheard: ['Nobody can hear you', 'کسی صدایت را نمی‌شنود'] as Pair,
};
/** What the card at the end counts. */
export const LAMPS_OUT: [string, string] = ['Searchlights dark', 'نورافگن‌های خاموش'];
