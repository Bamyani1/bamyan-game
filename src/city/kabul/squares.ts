/** Kabul's crowded squares. Places: the map. Rows: where vehicles stand on the satellite picture of 2022 and in videos of 2026 (taxi stands and queues of minivans at Kote Sangi, small buses at Maiwand), moved to the kerbs as built; which vehicle stands where is a guess. */
import type { Rank, Square } from '../life';
const TAXI: Rank['mix'] = [['taxi', 0.7], ['corolla', 0.2], ['zarang', 0.1]],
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
];
/** Jada-e Maiwand from end to end, after the videos of 2026 (/mnt/project-files/video-jada-e-maiwand.md): pavements taken up by sellers, people everywhere. Middles of the map's road every 105 m. */
export const strips: Square[] = [[3700, 1194], [3805, 1185], [3910, 1173], [4015, 1161], [4120, 1152], [4225, 1140], [4330, 1128], [4435, 1117], [4540, 1106], [4645, 1093], [4750, 1082], [4855, 1070], [4960, 1058], [5065, 1047], [5170, 1035], [5275, 1022], [5380, 1011], [5485, 1000], [5590, 990], [5695, 981]].map(([x, z]) => ({ x, z, r: 62 }));
