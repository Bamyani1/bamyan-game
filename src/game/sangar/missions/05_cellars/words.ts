import type { Pair } from '../../../../core/read';
import { K, MATE, THEM, type Line } from '../../words';
/** Whoever leads and whoever goes along: the names are put in when the line is said, because Jan Mohsen or Latif may lead. */
export const ME = '{hero}',
  FRIEND = '{mate}',
  FRIEND_DARI = '{mate-dari}';
export const NAMES = { jan: ['Arman Mohsen', 'جان محسن'], latif: [MATE.name, MATE.dari] } as const;
export const H = 'Bibi Hawa',
  YUSUF = 'Yusuf',
  SATTAR = 'Sattar the tinsmith',
  TAX = 'The taxman',
  BAKER = 'The baker',
  DRIVER = 'The driver',
  VOICE = 'Behind the wall',
  FIRST = 'First man',
  SECOND = 'Second man';
export const TITLE = {
  title: 'What the Potatoes Cover',
  dari: 'زیر کچالو',
  sub: ['Night and rain in the bazaar of Bamyan', 'شب و باران در بازار بامیان'] as Pair,
};
export const WHY: Pair = [
  'We have forty rifles and nowhere to hide them. If the cellars under the bazaar become one tunnel, nobody will see us in the street.',
  'چهل تفنگ داریم و جای پنهان کردنش را نداریم. اگر زیرزمینی‌های بازار یک تونل شوند، در سرک کسی ما را نمی‌بیند.',
];
export const HINT: Pair = [
  'Forty rifles need a hiding place. Somebody is knocking behind the wall of the tea house cellar.',
  'چهل تفنگ جای پنهان کار دارد. کسی پشت دیوار زیرزمینی چایخانه تک‌تک می‌کند.',
];

export const KNOCK = {
  rifles: [K, 'You took forty rifles from the police post, and I have nowhere to hide them.', 'حالا چهل تفنگ داریم، و جای پنهان کردنش را نداریم.', 4],
  search: [K, `If ${THEM.group} searches my tea house, they'll take us all.`, `اگر ${THEM.dari} چایخانه‌ام را بپالد، همه ما را می‌برد.`, 4],
  hush: [FRIEND, "Quiet! Somebody's knocking. Behind that wall.", 'چپ باش! کسی تک‌تک می‌کند. پشت همان دیوار.', 3.6],
  earth: [K, "There's only earth behind that wall.", 'پشت آن دیوار فقط خاک است.', 3],
  who: [
    H,
    "Rahim? It's me, Hawa, your neighbour. I'm digging from my cellar to yours.",
    'قربان؟ مه استم، حوا، همسایه‌ات. از زیرزمینی خود به طرف زیرزمینی تو می‌کنم.',
    5,
  ],
  tax: [
    H,
    'The taxman takes every third sack of potatoes. So I hide mine underground.',
    'مأمور مالیه از هر سه بوجی کچالو یکی را می‌برد. مه از خود را زیر زمین پنهان می‌کنم.',
    5,
  ],
  dig: [
    H,
    "Come, dig from your side! But only while it thunders. There's a guard in the street above us.",
    'بیا، تو هم از طرف خود بکن! مگر فقط وقتی آسمان می‌غرد. بالای سر ما در سرک یک پیره‌دار می‌گردد.',
    5.4,
  ],
  nudge: [K, 'The knocking is coming from the wall at the far end. Go there and knock back.', 'تک‌تک از دیوار آخر زیرزمینی می‌آید. آنجا برو و تو هم بزن.', 4],
} satisfies Record<string, Line>;
export const WALL = {
  wait: [FRIEND, 'Green sign: thunder, so dig. Red sign: stop at once.', 'نشان سبز: آسمان می‌غرد، بکن. نشان سرخ: زود بس کن.', 4],
  now: [FRIEND, 'Now! Dig!', 'حالا! بکن!', 1.6],
  stop: [FRIEND, 'Stop! It is quiet now. The guard can hear the pick.', 'بس کن! حالا خاموشی است. پیره‌دار صدای کلنگ را می‌شنود.', 3.6],
  luck: [
    FRIEND,
    "The guard stood still and listened. Now he's walking on. That was lucky.",
    'پیره‌دار ایستاد و گوش کرد. حالا پس روان شد. این بار بخت یاری کرد.',
    4.4,
  ],
  near: [H, "I can hear your pick! There's not much earth left.", 'صدای کلنگت را می‌شنوم! خاک کم مانده.', 3],
  nudge: [FRIEND, 'Go to the earth at the end of the cellar and dig while the sign is green.', 'پیش خاک آخر زیرزمینی برو و تا نشان سبز است بکن.', 4.4],
} satisfies Record<string, Line>;
export const MAP = {
  hello: [H, 'Salaam, Rahim. Now we have one big cellar, you and I.', 'سلام، قربان. حالا مه و تو یک زیرزمینی کلان داریم.', 3.8],
  seven: [
    H,
    "Seven families have a cellar on the way to the potato market. We'll join them up. Then nobody will see you carry the rifles.",
    'از اینجا تا بازار کچالو هفت خانواده زیرزمینی دارند. آنها را به هم می‌رسانیم. باز هیچ‌کس نمی‌بیند که تفنگ‌ها را می‌بری.',
    7.5,
  ],
  day: [
    H,
    'By day the bazaar is loud, so the families dig then. The last piece is yours, at night, when it thunders.',
    'روز بازار پرصدا است، باز خانواده‌ها می‌کنند. توته آخر از شما است، شب، وقتی آسمان می‌غرد.',
    6,
  ],
  which: [H, 'Which cellar first? Each one has its trouble. Look at the map.', 'اول کدام زیرزمینی؟ هر کدام یک مشکل دارد. نقشه را ببین.', 4],
  next: [H, 'Good work. Now the next cellar. Look at the map again.', 'کارتان خوب بود. حالا زیرزمینی دیگر. باز نقشه را ببین.', 4],
  nudge: [H, 'The two ways begin at the far wall. Go to the one you want.', 'هر دو راه از دیوار آخر شروع می‌شود. پیش همان که می‌خواهی برو.', 4.4],
} satisfies Record<string, Line>;
export type Pick = 'wet' | 'tin' | 'post' | 'road';
/** The four cellars he may choose from: whose, what is hard, what is good. */
export const CELLAR: Record<Pick, { name: Pair; hard: Pair; good: Pair; go: Pair }> = {
  wet: {
    name: ["Yusuf's cellar", 'زیرزمینی یوسف'],
    hard: ['Water comes in while you dig', 'وقت کندن آب داخل می‌شود'],
    good: ['The earth is soft: quick to dig', 'خاکش نرم است: زود کنده می‌شود'],
    go: ["Dig to Yusuf's cellar", 'به طرف زیرزمینی یوسف بکن'],
  },
  tin: {
    name: ["The tinsmith's cellar", 'زیرزمینی حلبی‌ساز'],
    hard: ['He is afraid. First win his trust', 'می‌ترسد. اول باید به تو باور کند'],
    good: ['His hammer hides your noise too', 'چکش او هم صدایت را پنهان می‌کند'],
    go: ["Dig to the tinsmith's cellar", 'به طرف زیرزمینی حلبی‌ساز بکن'],
  },
  post: {
    name: ["The baker's cellar", 'زیرزمینی نانوا'],
    hard: ['A guard stands right above it', 'یک پیره‌دار درست بالایش می‌ایستد'],
    good: ['Only a little earth is left', 'خاک کم مانده'],
    go: ["Dig to the baker's cellar", 'به طرف زیرزمینی نانوا بکن'],
  },
  road: {
    name: ["The driver's cellar", 'زیرزمینی دریور'],
    hard: ['Hard ground: slow to dig', 'زمینش سخت است: وقت می‌گیرد'],
    good: ['Trucks pass above. They hide your noise too', 'از بالایش لاری تیر می‌شود و صدایت را پنهان می‌کند'],
    go: ["Dig to the driver's cellar", 'به طرف زیرزمینی دریور بکن'],
  },
};
export const CHART = {
  title: ['Seven cellars under the bazaar', 'هفت زیرزمینی زیر بازار'] as Pair,
  tea: ['Tea house', 'چایخانه'] as Pair,
  hawa: [H, 'بی‌بی حوا'] as Pair,
  market: ['Potato market', 'بازار کچالو'] as Pair,
  hard: ['Trouble', 'مشکل'] as Pair,
  good: ['Good', 'خوبی'] as Pair,
  three: ['Three nights later', 'سه شب بعد'] as Pair,
  two: ['Two nights later', 'دو شب بعد'] as Pair,
  last: ['The last night', 'شب آخر'] as Pair,
  earth: ['The next evening', 'شام روز بعد'] as Pair,
};
export const NIGHT = {
  last: [
    FRIEND,
    "The families dug this tunnel in three days. Only this last piece is left, and it's ours.",
    'خانواده‌ها این راه را در سه روز کندند. فقط همین توته آخر مانده، و از ما است.',
    5,
  ],
  wet: [
    FRIEND,
    "There's water coming out of the earth. When it reaches your knees, bail it out. Bailing makes no noise.",
    'از خاک آب می‌برآید. وقتی به زانویت رسید، با سطل بیرونش کن. آب صدا ندارد.',
    5.4,
  ],
  deep: [FRIEND, 'The water is too high. Take the bucket!', 'آب بسیار بالا آمد. سطل را بگیر!', 3],
  dry: [FRIEND, "That's enough. Dig again.", 'بس است. باز بکن.', 2],
  yusuf: [
    YUSUF,
    'You came through the water! Welcome to my cellar. Mind the puddles.',
    'از بین آب آمدید! به زیرزمینی‌ام خوش آمدید. متوجه آب روی زمین باشید.',
    4.4,
  ],
  afraid: [
    SATTAR,
    "Stop! Go away! If they find a hole in my cellar, they'll take me.",
    'بس کنید! بروید! اگر در زیرزمینی‌ام سوراخ پیدا کنند، مره می‌برند.',
    4.6,
  ],
  shelf: [
    ME,
    "Nobody will find it. We'll push your shelf in front of the hole. From your side there's only a shelf.",
    'هیچ‌کس پیدایش نمی‌کند. الماری‌ات را پیش سوراخ می‌مانیم. از طرف تو فقط یک الماری است.',
    5.4,
  ],
  trust: [
    SATTAR,
    "My shelf... Yes. That's good. Then I'll help you. When I hammer up here, dig down there.",
    'الماری‌ام... بلی. این خوب است. پس کمک‌تان می‌کنم. وقتی مه بالا چکش می‌زنم، شما پایین بکنید.',
    5.6,
  ],
  open: [SATTAR, "You're in! Quick, push the shelf in front of the hole.", 'داخل شدید! زود، الماری را پیش سوراخ تیله کنید.', 3.6],
  hidden: [
    SATTAR,
    "I see a shelf and nothing else. Good people. I'll sleep well tonight.",
    'یک الماری می‌بینم و دیگر هیچ. مردم خوب استید. امشب آرام خواب می‌شوم.',
    4.4,
  ],
  above: [
    FRIEND,
    'Do you hear the boots? A guard is walking above us. When he stands over you, stop, even if it thunders.',
    'صدای بوت را می‌شنوی؟ یک پیره‌دار بالای سر ما می‌گردد. وقتی بالای سرت ایستاد، بس کن، حتی اگر آسمان بغرد.',
    6,
  ],
  stone: [
    FRIEND,
    'This ground is hard. But the road is above us. When a truck passes, you can dig too.',
    'این زمین سخت است. مگر سرک بالای سر ما است. وقتی لاری تیر می‌شود هم کنده می‌توانی.',
    5.4,
  ],
  baker: [BAKER, 'So quiet that not even my dough woke up. Come in, there is warm bread.', 'این‌قدر آرام که خمیرم هم بیدار نشد. بیایید، نان گرم است.', 4.6],
  driver: [
    DRIVER,
    'I drive over this ground every day. And now somebody comes up through it! Welcome.',
    'هر روز از بالای این زمین تیر می‌شوم. امروز کسی از زیرش می‌برآید! خوش آمدید.',
    5,
  ],
  through: [FRIEND, "We're through!", 'رسیدیم!', 1.8],
  nudge: [FRIEND, 'Go to the end of the tunnel and dig while the sign is green.', 'به آخر تونل برو و تا نشان سبز است بکن.', 4.2],
  bail: [FRIEND, 'The bucket is floating behind you. Take it and bail the water out.', 'سطل پشت سرت سر آب است. بگیرش و آب را بیرون کن.', 4],
  push: [SATTAR, 'The shelf is beside the hole. Go and push it.', 'الماری پهلوی سوراخ است. پیشش برو و تیله‌اش کن.', 3.6],
} satisfies Record<string, Line>;
export const SACKS = {
  heap: [
    K,
    "All this earth has to go. If they see it in the street, they'll know we're digging.",
    'این همه خاک باید برود. اگر در سرک ببینندش، می‌فهمند که ما زمین را می‌کنیم.',
    5,
  ],
  sacks: [
    H,
    "We'll carry it out in potato sacks. But the taxman weighs every sack. No sack over 50 kilos.",
    'در بوجی کچالو بیرونش می‌بریم. مگر مأمور مالیه هر بوجی را وزن می‌کند. هیچ بوجی بالاتر از ۵۰ کیلو نباشد.',
    6,
  ],
  heavy: [
    H,
    'Earth is heavy. Only half fill the sack with earth. Then straw, and potatoes on top.',
    'خاک سنگین است. بوجی را فقط تا نیم خاک پر کن. باز کاه، و سرش کچالو.',
    6,
  ],
  much: [H, "Too heavy! That's no sack of potatoes. Tip it out and fill it again.", 'بسیار سنگین شد! این بوجی کچالو نیست. خالی‌اش کن و باز پر کن.', 4],
  good: [H, 'Good weight. Straw, potatoes... and nobody sees the earth.', 'وزنش خوب است. کاه، کچالو... و خاک را هیچ‌کس نمی‌بیند.', 3.8],
  three: [
    H,
    'Our two sacks are through. Now yours. Put it on his scale and stay calm.',
    'دو بوجی ما تیر شد. حالا نوبت تو است. سر ترازویش بمان و آرام باش.',
    4.6,
  ],
  nscale: [
    H,
    'The taxman is in front of you, beside his scale. Put your sack on it.',
    'مأمور مالیه پیش رویت پهلوی ترازویش ایستاده است. بوجی‌ات را سر آن بمان.',
    4.2,
  ],
  put: [TAX, "Stand still. I'm reading the scale.", 'ایستاد شو. ترازو را می‌خوانم.', 3],
  kilos: [TAX, 'Forty-six kilos. Open it... Potatoes. Every day, nothing but potatoes!', 'چهل و شش کیلو. بازش کن... کچالو. هر روز فقط کچالو!', 4.6],
  poor: [ME, 'It was a good year for potatoes.', 'امسال کچالو خوب شد.', 2.6],
  off: [TAX, 'Go, go. Next!', 'برو، برو. نفر دیگر!', 2.4],
  river: [
    H,
    "Good. Tonight I'll spread this earth on my field. Nobody looks for earth on a field.",
    'خوب شد. امشب این خاک را در زمین خود هموار می‌کنم. در زمین هیچ‌کس خاک را نمی‌پالد.',
    5,
  ],
  nfill: [
    H,
    'Go to the empty sack under the scale and fill it. Stop when the needle is in the green.',
    'پیش بوجی خالی زیر ترازو برو و پرش کن. وقتی عقربه در سبز آمد، بس کن.',
    5,
  ],
  nup: [H, 'The ladder is beside the wall. Go up with the sack.', 'زینه پهلوی دیوار است. با بوجی بالا برو.', 3.4],
  ncart: [H, 'The cart is behind the taxman, at the side of the road.', 'کراچی پشت مأمور مالیه، در کنار سرک است.', 3.6],
} satisfies Record<string, Line>;
export const FIGHT = {
  come: [
    FRIEND,
    'Listen. Two men are coming down the ladder. They want to count the sacks.',
    'گوش کن. دو نفر از زینه پایین می‌آیند. می‌خواهند بوجی‌ها را حساب کنند.',
    4.8,
  ],
  hole: [
    FRIEND,
    "Lamps out, or they'll see the tunnel! Then knock the men out.",
    'اگر تونل ما را ببینند، همه ما تباه استیم. چراغ‌ها را گل کن، باز در تاریکی بیندازشان.',
    5.8,
  ],
  dark: [FIRST, 'Why is it so dark down here?', 'اینجا چرا این‌قدر تاریک است؟', 2.6],
  count: [SECOND, 'Count the sacks. I want to go home.', 'بوجی‌ها را حساب کن. مه خانه می‌روم.', 2.8],
  who: [FIRST, "Who's there?", 'کی است آنجا؟', 1.6],
  sleep: [FRIEND, "They're both out cold. We'll tie them up and keep them down here.", 'هر دویش بی‌هوش است. بسته‌شان می‌کنیم و همین‌جا نگاه می‌کنیم.', 4.2],
  bread: [
    H,
    "I'll bring them bread and potatoes. When the valley is free, they can go home.",
    'مه برای‌شان نان و کچالو می‌آورم. وقتی دره آزاد شد، خانه رفته می‌توانند.',
    5,
  ],
  nlamp: [FRIEND, 'Put out both lamps first. They hang on the wall, one at each end.', 'اول هر دو چراغ را گل کن. در دیوار آویزان است، یکی در هر سر.', 4],
  nmen: [
    FRIEND,
    "They're looking at the sacks. Creep up behind one of them and knock him out.",
    'آنها طرف بوجی‌ها می‌بینند. از پشت آهسته نزدیک یکی‌شان برو و بیندازش.',
    5,
  ],
} satisfies Record<string, Line>;
export const END = {
  last: [FRIEND, "The cellar of the potato market is behind this earth. It's the last piece.", 'پشت این خاک زیرزمینی بازار کچالو است. این توته آخر است.', 4.6],
  up: [FRIEND, "We're in the market cellar!", 'به زیرزمینی بازار رسیدیم!', 2.2],
  here: [ME, 'The potato market. We walked under the whole bazaar, and nobody saw us.', 'بازار کچالو. از زیر تمام بازار آمدیم، و هیچ‌کس ما را ندید.', 4.8],
  bring: [K, 'From today, this cellar is our store. That is the last crate.', 'این زیرزمینی از امروز گدام ما است. همین صندوق آخر است.', 4.2],
  under: [H, 'Forty rifles under forty sacks of potatoes. Let them count.', 'چهل تفنگ زیر چهل بوجی کچالو. بگذار حساب کنند.', 4],
  what: [FRIEND, 'A tunnel under the whole bazaar. What do we do with it?', 'یک راه زیر تمام بازار. با این چه کنیم؟', 3.8],
  now: [ME, "For now we hide. That's enough for today.", 'فعلاً پنهان می‌شویم. برای امروز بس است.', 3.6],
  tea: [K, 'Enough earth for today. My tea is full of it.', 'خاک برای امروز بس است. چایم پر خاک شده.', 3.6],
  nup: [FRIEND, 'The ladder is at the end of this cellar. Go to it and climb up.', 'زینه در آخر این زیرزمینی است. پیشش برو و بالا شو.', 4],
  nput: [K, 'Put the crate down beside the others.', 'صندوق را پهلوی دیگرها بمان.', 2.8],
} satisfies Record<string, Line>;
/** The goals, each with how it is done. */
export const GOAL = {
  knock: [
    ['Find out who is knocking', 'ببین کی تک‌تک می‌کند'],
    ['Go to the wall at the end of the cellar', 'پیش دیوار آخر زیرزمینی برو'],
  ],
  wall: [
    ['Dig through to Bibi Hawa', 'تا بی‌بی حوا راه بکن'],
    ['Hold {E} at the earth, but only while the sign is green', 'پیش خاک {E} را بگیر، مگر فقط تا نشان سبز است'],
  ],
  pick: [
    ['Choose the next cellar', 'زیرزمینی دیگر را انتخاب کن'],
    ['Read the map, then go to one of the two marks and press {E}', 'نقشه را بخوان، باز پیش یکی از دو نشان برو و {E} را بزن'],
  ],
  bail: [
    ['Bail the water out', 'آب را بیرون کن'],
    ['Press {E} at the bucket', 'پیش سطل {E} را بزن'],
  ],
  shelf: [
    ['Push the shelf in front of the hole', 'الماری را پیش سوراخ تیله کن'],
    ['Press {E} at the shelf', 'پیش الماری {E} را بزن'],
  ],
  up: [
    ['Carry the sack up to the street', 'بوجی را بالا به سرک ببر'],
    ['Press {E} at the ladder', 'پیش زینه {E} را بزن'],
  ],
  scale: [
    ["Put the sack on the taxman's scale", 'بوجی را سر ترازوی مأمور مالیه بمان'],
    ['Walk to him and press {E}', 'پیشش برو و {E} را بزن'],
  ],
  cart: [
    ['Load the sack on the cart', 'بوجی را سر کراچی بار کن'],
    ['Press {E} at the cart', 'پیش کراچی {E} را بزن'],
  ],
  market: [
    ['Dig the last piece', 'توته آخر را بکن'],
    ['Hold {E} at the earth, but only while the sign is green', 'پیش خاک {E} را بگیر، مگر فقط تا نشان سبز است'],
  ],
  climb: [
    ['Go up to the potato market', 'بالا به بازار کچالو برو'],
    ['Press {E} at the ladder', 'پیش زینه {E} را بزن'],
  ],
  store: [
    ['Put down the last crate of rifles', 'صندوق آخر تفنگ‌ها را بمان'],
    ['Carry it to the other crates and press {E}', 'پیش صندوق‌های دیگر ببرش و {E} را بزن'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export const digTo = (p: Pick): [Pair, Pair] => [CELLAR[p].go, GOAL.wall[1]];
export const fill = (n: number, fa: string): [Pair, Pair] => [
  [`Fill the sacks: ${n} of 3`, `بوجی‌ها را پر کن: ${fa} از ۳`],
  ['Hold {E} at the sack. Let go when the needle is in the green', 'پیش بوجی {E} را بگیر. وقتی عقربه در سبز آمد، ایلایش کن'],
];
export const lampsLeft = (n: number, fa: string): [Pair, Pair] => [
  [`Put out the lamps: ${n} left`, `چراغ‌ها را گل کن: ${fa} مانده`],
  ['Press {E} at a lamp', 'پیش چراغ {E} را بزن'],
];
export const menLeft = (n: number, fa: string): [Pair, Pair] => [
  [`Knock out the two men: ${n} left`, `آن دو نفر را بینداز: ${fa} مانده`],
  ['Creep with {C}. From behind press {E}. If they see you: {Click}', 'با {C} خم برو. از پشت {E} را بزن. اگر دیدندت: {Click}'],
];
/** What E does, and the names on the marks. */
export const DO = {
  wall: ['Knocking', 'تک‌تک'],
  take: ['Take this way', 'همین راه را بگیر'],
  back: ['Knock back', 'تو هم بزن'],
  earth: ['Earth', 'خاک'],
  dig: ['Hold: dig', 'بگیر: کندن'],
  bucket: ['Bucket', 'سطل'],
  bail: ['Bail water', 'آب را بیرون کن'],
  shelf: ['Shelf', 'الماری'],
  push: ['Push', 'تیله کن'],
  sack: ['Empty sack', 'بوجی خالی'],
  fill: ['Hold: fill the sack', 'بگیر: بوجی را پر کن'],
  ladder: ['Ladder', 'زینه'],
  climb: ['Go up', 'بالا برو'],
  tax: ["Taxman's scale", 'ترازوی مأمور مالیه'],
  put: ['Put the sack on it', 'بوجی را بمان'],
  cart: ['Cart', 'کراچی'],
  load: ['Load the sack', 'بوجی را بار کن'],
  lamp: ['Lamp', 'چراغ'],
  out: ['Put it out', 'گلش کن'],
  down: ['Knock him out', 'بیندازش'],
  man: ['Counting sacks', 'بوجی حساب می‌کند'],
  crates: ['Rifles', 'تفنگ‌ها'],
  set: ['Put the crate down', 'صندوق را بمان'],
} satisfies Record<string, Pair>;
export const SAFE = {
  thunder: ['Thunder! Dig now', 'آسمان می‌غرد! حالا بکن'],
  hammer: ['The hammer is ringing! Dig now', 'چکش می‌زند! حالا بکن'],
  truck: ['A truck is passing! Dig now', 'لاری تیر می‌شود! حالا بکن'],
} satisfies Record<string, Pair>;
export const TEACH = {
  dig: ['Green: hold {E} and dig. Red: let go', 'سبز: {E} را بگیر و بکن. سرخ: ایلایش کن'] as Pair,
  creep: ['{C} to creep up on him', 'با {C} خم شو و آهسته نزدیکش برو'] as Pair,
  hit: ['{Click} to hit, {Q} to guard', '{Click} زدن، {Q} دفاع'] as Pair,
};
export const SCALE = {
  title: ['The scale', 'ترازو'] as Pair,
  limit: ['Taxman: no sack over 50 kg', 'مأمور مالیه: هیچ بوجی بالاتر از ۵۰ کیلو نباشد'] as Pair,
  kg: ['kg', 'کیلو'] as Pair,
};
export const LOST = {
  heard: [
    ['They heard the pick three times and came down.', 'صدای کلنگ را سه بار شنیدند و پایین آمدند.'],
    ['Let go of {E} before the green bar is empty, and wait for the next thunder.', 'پیش از خلاص شدن خط سبز {E} را ایلا کن، و تا غرش دیگر صبر کن.'],
  ],
  tunnel: [
    ['The two men found the tunnel and called the guards.', 'آن دو نفر تونل را پیدا کردند و پیره‌دارها را صدا زدند.'],
    ['Put out the lamps at once. Then come from behind.', 'زود چراغ‌ها را گل کن. باز از پشت بیا.'],
  ],
  fists: [
    ['The two men knocked you down.', 'آن دو نفر ترا انداختند.'],
    ["Creep up from behind in the dark and press {E}. Then you won't need your fists.", 'در تاریکی از پشت آهسته نزدیک شو و {E} را بزن. باز مشت کار نیست.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
/** What the card at the end counts. */
export const FACTS = { rifles: ['Rifles hidden', 'تفنگ‌های پنهان‌شده'], heard: ['Blows they heard', 'ضربه‌هایی که کسی شنید'] } satisfies Record<
  string,
  [string, string]
>;
