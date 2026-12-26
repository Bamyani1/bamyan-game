import type { OwnSound } from './mixer';

/** Real sounds for the things in the missions. Written by tools/audio/sets.py: change the numbers there. `url` is counted from assets/audio/. */
export const SETS: Record<string, OwnSound> = {
  phone_ring: { url: 'sets/phone_ring.m4a', slot: 2.891995, takes: 3, vol: 0.8, ref: 7, prio: 9, jit: 0 },
  phone_lift: { url: 'sets/phone_lift.m4a', slot: 0.461995, takes: 4, vol: 0.7, ref: 3, prio: 6 },
  phone_down: { url: 'sets/phone_down.m4a', slot: 0.741995, takes: 4, vol: 0.8, ref: 3, prio: 6 },
  phone_crank: { url: 'sets/phone_crank.m4a', slot: 2.841995, takes: 1, vol: 0.7, ref: 4, prio: 6, jit: 0 },
  line_hum: { url: 'sets/line_hum.m4a', loop: [0.12, 8.0], vol: 0.35, ref: 3, prio: 6, jit: 0 },
  line_dead: { url: 'sets/line_dead.m4a', slot: 2.011995, takes: 1, vol: 0.7, ref: 3, prio: 8, jit: 0 },
  door_wood_open: { url: 'sets/door_wood_open.m4a', slot: 1.391995, takes: 4, vol: 0.7, ref: 4, prio: 5 },
  door_wood_shut: { url: 'sets/door_wood_shut.m4a', slot: 0.841995, takes: 4, vol: 0.8, ref: 5, prio: 6 },
  door_wood_lock: { url: 'sets/door_wood_lock.m4a', slot: 0.941995, takes: 4, vol: 0.7, ref: 3, prio: 6 },
  door_wood_blows: { url: 'sets/door_wood_blows.m4a', slot: 0.363991, takes: 5, vol: 0.9, ref: 6, prio: 7, jit: 0.06 },
  trucks_far: { url: 'sets/trucks_far.m4a', loop: [0.12, 12.0], vol: 0.6, ref: 60, prio: 6, jit: 0 },
  truck_pass: { url: 'sets/truck_pass.m4a', slot: 6.041995, takes: 1, vol: 1, ref: 14, prio: 8, jit: 0.02 },
  truck_stop: { url: 'sets/truck_stop.m4a', slot: 5.041995, takes: 1, vol: 0.9, ref: 12, prio: 6, jit: 0.02 },
};
