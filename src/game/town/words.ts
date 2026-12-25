import type { Pair } from '../../core/read';
import { THEM } from '../sangar/words';
/** Everything that is said and written in the free play of Sangar. */
export const GUARD = THEM.one,
  LOUD = 'Loudspeaker',
  PHONE = 'Telephone';
/** A rule in short words, once, when it first matters: title and line, each in English and Dari */
export const HINTS = {
  occupied: [
    ['Bamyan is occupied', 'بامیان اشغال است'],
    ['Posts block the roads. Nobody may be outside after ten at night.', 'پوسته‌ها سرک‌ها را بسته‌اند. بعد از ده شب هیچ‌کس نباید بیرون باشد.'],
  ],
  retaken: [
    ['They are back', 'پس آمده‌اند'],
    ['There are more patrols now. Curfew begins at eight.', 'حالا گزمه زیاد است. قیود شبگردی ساعت هشت شروع می‌شود.'],
  ],
  free: [
    ['Bamyan is free', 'بامیان آزاد است'],
    ['The posts are empty. At night a lamp burns on every roof.', 'پوسته‌ها خالی است. شب سر هر بام یک چراغ می‌سوزد.'],
  ],
  post: [
    ['A post', 'پوسته'],
    ['Show your papers at the table, or find another way round.', 'کاغذت را سر میز نشان بده، یا از راه دیگر برو.'],
  ],
  stamp: [
    ['Stamped', 'مهر شد'],
    ['The stamp is good at every post until curfew.', 'این مهر تا قیود شبگردی در هر پوسته کار می‌دهد.'],
  ],
  stop: [
    ['Stand still', 'ایستاد شو'],
    ['Wait until they have finished. If you walk away, they will chase you.', 'صبر کن تا کارشان خلاص شود. هر کس برود، پشتش می‌دوند.'],
  ],
  chase: [
    ['Get out of their sight', 'از پیش چشم‌شان گم شو'],
    ['Run round a corner. They give up when they lose sight of you.', 'دور یک کنج بدو. اگر ترا نبینند، پس می‌روند.'],
  ],
  soon: [
    ['Curfew is near', 'قیود شبگردی نزدیک است'],
    ['Go to the tea house and sleep there, or stay out of sight.', 'به چایخانه برو و همانجا خواب کن، یا خود را پنهان کن.'],
  ],
  curfew: [
    ['Curfew', 'قیود شبگردی'],
    ['If they see you now, they will arrest you. Keep out of their light.', 'اگر حالا ترا ببینند، می‌برندت. از روشنی چراغ‌شان دور باش.'],
  ],
  night: [
    ['One night at the post', 'یک شب در پوسته'],
    ['They wrote your name in the book and gave you a receipt.', 'نامت را در کتاب نوشتند و رسید دادند.'],
  ],
  hours: [
    ['A few hours at the post', 'چند ساعت در پوسته'],
    ['They wrote your name in the book and gave you a receipt.', 'نامت را در کتاب نوشتند و رسید دادند.'],
  ],
  slept: [
    ['Morning', 'صبح'],
    ['You slept in the tea house.', 'در چایخانه خواب کردی.'],
  ],
} satisfies Record<string, [Pair, Pair]>;
export type Hint = keyof typeof HINTS;
export const SAY = {
  paper: [
    ['Your papers.', 'کاغذت.'],
    ['Papers. On the table.', 'کاغذ. سر میز بمان.'],
  ],
  stamped: [['Stamped. Until curfew.', 'مهر شد. تا قیود شبگردی.']],
  pass: [
    ['Go on.', 'برو.'],
    ['Stamped. Go.', 'مهر دارد. برو.'],
  ],
  stop: [
    ['You. Stand still.', 'تو. ایستاد شو.'],
    ['Stop there.', 'همانجا ایستاد شو.'],
  ],
  where: [
    ['Where are you going?', 'کجا می‌روی؟'],
    ['What are you doing here?', 'اینجا چی می‌کنی؟'],
  ],
  answer: [
    ['To the tea house.', 'چایخانه می‌روم.'],
    ['Home.', 'خانه.'],
    ['To buy bread.', 'پشت نان می‌روم.'],
  ],
  good: [
    ['Good. Go.', 'خوب. برو.'],
    ["They're stamped. Go.", 'مهر دارد. برو.'],
  ],
  none: [['No stamp. Get one at a post today.', 'مهر ندارد. امروز به پوسته برو.']],
  halt: [
    ['Stop!', 'ایستاد شو!'],
    ['Grab him!', 'بگیرش!'],
  ],
  dark: [
    ["Who's there? Stop!", 'کی است؟ ایستاد شو!'],
    ['Curfew! Stay where you are!', 'قیود شبگردی است! شور نخور!'],
  ],
  lost: [
    ['Lost.', 'گم شد.'],
    ['Leave it. We know that face.', 'بمانش. رویش را دیدیم.'],
  ],
  got: [
    ['Into the book.', 'نامش را در کتاب نوشته کن.'],
    ['Come with us.', 'همراه ما بیا.'],
  ],
  receipt: [['Here is your receipt. For one night.', 'این هم رسیدت، برای یک شب.']],
  back: [['Here is your receipt. Go home.', 'این هم رسیدت. خانه برو.']],
} satisfies Record<string, Pair[]>;
export const LOUDS = {
  morning: ['Attention. Shops close at half past five. No music. The schools stay closed.', 'توجه. دکان‌ها پنج و نیم بسته می‌شود. ساز و مکتب بند است.'],
  noon: ['Attention. Show your papers at every post.', 'توجه. هر کس از پوسته تیر می‌شود، کاغذش را نشان بدهد.'],
  shops: ['Attention. Close the shops.', 'توجه. دکان‌ها را بسته کنید.'],
  soon: ['Attention. Half an hour until curfew. Go home.', 'توجه. نیم ساعت به قیود شبگردی مانده. به خانه‌های خود بروید.'],
  curfew: ['Curfew. The streets are closed.', 'قیود شبگردی شروع شد. سرک بند است.'],
} satisfies Record<string, Pair>;
/** The evening call: every post is asked by telephone whether all is quiet. */
export const CALL = { quiet: ['All quiet.', 'همه جا آرام است.'], ten: ['Good. Same time tomorrow.', 'خوب. صبا همین وقت.'] } satisfies Record<string, Pair>;
type Talk = [Pair, Pair][];
/** What people of the occupied town answer, and what one overhears. */
export const LOW = {
  any: [
    ["Not here. They're watching.", 'اینجا نی. سیل می‌کنند.'],
    ['Peace. I have to go.', 'سلام. باید بروم.'],
    ['Keep your voice down.', 'آهسته گپ بزن.'],
    ['Are your papers stamped?', 'کاغذت مهر دارد؟'],
    ['Be home before curfew.', 'پیش از ده خانه باش.'],
  ],
  shop: [
    ["Be quick, please. I'm closing early.", 'زود بخر، برادر. وقت بسته می‌کنم.'],
    ['They took two sacks and left a receipt.', 'دو بوجی بردند و یک رسید ماندند.'],
    ['The bread is the same. The days are not.', 'نان همان نان است. روزها همان نیست.'],
  ],
  woman: [
    ['Go home, quickly.', 'خانه برو، بچیم.'],
    ['My children ask about the school every morning.', 'اولادهایم هر صبح از مکتب پرسان می‌کنند.'],
  ],
  late: [
    ["Go home. It's nearly curfew.", 'خانه برو. قیود شبگردی نزدیک است.'],
    ['What are you still doing outside?', 'هنوز بیرون چی می‌کنی؟'],
  ],
  talk: [
    [
      ['They wrote down my donkey.', 'خرم را هم در کتاب نوشتند.'],
      ['And who signs for him?', 'و کی از طرفش امضا می‌کند؟'],
    ],
    [
      ['Do you hear any music?', 'صدای ساز می‌آید؟'],
      ['Only in my head.', 'تنها در سر خودم.'],
    ],
    [
      ['How many receipts do you have?', 'چند رسید داری؟'],
      ['Enough to light the stove.', 'آنقدر که بخاری را در بدهم.'],
    ],
    [
      ['Right after curfew their telephone rings.', 'ساعت ده تلفون‌شان زنگ می‌زند.'],
      ['Every night. You could set your clock by it.', 'هر شب. ساعت را از رویش جور کن.'],
    ],
    [
      ['My boy asked me when school opens.', 'بچه پرسید مکتب چی وقت باز می‌شود.'],
      ['What did you say?', 'چی گفتی؟'],
    ],
  ] as Talk,
} satisfies Record<string, Pair[] | Talk>;
/** The same people when the town is free. */
export const GLAD = {
  any: [
    ['Peace! Say it as loud as you like.', 'سلام! هر قدر بلند که می‌خواهی بگو.'],
    ['Did you see the lamps last night?', 'دیشب چراغ‌ها را دیدی؟'],
    ['I walked home at midnight. Just because I can.', 'نیم شب پیاده خانه رفتم. تنها به خاطری که می‌توانم.'],
    ['May you live long.', 'زنده باشی.'],
  ],
  shop: [
    ["Come in! We're open late.", 'بیا داخل! تا ناوقت باز استیم.'],
    ['No receipts here. Only change.', 'اینجا رسید نیست. تنها پیسه میده است.'],
  ],
  woman: [
    ['The school bell woke me. What a lovely sound!', 'زنگ مکتب بیدارم کرد. چقدر خوب بود!'],
    ['Peace! How is your family?', 'سلام، بچیم.'],
  ],
  late: [
    ["Listen, somebody's playing music.", 'گوش کن، کسی ساز می‌زند.'],
    ['Stay a while. The night belongs to us.', 'کمی باش. شب از خود ما است.'],
  ],
  talk: [
    [
      ['What do we do with their pole?', 'چوب پوسته‌شان را چی کنیم؟'],
      ["It's good for drying carpets.", 'برای خشک کردن قالین خوب است.'],
    ],
    [
      ['I burned my receipts.', 'رسیدهایم را سوختاندم.'],
      ['I kept one. For my grandchildren.', 'مه یکی را ماندم. برای نواسه‌هایم.'],
    ],
    [
      ['Your lamp smoked all night.', 'چراغت تمام شب دود می‌کرد.'],
      ['Let it smoke. It is burning.', 'بمان که دود کند. می‌سوزد.'],
    ],
    [
      ['My boy is back at school.', 'بچه باز مکتب می‌رود.'],
      ['And mine already has homework.', 'و از مه کار خانگی هم دارد.'],
    ],
  ] as Talk,
} satisfies Record<string, Pair[] | Talk>;
/** Written on the sheets at closed shops and at the school. */
export const SHEET: Pair = ['Closed by order', 'به امر بسته است'];
