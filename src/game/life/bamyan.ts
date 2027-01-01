/** Everything to do in Bamyan, in the order in which the places are looked for: one that comes first has the first choice of room. */
import { races } from '../race';
import { ClothesShop } from '../own/clothes';
import { Deed, HomeBed, Wardrobe } from '../own/home';
import { POSTS } from '../own/market';
import { Trade } from '../own/trade';
import { Seller, Workshop } from '../own/wheels';
import { Cellar, HomeYard } from '../own/yard';
import type { Act } from './act';
import { Bakery } from './bakery';
import { Loom, Pakhsa, Sorting, Tyre } from './craft';
import { Donkey } from './donkey';
import { farJobs } from './far';
import { Gate, Hoe, Reap } from './farm';
import { BolaniStall, FruitCart, Tea } from './food';
import { Football } from './football';
import { cushions } from './guest';
import type { Life } from './index';
import { KiteFly } from './kite';
import { meetings } from './meet';
import { Photographer } from './old';
import { Minivan, Porter } from './porter';
import { Bed, Herd, Listen } from './quiet';
import { Slope } from './slope';
import { Pump, Scope, Seat } from './small';
import { Marbles, Parcels, Tour } from './town';
export const bamyan = (L: Life): Act[] => [
  new FruitCart(L),
  new BolaniStall(L),
  new Tea(L),
  new Bakery(L),
  new Football(L),
  ...races(L),
  new Slope(L),
  new Hoe(L),
  new Gate(L),
  new Reap(L),
  new Donkey(L),
  new KiteFly(L),
  new Porter(L),
  new Minivan(L),
  new Bed(
    L,
    {
      id: 'home',
      title: 'Sleep at home',
      dari: 'خو در خانه',
      icon: 'seat',
      note: ['Rest an hour or sleep until morning.', 'یک ساعت دم بگیر یا تا صبح خو شو.'],
    },
    'home',
    [60, -232],
    0,
  ),
  new Bed(
    L,
    {
      id: 'guest',
      title: 'The guest room',
      dari: 'مهمان‌خانه',
      icon: 'seat',
      note: ['A mattress and a quiet night for 100 afghani.', 'یک توشک و یک شب آرام به ۱۰۰ افغانی.'],
    },
    'house_guest_seat',
    [260, -189],
    100,
  ),
  new Listen(L),
  new Herd(L),
  new Tour(L),
  new Sorting(L),
  new Marbles(L),
  new Loom(L),
  new Pakhsa(L),
  new Tyre(L),
  new Parcels(L),
  new Photographer(L, L.old),
  new ClothesShop(L),
  new Seller(L),
  new Workshop(L),
  new Deed(L),
  new HomeBed(L),
  new Wardrobe(L),
  ...POSTS.map((p) => new Trade(L, p)),
  new HomeYard(L),
  new Cellar(L),
  ...cushions(L),
  new Seat(L, 'seat_yurt', [-548, 292], Math.PI),
  new Seat(L, 'seat_park', [140, 392]),
  new Seat(L, 'seat_river', [-262, -90]),
  new Seat(L, 'seat_cliff', [-330, -640], Math.PI),
  new Seat(L, 'seat_ghol', [736, 752], 0),
  new Seat(L, 'seat_field', [619, 492]),
  new Seat(L, 'seat_bazaar', [262, -262]),
  new Pump(L, 'pump_home', [64, -204]),
  new Pump(L, 'pump_west', [-150, -64]),
  new Pump(L, 'pump_uni', [560, -640]),
  new Scope(L, 'scope_cliff', [-400, -650], [-217, -950, 28]),
  new Scope(L, 'scope_yurt', [-560, 300], [-1004, -716, 36]),
  ...farJobs(L),
  ...meetings(L),
  L.pack.house,
];
