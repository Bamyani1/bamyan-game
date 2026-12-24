import type { Slot, Wear } from '../../actors/outfits';
/** What Jan Mohsen owns, as it stands in the save. */
export interface Own { wear?: Wear; /** bought clothes, as `slot:id` */ closet?: string[] }
export interface Cloth { id: string; name: string; dari?: string; /** afghani; 0: his from the start */ price: number }
/** Clothes, by the part of the body. Prices are the game's own, like the wages in it. The ids are those of actors/outfits.ts. */
export const CLOTHES: { slot: Slot; title: string; list: Cloth[] }[] = [
  { slot: 'suit', title: 'Shirt and trousers', list: [{ id: 'beige', name: 'Beige', price: 0 }, { id: 'white', name: 'White', price: 350 }, { id: 'blue', name: 'Light blue', price: 350 }, { id: 'olive', name: 'Olive', price: 350 }, { id: 'grey', name: 'Grey', price: 400 }] },
  { slot: 'over', title: 'Waistcoat and coat', list: [{ id: 'none', name: 'Nothing over it', price: 0 }, { id: 'brown', name: 'Brown waistcoat', dari: 'واسکت', price: 0 }, { id: 'black', name: 'Black waistcoat', dari: 'واسکت', price: 300 }, { id: 'coat', name: 'Wool coat', dari: 'بالاپوش', price: 650 }, { id: 'chapan', name: 'Striped chapan', dari: 'چپن', price: 1200 }] },
  { slot: 'head', title: 'Hat', list: [{ id: 'bare', name: 'No hat', price: 0 }, { id: 'pakol', name: 'Brown pakol', dari: 'پکول', price: 180 }, { id: 'pakol_grey', name: 'Grey pakol', dari: 'پکول', price: 200 }] },
  { slot: 'scarf', title: 'Scarf', list: [{ id: 'none', name: 'No scarf', price: 0 }, { id: 'check', name: 'Checked', dari: 'دستمال', price: 0 }, { id: 'wine', name: 'Wine red', dari: 'دستمال', price: 120 }, { id: 'green', name: 'Green', dari: 'دستمال', price: 120 }, { id: 'dark', name: 'Dark grey', dari: 'دستمال', price: 120 }] },
];
export const hasCloth = (o: Own | undefined, slot: Slot, c: Cloth) => !c.price || !!o?.closet?.includes(`${slot}:${c.id}`);
