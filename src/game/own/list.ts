import type { Pair } from '../../core/read';
import type { Slot, Wear } from '../../actors/outfits';
import type { Look } from '../../vehicles/specs';
import { lot, type Bags } from './market';
/** What Jan Mohsen owns, as it stands in the save. */
export interface Own {
  wear?: Wear;
  /** bought clothes, as `slot:id` */ closet?: string[];
  cars?: Ride[];
  /** the house is his */ home?: boolean;
  /** played days, the hours asleep too */ clock?: number;
  /** seconds of free roam */ played?: number;
  /** how far he has moved the price of a thing at a trader, and at which second of `played` */ press?: Record<string, [number, number]>;
  /** the best trip so far */ trip?: number;
  /** paid towards the house */ paid?: number;
  /** what he has added to the house */ yard?: Extra[];
  /** bags in the cellar */ store?: Bags;
  /** waiting for him at home: seconds towards the next, eggs, afghani from guests */ due?: [number, number, number];
}
export type Extra = 'cellar' | 'hens' | 'guest';
/** A vehicle of his: hp from 0 (a wreck) to 1, and where he left it. */
export interface Ride {
  id: string;
  look: Look;
  color: number;
  hp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** bags on it */ load?: Bags;
  /** metres since the last service */ run?: number;
  /** dirt on the paint, 0 to 1 */ dust?: number;
  /** wet earth on it, 0 to 1 */ mud?: number;
  /** its dents, see Car.dents */ dents?: number[][];
  /** what the workshop has added */ kit?: Kit[];
}
export type Kit = 'bags' | 'bar';
export interface Cloth {
  id: string;
  name: string;
  dari?: string;
  /** afghani; 0: his from the start */ price: number;
}
/** Clothes, by the part of the body. Prices are the game's own, like the wages in it. The ids are those of actors/outfits.ts. */
export const CLOTHES: { slot: Slot; title: string; dari: string; list: Cloth[] }[] = [
  {
    slot: 'suit',
    title: 'Shirt and trousers',
    dari: 'پیراهن و تنبان',
    list: [
      { id: 'beige', name: 'Beige', price: 0 },
      { id: 'white', name: 'White', price: 350 },
      { id: 'blue', name: 'Light blue', price: 350 },
      { id: 'olive', name: 'Olive', price: 350 },
      { id: 'grey', name: 'Grey', price: 400 },
    ],
  },
  {
    slot: 'over',
    title: 'Waistcoat and coat',
    dari: 'واسکت و بالاپوش',
    list: [
      { id: 'none', name: 'Nothing over it', price: 0 },
      { id: 'brown', name: 'Brown waistcoat', dari: 'واسکت نصواری', price: 0 },
      { id: 'black', name: 'Black waistcoat', dari: 'واسکت سیاه', price: 300 },
      { id: 'coat', name: 'Wool coat', dari: 'بالاپوش پشمی', price: 650 },
      { id: 'chapan', name: 'Striped chapan', dari: 'چپن راه‌راه', price: 1200 },
    ],
  },
  {
    slot: 'head',
    title: 'Hat',
    dari: 'کلاه',
    list: [
      { id: 'bare', name: 'No hat', price: 0 },
      { id: 'pakol', name: 'Brown pakol', dari: 'پکول نصواری', price: 180 },
      { id: 'pakol_grey', name: 'Grey pakol', dari: 'پکول خاکستری', price: 200 },
    ],
  },
  {
    slot: 'scarf',
    title: 'Scarf',
    dari: 'دستمال',
    list: [
      { id: 'none', name: 'No scarf', price: 0 },
      { id: 'check', name: 'Checked', dari: 'دستمال چارخانه', price: 0 },
      { id: 'wine', name: 'Wine red', dari: 'دستمال سرخ تیره', price: 120 },
      { id: 'green', name: 'Green', dari: 'دستمال سبز', price: 120 },
      { id: 'dark', name: 'Dark grey', dari: 'دستمال خاکستری', price: 120 },
    ],
  },
];
export const hasCloth = (o: Own | undefined, slot: Slot, c: Cloth) => !c.price || !!o?.closet?.includes(`${slot}:${c.id}`);
/** Friends pay a little less: 2 % for each step of friendship, 10 % at most. */
export const forFriend = (n: number, friend = 0) => Math.round((n * (1 - 0.02 * Math.max(0, Math.min(5, friend)))) / 5) * 5;
/** The offers begin on the second day. One thing in the clothes shop costs a quarter less, a new one each day. */
export function clothOffer(day: number, fit: (slot: Slot, c: Cloth) => unknown = () => true): string {
  if (day < 1) return '';
  const l = CLOTHES.flatMap((c) => c.list.filter((q) => q.price && fit(c.slot, q)).map((q) => `${c.slot}:${q.id}`));
  return l[Math.floor(lot(day, 'cloth') * l.length)];
}
/** Coats are cheap while nobody needs one. */
export const clothPrice = (slot: Slot, c: Cloth, offer: boolean, day: number, cold: number, friend: number) =>
  forFriend(c.price * (offer ? 0.75 : 1) * (slot === 'over' && c.price > 500 && cold < 0.1 && day > 0 ? 0.85 : 1), friend);
/** Arezu's lined jacket and hooded sweater. */
export const HER_WARMTH = 0.8;
/** How warm he is dressed, 0 to 1. `wool`: his own jacket is a wool one. */
export const warmth = (w: Wear, wool = false) =>
  Math.min(
    1,
    (wool ? 0.7 : ({ none: 0, brown: 0.2, black: 0.2, coat: 0.65, chapan: 0.75 } as Record<string, number>)[w.over]) +
      (w.head === 'bare' ? 0 : 0.2) +
      (w.scarf === 'none' ? 0 : 0.1),
  );
/** The colours of vehicles and clothes in Dari. */
export const COLOUR: Record<string, string> = {
  Beige: 'کریمی',
  White: 'سفید',
  'Light blue': 'آبی روشن',
  Olive: 'زیتونی',
  Grey: 'خاکستری',
  Black: 'سیاه',
  Red: 'سرخ',
  Blue: 'آبی',
  Green: 'سبز',
  Yellow: 'زرد',
  Sand: 'ریگی',
  Silver: 'نقره‌ای',
  Turquoise: 'فیروزه‌ای',
  'Dark green': 'سبز تیره',
  'Dark red': 'سرخ تیره',
  'Dark blue': 'آبی تیره',
  'Pale grey': 'خاکستری روشن',
  'Slate blue': 'آبی خاکستری',
  'Rust red': 'سرخ زنگاری',
  'Nothing over it': 'بی واسکت',
  'No hat': 'بی کلاه',
  'No scarf': 'بی دستمال',
};
export interface Model {
  look: Look;
  name: string;
  dari?: string;
  price: number;
  colors: [string, number][];
}
/** What the vehicle seller has. */
export const MODELS: Model[] = [
  {
    look: 'bicycle',
    name: 'Bicycle',
    dari: 'بایسکل',
    price: 400,
    colors: [
      ['Dark green', 0x14201a],
      ['Turquoise', 0x1f7f95],
      ['Dark red', 0x4a1512],
      ['Dark blue', 0x1c2b4a],
    ],
  },
  {
    look: 'motorbike',
    name: 'Motorbike',
    dari: 'موترسایکل',
    price: 1500,
    colors: [
      ['Red', 0x7a1512],
      ['Black', 0x15181c],
      ['Dark blue', 0x1c2f55],
    ],
  },
  {
    look: 'zarang',
    name: 'Zarang',
    dari: 'زرنج',
    price: 3500,
    colors: [
      ['Blue', 0x1c5a8c],
      ['Red', 0x9c2018],
      ['Green', 0x23703e],
      ['Yellow', 0xc79418],
    ],
  },
  {
    look: 'wagon',
    name: 'Corolla estate',
    dari: 'کرولا استیشن',
    price: 5500,
    colors: [
      ['Pale grey', 0xc9c5b8],
      ['White', 0xe4e0d4],
      ['Dark red', 0x7d1f1d],
      ['Dark blue', 0x24324a],
    ],
  },
  {
    look: 'buggy',
    name: 'Buggy',
    dari: 'موتر صحرایی',
    price: 8000,
    colors: [
      ['Sand', 0xc8b48a],
      ['Turquoise', 0x2f6f78],
      ['Rust red', 0x9c3a1e],
      ['White', 0xd6d0c0],
      ['Olive', 0x4d5a3c],
    ],
  },
  {
    look: 'jeep',
    name: 'Jeep',
    dari: 'جیپ',
    price: 11000,
    colors: [
      ['White', 0xe6e3da],
      ['Sand', 0x8f8a72],
      ['Slate blue', 0x5a6b7c],
      ['Rust red', 0x7a3a28],
      ['Green', 0x4a5744],
    ],
  },
  {
    look: 'surf',
    name: 'Hilux Surf',
    dari: 'سرف',
    price: 14000,
    colors: [
      ['Blue', 0x1a1f63],
      ['White', 0xe4e2da],
      ['Dark green', 0x1f3a2c],
      ['Silver', 0x9a9da0],
      ['Dark red', 0x5e1719],
    ],
  },
];
/** The name inside a sentence. */ export const said = (m: Model) => (/^(Corolla|Hilux)/.test(m.name) ? m.name : m.name.toLowerCase());
export const modelOf = (look: string) => MODELS.find((m) => m.look === look) ?? MODELS[0];
/** A worn one that the seller lets go for less, another one each day. */
export const USED = 0.45;
export const usedOffer = (day: number) => (day < 1 ? -1 : Math.floor(lot(day, 'used') * MODELS.length));
export const modelPrice = (i: number, day: number, friend: number) => forFriend(MODELS[i].price * (usedOffer(day) === i ? 0.62 : 1), friend);
/** More than this he cannot keep. */ export const MOST = 6;
/** Afghani for a full repair of a wreck, and for what is broken now. */
export const repairCost = (r: Ride) => (r.hp > 0.985 ? 0 : Math.max(20, Math.round((modelOf(r.look).price * 0.12 * (1 - r.hp)) / 10) * 10));
/** What the seller pays: half, less for a damaged one. */
export const worth = (r: Ride) => Math.round((modelOf(r.look).price * (0.2 + 0.3 * r.hp)) / 10) * 10;
/** Afghani for a new coat of paint. */
export const paintCost = (look: string) => Math.max(50, Math.round((modelOf(look).price * 0.04) / 10) * 10);
/** After so many metres without a service driving wears the vehicle down, to WORN at worst. */ export const SERVICE = 25000,
  WORN = 0.55;
export const serviceCost = (look: string) => Math.max(20, Math.round((modelOf(look).price * 0.015) / 10) * 10);
/** Afghani for a wash. With less dirt than CLEAN passengers pay more. */ export const WASH = 20,
  CLEAN = 0.4;
/** What can be added, and which vehicles it fits. The jeep has a bar from the factory, and a three-wheeler has nothing to fix one to. */
export const KITS: { id: Kit; for: (l: string) => boolean; t: (l: string) => Pair; price: (l: string) => number; note: Pair }[] = [
  {
    id: 'bags',
    for: () => true,
    t: (l) => (twoWheels(l) ? ['Saddlebags', 'خورجین'] : ['Stronger springs', 'فنرهای محکم‌تر']),
    price: (l) => Math.max(60, Math.round((modelOf(l).price * 0.06) / 10) * 10),
    note: ['Carries more bags, and carries them better.', 'حالا زیادتر بوجی می‌برد، و بهتر می‌برد.'],
  },
  {
    id: 'bar',
    for: (l) => l === 'wagon' || l === 'surf',
    t: () => ['Steel front bar', 'میله آهنی پیش روی'],
    price: (l) => Math.max(150, Math.round((modelOf(l).price * 0.05) / 10) * 10),
    note: ['A knock at the front does half the damage and leaves smaller dents.', 'تکر از پیش روی نیم آن خرابی می‌کند و جای تکر خردتر می‌ماند.'],
  },
];
const twoWheels = (l: string) => l === 'bicycle' || l === 'motorbike';
/** Afghani to have one of his vehicles brought to the workshop. */ export const FETCH = 100;
/** Afghani for the house, and the part he can pay at a time. */ export const HOUSE = 18000,
  PART = 1000;
/** What can be added to the house. */
export const EXTRAS: { id: Extra; name: string; dari: string; price: number; note: Pair }[] = [
  {
    id: 'cellar',
    name: 'Potato cellar',
    dari: 'زیرزمینی کچالو',
    price: 1200,
    note: ['Room for 40 bags. Potatoes are cheap in autumn and expensive in winter.', 'جای ۴۰ بوجی. کچالو در خزان ارزان است و در زمستان قیمت.'],
  },
  { id: 'hens', name: 'Five hens', dari: 'پنج مرغ', price: 400, note: ['Fresh eggs while you are out.', 'تا که بیرون استی، تخم تازه.'] },
  {
    id: 'guest',
    name: 'Room for travellers',
    dari: 'اتاق مسافر',
    price: 900,
    note: ['Travellers sleep in the storeroom and pay you.', 'مسافرها در گدام خو می‌شوند و پیسه می‌دهند.'],
  },
];
/** One round at home, in seconds that he plays: eggs and rent, and how much waits for him at most. */ export const ROUND = 600,
  EGGS = 3,
  RENT = 80,
  LIMIT = 5;
