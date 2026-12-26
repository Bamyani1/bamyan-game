import type { Site } from '../../lights';
import { DOOR, TRUCK } from './place';
import { NAME } from './street_words';
/** The searchlight on the bed of their truck. It looks at Latif's door. */
export const LAMP: Site = {
  id: 'gate_truck',
  name: NAME.lamp,
  x: TRUCK.x,
  z: TRUCK.z,
  yaw: TRUCK.yaw,
  base: Math.atan2(DOOR.x - TRUCK.x, DOOR.z - TRUCK.z),
  swing: 0.1,
  round: 11,
  reach: 17,
};
/** How far the two men see: in the light of the lamp, and without it. */
export const SIGHT = 11,
  SIGHT_AGAIN = 7,
  BLIND = 4.5;
