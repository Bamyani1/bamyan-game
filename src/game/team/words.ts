import type { Pair } from '../../core/read';
/** What the men beside the hero say and what stands on the screen about them. English and Dari say the same. */
export type Sign = 'come' | 'stay' | 'go' | 'hold' | 'fire';
export const SIGNS: Record<Sign, Pair> = { come: ['Come to me', 'پیشم بیایین'], stay: ['Stay here', 'همین‌جا باشین'], go: ['Go there', 'آنجا بروین'], hold: ['Hold fire', 'آتش نکنین'], fire: ['Open fire', 'آتش کنین'] };
export const ALL: Pair = ['Everybody', 'همه'];
/** The words beside each friend. */
export const DEEDS = { come: ['with you', 'همراهت'], stay: ['stays', 'ایستاده'], go: ['on his way', 'در راه'], help: ['helps', 'کمک می‌کند'], ride: ['in the car', 'در موتر'], down: ['is hurt', 'زخمی است'], gone: ['carried off', 'برده شد'] } satisfies Record<string, Pair>;
export const UP = (n: string, fa: string): Pair => [`Help ${n} up`, `${fa} را بلند کن`];
export const HURT = (n: string, fa: string): Pair => [`${n} is hurt`, `${fa} زخمی است`];
export const HURT_HOW: Pair = ['Go to him and press {E}.', 'پیشش برو و {E} را بزن.'];
export const GONE = (n: string, fa: string): Pair => [`${n} was carried off`, `${fa} را بردند`];
export const GONE_HOW: Pair = ['He lives, but he cannot go on today.', 'زنده است، ولی امروز ادامه داده نمی‌تواند.'];
export const THERE: Pair = ['There', 'آنجا'];
export const TEACH: Pair = ['{Z}: arm sign to your friends. Hold {Z} to choose', '{Z}: اشارهٔ دست به رفیق‌ها. {Z} را بگیر و انتخاب کن'];
/** Short, and each says something he can use. One of a list is taken in turn. */
export const LINES = {
  come: [['Coming.', 'آمدم.'], ['Right behind you.', 'پشتت هستم.']],
  stay: [['I stay here.', 'من همین‌جا هستم.'], ['I keep watch here.', 'اینجا را نگاه می‌کنم.']],
  go: [['Going.', 'رفتم.'], ['I am on my way there.', 'آنجا می‌روم.']],
  there: [['I am in place.', 'رسیدم.'], ['I am there. All quiet.', 'رسیدم. آرام است.']],
  noway: [['There is no way through for me.', 'برای من راه نیست.']],
  hold: [['Not a shot until you say so.', 'تا نگویی، فیر نمی‌کنم.']],
  fire: [['Now they get it!', 'حالا می‌بینند!']],
  hit: [['I am hit! Help me up!', 'مرمی خوردم! بلندم کن!'], ['I am down! Over here!', 'افتادم! اینجا هستم!']],
  helping: [['Hold on, I am coming to you.', 'طاقت کن، پیشت می‌آیم.']],
  up: [['Thank you, brother. I can go on.', 'تشکر برادر. رفته می‌توانم.'], ['I am on my feet. Go on.', 'سر پای شدم. برو.']],
  wait: [['Wait, I am far behind.', 'صبر کن، دور مانده‌ام.']],
  after: [['You are too far. I come after you.', 'بسیار دور رفتی. از پشتت می‌آیم.']],
  full: [['No seat for me. I come after you.', 'برای من جای نیست. از پشتت می‌آیم.']],
  who: [['Somebody is there. Quiet.', 'کسی آنجاست. آرام.']],
  seen: [['They have seen us!', 'ما را دیدند!']],
  lost_him: [['I cannot see him any more.', 'دیگر نمی‌بینمش.']],
  help: [['They have me pinned here!', 'اینجا گیرم کرده‌اند!']],
  flank: [['I go round the side.', 'از پهلو می‌روم.']],
  cover_me: [['Keep them down for me!', 'سرشان را پایین نگه دار!']],
  loading: [['Loading!', 'پر می‌کنم!']],
  grenade: [['Grenade! Get away!', 'بم دستی! دور شو!']],
  down: [['One less.', 'یکی کم شد.']],
  back: [['Too many. I go back a little.', 'زیاد هستند. کمی پس می‌روم.']],
  clear: [['Nobody left here.', 'اینجا کسی نماند.']],
} satisfies Record<string, Pair[]>;
export type Word = keyof typeof LINES;
