import type { Pair } from '../../../../core/read';
import { MATE, TAKEN, THEM } from '../../words';
/** What is shown on the night they came; what is spoken stands in script.ts. English and Dari say the same. */
const L = MATE.name;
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
  `${THEM.Group} wants to rule the whole country. Tonight it takes Bamyan. Arman must reach ${L}'s house before the soldiers take ${L}'s brother ${TAKEN.name}.`,
  `${MATE.dari} و برادرش ${TAKEN.dari} در خطر استند. جان باید پیش از آن که عسکرها ${TAKEN.dari} را ببرند، به خانه‌شان برسد.`,
];
/** Each goal: what to do, and how. */
type Goal = [what: Pair, how: Pair];
const BRIDGE: Pair = ['Go to the west bridge', 'به پل غربی برو'],
  HOME: Pair = [`Go to ${L}'s house`, `به خانه ${MATE.dari} برو`];
export const GOAL = {
  yard: [BRIDGE, ['Out through the yard gate', 'از دروازه حویلی بیرون شو']],
  run: [BRIDGE, [`${L} lives on the other side of the river`, `${MATE.dari} آن طرف دریا زندگی می‌کند`]],
  corner: [BRIDGE, ['The main road is behind these houses', 'سرک عمومی پشت این خانه‌هاست']],
  trucks: [
    ['Let the trucks pass', 'بگذار موترها تیر شوند'],
    ['Stay behind the corner', 'پشت کنج بمان'],
  ],
  road: [BRIDGE, ['Cross the road', 'از سرک بگذر']],
  round: [BRIDGE, ['Go round behind the big house, to the river', 'از پشت خانه کلان دور بخور، طرف دریا']],
  send: [
    [`Send ${WOLF.name} to the bridge`, `${WOLF.dari} را طرف پل روان کن`],
    ['He barks, and the light turns to him', 'او عو می‌زند و چراغ طرفش دور می‌خورد'],
  ],
  wait: [
    ['Wait until the light turns away', 'بمان تا چراغ دور بخورد'],
    ['Stay down on the bank', 'لب دریا خم بمان'],
  ],
  river: [
    ['Get across the river', 'از دریا بگذر'],
    ['Now! Wade through to the other bank', 'حالا! از بین آب آن طرف برو'],
  ],
  bazaar: [HOME, ['Through the gap between the houses, then left along the bazaar road', 'از بین بازار. از آتش دور باش']],
  beam: [
    ['Help Haji Murad', 'حاجی مراد را کمک کن'],
    ['Lift the beam off his leg', 'چوب سقف را از سر پایش بالا کن'],
  ],
  lane: [HOME, ['Turn into the lane beside the big guest house', 'به کوچه پهلوی مهمان‌خانه کلان']],
  gate: [
    ['Stop the two men at the gate', 'دو نفر پیش دروازه را ایستاد کن'],
    ['They have orders not to shoot, but they hit hard', 'امشب اجازه فیر ندارند، مگر سخت می‌زنند'],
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
