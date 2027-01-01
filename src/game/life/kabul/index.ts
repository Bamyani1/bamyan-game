/** Everything to do in Kabul. A new activity is one file beside this one and one line here; what stands first in the list has the first choice of room on its street. The bazaars, streets and squares are real. Which stall stands where is a guess, except the bakery in Shahr-e Naw and the rooms, which are where the city's own list of businesses has one (src/city/kabul/shops.json). */
import type { Act } from '../act';
import { Bakery } from '../bakery';
import { BolaniStall, FruitCart } from '../food';
import type { Life } from '../index';
import { Chase } from './chase';
import { BigWheel, BumperCars } from './citypark';
import { BalaTea } from './bala';
import { climbs } from './climb';
import { HandCart } from './cart';
import { JuiceStand, KebabGrill, MantuSteamer } from './eat';
import { KiteFight } from './kites';
import { people } from './people';
import { pitches } from './pitch';
import { ClothesRack } from './rack';
import { Room } from './room';
import { SPOTS } from './spots';
import { taxis } from './taxi';
import { TeaPlace } from './tea';
export const kabul = (L: Life): Act[] => [
  /* Kote Sangi, where the road from Bamyan ends */
  new TeaPlace(L, 'tea_kote', 'Tea at Kote Sangi', ...SPOTS.tea_kote),
  new Bakery(L, { id: 'bakery_kote', title: 'Bake naan at Kote Sangi', who: 'The baker at Kote Sangi', at: SPOTS.bakery_kote }),
  new BolaniStall(L, { id: 'bolani_kote', title: 'Hot bolani at Kote Sangi', who: 'The bolani cook at Kote Sangi', at: SPOTS.bolani_kote }),
  new FruitCart(L, { id: 'fruit_kote', title: 'Fruit at Kote Sangi', who: 'The fruit seller at Kote Sangi', at: SPOTS.fruit_kote }),
  new Room(L, 'room_kote', 'A room south of Kote Sangi', 100, ...SPOTS.room_kote),
  new Chase(L),
  /* Mandawi, the lanes between the river and Jada-e Maiwand */
  new FruitCart(L, { id: 'fruit_mandawi', title: 'Fruit in Mandawi', who: 'The fruit seller in Mandawi', at: SPOTS.fruit_mandawi, road: 3, hours: [6, 18] }),
  new BolaniStall(L, { id: 'bolani_mandawi', title: 'Hot bolani in Mandawi', who: 'The bolani cook in Mandawi', at: SPOTS.bolani_mandawi, road: 3, hours: [8, 18] }),
  new Room(L, 'room_river', 'A room by the Kabul River', 150, ...SPOTS.room_river),
  /* Jada-e Maiwand */
  new TeaPlace(L, 'tea_maiwand', 'Tea on Jada-e Maiwand', ...SPOTS.tea_maiwand),
  new BolaniStall(L, { id: 'bolani_maiwand', title: 'Hot bolani on Jada-e Maiwand', who: 'The bolani cook on Jada-e Maiwand', at: SPOTS.bolani_maiwand }),
  new FruitCart(L, { id: 'fruit_maiwand', title: 'Fruit on Jada-e Maiwand', who: 'The fruit seller on Jada-e Maiwand', at: SPOTS.fruit_maiwand }),
  /* Shahr-e Naw, the new town round its park */
  new Bakery(L, { id: 'bakery_naw', title: 'Bake naan in Shahr-e Naw', who: 'The baker in Shahr-e Naw', at: SPOTS.bakery_naw }),
  new FruitCart(L, { id: 'fruit_naw', title: 'Fruit in Shahr-e Naw', who: 'The fruit seller in Shahr-e Naw', at: SPOTS.fruit_naw }),
  new BolaniStall(L, { id: 'bolani_naw', title: 'Hot bolani in Shahr-e Naw', who: 'The bolani cook in Shahr-e Naw', at: SPOTS.bolani_naw, hours: [9, 21] }),
  new TeaPlace(L, 'tea_naw', 'Tea by Shahr-e Naw Park', ...SPOTS.tea_naw, 3),
  new Room(L, 'room_naw', 'A room in Shahr-e Naw', 250, ...SPOTS.room_naw),
  new TeaPlace(L, 'tea_surkh', 'Tea in Pul-e Surkh', ...SPOTS.tea_surkh),
  /* rocks over the city */
  ...climbs(L),
  /* City Park by the river */ new BigWheel(L),
  new BumperCars(L),
  /* Bagh-e Bala, the court of the palace over the west of the city */
  new BalaTea(L, 'tea_bala', 'Tea at Bagh-e Bala', ...SPOTS.tea_bala),
  ...people(L),
  /* food streets and markets of the business list */
  new KebabGrill(L, { id: 'kebab_naw', title: 'Kebab in Shahr-e Naw', who: 'The kebab cook in Shahr-e Naw', at: SPOTS.kebab_naw, hours: [10, 23] }),
  new KebabGrill(L, { id: 'kebab_surkh', title: 'Kebab in Pul-e Surkh', who: 'The kebab cook in Pul-e Surkh', at: SPOTS.kebab_surkh, model: 'man_c' }),
  new MantuSteamer(L, { id: 'mantu_naw', title: 'Mantu on Flower Street', who: 'The mantu cook on Flower Street', at: SPOTS.mantu_naw }),
  new MantuSteamer(L, { id: 'mantu_asmayi', title: 'Mantu on Asmayi Road', who: 'The mantu cook on Asmayi Road', at: SPOTS.mantu_asmayi, model: 'man_a' }),
  new JuiceStand(L, { id: 'juice_naw', title: 'Juice and ice cream in Shahr-e Naw', who: 'The juice seller in Shahr-e Naw', at: SPOTS.juice_naw, hours: [9, 23] }),
  new JuiceStand(L, { id: 'juice_maiwand', title: 'Juice and ice cream on Jada-e Maiwand', who: 'The juice seller on Jada-e Maiwand', at: SPOTS.juice_maiwand, model: 'man_b' }),
  new ClothesRack(L, { id: 'clothes_mandawi', title: 'Clothes in Mandawi', who: 'The clothes seller in Mandawi', at: SPOTS.clothes_mandawi, road: 3, hours: [8, 18] }),
  new ClothesRack(L, { id: 'clothes_naw', title: 'Clothes in Shahr-e Naw', who: 'The clothes seller in Shahr-e Naw', at: SPOTS.clothes_naw, hours: [9, 21] }),
  /* work and games that move about */
  new HandCart(L),
  ...taxis(L),
  ...pitches(L),
  new KiteFight(L),
];
