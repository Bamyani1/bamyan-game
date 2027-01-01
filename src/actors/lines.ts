/** Short street talk: English, Dari. Phrases from docs/research.md section 7; the ones marked C there still need a native check. */
import { here } from '../city';
type L = [string, string];
/** not said in a city without farms */ export const RURAL = /goat|sheep|donkey|fields|potatoes[!.]|dug|to Kabul/;
export const LINES: Record<string, L[]> = {
  any: [
    ['Peace be upon you.', 'سلام علیکم.'],
    ['Hello. How are you?', 'سلام! چطور استین؟'],
    ['Are you well? In good health?', 'خوب استی؟ جور استی؟'],
    ['May you never be tired.', 'مانده نباشی.'],
    ['Where are you going?', 'کجا می‌روی؟'],
    ['If you have no worries, buy a goat!', 'غم نداری، بز بخر!'],
    ['May you live long.', 'زنده باشی.'],
    ['Goodbye. God be with you.', 'خداحافظ. به خیر بروی.'],
  ],
  shop: [
    ["Come, it's cheap.", 'بیا که ارزان است.'],
    ['Please, come in.', 'بفرمایین، بیایین داخل.'],
    ['Have a look.', 'سیل کن.'],
    ['Bamyan potatoes!', 'کچالوی بامیان!'],
    ['Fresh tea!', 'چای تازه‌دم!'],
  ],
  farm: [
    ["I'm worn out.", 'بسیار مانده شده‌ام.'],
    ['{Brother}, give me a hand.', 'برادر، کمک کن.'],
    ['Bring some water.', 'آب بیار.'],
    ["I'm fine, thank you.", 'خوب استم، تشکر.'],
  ],
  boy: [
    ['Look!', 'ببین!'],
    ['Really?', 'راستی؟'],
    ['Well done!', 'شاباش!'],
    ['What is your name?', 'نامت چیست؟'],
  ],
  woman: [
    ['Hello.', 'سلام.'],
    ["I'm fine, thank you.", 'خوب استم، تشکر.'],
    ['Hot bread!', 'نان گرم!'],
    ['Goodbye.', 'خداحافظ.'],
  ],
  herd: [
    ['Watch out for the sheep!', 'گوسفندها را احتیاط کن!'],
    ["I'm worn out.", 'بسیار مانده شده‌ام.'],
    ['Where are you going?', 'کجا می‌روی؟'],
  ],
};
const STORE = 'bamyan.heard';
/** When a text was last heard in the street, in ms, whoever said it; kept over a reload. */
export const heard = new Map<string, number>();
try {
  for (const [t, at] of JSON.parse(localStorage.getItem(STORE) ?? '[]') as [string, number][]) heard.set(t, at);
} catch {
  /* nothing kept */
}
export function hear(text: string) {
  heard.set(text, Date.now());
  try {
    localStorage.setItem(STORE, JSON.stringify([...heard].slice(-200)));
  } catch {
    /* only for this visit */
  }
}
const AGAIN = 9e5;
/** A line for a role; one that was not heard lately, else the one heard longest ago. */
export function pickLine(role: string): L {
  const child = role === 'boy' || role === 'girl',
    own = LINES[child ? 'boy' : role] ?? [],
    pool = (role === 'any' || !own.length || (Math.random() < 0.25 && !child) ? LINES.any : own).filter((l) => !here.farmless || !RURAL.test(l[0])),
    now = Date.now(),
    ago = (l: L) => now - (heard.get(l[0]) ?? -AGAIN),
    fresh = pool.filter((l) => ago(l) >= AGAIN),
    l = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : pool.reduce((a, b) => (ago(b) > ago(a) ? b : a));
  hear(l[0]);
  return l;
}
export const WHO: Record<string, string> = { any: 'Passer-by', shop: 'Shopkeeper', farm: 'Farmer', boy: 'Boy', girl: 'Girl', woman: 'Woman', herd: 'Shepherd' };
