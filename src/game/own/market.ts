import type { Look } from '../../vehicles/specs';
import type { Own } from './list';
import type { Pair } from '../../core/read';
/** Things sold by the bag of one ser (7 kg). `year` is the price of a bag in the bazaar in spring, summer, autumn and winter.
 *  Potatoes: 12 afghani a kilo from the field in autumn, 28 to 30 in winter (Ministry of Agriculture, 9 November 2020, about a farmer in Shibar); firewood about 14 a kilo (REACH market survey, December 2021). The other prices are estimates around them. */
export interface Freight {
  id: string;
  name: string;
  dari?: string;
  year: [number, number, number, number];
}
export const FREIGHT: Freight[] = [
  { id: 'potato', name: 'Potatoes', dari: 'کچالو', year: [185, 155, 85, 200] },
  { id: 'onion', name: 'Onions', dari: 'پیاز', year: [150, 115, 95, 170] },
  { id: 'flour', name: 'Flour', dari: 'آرد', year: [225, 215, 200, 240] },
  { id: 'wood', name: 'Firewood', dari: 'چوب سوخت', year: [90, 75, 100, 135] },
  { id: 'dried', name: 'Dried apricots', dari: 'کشته زردآلو', year: [760, 640, 600, 720] },
];
export const freight = (id: string) => FREIGHT.find((f) => f.id === id)!;
/** Where bags change hands. `at` is where to look for room beside the road; `rate` against the price in FREIGHT: low where a thing comes from. */
export interface Post {
  id: string;
  title: string;
  dari?: string;
  place: string;
  who: string;
  at: [number, number];
  /** his place in Dari */ fa: string;
  hello: Pair;
  rate: Record<string, number>;
}
export const POSTS: Post[] = [
  {
    id: 'trade_bazaar',
    title: 'Wholesale in the bazaar',
    dari: 'عمده‌فروشی در بازار',
    place: 'the bazaar',
    fa: 'بازار',
    who: 'The wholesaler',
    at: [398, -206],
    hello: ['Welcome. Do you want to buy or to sell?', 'خوش آمدی. می‌خری یا می‌فروشی؟'],
    rate: { potato: 1.16, onion: 1.12, flour: 0.88, wood: 1.18, dried: 1.14 },
  },
  {
    id: 'trade_field',
    title: 'Potato store',
    dari: 'گدام کچالو',
    place: 'the potato fields',
    fa: 'زمین‌های کچالو',
    who: 'The store keeper',
    at: [605, 449],
    hello: ['These potatoes are fresh from the field. Nowhere are they cheaper.', 'این کچالوها تازه از زمین است. ارزانتر از این پیدا نمی‌شود.'],
    rate: { potato: 0.82, onion: 0.86, flour: 1.12, wood: 1.08, dried: 1.04 },
  },
  {
    id: 'trade_west',
    title: 'Village trader',
    dari: 'دکاندار قریه',
    place: 'Mir Hashem',
    fa: 'میرهاشم',
    who: 'The trader of Mir Hashem',
    at: [-1010, 214],
    hello: ['Welcome to Mir Hashem. Firewood is cheap here.', 'به میرهاشم خوش آمدی. چوب سوخت اینجا ارزان است.'],
    rate: { potato: 1.0, onion: 1.08, flour: 1.16, wood: 0.78, dried: 0.86 },
  },
  {
    id: 'trade_east',
    title: 'Village trader',
    dari: 'دکاندار قریه',
    place: 'Siah Lak',
    fa: 'سیاه لک',
    who: 'The trader of Siah Lak',
    at: [1486, 14],
    hello: ['Welcome to Siah Lak. Our onions are cheap this year.', 'به سیاه لک خوش آمدی. پیاز ما امسال ارزان است.'],
    rate: { potato: 1.12, onion: 0.9, flour: 1.18, wood: 1.12, dried: 0.98 },
  },
];
/** What a bag weighs: one ser. */ export const KG = 7;
/** Bags of one ser that a vehicle takes, and what a rack adds. */
export const ROOM: Partial<Record<Look, [number, number]>> = {
  bicycle: [2, 1],
  motorbike: [3, 2],
  zarang: [16, 4],
  wagon: [8, 4],
  buggy: [4, 2],
  jeep: [10, 4],
  surf: [10, 4],
};
/** Places in a cellar. */ export const CELLAR = 40;
/** Bags of one sort: how many, and what they cost altogether. */
export type Bags = Record<string, [n: number, cost: number]>;
export const count = (b?: Bags) => {
  let n = 0;
  for (const k in b) n += b[k][0];
  return n;
};
/** Puts bags in, or takes them out for their share of the cost. Gives the cost of what moved. */
export function put(b: Bags, id: string, n: number, cost: number) {
  const q = (b[id] ??= [0, 0]);
  q[0] += n;
  q[1] += cost;
  return cost;
}
export function take(b: Bags, id: string, n: number) {
  const q = b[id];
  if (!q || q[0] < n) return -1;
  const c = q[0] === n ? q[1] : Math.round((q[1] / q[0]) * n);
  q[0] -= n;
  q[1] -= c;
  if (!q[0]) delete b[id];
  return c;
}
/** The middle of each season on the calendar of world/season.ts. */ const MID = [0.5, 1.5, 2.4, 3.5];
const seasonal = (y: Freight['year'], p: number) => {
  p = ((p % 4) + 4) % 4;
  let i = 3;
  for (let k = 0; k < 4; k++) if (p >= MID[k]) i = k;
  const a = MID[i],
    b = i === 3 ? 4 + MID[0] : MID[i + 1],
    x = p < a ? p + 4 : p,
    t = (x - a) / (b - a);
  return y[i] + (y[(i + 1) % 4] - y[i]) * t;
};
/** A number from 0 to 1 that is the same for the same day and name. */
export const lot = (day: number, name: string) => {
  let h = 2166136261 ^ Math.imul(day + 1, 374761393);
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** What one more bag moves the price there, how far it goes, and in how many seconds of play it comes back. */ const STEP = 0.007,
  FAR = 0.4,
  BACK = 1700;
/** Prices of the bag trade: season, place, day, and what the player himself bought and sold there. */
export class Market {
  constructor(
    private own: () => Own,
    private phase: () => number,
  ) {}
  /** Played days, with a fraction. */ get now() {
    return this.own().clock ?? 0;
  }
  get day() {
    return Math.floor(this.now);
  }
  /** Prices come back while he plays, not while he sleeps: otherwise the bed would be the best trader. */
  private press(k: string) {
    const o = this.own(),
      q = o.press?.[k];
    return q ? q[0] * Math.exp(-Math.max(0, (o.played ?? 0) - q[1]) / BACK) : 0;
  }
  /** Before the trader's own share. */
  private mid(p: Post, id: string) {
    return (
      seasonal(freight(id).year, this.phase()) *
      p.rate[id] *
      (0.93 + 0.14 * lot(this.day, id)) *
      (0.96 + 0.08 * lot(this.day, p.id + id)) *
      (1 + this.press(p.id + ':' + id))
    );
  }
  /** To pay for one bag. */ ask(p: Post, id: string, friend = 0) {
    return Math.max(5, Math.round(this.mid(p, id) * (1.05 - 0.005 * Math.max(0, Math.min(6, friend)))));
  }
  /** To get for one bag; always below what he asks. */ bid(p: Post, id: string, friend = 0) {
    return Math.min(this.ask(p, id, friend) - 1, Math.round(this.mid(p, id) * (0.95 + 0.005 * Math.max(0, Math.min(6, friend)))));
  }
  /** A bag was bought there (1) or sold there (-1). */
  moved(p: Post, id: string, d: number) {
    const l = (this.own().press ??= {}),
      k = p.id + ':' + id,
      v = Math.max(-FAR, Math.min(FAR, this.press(k) + d * STEP));
    l[k] = [Math.round(v * 1e4) / 1e4, Math.round(this.own().played ?? 0)];
  }
  /** The best thing to take from here, and where to. */
  tip(p: Post): { id: string; to: Post; gain: number } | null {
    let b: { id: string; to: Post; gain: number } | null = null,
      s = 0.03;
    for (const f of FREIGHT)
      for (const to of POSTS) {
        if (to === p) continue;
        const a = this.ask(p, f.id),
          gain = this.bid(to, f.id) - a;
        if (gain / a > s) {
          s = gain / a;
          b = { id: f.id, to, gain };
        }
      }
    return b;
  }
}
