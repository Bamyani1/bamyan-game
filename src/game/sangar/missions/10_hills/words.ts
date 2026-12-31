import { digits, type Pair } from '../../../../core/read';
import type { Words } from '../../pieces/clock';
import { B, HERO, K, LEADS, MATE, THEM } from '../../words';
/** All that is spoken and shown in Three Hills. Who leads is chosen by the player: ME and PAL stand for him and his friend. */
export const ME = '@me',
  PAL = '@pal',
  SABUR = 'Sabur',
  NABI = 'Nabi',
  G = THEM.one,
  SPEAKER = `${B}, by loudspeaker`,
  WIRE = 'A voice on the telephone';
export const names = (hero?: string): [me: string, pal: string, palFa: string] =>
  hero === 'latif' ? [HERO, LEADS.jan[0], LEADS.jan[1]] : [HERO, MATE.name, MATE.dari];
export type Said = readonly [who: string, en: string, fa?: string];
export type HillId = 'view' | 'lib' | 'yurt';
const n = (k: number | string) => digits(k),
  few = (k: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][k] ?? String(k);

export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Three Hills',
  dari: 'سه تپه',
  sub: ['Three guns point at the cliff. Silence them before sunrise.', 'سه توپ طرف کوه است. پیش از آفتاب‌برآمد خاموش‌شان کن.'],
  why: [
    'The explosives are harmless. But three guns still point at the cliff. If Jawad sees us, he will fire them at sunrise.',
    'بارودها دیگر کار نمی‌کند. مگر سه توپ هنوز طرف کوه است، و اگر ما را ببیند، در آفتاب‌برآمد فیر می‌کند.',
  ],
};
export const HINT: Pair = [
  'Three guns on three hills point at the cliff. Take their firing pins before the sun comes up.',
  'سه توپ سر سه تپه طرف کوه است. پیش از آفتاب‌برآمد سوزن هر سه را بکش.',
];
export const HILL: Record<HillId, Pair> = { view: ['Viewpoint', 'تپه دیدگاه'], lib: ['Library edge', 'لب کتابخانه'], yurt: ['Yurt Hill', 'تپه خرگاه'] };

export const TALK = {
  where: [
    PAL,
    'Three guns on three hills: the viewpoint, the edge near the library, and Yurt Hill. All three point at this cliff.',
    'سه توپ سر سه تپه است: تپه دیدگاه، لب کتابخانه و تپه خرگاه. هر سه طرف همین کوه است.',
  ],
  pin: [
    ME,
    "A gun can't fire without its firing pin. It's as long as a finger. We'll take all three pins, and from a distance the guns will still look ready.",
    'توپ بی سوزن فیر کرده نمی‌تواند. سوزنش یک انگشت است. هر سه سوزن را می‌کشیم، و توپ‌ها از دور هنوز جور معلوم می‌شوند.',
  ],
  call: [
    K,
    "Listen. I can hear them on my telephone. Every half hour each crew calls Jawad and says: all quiet. If one crew doesn't call, he'll wake the others.",
    'گوش کنید. مه در تیلفون خود می‌شنوم. هر نیم ساعت نفرهای هر توپ به قادر زنگ می‌زنند و می‌گویند: خیریت است. اگر یکی زنگ نزند، او دیگرها را بیدار می‌کند.',
  ],
  voice: [
    K,
    "I can make the call for one crew. Only for one. If the same old voice calls twice, he'll know.",
    'مه به جای یک توپ گپ زده می‌توانم. فقط یکی. اگر همین آواز پیر دو بار بیاید، می‌فهمد.',
  ],
  sabur: [
    SABUR,
    'I drove their truck because I had to. Tonight Nabi and I walk with you because we want to.',
    'لاری آن‌ها را از مجبوری می‌راندم. امشب به خوشی خود همراه شما می‌روم.',
  ],
  map: [PAL, 'Here is the map. You decide.', 'این هم نقشه. تو فیصله کن.'],
} satisfies Record<string, Said>;

/** The drawn map. */
export const MAP = {
  title: ['The plan for tonight', 'نقشه امشب'],
  choose: ['Choose', 'انتخاب'],
  take: ['Take this', 'همین'],
  again: ['Start again', 'از سر'],
  go: ['Go', 'برویم'],
  how: ['How do we do it?', 'چطور کنیم؟'],
  first: ['Which hill first?', 'اول کدام تپه؟'],
  second: ['And then?', 'باز کدام؟'],
  mine: ['All three at the same time. Which hill do you take?', 'هر سه در یک وقت. تو کدام تپه را می‌گیری؟'],
  ready: ['Is this the plan?', 'همین طور کنیم؟'],
  cliff: ['The cliff', 'کوه'],
  here: ['You', 'تو'],
  sun: ['Sunrise', 'آفتاب‌برآمد'],
  one: [
    ['One after the other', 'یکی پشت دیگر'],
    ['We all go together, quietly. Kaka makes the call for one crew.', 'همه با هم و آرام می‌رویم. کاکا به جای یک توپ گپ می‌زند.'],
  ],
  all: [
    ['All three at once', 'هر سه در یک وقت'],
    [
      'We cut the telephone lines and strike in three groups. It is faster, but at 4:30 Jawad will know, and he will send more men.',
      'سیم‌های تیلفون را می‌بریم و در سه گروپ می‌زنیم. زودتر خلاص می‌شود، مگر ساعت ۴:۳۰ قادر خبر می‌شود و نفر زیادتر روان می‌کند.',
    ],
  ],
  calls: (a: string, b: string): Pair => [`Calls at ${a} and ${b}`, `ساعت ${n(a)} و ${n(b)} زنگ می‌زند`],
  walk: (k: number): Pair => [`${k} min`, `${n(k)} دقیقه`],
  arrive: (t: string): Pair => [`You get there at ${t}`, `ساعت ${n(t)} می‌رسی`],
  kaka: (t: string): Pair => [`Kaka calls for them at ${t}`, `ساعت ${n(t)} کاکا به جای‌شان گپ می‌زند`],
  wait: (t: string): Pair => [`Let them call at ${t}, then strike`, `بگذار ساعت ${n(t)} زنگ بزنند، باز بگیر`],
  missed: (t: string): Pair => [`At ${t} they do not call, and Jawad knows`, `ساعت ${n(t)} قادر می‌فهمد که زنگ نزدند`],
  asleep: ['They know nothing yet: 4 men', 'هنوز خبر ندارند: ۴ نفر'],
  awake: ['They are awake and waiting for you: 6 men', 'بیدار استند و منتظر تو: ۶ نفر'],
  cut: ['Lines cut, you strike at 4:16', 'سیم‌ها بریده، ساعت ۴:۱۶ می‌زنی'],
  group: (who: Pair): Pair => [`${who[0]} and two neighbours`, `${who[1]} و دو همسایه`],
  good: ['A good plan. Jawad will only notice when you are on the last hill.', 'نقشه خوب است. قادر وقتی خبر می‌شود که سر تپه آخر استی.'],
  late: ['It can be done, but the last crew will be awake.', 'می‌شود، مگر نفرهای توپ آخر بیدار می‌باشند.'],
  loud: ['Fast, but more men will come to Yurt Hill at the end.', 'زود می‌شود، مگر در آخر نفر زیادتر به تپه خرگاه می‌آید.'],
  advice: [
    K,
    "If you ask me: first the viewpoint, then the library edge. Then you'll be on Yurt Hill before anybody misses them.",
    'اگر از مه پرسان می‌کنی: اول تپه دیدگاه، باز لب کتابخانه. باز پیش از آن که کسی خبر شود، سر تپه خرگاه استی.',
  ],
} as const;

/** The small clock on the right. */
export const CLOCK: Words & { pins: Pair } = {
  now: ['Now', 'حالا'],
  sun: ['Sunrise', 'آفتاب‌برآمد'],
  pins: ['Firing pins', 'سوزن‌ها'],
  calls: (t, m) => (m > 10 ? [`calls at ${t}`, `${n(t)} زنگ می‌زند`] : [`calls in ${m} min`, `${n(m)} دقیقه بعد زنگ می‌زند`]),
  silent: ['taken', 'گرفته شد'],
  kaka: ['Kaka calls', 'کاکا گپ می‌زند'],
  missed: ['Jawad knows', 'قادر فهمید'],
  awake: ['awake', 'بیدار'],
  cut: ['line cut', 'سیم بریده'],
};

export const WAY = {
  share: [PAL, "Your gun's empty. Here, take some of my bullets.", 'تفنگت خالی شد. بگیر، این مرمی‌ها از مه.'],
  first: [PAL, 'From here we go quietly. A shot can be heard on all three hills.', 'از اینجا به بعد آرام می‌رویم. آواز فیر سر هر سه تپه می‌رود.'],
  wait: (t: string): Said => [
    PAL,
    `They call at ${t}. If we take them after the call, nobody will miss them for half an hour.`,
    `ساعت ${n(t)} زنگ می‌زنند. اگر بعد از زنگ بگیریم‌شان، نیم ساعت هیچ‌کس خبر نمی‌شود.`,
  ],
  now: [PAL, "They've called. Now we have half an hour.", 'زنگ زد. حالا نیم ساعت وقت داریم.'],
  allQuiet: {
    view: [G, 'Viewpoint here. All quiet.', 'از تپه دیدگاه گپ می‌زنم. خیریت است.'],
    lib: [G, 'Library edge here. All quiet.', 'از لب کتابخانه گپ می‌زنم. خیریت است.'],
    yurt: [G, 'Yurt Hill here. All quiet.', 'از تپه خرگاه گپ می‌زنم. خیریت است.'],
  },
  kaka: {
    view: [K, 'Viewpoint here. All quiet.', 'از تپه دیدگاه گپ می‌زنم. خیریت است.'],
    lib: [K, 'Library edge here. All quiet.', 'از لب کتابخانه گپ می‌زنم. خیریت است.'],
    yurt: [K, 'Yurt Hill here. All quiet.', 'از تپه خرگاه گپ می‌زنم. خیریت است.'],
  },
  kakaAfter: [K, "He believed me. But I can't do that again.", 'باور کرد. مگر دیگر این کار را کرده نمی‌توانم.'],
  missed: (h: Pair): Said => [
    K,
    `Jawad is shouting: "${h[0]}, why don't you call?" Now the others are waking up.`,
    `قادر چیغ می‌زند: «${h[1]}، چرا زنگ نمی‌زنید؟» حالا دیگرها بیدار می‌شوند.`,
  ],
  heard: [K, 'They heard your shots down in the town. The others are awake now.', 'آواز فیرتان تا شهر آمد. حالا دیگرها بیدار استند.'],
  seen: [G, "Who's there? Up! All of you!", 'کی است؟ بخیزید! همه!'],
  held: [PAL, 'One less.', 'یکی کم شد.'],
  cover: [PAL, "We'll wait at that wall. If they see you, we'll shoot.", 'ما پشت همان دیوار استیم. اگر دیدندت، ما فیر می‌کنیم.'],
  empty: [PAL, 'Nobody left. To the gun!', 'کسی نماند. پیش توپ!'],
} satisfies Record<string, Said | ((...a: never[]) => Said) | Record<HillId, Said>>;

export const PIN = {
  one: [ME, 'As long as a finger. Without it, this gun is just iron.', 'به اندازه یک انگشت. بی این، توپ فقط آهن است.'],
  two: [ME, 'The second one. Close it up again, so it looks ready.', 'این دوم. پس بسته‌اش کن که جور معلوم شود.'],
  three: [ME, 'Three. Now he can shout as loud as he wants.', 'سه. حالا هر قدر که می‌خواهد چیغ بزند.'],
} satisfies Record<string, Said>;

export const GROUPS = {
  go: [
    PAL,
    'Nabi and I will take the other two hills. At 4:16 we cut the lines, and we all strike together.',
    'مه و نبی دو تپه دیگر را می‌گیریم. ساعت ۴:۱۶ سیم‌ها را می‌بریم، و همه با هم می‌زنیم.',
  ],
  done: (h: Pair): Said => [NABI, `${h[0]} is ours. I've got the pin.`, `${h[1]} از ما شد. سوزن پیش مه است.`],
  help: (h: Pair): Said => [PAL, `We're at ${h[0]}. They've woken up! Come and help us!`, `ما پیش ${h[1]} استیم. بیدار شدند! بیایید، کمک کنید!`],
} satisfies Record<string, Said | ((...a: never[]) => Said)>;

export const THIRD = {
  asleep: [
    PAL,
    "The last one, and they know nothing. Show us a good place, and we'll go there.",
    'این آخرش است، و خبر ندارند. یک جای خوب نشان بده، ما آنجا می‌رویم.',
  ],
  awake: [PAL, "They're awake. They're behind the sandbags, looking for us.", 'بیدار استند. پشت بوجی‌های ریگ استند و ما را می‌پالند.'],
  ring: [WIRE, "Why is nobody calling me? Get up, all of you! They're on the hills!", 'چرا هیچ‌کس زنگ نمی‌زند؟ همه‌تان بخیزید! سر تپه‌ها آمده‌اند!'],
  fight: [PAL, 'Now they know. Get behind something!', 'حالا خبر شدند. پشت چیزی شو!'],
  won: [PAL, 'That was the last crew.', 'همین آخرش بود.'],
} satisfies Record<string, Said>;

export const HOLD = {
  come: [
    K,
    "He knows now. He's sending men with new firing pins, in a gun truck. There's only one road, and it goes up Yurt Hill.",
    'حالا خبر شد. نفر روان می‌کند، با سوزن‌های نو و یک موتر ماشیندار. فقط یک راه است، و آن هم سر تپه خرگاه می‌رود.',
  ],
  until: [
    ME,
    "Then we'll hold Yurt Hill until the sun is up. In daylight the whole valley will see him.",
    'پس تپه خرگاه را تا آفتاب‌برآمد نگاه می‌کنیم. در روشنی تمام دره او را می‌بیند.',
  ],
  light: [
    PAL,
    "Their searchlight works. Turn it to where they'll come from. Nobody shoots straight with that in his eyes.",
    'چراغ کلان‌شان کار می‌کند. طرفی دورش بده که از آنجا می‌آیند. کسی که روشنی در چشمش باشد، خوب نشان گرفته نمی‌تواند.',
  ],
  place: [
    PAL,
    'They can come from two sides: the road and the yurts. Where do you want two of us, and where one?',
    'از دو طرف آمده می‌توانند: از سرک و از بین خرگاه‌ها. دو نفر ما کجا باشند و یک نفر کجا؟',
  ],
  other: [SABUR, "Then I'll take the other side.", 'پس مه آن طرف را می‌گیرم.'],
  east: [SABUR, 'I see them! Between the yurts!', 'دیدم‌شان! از بین خرگاه‌ها می‌آیند!'],
  pause: [PAL, "They're falling back. Load your gun. There's more in the boxes.", 'پس می‌روند. تفنگت را پر کن. در صندوق‌ها مرمی است.'],
  south: [K, 'Here come the rest, up the road, with the gun truck!', 'حالا باقی‌شان، همراه موتر. از سرک بالا می‌آیند، از طرف خانه‌ها.'],
  truck: [
    PAL,
    'The truck! Stay down until the gunner stands up to reload.',
    'موتر آمد! وقتی فیر می‌کند، پشت بوجی‌ها باش. وقتی نفرش برای پر کردن بلند شد، بزنش.',
  ],
  burnt: [SABUR, 'The truck is finished!', 'کار موتر خلاص شد!'],
  over: [PAL, "They're running! They've left the firing pins behind!", 'می‌گریزند! سوزن‌ها را می‌مانند و می‌گریزند!'],
} satisfies Record<string, Said>;

/** The first time one of them shoots, or his glass glints. */
export const FIRST = {
  gunner: [PAL, 'Machine gunner! Go round him! He turns slowly, and a new belt takes him long.'],
  sharp: [PAL, 'Sharpshooter! When his glass glints, move! Up close he is slow.'],
} satisfies Record<string, Said>;

export const DAWN = {
  qader: [SPEAKER, 'People of Bamyan! I warned you. Look at your cliff for the last time.', 'مردم بامیان! گفته بودم. صخره‌تان را بار آخر ببینید.'],
  fire: [SPEAKER, 'The explosives, the guns, everything: now!', 'هر سه توپ: فیر!'],
  again: [SPEAKER, 'Now, I said! Why is nothing happening?', 'فیر کنید! چرا هیچ‌کس فیر نمی‌کند؟'],
  sun: [ME, 'Good morning, Bamyan.', 'صبح به خیر، بامیان.'],
  pins: [PAL, 'Three small pieces of iron. My mother has bigger needles.', 'سه پارچه آهن خورد. سوزن‌های مادرم کلان‌تر است.'],
  doors: [
    K,
    'Children, come home. People are standing in the street, and nobody is afraid.',
    'بچه‌ها، خانه بیایید. مردم در سرک ایستاد استند، و هیچ‌کس نمی‌ترسد.',
  ],
} satisfies Record<string, Said>;

/** Goals: what to do, and how. */
export const GOAL = {
  creep: (h: Pair, left: number): [Pair, Pair] => [
    [`${h[0]}: take the crew quietly. ${left} left`, `${h[1]}: نفرهای توپ را آرام بگیر. ${n(left)} نفر مانده`],
    ['Crouch with {C}, get behind a man and press {E}.', 'با {C} خم شو، پشت سر یک نفر برو و {E} را بزن.'],
  ],
  loud: (h: Pair, left: number): [Pair, Pair] => [
    [`${h[0]}: they have seen you. Fight! ${left} left`, `${h[1]}: دیدندت. جنگ کن! ${n(left)} نفر مانده`],
    ['{RightClick} aims, {Click} shoots. Stay in cover.', '{RightClick} نشان می‌گیرد، {Click} فیر می‌کند. پشت چیزی باش.'],
  ],
  send: [
    ['Send your friends to the wall', 'رفیق‌هایت را پشت دیوار روان کن'],
    ['Look at the marker and press {Z}.', 'طرف نشان ببین و {Z} را بزن.'],
  ],
  pin: [
    ['Take the firing pin out of the gun', 'سوزن توپ را بکش'],
    ['Go behind the gun and press {E}.', 'پشت توپ برو و {E} را بزن.'],
  ],
  leave: (h: Pair): [Pair, Pair] => [
    [`Go on to ${h[0]}`, `طرف ${h[1]} برو`],
    ['Follow the marker. The clock keeps running.', 'طرف نشان برو. ساعت در راه هم تیر می‌شود.'],
  ],
  third: (h: Pair): [Pair, Pair] => [
    [`${h[0]}: send your friends to a good place`, `${h[1]}: رفیق‌هایت را به جای خوب روان کن`],
    ['Look at a wall near the gun and press {Z}. Then get close yourself.', 'طرف یک دیوار نزدیک توپ ببین و {Z} را بزن. باز خودت نزدیک شو.'],
  ],
  beat: (h: Pair, left: number): [Pair, Pair] => [
    [`${h[0]}: drive off the last crew. ${left} left`, `${h[1]}: نفرهای توپ آخر را دور کن. ${n(left)} نفر مانده`],
    ['Go from cover to cover. {Z} sends your friends.', 'از یک پناه به پناه دیگر برو. {Z} رفیق‌هایت را روان می‌کند.'],
  ],
  light: [
    ['Switch on the searchlight', 'چراغ کلان را روشن کن'],
    ['Look where it should shine, and press {E} at the lamp.', 'طرفی ببین که روشن شود، و پیش چراغ {E} را بزن.'],
  ],
  place: [
    ['Send your friends behind the sandbags', 'رفیق‌هایت را پشت بوجی‌های ریگ روان کن'],
    ['Look at the side where two of them should stand, and press {Z}.', 'طرفی ببین که دو نفر آنجا باشند، و {Z} را بزن.'],
  ],
  hold: (left: number): [Pair, Pair] => [
    [`Hold Yurt Hill. ${left} left`, `تپه خرگاه را نگاه کن. ${n(left)} نفر مانده`],
    ['Stay behind the sandbags. {E} at the lamp turns the light.', 'پشت بوجی‌ها باش. {E} پیش چراغ، چراغ را دور می‌دهد.'],
  ],
  truck: (left: number): [Pair, Pair] => [
    [`Stop the gun truck and ${few(left)} ${left === 1 ? 'man' : 'men'}`, `موتر ماشیندار و ${n(left)} نفر را ایستاد کن`],
    ['Shoot at the engine, or at the gunner when he stands up.', 'ماشین موتر را بزن، یا نفرش را وقتی بلند می‌شود.'],
  ],
  truckOnly: [
    ['Stop the gun truck', 'موتر ماشیندار را ایستاد کن'],
    ['Shoot at the engine, or at the gunner when he stands up.', 'ماشین موتر را بزن، یا نفرش را وقتی بلند می‌شود.'],
  ],
  boxes: [
    ['Refill your ammunition', 'مرمی بگیر'],
    ['Press {E} at the boxes beside the gun.', 'پیش صندوق‌های پهلوی توپ {E} را بزن.'],
  ],
  back: [
    ['Go back to the gun', 'پیش توپ پس برو'],
    ['Do not let them reach it.', 'نباید به توپ برسند.'],
  ],
} as const;
export const LABEL = {
  hold: ['Hold him from behind', 'از پشت محکمش بگیر'],
  heard: ['A guard notices you', 'پیره‌دار متوجه می‌شود'],
  pin: ['Take the firing pin', 'سوزن را بکش'],
  gun: ['Gun', 'توپ'],
  wall: ['Send them here', 'اینجا روان‌شان کن'],
  way: ['This way', 'از این راه'],
  light: ['Turn the searchlight', 'چراغ را دور بده'],
  lamp: ['Searchlight', 'چراغ کلان'],
  bagsA: ['Sandbags by the road', 'بوجی‌های طرف سرک'],
  bagsB: ['Sandbags by the yurts', 'بوجی‌های طرف خرگاه‌ها'],
  boxes: ['Take ammunition', 'مرمی بگیر'],
  box: ['Ammunition', 'مرمی'],
  truck: ['Gun truck', 'موتر ماشیندار'],
} satisfies Record<string, Pair>;
export const NUDGE = {
  creep: [PAL, 'Wait until he turns his back. Then creep up behind him and hold him.', 'صبر کن تا روی خود را دور بدهد. باز آهسته پشت سرش برو و محکمش بگیر.'],
  send: [PAL, 'Show us where to go. Look at the marker and give the signal.', 'نشان بده که کجا برویم. طرف نشان ببین و اشاره کن.'],
  pin: [PAL, 'The pin is at the back of the gun, between its two legs.', 'سوزن در آخر توپ است، بین دو پایه‌اش.'],
  leave: [PAL, 'We have to go on. The marker shows the way.', 'باید برویم. نشان راه را نشان می‌دهد.'],
  fight: [PAL, "They're hiding behind the sandbags. Go round to the side.", 'پشت بوجی‌ها پنهان استند. از پهلو دور بزن.'],
  light: [PAL, 'The searchlight is on its post, behind the gun.', 'چراغ کلان سر پایه‌اش است، پشت توپ.'],
  place: [PAL, 'Show us a side. Look at the sandbags there and give the signal.', 'یک طرف را نشان بده. طرف بوجی‌های آنجا ببین و اشاره کن.'],
  third: [PAL, "Show us a wall near the gun, and we'll go there.", 'یک دیوار نزدیک توپ را نشان بده، ما آنجا می‌رویم.'],
  boxes: [PAL, 'The ammunition boxes are beside the gun.', 'صندوق‌های مرمی پهلوی توپ است.'],
  hold: [PAL, "Look over the sandbags. They're close to the houses.", 'از سر بوجی‌ها ببین. نزدیک خانه‌ها استند.'],
} satisfies Record<string, Said>;
/** Lost: what happened, and what to do next time. */
export const LOST = {
  gun: [
    ['They reached the gun and put a new firing pin in.', 'به توپ رسیدند و سوزن نو ماندند.'],
    ['Stay near the gun, and stop the closest men first.', 'نزدیک توپ باش، و اول کسی را بزن که نزدیک‌تر آمده.'],
  ],
  late: [
    ['The sun came up before all three guns were silent.', 'پیش از آن که هر سه توپ خاموش شود، آفتاب برآمد.'],
    ['Go straight to the next hill when you have the pin.', 'وقتی سوزن را گرفتی، راست طرف تپه دیگر برو.'],
  ],
} satisfies Record<string, [why: Pair, tip: Pair]>;
export const TIP = {
  creep: [
    'Stay crouched and come from behind. If they see you, get behind a wall and let your friends shoot.',
    'خمیده باش و از پشت سر بیا. اگر دیدندت، پشت دیوار شو و بگذار رفیق‌هایت فیر کنند.',
  ],
  fight: [
    'Do not stand in the open. Send your friends to one side and go round the other.',
    'در جای باز ایستاد نشو. رفیق‌هایت را به یک طرف روان کن و خودت از طرف دیگر دور بزن.',
  ],
  gunner: ['Do not cross the open ground before the machine gun. Go round behind the houses to his side: he turns slowly.'],
  sharp: ['When the glass glints, move to other sandbags, and shoot between his shots. Turn the searchlight into his eyes.'],
  both: ['Move when the glass glints. Shoot the machine gunner while he changes his belt, or go round him below the edge of the hill.'],
  hold: ['Crouch behind the sandbags. You recover when nobody hits you for a few seconds.', 'پشت بوجی‌ها خم شو. اگر چند ثانیه مرمی نخوری، جور می‌شوی.'],
} satisfies Record<string, Pair>;
export const TEACH = {
  creep: ['{C} to crouch: they hear and see you less', '{C} خم رفتن: کمتر می‌بینند و می‌شنوند'],
  sign: ['{Z}: send your friends where you look', 'طرف نشان ببین و {Z} را بزن: رفیق‌هایت آنجا می‌روند'],
  come: ['{Z}: call them back, looking far away', 'باز {Z} را بزن: پس پیش تو می‌آیند'],
} satisfies Record<string, Pair>;
export const FACTS = { plan: ['Plan', 'نقشه'], quiet: ['Crews that saw you', 'توپ‌هایی که ترا دیدند'] } satisfies Record<string, Pair>;
