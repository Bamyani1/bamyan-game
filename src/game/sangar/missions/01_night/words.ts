import { MATE, N, TAKEN, THEM, type Line } from '../../words';
/** All that is spoken and shown on the night they came. English and Dari say the same. */
export type Pair = [en: string, fa: string];
/** What the screen can show today: one language in goals and notices. When it takes both, this gives back the pair. */
export const W = (p: Pair) => p[0];
const L = MATE.name, LP = `${L} (phone)`;
export const WOLF = { name: 'Gorgak', dari: 'گرگک' };
export const MISSION = { title: 'The Night They Came', dari: 'شبی که آمدند', sub: `Two in the morning. ${THEM.group[0].toUpperCase()}${THEM.group.slice(1)} is in the valley.` };
export const HINT = [`${L} calls at two in the morning. They are at his gate.`, `${MATE.dari} ساعت دو شب زنگ می‌زند. پیش دروازه‌اش ایستاده‌اند.`] as const;
/** On the telephone, while he runs. */
export const CALL = [
  [LP, 'Jan! Wake up. Trucks, everywhere. They are at our gate.', 'جان! بیدار شو. همه جا موتر است. پیش دروازهٔ ما هستند.', 4.2],
  [N, 'Who is at your gate?', 'کی پیش دروازهٔ تان است؟', 2.2],
  [LP, `They have a list. They are calling ${TAKEN.name}'s name. Come, Jan, come qu`, `یک لست دارند. نام ${TAKEN.dari} را می‌خوانند. بیا جان، زود`, 4.6],
] satisfies Line[];
export const DEAD: Line = [N, `${L}? ${L}!`, `${MATE.dari}؟ ${MATE.dari}!`, 2.2];
export const FLEE = {
  caves: ['A neighbour', 'Not that way, son! To the caves, everybody to the caves!', 'آن طرف نرو بچیم! طرف مغاره‌ها، همه طرف مغاره‌ها!', 3.8],
  friend: [N, `${L} is down there.`, `${MATE.dari} آنجاست.`, 2.2],
} satisfies Record<string, Line>;
export const TRUCKS = {
  growl: [N, `What is it, ${WOLF.name}?`, `چی شده، ${WOLF.dari}؟`, 2],
  many: [N, 'Five. And more behind them.', 'پنج تا. و پشت سرشان باز هم.', 2.6],
} satisfies Record<string, Line>;
export const RIVER = {
  bridge: [N, 'They are on the bridge. Then we get our feet wet.', 'سر پل ایستاده‌اند. پس از بین آب می‌رویم.', 3.4],
  go: [N, `Go, ${WOLF.name}. Make some noise.`, `برو ${WOLF.dari}. سروصدا کن.`, 2.4],
  dog: ['A guard', 'There! Something moved. Ah. A dog.', 'آنجا! چیزی شور خورد. ها، سگ است.', 3.2],
  brave: [N, 'He called you a dog. We will talk to him about that later.', 'تو را سگ گفت. پسان همرایش گپ می‌زنیم.', 3.4],
} satisfies Record<string, Line>;
export const FIRE = {
  water: ['A shopkeeper', 'Water! Leave the carpets, bring water!', 'آب! قالین را بگذار، آب بیار!', 3],
  help: ['Haji Murad', 'Here! My leg is under the beam.', 'اینجا! پایم زیر دستک مانده.', 3],
  up: ['Haji Murad', 'Forty years I have said this roof must be repaired.', 'چهل سال است می‌گویم این بام ترمیم کار دارد.', 3.8],
  list: ['Haji Murad', `They did not ask for money. They read one name from a paper: ${TAKEN.name}, the telephone engineer.`, `پیسه نخواستند. از روی کاغذ یک نام خواندند: ${TAKEN.dari}، انجنیر تیلفون.`, 5.4],
  thanks: [N, 'To the caves, Haji. Can you walk?', 'طرف مغاره‌ها برو، حاجی. رفته می‌توانی؟', 2.6],
  run: ['Haji Murad', 'Tonight I can run.', 'امشب دویده هم می‌توانم.', 2.2],
} satisfies Record<string, Line>;
export const GATE = {
  order: ['A guard', 'The commander said no shooting near the engineer. If he has one scratch, we pay for it.', 'قومندان گفت نزدیک انجنیر فیر نکنید. اگر یک خراش بردارد، ما جواب می‌دهیم.', 5.4],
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
  where: [L, 'Where did they take him?', 'کجا بردندش؟', 2.4],
  north: [N, 'I could not hold them. I am sorry.', 'نتوانستم مانع‌شان شوم. ببخش.', 3],
  glasses: [L, 'These are his glasses. He cannot see a thing without them.', 'این عینک اوست. بی عینک هیچ چیز را دیده نمی‌تواند.', 4],
  back: [N, 'Then we will bring them to him.', 'پس عینکش را برایش می‌بریم.', 3],
} satisfies Record<string, Line>;
export const LATER: Line = ['', 'Eleven nights later', 'یازده شب بعد', 3.6];
export const GOAL = {
  run: [[`Run to ${L}'s house`, `به خانهٔ ${MATE.dari} بدو`], ['W A S D to move, mouse to look. Hold Shift to run', 'با W A S D برو، با ماوس ببین. برای دویدن Shift را محکم بگیر']],
  road: [['Get across the road', 'از سرک تیر شو'], ['C to get down. Headlights see you far, but not behind a wall or lying low in the dark', 'با C پایین شو. چراغ موتر از دور می‌بیند، مگر پشت دیوار یا پایین در تاریکی']],
  river: [['Wade through the river', 'از بین دریا بگذر'], ['The light sweeps the water. Go when it turns away, or send Gorgak to bark', 'چراغ روی آب می‌گردد. وقتی دور خورد برو، یا گرگک را روان کن که عو بزند']],
  bazaar: [['Through the bazaar', 'از بین بازار'], ['Keep away from the flames', 'از شعله‌ها دور باش']],
  beam: [['Lift the beam', 'دستک را بالا کن'], ['Go to him and press E', 'پیشش برو و E را بزن']],
  gate: [['Get to the gate', 'خود را به دروازه برسان'], ['Two men. C to creep, E from behind. If they turn round: left click hits, right click guards', 'دو نفر. با C آهسته برو، از پشت E را بزن. اگر روی گشتاندند: کلیک چپ می‌زند، کلیک راست دفاع می‌کند']],
} satisfies Record<string, [Pair, Pair]>;
export const NOTE = {
  bark: [[WOLF.name, WOLF.dari], ['E on the bank: he runs up the river and barks. The light turns to him.', 'لب دریا E را بزن: او بالا می‌دود و عو می‌زند. چراغ طرف او دور می‌خورد.']],
  seen: [['They have seen you', 'تو را دیدند'], ['Get behind something, or get down in the dark.', 'پشت چیزی برو، یا در تاریکی پایین شو.']],
  hot: [['Too hot', 'بسیار گرم است'], ['Go round the fire.', 'از دور آتش برو.']],
} satisfies Record<string, [Pair, Pair]>;
export const LABEL = {
  fields: ['The fields', 'زمین‌ها'], home: [`${L}'s house`, `خانهٔ ${MATE.dari}`], far: ['Other bank', 'آن طرف دریا'], send: [`Send ${WOLF.name}`, `${WOLF.dari} را روان کن`], lift: ['Lift the beam', 'دستک را بالا کن'], knock: ['Knock him out', 'بی‌هوشش کن'], eyes: ['Somebody sees something', 'کسی چیزی می‌بیند'], road: ['Across the road', 'آن طرف سرک'],
} satisfies Record<string, Pair>;
