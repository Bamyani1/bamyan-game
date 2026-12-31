import type { Pair } from '../../core/read';
/** What the men beside the hero say and what stands on the screen about them. English and Dari say the same. */
export type Sign = 'come' | 'stay' | 'go' | 'hold' | 'fire';
export const SIGNS: Record<Sign, Pair> = {
  come: ['Come to me', 'پیشم بیایید'],
  stay: ['Stay here', 'همین‌جا باشید'],
  go: ['Go there', 'آنجا بروید'],
  hold: ['Hold fire', 'فیر نکنید'],
  fire: ['Open fire', 'فیر کنید'],
};
export const ALL: Pair = ['Everybody', 'همه'];
/** The words beside each friend. */
export const DEEDS = {
  come: ['with you', 'همراهت'],
  stay: ['stays', 'ایستاده'],
  go: ['on the way', 'در راه'],
  help: ['helps', 'کمک می‌کند'],
  ride: ['in the car', 'در موتر'],
  down: ['is hurt', 'زخمی است'],
  gone: ['out of the fight', 'برده شد'],
} satisfies Record<string, Pair>;
export const UP = (n: string, fa = ''): Pair => [`Help ${n} up`, `${fa} را بلند کن`];
/** With a bandage in his pocket; it is used up. */
export const BIND = (n: string): Pair => [`Give ${n} your bandage`];
export const HURT = (n: string, fa = ''): Pair => [`${n} is hurt`, `${fa} زخمی است`];
export const HURT_HOW: Pair = ['Go close and press {E}.', 'پیشش برو و {E} را بزن.'];
export const GONE = (n: string, fa = ''): Pair => [`${n} is out of the fight`, `${fa} را بردند`];
export const GONE_HOW: Pair = ['Alive, but too badly hurt to go on today.', 'زنده است، مگر زخمش سخت است و امروز رفته نمی‌تواند.'];
export const THERE: Pair = ['There', 'آنجا'];
export const TEACH: Pair = ['{Z}: hand signal to your friends. Hold {Z} to choose', '{Z}: اشاره دست به رفیق‌ها. {Z} را بگیر و انتخاب کن'];
/** Short, and each says something he can use. One of a list is taken in turn. */
export const LINES = {
  come: [
    ['Coming.', 'آمدم.'],
    ['Right behind you.', 'پشتت استم.'],
  ],
  stay: [
    ["I'll stay here.", 'مه همین‌جا استم.'],
    ["I'll keep watch here.", 'اینجا را نگاه می‌کنم.'],
  ],
  go: [
    ['Going.', 'رفتم.'],
    ['On my way.', 'آنجا می‌روم.'],
  ],
  there: [
    ["I'm in place.", 'رسیدم.'],
    ["I'm here. All quiet.", 'رسیدم. آرام است.'],
  ],
  noway: [["I can't get through.", 'برای مه راه نیست.']],
  hold: [['Not a shot until you say so.', 'تا نگویی، فیر نمی‌کنم.']],
  fire: [["I'm shooting!", 'حالا فیر می‌کنم!']],
  hit: [
    ["I'm hit! Help me up!", 'مرمی خوردم! بلندم کن!'],
    ["I'm down! Over here!", 'افتادم! اینجا استم!'],
  ],
  helping: [["Hold on, I'm coming!", 'طاقت کن، پیشت می‌آیم.']],
  up: [
    ['Thank you, my friend. I can go on.', 'تشکر برادر. رفته می‌توانم.'],
    ["I'm back on my feet. Go on.", 'سر پای شدم. برو.'],
  ],
  wait: [["Wait, I'm too far behind.", 'صبر کن، دور مانده‌ام.']],
  after: [["You're too far ahead. I'm coming.", 'بسیار دور رفتی. از پشتت می‌آیم.']],
  full: [["No seat for me. I'll follow you.", 'برای مه جای نیست. از پشتت می‌آیم.']],
  who: [["Someone's there. Quiet.", 'کسی آنجاست. آرام.']],
  seen: [["They've seen us!", 'ما را دیدند!']],
  lost_him: [["I've lost him.", 'دیگر نمی‌بینمش.']],
  help: [["They're shooting at me, I can't move!", 'سرم فیر می‌کنند، شور خورده نمی‌توانم!']],
  flank: [["I'll go round the side.", 'از پهلو می‌روم.']],
  cover_me: [['Cover me, so I can move!', 'سرشان فیر کن که مه رفته بتوانم!']],
  loading: [['Loading!', 'پر می‌کنم!']],
  grenade: [['Grenade! Get away!', 'بم دستی! دور شو!']],
  down: [['One less.', 'یکی کم شد.']],
  back: [["Too many. I'm falling back.", 'زیاد استند. کمی پس می‌روم.']],
  clear: [['Nobody left here.', 'اینجا کسی نماند.']],
} satisfies Record<string, Pair[]>;
export type Word = keyof typeof LINES;
