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
};
