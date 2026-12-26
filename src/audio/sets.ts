import type { OwnSound } from './mixer';

/** Real sounds for the things in the missions. Cut by tools/audio/things.py; vol, ref, prio and jit are set here. `url` is counted from assets/audio/. */
export const SETS: Record<string, OwnSound> = {
  phone_ring: { url: 'sets/phone_ring.m4a', slot: 1.031995, takes: 1, vol: 0.8, ref: 7, prio: 9, jit: 0 },
  line_dead: { url: 'sets/line_dead.m4a', slot: 1.661995, takes: 2, half: 1, vol: 0.7, ref: 3, prio: 8, jit: 0 },
  radio_small: { url: 'sets/radio_small.m4a', half: 1, loop: [0.12, 29.76], vol: 0.5, ref: 3, prio: 6, jit: 0 },
  radio_small_off: { url: 'sets/radio_small_off.m4a', slot: 0.341995, takes: 3, vol: 0.6, ref: 3, prio: 5 },
  door_wood_open: { url: 'sets/door_wood_open.m4a', slot: 1.641995, takes: 4, vol: 0.7, ref: 4, prio: 5 },
  door_wood_lock: { url: 'sets/door_wood_lock.m4a', slot: 0.911995, takes: 5, vol: 0.7, ref: 3, prio: 6 },
  door_wood_blows: { url: 'sets/door_wood_blows.m4a', slot: 0.661995, takes: 14, vol: 0.9, ref: 6, prio: 7, jit: 0.06 },
  trucks_far: { url: 'sets/trucks_far.m4a', half: 1, loop: [0.12, 36.0], vol: 0.6, ref: 60, prio: 6, jit: 0 },
  truck_pass: { url: 'sets/truck_pass.m4a', slot: 6.841995, takes: 5, vol: 1, ref: 14, prio: 8, jit: 0.02 },
  truck_stop: { url: 'sets/truck_stop.m4a', slot: 4.341995, takes: 5, vol: 0.9, ref: 12, prio: 6, jit: 0.02 },
  beam_fall: { url: 'sets/beam_fall.m4a', slot: 2.091995, takes: 2, vol: 1, ref: 12, prio: 8 },
  beam_lift: { url: 'sets/beam_lift.m4a', slot: 1.841995, takes: 2, vol: 0.8, ref: 5, prio: 6 },
  cloth_gun: { url: 'sets/cloth_gun.m4a', slot: 2.091995, takes: 2, vol: 0.7, ref: 3, prio: 5 },
  ears_ring: { url: 'sets/ears_ring.m4a', slot: 5.041995, takes: 1, vol: 0.6, ref: 3, prio: 9, jit: 0 },
  wire_cut: { url: 'sets/wire_cut.m4a', slot: 0.591995, takes: 6, vol: 0.8, ref: 4, prio: 8, jit: 0.03 },
  wolf_eat: { url: 'sets/wolf_eat.m4a', slot: 1.741995, takes: 3, vol: 0.6, ref: 3, prio: 4 },
};
