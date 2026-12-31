/** The one switch for Dari on the screen. It is off while the game is made; set it to true before the game goes live. The player can still change it under Settings, Game. */
export const DARI: boolean = false;
/** What the saved settings say about Dari. A choice made before the switch was last turned does not count. */
export const dariOf = (s: { dari?: boolean; dariWas?: boolean }) => (s.dariWas === DARI ? (s.dari ?? DARI) : DARI);
/** The same line in English and in Dari. New lines need only the English; the Dari is written at the end. */
export type Pair = [en: string, fa?: string];
/** Words on screen: a Pair, or only English where there is no Dari yet. */
export type Words = string | Pair;
export const en = (w: Words | null | undefined) => (Array.isArray(w) ? w[0] : (w ?? '')),
  fa = (w: Words | null | undefined) => (Array.isArray(w) ? (w[1] ?? '') : '');
/** From the settings: the text speed, 1 is normal, more is slower; and whether Dari is shown. */
export const reading = { pace: 1, dari: DARI };
/** Seconds a line needs for a slow reader who also watches the game: a moment to notice it, one language read in full, and a look at the other. */
export const readTime = (en: string, fa = '') => {
  const a = en.length / 14,
    b = reading.dari ? fa.length / 11 : 0;
  return reading.pace * Math.max(2.4, 1.2 + Math.max(a, b) + 0.3 * Math.min(a, b));
};
/** The same when somebody speaks the line: the ear helps, and the next one shall answer him. */
export const heardTime = (en: string, voice: number) => Math.max(voice + 0.15, reading.pace * (0.8 + en.length / 20));
/** Seconds a title stands at the start of a mission: long enough to read why he is there. */
export const titleTime = (sub?: Words) => Math.max(4, Math.min(10 * reading.pace, 0.8 + readTime(en(sub), fa(sub))));
/** A number for a Dari line. */
export const digits = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
/** What was counted, and how much of it: a line of the card at the end of a mission. */
export type Fact = [what: Pair, much: Pair];
/** The second half of a Fact: a number, so many of so many, minutes and seconds. */
export const num = (n: number | string): Pair => [String(n), digits(n)],
  outOf = (n: number, all: number): Pair => [`${n} of ${all}`, `${digits(n)} از ${digits(all)}`],
  took = (secs: number): Pair => {
    const s = Math.round(secs);
    return num(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  };
/** The bar on the card after a loss, from 0 to 1: where he lost and what was left, his best try if it was nearer, and what stands at its end. */
export interface Close {
  k: number;
  now: Pair;
  end: Pair;
  best?: { k: number; say: Pair };
  /** nearer than ever before */ first?: boolean;
}
