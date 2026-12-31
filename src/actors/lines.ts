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
    ['Brother, give me a hand.', 'برادر، کمک کن.'],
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
const last = new Map<string, number>();
let lastText = '';
/** A line for a role; never the one that was just spoken. */
export function pickLine(role: string): L {
  const child = role === 'boy' || role === 'girl',
    own = LINES[child ? 'boy' : role] ?? [];
  const pool = (role === 'any' || !own.length || (Math.random() < 0.25 && !child) ? LINES.any : own).filter((l) => !here.farmless || !RURAL.test(l[0]));
  for (let t = 0; t < 12; t++) {
    const i = Math.floor(Math.random() * pool.length);
    if (pool[i][0] !== lastText && last.get(role) !== i) {
      last.set(role, i);
      lastText = pool[i][0];
      return pool[i];
    }
  }
  return pool.find((l) => l[0] !== lastText)!;
}
export const WHO: Record<string, string> = { any: 'Passer-by', shop: 'Shopkeeper', farm: 'Farmer', boy: 'Boy', girl: 'Girl', woman: 'Woman', herd: 'Shepherd' };
