import type { Slot, Wear } from '../../actors/outfits';
import type { Look } from '../../vehicles/specs';
import type { Bags } from './market';
/** What Jan Mohsen owns, as it stands in the save. */
export interface Own { wear?: Wear; /** bought clothes, as `slot:id` */ closet?: string[]; cars?: Ride[]; /** the house is his */ home?: boolean; /** played days */ clock?: number; /** how far he has moved the price of a thing at a trader, and when */ press?: Record<string, [number, number]>; /** the best trip so far */ trip?: number }
/** A vehicle of his: hp from 0 (a wreck) to 1, and where he left it. */
export interface Ride { id: string; look: Look; color: number; hp: number; x: number; y: number; z: number; yaw: number; /** bags on it */ load?: Bags; /** metres since the last service */ run?: number; /** dirt on the paint, 0 to 1 */ dust?: number; /** what the workshop has added */ kit?: Kit[] }
export type Kit = 'bags' | 'bar';
export interface Cloth { id: string; name: string; dari?: string; /** afghani; 0: his from the start */ price: number }
/** Clothes, by the part of the body. Prices are the game's own, like the wages in it. The ids are those of actors/outfits.ts. */
export const CLOTHES: { slot: Slot; title: string; list: Cloth[] }[] = [
  { slot: 'suit', title: 'Shirt and trousers', list: [{ id: 'beige', name: 'Beige', price: 0 }, { id: 'white', name: 'White', price: 350 }, { id: 'blue', name: 'Light blue', price: 350 }, { id: 'olive', name: 'Olive', price: 350 }, { id: 'grey', name: 'Grey', price: 400 }] },
  { slot: 'over', title: 'Waistcoat and coat', list: [{ id: 'none', name: 'Nothing over it', price: 0 }, { id: 'brown', name: 'Brown waistcoat', dari: 'واسکت', price: 0 }, { id: 'black', name: 'Black waistcoat', dari: 'واسکت', price: 300 }, { id: 'coat', name: 'Wool coat', dari: 'بالاپوش', price: 650 }, { id: 'chapan', name: 'Striped chapan', dari: 'چپن', price: 1200 }] },
  { slot: 'head', title: 'Hat', list: [{ id: 'bare', name: 'No hat', price: 0 }, { id: 'pakol', name: 'Brown pakol', dari: 'پکول', price: 180 }, { id: 'pakol_grey', name: 'Grey pakol', dari: 'پکول', price: 200 }] },
  { slot: 'scarf', title: 'Scarf', list: [{ id: 'none', name: 'No scarf', price: 0 }, { id: 'check', name: 'Checked', dari: 'دستمال', price: 0 }, { id: 'wine', name: 'Wine red', dari: 'دستمال', price: 120 }, { id: 'green', name: 'Green', dari: 'دستمال', price: 120 }, { id: 'dark', name: 'Dark grey', dari: 'دستمال', price: 120 }] },
];
export const hasCloth = (o: Own | undefined, slot: Slot, c: Cloth) => !c.price || !!o?.closet?.includes(`${slot}:${c.id}`);
export interface Model { look: Look; name: string; dari: string; price: number; colors: [string, number][] }
/** What the vehicle seller has. */
export const MODELS: Model[] = [
  { look: 'bicycle', name: 'Bicycle', dari: 'بایسکل', price: 400, colors: [['Dark green', 0x14201a], ['Turquoise', 0x1f7f95], ['Dark red', 0x4a1512], ['Dark blue', 0x1c2b4a]] },
  { look: 'motorbike', name: 'Motorbike', dari: 'موترسایکل', price: 1500, colors: [['Red', 0x7a1512], ['Black', 0x15181c], ['Dark blue', 0x1c2f55]] },
  { look: 'zarang', name: 'Zarang', dari: 'زرنج', price: 3500, colors: [['Blue', 0x1c5a8c], ['Red', 0x9c2018], ['Green', 0x23703e], ['Yellow', 0xc79418]] },
  { look: 'wagon', name: 'Estate car', dari: 'کرولا استیشن', price: 5500, colors: [['Pale grey', 0xc9c5b8], ['White', 0xe4e0d4], ['Dark red', 0x7d1f1d], ['Dark blue', 0x24324a]] },
  { look: 'jeep', name: 'Jeep', dari: 'جیپ', price: 11000, colors: [['White', 0xe6e3da], ['Sand', 0x8f8a72], ['Slate blue', 0x5a6b7c], ['Rust red', 0x7a3a28], ['Green', 0x4a5744]] },
  { look: 'surf', name: 'Hilux Surf', dari: 'سرف', price: 14000, colors: [['Blue', 0x1a1f63], ['White', 0xe4e2da], ['Dark green', 0x1f3a2c], ['Silver', 0x9a9da0], ['Dark red', 0x5e1719]] },
];
export const modelOf = (look: string) => MODELS.find((m) => m.look === look) ?? MODELS[0];
/** More than this he cannot keep. */ export const MOST = 6;
/** Afghani for a full repair of a wreck, and for what is broken now. */
export const repairCost = (r: Ride) => (r.hp > 0.985 ? 0 : Math.max(20, Math.round((modelOf(r.look).price * 0.12 * (1 - r.hp)) / 10) * 10));
/** What the seller pays: half, less for a damaged one. */
export const worth = (r: Ride) => Math.round((modelOf(r.look).price * (0.2 + 0.3 * r.hp)) / 10) * 10;
/** Afghani for a new coat of paint. */
export const paintCost = (look: string) => Math.max(50, Math.round((modelOf(look).price * 0.04) / 10) * 10);
/** After so many metres without a service driving wears the vehicle down, to WORN at worst. */ export const SERVICE = 25000, WORN = 0.55;
export const serviceCost = (look: string) => Math.max(20, Math.round((modelOf(look).price * 0.015) / 10) * 10);
/** Afghani for a wash. With less dirt than CLEAN passengers pay more. */ export const WASH = 20, CLEAN = 0.4;
/** What can be added, and which vehicles it fits. The jeep has a bar from the factory. */
export const KITS: { id: Kit; for: (l: string) => boolean; t: (l: string) => string; price: (l: string) => number; note: string }[] = [
  { id: 'bags', for: () => true, t: (l) => (twoWheels(l) ? 'Saddlebags' : 'Stronger springs'), price: (l) => Math.max(60, Math.round((modelOf(l).price * 0.06) / 10) * 10), note: 'It carries more bags now.' },
  { id: 'bar', for: (l) => !twoWheels(l) && l !== 'jeep', t: () => 'Steel front bar', price: (l) => Math.max(150, Math.round((modelOf(l).price * 0.05) / 10) * 10), note: 'Knocks do 40 % less damage.' },
];
const twoWheels = (l: string) => l === 'bicycle' || l === 'motorbike';
/** Afghani to have one of his vehicles brought to the workshop. */ export const FETCH = 100;
/** Afghani for the house. */ export const HOUSE = 18000;
