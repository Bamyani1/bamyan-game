import type { ShopAt } from './rooms/plan';
/** When the shops of the bazaar open and close, by trade. No shop keeps the hour of its neighbour exactly. */
const HOURS: Record<string, [number, number]> = {
  bakery: [5, 19.6],
  greens: [6.4, 19.2],
  butcher: [6.4, 18],
  tea: [5.8, 21.2],
  hotel: [5.8, 21.6],
  kebab: [10, 21],
  grocer: [6.7, 20.4],
  pharmacy: [7.6, 21],
  barber: [8, 19.4],
  firewood: [7, 17.8],
  carpenter: [7.3, 17.9],
  flour: [7, 18],
  tyres: [7, 19.3],
  gas: [7.2, 18.4],
  jewel: [8.6, 17.8],
  carpet: [8.5, 18],
  handicraft: [8.4, 18.3],
  books: [8, 18],
};
export function hoursOf(u: { trade: string; s: number }): [number, number] {
  const [a, b] = HOURS[u.trade] ?? [7.6, 18.6];
  return [a + (((u.s * 173) % 1) - 0.5) * 0.6, b + (((u.s * 91) % 1) - 0.5) * 0.7];
}
export const inHours = (h: [number, number], t: number) => t >= h[0] && t < h[1];
/** What the man behind the counter is called. */
export const TRADER: Record<string, string> = {
  greens: 'greengrocer',
  spice: 'spice seller',
  grocer: 'grocer',
  driedfruit: 'dried fruit seller',
  butcher: 'butcher',
  tea: 'tea seller',
  flour: 'flour seller',
  plastic: 'household goods',
  kebab: 'kebab cook',
  pharmacy: 'pharmacist',
  barber: 'barber',
  cloth: 'cloth seller',
  tailor: 'tailor',
  shoes: 'shoe seller',
  toys: 'toy seller',
  bakery: 'baker',
  stoves: 'stove maker',
  pots: 'pot seller',
  hardware: 'tool seller',
  firewood: 'wood seller',
  gas: 'gas seller',
  carpenter: 'carpenter',
  mobile: 'phone seller',
  books: 'bookseller',
  photo: 'photographer',
  jewel: 'jeweller',
  handicraft: 'craft seller',
  carpet: 'carpet seller',
  solar: 'solar seller',
  hotel: 'innkeeper',
  tyres: 'tyre man',
  moto: 'motorbike mechanic',
};
/** The clothes shop of game/own keeps its own hours and its own tailor. */
export const isClothes = (u: ShopAt) => u.trade === 'cloth' && !u.lite && Math.hypot(u.x - 162.9, u.z + 215.8) < 4;
