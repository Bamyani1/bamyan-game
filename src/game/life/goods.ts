/** Things that can be bought, carried and eaten. Prices are in afghani and are the author's guess. */
export interface Good {
  id: string;
  name: string;
  dari?: string;
  price: number;
  /** energy when eaten or drunk */ food?: number;
  drink?: boolean;
  shape: 'naan' | 'bolani' | 'fruit' | 'glass' | 'bottle' | 'none';
  color?: number;
  many?: string;
}
export const GOODS: Record<string, Good> = {
  naan: { id: 'naan', name: 'Naan', dari: 'نان', price: 20, food: 22, shape: 'naan' },
  bolani: { id: 'bolani', name: 'Potato bolani', dari: 'بولانی کچالو', price: 30, food: 34, shape: 'bolani', color: 0xc99650 },
  leek: { id: 'leek', name: 'Leek bolani', dari: 'بولانی گندنه', price: 40, food: 38, shape: 'bolani', color: 0xa8995a },
  apricot: { id: 'apricot', name: 'Apricots', dari: 'زردآلو', price: 30, food: 12, shape: 'fruit', color: 0xf0a040 },
  apple: { id: 'apple', name: 'Apple', dari: 'سیب', price: 15, food: 12, shape: 'fruit', color: 0xb8322a },
  qurut: { id: 'qurut', name: 'Qurut', dari: 'قروت', price: 20, food: 14, shape: 'fruit', color: 0xece4d2 },
  water: { id: 'water', name: 'Water', dari: 'آب', price: 20, food: 10, drink: true, shape: 'bottle' },
  egg: { id: 'egg', name: 'Boiled eggs', dari: 'تخم مرغ', price: 15, food: 18, shape: 'fruit', color: 0xe9d9bd },
  tea: { id: 'tea', name: 'Green tea', dari: 'چای سبز', price: 20, food: 20, drink: true, shape: 'glass' },
};
