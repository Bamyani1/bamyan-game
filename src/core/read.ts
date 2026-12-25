/** The same line in English and in Dari. Both must say the same thing. */
export type Pair = [en: string, fa: string];
/** Words on screen: a Pair, or only English where there is no Dari yet. */
export type Words = string | Pair;
export const en = (w: Words | null | undefined) => (Array.isArray(w) ? w[0] : w ?? ''), fa = (w: Words | null | undefined) => (Array.isArray(w) ? w[1] : '');
/** The text speed of the settings: 1 is normal, more is slower. */
export const reading = { pace: 1 };
/** Seconds a line needs for a slow reader who also watches the game: a moment to notice it, one language read in full, and a look at the other. */
export const readTime = (en: string, fa = '') => { const a = en.length / 12, b = fa.length / 11; return reading.pace * Math.max(2.8, 1.6 + Math.max(a, b) + 0.3 * Math.min(a, b)); };
/** Seconds a title stands at the start of a mission: long enough to read why he is there. */
export const titleTime = (sub?: Words) => Math.max(4.4, Math.min(6, 1 + readTime(en(sub), fa(sub))));
/** A number for a Dari line. */
export const digits = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
/** What was counted, and how much of it: a line of the card at the end of a mission. */
export type Fact = [what: Pair, much: Pair];
/** The second half of a Fact: a number, so many of so many, minutes and seconds. */
export const num = (n: number | string): Pair => [String(n), digits(n)], outOf = (n: number, all: number): Pair => [`${n} of ${all}`, `${digits(n)} از ${digits(all)}`], took = (secs: number): Pair => { const s = Math.round(secs); return num(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); };
