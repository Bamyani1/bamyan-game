import type { City } from '../sangar/info';
import type { Place } from './types';
/** Real crossings and bridges of the map (world.json). Another city is one more entry. */
export const PLACES: Partial<Record<City, Place>> = {
  bamyan: {
    name: ['Bamyan?', 'بامیان؟'],
    posts: [
      /* west bridge */ [-252, -76],
      /* west end of the bazaar */ [-76, -190],
      /* below Latif's roof */ [97, -217.4],
      /* middle of the bazaar */ [380, -247],
      /* the police crossing */ [590, -269],
      /* towards the north bridge */ [646, -402],
      /* roundabout Kaka Baghcha Gul */ [-350, -684],
      /* the way to Gholghola */ [106.6, 71.5],
      /* SayedAbad street */ [498, 209],
    ],
    horns: [
      [-10, -206],
      [243, -230],
      [480, -258],
      [720, -284],
      [846, -288],
    ],
  },
  /* For missions alone: Kabul's free play has no post and no patrol (Missions.occupied). Each post stands beside a real crossing of the map, on ground that a tool found free of tar and houses (an island, a strip between lanes, a pavement); only the first was looked at. */
  kabul: {
    name: ['Kabul?', 'کابل؟'],
    posts: [
      /* north foot of the Kote Sangi flyover, the strip between its lanes */ [-1237, 958],
      /* Kote Sangi square, under the flyover */ [-1249.7, 1254.9],
      /* Dehbori roundabout */ [-520, 1324],
      /* Deh Mazang */ [1972.3, 1487.7],
      /* Maiwand roundabout */ [4568.9, 1122.3],
      /* Pashtunistan Square */ [4434.7, 404.5],
      /* Deh Afghanan */ [4000.1, 598.9],
    ],
    horns: [],
    rounds: [
      /* the fork before the foot: both pavements and the side street */ [[-1266.5, 967.6], [-1244, 905], [-1209, 961.6], [-1172, 966]],
      [[-1254.9, 1278.5], [-1243.1, 1218.2], [-1299.3, 1211.5], [-1306.3, 1245]],
      [[-520, 1391], [-487.8, 1312.4], [-533.6, 1293.8]],
      [[1991.8, 1519], [2009.2, 1470.4], [1951.7, 1424.1], [1942.7, 1491]],
      [[4567.6, 1133.2], [4522.6, 1122.5]],
      [[4430, 469], [4470.2, 389.9], [4395.7, 405]],
      [[4019.3, 661.7], [4027.1, 570.7], [3968.3, 525.8]],
    ],
  },
};
