import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import type { Said } from '../../../run';
import { N, THEM, type Line } from '../../words';
/** All that is spoken and shown in Bread for a Wolf. English and Dari say the same. */
export const SHEPHERD = 'The shepherd',
  ONE = 'First hunter',
  TWO = 'Second hunter';
const ARMY = THEM.group;
/** Over every goal. */
export const PURPOSE: Pair = ['Find Gorgak'];
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Bread for a Wolf',
  dari: 'نان برای یک گرگ',
  sub: ['Gorgak the wolf is alive. Find him.', 'گرگک زنده است. پیش از شکارچی‌ها پیدایش کن.'],
  why: [
    `Your wolf Gorgak ran away hurt the night ${ARMY} came. Now a shepherd is missing bread, but no sheep. Find Gorgak.`,
    `گرگت، گرگک، همان شبی که ${THEM.dari} آمد زخمی گریخت. دو شکارچی با جال دنبالش می‌گردند. پیش از آن‌ها پیدایش کن.`,
  ],
};
export const HINT: Pair = [
  "A shepherd is missing bread, but no sheep. Follow Gorgak's tracks to the caves of Qoul-i Akram.",
  'نان یک چوپان گم می‌شود، مگر گوسفندش نی. رد پای گرگک را تا مغاره‌های قول اکرم دنبال کن.',
];
export const HERDER = {
  thief: [
    SHEPHERD,
    "Every night a thief takes my bread. My sheep are right beside it, and he doesn't touch one.",
    'هر شب یک دزد نانم را می‌برد. گوسفندهایم پهلویش استند، و او به یکی هم دست نمی‌زند.',
    6,
  ],
  mine: [N, "That's my wolf. He grew up in my yard, on bread. So he's alive!", 'او گرگ مه است. در حویلی مه با نان کلان شده. پس زنده است!', 5],
  where: [
    SHEPHERD,
    'His tracks begin in the field behind me. They go west, to where my sheep are grazing.',
    'جای پایش از زمین پشت سرم شروع می‌شود. طرف غرب می‌رود، پیش گوسفندهایم.',
    5.6,
  ],
  take: [SHEPHERD, "And take this bread for him. He'll eat it anyway.", 'این نان را هم برایش ببر. به هر حال می‌خوردش.', 3.6],
} satisfies Record<string, Line>;
export const FOUND = {
  first: [N, "A big paw. One foot hardly touches the ground: he's limping.", 'یک پنجه کلان. یک پایش به زمین کم می‌رسد: می‌لنگد.', 4.2],
  bed: [N, 'The grass is flat. He slept here, near the sheep, to keep warm.', 'سبزه خوابیده. اینجا پهلوی گوسفندها خواب کرده تا گرم بماند.', 4.4],
} satisfies Record<string, Line>;
export const FLOCK = {
  good: [N, 'Good. Now there are only hoof prints here.', 'خوب شد. حالا اینجا فقط جای سم مانده.', 3],
  hey: [N, 'Hey, hey! Go!', 'هی، هی! برو!', 1.4],
} satisfies Record<string, Line>;
export const TALK = {
  end: [ONE, 'The tracks stop here. All I see is sheep, sheep and more sheep.', 'جای پا اینجا خلاص شد. فقط گوسفند است و گوسفند.', 4],
  you: [TWO, 'You there! Have you seen a wolf?', 'او بچه! گرگ دیدی؟', 2.6],
  no: [N, "A wolf? If there was a wolf here, I'd be up a tree.", 'گرگ؟ اگر گرگ می‌بود، مه سر درخت می‌بودم.', 4],
} satisfies Record<string, Line>;
export const CALL = {
  shout: [N, 'Gorgak!', 'گرگک!', 1.6],
  still: [N, 'I can only hear my own steps. I have to stand still after I call.', 'فقط صدای پای خودم را می‌شنوم. وقتی صدا کردم باید ایستاد باشم.', 4],
  there: [N, "That's him! He's answering me.", 'خودش است! جوابم را می‌دهد.', 3],
} satisfies Record<string, Line>;
export const MEET = {
  hello: [N, "There you are. Come, eat. It's the bread you like.", 'اینجا استی. بیا، بخور. همان نان است که خوشت می‌آید.', 4.2],
  leg: [N, "Show me your leg. The bullet only scratched it. You'll be fine.", 'پایت را نشان بده. مرمی فقط خراشش داده. پس راه رفته می‌توانی.', 4.8],
  why: [N, 'You ran after their truck, all alone. This time we go together.', 'تنهای تنها دنبال موترشان دویدی. حالا باز یکجا می‌رویم.', 4.4],
} satisfies Record<string, Line>;
export const MEN = {
  two: [
    N,
    "Two men with nets, but no guns. They're guarding some crates. I want to see what's in them.",
    'دو نفر با جال، مگر بی تفنگ. چند صندوق را نگهبانی می‌کنند. می‌خواهم ببینم در آن‌ها چی است.',
    5,
  ],
} satisfies Record<string, Line>;
export const END = {
  empty: [N, 'Two crates, both empty. And numbers in chalk: 55 and 38.', 'دو صندوق، هر دو خالی. و نمبر با تباشیر: ۵۵ و ۳۸.', 4.6],
  home: [N, "Come, Gorgak. We're going home. From now on you walk beside me.", 'بیا، گرگک. خانه می‌رویم. از حالا پهلوی مه راه می‌روی.', 4.4],
} satisfies Record<string, Line>;
type Goal = [goal: Pair, detail: Pair];
export const GOAL = {
  talk: [
    ['Talk to the shepherd', 'با چوپان گپ بزن'],
    ['He stands on the path in front of you'],
  ],
  track: [
    ["Follow Gorgak's tracks", 'رد پای گرگک را دنبال کن'],
    ['Walk from track to track. The next one shines orange.', 'از یک جای پا به دیگرش برو. جای پای بعدی نارنجی می‌درخشد.'],
  ],
  behind: [
    ['Go round behind the sheep', 'دور بزن و پشت گوسفندها برو'],
    [
      'Walk to the marker. From there the sheep can hide the tracks from the hunters.',
      'پیش نشانی برو. از آنجا گوسفندها می‌توانند جای پا را از شکارچی‌ها پنهان کنند.',
    ],
  ],
  sheep: [
    ['Drive the sheep over the tracks', 'گوسفندها را سر جای پا ببر'],
    ['Walk towards the sheep: they move away from you, over the shining tracks.', 'طرف گوسفندها راه برو: از تو دور می‌روند، از سر جای پاهایی که می‌درخشد.'],
  ],
  hill: [
    ['Follow the tracks to the caves', 'رد پا را تا مغاره‌ها دنبال کن'],
    ['Get there before the hunters. The next track shines orange.', 'پیش از شکارچی‌ها برس. جای پای بعدی نارنجی می‌درخشد.'],
  ],
  call: [
    ['Call Gorgak', 'گرگک را صدا کن'],
    ['Press {H} to call. Then stand still and listen.', '{H} را بزن و صدا کن. باز آرام ایستاد شو و گوش بگیر.'],
  ],
  come: [
    ['Go to Gorgak', 'پیش گرگک برو'],
    ['He howled below the caves.', 'از زیر مغاره‌ها زوزه کشید.'],
  ],
  give: [
    ['Give Gorgak the bread', 'نان را به گرگک بده'],
    ['Go close and press {E}.', 'نزدیکش برو و {E} را بزن.'],
  ],
  look: [
    ['Send Gorgak to look at the men', 'گرگک را روان کن که نفرها را ببیند'],
    ['Press {1}. He runs ahead and shows you where they are.', '{1} را بزن. پیش می‌دود، پس می‌آید، و تو می‌بینی کجا استند.'],
  ],
  choose: [
    ['Choose how to get past the two hunters', 'انتخاب کن که چطور از پیش دو شکارچی تیر شوی'],
    [
      '{2} Gorgak lures them away: no fight. {3} Gorgak pulls one down: you fight the other.',
      '{2} گرگک دورشان می‌برد: بدون جنگ. {3} گرگک یکی را می‌اندازد: تو با دیگرش می‌جنگی.',
    ],
  ],
  slip: [
    ['Go to the truck tracks', 'پیش جای تایر موتر برو'],
    ['A truck brought the crates here. The hunters are gone for now. Go.', 'یک موتر صندوق‌ها را اینجا آورده. شکارچی‌ها حالا دور استند: برو.'],
  ],
  fight: [
    ['Beat the two hunters', 'دو شکارچی را بزن'],
    ['{Click} to punch, {RightClick} to hit hard, {Q} to guard. Gorgak helps you.', '{Click} مشت، {RightClick} مشت محکم، {Q} دفاع. گرگک کمکت می‌کند.'],
  ],
  smell: [
    ['Let Gorgak smell the truck tracks', 'بمان که گرگک جای تایر موتر را بوی بگیرد'],
    ['Go to the truck tracks and press {E}.', 'پیش جای تایر موتر برو و {E} را بزن.'],
  ],
  follow: [
    ['Follow Gorgak', 'پشت گرگک برو'],
    ['He smells what the truck brought, and leads you to it.', 'او بوی بار موتر را می‌گیرد و تو را پیشش می‌برد.'],
  ],
} satisfies Record<string, Goal>;
export const LABEL = {
  herder: ['The shepherd', 'چوپان'],
  ask: ['Talk to the shepherd', 'با چوپان گپ بزن'],
  track: ['Next track', 'جای پای بعدی'],
  here: ['Stand here, behind the sheep', 'اینجا ایستاد شو، پشت گوسفندها'],
  over: ['Track', 'جای پا'],
  hunters: ['Hunters', 'شکارچی‌ها'],
  hunter: ['Hunter', 'شکارچی'],
  wolf: ['Gorgak', 'گرگک'],
  bread: ['Give him the bread', 'نان را برایش بده'],
  crates: ['Crates', 'صندوق‌ها'],
  wheels: ['Truck tracks', 'جای تایر موتر'],
  smell: ['Let him smell it', 'بمان که بوی بگیرد'],
  knock: ['Knock him out', 'بی‌هوشش کن'],
} satisfies Record<string, Pair>;
export const count = (n: number, all: number): Pair => [`Tracks covered: ${n} of ${all}`, `جای پای پنهان‌شده: ${digits(n)} از ${digits(all)}`];
export const LOST: [why: Pair, tip: Pair] = [
  ['The hunters saw the tracks and went after Gorgak.', 'شکارچی‌ها جای پا را دیدند و پشت گرگک رفتند.'],
  ['Go round behind the sheep first. Then walk towards them and shout.', 'اول دور بزن و پشت گوسفندها برو. باز طرفشان راه برو و صدا کن.'],
];
/** For the one who was beaten by the hunters. */
export const TIP: Pair = ["Let Gorgak lure the hunters away. Then you don't have to fight.", 'بمان که گرگک شکارچی‌ها را دور ببرد. باز جنگ لازم نیست.'];
/** The button in the moment he needs it. */
export const TEACH = {
  shout: ['{E} to shout: the sheep run', '{E} صدا کن: گوسفندها می‌دوند'],
  call: ['{H} to call Gorgak', '{H} گرگک را صدا کن'],
  look: ['{1} to send Gorgak to look', '{1} گرگک می‌بیند نفرها کجا استند'],
} satisfies Record<string, Pair>;
/** What Jan tells himself when he is stuck. */
export const STUCK = {
  track: [N, 'I should look at the ground. The next track shines orange.', 'باید زمین را ببینم. جای پای بعدی نارنجی می‌درخشد.'],
  behind: [N, 'I need to get round to the far side of the sheep.', 'باید دور گوسفندها بگردم و به طرف دیگرشان برسم.'],
  sheep: [
    [N, 'I need to get behind the sheep and walk towards the shining tracks.', 'باید پشت گوسفندها باشم و طرف جای پاهای درخشان راه بروم.'],
    [N, 'If I shout, the sheep will run further.', 'اگر صدا کنم، گوسفندها دورتر می‌دوند.'],
  ],
  call: [N, 'He knows my voice. I should call him, then stand still.', 'صدایم را می‌شناسد. باید صدایش کنم، و باز ایستاد باشم.'],
  come: [N, "The howl came from below the caves. That's where he is.", 'زوزه از زیر مغاره‌ها آمد. همان‌جا است.'],
  give: [N, 'I need to go right up to him with the bread.', 'باید با نان در دست نزدیکش بروم.'],
  look: [N, 'I should not go alone. Gorgak can look first.', 'نباید تنها بروم. گرگک اول دیده می‌تواند.'],
  choose: [N, 'Gorgak is waiting for my word. He can lure them away, or pull one down.', 'گرگک منتظر گپ مه است. می‌تواند دورشان ببرد، یا یکی را بیندازد.'],
  slip: [N, 'The way is clear. I should get to the truck tracks.', 'راه خالی است. باید پیش جای تایر موتر بروم.'],
  fight: [N, 'One more. They have no guns, only fists.', 'یکی دیگر مانده. تفنگ ندارند، فقط مشت.'],
  smell: [N, 'Gorgak needs to smell the truck tracks. They are beside the small hill.', 'گرگک باید جای تایر موتر را بوی بگیرد. پهلوی تپه خرد است.'],
  follow: [N, 'Gorgak is going ahead. I should stay with him.', 'گرگک پیش می‌رود. باید همرایش باشم.'],
} satisfies Record<string, Said | Said[]>;
export const KEYS = {
  shout: 'Shout at the sheep, talk, give',
  call: 'Call Gorgak',
  look: 'Gorgak looks ahead',
  bark: 'Gorgak barks and lures them away',
  seize: 'Gorgak pulls a man down',
};
/** What the card at the end counts. */
export const FACTS = {
  tracks: ['Tracks found', 'جای پاهایی که یافتی'],
  men: ['The two hunters', 'دو شکارچی'],
  out: ['knocked out', 'بی‌هوش شدند'],
  tricked: ['tricked', 'فریب خوردند'],
} satisfies Record<string, [string, string]>;
