/** Dari and Pashto on the boards: letters in their joined forms, laid side by side from right to left. The browser shapes each form once (signs_city.ts); this says which form stands where. Runs in the worker too. */
import WIDTHS from './dari_letters.json';
import WORDS from './dari_words.json';
/** Trade words in Dari, by the English on the board. Approved by Bamyani; an empty one leaves the board English. */
const words = WORDS as Record<string, string>;
/** They sell or do something else than the first word of their kind says: English until they have a word of their own. */
const OWN = /JUICE|SHEER YAKH|PHONE REPAIR/;
export const dariOf = (word: string, first: string) => words[word] || (OWN.test(word) ? undefined : words[first] || undefined);
/** A form is written with the line of the letter it hangs on (ـ) before or after it: ـبـ stands in the middle of a word. */
const TIE = 'ـ',
  /** letters that never reach the next one */ END = 'اآأإٱدذډڈرړزژږوؤةۀۃ',
  letter = (c: string) => /[\u0620-\u064a\u0671-\u06d3]/.test(c),
  alone = (c: string) => !letter(c[0]) || c[0] === 'ء',
  onward = (c: string) => !alone(c) && !END.includes(c[0]) && !(c[0] === 'ل' && /[اآأإ]/.test(c));
/** Letters with their marks; lam and alef are one. */
function clusters(s: string) {
  const o: string[] = [];
  for (const c of s) {
    const l = o.length - 1;
    if (l >= 0 && (/[\u064b-\u065f\u0670]/.test(c) || (o[l] === 'ل' && 'اآأإ'.includes(c)))) o[l] += c;
    else o.push(c);
  }
  return o;
}
/** The forms of a line in the order they are laid: the first stands furthest right. Numbers keep their own order. */
export function forms(s: string): string[] {
  const c = clusters(s.replace(/\s+/g, ' ').trim()),
    o = c.map((q, i) => (i && !alone(q) && onward(c[i - 1]) ? TIE : '') + q + (i + 1 < c.length && onward(q) && !alone(c[i + 1]) ? TIE : ''));
  for (let i = 0; i < o.length; i++) {
    let e = i;
    while (e < o.length && /^[0-9۰-۹٠-٩]$/.test(o[e])) e++;
    if (e > i + 1) o.splice(i, e - i, ...o.slice(i, e).reverse());
    i = Math.max(i, e - 1);
  }
  return o.filter((q) => q !== '\u200c');
}
const WIDE = 2048,
  GAP = 6,
  /** height of the picture free for a pair of colours; the shelves of rooms/atlas.ts begin below the last pair */ ROOM = 236;
/** Where each form stands in the strips of a pair: strip, left edge, width. */
export const FORMS = new Map<string, [number, number, number]>();
/** Fills the strips with letters so high; tells how many strips they take. */
function fill(em: number) {
  let x = GAP,
    row = 0;
  for (const [f, w] of Object.entries(WIDTHS as Record<string, number>)) {
    const p = (w * em) / 1000;
    if (x + p + GAP > WIDE) {
      row++;
      x = GAP;
    }
    FORMS.set(f, [row, x, p]);
    x += p + GAP;
  }
  return row + 1;
}
let em = 44;
const line = () => Math.round((em * 68) / 44);
while (fill(em) * line() > ROOM) em--;
/** letter height in the picture, height of a strip, and the line the letters stand on below its upper edge */ export const FA_EM = em,
  FA_LINE = line(),
  FA_BASE = Math.round((em * 43) / 44);
/** strips a pair of colours takes */ export const FA_ROWS = fill(em);
const SPACE = 0.24 * FA_EM;
/** The form, without its marks if the picture lacks it so. */
const find = (f: string) => FORMS.get(f) ?? FORMS.get(f.replace(/[\u064b-\u065f\u0670]/g, ''));
/** Length of a line in pixels of the picture. */
export const longFa = (s: string) => forms(s).reduce((n, f) => n + (find(f)?.[2] ?? SPACE), 0);
/** Lays a line: calls put with left edge, right edge (in pixels from its left end), strip and place in it. */
export function lay(s: string, put: (x0: number, x1: number, strip: number, at: number) => void) {
  const f = forms(s);
  let x = longFa(s);
  for (const q of f) {
    const g = find(q),
      w = g?.[2] ?? SPACE;
    if (g) put(x - w, x, g[0], g[1]);
    x -= w;
  }
}
/** Two lines of much the same length. */
export function halvesFa(s: string): string[] {
  const p = s.split(' ');
  let best = [s],
    d = 1e9;
  for (let i = 1; i < p.length; i++) {
    const a = [p.slice(0, i).join(' '), p.slice(i).join(' ')],
      e = Math.max(...a.map(longFa));
    if (e < d) {
      d = e;
      best = a;
    }
  }
  return best;
}
export { TIE };
