import type { Comer, Cover, Lamp, Space, Wave } from '../../pieces/space';
/** The fight at the police post, as numbers. Four versions: whoever has pulled a searchlight's cable has fewer men against him. */
const RULES = { sight: 60, hot: true, flank: true, grenades: false, most: 2, near: 0.85 };
const COVER: Cover[] = [
  { kind: 'bags', at: [245.4, -233.2], yaw: 1.45, half: [1.25, 0.6, 0.22] },
  { kind: 'bags', at: [259.6, -232.4], yaw: 1.45, half: [1.25, 0.6, 0.22] },
  { kind: 'bags', at: [250.6, -230.9], yaw: 0.02, half: [1, 0.6, 0.22] },
  { kind: 'bags', at: [229, -231.6], yaw: 1.35, half: [1, 0.6, 0.22] },
  { kind: 'car', at: [214, -231.6], yaw: 1.5, half: [0.9, 0.72, 2.2] },
  /* hand cart of the shop */ { kind: 'wood', at: [221, -225.7], yaw: 0, half: [1, 0.6, 0.35], look: 'cart' },
  /* sacks */ { kind: 'wood', at: [236, -227.6], yaw: 0.3, half: [0.9, 0.6, 0.3], look: 'sacks' },
  /* tyres */ { kind: 'wood', at: [240, -251], yaw: 0, half: [0.9, 0.6, 0.3], look: 'tyres' },
  /* they burn at the end of the street (BURNS), too low to hide behind */ { kind: 'wood', at: [205, -228.6], yaw: Math.PI / 2, half: [1.4, 0.25, 0.4], look: 'tyres' },
  { kind: 'wood', at: [205, -225.6], yaw: Math.PI / 2, half: [1.4, 0.25, 0.4], look: 'tyres' },
  /* crates, in the middle of the road */ { kind: 'wood', at: [272, -234], yaw: 1.3, half: [0.9, 0.6, 0.4] },
  /* barrels */ { kind: 'wood', at: [280, -240], yaw: 1.4, half: [0.9, 0.6, 0.4], look: 'barrels' },
  /* up to the flat roof, its edge is at 3.73 m */ { kind: 'stone', at: [243.1, -216.4], yaw: 0, half: [0.75, 0.5, 0.78] },
  { kind: 'stone', at: [243.1, -218], yaw: 0, half: [0.75, 1, 0.78] },
];
/** The two pickups with their searchlights, dark or not (SITES in night.ts). */
const PICKUPS: Cover[] = [
  { kind: 'car', at: [239, -262], yaw: -1.62, half: [0.95, 0.85, 2.6] },
  { kind: 'car', at: [291.5, -239.5], yaw: -1.6, half: [0.95, 0.85, 2.6] },
];
const LAMPS: Lamp[] = [
  { at: [226.6, -225.2], y: 3.3 },
  { at: [216.6, -223.6], y: 3.2 },
  /* in the lane, close to a wall of red brick */ { at: [243.6, -256], y: 3.6, power: 9 },
  { at: [274, -231.4], y: 3.8 },
  { at: [243.7, -219.4], y: 3.4 },
  { at: [255.4, -241.2], y: 2.9 },
];
const run = (rank: Comer['rank'], at: Comer['at'], ...from: Comer['from']): Comer => ({ at, from, rank });
const WEST: Wave = {
  id: 'west',
  t: 3,
  omen: { kind: 'shutter', at: [220.6, -221] },
  men: [run('soldier', [223, -224.6], [220.6, -219.6], [220.4, -222.6]), run('soldier', [224.6, -224.6], [221.4, -219.2], [220.6, -222.6])],
};
const NORTH: Wave = {
  id: 'north',
  t: 6,
  omen: { kind: 'torch', at: [237, -277.4], lit: [242.5, -255] },
  when: 1,
  most: 30,
  men: [run('soldier', [241, -272], [235.5, -277.6], [240.5, -276.6]), run('soldier', [240, -273.5], [234, -277.8], [239.4, -277])],
};
const EAST: Wave = {
  id: 'east',
  t: 4,
  omen: { kind: 'beam', at: [291.5, -239.5] },
  when: 1,
  most: 30,
  men: [run('sergeant', [286, -237], [296.5, -236.4]), run('soldier', [287, -238.5], [297.5, -238], [295, -237.2], [288.4, -237.2])],
};
/** The first runner of the game, among the last ones: from the road he has a way round to the open side of the sandbags. */
const S1: Comer = { ...run('raider', [241.8, -211], [250.5, -210.6]), kind: 'runner' },
  S2 = run('soldier', [241.8, -209.4], [252, -210.4]);
const south = (men: Comer[]): Wave => ({ id: 'south', t: 4, when: 1, most: 30, omen: { kind: 'dog', at: [249, -210.5] }, men });
/** Without the men in between, east and west would stand on opposite sides of him: nobody comes before the last ones are down. */
const late = (w: Wave): Wave => ({ ...w, when: 0, most: 40 });
const post = (id: string, waves: Wave[]): Space => ({
  id,
  start: { at: [252.6, -238.2], yaw: Math.PI / 2 },
  crate: { at: [253.6, -239.4], yaw: 0.13 },
  stand: [252.6, -238.2],
  cover: COVER,
  there: PICKUPS,
  lamps: LAMPS,
  rules: RULES,
  waves,
});
export const POST = post('post', [WEST, NORTH, EAST, south([S1])]);
/** `light3` is dark. */ export const POST_NO_EAST = post('post_no_east', [WEST, NORTH, south([S1, S2])]);
/** `light2` is dark. */ export const POST_NO_NORTH = post('post_no_north', [WEST, late(EAST), late(south([S1, S2]))]);
/** Both are dark. */ export const POST_DARK = post('post_dark', [WEST, late(south([S1, S2]))]);
