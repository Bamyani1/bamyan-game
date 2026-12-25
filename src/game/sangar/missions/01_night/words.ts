import type { Pair } from '../../../../core/read';
import { MATE, N, TAKEN, THEM, type Line } from '../../words';
/** All that is spoken and shown on the night they came. English and Dari say the same. */
const L = MATE.name, LP = `${L} (phone)`;
export const WOLF = { name: 'Gorgak', dari: 'گرگک' };
export const MISSION: { title: string; dari: string; sub: Pair } = { title: 'The Night They Came', dari: 'شبی که آمدند', sub: [`Past midnight. ${THEM.group[0].toUpperCase()}${THEM.group.slice(1)} is in the valley`, `شب از نیم گذشته. ${THEM.dari} به دره رسیده`] };
export const HINT: Pair = [`${L} calls after midnight: ${THEM.group} is at his gate.`, `${MATE.dari} بعد از نیم‌شب زنگ می‌زند: ${THEM.dari} پیش دروازه‌اش است.`];
/** On the telephone, while he runs. */
export const CALL = [
  [LP, `Jan! Wake up. ${THEM.group[0].toUpperCase()}${THEM.group.slice(1)} is in the town. They are at our gate!`, `جان! بیدار شو. ${THEM.dari} به شهر آمده. پیش دروازه ما استند!`, 4.6],
  [N, 'At your gate? Why yours?', 'پیش دروازه شما؟ چرا از شما؟', 2.4],
  [LP, `They want my brother. They are calling ${TAKEN.name}'s name. Come quick, J`, `برادرم را می‌خواهند. نام ${TAKEN.dari} را صدا می‌کنند. زود بیا، ج`, 4.4],
] satisfies Line[];
export const DEAD: Line = [N, `${L}? ${L}!`, `${MATE.dari}؟ ${MATE.dari}!`, 2.2];
/** Who they are, before anything happens to them. */
export const WHO = [
  [N, `${L} and his brother ${TAKEN.name} live by the bus station. Come, ${WOLF.name}.`, `${MATE.dari} و برادرش ${TAKEN.dari} پهلوی ترمینل زندگی می‌کنند. بیا، ${WOLF.dari}.`, 4.4],
  [N, `${TAKEN.name} built the telephones of this whole country. What do they want from him?`, `${TAKEN.dari} تیلفون‌های تمام این وطن را ساخته. از او چی می‌خواهند؟`, 4.8],
] satisfies Line[];
export const FLEE = {
  caves: ['A neighbour', 'Not that way, son! To the caves, everybody to the caves!', 'آن طرف نرو بچیم! طرف مغاره‌ها، همه طرف مغاره‌ها!', 3.8],
  friend: [N, `${L} is down there.`, `${MATE.dari} آنجاست.`, 2.2],
} satisfies Record<string, Line>;
export const TRUCKS = {
  growl: [N, `What is it, ${WOLF.name}?`, `چی شده، ${WOLF.dari}؟`, 2],
  many: [N, 'Five trucks. They all go to the bazaar.', 'پنج موتر. همه طرف بازار می‌روند.', 2.8],
  now: [N, 'They are past. Now!', 'تیر شدند. حالا!', 2],
} satisfies Record<string, Line>;
export const RIVER = {
  bridge: [N, 'Guards on the bridge, and a light. We must go through the water.', 'سر پل پیره‌دار است، و یک چراغ. باید از بین آب برویم.', 3.4],
  go: [N, `Go, ${WOLF.name}. Make some noise.`, `برو ${WOLF.dari}. سروصدا کن.`, 2.4],
  dog: ['A guard', 'There! Something moved. Ah. A dog.', 'آنجا! چیزی شور خورد. ها، سگ است.', 3.2],
  brave: [N, 'He called you a dog. We will talk to him about that later.', 'تو را سگ گفت. پسان همرایش گپ می‌زنیم.', 3.4],
} satisfies Record<string, Line>;
export const FIRE = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', 'آب! قالین را بگذار، آب بیار!', 3],
  help: ['Haji Murad', 'Here! My leg is under the beam.', 'اینجا! پایم زیر دستک مانده.', 3],
  up: ['Haji Murad', 'Forty years I have said this roof must be repaired.', 'چهل سال است می‌گویم این بام ترمیم کار دارد.', 3.8],
  list: ['Haji Murad', `They did not ask for money. They want ${TAKEN.name}, the telephone engineer. They want him alive.`, `پیسه نخواستند. ${TAKEN.dari} را می‌خواهند، انجنیر تیلفون را. زنده می‌خواهندش.`, 5],
  thanks: [N, 'To the caves, Haji. Can you walk?', 'طرف مغاره‌ها برو، حاجی. رفته می‌توانی؟', 2.6],
  run: ['Haji Murad', 'Tonight I can run.', 'امشب دویده هم می‌توانم.', 2.2],
} satisfies Record<string, Line>;
export const GATE = {
  order: ['A guard', 'The commander said no shooting near the engineer. He wants him without a scratch.', 'قومندان گفت نزدیک انجنیر فیر نکنید. او را بی یک خراش می‌خواهد.', 4.6],
  tired: ['Second guard', 'And who pays for my shoes? I walked through a river.', 'و پول بوت مرا کی می‌دهد؟ از بین دریا تیر شدم.', 3.8],
  who: ['A guard', 'Hey! Who is there? No shooting! Use your hands!', 'های! کی است؟ فیر نکن! با دست بگیرش!', 2.8],
  dog: ['Second guard', 'Get it off me!', 'از من دورش کن!', 2],
} satisfies Record<string, Line>;
export const TAKE = {
  hands: ['A voice', 'Careful with his hands. The commander needs his hands.', 'دست‌هایش را احتیاط کن. قومندان به دست‌هایش کار دارد.', 3.8],
  spelled: [TAKEN.name, 'You have spelled my name wrong on your list.', 'نام مرا در لست غلط نوشته کرده‌اید.', 3],
  jan: [N, `${TAKEN.name}!`, `${TAKEN.dari}!`, 1.6],
  stay: [TAKEN.name, `Stay down, Jan. Look after my brother. He burns even water.`, `از جایت نخیز، جان. متوجه برادرم باش. او آب را هم می‌سوزاند.`, 4.6],
  wolf: [N, `${WOLF.name}, no!`, `${WOLF.dari}، نی!`, 1.8],
  sorry: [N, 'I could not hold them. I am sorry.', 'نتوانستم مانع‌شان شوم. ببخش.', 3],
  why: [L, `They need him, Jan. He built the telephones and the radio. With ${TAKEN.name} they can hear the whole country.`, `به او ضرورت دارند، جان. تیلفون و رادیو را او ساخته. با ${TAKEN.dari} گپ تمام وطن را شنیده می‌توانند.`, 6],
  gone: [N, `${WOLF.name} ran after the truck. They shot him, and he ran off into the dark.`, `${WOLF.dari} پشت موتر دوید. زدندش، و در تاریکی گریخت.`, 4.4],
  glasses: [L, 'These are his glasses. He cannot see a thing without them.', 'این عینک اوست. بی عینک هیچ چیز را دیده نمی‌تواند.', 4],
  back: [N, 'Then we will bring them to him.', 'پس عینکش را برایش می‌بریم.', 3],
} satisfies Record<string, Line>;
/** The night in one line, and then the leap to the next mission. */
export const END: Line = ['', `${TAKEN.name} is taken. ${WOLF.name} is hurt and gone.`, `${TAKEN.dari} را بردند. ${WOLF.dari} زخمی شد و رفت.`, 4];
export const LATER: Line = ['', 'Eleven nights later', 'یازده شب بعد', 3.6];
export const GOAL = {
  yard: [['Go to the west bridge', 'به پل غربی برو'], ['W A S D to move, mouse to look. The gate is in front of you', 'با {W}{A}{S}{D} برو، با ماوس ببین. دروازه پیش رویت است']],
  run: [['Go to the west bridge', 'به پل غربی برو'], ['Hold Shift to run', '{Shift} را محکم بگیر و بدو']],
  corner: [['Go to the west bridge', 'به پل غربی برو'], ['The main road is behind these houses', 'سرک عمومی پشت این خانه‌هاست']],
  trucks: [['Let the trucks pass', 'بگذار موترها تیر شوند'], ['Stay behind the corner. C to get down', 'پشت کنج بمان. با {C} خم شو']],
  road: [['Go to the west bridge', 'به پل غربی برو'], ['Cross the road', 'از سرک بگذر']],
  send: [[`Send ${WOLF.name} to the bridge`, `${WOLF.dari} را طرف پل روان کن`], ['Press E. He barks, and the light turns to him', '{E} را بزن. او عو می‌زند و چراغ طرفش دور می‌خورد']],
  wait: [['Wait for his bark', 'منتظر عوعو او باش'], ['Stay low until the light turns away', 'تا دور خوردن چراغ خم بمان']],
  river: [['Get across the river', 'از دریا بگذر'], ['Now! Wade through to the other bank', 'حالا! از بین آب آن طرف برو']],
  bazaar: [[`Go to ${L}'s house`, `به خانه ${MATE.dari} برو`], ['Through the bazaar. Keep away from the flames', 'از بین بازار. از آتش دور باش']],
  beam: [['Help Haji Murad', 'حاجی مراد را کمک کن'], ['Go to him and press E to lift the beam', 'پیشش برو و با {E} دستک را بالا کن']],
  gate: [['Stop the two men at the gate', 'دو نفر پیش دروازه را ایستاد کن'], ['C to creep, E from behind. Left click hits, right click guards', 'با {C} آهسته برو، از پشت {E}. {Click} می‌زند، {RightClick} دفاع می‌کند']],
} satisfies Record<string, [Pair, Pair]>;
export const NOTE = {
  seen: [['They have seen you', 'تو را دیدند'], ['Get behind something, or get down in the dark.', 'پشت چیزی برو، یا در تاریکی خم شو.']],
  hot: [['Too hot', 'بسیار گرم است'], ['Go round the fire.', 'از دور آتش برو.']],
} satisfies Record<string, [Pair, Pair]>;
export const LABEL = {
  yard: ['The gate', 'دروازه'], bridge: ['To the west bridge', 'طرف پل غربی'], corner: ['Behind the corner', 'پشت کنج'], way: [`To ${L}'s house`, `طرف خانه ${MATE.dari}`], haji: ['Haji Murad', 'حاجی مراد'], home: [`${L}'s house`, `خانه ${MATE.dari}`], far: ['Other bank', 'آن طرف دریا'], send: [`Send ${WOLF.name}`, `${WOLF.dari} را روان کن`], lift: ['Lift the beam', 'دستک را بالا کن'], knock: ['Knock him out', 'بی‌هوشش کن'], eyes: ['Somebody sees something', 'کسی چیزی می‌بیند'],
} satisfies Record<string, Pair>;
