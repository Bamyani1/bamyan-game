import type { Row } from './info';
/** Rows of the key help that several missions share: `keys: [...GUN, ...CREEP]`. */
export const GUN: Row[] = [
  [['Right click'], 'Aim the rifle', ['LT']],
  [['Left click'], 'Shoot', ['RT']],
  [['R'], 'Reload', ['RB']],
  [['R'], 'While reloading, on the mark: ready sooner, steadier first shots', ['RB']],
  [['V'], 'While aiming: sights or shoulder view', ['R3']],
  [['Q'], 'While aiming: switch shoulder', ['LB']],
  [['Hold Q', 'E'], 'Lean out to the left or the right', ['Hold LB']],
  [['Shift', 'C'], 'Slide while you run', ['L3', 'B']],
  [['Hold C'], 'Sit on the ground', ['Hold B']],
  [['Wheel'], 'Switch guns', ['Y']],
  [['Shift'], 'With a scope: hold your breath', ['L3']],
  [['F'], 'Kick a man right in front of you', ['X']],
];
/** With hand grenades: combat(g).guns.frag.count. */
export const FRAG: Row[] = [[['3'], 'Hold to aim a grenade, let go to throw', ['D-pad right']]];
/** The guns on the buggy; every mission shows them, because it can be driven in all of them. Without keys: only a controller has another button there. */
export const MOUNT: Row[] = [
  [['Left click'], 'In the buggy: shoot', ['RB']],
  [['Right click'], 'In the buggy: aim', ['LB']],
  [['Q'], 'In the buggy: switch guns', ['Y']],
  [[], 'In the buggy: horn', ['L3']],
  [[], 'In the buggy: back on its wheels', ['D-pad down']],
];
export const CREEP: Row[] = [
  [['1'], 'Hand signal: Noise', ['D-pad left']],
  [['2'], 'Hand signal: Dark', ['D-pad up']],
  [['3'], 'Hold to aim a stone, let go to throw', ['D-pad right']],
  [['Q'], 'Dodge while moving', ['LB']],
  [['E'], 'Knock out from behind, pull a cable', ['Y']],
];
