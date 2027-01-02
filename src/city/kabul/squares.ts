/** Kabul's crowded squares. Places: the map. Rows: where vehicles stand on the satellite picture of 2022 and in videos of 2026 (taxi stands and queues of minivans at Kote Sangi, small buses at Maiwand), moved to the kerbs as built; which vehicle stands where is a guess. */
import type { Rank, Square } from '../life';
const TAXI: Rank['mix'] = [['taxi', 0.7], ['corolla', 0.3]],
  VANS: Rank['mix'] = [['hiace', 0.6], ['minibus', 0.25], ['van', 0.15]],
  CARS: Rank['mix'] = [['corolla', 0.5], ['taxi', 0.2], ['hilux', 0.15], ['wagon', 0.15]];
export const squares: Square[] = [
  /* Kote Sangi */ {
    x: -1272,
    z: 1238,
    r: 75,
    ranks: [
      { p: [[-1264, 1211.5], [-1284, 1198]], mix: TAXI },
      { p: [[-1300, 1188.2], [-1318, 1176.5]], mix: VANS },
      { p: [[-1290, 1272.6], [-1272, 1286]], mix: VANS },
      { p: [[-1250, 1301.2], [-1224, 1305.4]], mix: VANS },
      { p: [[-1199, 1268], [-1228, 1246.5], [-1246, 1226.5]], mix: TAXI },
      { p: [[-1217, 1267.4], [-1233.6, 1254.8]], mix: VANS },
      { p: [[-1248.9, 1217], [-1243.2, 1172]], mix: TAXI },
      { p: [[-1254, 1282.9], [-1236, 1287.6], [-1219, 1290]], mix: TAXI },
    ],
  },
  /* the stand on the road to the university: minibuses side by side on the open ground, taxis and minibuses along both kerbs */ {
    x: -1135,
    z: 305,
    r: 48,
    ranks: [
      { p: [[-1113.2, 331], [-1108.6, 297]], beside: true, mix: VANS, first: true },
      { p: [[-1120.6, 329], [-1117.6, 306]], mix: VANS, first: true },
      { p: [[-1116.6, 299], [-1113.2, 277]], mix: TAXI, first: true },
      { p: [[-1162, 262], [-1165.2, 285], [-1168.4, 308]], mix: TAXI, first: true },
    ],
  },
  { x: 1699, z: -1112, r: 50 },
  /* Maiwand roundabout */ {
    x: 4554,
    z: 1101,
    r: 60,
    ranks: [
      { p: [[4572, 1082.8], [4567, 1078.4], [4558, 1075.4]], mix: VANS },
      { p: [[4546.5, 1074.8], [4540, 1077.8], [4534.6, 1083], [4531.4, 1089]], mix: TAXI },
    ],
  },
  /* Pashtunistan Square */ {
    x: 4430,
    z: 398,
    r: 65,
    ranks: [
      { p: [[4386.5, 403], [4390.5, 423]], beside: true, mix: CARS },
      { p: [[4380, 404], [4384, 420]], beside: true, mix: CARS },
      { p: [[4445, 364.6], [4434, 361.4], [4422, 361.2], [4412, 364.4]], mix: TAXI },
      { p: [[4443, 427.6], [4453, 421.6], [4460, 412], [4463.6, 402]], mix: VANS },
      { p: [[4411, 428.4], [4424, 431.2]], mix: TAXI },
    ],
  },
  /* Deh Mazang, and roundabouts further out */ { x: 1977, z: 1484, r: 50 },
  { x: 5786, z: 1310, r: 45 },
  { x: 4005, z: 1485, r: 40 },
  { x: 4413, z: -1284, r: 40 },
  { x: -967, z: -964, r: 45 },
  { x: -1679, z: -811, r: 45 },
  /* full of cars on the picture of 2022: Deh Afghanan and four more crossings */ { x: 3986, z: 613, r: 45 },
  { x: 3814, z: 306, r: 50 },
  { x: 3340, z: 1240, r: 45 },
  { x: 5957, z: 1712, r: 45 },
  { x: 5603, z: -1434, r: 50 },
  /* Dehbori */ {
    x: -520,
    z: 1326,
    r: 45,
    ranks: [
      { p: [[-546, 1338.5], [-541, 1347], [-533, 1352.7], [-524, 1356.5]], mix: TAXI },
      { p: [[-606, 1334.3], [-566, 1335.7]], mix: VANS },
    ],
  },
  /* car parks of the map, full of cars on the picture */ {
    x: 3456,
    z: -246,
    r: 20,
    ranks: [
      { p: [[3429.4, -249.4], [3469, -223.6]], beside: true, mix: CARS },
      { p: [[3441.3, -267.9], [3481, -242]], beside: true, mix: CARS },
    ],
  },
  {
    x: 3418,
    z: 96,
    r: 15,
    ranks: [
      { p: [[3419.9, 79.4], [3406.3, 108.9]], beside: true, mix: CARS },
      { p: [[3429.9, 84], [3416.3, 113.5]], beside: true, mix: CARS },
    ],
  },
  {
    x: 3501,
    z: 702,
    r: 15,
    ranks: [
      { p: [[3482.6, 693.8], [3512, 717.8]], beside: true, mix: CARS },
      { p: [[3489.5, 685.3], [3519, 709.2]], beside: true, mix: CARS },
    ],
  },
];
/** Jada-e Maiwand from end to end, after the videos of 2026 (/mnt/project-files/video-jada-e-maiwand.md): pavements taken up by sellers, people everywhere. Middles of the map's road every 105 m. */
export const strips: Square[] = [[3700, 1194], [3805, 1185], [3910, 1173], [4015, 1161], [4120, 1152], [4225, 1140], [4330, 1128], [4435, 1117], [4540, 1106], [4645, 1093], [4750, 1082], [4855, 1070], [4960, 1058], [5065, 1047], [5170, 1035], [5275, 1022], [5380, 1011], [5485, 1000], [5590, 990], [5695, 981], /* Sulh Road along the market of Chaman-e Hozori */ [5724, 1078], [5764, 1174], [5802, 1262]].map(([x, z]) => ({ x, z, r: 62 }));
