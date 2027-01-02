import { PLACES } from '../../../town/places';
import type { Plan } from './words';
/** The money truck's Thursday in numbers of the real map: its ways to the Kote Sangi flyover, the places where it can be stopped, their car yard before it, and the court behind it where the truck vanishes. The streets, the flyover and the halls are real; that money is driven here, and on which day, is invented. */
export type P2 = [x: number, z: number];
export type Via = [x: number, z: number, deck?: 0 | 1];
/** From the bazaar side over the flyover and on to the west. First from the east past Dehbori's north side; the week after they were seen, straight down the long road. */
export const WAYS: Record<'east' | 'north', Via[]> = {
  east: [[-250, 610], [-1170, 587], [-1280, 1240, 1], [-1402, 2031]],
  north: [[-1075, -330], [-1170, 587], [-1280, 1240, 1], [-1402, 2031]],
};
/** Metres before the north foot of the flyover where the tail begins, and behind its south foot where it ends. */
export const TAIL = { from: 950, past: 170, /** their pace, m/s */ pace: 11.5 };
/** The north foot of the flyover and its line, as in the trial of Kote Sangi. */
export const FOOT: P2 = [-1241.5, 991.2],
  ALONG: P2 = [-0.1359, 0.9907],
  EAST: P2 = [0.9907, 0.1359];
/** `s` metres east of the flyover's middle line, `f` metres south of its north foot. The west half carries them south. */
export const by = (s: number, f: number): P2 => [FOOT[0] + EAST[0] * s + ALONG[0] * f, FOOT[1] + EAST[1] * s + ALONG[1] * f];
export const SOUTH = Math.atan2(ALONG[0], ALONG[1]),
  NORTH = SOUTH + Math.PI;
/** Kabul's first place for a post: the strip between the lanes at the north foot. Its men are the help that is near when the truck is hit in the jam. */
export const POST: P2 = PLACES.kabul!.posts[0];
/** The open court behind the first street east of the main road, 130 m south of the flyover: houses on three sides and one mouth, 27 m wide, on a side street. Found on the map; that anything is hidden there is invented. */
export const COURT = {
  /** where the team stands over the sheet, and where the truck is hidden */ mid: [-1152, 1561] as P2,
  mouth: [-1180, 1561] as P2,
  /** where the street to it leaves the main road; from the flyover one turns round in the gap 70 m further south */ corner: [-1300, 1626] as P2,
  turn: [-1338, 1697] as P2,
};
/** The south end of the bridge of Pul-e Sokhta, where the chase ends for whoever could not shake them. */
export const RIVER: P2 = [-1402, 2022];
/** The five floors at the corner of that street: Omid lies on its roof. */
export const ROOF = { at: [-1283, 1614.4] as P2, up: 17.5 };
/** The open ground west of the road, 200 m before the flyover: here the Dark Army keeps what it took from drivers, and its own spare pickup. The ground is real and empty on the map; the car yard is invented. */
export const LOT = {
  mid: [-1308, 768] as P2,
  /** she comes from the back, out of the lane in the north */ from: [-1306, 713] as P2,
  cars: { jam: [-1316, 762], deck: [-1309, 762], escort: [-1302, 762] } as Record<Plan, P2>,
  /** the street along its south side, towards the main road */ out: [-1268, 796.5] as P2,
  /** All of them look away from where she comes: the one with the pickup's key at the mouth, one who walks a long way along the street side, one who watches the main road. */
  men: [
    { kind: 'guard', at: [-1309, 782], yaw: 0 },
    { kind: 'guard', at: [-1322, 790], yaw: 1.57, round: [[-1296, 790], [-1346, 790]] },
    { kind: 'runner', at: [-1294, 773], yaw: 1.4 },
  ] as { kind: 'guard' | 'runner'; at: P2; yaw: number; round?: P2[] }[],
};
/** Metres south of the north foot where each plan stops the truck. */
export const STOP: Record<Plan, number> = { jam: -110, deck: 255, escort: 255 };
export interface Bags {
  at: P2;
  yaw: number;
  n: number;
}
/** The post as it stood in the trial of Kote Sangi: sandbags across the strip and on both pavements, a rack of rifles, a generator. */
export const BAGS: Bags[] = [
  { at: [-1236.5, 952], yaw: 0, n: 6 },
  { at: [-1240.3, 956.4], yaw: 1.45, n: 4 },
  { at: [-1232.8, 956.4], yaw: 1.69, n: 4 },
  { at: [-1266.5, 966], yaw: 0, n: 5 },
  { at: [-1209, 960], yaw: 0, n: 5 },
];
export const RACK: P2 = [-1237.6, 962],
  POWER: P2 = [-1238, 971];
/** Who keeps it: the machine gun behind the front wall, one man on each pavement, one who walks to the cars. */
export const CREW: { kind: 'guard' | 'gunner' | 'runner'; at: P2 }[] = [
  { kind: 'gunner', at: [-1236.5, 953.5] },
  { kind: 'guard', at: [-1239.2, 958.2] },
  { kind: 'guard', at: [-1266.5, 967.6] },
  { kind: 'runner', at: [-1250.5, 962] },
];
/** Metres before the foot where the convoy halts for the post, and for how long. */
export const HALT = { before: 38, secs: 9 };
