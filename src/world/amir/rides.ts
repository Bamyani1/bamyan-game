/** Where the minivans of the bus station go: real places too far for a walk. km: along the roads of the map from the station; to Band-e Amir and Shahr-e Zuhak as people there tell it. */
import type { CityId } from '../../city/types';
import type { World } from '../world';
import { kabulOut, lakeStop, near, REDCITY, redStop, type Stop } from './stops';
export interface Ride {
  /** also the name of the gate where the ride home begins */ id: string;
  en: string;
  fa: string;
  km: number;
  kmFa: string;
  hours: number;
  /** on the dark screen */ card: string;
  /** in the list, and on the first arrival */ tip: string;
  stop(w: World): Stop;
  /** another city: the page loads again there (game/journey) */ city?: CityId;
}
/** 75 km, much of it gravel, at about 50 km/h. */
export const AMIR: Ride = {
  id: 'van',
  en: 'Band-e Amir',
  fa: 'بند امیر',
  km: 75,
  kmFa: '۷۵',
  hours: 1.5,
  card: '75 km of mountain road',
  tip: 'Blue lakes high in the mountains, with swan boats.',
  stop: lakeStop,
};
export const RED: Ride = {
  id: 'red',
  en: 'Shahr-e Zuhak',
  fa: 'شهر ضحاک',
  km: 15,
  kmFa: '۱۵',
  hours: 0.35,
  card: '15 km through the valley',
  tip: 'The red fortress on its hill, down the river.',
  stop: redStop,
};
/** The road that begins at Kote Sangi and goes by Maidan Shar, the Unai and the Hajigak pass (en.wikipedia.org/wiki/Hajigak_Pass); about 200 km (travel2unlimited.com), nine hours in a minivan (en.wikivoyage.org/wiki/Bamiyan). Its stop lies in Kabul. */
export const KABUL: Ride = {
  id: 'kabul',
  city: 'kabul',
  en: 'Kabul',
  fa: 'کابل',
  km: 200,
  kmFa: '۲۰۰',
  hours: 9,
  card: '200 km over the Hajigak and the Unai pass',
  tip: 'The capital, nine hours away over two high passes. You get out at Kote Sangi, in the west of the city.',
  stop: kabulOut,
};
/** The list at the station. The hidden track is not told here. The version for testers has no station. */
export const RIDES: Ride[] = !REDCITY
  ? []
  : [
      {
        id: 'ski',
        en: 'Ski hill',
        fa: '',
        km: 7,
        kmFa: '۷',
        hours: 0.25,
        card: '7 km up the river to Khawal',
        tip: 'Snow, a lift and skis to borrow, from 6:30 to 17:00.',
        /* between two trees of the west verge, clear of the run-out and of the yard of the hut */ stop: (w) => ({
          ...near(w, 1428, 5043.4, 1424, 5200, 0, 0, 1),
          foot: { x: 1428.6, z: 5038, yaw: -0.6 },
        }),
      },
      AMIR,
      KABUL,
      RED,
      {
        id: 'foladi',
        en: 'Foladi Valley',
        fa: 'دره فولادی',
        km: 4,
        kmFa: '۴',
        hours: 0.15,
        card: '4 km up the Foladi stream',
        tip: "Fields and villages below the Koh-e Baba, and old monks' caves.",
        stop: (w) => near(w, -3690, 2255, -3850, 2370, 0),
      },
      {
        id: 'duabi',
        en: 'Du Abi',
        fa: 'دو آبی',
        km: 8,
        kmFa: '۸',
        hours: 0.3,
        card: '8 km up the Foladi Valley',
        tip: 'A village high in the valley. A house there needs firewood split.',
        stop: (w) => near(w, -4915, 5280, -4700, 5490, 0),
      },
      {
        id: 'kakrak',
        en: 'Kakrak caves',
        fa: 'سموچ‌های ککرک',
        km: 6,
        kmFa: '۶',
        hours: 0.2,
        card: '6 km into the Kakrak valley',
        tip: 'More than a hundred caves and an empty niche.',
        stop: (w) => ({ ...near(w, 1866, 1722, 1864, 1840, 0), foot: { x: 1867.8, z: 1713, yaw: 1.6 } }),
      },
      {
        id: 'airport',
        en: 'Bamyan airport',
        fa: 'میدان هوایی بامیان',
        km: 2,
        kmFa: '۲',
        hours: 0.08,
        card: '2 km to the high ground south of the town',
        tip: 'The runway on the high ground above the town.',
        /* on the street in front of the terminal */ stop: (w) => near(w, -115, 1045, -90, 1047, 0, 0.1),
      },
      {
        id: 'gholghola',
        en: 'Shahr-e Gholghola',
        fa: 'شهر غلغله',
        km: 2,
        kmFa: '۲',
        hours: 0.1,
        card: '2 km down Sayedabad Street',
        tip: 'The City of Screams, ruins on a hill above the fields.',
        stop: (w) => near(w, 712, 748, 728, 778, 0, 2.2),
      },
    ];
/** Those with a ride back that starts and ends in the land of the town. */
export const NEARBY = RIDES.filter((r) => r !== AMIR && !r.city);
/** What the ride home is called: inside the town only the station is a place to go to. */
export const home = (r: Ride): [string, string] => (r.km > 3 ? ['Bamyan', 'بامیان'] : ['Bus station', 'ترمینل']);
const THE: Record<string, string> = {
  'Ski hill': 'the ski hill',
  'Kakrak caves': 'the Kakrak caves',
  'Foladi Valley': 'the Foladi Valley',
  'Bus station': 'the bus station',
};
/** The name as it stands in a sentence. */
export const called = (en: string) => THE[en] ?? en;
