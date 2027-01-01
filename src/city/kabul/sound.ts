/** What Kabul sounds like beyond its crowds and traffic: by quarter, judged from what stands there; nobody has measured it. Trades and places: tools/geo/cities/kabul_business.csv and kabul_trades.md. */
import type { Place } from '../../audio/city';
import { curve } from '../life';
import { TRADE, zone } from './life';
/** homes: lanes where carts pass and children play, roofs: keepers of pigeons, hum: how much of the city is heard */
const KIND: Record<string, [homes: number, roofs: number, hum: number]> = {
  BAZAAR: [0, 0.4, 1],
  NAW: [0.3, 0.2, 1],
  OLD: [0.6, 1, 0.9],
  PANEL: [0.8, 0.3, 0.8],
  INFORMAL: [1, 1, 0.7],
  PLANNED: [1, 0.5, 0.7],
  HILL: [0.9, 1, 1],
  CAMPUS: [0.1, 0, 0.7],
  DIPLO: [0.1, 0, 0.7],
  GOV: [0, 0, 0.8],
  GREEN: [0.4, 0, 0.7],
};
const place: Place = {
  quarter: (x, z) => KIND[zone(x, z)] ?? [0, 0, 0.6],
  roofed: (x, z) => zone(x, z) === 'BAZAAR',
  trade: (h) => curve(TRADE, h),
  spots: [
    // the bird market, Ka Faroshi
    ['k_cage', 4390, 992, 1.6, 1.15, 4.5, 60, 7, 18.5],
    ['k_loft', 4378, 1006, 2.5, 1.5, 4, 45, 7, 18.5],
    ['k_cage', 4402, 978, 1.6, 0.8, 4, 60, 7, 18.5],
    // Mandawi: somebody fries bolani at the mouth of a lane; where exactly is a guess
    ['sizzle', 4150, 860, 1, 0.5, 2.5, 30, 8.5, 18],
  ],
  /* where birds are sold and nobody calls out food; x, z, m */ birds: [4390, 992, 70],
  /* metal work: Murad Khani, Salang Wat, Quai Markaz, Qala-e Fathullah; x, z */ forges: [4640, 612, 3044, -233, 2160, -895, 3637, -1974, 3880, -2023],
  /* junctions where the traffic jams, Kote Sangi; x, z, m */ jams: [-1270, 1252, 200],
  /* hotels, wedding halls, hospitals, malls: x, z */ power: [
    -1979, -800, -1413, -836, -1220, -87, -1066, -576, -1060, -808, -1803, 897, -1414, 839, -1282, 1610, -1260, 1889, -1341, 2162, -1099, 2097, -1569, 3669, -548, -1371, -194, -1214, -111, -852, -300, 426, -895, 1762, -672, 1291, -547, 1358, -506, 1939, -479, 1640, 593, -1146, 788, -2040, 838, -1903, 977, -1759, 977, -1477, 176, 323, 162, 2076, 454, 2855, 528, 2576, 635, 2106, 689, 2556, 418, 3888, 719, 3624, 1919, -1624, 2017, -1750, 1082, -1014, 1681, -807, 1444, 1911, 1258, 2568, 1370, 2707, 1636, 2125, 2451, -1443, 2607, -1025, 2637, -1336, 2834, -1216, 2989, -1108, 2992, -1391, 2785, -736, 2948, -848, 2143, 2234, 3087, -1502, 3204, -1047, 3224, -1792, 3226, -1965, 3285, -1490, 3426, -1928, 3563, -1054, 3655, -1761, 3666, -1414, 3704, -1254, 3775, -1132, 4053, -1461, 3083, -953, 3111, -760, 3217, -99, 3320, -806, 3377, -140, 3441, -311, 3488, -805, 3490, -659, 3641, -602, 3846, -729, 3948, -4, 3969, -908, 4026, -128, 3463, 1011, 3678, 230, 3826, 418, 3971, 510, 3210, 1376, 3363, 1305, 3852, 1209, 4067, 1372, 4231, -1039, 4455, -1327, 4981, -1727, 5027, -1458, 4184, -828, 5064, -483, 4184, 530, 4246, 366, 4290, 1004, 4633, 1371, 5260, -1538, 6035, -981, 5506, 20, 6068, 1378,
  ],
};
export default place;
