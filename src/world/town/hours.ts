import type { ShopAt } from './rooms/plan';
import { here } from '../../city';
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
  office: [8, 17],
  clinic: [7.8, 20],
  hospital: [-1, 25],
  cafe: [8.5, 22],
  wear: [8.6, 20],
  electro: [8.4, 19],
  furniture: [8.5, 18.5],
  florist: [8, 20.5],
  birds: [7.5, 18],
  garage: [7.2, 18.6],
};
/** Hours that some trades stay open longer in a big city (City.night): there the evening belongs to food, clothes and telephones, while the wholesale bazaar closes at dusk. Nobody has counted it: an estimate. */
const LATE: Record<string, number> = { cafe: 0.7, kebab: 1.5, tea: 0.9, hotel: 1, juice: 3.4, grocer: 1.8, greens: 1.9, pharmacy: 1.4, bakery: 1.2, wear: 1.5, shoes: 2, mobile: 2.4, electro: 1.6, jewel: 1.6, photo: 1.8, barber: 1.6, toys: 1.6, florist: 1, driedfruit: 2.4 };
export function hoursOf(u: { trade: string; s: number }): [number, number] {
  const [a, c] = HOURS[u.trade] ?? [7.6, 18.6],
    b = here.night ? Math.min(22.6, c + (LATE[u.trade] ?? 0)) : c;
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
  office: 'office clerk',
  clinic: 'doctor',
  hospital: 'doorman',
  cafe: 'cook',
  wear: 'clothes seller',
  electro: 'electronics seller',
  furniture: 'furniture seller',
  florist: 'florist',
  birds: 'bird seller',
  garage: 'mechanic',
};
/** The clothes shop of game/own keeps its own hours and its own tailor. */
export const isClothes = (u: ShopAt) => u.trade === 'cloth' && !u.lite && Math.hypot(u.x - 162.9, u.z + 215.8) < 4;
