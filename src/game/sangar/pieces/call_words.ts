import type { Pair } from '../../../core/read';
import { digits } from '../../../core/read';
/** What the telephone counter and the signs of the listening van say. English first, Dari beside it. */
export interface Town {
  id: string;
  name: Pair;
}
const t = (id: string, en: string, fa: string): Town => ({ id, name: [en, fa] });
/** The nineteen towns, in the order in which their lines leave the exchange. */
export const TOWNS: Town[] = [
  t('bamyan', 'Bamyan', 'بامیان'),
  t('kunduz', 'Kunduz', 'کندز'),
  t('taloqan', 'Taloqan', 'تالقان'),
  t('faizabad', 'Faizabad', 'فیض‌آباد'),
  t('khumri', 'Pul-e Khumri', 'پل خمری'),
  t('aybak', 'Aybak', 'ایبک'),
  t('sheberghan', 'Sheberghan', 'شبرغان'),
  t('maimana', 'Maimana', 'میمنه'),
  t('qala', 'Qala-e Naw', 'قلعه نو'),
  t('herat', 'Herat', 'هرات'),
  t('farah', 'Farah', 'فراه'),
  t('zaranj', 'Zaranj', 'زرنج'),
  t('lashkargah', 'Lashkargah', 'لشکرگاه'),
  t('kandahar', 'Kandahar', 'قندهار'),
  t('ghazni', 'Ghazni', 'غزنی'),
  t('gardez', 'Gardez', 'گردیز'),
  t('jalalabad', 'Jalalabad', 'جلال‌آباد'),
  t('charikar', 'Charikar', 'چاریکار'),
  t('kabul', 'Kabul', 'کابل'),
];
export const CALLS = {
  count: (n: number, of: number): Pair => [`Towns called: ${n} of ${of}`, `زنگ زده: ${digits(String(n))} شهر از ${digits(String(of))} شهر`],
  call: (q: Pair): Pair => [`Call ${q[0]}`, `به ${q[1]} زنگ بزن`],
  hang: ['Hang up', 'گوشی را بگذار'] as Pair,
  rings: (q: Pair): Pair => [`${q[0]}: it rings`, `${q[1]}: زنگ می‌خورد`],
  talks: (q: Pair, s: number): Pair => [`${q[0]}: ${s} seconds more`, `${q[1]}: ${digits(String(s))} ثانیه دیگر`],
  next: (q: Pair): Pair => [`Next: ${q[0]}`, `بعدی: ${q[1]}`],
  done: (q: Pair): Pair => [`${q[0]} knows it now`, `${q[1]} خبر شد`],
  cut: (q: Pair): Pair => [`${q[0]} did not hear everything. Call again.`, `${q[1]} همه گپ را نشنید. باز زنگ بزن.`],
  cord: ['The cord ends here. The call is cut.', 'سیم گوشی تا همین‌جا می‌رسد. زنگ قطع شد.'] as Pair,
};
export const VAN = {
  name: ['Listening van', 'موتر شنود'] as Pair,
  far: ['The van is far away', 'موتر دور است'] as Pair,
  lanes: ['The van is a few lanes away', 'موتر چند کوچه دورتر است'] as Pair,
  next: ['The van is in the next lane', 'موتر در کوچه پهلو است'] as Pair,
  here: ['The van is very near', 'موتر بسیار نزدیک است'] as Pair,
  hears: ['It hears a telephone', 'یک تلفون را می‌شنود'] as Pair,
  close: ['The arrow swings less and less', 'عقربه آرام‌تر می‌گردد'] as Pair,
  still: ['The arrow stands still. Hang up!', 'عقربه ایستاد. گوشی را بگذار!'] as Pair,
  other: ['It hears the other telephone', 'تلفون دیگر را می‌شنود'] as Pair,
};
/** The trial in Bamyan's lanes, see van_trial.ts. */
export const TRIAL = {
  title: 'The Listening Van',
  dari: 'موتر شنود',
  sub: ['A trial in the lanes of Bamyan', 'یک آزمایش در کوچه‌های بامیان'] as Pair,
  why: [
    'A van of the Dark Army looks for your telephone. Call ten towns before it finds you.',
    'یک موتر لشکر تاریک تلفون ترا می‌پالد. پیش از این که پیدایت کند، به ده شهر زنگ بزن.',
  ] as Pair,
  first: ['Call five towns from this telephone', 'از این تلفون به پنج شهر زنگ بزن'] as Pair,
  how: [
    'When the arrow on the van stands still, it has found you. Hang up before that, and wait until it drives on.',
    'وقتی عقربه سر موتر بایستد، ترا یافته است. پیش از آن گوشی را بگذار و باش تا موتر برود.',
  ] as Pair,
  move: ['Go to the second telephone', 'برو پیش تلفون دوم'] as Pair,
  moveHow: ['They know this lane now. The next telephone stands farther east.', 'حالا این کوچه را می‌شناسند. تلفون بعدی دورتر در شرق است.'] as Pair,
  second: ['Call the last five towns', 'به پنج شهر آخر زنگ بزن'] as Pair,
  trick: [
    'Press {2}: a friend speaks on another telephone, and the arrow turns there',
    '{2} را بزن: یک رفیق از تلفون دیگر گپ می‌زند و عقربه آن طرف می‌گردد',
  ] as Pair,
  phone: ['Telephone', 'تلفون'] as Pair,
  lost: ['The van has found your telephone', 'موتر تلفون ترا یافت'] as Pair,
  tip: [
    'Listen to the van. The quicker it pips, the nearer it is to finding you. Hang up in time, then call again.',
    'به صدای موتر گوش کن. هرچه تیزتر صدا بدهد، زودتر پیدایت می‌کند. به وقت گوشی را بگذار و پسان باز زنگ بزن.',
  ] as Pair,
  done: ['All ten towns know it', 'هر ده شهر خبر شدند'] as Pair,
  facts: { time: ['Time', 'وقت'] as Pair, cut: ['Calls cut', 'زنگ‌های قطع‌شده'] as Pair },
};
