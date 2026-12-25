/** The same line in English and in Dari. Both must say the same thing. */
export type Pair = [en: string, fa: string];
/** Seconds a subtitle needs to be read in peace: the slower of its two languages, and a moment to notice it. */
export const readTime = (en: string, fa = '') => Math.max(2.2, 1.2 + Math.max(en.length / 14.5, fa.length / 13));
/** A number for a Dari line. */
export const digits = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
