/** Mix table: how each file in public/assets/audio is played. */
export type Bus = 'sfx' | 'amb' | 'ui';
export interface Sound { file: string; bus: Bus; vol: number; /** full level within this many metres; 0 = not positional by default */ ref: number; /** higher survives when voices run out */ prio: number; /** random pitch spread */ jit: number }
const s = (file: string, vol: number, ref: number, prio: number, jit = 0.05, bus: Bus = 'sfx'): Sound => ({ file, bus, vol, ref, prio, jit });
export const SOUNDS: Record<string, Sound> = {
  ui_hover: s('ui_hover', 0.7, 0, 3, 0.02, 'ui'), ui_click: s('ui_click', 0.8, 0, 6, 0.02, 'ui'), ui_objective: s('ui_objective', 0.8, 0, 8, 0, 'ui'), ui_toast: s('ui_toast', 0.7, 0, 5, 0, 'ui'), ui_start: s('ui_start', 0.8, 0, 9, 0, 'ui'), ui_pass: s('ui_pass', 0.9, 0, 9, 0, 'ui'), ui_fail: s('ui_fail', 0.9, 0, 9, 0, 'ui'), ui_pay: s('ui_pay', 0.9, 0, 7, 0.03, 'ui'),
  step_dirt: s('step_dirt', 0.55, 3, 2, 0.08), step_grass: s('step_grass', 0.45, 3, 2, 0.08), step_gravel: s('step_gravel', 0.5, 3, 2, 0.08), step_asphalt: s('step_asphalt', 0.5, 3, 2, 0.08), step_rock: s('step_rock', 0.5, 3, 2, 0.08), step_wood: s('step_wood', 0.6, 3, 2, 0.08), step_water: s('step_water', 0.7, 4, 3, 0.1),
  cloth: s('cloth', 0.6, 3, 1, 0.12), swing: s('swing', 0.7, 3, 4, 0.1), hit: s('hit', 0.95, 4, 7, 0.08), grunt: s('grunt', 0.6, 4, 5, 0.06), hurt: s('hurt', 0.75, 4, 7, 0.05), land: s('land', 0.7, 4, 5, 0.06), land_hard: s('land_hard', 0.9, 4, 7, 0.05), sack: s('sack', 0.8, 4, 6, 0.06),
  shutter: s('shutter', 0.35, 0, 7, 0.02), pickup: s('pickup', 0.8, 0, 6, 0.05), sherd: s('sherd', 0.7, 0, 6, 0.04), tea: s('tea', 0.7, 0, 5, 0.04),
  suspension: s('suspension', 0.8, 5, 4, 0.1), crash_light: s('crash_light', 0.8, 7, 6, 0.1), crash_mid: s('crash_mid', 0.95, 10, 8, 0.08), crash_heavy: s('crash_heavy', 1, 14, 9, 0.06), wreck: s('wreck', 1, 16, 9, 0.05), steam: s('steam', 0.7, 4, 3, 0),
  horn_car: s('horn_car', 0.8, 9, 6, 0), horn_truck: s('horn_truck', 0.9, 13, 6, 0), horn_moto: s('horn_moto', 0.7, 7, 6, 0), siren: s('siren', 0.8, 14, 7, 0),
  door_open: s('door_open', 0.7, 4, 5, 0.05), door_close: s('door_close', 0.8, 4, 5, 0.05), starter: s('starter', 0.8, 4, 6, 0.03), kick: s('kick', 0.8, 4, 6, 0.04), engine_off: s('engine_off', 0.7, 4, 5, 0.04),
  hammer: s('hammer', 0.7, 9, 2, 0.03, 'amb'), bird_lark: s('bird_lark', 0.5, 14, 1, 0.06, 'amb'), bird_sparrow: s('bird_sparrow', 0.45, 9, 1, 0.08, 'amb'), bird_magpie: s('bird_magpie', 0.45, 12, 1, 0.06, 'amb'),
  rooster: s('rooster', 0.8, 26, 2, 0.06, 'amb'), dog: s('dog', 0.8, 26, 2, 0.08, 'amb'), sheep: s('sheep', 0.7, 14, 2, 0.08, 'amb'), donkey: s('donkey', 0.8, 26, 2, 0.05, 'amb'),
};
/** Short names other modules may use. */
export const ALIAS: Record<string, string> = {
  hover: 'ui_hover', click: 'ui_click', select: 'ui_click', back: 'ui_click', objective: 'ui_objective', toast: 'ui_toast', start: 'ui_start', pass: 'ui_pass', success: 'ui_pass', win: 'ui_pass', fail: 'ui_fail', lose: 'ui_fail', pay: 'ui_pay', money: 'ui_pay', coin: 'ui_pay', coins: 'ui_pay', cash: 'ui_pay',
  punch: 'swing', whoosh: 'swing', punch_hit: 'hit', impact: 'hit', footstep: 'step_dirt', step: 'step_dirt', splash: 'step_water', jump: 'cloth', drop: 'sack', carry: 'sack', throw: 'swing', camera: 'shutter', photo: 'shutter', pick: 'pickup', collect: 'sherd', pottery: 'sherd', relic: 'sherd', cup: 'tea', chai: 'tea', drink: 'tea',
  chime: 'ui_objective', thud: 'sack', crash: 'crash_mid', explosion: 'wreck', horn: 'horn_car', door: 'door_close', engine_start: 'starter', skid: 'skid_dirt', bird: 'bird_sparrow', birds: 'bird_lark', goat: 'sheep', crowd: 'bazaar', murmur: 'bazaar',
};
export const STATES = ['title', 'explore', 'tense', 'chase', 'finale'] as const;
export type MusicState = (typeof STATES)[number];
