import type { Pair } from '../../core/read';
import type { Order } from '../../actors/week';
import type { Mood } from '../../actors/day';
import type { Town } from '../sangar/info';
import type { Rules } from './types';
import { GLAD, LOUDS, LOW } from './words';
/** Trades that may not open: one voice and one book are enough for them. */
export const BANNED = /books|mobile/;
const EATING = /tea|hotel|kebab|bolani|juice/,
  pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const mood = (w: { any: Pair[]; shop: Pair[]; woman: Pair[]; late: Pair[]; talk: [Pair, Pair][] }, dusk: number): Mood => ({
  talk: w.talk,
  line: (role, h) => pick((h > dusk || h < 5) && role !== 'shop' ? w.late : role === 'shop' ? w.shop : role === 'woman' || role === 'girl' ? w.woman : w.any),
  hush: () => false,
});
/** `shut`: hour at which the shops close, `from`: the curfew. */
const held = (shut: number, from: number, patrols: number): Rules => ({
  order: {
    hours: ([a, b], trade, s) => (BANNED.test(trade) ? [25, 25] : [a + 0.7, Math.min(b, EATING.test(trade) ? from - 1 : shut + ((s * 41) % 1) * 0.3)]),
    /* half the people by day, and home well before the curfew */ crowd: (h) => (h >= from || h < 5 ? 0 : h > from - 1 ? 0.35 : h > shut ? 0.5 : 0.62),
    school: false,
    kids: false,
    parks: false,
  } satisfies Order,
  mood: mood(LOW, from - 2),
  curfew: [from, 5.25],
  patrols,
  loud: [
    [7.5, LOUDS.morning],
    [12, LOUDS.noon],
    [shut - 0.2, LOUDS.shops],
    [from - 0.5, LOUDS.soon],
    [from, LOUDS.curfew],
  ],
});
export const RULES: Record<Town, Rules> = {
  occupied: held(17.5, 22, 1),
  retaken: held(17.5, 20, 2),
  free: {
    order: {
      hours: ([a, b], trade) => [a - 0.3, Math.min(23, b + (EATING.test(trade) ? 2.5 : 2.2))],
      /* the evening is theirs again */ crowd: (h) => (h > 19 && h < 22.5 ? 3 : h > 17.5 && h < 23 ? 1.6 : 1.12),
      school: true,
      kids: true,
      parks: true,
    },
    mood: mood(GLAD, 19),
    curfew: null,
    patrols: 0,
    loud: [],
  },
};
