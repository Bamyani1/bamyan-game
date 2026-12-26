import type { Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { MATE, N, TAKEN, THEM, type Line } from '../../words';
/** All that is spoken and shown on the night they came. English and Dari say the same. */
const L = MATE.name,
  LP = `${L} (phone)`;
export const WOLF = { name: 'Gorgak', dari: 'گرگک' };
export const MISSION: { title: string; dari: string; sub: Pair } = {
  title: 'The Night They Came',
  dari: 'شبی که آمدند',
  sub: [`Past midnight. ${THEM.group[0].toUpperCase()}${THEM.group.slice(1)} is in the valley`, `شب از نیم گذشته. ${THEM.dari} به دره رسیده`],
};
export const HINT: Pair = [
  `${L} calls after midnight: ${THEM.group} is at his gate.`,
  `${MATE.dari} بعد از نیم‌شب زنگ می‌زند: ${THEM.dari} پیش دروازه‌اش است.`,
];
export const WHY: Pair = [
  `${THEM.Group} wants to rule the whole country. Tonight it takes Bamyan. Arman must reach ${L}'s house before the soldiers take his brother ${TAKEN.name}.`,
  `${MATE.dari} و برادرش ${TAKEN.dari} در خطر استند. جان باید پیش از آن که عسکرها ${TAKEN.dari} را ببرند، به خانه‌شان برسد.`,
];
/** On the telephone, while he runs. */
export const CALL = [
  [
    LP,
    `Arman! Wake up. ${THEM.group[0].toUpperCase()}${THEM.group.slice(1)} is in town. They're at our gate!`,
    `جان! بیدار شو. ${THEM.dari} به شهر آمده. پیش دروازه ما استند!`,
    4.6,
  ],
  [N, 'At your gate? Why yours?', 'پیش دروازه شما؟ چرا از شما؟', 2.4],
  [
    LP,
    `They want my brother. They're calling ${TAKEN.name}'s name. Come quick, Arman! They…`,
    `برادرم را می‌خواهند. نام ${TAKEN.dari} را صدا می‌کنند. زود بیا، ج`,
    4.4,
  ],
] satisfies Line[];
export const DEAD: Line = [N, `${L}? ${L}!`, `${MATE.dari}؟ ${MATE.dari}!`, 2.2];
/** Who they are, before anything happens to them. */
export const WHO = [
  [
    N,
    `${L} and his brother ${TAKEN.name} live by the bus station. Come, ${WOLF.name}.`,
    `${MATE.dari} و برادرش ${TAKEN.dari} پهلوی ترمینل زندگی می‌کنند. بیا، ${WOLF.dari}.`,
    4.4,
  ],
  [
    N,
    `${TAKEN.name} built this whole country's telephone network. What do they want from him?`,
    `${TAKEN.dari} تلفون‌های تمام این وطن را ساخته. از او چی می‌خواهند؟`,
    4.8,
  ],
] satisfies Line[];
export const FLEE = {
  caves: ['A neighbour', 'Not that way, son! To the caves, everybody to the caves!', 'آن طرف نرو بچیم! طرف مغاره‌ها، همه طرف مغاره‌ها!', 3.8],
  friend: [N, `${L} is down there.`, `${MATE.dari} آنجاست.`, 2.2],
} satisfies Record<string, Line>;
export const TRUCKS = {
  growl: [N, `What is it, ${WOLF.name}?`, `چی شده، ${WOLF.dari}؟`, 2],
  many: [N, 'Five trucks. All going to the bazaar.', 'پنج موتر. همه طرف بازار می‌روند.', 2.8],
  now: [N, "They've passed. Now!", 'تیر شدند. حالا!', 2],
} satisfies Record<string, Line>;
export const RIVER = {
  bridge: [N, "Guards on the bridge, and a light. We'll have to go through the water.", 'سر پل پیره‌دار است، و یک چراغ. باید از بین آب برویم.', 3.4],
  go: [N, `Go, ${WOLF.name}. Make some noise.`, `برو ${WOLF.dari}. سروصدا کن.`, 2.4],
  dog: ['A guard', 'There! Something moved. Ah. Just a dog.', 'آنجا! چیزی شور خورد. ها، سگ است.', 3.2],
  brave: [N, "He called you a dog. We'll have a word with him about that later.", 'تو را سگ گفت. پسان همرایش گپ می‌زنیم.', 3.4],
} satisfies Record<string, Line>;
export const FIRE = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', 'آب! قالین را بگذار، آب بیار!', 3],
  help: ['Haji Murad', 'Here! My leg is stuck under this beam!', 'اینجا! پایم زیر چوب سقف مانده.', 3],
  up: ['Haji Murad', "For forty years I've said this roof needs repairing.", 'چهل سال است می‌گویم این بام ترمیم کار دارد.', 3.8],
  list: [
    'Haji Murad',
    `They didn't ask for money. They want ${TAKEN.name}, the telephone engineer. They want him alive.`,
    `پیسه نخواستند. ${TAKEN.dari} را می‌خواهند، انجنیر تلفون را. زنده می‌خواهندش.`,
    5,
  ],
  thanks: [N, 'To the caves, Haji. Can you walk?', 'طرف مغاره‌ها برو، حاجی. رفته می‌توانی؟', 2.6],
  run: ['Haji Murad', 'Tonight I can run.', 'امشب دویده هم می‌توانم.', 2.2],
} satisfies Record<string, Line>;
export const GATE = {
  order: [
    'A guard',
    'The commander said no shooting near the engineer. He wants him without a scratch.',
    'قومندان گفت نزدیک انجنیر فیر نکنید. او را بی یک خراش می‌خواهد.',
    4.6,
  ],
  tired: ['Second guard', 'And who pays for my shoes? I walked through a river.', 'و پیسه بوت مرا کی می‌دهد؟ از بین دریا تیر شدم.', 3.8],
  who: ['A guard', "Hey! Who's there? No shooting! Use your hands!", 'های! کی است؟ فیر نکن! با دست بگیرش!', 2.8],
  dog: ['Second guard', 'Get it off me!', 'از مه دورش کن!', 2],
} satisfies Record<string, Line>;
export const TAKE = {
  hands: ['A voice', 'Careful with his hands. The commander needs his hands.', 'دست‌هایش را احتیاط کن. قومندان به دست‌هایش کار دارد.', 3.8],
  spelled: [TAKEN.name, 'You have spelled my name wrong on your list.', 'نام مرا در لست غلط نوشته کرده‌اید.', 3],
  jan: [N, `${TAKEN.name}!`, `${TAKEN.dari}!`, 1.6],
  stay: [TAKEN.name, `Stay down, Arman. Look after my brother. He can even burn water.`, `از جایت نخیز، جان. متوجه برادرم باش. او آب را هم می‌سوزاند.`, 4.6],
  wolf: [N, `${WOLF.name}, no!`, `${WOLF.dari}، نی!`, 1.8],
  sorry: [N, "I couldn't stop them. I'm sorry.", 'ایستادشان کرده نتوانستم. ببخش.', 3],
  why: [
    L,
    `They need him, Arman. He built the telephones and the radio. With ${TAKEN.name} they can listen to the whole country.`,
    `به او ضرورت دارند، جان. تلفون و رادیو را او ساخته. با ${TAKEN.dari} گپ تمام وطن را شنیده می‌توانند.`,
    6,
  ],
  gone: [N, `${WOLF.name} ran after the truck. They shot him, and he ran off into the dark.`, `${WOLF.dari} پشت موتر دوید. زدندش، و در تاریکی گریخت.`, 4.4],
  glasses: [L, "These are his glasses. He can't see a thing without them.", 'این عینک اوست. بی عینک هیچ چیز را دیده نمی‌تواند.', 4],
  back: [N, "Then we'll bring them to him.", 'پس عینکش را برایش می‌بریم.', 3],
} satisfies Record<string, Line>;
/** The night in one line, and then the leap to the next mission. */
export const END: Line = ['', `${TAKEN.name} has been taken. ${WOLF.name} is hurt and gone.`, `${TAKEN.dari} را بردند. ${WOLF.dari} زخمی شد و رفت.`, 4];
export const LATER: Line = ['', 'Eleven nights later', 'یازده شب بعد', 3.6];
/** Each goal: what to do, how, and what Jan Mohsen says when the player does not get on. */
type Goal = [what: Pair, how: Pair, nudge?: Said];
const BRIDGE: Pair = ['Go to the west bridge', 'به پل غربی برو'],
  HOME: Pair = [`Go to ${L}'s house`, `به خانه ${MATE.dari} برو`];
export const GOAL = {
  yard: [
    BRIDGE,
    ['Out through the yard gate', 'از دروازه حویلی بیرون شو'],
    [N, "The gate's open. We have to go now.", 'دروازه باز است. باید همین حالا برویم.'],
  ],
  run: [
    BRIDGE,
    [`${L} lives on the other side of the river`, `${MATE.dari} آن طرف دریا زندگی می‌کند`],
    [N, 'Round the house and down through the fields.', 'از کنار خانه دور بخوریم و از بین زمین‌ها پایین برویم.'],
  ],
  corner: [
    BRIDGE,
    ['The main road is behind these houses', 'سرک عمومی پشت این خانه‌هاست'],
    [N, 'Between the houses, to the road.', 'از بین خانه‌ها، طرف سرک.'],
  ],
  trucks: [
    ['Let the trucks pass', 'بگذار موترها تیر شوند'],
    ['Stay behind the corner', 'پشت کنج بمان'],
    [N, "Get down behind the corner. They mustn't see us.", 'خم شو، پشت کنج. نباید ما را ببینند.'],
  ],
  road: [BRIDGE, ['Cross the road', 'از سرک بگذر'], [N, 'Over the road, then along the river.', 'از سرک بگذریم، بعد کنار دریا.']],
  round: [
    BRIDGE,
    ['Go round behind the big house, to the river', 'از پشت خانه کلان دور بخور، طرف دریا'],
    [N, 'Behind the big house, then down to the river.', 'از پشت خانه کلان، بعد پایین طرف دریا.'],
  ],
  send: [
    [`Send ${WOLF.name} to the bridge`, `${WOLF.dari} را طرف پل روان کن`],
    ['He barks, and the light turns to him', 'او عو می‌زند و چراغ طرفش دور می‌خورد'],
    [N, `The light is on the water. ${WOLF.name} can draw it away.`, `چراغ روی آب است. ${WOLF.dari} می‌تواند آن را دور کند.`],
  ],
  wait: [
    ['Wait until the light turns away', 'بمان تا چراغ دور بخورد'],
    ['Stay down on the bank', 'لب دریا خم بمان'],
  ],
  river: [
    ['Get across the river', 'از دریا بگذر'],
    ['Now! Wade through to the other bank', 'حالا! از بین آب آن طرف برو'],
    [N, 'Through the water, straight across.', 'از بین آب، راست آن طرف.'],
  ],
  bazaar: [
    HOME,
    ['Through the gap between the houses, then left along the bazaar road', 'از بین بازار. از آتش دور باش'],
    [N, `Along the bazaar road. ${L} lives beside the big guest house.`, `سر سرک بازار پیش برویم. ${MATE.dari} پهلوی مهمان‌خانه کلان زندگی می‌کند.`],
  ],
  beam: [
    ['Help Haji Murad', 'حاجی مراد را کمک کن'],
    ['Lift the beam off his leg', 'چوب سقف را از سر پایش بالا کن'],
    ['Haji Murad', 'Here, son! In front of the burning house!', 'اینجا بچیم! پیش خانه‌ای که می‌سوزد!'],
  ],
  lane: [
    HOME,
    ['Turn into the lane beside the big guest house', 'به کوچه پهلوی مهمان‌خانه کلان'],
    [N, 'The lane beside the big guest house.', 'کوچه پهلوی مهمان‌خانه کلان.'],
  ],
  gate: [
    ['Stop the two men at the gate', 'دو نفر پیش دروازه را ایستاد کن'],
    ['They have orders not to shoot, but they hit hard', 'امشب اجازه فیر ندارند، مگر سخت می‌زنند'],
    [N, 'Past the truck on the dark side, then hit them from behind.', 'از پهلوی تاریک موتر تیر شویم. بعد از پشت سر.'],
  ],
} satisfies Record<string, Goal>;
/** The keys, each at the moment it is needed. */
export const TEACH = {
  walk: ['{W}{A}{S}{D} to walk, {Mouse} to look', '{W}{A}{S}{D} راه رفتن، {Mouse} دیدن'],
  run: ['Hold {Shift} to run', '{Shift} را بگیر و بدو'],
  down: ['{C} to crouch', '{C} خم شدن'],
  behind: ['{C} to creep up, then {E} from behind', 'با {C} آهسته نزدیک شو، بعد از پشت {E}'],
  hit: ['{Click} to hit, hold {Q} to guard', '{Click} زدن، {RightClick} را بگیر و دفاع کن'],
} satisfies Record<string, Pair>;
/** What to do better next time. */
export const TIP = {
  trucks: ['Stay behind the corner and keep down until all five trucks are past.', 'پشت کنج خم بمان تا هر پنج موتر تیر شوند.'],
  river: [`Send ${WOLF.name} first. Go into the water when the light has turned away.`, `اول ${WOLF.dari} را روان کن. وقتی چراغ دور خورد، به آب برو.`],
  fire: ['Run in the middle of the road, away from the burning houses.', 'از میان سرک بدو، دور از خانه‌هایی که می‌سوزند.'],
  gate: [
    `Creep up from behind and knock out one man before the other sees you. ${WOLF.name} helps with the second.`,
    `از پشت آهسته نزدیک شو و یکی را پیش از دیدن دیگری بزن. ${WOLF.dari} در دومی کمک می‌کند.`,
  ],
} satisfies Record<string, Pair>;
/** What he is here for. It stands over every goal. */
export const PURPOSE = {
  both: [`Save ${L} and ${TAKEN.name}`],
  mate: [`Get ${L} out`],
} satisfies Record<string, Pair>;
export const NOTE = {
  seen: [
    ['They have seen you', 'تو را دیدند'],
    ['Get behind something, or get down in the dark.', 'پشت چیزی برو، یا در تاریکی خم شو.'],
  ],
  hot: [
    ['Too hot', 'بسیار گرم است'],
    ['Go round the fire.', 'از دور آتش برو.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const LABEL = {
  yard: ['The gate', 'دروازه'],
  bridge: ['To the west bridge', 'طرف پل غربی'],
  corner: ['Behind the corner', 'پشت کنج'],
  way: [`To ${L}'s house`, `طرف خانه ${MATE.dari}`],
  haji: ['Haji Murad', 'حاجی مراد'],
  home: [`${L}'s house`, `خانه ${MATE.dari}`],
  lane: ['The lane'],
  far: ['Other bank', 'آن طرف دریا'],
  send: [`Send ${WOLF.name}`, `${WOLF.dari} را روان کن`],
  lift: ['Lift the beam', 'چوب را بالا کن'],
  knock: ['Knock him out', 'بی‌هوشش کن'],
  eyes: ['Somebody sees something', 'کسی چیزی می‌بیند'],
} satisfies Record<string, Pair>;
