import { here } from '../city';
import type { Game } from '../core/types';
import type { Soul } from './ambient';
import type { Day } from './day';
import { kinFa } from './kin';
import type { Wear } from './outfits';
import type { Pair } from '../core/read';
/** Small things people say about what they see: the weather, the day, his clothes, how he came. */
const R = Math.random,
  said: string[] = [];
type Set = [when: boolean, ...lines: Pair[]];
export function remark(g: Game, s: Soul, D: Day): Pair | null {
  const w = (g.player as unknown as { worn: Wear }).worn,
    sky = g.sky,
    h = sky.time,
    W = D.amb.folk.week,
    cold = sky.season === 'winter',
    warm = sky.season === 'summer',
    m = s.p.model,
    child = m === 'boy' || !!s.p.girl,
    keeper = s.job === 'shop' && !!D.amb.folk.front(s),
    rides = g.time - D.rode < 45,
    look = D.ridden,
    digs = sky.season === 'autumn';
  const sets: Set[] = [
    [
      sky.rain > 0.35 && !!s.dry,
      ["Come in under the roof, there's room.", 'بیا زیر چت، جای است.'],
      ['The rain will stop soon, God willing.', 'خدا بخواهد، باران زود ایستاد می‌شود.'],
      ["I hope my roof at home isn't leaking.", 'خدا کند بام خانه‌ام چکک نکند.'],
    ],
    [sky.rain > 0.35 && !s.dry && !child, ["You're wet through. Go and stand under a roof!", 'سر تا پایت تر شده. برو زیر یک چت ایستاد شو!']],
    [
      sky.snow > 0.3,
      ['Look at this snow! My beard is all white.', 'این برف را ببین! ریشم سفید شد.'],
      ['Snow is good for the fields.', 'برف برای زمین‌ها خوب است.'],
    ],
    [
      sky.lie > 0.3 && sky.snow < 0.2 && child,
      ['The ice is good for sliding today!', 'امروز یخ برای یخمالک خوب است!'],
      ['My snowball is bigger than your head!', 'گلوله برفی مه از سرت کلانتر است!'],
    ],
    [
      sky.lie > 0.3 && sky.snow < 0.2 && !child,
      ['Have you cleared the snow off your roof?', 'برف بامت را پاک کردی؟'],
      ["Walk slowly, brother. The road's icy.", 'آهسته برو، برادر. سرک یخ زده.'],
    ],
    [sky.wind > 0.7 && !child, ['What a wind! Hold on to your hat.', 'چی بادی! کلاهت را محکم بگیر.']],
    [
      W.friday && !child,
      ["It's Friday. Today we rest.", 'امروز جمعه است. دم می‌گیریم.'],
      ['Half the shops are closed today. Come back tomorrow.', 'امروز نیم دکان‌ها بسته است. صبا بیا.'],
    ],
    [W.friday && child, ['No school today!', 'امروز مکتب نیست!']],
    [
      W.thursday && h > 12.5 && !child,
      ["It's Thursday. The bazaar's full today.", 'پنجشنبه است. امروز بازار بیروبار است.'],
      ['Tomorrow the shops are closed. Buy your bread today.', 'صبا دکان‌ها بسته است. نانت را امروز بخر.'],
    ],
    [!W.school && !W.friday && child, ['No school until the snow is gone.', 'تا برف آب نشود، مکتب نیست.']],
    [
      digs && W.digging && !child && here.id !== 'kabul',
      ['We dug potatoes all day. My back hurts.', 'تمام روز کچالو کشیدیم. کمرم درد می‌کند.'],
      ["It's a good year for potatoes.", 'امسال حاصل کچالو خوب است.'],
    ],
    [
      w.over === 'chapan',
      ['That chapan makes you look like an elder!', 'با این چپن مثل ریش‌سفیدها معلوم می‌شوی!'],
      ["That's a fine chapan. Did you buy it here?", 'چپن مقبول است. از همینجا خریدی؟'],
    ],
    [w.over === 'coat' && warm, ["A wool coat in this heat? Aren't you hot?", 'در این گرمی بالاپوش؟ گرمت نمی‌شود؟']],
    [w.over === 'coat' && cold, ["That's a good warm coat for winter.", 'برای این زمستان بالاپوش گرم و خوب است.']],
    [
      w.over === 'none' && cold,
      ["Put a coat on, or you'll get sick!", 'یک بالاپوش بپوش که مریض می‌شوی!'],
      ["Aren't you cold like that?", 'همین‌طور خنکت نمی‌شود؟'],
    ],
    [w.suit === 'white', ["White clothes on this dusty road? They won't stay white.", 'کالای سفید در این سرک خاکی؟ سفید نمی‌ماند.']],
    [w.head !== 'bare', ['The pakol suits you.', 'پکول برت می‌زیبد.']],
    [w.scarf === 'wine' || w.scarf === 'green', ["That's a nice scarf. Where did you buy it?", 'دسمال گردنت مقبول است. از کجا خریدی؟']],
    [rides && look === 'bicycle', ['When I was young I had a bicycle too.', 'جوان که بودم، مه هم بایسکل داشتم.']],
    [rides && look === 'motorbike', ['Your motorbike is nice. Will you give me a ride?', 'موترسایکلت مقبول است. مرا یک دور می‌دهی؟']],
    [
      rides && !/bicycle|motorbike/.test(look),
      ['Is that car yours? Does it use much fuel?', 'این موتر از خودت است؟ تیل بسیار می‌خورد؟'],
      ['Your car is dusty. You should wash it.', 'موترت خاک‌پر است. باید بشویی‌اش.'],
    ],
    [
      g.time - D.raced < 90,
      ['Was that you who drove so fast? There are children here!', 'تو بودی که اینقدر تیز می‌راندی؟ اینجا اولاد است!'],
      ['Drive slowly! You almost hit me.', 'آهسته بران! نزدیک بود مرا بزنی.'],
    ],
    [keeper && h < 9.2, ["You're my first customer today. Welcome!", 'امروز اولین مشتری استی. خوش آمدی!']],
    [keeper && h > 17, ["I'm closing soon. What do you need?", 'حالا دکان را بسته می‌کنم. چی کار داشتی؟']],
    [
      D.good > 4 && !child,
      ['People say you help everybody. God bless you.', 'مردم می‌گویند که تو با همه کمک می‌کنی. خیر ببینی.'],
      ['At the tea house they say good things about you.', 'در چایخانه گپ خوبت را می‌زنند.'],
    ],
  ];
  const all = sets
    .filter((q) => q[0])
    .flatMap((q) => q.slice(1) as Pair[])
    .filter((l) => !said.includes(l[0]));
  if (!all.length) return null;
  const l = all[Math.floor(R() * all.length)];
  said.push(l[0]);
  if (said.length > 7) said.shift();
  return l;
}
/** What the man in a shop says about his own people. */
const ABOUT: Record<string, Pair[]> = {
  brother: [
    ['{} has a shop down the road.', '{} هم در همین سرک دکان دارد.'],
    ['If you see {}, tell him he owes me forty afghani.', 'اگر {} را دیدی، بگو که چهل افغانی قرضدارم است.'],
  ],
  cousin: [['{} sells here too. On Fridays we eat together.', '{} هم اینجا دکان دارد. روز جمعه یکجا نان می‌خوریم.']],
  father: [['{} taught me this work.', '{} این کار را یادم داد.']],
  son: [['{} works here in the bazaar too.', '{} هم در همین بازار کار می‌کند.']],
  'old friend': [['{} and I have worked here since we were young.', 'مه و {} از جوانی اینجا کار می‌کنیم.']],
  neighbour: [
    ['{} opens his shop before me every day.', '{} هر روز پیش از مه دکانش را باز می‌کند.'],
    ["If I'm not here, ask {}.", 'اگر مه نبودم، از {} پرسان کن.'],
  ],
};
export function about(they: string, name: string): Pair {
  const l = ABOUT[they],
    [en, fa] = l[Math.floor(R() * l.length)];
  return [en.replace('{}', `My ${they} ${name}`).replace(/ My /g, ' my '), fa?.replace('{}', kinFa(`${they} ${name}`))];
}
