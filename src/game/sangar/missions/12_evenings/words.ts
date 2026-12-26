import { digits, type Pair } from '../../../../core/read';
import { B, HERO as H, HERO_DARI as HD, K, THEM, type Line } from '../../words';
/** All that is spoken, asked and shown in Three Wrong Evenings. */
export const ME = '*me',
  PAL = '*pal';
export type Friend = 'daud' | 'sima' | 'anwar';
export type Place = 'bus' | 'field' | 'market';
export const FRIENDS: Record<Friend, { name: Pair; job: Pair }> = {
  daud: { name: ['Daud', 'داوود'], job: ['the driver', 'دریور'] },
  sima: { name: ['Sima', 'سیما'], job: ['the nurse', 'نرس'] },
  anwar: { name: ['Anwar', 'انور'], job: ['the tailor', 'خیاط'] },
};
export const PLACES: Record<Place, Pair> = {
  bus: ['Bus station', 'ترمینل'],
  field: ['Football pitch', 'میدان فوتبال'],
  market: ['Potato market', 'بازار کچالو'],
};
const IN: Record<Place, Pair> = {
  bus: ['at the bus station', 'در ترمینل'],
  field: ['on the football pitch', 'در میدان فوتبال'],
  market: ['at the potato market', 'در بازار کچالو'],
};
const D = 'Daud',
  S = 'Sima',
  A = 'Anwar',
  M = 'Musa',
  G = THEM.one;
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Three Wrong Evenings',
  dari: 'سه شام دروغ',
  sub: ['Somebody tells Qader our plans. Find out who.', 'کسی نقشه‌های ما را به قادر می‌گوید. بفهم که کیست.'],
  why: [
    'Qader knew our plan. Only three friends had heard it. Tell each friend a different lie, and see which lie reaches Qader.',
    'قادر نقشه ما را می‌دانست. تنها سه رفیق خبر داشتند. به هر رفیق یک دروغ جدا بگو، و ببین کدام دروغ به قادر می‌رسد.',
  ],
};
export const HINT: Pair = [
  'Somebody tells Commander Qader our plans. A quiet riddle on three evenings.',
  'کسی نقشه‌های ما را به قومندان قادر می‌گوید. یک چیستان آرام در سه شام.',
];
export const TEA = {
  waited: [
    PAL,
    `Last night we took our rifles to the caves. ${B}'s soldiers were already waiting on the road.`,
    'دیشب پشت تفنگ‌های پت‌شده خود رفتیم. عسکرهای قومندان قادر از پیش منتظر ما بودند.',
    6.7,
  ],
  knew: [ME, 'So somebody told him our plan. And only three friends knew it.', 'پس کسی نقشه ما را برایش گفته. و تنها سه رفیق خبر داشتند.', 5.4],
  three: [
    K,
    'Daud the driver, Sima the nurse and Anwar the tailor. All three are good people!',
    'داوود دریور، سیمای نرس و انور خیاط. هر سه آدم‌های خوب استند!',
    6.3,
  ],
  plan: [
    ME,
    "I'll tell each of them a different hiding place for our rifles. All three will be lies.",
    'به هر کدام یک جای نو و جدا می‌گویم که تفنگ‌ها آنجا پت است. هر سه دروغ است.',
    7.3,
  ],
  see: [
    ME,
    "Tonight we'll watch where the soldiers search. Then we'll know which lie reached Qader.",
    'امشب می‌بینیم که عسکرها کجا را می‌پالند. باز می‌فهمیم گپ کدام رفیق به قادر رسیده.',
    6.7,
  ],
  sleep: [K, 'Good. But tell me nothing. I talk in my sleep!', 'خوب است. مگر به مه هیچ نگو. مه در خو گپ می‌زنم!', 4.7],
} satisfies Record<string, Line>;
/** What each friend says when he is met, and when he has heard the lie. */
export const TALK: Record<Friend, { hello: Line; bye: Line }> = {
  daud: {
    hello: [D, `Salaam, ${H}. My bus is ready. Where are our rifles now?`, `سلام، ${HD}. بسم تیار است. تفنگ‌های ما حالا کجاست؟`, 5],
    bye: [
      D,
      "Good. I won't tell anybody. My bus is my home. I'll sleep in it tonight, all alone.",
      'خوب است. به هیچ‌کس نمی‌گویم. خانه‌ام همین بس است. امشب هم در آن خو می‌کنم، تنهای تنها.',
      7.3,
    ],
  },
  sima: {
    hello: [S, `Quick, ${H}, my shift starts soon. Where are our rifles now?`, `زود شو، ${HD}، کارم زود شروع می‌شود. تفنگ‌های ما حالا کجاست؟`, 5],
    bye: [
      S,
      "Good. I won't tell anybody. I work all night, and my patients will be asleep.",
      'خوب است. به هیچ‌کس نمی‌گویم. تمام شب کار می‌کنم، و مریض‌هایم خواب می‌باشند.',
      6.3,
    ],
  },
  anwar: {
    hello: [A, `Come in, ${H}. Your jacket is not ready yet. Where are our rifles now?`, `بیا، ${HD}. جاکتت هنوز تیار نیست. تفنگ‌های ما حالا کجاست؟`, 6],
    bye: [
      A,
      "Good. I'll tell no stranger. I'm going straight home now, my brother Musa is cooking.",
      'خوب است. به هیچ بیگانه نمی‌گویم. حالا راست خانه می‌روم، بیادرم موسی نان پخته می‌کند.',
      7,
    ],
  },
};
export const lie = (p: Place): Line => [
  ME,
  `Our rifles are ${IN[p][0]} tonight. Please stay at home and tell nobody.`,
  `تفنگ‌های ما امشب ${IN[p][1]} است. لطفاً خانه باش و به هیچ‌کس نگو.`,
  5.4,
];
export const HILL = {
  look: [
    PAL,
    "From here we can see all three places. They're empty at night, so nobody will get hurt.",
    'از اینجا هر سه جای معلوم می‌شود. شب خالی استند، پس به کسی چیزی نمی‌شود.',
    6.7,
  ],
  cars: [PAL, 'There, lights! Those are Dark Army cars. Watch where they go.', `اونه، چراغ‌ها! موترهای ${THEM.dari} است. ببین کجا می‌روند.`, 5.7],
  stop: [ME, "They've stopped.", 'ایستاد شدند.', 2.4],
} satisfies Record<string, Line>;
export const SEARCH: Record<Place, Line> = {
  bus: [G, 'No rifles here, sir. Only an old tyre!', 'تفنگ نیست، صاحب. تنها یک تایر کهنه است!', 4],
  field: [G, 'No rifles here, sir. Only a flat football!', 'تفنگ نیست، صاحب. تنها یک توپ بی‌باد است!', 4],
  market: [G, 'No rifles here, sir. Only potatoes!', 'تفنگ نیست، صاحب. تنها کچالو است!', 3.4],
};
export const WHO = {
  sad: [PAL, "Anwar? He'd never help Qader!", 'انور؟ او هیچ‌وقت به قادر کمک نمی‌کند!', 3.4],
  home: [
    ME,
    "No. But he goes home and talks. Perhaps someone there passes it on. Tomorrow I'll follow him.",
    'نی. مگر خانه می‌رود و آنجا گپ می‌زند. شاید کسی در خانه می‌شنود. صبا پشتش می‌روم.',
    7.7,
  ],
} satisfies Record<string, Line>;
export const SECOND = {
  school: [
    ME,
    'Anwar, tomorrow night our rifles will be in the empty school. Tell nobody.',
    'انور، صبا شب تفنگ‌های ما در یک مکتب خالی پت است. به هیچ‌کس نگو.',
    5.4,
  ],
  home: [A, "In the school. Good. I'm going home now. Musa doesn't like cold soup.", 'در مکتب. خوب است. حالا خانه می‌روم. موسی شوربای یخ را خوش ندارد.', 6.3],
  back: [A, 'Hm? Is somebody there?', 'هه؟ کسی است؟', 2.7],
} satisfies Record<string, Line>;
export const WINDOW = {
  secret: [A, 'Musa, I have to tell you something. But it stays between us.', 'موسی، یک گپ برت دارم. مگر بین ما و تو باشد.', 5.4],
  eat: [M, 'Of course, brother. Sit down and eat.', 'خاطرت جمع، بیادر. بشین، نان بخور.', 3.7],
  school: [A, 'Tomorrow night our rifles will be in the empty school.', 'صبا شب تفنگ‌های ما در یک مکتب خالی پت است.', 4.4],
  bread: [M, "In the school? Hm. I'm going out to buy bread.", 'در مکتب؟ هممم. مه بیرون می‌روم که نان بخرم.', 5],
  there: [A, "But there's bread on the table!", 'مگر نان سر دسترخوان است!', 3.7],
  more: [M, "Then I'll buy more bread.", 'پس دیگر هم می‌خرم.', 3.4],
  hero: [
    ME,
    'Anwar tells his brother Musa everything. And now Musa is going out into the dark.',
    'انور همه چیز را به بیادرش موسی می‌گوید. و حالا موسی در تاریکی بیرون می‌رود.',
    6.3,
  ],
} satisfies Record<string, Line>;
export const GUARD = {
  who: [G, "Who's there? Ah, Musa. You're late. What did your brother tell you?", 'کیست؟ ها، موسی. ناوقت آمدی. بیادرت برت چی گفت؟', 6],
  news: [M, 'Tomorrow night the rifles will be in the empty school.', 'صبا شب تفنگ‌ها در یک مکتب خالی پت است.', 4.4],
  angry: [G, 'Last night we found nothing! Commander Qader is angry.', 'دیشب هیچ نیافتیم! قومندان قادر قهر است.', 4.4],
  son: [
    M,
    "Please, let me see my son. Yunus has served on Qader's hill, Shahr-e Gholghola, for two months.",
    'لطفاً، بگذار بچه‌ام را ببینم. یونس دو ماه است که سر شهر غلغله عسکر است.',
    7,
  ],
  stays: [G, 'Yunus stays up there. Bring us news, and nothing will happen to him.', 'یونس همان بالا می‌ماند. برای ما خبر بیار، باز برایش هیچ نمی‌شود.', 5.4],
  hands: [
    G,
    `And find out where ${H} is. Commander Qader wants to catch him with his own hands.`,
    `و بفهم که ${HD} کجاست. قومندان قادر می‌خواهد ${HD} را خودش بگیرد، با دست‌های خودش.`,
    7,
  ],
  hero: [
    ME,
    "So it's Musa. They have his son, so he gives them our secrets. Now I know enough.",
    'پس موسی است. بچه‌اش پیش‌شان است، از همین خاطر رازهای ما را برایشان می‌گوید. همین‌قدر بس است.',
    7.3,
  ],
} satisfies Record<string, Line>;
export const THIRD = {
  every: [
    ME,
    'Musa tells Qader everything he hears. So tonight we choose what he hears.',
    'موسی هر چه بشنود، به قادر می‌رساند. پس امشب ما می‌گوییم که چی بشنود.',
    5.7,
  ],
  want: [
    PAL,
    'I want Qader to come himself. With only a few soldiers, and far from any houses.',
    'می‌خواهم قادر خودش بیاید. همرای چند عسکر، و در یک جای دور از خانه‌ها.',
    6.3,
  ],
  bait: [
    ME,
    "He wants to catch me himself, so he'll come himself. We both know that path from when we were boys, and there are no houses near it.",
    'می‌خواهد مرا خودش بگیرد. پس خودش می‌آید. مه و قادر هر دو آن راه را از بچگی بلد استیم، و هیچ خانه نزدیکش نیست.',
    10.3,
  ],
  ready: [
    PAL,
    "And his other soldiers will search the empty school! We'll get to the path first.",
    'و عسکرهای دیگرش مکتب خالی را می‌پالند! ما پیش از او آنجا می‌باشیم.',
    6.7,
  ],
  tell: [ME, "Anwar, tonight I'll walk alone on the old path behind Shahr-e Gholghola.", 'انور، امشب تک و تنها از راه کهنه پشت شهر غلغله می‌روم.', 5.7],
  care: [A, 'Alone? Take care of yourself!', 'تنها؟ هوشت باشد!', 3],
} satisfies Record<string, Line>;
export const PATH = {
  hide: [PAL, "They'll come down this path. Get behind the stones and stay low.", 'از همین راه پایین می‌آیند. پشت سنگ‌ها برو و خم باش.', 5.4],
  lamps: [
    PAL,
    'I can see lamps. The man in front is Qader. He really has come himself!',
    'چراغ‌ها را می‌بینم. آن که پیش‌پیش می‌آید، قادر است. راستی خودش آمده!',
    5.7,
  ],
  call: [B, `${H}! I know you are here. I showed you this path when we were boys.`, `${HD}! می‌دانم که اینجا استی. این راه را در بچگی مه برت نشان دادم.`, 6.3],
  goat: [ME, 'No, I showed it to you. And you were afraid of the goats.', 'نی، مه برت نشان دادم. و تو از بزها می‌ترسیدی.', 5.7],
  take: [B, `Soldiers, catch ${H}! Alive!`, `عسکرها، ${HD} را بگیرید! زنده!`, 2.7],
  back: [B, "A trap! Hold them here! I'm going back up!", 'دام است! همین‌جا بگیریدشان! مه پس بالا می‌روم!', 4.7],
  run: [PAL, "He's running! Let him go. One day he'll face a judge.", 'می‌گریزد! بمانش که برود. یک روز پیش قاضی ایستاد می‌شود.', 4.6],
  fell: [PAL, "It's quiet. Look, he dropped something on the path.", 'آرام شد. سیل کن، چیزی از پیشش سر راه افتاده.', 4.7],
  map: [ME, "His map! We'll look at it in the tea house.", 'نقشه‌اش! در چایخانه سیلش می‌کنیم.', 5],
} satisfies Record<string, Line>;
export const LAST = {
  map: [
    ME,
    "Look at Qader's map. He knows all our old paths, and now he's putting a guard on each one.",
    'نقشه قادر را ببین. او همه راه‌های بچگی ما را بلد است، و حالا سر هر کدام یک پیره‌دار می‌ماند.',
    7.6,
  ],
  cellar: [
    PAL,
    "But the cellars, the old rooms under the bazaar, aren't on his map. He doesn't know about them!",
    'مگر زیرخانه‌ها، همان اتاق‌های کهنه زیر بازار، در نقشه‌اش نیست. از آن‌ها خبر ندارد!',
    7.7,
  ],
  keep: [ME, "Good. When we attack Shahr-e Gholghola, we'll go that way.", 'خوب است. وقتی سر شهر غلغله حمله کنیم، از همان راه می‌رویم.', 5],
  anwar: [A, 'This is my brother. He wants to tell you something himself.', 'این بیادرم است. می‌خواهد خودش یک گپ برتان بگوید.', 5],
  me: [
    M,
    'It was me. They took my grown son Yunus and made him a soldier on Shahr-e Gholghola.',
    'مه بودم. بچه جوانم یونس را بردند و سر شهر غلغله عسکرش ساختند.',
    7,
  ],
  lamp: [
    M,
    "For every secret they let me stand below the hill and see my son's light up there. I am ashamed.",
    'برای هر راز مرا می‌ماندند که پای تپه ایستاد شوم و از دور چراغ پیره‌داری بچه‌ام را ببینم. می‌شرمم.',
    8,
  ],
  bring: [ME, "We'll bring Yunus home, Musa. But no more secrets for Qader.", 'یونس را خانه می‌آریم، موسی. مگر دیگر هیچ رازی به قادر نبر.', 5.4],
  village: [M, "Thank you. Bring me my boy, and I'll cook for all of you.", 'تشکر. بچه‌ام را بیارید، باز برای همه‌تان نان پخته می‌کنم.', 5.4],
  carry: [
    M,
    'You really were on that path, so Qader still believes me. One more lie? With pleasure!',
    'تو راستی سر همان راه بودی، پس قادر هنوز سرم باور دارد. یک دروغ دیگر؟ به سر و چشم!',
    6.7,
  ],
  nobody: [K, 'And why did nobody tell me anything?', 'و چرا به مه هیچ‌کس چیزی نگفت؟', 3.7],
  sleep: [PAL, 'You talk in your sleep, Kaka.', 'تو در خو گپ می‌زنی، کاکا.', 3.4],
} satisfies Record<string, Line>;
/** The page: who was told what. */
export const PAGE = {
  title: ['Who was told what?', 'به کی چی گفتیم؟'] as Pair,
  came: ['Soldiers came here', 'عسکرها اینجا آمدند'] as Pair,
  none: ['Nobody came here', 'هیچ‌کس اینجا نیامد'] as Pair,
  notes: ['What we know', 'چی می‌دانیم'] as Pair,
};
export const NOTES: Record<'anwar' | 'musa' | 'hands' | 'bait', Pair> = {
  anwar: ['Anwar tells his brother Musa everything.', 'انور همه چیز را به بیادرش موسی می‌گوید.'],
  musa: ["Musa tells it all to Qader's guard. They have his son Yunus.", 'موسی همه چیز را به پیره‌دارِ قومندان قادر می‌گوید. بچه‌اش یونس پیش قادر است.'],
  hands: [`Qader wants to catch ${H} himself.`, `قادر می‌خواهد ${HD} را خودش بگیرد.`],
  bait: [`Qader now thinks ${H} will walk alone on the old path tonight.`, `قادر حالا فکر می‌کند: ${HD} امشب تک و تنها از راه کهنه می‌رود.`],
};
export const ASK = {
  place: (f: Friend): Pair => [`Which hiding place will you tell ${FRIENDS[f].name[0]}?`, `به ${FRIENDS[f].name[1]} کدام جای را می‌گویی؟`],
  who: (p: Place): Pair => [
    `The soldiers searched ${IN[p][0]}. Which friend heard that lie?`,
    `عسکرها ${IN[p][1]} پالیدند. این جای را به کدام رفیق گفته بودی؟`,
  ],
  bait: ['Musa carries your next words to Qader. What should Qader hear?', 'موسی گپ دیگرت را به قادر می‌برد. قادر چی بشنود؟'] as Pair,
  want: [
    'It must bring Qader himself, with few soldiers, far from any houses.',
    'این گپ باید خود قادر را بیارد، همرای چند عسکر، در یک جای دور از خانه‌ها.',
  ] as Pair,
  musa: ['What happens to Musa?', 'همرای موسی چی کنیم؟'] as Pair,
};
export const TWICE = (p: Place, f: Friend): Pair => [
  `${FRIENDS[f].name[0]} already heard "${PLACES[p][0]}". If two friends hear the same place, we will not know who talked. Choose another one.`,
  `${FRIENDS[f].name[1]} پیش از این «${PLACES[p][1]}» را شنیده. اگر دو رفیق یک جای را بشنوند، نمی‌فهمیم گپ از کی رسیده. یکی دیگر را بگیر.`,
];
export const NOT = (f: Friend, p: Place, raid: Place): Pair => [
  `No. ${FRIENDS[f].name[0]} heard "${PLACES[p][0]}", and nobody came there. The soldiers were ${IN[raid][0]}. Look at the page: who did you tell about that place?`,
  `نی. ${FRIENDS[f].name[1]} «${PLACES[p][1]}» را شنید، و آنجا هیچ‌کس نیامد. عسکرها ${IN[raid][1]} بودند. صفحه را ببین: آن جای را به کی گفته بودی؟`,
];
export const YES = (p: Place): Pair => [`Right. Only Anwar heard "${PLACES[p][0]}".`, `درست است. تنها انور «${PLACES[p][1]}» را شنید.`];
/** What Qader could hear. The second one is right. */
export const BAITS: { text: Pair; why: Pair | null }[] = [
  {
    text: ['"The rifles are in the tea house."', '«تفنگ‌ها در چایخانه است.»'],
    why: [
      'No. For rifles he will send forty soldiers and stay on his hill. And there are houses all around the tea house. What does Qader want to do himself?',
      'نی. برای تفنگ‌ها چهل عسکر روان می‌کند و خودش سر تپه می‌ماند. و چارطرف چایخانه پر از خانه است. قادر کدام کار را خودش می‌خواهد بکند؟',
    ],
  },
  { text: [`"${H} walks alone on the old path behind Shahr-e Gholghola."`, `«${HD} تک و تنها از راه کهنه پشت شهر غلغله می‌رود.»`], why: null },
  {
    text: ['"The whole team sleeps at the bus station."', '«تمام گروه در ترمینل خو می‌کند.»'],
    why: [
      'No. Against the whole team he will send all his soldiers. We want only a few. Look at the page: who does Qader want to catch himself?',
      'نی. در برابر تمام گروه همه عسکرهایش را روان می‌کند. می‌خواهیم همرای چند عسکر بیاید. صفحه را ببین: قادر کی را خودش می‌خواهد بگیرد؟',
    ],
  },
];
export const FATE: { text: Pair; then: Pair }[] = [
  {
    text: ['He tells the guard he is ill, and goes to a safe village.', 'به پیره‌دار می‌گوید مریض است، و به یک قریه امن می‌رود.'],
    then: [
      'A family below the hill will trust us. When we attack, they will help our hurt friends.',
      'یک فامیل پای تپه سر ما باور می‌کند. وقتی حمله کنیم، زخم رفیق‌های ما را بسته می‌کند.',
    ],
  },
  {
    text: ['Qader still believes him. He stays and carries one last lie.', 'قادر هنوز سرش باور دارد. می‌ماند و یک دروغ آخر می‌برد.'],
    then: [
      'Qader will send guards to the wrong place. When we attack, fewer men will stand at his gate.',
      'قادر پیره‌دارها را به جای غلط روان می‌کند. وقتی حمله کنیم، پیش دروازه‌اش نفر کمتر می‌باشد.',
    ],
  },
];
export const GOAL = {
  tell: (f: Friend): [Pair, Pair] => [
    [
      `Tell ${FRIENDS[f].name[0]} ${FRIENDS[f].job[0]} a lie`,
      `به ${f === 'sima' ? 'سیمای نرس' : `${FRIENDS[f].name[1]} ${FRIENDS[f].job[1]}`} یک جای دروغی بگو`,
    ],
    f === 'daud'
      ? ['He is at his bus, across the road from the tea house', 'پهلوی بسش ایستاده، آن طرف سرک، روبه‌روی چایخانه']
      : f === 'sima'
        ? ['She is at the pharmacy, down the bazaar', 'پیش دواخانه ایستاده، پایین در بازار']
        : ['He is at his shop, further down the bazaar', 'پیش دکانش ایستاده، پایین‌تر در بازار'],
  ],
  watch: [
    ['Watch where the soldiers go', 'ببین عسکرها کجا می‌روند'],
    ['Look down at the town. {RightClick} to look closer', 'پایین طرف شهر سیل کن. {RightClick} نزدیک‌تر نشان می‌دهد'],
  ] as [Pair, Pair],
  tell2: [
    ['Tell Anwar a new lie', 'به انور یک جای دروغی نو بگو'],
    ['He is closing his shop', 'دکانش را بند می‌کند'],
  ] as [Pair, Pair],
  follow: [
    ['Follow Anwar home. He must not see you', 'تا خانه پشت انور برو. نباید ببیندت'],
    ['Stay behind him. Stand still when he looks back', 'پشت سرش باش. وقتی پس سیل کرد، شور نخور'],
  ] as [Pair, Pair],
  window: [
    ['Listen at the window', 'پیش کلکین گوش بگیر'],
    ['Go to the marker and crouch with {C}', 'پیش نشانی برو و با {C} خم شو'],
  ] as [Pair, Pair],
  musa: [
    ['Follow Musa. He must not see you', 'پشت موسی برو. نباید ببیندت'],
    ['Stay behind him. Stand still when he looks back', 'پشت سرش باش. وقتی پس سیل کرد، شور نخور'],
  ] as [Pair, Pair],
  near: [
    ['Hide behind the corner and listen', 'پشت کنج پت شو و گوش بگیر'],
    ['Go to the marker. Musa is talking to a guard', 'پیش نشانی برو. موسی همرای یک پیره‌دار گپ می‌زند'],
  ] as [Pair, Pair],
  hide: [
    ['Hide behind the stones', 'پشت سنگ‌ها پت شو'],
    ['Go to the marker and crouch with {C}', 'پیش نشانی برو و با {C} خم شو'],
  ] as [Pair, Pair],
  wait: [
    ['Stay low and wait for Qader', 'خم باش و منتظر قادر شو'],
    ['He comes down the path', 'از راه پایین می‌آید'],
  ] as [Pair, Pair],
  fight: (n: number): [Pair, Pair] => [
    ["Stop Qader's soldiers", 'جلو عسکرهای قادر را بگیر'],
    [`${n} left. {RightClick} aim, {Click} shoot`, `${digits(n)} مانده. {RightClick} نشان بگیر، {Click} بزن`],
  ],
  map: [
    ['See what Qader lost', 'ببین چی از پیش قادر افتاده'],
    ['It is on the path', 'سر راه افتاده'],
  ] as [Pair, Pair],
};
export const DO = {
  talk: (f: Friend): Pair => [`Talk to ${FRIENDS[f].name[0]}`, `همرای ${FRIENDS[f].name[1]} گپ بزن`],
  map: ["Take Qader's map", 'نقشه قادر را بگیر'] as Pair,
};
export const MARK = {
  friend: (f: Friend): Pair => FRIENDS[f].name,
  cars: ['Dark Army', THEM.dari] as Pair,
  musa: ['Musa', 'موسی'] as Pair,
  window: ['Window', 'کلکین'] as Pair,
  corner: ['Corner', 'کنج'] as Pair,
  stones: ['Stones', 'سنگ‌ها'] as Pair,
  map: ["Qader's map", 'نقشه قادر'] as Pair,
  qader: ['Qader', 'قادر'] as Pair,
};
export const METER = {
  calm: { anwar: ['Anwar has not noticed you', 'انور خبر نشده'], musa: ['Musa has not noticed you', 'موسی خبر نشده'] } as Record<string, Pair>,
  look: {
    anwar: ['Anwar is looking back. Stand still!', 'انور پس سیل می‌کند. شور نخور!'],
    musa: ['Musa is looking back. Stand still!', 'موسی پس سیل می‌کند. شور نخور!'],
  } as Record<string, Pair>,
  near: ['Too close. Let him walk ahead', 'بسیار نزدیک. بگذار پیش برود'] as Pair,
  unsure: ['He thinks somebody is there', 'فکر می‌کند کسی است'] as Pair,
  far: ['Too far. Get closer', 'بسیار دور. نزدیک‌تر برو'] as Pair,
};
export const LOST = {
  seen: {
    anwar: ['Anwar saw you. Now he will say nothing at home.', 'انور ترا دید. حالا در خانه هیچ نمی‌گوید.'],
    musa: ['Musa saw you. Now he will not go to the guard.', 'موسی ترا دید. حالا پیش پیره‌دار نمی‌رود.'],
  } as Record<string, Pair>,
  gone: {
    anwar: ['You lost Anwar in the lanes.', 'انور را در کوچه‌ها گم کردی.'],
    musa: ['You lost Musa in the dark.', 'موسی را در تاریکی گم کردی.'],
  } as Record<string, Pair>,
};
export const TIP = {
  still: [
    'Stay about fifteen metres behind. When the meter turns red, let go of all keys.',
    'پانزده متر پشت سرش باش. وقتی نشان سرخ شد، همه دکمه‌ها را ایلا کن.',
  ] as Pair,
  gone: ['Stay about fifteen metres behind. His marker shows where he is.', 'پانزده متر پشت سرش باش. نشانی‌اش می‌گوید کجاست.'] as Pair,
  fight: ['Stay low behind the stones with {C}. Stand up only to shoot.', 'با {C} پشت سنگ‌ها خم باش. تنها برای زدن بالا شو.'] as Pair,
};
export const TEACH = {
  zoom: ['{RightClick} to look closer', '{RightClick} تا نزدیک‌تر ببینی'] as Pair,
  low: ['{C} to crouch', '{C} تا خم شوی'] as Pair,
  aim: ['{RightClick} to aim, {Click} to shoot', '{RightClick} تا نشان بگیری، {Click} تا بزنی'] as Pair,
};
/** Said when he is stuck. */
export const NUDGE = {
  daud: [K, 'Daud is at his bus, across the road.', 'داوود پهلوی بسش ایستاده، آن طرف سرک.'],
  sima: [K, 'Sima is at the pharmacy. Walk down the bazaar.', 'سیما پیش دواخانه است. در بازار پایین برو.'],
  anwar: [K, 'Anwar is at his shop, a little further down the bazaar.', 'انور پیش دکانش است، کمی پایین‌تر در بازار.'],
  watch: [PAL, 'Look for the lights of the cars on the road.', 'چراغ‌های موترها را سر سرک بپال.'],
  behind: [ME, "I have to follow him, or I'll lose him.", 'باید پشتش بروم، اگر نه گمش می‌کنم.'],
  window: [ME, 'I have to get to the window and crouch.', 'باید پیش کلکین بروم و خم شوم.'],
  corner: [ME, 'I can hear them from behind that corner.', 'پشت آن کنج صدایشان می‌آید.'],
  stones: [PAL, 'Here, behind the stones. Get down.', 'اینجا، پشت سنگ‌ها. خم شو.'],
  fight: [PAL, 'Look for their lamps up the path.', 'چراغ‌هایشان را بالا سر راه بپال.'],
  map: [PAL, "It's up there on the path.", 'همان بالا سر راه افتاده.'],
} as const;
/** On a black screen, between the evenings. */
export const EVENING: Pair[] = [
  ['The first evening', 'شام اول'],
  ['The second evening', 'شام دوم'],
  ['The third evening', 'شام سوم'],
];
export const FACTS = {
  wrong: ['Wrong guesses', 'حدس‌های غلط'],
  musa: ['Musa', 'موسی'],
  village: ['in a safe village', 'در یک قریه امن'],
  carry: ['carries one last lie', 'یک دروغ آخر می‌برد'],
} satisfies Record<string, Pair>;
/** Written on Qader's map. */
export const CHART = {
  title: ["Qader's map", 'نقشه قادر'] as Pair,
  fort: ['Shahr-e Gholghola', 'شهر غلغله'] as Pair,
  guard: ['a guard on every path', 'سر هر راه یک پیره‌دار'] as Pair,
  bazaar: ['Bazaar', 'بازار'] as Pair,
  none: ['He does not know the cellars!', 'از زیرخانه‌ها خبر ندارد!'] as Pair,
};
