/** Sounds that a scene fetches with `prepare`. */
export type SoundSet = 'guns' | 'wolf' | 'town';
/** Mix table: how each file in public/assets/audio is played. */
export type Bus = 'sfx' | 'amb' | 'ui';
export interface Sound { file: string; bus: Bus; vol: number; /** full level within this many metres; 0 = not positional by default */ ref: number; /** higher survives when voices run out */ prio: number; /** random pitch spread */ jit: number; /** fetched only when a scene asks for it, see Mixer.prepare */ set?: SoundSet }
const s = (file: string, vol: number, ref: number, prio: number, jit = 0.05, bus: Bus = 'sfx'): Sound => ({ file, bus, vol, ref, prio, jit });
const of = (set: SoundSet, l: Record<string, Sound>) => { for (const q of Object.values(l)) q.set = set; return l; };
const gun = (n: string, near: number, prio: number, vol = 1): Record<string, Sound> => ({ [n]: s(n, vol, near, prio, 0.015), [n + '_far']: s(n + '_far', 0.6 * vol, near * 7, prio - 1, 0.02), [n + '_tail']: s(n + '_tail', 0.7 * vol, near * 4, 3, 0.03) });
export const SOUNDS: Record<string, Sound> = {
  ui_hover: s('ui_hover', 0.7, 0, 3, 0.02, 'ui'), ui_click: s('ui_click', 0.8, 0, 6, 0.02, 'ui'), ui_objective: s('ui_objective', 0.8, 0, 8, 0, 'ui'), ui_toast: s('ui_toast', 0.7, 0, 5, 0, 'ui'), ui_start: s('ui_start', 0.8, 0, 9, 0, 'ui'), ui_pass: s('ui_pass', 0.9, 0, 9, 0, 'ui'), ui_fail: s('ui_fail', 0.9, 0, 9, 0, 'ui'), ui_pay: s('ui_pay', 0.9, 0, 7, 0.03, 'ui'),
  step_dirt: s('step_dirt', 0.55, 3, 2, 0.08), step_grass: s('step_grass', 0.45, 3, 2, 0.08), step_gravel: s('step_gravel', 0.5, 3, 2, 0.08), step_asphalt: s('step_asphalt', 0.5, 3, 2, 0.08), step_rock: s('step_rock', 0.5, 3, 2, 0.08), step_wood: s('step_wood', 0.6, 3, 2, 0.08), step_water: s('step_water', 0.7, 4, 3, 0.1),
  run_dirt: s('run_dirt', 0.55, 4, 3, 0.07), run_gravel: s('run_gravel', 0.5, 4, 3, 0.07), run_rock: s('run_rock', 0.5, 4, 3, 0.07), run_asphalt: s('run_asphalt', 0.5, 4, 3, 0.07), run_water: s('run_water', 0.7, 5, 3, 0.08), scuff: s('scuff', 0.55, 3, 2, 0.08), breath: s('breath', 0.55, 2, 2, 0.04), cloth_big: s('cloth_big', 0.6, 3, 2, 0.08), hit_hard: s('hit_hard', 1, 5, 8, 0.05),
  shift: s('shift', 0.6, 3, 3, 0.05), handbrake: s('handbrake', 0.6, 3, 3, 0.03), cabin: s('cabin', 0.8, 0, 3, 0),
  cloth: s('cloth', 0.6, 3, 1, 0.12), swing: s('swing', 0.7, 3, 4, 0.1), hit: s('hit', 0.95, 4, 7, 0.08), block: s('block', 0.85, 4, 7, 0.08), parry: s('parry', 0.85, 4, 7, 0.06), body_fall: s('body_fall', 0.9, 4, 7, 0.06),
  stove: s('stove', 1, 1.6, 2, 0), samovar: s('samovar', 1, 1.2, 1, 0), guests: s('guests', 1, 3, 2, 0), dishes: s('dishes', 0.7, 2.5, 3, 0.05), grunt: s('grunt', 0.6, 4, 5, 0.06), hurt: s('hurt', 0.75, 4, 7, 0.05), land: s('land', 0.7, 4, 5, 0.06), land_hard: s('land_hard', 0.9, 4, 7, 0.05), sack: s('sack', 0.8, 4, 6, 0.06),
  shutter: s('shutter', 0.35, 0, 7, 0.02), shutter_roll: s('shutter_roll', 0.7, 6, 3, 0.05), pickup: s('pickup', 0.8, 0, 6, 0.05), sherd: s('sherd', 0.7, 0, 6, 0.04), tea: s('glass_down', 0.65, 0, 5, 0.04),
  suspension: s('suspension', 0.8, 5, 4, 0.1), crash_light: s('crash_light', 0.8, 7, 6, 0.1), crash_mid: s('crash_mid', 0.95, 10, 8, 0.08), crash_heavy: s('crash_heavy', 1, 14, 9, 0.06), wreck: s('wreck', 1, 16, 9, 0.05), steam: s('steam', 0.7, 4, 3, 0),
  horn_car: s('horn_car', 1.1, 9, 6, 0), horn_truck: s('horn_truck', 0.9, 13, 6, 0), horn_moto: s('horn_moto', 1.2, 8, 6, 0), siren: s('siren', 0.8, 14, 7, 0),
  door_open: s('door_open', 0.7, 4, 5, 0.05), door_close: s('door_close', 0.8, 4, 5, 0.05), starter: s('starter', 0.8, 4, 6, 0.03), kick: s('kick', 0.8, 4, 6, 0.04), engine_off: s('engine_off', 0.7, 4, 5, 0.04),
  hammer: s('hammer', 0.7, 9, 2, 0.03, 'amb'), bird_lark: s('bird_lark', 0.5, 14, 1, 0.06, 'amb'), bird_sparrow: s('bird_sparrow', 0.45, 9, 1, 0.08, 'amb'), bird_magpie: s('bird_magpie', 0.45, 12, 1, 0.06, 'amb'),
  bite: s('bite', 0.6, 2.5, 4, 0.08), sip: s('sip', 0.6, 2.5, 4, 0.06), glass_down: s('glass_down', 0.65, 3, 4, 0.05), pour: s('pour', 0.7, 3, 4, 0.03),
  dough_pat: s('dough_pat', 0.7, 3, 4, 0.08), dough_slap: s('dough_slap', 0.75, 4, 5, 0.06), bread_stack: s('bread_stack', 0.7, 3, 4, 0.07),
  ball_kick: s('ball_kick', 0.75, 6, 5, 0.06), ball_shot: s('ball_shot', 0.85, 9, 6, 0.05), ball_bounce: s('ball_bounce', 0.6, 6, 3, 0.06), ball_wall: s('ball_wall', 0.75, 9, 5, 0.06), cheer: s('cheer', 0.75, 10, 7, 0.03), whistle: s('whistle', 0.55, 12, 7, 0.01),
  spade: s('spade', 0.75, 4, 5, 0.06), sluice: s('sluice', 0.75, 5, 5, 0.04), sickle: s('sickle', 0.65, 3, 4, 0.08), sheaf: s('sheaf', 0.7, 4, 5, 0.06), potatoes: s('potatoes', 0.75, 4, 5, 0.05),
  hoof: s('hoof', 0.6, 4, 2, 0.07), hoof_dirt: s('hoof_dirt', 0.62, 6, 2, 0.07), hoof_grass: s('hoof_grass', 0.6, 6, 2, 0.07), hoof_gravel: s('hoof_gravel', 0.6, 6, 2, 0.07), hoof_hard: s('hoof_hard', 0.62, 6, 2, 0.07), hoof_water: s('hoof_water', 0.62, 6, 2, 0.07), hoof_wood: s('hoof_wood', 0.62, 6, 2, 0.07), horse_breath: s('horse_breath', 0.5, 4, 1, 0.05), horse_call: s('horse_call', 0.7, 20, 5, 0.02), saddle: s('saddle', 0.7, 3, 4, 0.05), snort: s('snort', 0.7, 5, 4, 0.05), string_snap: s('string_snap', 0.75, 4, 6, 0.04),
  load_up: s('load_up', 0.75, 4, 5, 0.05), load_down: s('load_down', 0.8, 5, 6, 0.05), van_open: s('van_open', 0.8, 5, 5, 0.03), van_close: s('van_close', 0.85, 6, 6, 0.03), clap: s('clap', 0.6, 4, 4, 0.05), snips: s('snips', 0.6, 4, 3, 0.05), sheet: s('sheet', 0.65, 6, 3, 0.05), pigeons_up: s('pigeons_up', 0.8, 7, 6, 0.04),
  // the outside: heard dull behind walls
  ...Object.fromEntries(['wind', 'wind_high', 'gust', 'leaves', 'wheat', 'crickets', 'bazaar', 'birds', 'kids_far', 'rain_ground', 'rain_leaves', 'dust_hiss', 'river', 'river_fast', 'ditch', 'generator', 'plane', 'handcart', 'broom', 'fall_near', 'fall_far', 'lap', 'flock_bells'].map((n) => [n, s(n, 1, 4, 1, 0, 'amb')])),
  chough: s('chough', 0.6, 22, 2, 0.05, 'amb'), crow: s('crow', 0.55, 16, 2, 0.05, 'amb'), pigeon: s('pigeon', 0.55, 9, 1, 0.05, 'amb'), chukar: s('chukar', 0.6, 24, 2, 0.03, 'amb'), goat: s('goat', 0.65, 14, 2, 0.08, 'amb'),
  knock: s('knock', 0.8, 4, 6, 0.04), paddle: s('paddle', 0.6, 3, 3, 0.08), boat_bump: s('boat_bump', 0.8, 4, 6, 0.08),
  step_mud: s('step_mud', 0.6, 3, 2, 0.08), step_snow: s('step_snow', 0.7, 3, 2, 0.08), step_carpet: s('step_carpet', 0.6, 3, 2, 0.08), gear: s('gear', 0.5, 3, 1, 0.1),
  bike_bell: s('bike_bell', 0.7, 6, 5, 0.02), door_creak: s('door_creak', 0.6, 4, 2, 0.06, 'amb'), school_bell: s('school_bell', 0.7, 22, 4, 0, 'amb'), thunder: s('thunder', 0.9, 600, 5, 0.08, 'amb'),
  cow: s('cow', 0.8, 18, 2, 0.05, 'amb'), horse: s('horse', 0.8, 18, 3, 0.05, 'amb'), cat: s('cat', 0.6, 6, 2, 0.08, 'amb'), frog: s('frog', 0.55, 6, 1, 0.08, 'amb'), hen: s('hen', 0.6, 5, 1, 0.08, 'amb'),
  coins: s('coins', 0.6, 3, 2, 0.05, 'amb'), hoopoe: s('hoopoe', 0.6, 16, 1, 0.02, 'amb'), swifts: s('swifts', 0.55, 20, 1, 0.08, 'amb'), owl: s('owl', 0.7, 24, 2, 0.02, 'amb'),
  rooster: s('rooster', 0.8, 26, 2, 0.06, 'amb'), dog: s('dog', 0.8, 26, 2, 0.08, 'amb'), sheep: s('sheep', 0.7, 14, 2, 0.08, 'amb'), donkey: s('donkey', 0.8, 26, 2, 0.05, 'amb'),
  ...of('town', { stamp: s('stamp', 0.7, 3, 6, 0.04), speaker_on: s('speaker_on', 0.8, 14, 8, 0.02), speaker_off: s('speaker_off', 0.7, 12, 6, 0.02) }),
  ...of('wolf', { wolf_howl: s('wolf_howl', 1, 30, 9, 0.03), wolf_growl: s('wolf_growl', 0.9, 5, 8, 0.04), wolf_bark: s('wolf_bark', 1, 16, 8, 0.05), wolf_yelp: s('wolf_yelp', 0.8, 8, 8, 0.05), wolf_pant: s('wolf_pant', 0.8, 2.5, 3, 0), wolf_paws: s('wolf_paws', 0.6, 2.5, 1, 0.1) }),
  // Sangar: guns, wire and tin. A shot carries over half the valley
  rifle: s('rifle', 1, 0, 10, 0.03), rifle_far: s('rifle_far', 0.75, 40, 8, 0.05), shot_grey: s('shot_grey', 1, 22, 9, 0.05), truck_gun: s('truck_gun', 1, 26, 9, 0.05), bolt: s('bolt', 0.7, 3, 7, 0.04), reload: s('reload', 0.75, 3, 7, 0.02), dry: s('dry', 0.7, 3, 7, 0.03),
  ricochet: s('ricochet', 0.8, 9, 6, 0.1), whizz: s('whizz', 0.9, 4, 7, 0.1), metal_hit: s('metal_hit', 0.9, 10, 8, 0.08), gun_ready: s('gun_ready', 1, 16, 9, 0.02), wire_cut: s('wire_cut', 0.8, 4, 8, 0.03), line_ring: s('line_ring', 0.8, 7, 9, 0), power_off: s('power_off', 0.8, 0, 8, 0), power_on: s('power_on', 0.7, 0, 8, 0), stone: s('stone', 0.9, 10, 7, 0.08), tin_blow: s('tin_blow', 1, 20, 8, 0.02),
  // Sangar: guns, where bullets land, blasts
  ...of('guns', {
    ...gun('gun_auto', 9, 9), ...gun('gun_rifle', 11, 9), ...gun('gun_long', 12, 9), ...gun('gun_pistol', 7, 9), ...gun('gun_shotgun', 10, 9), ...gun('gun_machine', 11, 9), ...gun('gun_heavy', 15, 9),
    ...gun('gun_m4', 9, 9), ...gun('gun_m16', 10, 9), ...gun('gun_m249', 11, 9), ...gun('gun_scar', 11, 9), ...gun('gun_mp5', 7, 9), ...gun('gun_m24', 12, 9), ...gun('gun_m82', 16, 9), ...gun('gun_pump', 10, 9), ...gun('gun_m1911', 8, 9),
    ...Object.fromEntries(['breath_in', 'breath_out', 'scope_up'].map((n) => [n, s(n, 0.7, 0, 5, 0.03)])), hit_tick: s('hit_tick', 0.5, 0, 9, 0.03), hit_down: s('hit_down', 0.6, 0, 9, 0.02),
    ...Object.fromEntries(['gun_dry', 'mag_out', 'mag_in', 'slide_back', 'slide_fwd', 'pistol_mag_out', 'pistol_mag_in', 'pistol_slide', 'bolt_back', 'bolt_fwd', 'clip_in', 'break_open', 'break_shut', 'belt_in', 'switch', 'pin', 'pump_back', 'pump_fwd', 'shell_in'].map((n) => [n, s(n, 0.45, 2.5, 6, 0.03)])), ...Object.fromEntries(['gun_up', 'gun_down', 'gun_aim'].map((n) => [n, s(n, 0.6, 2, 3, 0.06)])), shell: s('shell', 0.55, 2, 1, 0.08),
    ...Object.fromEntries(['stone', 'mudbrick', 'earth', 'wood', 'metal', 'water', 'cloth', 'glass', 'leaves', 'body'].map((n) => ['bullet_' + n, s('bullet_' + n, 0.85, 6, 5, 0.1)])), bullet_by: s('bullet_by', 1, 3, 8, 0.08), glass_break: s('glass_break', 0.8, 7, 6, 0.06), tyre_burst: s('tyre_burst', 1, 10, 8, 0.04), grenade_bounce: s('grenade_bounce', 0.7, 4, 6, 0.06),
    call: s('call', 0.9, 7, 6, 0.03), call_long: s('call_long', 0.9, 9, 6, 0.03), call_hurt: s('call_hurt', 0.9, 6, 7, 0.04), heart: s('heart', 1, 0, 8, 0.01), breath_hard: s('breath_hard', 0.9, 2, 6, 0.03),
    blast: s('blast', 1.25, 26, 10, 0.05), blast_small: s('blast_small', 1.15, 18, 10, 0.05), blast_far: s('blast_far', 0.7, 160, 8, 0.06),
  }),
};
/** Short names other modules may use. */
export const ALIAS: Record<string, string> = {
  run_wood: 'step_wood', run_grass: 'step_grass', run_snow: 'step_snow', run_mud: 'step_mud', run_carpet: 'step_carpet', hover: 'ui_hover', ui_move: 'ui_hover', click: 'ui_click', select: 'ui_click', back: 'ui_click', objective: 'ui_objective', toast: 'ui_toast', start: 'ui_start', pass: 'ui_pass', success: 'ui_pass', win: 'ui_pass', fail: 'ui_fail', lose: 'ui_fail', pay: 'ui_pay', money: 'ui_pay', coin: 'ui_pay', coins: 'ui_pay', cash: 'ui_pay',
  punch: 'swing', whoosh: 'swing', punch_hit: 'hit', impact: 'hit', footstep: 'step_dirt', step: 'step_dirt', splash: 'step_water', jump: 'cloth', drop: 'sack', carry: 'sack', throw: 'swing', camera: 'shutter', photo: 'shutter', pick: 'pickup', collect: 'sherd', pottery: 'sherd', relic: 'sherd', cup: 'tea', chai: 'tea', drink: 'tea',
  chime: 'ui_objective', thud: 'sack', chicken: 'hen', chickens: 'hen', moo: 'cow', meow: 'cat', swift: 'swifts', lark: 'bird_lark', magpie: 'bird_magpie', sparrow: 'bird_sparrow', bell: 'school_bell', creak: 'door_creak', buckle: 'gear', bicycle: 'bike_bell', crash: 'crash_mid', explosion: 'wreck', horn: 'horn_car', door: 'door_close', engine_start: 'starter', skid: 'skid_dirt', bird: 'bird_sparrow', birds: 'bird_lark', crowd: 'bazaar', murmur: 'bazaar',
};
export const STATES = ['title', 'explore', 'tense', 'chase', 'finale'] as const;
export type MusicState = (typeof STATES)[number];
