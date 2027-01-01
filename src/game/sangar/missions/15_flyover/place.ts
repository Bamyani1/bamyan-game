import { PLACES } from '../../../town/places';
/** The north foot of the Kote Sangi flyover, as numbers of the real map. West lane up to the bridge, east lane down from it, a strip of bare ground between them that is six to sixteen metres wide: there the post stands, so that both lanes stay free. */
export type P2 = [x: number, z: number];
export const FOOT: P2 = [-1241.5, 991.2],
  /** one metre along the bridge to the south, and one to its east side */ ALONG: P2 = [-0.1359, 0.9907],
  EAST: P2 = [0.9907, 0.1359];
/** `s` metres east of the bridge's middle line, `f` metres up from its foot. */
export const by = (s: number, f: number): P2 => [FOOT[0] + EAST[0] * s + ALONG[0] * f, FOOT[1] + EAST[1] * s + ALONG[1] * f];
export const NORTH = Math.PI,
  SOUTH = Math.atan2(ALONG[0], ALONG[1]);
export interface Bags {
  at: P2;
  yaw: number;
  n: number;
}
export const BAGS: Bags[] = [
  /* across the strip, looking up the street */ { at: [-1236.5, 952], yaw: 0, n: 6 },
  { at: [-1240.3, 956.4], yaw: 1.45, n: 4 },
  { at: [-1232.8, 956.4], yaw: 1.69, n: 4 },
  /* on the pavements of both sides */ { at: [-1266.5, 966], yaw: 0, n: 5 },
  { at: [-1209, 960], yaw: 0, n: 5 },
];
export const RACK: P2 = [-1237.6, 962],
  POWER: P2 = [-1238, 971],
  /** the middle of the post, for those who keep it: Kabul's first place for one */ POST: P2 = PLACES.kabul!.posts[0];
/** Who stands where: the machine gun behind the front wall, a runner at the mouth of the ramp. */
export const CREW: { kind: 'guard' | 'gunner' | 'runner'; at: P2 }[] = [
  { kind: 'gunner', at: [-1236.5, 953.5] },
  { kind: 'guard', at: [-1239.2, 958.2] },
  { kind: 'guard', at: [-1266.5, 967.6] },
  { kind: 'guard', at: [-1209, 961.6] },
  { kind: 'runner', at: [-1238, 984] },
];
/** Behind the house that stands alone in the fork, 45 m before the post; and in the side street to the east. */
export const START = {
  street: { x: -1229, z: 907, yaw: 0.1 },
  side: { x: -1172, z: 966, yaw: -Math.PI / 2 },
};
export const PICK: Record<keyof typeof START, P2> = { street: [-1231.5, 909], side: [-1226.5, 909] };
/** Behind the post, when it is theirs. */
export const HELD = { x: -1238, z: 976, yaw: SOUTH };
/** Up on the deck: two men where the ground lies seven metres under it, and the pickup's way down the east lane. */
export const WATCH: P2[] = [by(-7, 206), by(6, 214)],
  DRIVE: P2[] = [by(6.7, 262), by(6.7, 230), by(6.7, 200), by(6.7, 176)],
  /** from here up the fight on the deck is his */ RAMP = by(-7, 62);
