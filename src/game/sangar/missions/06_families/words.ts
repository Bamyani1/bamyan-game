import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import type { Fault } from '../../pieces/faults';
import { B, HERO, THEM, type Line } from '../../words';
/** All that is spoken and shown in Forty Families. FRIEND is whoever does not lead: Latif, or Jan Mohsen when Latif leads. */
export const FRIEND = '{friend}',
  M = 'Marzia',
  D = 'Sabur, a driver',
  G = THEM.one;
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Forty Families',
  dari: 'چهل خانه',
  sub: ['Stop three trucks on the steep street, and bring the flour home.', 'سه لاری را در سرک سرپایین ایستاد کن و آرد را به خانه‌ها پس ببر.'],
  why: [
    `Winter is near, and ${THEM.group} is taking the flour of forty families. Stop the three trucks. Hurt no driver: they are neighbours.`,
    `زمستان می‌آید و ${THEM.dari} آرد چهل خانه را می‌برد. هر سه لاری را ایستاد کن. راننده‌ها همسایه‌های ما استند، به آن‌ها آسیب نرسان.`,
  ],
};
export const HINT: Pair = [
  `${THEM.Group} is loading the winter flour of the upper village onto three trucks. They leave at seven in the morning.`,
  `${THEM.dari} آرد زمستان قریه بالا را در سه لاری بار کرده. ساعت هفت صبح حرکت می‌کنند.`,
];
export const BOOK = {
  who: [
    M,
    'I am Marzia. I keep the flour book of this village: forty families, forty sacks.',
    'مه مرضیه استم. کتاب آرد این قریه پیش مه است: چهل خانه، چهل بوجی.',
    5,
  ],
  took: [
    M,
    `It's our bread for the whole winter. ${THEM.group.replace(/^the/, 'The')} has put it on these three trucks.`,
    `این نان تمام زمستان ماست. ${THEM.dari} آن را در همین سه لاری بار کرده.`,
    5,
  ],
  drivers: [
    M,
    "The drivers are our neighbours. They're being forced to drive. So stop the trucks, but hurt no driver.",
    'راننده‌ها همسایه‌های ما استند، به زور می‌رانند. پس لاری‌ها را ایستاد کن، مگر به راننده‌ها آسیب نرسان.',
    5.6,
  ],
  seven: [
    FRIEND,
    "They leave at seven, down this steep street. If we break something on each truck now, it'll stop halfway down.",
    'ساعت هفت از همین سرک سرپایین می‌روند. اگر حالا در هر لاری یک چیز را خراب کنیم، در نیم راه می‌ماند.',
    5.8,
  ],
  lamp: [
    M,
    "One guard walks around the trucks with a lamp. Stay on the other side of the truck, and he won't see you.",
    'یک پیره‌دار با چراغ دور لاری‌ها می‌گردد. آن طرف لاری باش که نبیندت.',
    5.6,
  ],
} satisfies Record<string, Line>;
export const NIGHT = {
  first: [HERO, 'One. When a truck stops in this street, nothing behind it can pass.', 'یک. این لاری که ایستاد شود، لاری‌های پشت سرش تیر شده نمی‌توانند.', 4],
  second: [HERO, 'Two. One more.', 'دو. یکی دیگر مانده.', 2],
  third: [HERO, 'Three. Now back to Marzia.', 'سه. حالا پس پیش مرضیه.', 2.4],
  asleep: [HERO, 'Sleep well. They will think you were tired.', 'خو خوب. فکر می‌کنند که مانده بودی.', 3],
  caught: [G, "Who's there? Somebody's at the trucks!", 'کی است؟ کسی پیش لاری‌هاست!', 2.6],
  plan: [
    FRIEND,
    "Good. Wait below, behind a stone wall. I'll stay up here with Marzia and talk to you by radio.",
    'خوب شد. پایین، پشت یک دیوار سنگی منتظر باش. مه همین‌جا پیش مرضیه می‌مانم و در مخابره همرایت گپ می‌زنم.',
    5.4,
  ],
  doors: [
    M,
    "When you've driven the guards off a truck, we'll come out and carry the sacks home.",
    'وقتی پیره‌دارها را از یک لاری دور کردی، ما می‌براییم و بوجی‌ها را به خانه می‌بریم.',
    5,
  ],
} satisfies Record<string, Line>;
export const DOWN = {
  come: [FRIEND, "Seven o'clock. They're coming. Stay low until all three have stopped.", 'ساعت هفت است. می‌آیند. تا هر سه ایستاد شوند، خم باش.', 4],
  begin: {
    hose: ['Shouting driver', 'No brakes! No brakes!', 'برک نیست! برک نیست!', 2.2],
    drum: ['Shouting driver', 'The wheels are burning!', 'تایرها دود می‌کند!', 2.2],
    water: ['Shouting driver', 'The engine is dying!', 'ماشین گل می‌شود!', 2.2],
  } as Record<Fault, Line>,
  stand: (n: number, at: Pair): Line => [FRIEND, `Truck ${n} has stopped: ${at[0]}.`, `لاری ${digits(n)} ایستاد شد: ${at[1]}.`, 2.6],
  nobody: [G, 'Stay at your trucks! The gun truck will be here in four minutes!', 'پیش لاری‌های خود باشید! موتر ماشیندار چهار دقیقه بعد می‌رسد!', 4.6],
} satisfies Record<string, Line | ((...a: never[]) => Line) | Record<Fault, Line>>;
export const FIGHT = {
  go: [FRIEND, 'Now. Go from wall to wall, and take one truck at a time.', 'حالا. از یک دیوار به دیوار دیگر برو، و لاری‌ها را یکی‌یکی آزاد کن.', 4],
  runs: [HERO, 'He is running away. Let him run.', 'می‌گریزد. بمانش که بگریزد.', 2.4],
  free: (n: number): Line => [
    M,
    n ? `This truck is free. We are coming for the sacks! ${n === 1 ? 'One truck is' : 'Two trucks are'} still guarded.` : 'All three trucks are free!',
    n ? `این لاری آزاد شد. پشت بوجی‌ها می‌آییم! ${n === 1 ? 'یک لاری' : 'دو لاری'} هنوز پیره‌دار دارد.` : 'هر سه لاری آزاد شد!',
    4,
  ],
  engine: [FRIEND, 'The gun truck! Neighbours, go inside! You, behind a wall!', 'موتر ماشیندار آمد! همسایه‌ها، داخل بروید! تو پشت دیوار شو!', 4],
  over: [
    FRIEND,
    'The gun truck is finished. Now the rest of the sacks, before they send more.',
    'کار موتر ماشیندار خلاص شد. حالا باقی بوجی‌ها، پیش از این که دیگران را روان کنند.',
    4.6,
  ],
} satisfies Record<string, Line | ((...a: never[]) => Line) | Record<Fault, Line>>;
export const END = {
  forty: [M, 'Thirty-eight, thirty-nine, forty. I counted twice, because I liked it.', 'سی و هشت، سی و نه، چهل. دو بار حساب کردم، چون خوشم آمد.', 4.6],
  truck: [
    D,
    'My truck is broken for a week at least. What a pity: now nobody can make me drive for them.',
    'لاری مه کم از کم یک هفته خراب است. افسوس: حالا هیچ‌کس مرا به زور برای آن‌ها رانده نمی‌تواند.',
    5.4,
  ],
  doors: [
    M,
    'Look at the street. Last night every door was locked. Now they are open, and for you too.',
    'سرک را سیل کن. دیشب هر دروازه قفل بود. حالا باز است، برای تو هم.',
    5,
  ],
  cliff: [
    `${B}, by loudspeaker`,
    'Commander Jawad here. You took my flour. Do this once more, and look at your cliff.',
    'قومندان قادر استم. آرد مرا گرفتید. یک بار دیگر این کار را بکنید، باز صخره‌تان را سیل کنید.',
    5.6,
  ],
  what: [HERO, 'Our cliff? What has he done to it?', 'صخره ما؟ به صخره چی کرده؟', 3],
  phone: [
    FRIEND,
    'He gives his orders by telephone. So we have to listen in on his telephone.',
    'او امرهای خود را در تیلفون می‌دهد. پس باید تیلفونش را بشنویم.',
    4,
  ],
} satisfies Record<string, Line>;
export const PLACES: Record<Fault, Pair> = { drum: ['on the ice', 'سر یخ'], water: ['at the last house', 'پیش خانه آخر'], hose: ['in the sand', 'در ریگ'] };
export const NAMES: Record<Fault, Pair> = { drum: ['The ice', 'یخ'], water: ['The last house', 'خانه آخر'], hose: ['The sand', 'ریگ'] };
export const CARD = {
  head: (n: number): Pair => [
    `Truck ${n}: ${['at the front', 'in the middle', 'at the back'][n - 1]}`,
    `لاری ${digits(n)}: ${['پیش می‌رود', 'در بین می‌رود', 'از پشت می‌رود'][n - 1]}`,
  ],
  ask: ['What will you break? The map shows where this truck will stop.', 'چی را خراب می‌کنی؟ نقشه نشان می‌دهد که این لاری کجا می‌ماند.'] as Pair,
  fault: {
    drum: [
      ['Pull the hand brake tight', 'برک دستی را سخت کش کن'],
      ['The wheels get hot and lock. It stops on the ice.', 'تایرها داغ می‌شود و بند می‌ماند. سر یخ ایستاد می‌شود.'],
    ],
    water: [
      ['Pour water into the fuel', 'در تیل آب بینداز'],
      ['The engine dies. It stops at the last house.', 'ماشین گل می‌شود. پیش خانه آخر ایستاد می‌شود.'],
    ],
    hose: [
      ['Cut the brake hose', 'پیپ برک را ببر'],
      ['No brakes: it rolls into the soft sand. Nobody is hurt.', 'بی برک در ریگ نرم می‌رود. هیچ‌کس افگار نمی‌شود.'],
    ],
  } as Record<Fault, [Pair, Pair]>,
  behind: (n: number, k: number): Pair => [
    `Truck ${n} blocks the street: truck ${k} stops behind it.`,
    `لاری ${digits(n)} راه را بند می‌کند: لاری ${digits(k)} پشت سرش می‌ماند.`,
  ],
  alone: (n: number): Pair => [
    `${n} guards ride on this truck. Easier if the trucks stop far apart.`,
    `سر این لاری ${digits(n)} پیره‌دار است. دور از هم آسان‌تر است.`,
  ],
  foot: [
    ['{1} {2} {3} choose', '{1} {2} {3} انتخاب'],
    ['{E} do it', '{E} همین کار را بکن'],
    ['{X} back', '{X} پس'],
  ] as Pair[],
  up: ['Upper village', 'قریه بالا'] as Pair,
  down: ['Valley road', 'سرک دره'] as Pair,
  truck: ['Truck', 'لاری'] as Pair,
  guards: (n: number): Pair => [`${n} ${n === 1 ? 'guard' : 'guards'}`, `${digits(n)} پیره‌دار`],
};
export const GOAL = {
  faults: ['Break something on each truck', 'در هر لاری یک چیز را خراب کن'] as Pair,
  done: (n: number): Pair => [`${n} of 3 done. Press {E} beside the marked truck.`, `${digits(n)} از ۳ شد. پهلوی لاری نشانی‌شده {E} را بزن.`],
  back: [
    ['Go back to Marzia', 'پس پیش مرضیه برو'],
    ['You can still change a truck with {E}', 'با {E} هنوز می‌توانی یک لاری را تغییر بدهی'],
  ] as [Pair, Pair],
  wait: ['Stay behind the wall until the trucks have stopped', 'تا ایستاد شدن لاری‌ها پشت دیوار باش'] as Pair,
  standing: (n: number): Pair => [`${n} of 3 trucks have stopped`, `${digits(n)} از ۳ لاری ایستاد شده`],
  fight: (n: number): Pair => [`Drive the guards off truck ${n}`, `پیره‌دارها را از لاری ${digits(n)} دور کن`],
  where: (at: Pair, k: number, all: number): Pair => [
    `It is ${at[0]}. ${k} ${k === 1 ? 'guard' : 'guards'} here, ${all} in all.`,
    `${at[1]} ایستاد است. اینجا ${digits(k)} پیره‌دار، همگی ${digits(all)}.`,
  ],
  ready: [
    ['Get behind a wall near the marked place', 'نزدیک جای نشانی‌شده پشت یک دیوار شو'],
    ['The gun truck will stop there', 'موتر ماشیندار آنجا ایستاد می‌شود'],
  ] as [Pair, Pair],
  gun: [
    ['Stop the gun truck', 'موتر ماشیندار را از کار بینداز'],
    ['Shoot the gunner when he stands up, or the engine', 'نفر ماشیندار را وقتی ایستاد شد بزن، یا ماشین موتر را'],
  ] as [Pair, Pair],
  take: [
    ['Take a sack from the truck', 'از لاری یک بوجی بگیر'],
    ['Press {E} at the back of the truck', 'پشت لاری {E} را بزن'],
  ] as [Pair, Pair],
  bring: [
    ['Carry the sack to the open door', 'بوجی را به دروازه باز ببر'],
    ['Press {E} at the door', 'پیش دروازه {E} را بزن'],
  ] as [Pair, Pair],
};
export const DO = {
  choose: ['Break something', 'یک چیز را خراب کن'] as Pair,
  change: ['Choose again', 'از سر انتخاب کن'] as Pair,
  take: ['Take a sack', 'یک بوجی بگیر'] as Pair,
  put: ['Put the sack down', 'بوجی را بمان'] as Pair,
  door: ['Open door', 'دروازه باز'] as Pair,
  wall: ['Stone wall', 'دیوار سنگی'] as Pair,
  marzia: ['Marzia', 'مرضیه'] as Pair,
  stop: ['The gun truck stops here', 'موتر ماشیندار اینجا می‌ماند'] as Pair,
  gun: ['Gun truck', 'موتر ماشیندار'] as Pair,
  truck: (n: number): Pair => [`Truck ${n}`, `لاری ${digits(n)}`],
};
export const METER = {
  clock: (t: string): Pair => [`The gun truck comes in ${t}`, `موتر ماشیندار تا ${digits(t)} می‌رسد`],
  sacks: (n: number): Pair => [`Sacks at home: ${n} of 40`, `بوجی در خانه‌ها: ${digits(n)} از ۴۰`],
  sees: ['The guard sees something', 'پیره‌دار یک چیز را می‌بیند'] as Pair,
};
export const TEACH = {
  creep: ['{C} to crouch. The truck hides you from his lamp.', '{C} برای خم شدن. لاری ترا از چراغش پت می‌کند.'] as Pair,
  low: ['{C} to crouch behind the wall', '{C} برای خم شدن پشت دیوار'] as Pair,
  shoot: ['Hold {RightClick} to aim, {Click} to shoot', '{RightClick} را بگیر و نشان بگیر، با {Click} فیر کن'] as Pair,
  load: ['{R} to reload', '{R} برای پر کردن'] as Pair,
};
export const NUDGE = {
  faults: [FRIEND, 'Go to the marked truck, on the side away from the guard.', 'پیش لاری نشانی‌شده برو، از آن طرف که پیره‌دار نیست.'],
  back: [FRIEND, "Come back up to us. We're beside the street, above the trucks.", 'پس پیش ما بیا. ما بالاتر از لاری‌ها، کنار سرک استیم.'],
  fight: [
    FRIEND,
    'Follow the marker to the truck. Crouch behind a stone wall, then shoot the guards.',
    'به طرف نشانی لاری برو. پشت دیوار سنگی خم شو، باز پیره‌دارها را بزن.',
  ],
  gun: [
    FRIEND,
    'The gun truck is at the marker. When its gun is silent, stand up and shoot.',
    'موتر ماشیندار پیش نشانی ایستاد است. وقتی ماشیندار خاموش شد، بالا شو و فیر کن.',
  ],
  sacks: [M, 'The sacks are at the back of the truck. Take one and bring it to the open door.', 'بوجی‌ها پشت لاری است. یکی را بگیر و به دروازه باز ببر.'],
} satisfies Record<string, [string, string, string]>;
export const LOST = {
  caught: [
    ['The guard saw you at the trucks. What you broke stays broken.', 'پیره‌دار ترا پیش لاری‌ها دید. آنچه خراب کردی، خراب می‌ماند.'],
    ['Keep a truck between you and his lamp. Crouch, and go when he turns his back.', 'لاری را بین خود و چراغش نگاه کن. خم شو، و وقتی پشتش طرف توست، برو.'],
  ] as [Pair, Pair],
  left: [
    ['You went too far away, and the trucks drove on without you.', 'بسیار دور رفتی و لاری‌ها بی تو رفتند.'],
    ['Stay near the marker.', 'نزدیک نشانی باش.'],
  ] as [Pair, Pair],
  fight: [
    'Do not run in the open street. Crouch behind a stone wall, shoot, and crouch again.',
    'در سرک باز ندو. پشت دیوار سنگی خم شو، فیر کن و باز خم شو.',
  ] as Pair,
  runners: ['Runners come round your wall, one from each side. Watch your sides: they are light, and in the open while they run.'] as Pair,
  gun: [
    'Behind a stone wall its bullets cannot reach you. Stand up only when the gun is silent.',
    'پشت دیوار سنگی مرمی‌اش به تو نمی‌رسد. تنها وقتی بالا شو که ماشیندار خاموش است.',
  ] as Pair,
};
/** What the card at the end counts. */
export const FACTS = {
  time: ['Time in the street', 'وقت در کوچه'],
  sacks: ['Sacks home before the gun truck', 'بوجی‌هایی که پیش از موتر ماشیندار خانه رسید'],
} satisfies Record<string, [string, string]>;
