/** Everything to do in Kabul. A new activity is one file beside this one and one line here; what stands first in the list has the first choice of room on its street. The bazaars, streets and squares are real. Which stall stands where is a guess, except the bakery in Shahr-e Naw and the rooms, which are where the city's own list of businesses has one (src/city/kabul/shops.json). */
import type { Act } from '../act';
import { Bakery } from '../bakery';
import { BolaniStall, FruitCart } from '../food';
import type { Life } from '../index';
import { people } from './people';
import { Room } from './room';
import { TeaPlace } from './tea';
export const kabul = (L: Life): Act[] => [
  /* Kote Sangi, where the road from Bamyan ends */
  new TeaPlace(L, 'tea_kote', 'Tea at Kote Sangi', -1300, 1240),
  new Bakery(L, { id: 'bakery_kote', title: 'Bake naan at Kote Sangi', who: 'The baker at Kote Sangi', x: -1240, z: 1180 }),
  new BolaniStall(L, { id: 'bolani_kote', title: 'Hot bolani at Kote Sangi', who: 'The bolani cook at Kote Sangi', x: -1221, z: 1260 }),
  new FruitCart(L, { id: 'fruit_kote', title: 'Fruit at Kote Sangi', who: 'The fruit seller at Kote Sangi', x: -1262, z: 1207 }),
  new Room(L, 'room_kote', 'A room south of Kote Sangi', 100, -1222, 1751),
  /* Mandawi, the lanes between the river and Jada-e Maiwand */
  new FruitCart(L, { id: 'fruit_mandawi', title: 'Fruit in Mandawi', who: 'The fruit seller in Mandawi', x: 4276, z: 863, road: 3, hours: [6, 18] }),
  new BolaniStall(L, { id: 'bolani_mandawi', title: 'Hot bolani in Mandawi', who: 'The bolani cook in Mandawi', x: 4231, z: 897, road: 3, hours: [8, 18] }),
  new Room(L, 'room_river', 'A room by the Kabul River', 150, 3935, 503),
  /* Jada-e Maiwand */
  new TeaPlace(L, 'tea_maiwand', 'Tea on Jada-e Maiwand', 4360, 1125),
  new BolaniStall(L, { id: 'bolani_maiwand', title: 'Hot bolani on Jada-e Maiwand', who: 'The bolani cook on Jada-e Maiwand', x: 4200, z: 1140 }),
  new FruitCart(L, { id: 'fruit_maiwand', title: 'Fruit on Jada-e Maiwand', who: 'The fruit seller on Jada-e Maiwand', x: 4547, z: 1118 }),
  /* Shahr-e Naw, the new town round its park */
  new Bakery(L, { id: 'bakery_naw', title: 'Bake naan in Shahr-e Naw', who: 'The baker in Shahr-e Naw', x: 3268, z: -750 }),
  new FruitCart(L, { id: 'fruit_naw', title: 'Fruit in Shahr-e Naw', who: 'The fruit seller in Shahr-e Naw', x: 3163, z: -982 }),
  new BolaniStall(L, { id: 'bolani_naw', title: 'Hot bolani in Shahr-e Naw', who: 'The bolani cook in Shahr-e Naw', x: 3260, z: -1040, hours: [9, 21] }),
  new TeaPlace(L, 'tea_naw', 'Tea by Shahr-e Naw Park', 3396, -1040),
  new Room(L, 'room_naw', 'A room in Shahr-e Naw', 250, 3087, -982),
  new TeaPlace(L, 'tea_surkh', 'Tea in Pul-e Surkh', 1122, 1984),
  ...people(L),
];
