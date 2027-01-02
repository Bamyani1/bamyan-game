import * as THREE from 'three';
import { G, SOLID } from '../core/physics';
import { breath } from '../core/steps';
import type { Game, NpcModel, NpcSpawn, Vehicle } from '../core/types';
import type { Nav } from './nav';
import { strap } from '../combat/sling';
import { coats, Rig, character, library, type Limp, type PlayOpts, dyed, seated, socks } from './rig';
import { Boxer, slow, type Blow } from '../fight/boxer';
import { carAt, chin, settle, shared, standOff, strikeTime, velOf, rel, type FighterNpc } from './shared';
import { holy } from '../city/holy';
import { wrap } from './camera';
import { Steps, steps, type Store } from './steps';
import { Sets } from './sets';
import { FACES, roleOf, type Look } from './cast';
import { BAZAAR, being, type Being } from './people';
import { things } from './things';
import { wool } from './winter';
import type { Hold } from './hold';
import { Ride } from './ride';
import { even } from './even';
import { senses } from './mind';
import { paving } from '../world/paving';
import { chief, Hide } from './hide';
import { aj } from '../ajian/aj';

const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0);
/** The people of the street. Same `model:k`, same person, always. */
const LOOKS: Record<string, Look[]> = {
  man_a: [
    { m: 'man_a', age: 0.2 },
    { m: 'h_curly+c_coat', shirt: 0xb9c4cf, legs: 0xb9c4cf, over: 0x4a4f58, stubble: 0.5 },
    { m: 'h_short+c_plain', knit: 0x3d4c66, shirt: 0x5c666e, legs: 0x5c666e, stubble: 0.3 },
    { m: 'h_goatee+man_a', hat: 0xf2ece0, wrap: 0x8a8f94, age: 0.3 },
    { m: 'h_beard+c_coat', shirt: 0xe8e0d0, legs: 0xe8e0d0, over: 0x6b5a45, hat: 0xd8c8b0 },
  ],
  man_b: [
    { m: 'man_b', age: 0.3 },
    { m: 'h_wool+c_coat', shirt: 0x55524c, legs: 0x55524c, over: 0x3f4a3e, stubble: 0.7, age: 0.3 },
    { m: 'h_beard+c_plain', knit: 0x6a4436, shirt: 0xa9a089, legs: 0xa9a089, hat: 0x9c8f80, age: 0.4 },
    { m: 'h_turban+elder_man', skin: 0xe6d6bc, shirt: 0xb8c2c4, legs: 0xb8c2c4, over: 0x8d7c6a, hat: 0x6d6f74, age: 0.5, stubble: 0.6 },
    { m: 'h_dark+man_c', shirt: 0xc8b698, legs: 0xc8b698, hat: 0xf5f0e6, wrap: 0x9a7f62, stubble: 0.8, age: 0.4 },
    { m: 'h_short+c_coat', shirt: 0xf4f2ec, legs: 0x34373f, over: 0x23272f },
  ],
  man_c: [
    { m: 'man_c', age: 0.4 },
    { m: 'h_goatee+c_chapan', shirt: 0xe6dfd0, legs: 0xe6dfd0, over: 0x5f7a66, hat: 0xb56a58, age: 0.5 },
    { m: 'h_curly+elder_man', shirt: 0x9aa58f, legs: 0x9aa58f, over: 0x6a6460, stubble: 0.6 },
    { m: 'h_turban+c_coat', skin: 0xdccbb0, shirt: 0x5e5444, legs: 0x5e5444, over: 0x55504a, hat: 0xd9cdb8, stubble: 0.9, age: 0.6 },
    { m: 'man_a+man_c', shirt: 0x6e7a80, legs: 0x6e7a80, hat: 0xa09890, wrap: 0x77808a, stubble: 0.5, age: 0.35 },
  ],
  elder_man: [
    { m: 'elder_man+friends/c_plain_kaka', age: 0.8 },
    { m: 'h_old+c_chapan', shirt: 0xf2ece0, legs: 0xf2ece0, over: 0x7a5a48, hat: 0xf4efe4, age: 0.9 },
    { m: 'elder_man+c_coat', shirt: 0xcfc8b8, legs: 0xcfc8b8, over: 0x5a534c, hat: 0x7b8087, age: 0.8 },
    { m: 'h_old+man_c', shirt: 0xb8b2a4, legs: 0xb8b2a4, hat: 0x8f8579, wrap: 0xb8a88c, age: 1 },
    { m: 'elder_man+c_chapan', shirt: 0xe0d8c8, legs: 0xe0d8c8, over: 0x55657e, hat: 0xcdbfa6, age: 1 },
  ],
  woman_a: [
    { m: 'woman_a', age: 0.2 },
    { m: 'w_mother+c_dress2', pattern: 1, shirt: 0x6f8fb0, legs: 0xf0e8dc, wrap: 0xe8dcc8, age: 0.5 },
    { m: 'w_young+c_dress', pattern: 3, shirt: 0xd06a86, legs: 0xe8e0d4, wrap: 0x9c4460 },
    { m: 'woman_a+c_dress', shirt: 0x4f9a86, legs: 0xf2ead8, wrap: 0xc8b48a, age: 0.2 },
    { m: 'w_mother+c_dress', pattern: 1, shirt: 0x5a5f78, legs: 0x8a8378, wrap: 0x3d4048, age: 1 },
    { m: 'w_mother+c_dress', shirt: 0x6d4a3e, legs: 0xcfc4b0, wrap: 0xe4d6b8, age: 1 },
  ],
  woman_b: [
    { m: 'woman_b' },
    { m: 'w_young+c_dress2', pattern: 3, shirt: 0xe0a860, legs: 0xf4ecdc, wrap: 0xd8694a },
    { m: 'w_mother+woman_b', wrap: 0x6a4a78, age: 0.45 },
    { m: 'woman_b+c_dress', shirt: 0x7a66b0, legs: 0xf0e6d6, wrap: 0xc8b8dc, age: 0.15 },
    { m: 'w_young+c_dress', shirt: 0x5fa0c0, legs: 0xf0e8dc, wrap: 0xf0ead8 },
  ],
  boy: [
    { m: 'boy' },
    { m: 'boy', knit: 0x9c3b34, hat: 0xd0c8c4, over: 0x5a6a88, legs: 0x6a6660, shirt: 0xa8a49c },
    { m: 'boy', knit: 0x2f4a6e, shirt: 0xd8d0c0, legs: 0xc8c0b0, skin: 0xe8d4c4 },
    { m: 'boy', hat: 0xffe8c0, over: 0x8a8f8c, shirt: 0x5f6b66, legs: 0x5f6b66, skin: 0xfff0e4 },
    { m: 'boy', knit: 0x4d6a4a, over: 0xd8c8b8, hat: 0x90a0b8, shirt: 0xb8a890, legs: 0x8a8278, skin: 0xf0dccc },
  ],
  /* 5 to 7 are schoolgirls: black dress, white scarf. 8 to 12 are girls at play or with their mothers. The last ones of each list, from 5, are people of the story */
  woman_c: [
    { m: 'woman_c' },
    { m: 'woman_c', shirt: 0xd8c0b0, age: 0.4 },
    { m: 'w_mother+c_dress2', pattern: 1, shirt: 0x9a4a4a, legs: 0xe0d6c4, wrap: 0x54684c, age: 0.6 },
    { m: 'w_young+c_dress2', pattern: 3, shirt: 0x7aa070, legs: 0xf0e8d8, wrap: 0xf2d8a0 },
    { m: 'woman_a+c_dress2', shirt: 0x8a7a68, legs: 0xc8beae, wrap: 0x7a8a9c, age: 0.3 },
    { m: 'girl', shirt: 0x2a2a2e, wrap: 0xffffff },
    { m: 'girl', shirt: 0x2a2a2e, wrap: 0xffffff, skin: 0xe8d4c4 },
    { m: 'girl', shirt: 0x30323c, wrap: 0xf4f4ff, skin: 0xfff0e4 },
    { m: 'girl', shirt: 0xd0486a, legs: 0xf0e6d6, wrap: 0xe8c060, pattern: 1 },
    { m: 'girl', shirt: 0x3f9a94, legs: 0xe8dccc, wrap: 0xd87090, skin: 0xe8d4c4, pattern: 3 },
    { m: 'girl', shirt: 0xc8503c, legs: 0x5a4a5c, wrap: 0x5f9a78, skin: 0xfff0e4 },
    { m: 'girl', shirt: 0x7a5cac, legs: 0xf0e8dc, wrap: 0xf0e4d0, pattern: 1 },
    { m: 'girl', shirt: 0xd89a48, legs: 0xc8bcac, wrap: 0x9a3c50, skin: 0xf0dccc, pattern: 4 },
    { m: 'girl', shirt: 0x9a5140, wrap: 0xb08a5c },
  ],
};
/** Ways of sitting low: cross-legged, or on the heels with an arm on the knee. */
export const low = () => pickOne(['sit_ground', 'sit_ground', 'squat', 'squat_talk']);
/** Middle tone of the skin of each file, so that hands match a borrowed face. */
const TONE: Record<string, [number, number, number]> = {
  man_a: [177, 135, 104],
  man_b: [176, 134, 104],
  man_c: [178, 136, 105],
  elder_man: [168, 127, 98],
  woman_a: [196, 154, 123],
  woman_b: [187, 143, 111],
  h_turban: [161, 119, 95],
  h_curly: [182, 139, 108],
  h_goatee: [165, 126, 97],
  h_beard: [167, 126, 96],
  h_dark: [162, 119, 94],
  h_short: [177, 135, 104],
  h_wool: [171, 129, 100],
  h_old: [168, 127, 98],
  w_young: [191, 150, 120],
  w_mother: [180, 137, 106],
  c_coat: [173, 131, 103],
  c_chapan: [173, 131, 103],
  c_plain: [173, 131, 103],
  c_dress: [192, 144, 113],
  c_dress2: [202, 156, 126],
  ...FACES,
};
const hands = (h: string, w: string) => {
  const a = TONE[h],
    b = TONE[w];
  return a && b ? a.reduce((n, v, i) => (n << 8) | Math.min(255, Math.round((v / b[i]) * 248)), 0) : 0xffffff;
};
const both = (a: number, b = 0xffffff) => [16, 8, 0].reduce((n, s) => (n << 8) | Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255), 0);
/** Small differences of the skull and the face, the same for the same person: the borrowed heads are no twins. */
function mould(r: Rig, k: string, child = false) {
  const f = r.def.face;
  if (!f) return;
  let h = 7;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const u = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return (h / 4294967296) * 2 - 1;
  };
  const S = (r.shape = new Float32Array(r.def.bones.length * 3));
  const put = (i: number, x: number, y: number, z: number) => {
    if (i >= 0) {
      S[i * 3] += x;
      S[i * 3 + 1] += y;
      S[i * 3 + 2] += z;
    }
  };
  const w = u() * 0.0026,
    n = u() * 0.003,
    m = u() * 0.0022,
    b = u() * 0.0022,
    j = u() * 0.003;
  put(f.cheek[0], w, u() * 0.002, 0);
  put(f.cheek[1], -w, u() * 0.002, 0);
  put(f.nose, 0, u() * 0.002, n);
  put(f.corner[0], m, 0, 0);
  put(f.corner[1], -m, 0, 0);
  for (const i of f.brow) put(i, 0, b, 0);
  put(f.jaw, 0, j, u() * 0.002);
  if (child) {
    /* round cheeks, a short chin, a small nose */ put(f.cheek[0], 0.0045, -0.003, 0.002);
    put(f.cheek[1], -0.0045, -0.003, 0.002);
    put(f.jaw, 0, 0.0055, -0.002);
    put(f.nose, 0, 0.002, -0.004);
    for (const i of f.brow) put(i, 0, 0.002, 0);
  }
}
const TINT = [0xffffff, 0xd6dfe8, 0xf4e2cc, 0xc4beb6, 0xe2ead8];
const roll = (key: string) => {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** Cloth as in photos of Bamyan: shirts in earth, grey and blue, a few white; coats dark; dresses and scarves strong. */
const SHIRT = [0x5c666e, 0x6e6a5e, 0x7c735c, 0x55524c, 0x8a7f68, 0x4e5a52, 0x5f6f80, 0xb9b2a2, 0xe6dfd0, 0x9fb0bc, 0x6a5a48, 0x46505e, 0xc8b698, 0x3f6a9a],
  COAT = [0x2f3136, 0x3d4350, 0x4a3f34, 0x5a4a38, 0x39443a, 0x55504a, 0x6b5a45, 0x2c3a52, 0x70685c],
  HATS = [0xf2ece0, 0xb8a88c, 0x8f8579, 0x6d6f74, 0x5a4a3c, 0xd8c8b0, 0x9c8f80],
  KNIT = [0x3d4c66, 0x6a4436, 0x4d6a4a, 0x7c3430, 0x5a5a60, 0x8a7448, 0x2f4a6e];
const TROUSERS = [0x3a4a68, 0x46587a, 0x2c3648, 0x33343a, 0x4a4438, 0x5a6a86];
const DRESS = [0xc8486a, 0xa83244, 0x3f8f86, 0x5a7ab8, 0x7a52a0, 0x5a8a50, 0xd08a48, 0x8a4a3a, 0x4a4f68, 0x9a5f86, 0x2f6a6a, 0x6a3a44],
  WRAP = [0xe8dcc8, 0x9c4460, 0x3d4048, 0xd8694a, 0x6a4a78, 0xf2d8a0, 0x54684c, 0x5f7a94, 0xa84a40, 0xf0ead8, 0x7a6a5a, 0x2f7a6a],
  SKIN = [0xffffff, 0xf4e6da, 0xeedccc, 0xe6d0be, 0xfff2ea];
/** Women who work in the fields at 2500 m. One row per face picture: the young one is pale and pink, the last two are brown and red already. */
const TANNED: Record<string, number[]> = {
  w_mother: [0xe8dcd0, 0xdcd0c4, 0xd4c8bc, 0xccc0b4, 0xe4d6c8],
  w_young: [0xdecab4, 0xd4bea8, 0xccb6a0, 0xc4ae9a, 0xd8c4ae],
  woman_a: [0xe6e4e0, 0xdcdcd8, 0xd2d4d0, 0xc6c8c4, 0xe2e0da],
  woman_b: [0xe6e4e0, 0xdcdcd8, 0xd2d4d0, 0xc6c8c4, 0xe2e0da],
};
/** Looks above 100 are relatives of the first ones: another head on other clothes in other colours, always the same for the same number. */
export const variant = (model: string, k: number): Look | undefined => {
  const known = (k >= 40 && k < 100) || k >= 1000 ? roleOf(k) : undefined;
  if (known) return known;
  const base = LOOKS[model]?.[k % 100];
  if (!base || k < 100) return base;
  const R = roll(model + k),
    of = <T>(a: T[]) => a[Math.floor(R() * a.length)],
    skin = of(SKIN),
    shirt = of(SHIRT),
    legs = R() < 0.7 ? shirt : of(SHIRT);
  if (model === 'boy' && R() < 0.45)
    return {
      m: 'boy~',
      skin,
      shirt: of([0x7a3430, 0x3f5a7a, 0x8a7448, 0x4e5a52, 0xb9b2a2, 0x46505e]),
      legs: of(TROUSERS),
      over: of([0x8a93a8, 0x5a6a88, 0x707078, 0xb0b8b0]),
      hat: of([0xd0c8c4, 0x90a0b8, 0xb0a48c]),
      pattern: R() < 0.4 ? 4 : 0,
    };
  if (model === 'boy')
    return {
      ...base,
      skin,
      shirt,
      legs,
      over: of([0xffffff, 0x8a93a8, 0x5a6a88, 0xb0b8b0, 0xd8c8b8, 0x707078]),
      hat: of([0xffffff, 0xd0c8c4, 0xffe8c0, 0x90a0b8, 0xb0a48c]),
      knit: R() < 0.55 ? of(KNIT) : undefined,
    };
  if (base.m === 'girl')
    return k % 100 < 8
      ? { ...base, skin }
      : {
          ...base,
          skin,
          shirt: of(DRESS),
          legs: R() < 0.7 ? 0xe8dccc : of(DRESS),
          wrap: of(WRAP),
          veil: of([0, 0, 0, 1, 3]),
          fringe: R() < 0.7,
          pattern: of([0, 1, 1, 3, 3]),
          knit: R() < 0.35 ? of(KNIT) : undefined,
        };
  if (model.startsWith('woman')) {
    const face = of(['w_mother', 'w_young', 'woman_a', 'woman_b']);
    return {
      m: `${face}+${of(['c_dress', 'c_dress2', 'c_dress2'])}`,
      skin: TANNED[face][SKIN.indexOf(skin)],
      shirt: of(DRESS),
      legs: of([0xf0e8dc, 0xe0d6c4, 0x8a8378, 0x4a4448, 0xc8beae]),
      wrap: of(WRAP),
      veil: of([0, 0, 0, 0, 0, 0, 1, 3]),
      fringe: R() < 0.55,
      pattern: of([0, 0, 0, 1, 1, 3, 3, 4]),
      knit: R() < 0.4 ? of([0x4a3f44, 0x3d4350, 0x6a4436, 0x7c3430, 0x5a5a60, 0x8a7448, 0x2f4a4a]) : undefined,
      age: R() < 0.28 ? 1 : 0.25 + R() * 0.6,
    };
  }
  const old = model === 'elder_man';
  if (!old && R() < 0.36) {
    /* jeans or dark trousers under a work shirt, a sweater or a jacket */ const w = of(['c_coat', 'c_plain', 'c_plain']);
    return {
      m: `${of(['h_curly', 'h_short', 'h_short', 'h_curly', 'h_wool', 'h_goatee'])}+${w}~`,
      skin,
      shirt: of([0x3f5a7a, 0x7a3430, 0x55524c, 0x46505e, 0xb9b2a2, 0x9fb0bc, 0x4e5a52, 0x2f3136]),
      legs: of(TROUSERS),
      over: of(COAT),
      hat: of([0x2c2e33, 0x5a4a3c, 0x6d6f74]),
      age: R() * 0.4,
      stubble: R() * 0.8,
      pattern: R() < 0.35 ? 4 : 0,
      knit: w === 'c_plain' && R() < 0.35 ? of(KNIT) : undefined,
    };
  }
  const h = of(
      old ? ['elder_man', 'h_old'] : ['h_curly', 'h_curly', 'h_short', 'h_short', 'h_goatee', 'h_beard', 'h_wool', 'h_turban', 'h_dark', 'man_a', 'man_b'],
    ),
    w = of(
      old
        ? ['c_chapan', 'c_coat', 'c_coat', 'elder_man', 'man_c']
        : ['c_coat', 'c_coat', 'c_coat', 'c_plain', 'c_plain', 'c_chapan', 'man_a', 'man_c', 'elder_man'],
    );
  return {
    m: h === w ? h : `${h}+${w}`,
    skin,
    shirt,
    legs,
    over: w === 'c_chapan' ? of([0x5f7a66, 0x7a5a48, 0x55657e, 0x7a4a50, 0x6a6a5a]) : of(COAT),
    hat: of(HATS),
    wrap: of([0x8a8f94, 0x9a7f62, 0x77808a, 0xb8a88c, 0x6a5a4c]),
    age: old ? 0.75 + R() * 0.25 : R() * 0.55,
    stubble: old ? 0 : R() * 0.9,
    knit: w === 'c_plain' && R() < 0.6 ? of(KNIT) : undefined,
  };
};
/** Boys and girls, by what they look like, so that a new look of a child counts by itself. */
const young = (model: string, k: number) => model === 'boy' || /^(boy|girl)/.test(variant(model, k)?.m ?? '');
/** Height and width of the body: the same for the same person. Children differ most. */
const build = (model: string, k: number): [number, number] => {
  const R = roll(`${model}:${k}b`),
    h = (R() + R()) / 2,
    w = (R() + R()) / 2,
    child = model === 'boy' || (model === 'woman_c' && k % 100 > 4);
  const s = child ? 0.84 + 0.22 * h : 0.92 + 0.14 * h;
  return [s, s * (0.92 + 0.17 * w)];
};
/** The look of a person; one whose files are not there falls back to the plain model in another tint. */
const lookOf = (model: string, k: number, has: Record<string, unknown>): Look => {
  const l = variant(model, k),
    c = TINT[k % 5];
  return l &&
    l.m
      .replace('~', '')
      .split('+')
      .every((f) => has[f.split(':')[0]])
    ? l
    : { m: model, shirt: c, legs: c, over: c, hat: c, wrap: c };
};
/** Whose head somebody wears: two people with the same one should not stand side by side. */
export const headOf = (model: string, k: number) => variant(model, k)?.m.replace('~', '').split('+')[0] ?? model + (k % 3);
/** Clothes of two friends that come after the title: their cloth and skin are drawn like all others. */
const LATE = /friends\//;
/** Fetches them, and hands their pictures to the graphics chip before one of the two is met. */
export async function friends(g: Game) {
  for (const m of ['elder_man+friends/c_plain_kaka', 'h_short+friends/c_plain_latif']) {
    const { def } = await character(g, m);
    g.engine.gate.early(new THREE.Group().add(...def.meshes.map((q) => new THREE.Mesh(undefined, q.mat))));
  }
  /* those of the bazaar whose heads nobody else wears */ const known = new Set(Object.values(LOOKS).flatMap((l) => l.map((k) => k.m.split('+')[0])));
  for (const { model, look, is } of Object.values(BAZAAR) as Being[]) {
    if (known.has(is.m.split('+')[0])) continue;
    const { def, lib } = await character(g, is.m),
      r = new Rig(def, lib);
    apparel(r, `${model}:${look}`, is);
    g.engine.gate.soon(r.root);
  }
}
/** Few people who together wear every head and all clothes there are: what they need is ready before the first of them walks by. */
export function everyPart(): { model: NpcModel; look: number; story?: boolean }[] {
  const seen = new Set<string>(),
    out: { model: NpcModel; look: number; story?: boolean }[] = [];
  for (const model of Object.keys(LOOKS) as NpcModel[])
    LOOKS[model].forEach((l, look) => {
      const f = l.m.split('+');
      if (LATE.test(l.m)) return;
      if (f.some((k) => !seen.has(k))) {
        f.forEach((k) => seen.add(k));
        out.push({ model, look });
      }
    });
  for (const model of ['looter_a', 'looter_b'] as const) out.push({ model, look: 0 });
  /* boys have three faces; people of the story wear their clothes undyed */ for (const look of [1, 2]) out.push({ model: 'boy', look });
  for (const model of Object.keys(LOOKS) as NpcModel[]) if (!LATE.test(LOOKS[model][0].m)) out.push({ model, look: 0, story: true });
  return out;
}
/** The files somebody is made of; ~ marks straight trousers. */
export const lookName = (model: string, k: number) => variant(model, k)?.m ?? model;
/** Dresses a rig in the colours of its look. Materials are shared by everyone with the same look. */
export function apparel(r: Rig, id: string, l: Look) {
  const [h, w = h] = l.m.replace('~', '').split('+');
  r.setMaterial((m) => {
    const n = m.name;
    if (/_head/.test(n))
      return dyed(m, id, {
        skin: l.skin,
        cloth: l.wrap,
        age: l.age ?? 0.1,
        stubble: h === 'h_beard' ? 1.1 : (l.stubble ?? 0),
        pattern: l.veil,
        fringe: l.fringe,
      });
    if (/_body/.test(n))
      return dyed(m, id, {
        skin: h === w ? l.skin : both(hands(h, w), l.skin),
        cloth: l.shirt,
        trouser: l.legs,
        dust: l.dust ?? (l.m.endsWith('~') ? 0.3 : 0.35 + (0.3 * ((l.shirt ?? 0) % 7)) / 6),
        pattern: l.pattern,
        knit: l.knit,
        short: l.m.endsWith('~'),
      });
    if (/_(beard|hair)(\.\d+)?$/.test(n)) return m;
    if (/_opacity/.test(n)) return /^w/.test(n) ? dyed(m, id, { cloth: l.wrap }) : m;
    return dyed(m, id, {
      cloth: /_(hat|cap)/.test(n) ? l.hat : /_(shawl|cowl|ring)/.test(n) ? l.wrap : /_mask/.test(n) ? (l.wrap ?? l.over) : l.over,
      dust: 0.3,
    });
  });
}
const faces = new Map<string, THREE.BufferGeometry>(),
  looks = new Map<string, THREE.Material>();
let crop: THREE.CanvasTexture | null = null;
/** Short cropped hair: fine strands with a little shine. */
const hairMap = () => {
  if (crop) return crop;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#6a6a6a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const a = Math.random() * 256,
      b = Math.random() * 256,
      g = 40 + Math.random() * 175;
    x.strokeStyle = `rgba(${g},${g},${g},.5)`;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + (Math.random() - 0.5) * 5, b + 6 + Math.random() * 9);
    x.stroke();
  }
  crop = new THREE.CanvasTexture(c);
  crop.wrapS = crop.wrapT = THREE.RepeatWrapping;
  crop.repeat.set(4, 4);
  crop.anisotropy = 4;
  return crop;
};
/** Three boys from one model: 0 as built, 1 round face and short nose, 2 long narrow face, bigger ears, bare head with cropped hair. */
export function boyFace(r: Rig, k: number) {
  if (!k) return;
  for (const m of [...r.full, ...r.low]) {
    const mat = [m.material].flat()[0],
      nm = mat.name;
    if (/_head/.test(nm)) {
      const id = m.geometry.uuid + k;
      let g = faces.get(id);
      if (!g) {
        g = m.geometry.clone();
        const p = m.geometry.attributes.position as THREE.BufferAttribute,
          o = new Float32Array(p.count * 3);
        let t = -1,
          tz = -1e9,
          lo = 1e9,
          hi = -1e9;
        for (let i = 0; i < p.count; i++) {
          lo = Math.min(lo, p.getY(i));
          hi = Math.max(hi, p.getY(i));
        }
        for (let i = 0; i < p.count; i++)
          if (p.getY(i) > lo + (hi - lo) * 0.3 && p.getZ(i) > tz) {
            tz = p.getZ(i);
            t = i;
          }
        const ny = p.getY(t),
          nx = 0,
          u = (hi - lo) / 0.3;
        const b = (v: number, c: number, s: number) => Math.exp(-(((v - c * u) / (s * u)) ** 2));
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i) - nx,
            y = p.getY(i),
            z = p.getZ(i);
          const v = y - ny,
            front = Math.min(1, Math.max(0, (z - tz + 0.12 * u) / (0.08 * u))),
            nose = b(v, 0.005, 0.022) * b(x, 0, 0.02) * b(z - tz, 0, 0.028),
            jaw = b(v, -0.05, 0.035),
            cheek = b(v, -0.012, 0.035),
            ear = Math.min(1, Math.max(0, (Math.abs(x) / u - 0.062) / 0.012)) * b(v, 0.015, 0.035);
          if (k === 1) {
            x *= 1 + 0.1 * cheek + 0.09 * jaw * front;
            y += 0.011 * u * b(v, -0.08, 0.035) * front;
            z -= 0.007 * u * nose;
            x *= 1 + 0.18 * nose;
          } else {
            x *= 1 - 0.11 * jaw * front - 0.06 * cheek * front;
            y -= 0.012 * u * b(v, -0.08, 0.035) * front;
            z += 0.007 * u * nose + 0.005 * u * b(v, 0.045, 0.014) * front;
            x += Math.sign(x) * 0.008 * u * ear;
          }
          o[i * 3] = x + nx;
          o[i * 3 + 1] = y;
          o[i * 3 + 2] = z;
        }
        g.setAttribute('position', new THREE.BufferAttribute(o, 3));
        g.computeBoundingSphere();
        faces.set(id, g);
      }
      m.geometry = g;
      const q = mat.uuid + k;
      let v = looks.get(q);
      if (!v) {
        v = dyed(mat, 'b' + k, { skin: k === 1 ? 0xffeadb : 0xd9c0aa, age: 0 });
        looks.set(q, v);
      }
      m.material = v;
    } else if (k === 2 && /_cap/.test(nm)) {
      let v = looks.get('hair');
      if (!v) {
        v = new THREE.MeshStandardMaterial({ name: 'boy_crop', color: 0x2a211b, map: hairMap(), bumpMap: hairMap(), bumpScale: 1.2, roughness: 0.72 });
        looks.set('hair', v);
      }
      m.material = v;
      const id = m.geometry.uuid + 'h';
      let g = faces.get(id);
      if (!g) {
        g = m.geometry.clone();
        g.computeBoundingBox();
        const c = g.boundingBox!.getCenter(new THREE.Vector3()),
          h = g.boundingBox!.max.y - g.boundingBox!.min.y,
          p = g.attributes.position,
          o = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const t = Math.max(0, Math.min(1, (p.getY(i) - c.y + h * 0.5) / (h * 0.55))),
            s = 0.9 + 0.075 * t;
          o[i * 3] = c.x + (p.getX(i) - c.x) * s;
          o[i * 3 + 1] = p.getY(i) - 0.006;
          o[i * 3 + 2] = c.z + (p.getZ(i) - c.z) * s;
        }
        g.setAttribute('position', new THREE.BufferAttribute(o, 3));
        g.deleteAttribute('normal');
        g.computeVertexNormals();
        faces.set(id, even(g));
      }
      m.geometry = g;
    }
  }
}
/** How somebody moves and stands. `hands`: 0 loose, 1 behind the back, 2 folded in front, 3 on the hips, 4 arms folded, 5 thumbs in the waistcoat. */
interface Manner {
  walk: string;
  idle: string;
  swing: number;
  stoop: number;
  hands: 0 | 1 | 2 | 3 | 4 | 5;
  talk: string[];
  listen: string;
  nod: string[];
  laugh: string;
}
const one = <T>(a: T[], k: number) => a[Math.min(a.length - 1, Math.floor(k * a.length))];
function mannerOf(model: string, s: number): Manner {
  const k = (s * 7.13) % 1,
    j = (s * 13.7) % 1;
  if (model.startsWith('woman'))
    return {
      walk: one(['walk_f', 'walk_f', 'walk_f2'], k),
      idle: one(['idle_f', 'idle_f2'], j),
      swing: 0.75,
      stoop: 0,
      hands: j < 0.45 ? 2 : 0,
      talk: ['talk_f', 'talk_f2'],
      listen: 'listen_f',
      nod: ['nod', 'nod_b'],
      laugh: 'laugh_f',
    };
  const old = model === 'elder_man',
    boy = model === 'boy';
  return {
    walk: old ? 'walk_old' : boy ? 'walk' : one(['walk', 'walk_b', 'walk_fast'], k),
    idle: old ? one(['idle', 'idle_b'], j) : one(['idle', 'idle_b', 'idle_c', 'idle_wait', 'idle_look'], j),
    swing: old ? 0.75 : boy ? 1 : 0.8 + 0.2 * j,
    stoop: old ? 0.1 + 0.14 * k : boy ? 0 : 0.05 * k,
    hands: old ? (k < 0.6 ? 1 : 0) : !boy && k > 0.4 && k < 0.58 ? 1 : 0,
    talk: ['talk_a', 'talk_b', 'talk_c', 'talk_d', 'talk_e'],
    listen: one(['listen_a', 'listen_b'], j),
    nod: ['nod', 'nod_b'],
    laugh: 'laugh',
  };
}
/** Elbows of somebody who ducks: before the face, not out to the sides. */ const DUCK = [1, -1].map((x) =>
  new THREE.Vector3(x * 0.55, -0.5, 0.67).normalize(),
);
export interface Ctx {
  g: Game;
  nav: Nav;
  movers: Vehicle[];
  frame: number;
  people: Person[];
  turn: Person | null;
  turnT: number;
  panic(p: THREE.Vector3, r: number, from?: Person): void;
  /** nothing solid here, and no road unless he is on one already */ free(p: THREE.Vector3, x: number, z: number, edge?: boolean): boolean;
}
type Fight = 'idle' | 'chase' | 'circle' | 'close' | 'windup' | 'recover';
/** the fast part of an enemy's blow, seconds before it lands */ const SNAP = 0.11;
/** Elbows for hands behind the back, then for hands in the lap: left, right. */
export const ELBOW = [
  new THREE.Vector3(0.62, -0.25, -0.74),
  new THREE.Vector3(-0.62, -0.25, -0.74),
  new THREE.Vector3(0.85, -0.45, -0.25),
  new THREE.Vector3(-0.85, -0.45, -0.25),
];
/** elbows for hands on the hips, arms folded, thumbs in the waistcoat: left, right */ const ELBOW2 = [
  [0.9, -0.1, -0.45],
  [0.7, -0.7, 0.12],
  [0.82, -0.55, -0.12],
].map(([x, y, z]) => [new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z)]);
let serial = 0;
const pickOne = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class Person implements FighterNpc {
  id: string;
  name: string;
  model: NpcModel;
  root = new THREE.Group();
  position = new THREE.Vector3();
  yaw = 0;
  health: number;
  max: number;
  down = false;
  hostile = false;
  rig: Rig | null = null;
  story: boolean;
  ambient = false;
  gone = false;
  /** Same face and coat, same person: model and colour. */ who = '';
  camD = 0;
  /** A scene is about to show him from close by: all of him is there before the picture changes. */ close = false;
  seed = Math.random();
  private n = Math.floor(Math.random() * 60);
  // motion
  private vx = 0;
  private vz = 0;
  private kx = 0;
  private kz = 0;
  private vy = 0;
  private gy = 0;
  /** the shop floor a keeper stands on; forgotten when he walks away */ floor: number | null = null;
  speed = 0;
  private wantYaw: number | null = null;
  private face: THREE.Vector3 | null = null;
  /** the feet go one way, the face another; whoever leads him sets it each frame */ strafe = false;
  private detour = 0;
  private detourT = 0;
  private side = Math.random() < 0.5 ? 1 : -1;
  private wallN = new THREE.Vector3();
  private wallD = 9;
  stuck = 0;
  /** steering target set by whoever is in charge this frame */ tx = 0;
  tz = 0;
  ts = 0;
  private path: [number, number][] = [];
  private goal: { x: number; z: number; run: boolean; stop: number; done: (ok: boolean) => void; tries: number; ghost: number } | null = null;
  private lead: THREE.Vector3 | null = null;
  private leadD = 2.2;
  private leadT = 0;
  private leadPath: [number, number][] = [];
  private stun = 0;
  downT = 0;
  /** falls by his own weight: combat/bodies.ts */ limp: Limp | null = null;
  /** asked before a fall is played from the recording; `from` null: he is let down from behind */ static falls:
    ((p: Person, from: THREE.Vector3 | null, v: number, forGood: boolean) => Limp | null) | null = null;
  private fleeT = 0;
  private fx = 0;
  private fz = 0;
  private hop = 0;
  private hx = 0;
  private hz = 0;
  private aside = 0;
  private busy = false;
  sat = false;
  private token = {};
  private pendingAnim: [string, PlayOpts] | null = null;
  private lookP = 0;
  private lowDown(r: Rig) {
    return r.crouch > 0.5 || (r.stepping && !!r.steps?.ducks);
  }
  /** while he hides beside the hero */ private hide: Hide | null = null;
  private lookYw = 0;
  look: THREE.Vector3 | null = null;
  private acc = 0;
  private lodT = 0;
  // fighting
  private o = { damage: 8, reach: 1.45, aggro: 14 };
  private mode: Fight = 'idle';
  private mt = 0;
  private cool = 1;
  private heavy = false;
  private hitAt = 0;
  private clip = 'punch_r';
  /** the recorded blow for it, once it has begun */ private own: Blow | null = null;
  private box: Boxer | null = null;
  private struckN = 0;
  private struckT = 0;
  private alert = false;
  private stance = false;
  private orbit = Math.random() < 0.5 ? 1 : -1;
  /** Speaks until this moment of game time. */ talkT = 0;
  /** the name under which this person speaks */ said = '';
  private fine = true;
  private warm = Math.random() * 0.35;
  /** has a place of his own and goes back to it */ stays = false;
  head = '';
  private loopC: [string, PlayOpts] | null = null;
  private heedT = 0;
  private heedP: THREE.Vector3 | null = null;
  private bumpAt = -9;
  private err: {
    x: number;
    z: number;
    s: number;
    hold: number;
    t: number;
    go: boolean;
    hx: number;
    hz: number;
    yaw: number;
    clip: [string, PlayOpts] | null;
    car: Vehicle | null;
  } | null = null;
  held: { o: THREE.Object3D; k: 'R_Hand' | 'Spine2' | 'both' | 'shaft'; off: THREE.Matrix4 } | null = null;
  private sling?: THREE.Mesh;
  /** On the bed of a moving truck: gives his place and returns where he looks. */ aboard: ((p: THREE.Vector3) => number) | null = null;
  carry = 0;
  /** seconds for which walls do not hold him: through a door */ through = 0;
  onArrive: (() => void) | null = null;
  /** Replaces the street brain while an activity directs this person. */ brain: ((dt: number) => void) | null = null;
  /** Activities steer the hands and back here. */ act: ((r: Rig, dt: number) => void) | null = null;
  constructor(
    private c: Ctx,
    o: NpcSpawn,
    tint = 0,
  ) {
    const g = c.g;
    this.id = o.id ?? `npc_${++serial}`;
    this.model = o.model;
    this.child = young(o.model, tint);
    this.name = o.name ?? this.id;
    this.health = this.max = o.health ?? 100;
    this.story = !!o.story;
    this.yaw = o.yaw ?? 0;
    const y = o.y ?? g.world.floorAt(o.x, o.z);
    this.position.set(o.x, y, o.z);
    this.gy = y;
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.root.name = 'npc:' + this.id;
    g.scene.add(this.root);
    if (o.anim) void this.play(o.anim, { loop: true });
    const id = `${o.model}:${tint}`;
    let look: Look;
    void library(g)
      .then((L) => character(g, (look = lookOf(o.model, tint, L.manifest?.characters ?? {})).m))
      .then(async ({ def, lib }) => {
        const cold = g.sky.look.cold > 0.45 && !/^looter/.test(o.model) && !/c_(coat|chapan)|^woman_c/.test(look.m) /* she is wrapped in a large shawl */,
          lady = /^(woman|girl)/.test(o.model);
        if (cold) await coats(def, lady);
        /* many wait for the same model: one after the other, and the page gets its turn between them */ await breath();
        if (this.gone) return;
        const r = (this.rig = new Rig(def, lib, this.root));
        r.stepping = false;
        if (/^(man|looter|police)/.test(o.model)) void steps(g).then((s) => (this.store = s));
        const [s, b] = look.build ?? (this.story ? [1, 1] : build(o.model, tint));
        this.root.scale.set(b, s, b);
        const warm = () => {
          if (cold) r.warm((this.coat = wool(tint * 3 + o.model.length + o.model.charCodeAt(o.model.length - 1))), lady);
        };
        if (this.story && !tint) {
          warm();
          r.asCrowd('own:' + look.m);
        } else {
          apparel(r, id, look);
          warm();
          r.asCrowd(id + look.m);
          mould(r, id, look.m === 'girl');
        }
        if (o.model === 'boy') boyFace(r, (tint % 100) % 3);
        this.bareNow = false;
        this.dressFeet();
        this.lap();
        g.engine.adopt(this.root);
        r.onStep = () => {
          const v = this.speed,
            low = r.kneel > 0.5 || this.lowDown(r);
          if (this.camD < 25)
            g.emit('footstep', {
              pos: this.position.clone(),
              surface: g.world.surfaceAt(this.position.x, this.position.z, this.position.y),
              run: v > 2.4,
              player: false,
              gait: low ? 'crouch' : v > 5 ? 'sprint' : v > 2.4 ? 'run' : 'walk',
            });
        };
        const how = being(tint)?.how,
          w = (this.manner = { ...mannerOf(o.model, this.seed), ...how });
        this.poised = !!how?.hands;
        const has = being(tint)?.has;
        if (has) {
          this.worn = things(this.root, has);
          g.engine.adopt(this.root);
        }
        if (look.m === 'woman_c') w.walk = 'walk_f2';
        /* a skirt to the ground allows short steps only */ if (look.m === 'girl') w.hands = 0;
        /* her arms are too short to fold like a woman's */ r.walk = w.walk;
        r.pace = how?.pace ?? 1.25;
        r.swing = w.swing;
        r.stoop = w.stoop;
        r.idle = how?.idle ?? (this.story && o.name !== 'Villager' ? 'idle' : w.idle);
        Object.assign(r, look.way);
        r.heading = this.yaw;
        /* main characters hold still for their close-ups */ if (this.pendingAnim) {
          this.seat(this.pendingAnim[0]);
          r.play(this.pendingAnim[0], { ...this.pendingAnim[1], fade: 0.01 });
          this.pendingAnim = null;
        }
        this.lodT = 0;
        r.update(0);
      });
  }
  // ---- contract ----
  play(clip: string | null, o: { loop?: boolean; speed?: number; upper?: boolean; from?: number } = {}): Promise<void> {
    if (!clip || !o.upper) {
      this.err = null;
      this.loopC = clip && o.loop ? [clip, o] : null;
    }
    const was = this.sat;
    if (!o.upper) this.sinkT = 0;
    if (!clip) {
      if (this.rig && !(was && this.rig.playing('sit_ground') && this.settles && this.getUp(this.rig))) this.rig.stop();
      this.busy = this.sat = false;
      this.lap();
      this.pendingAnim = null;
      return Promise.resolve();
    }
    this.busy = !o.upper;
    this.sat = /sit|squat|knock/.test(clip);
    this.lap();
    if (!this.rig) {
      this.pendingAnim = [clip, o];
      return Promise.resolve();
    }
    if (!o.upper) this.seat(clip);
    const me = (this.token = {});
    const loop = o.loop ?? this.rig.lib.get(clip).loop,
      down = clip === 'sit_ground' && loop && !was && this.settles && this.rig.lib.clips.get('to_ground');
    if (down) {
      this.sinkT = down.dur / 1.25 - 0.45;
      return this.rig.play(down.name, { speed: 1.25, fade: 0.25, hold: true });
    }
    return this.rig.play(clip, { ...o, fade: 0.3, fadeOut: 0.3 }).then(() => {
      if (!loop && this.token === me) this.busy = false;
    });
  }
  /** seconds until he sits */ private sinkT = 0;
  /** seconds since he was put where he is, and where that was at the last picture */ private here = 0;
  private hereAt = new THREE.Vector3();
  /** He is seen, and has not just been put there: he sits down and gets up as people do. */
  private get settles() {
    return this.here > 1.5 && this.camD < 25 && this.root.visible && !/^(woman|girl)/.test(this.model) && this.hereAt.distanceTo(this.position) < 0.8;
  }
  private getUp(r: Rig) {
    if (!r.lib.clips.has('from_ground')) return false;
    const z = 0.2 * r.tall;
    this.position.x += Math.sin(this.yaw) * z * r.bs;
    this.position.z += Math.cos(this.yaw) * z * r.bs;
    r.leaves(z);
    void r.play('from_ground', { from: 0.3, speed: 1.5, fade: 0.3, fadeOut: 0.4, z: -z });
    this.stun = Math.max(this.stun, 1.25);
    return true;
  }
  /** Who only sits there has a knee up now and then; people of a story eat and pour tea, so their legs are crossed. */
  private seat(clip: string) {
    const w = this.seed * 4;
    if (clip === 'sit_chair') this.rig!.sits = w % 1 < 0.5 && !/^(woman|girl)/.test(this.model) ? '_b' : '';
    else this.rig!.sits = /^(woman|girl)/.test(this.model) ? '_w' : this.act || !(this.ambient || this.hostile) || w < 2 ? '' : w < 3 ? '_c' : '_d';
  }
  private lapOn: 0 | 1 | 2 = 0;
  /** until the skirt is laid over her knees: not before she sits */ private coverT = -1;
  private riseT = -1;
  private coat: number | null = null;
  /** A long dress on the ground: the trousers stay behind the cloth. */
  /** On the carpets of a room nobody wears shoes. */ bare = false;
  private bareNow = false;
  socks(on: boolean) {
    this.bare = on;
    this.dressFeet();
  }
  private dressFeet() {
    if (!this.rig || this.bare === this.bareNow) return;
    this.bareNow = this.bare;
    const sat = this.lapOn;
    if (sat) this.rig.setMaterial((m) => seated(m, 0));
    this.rig.setMaterial((m) => socks(m, this.bare));
    if (sat) this.rig.setMaterial((m) => seated(m, sat, this.coat));
    this.c.g.engine.adopt(this.root);
  }
  private lap() {
    const on = !this.sat || !this.model.startsWith('woman') ? 0 : /squat/.test(this.loopC?.[0] ?? '') ? 2 : 1;
    if (!this.rig) return;
    const cross = on === 2 || (on === 1 && this.loopC?.[0] === 'sit_ground');
    if (on === this.lapOn) {
      if (this.riseT >= 0) {
        this.riseT = -1;
        if (cross) this.coverT = 0.4;
      }
      return;
    }
    if (!on && this.riseT !== 0) {
      this.riseT = 0.2;
      this.coverT = -1;
      this.rig.cover(0);
      return;
    } /* she gets up: the hem stays on the ground at first, it does not open like an umbrella */
    this.riseT = -1;
    this.lapOn = on;
    this.rig.cover(0);
    this.rig.setMaterial((m) => seated(seated(m, 0), on, this.coat));
    if (this.coat !== null) this.rig.warm(this.coat, !on);
    this.coverT = cross ? 0.4 : -1;
    /* the skirt of the coat would stand open like a bowl */ this.c.g.engine.adopt(this.root);
  }
  /** seconds that a man has sat cross-legged */ private crossT = 0;
  /** A man on the ground with his legs crossed. */
  private get crossed() {
    return this.sat && this.loopC?.[0] === 'sit_ground' && !this.rig?.sits && !/^(woman|girl)/.test(this.model);
  }
  /** He can be drawn, and the shirt lies over his legs if he sits so. */
  get whole() {
    return !!this.rig?.shown && (!this.crossed || this.rig.laid);
  }
  /** His long shirt lies over his legs as soon as he sits, and hangs again when he gets up. */
  private fold(r: Rig, dt: number, D: number) {
    const on = this.crossed,
      unseen = this.c.g.ui.black,
      ready = on && !r.laid && D < 28 && r.sewShirt();
    this.crossT = on && this.sinkT <= 0 ? this.crossT + dt : 0;
    if (r.laid ? !on : ready && (unseen || this.crossT > 0.4)) r.spread(on);
  }
  private manner: Manner | null = null;
  private holdW = 0;
  private idleT = 8 + Math.random() * 25;
  private nodT = 0;
  /** Takes the word in a talk: his own way of speaking, or listening with a nod now and then. */
  speak(on: boolean) {
    const m = this.manner;
    if (!m || this.sat || this.act || this.carry) return;
    void this.play(on ? pickOne(m.talk) : m.listen, { loop: true, speed: 0.92 + Math.random() * 0.16, from: on ? Math.random() * 2 : Math.random() * 5 });
    this.nodT = 1.2 + Math.random() * 2;
  }
  /** One small sign of having heard. */
  /** Boy or girl. */ readonly child: boolean;
  get girl() {
    return this.child && this.model !== 'boy';
  }
  smile(s = 2.5) {
    this.smiles = s;
  }
  agree(laugh = false) {
    const m = this.manner;
    if (!m || !this.rig || this.act || this.carry || this.down || this.camD > 40) return;
    void this.rig.play(laugh && !this.sat ? m.laugh : pickOne(m.nod), {
      upper: true,
      loop: false,
      fade: 0.35,
      fadeOut: 0.45,
      ...(laugh ? { from: 0.4, to: 4 } : {}),
    });
  }
  listening(dt: number) {
    if ((this.nodT -= dt) < 0) {
      this.nodT = 3 + Math.random() * 6;
      this.agree();
    }
  }
  /** Hands behind the back or folded in front; small habits while waiting. */
  private habits(r: Rig, dt: number, scared: boolean) {
    const m = this.manner!;
    const free =
      !this.busy &&
      !this.act &&
      !this.carry &&
      !this.held &&
      !this.hostile &&
      !scared &&
      !this.sat &&
      this.downT <= 0 &&
      this.stun <= 0 &&
      this.heart <= 0 &&
      this.hw <= 0 &&
      !r.playing();
    if (free && this.ambient && this.speed < 0.2 && this.camD < 30 && (this.idleT -= dt) < 0) {
      this.idleT = 18 + Math.random() * 40;
      if (!m.hands) void r.play(pickOne(['scratch', 'dust_off', 'shrug']), { upper: true, loop: false, fade: 0.4, fadeOut: 0.5 });
    }
    /* who eats or works sits cross-legged */ if (/[cd]/.test(r.sits) && this.sat && (this.act || this.held)) {
      r.sits = '';
      if (this.loopC) void r.play(this.loopC[0], { ...this.loopC[1], fade: 0.6 });
    }
    if (!m.hands || (this.story && !this.ambient && !this.poised)) return;
    const on = free && (m.hands === 1 ? this.speed < 1.6 : this.speed < 0.25);
    this.holdW = Math.max(0, Math.min(1, this.holdW + (on ? dt * 1.4 : -dt * 2.6)));
    if (this.holdW <= 0) {
      if (this.held2) {
        r.palms[0].w = r.palms[1].w = 0;
        r.palms[0].elbow = r.palms[1].elbow = undefined;
        this.held2 = false;
      }
      return;
    }
    if (this.act || this.hw > 0) return;
    this.held2 = true;
    const w = this.holdW * this.holdW * (3 - 2 * this.holdW);
    r.local('Pelvis', _v);
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      if (m.hands === 1) {
        o.p.set(_v.x + x * 0.025, _v.y + 0.0 + (i ? 0.03 : 0), _v.z - 0.17 - (i ? 0.03 : 0));
        o.f.set(-x * 0.86, -0.5, 0).normalize();
        o.n.set(0, 0, i ? 1 : -1);
      } else if (m.hands === 3) {
        o.p.set(_v.x + x * 0.175, _v.y + 0.075, _v.z + 0.035);
        o.f.set(-x * 0.25, -0.6, 0.75).normalize();
        o.n.set(-x, 0, 0);
      } else if (m.hands === 4) {
        o.p.set(_v.x - x * (i ? 0.12 : 0.1), _v.y + (i ? 0.34 : 0.3), _v.z + (i ? 0.185 : 0.16));
        o.f.set(-x * 0.92, 0.2, -0.25).normalize();
        o.n.set(0, 0, -1);
      } else if (m.hands === 5) {
        o.p.set(_v.x + x * 0.075, _v.y + 0.25, _v.z + 0.15);
        o.f.set(-x * 0.15, -0.95, 0.2).normalize();
        o.n.set(0, 0, -1);
      } else {
        o.p.set(_v.x + x * 0.03, _v.y + 0.07 + (i ? 0.012 : 0), _v.z + 0.135 + (i ? 0.03 : 0));
        o.f.set(-x * 0.88, -0.45, 0.1).normalize();
        o.n.set(0, 0, -1);
      }
      o.dir = 1;
      o.grip = 0.35;
      o.w = w;
      o.elbow = m.hands > 2 ? ELBOW2[m.hands - 3][i] : ELBOW[m.hands === 1 ? i : i + 2];
    }
  }
  private held2 = false;
  /** somebody of the story with a way of standing of his own (people.ts) */ private poised = false;
  /** what he is known by follows his bones */ worn: ((r: Rig) => void) | null = null;
  private heart = 0;
  private hw = 0;
  // Where he looks: a stranger gets a glance, not a stare.
  private gazeT = 0;
  private gazing = false;
  private met = false;
  private notices(P: THREE.Vector3, dt: number) {
    const dx = P.x - this.position.x,
      dz = P.z - this.position.z,
      d = Math.hypot(dx, dz),
      ahead = Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) < 1.5;
    if (d > 9) {
      this.gazing = false;
      this.gazeT = Math.min(this.gazeT, 0.6);
      if (d > 25) this.met = false;
      return false;
    }
    const pv = this.c.g.player.velocity,
      fast = typeof pv?.x === 'number' && Math.hypot(pv.x, pv.z) > 4.5;
    this.gazeT -= dt;
    if (fast && ahead && !this.gazing) this.gazeT = Math.min(this.gazeT, 0.25);
    if (this.gazeT < 0) {
      this.gazing = !this.gazing && ahead;
      const boy = this.model === 'boy';
      this.gazeT = this.gazing ? (boy ? 2.5 : 1) + Math.random() * (boy ? 4 : 1.6) : 2.5 + Math.random() * (this.model.startsWith('woman') ? 9 : 6);
      if (this.gazing && !this.met && d < 4.5 && this.ambient && this.rig) {
        this.met = true;
        if (!this.busy && !this.carry && !this.act && Math.random() < 0.5) {
          if (this.speed < 0.3 && this.model !== 'boy' && Math.random() < 0.45) this.greet(1.3);
          else {
            this.agree();
            senses.hail?.(this, 0.5);
          }
          this.smiles = 2.5;
        }
      }
    }
    return this.gazing;
  }
  private smiles = 0;
  /** A fight or a crash close by: a start, a look, and then he runs, each at his own moment. A few men stay to watch from further off. */
  alarm(p: THREE.Vector3) {
    if (this.fleeT > 0 || this.scareT > 0 || this.down) return;
    const d = Math.hypot(p.x - this.position.x, p.z - this.position.z);
    this.heed(p.clone(), 3 + this.seed * 3);
    this.scareP = p.clone();
    this.scareT = 0.12 + d * 0.035 + this.seed * 0.45;
    this.brave = this.seed > 0.72 && d > 6 && !/^(woman|boy|elder)/.test(this.model);
    if (d < 9 && !this.sat && !this.act && !this.carry) void this.rig?.play('hit', { upper: true, speed: 1.3, fade: 0.08, fadeOut: 0.35 });
    {
      const sn = Math.sin(this.yaw),
        cs = Math.cos(this.yaw),
        x = p.x - this.position.x,
        z = p.z - this.position.z;
      this.rig?.vital.startle(x * cs - z * sn, x * sn + z * cs, d < 9 ? 1 : 0.6);
    }
  }
  /** Shots or a blast: away from it. Whoever is close may duck first with his hands over his head; children run at once. People of the story stay at their place and duck there, if they have nothing to do. */
  dread(p: THREE.Vector3, near: boolean) {
    if (this.down || this.downT > 0 || this.hostile || this.foe || this.taken || this.aboard || this.ride) return;
    if (this.story) {
      if (!this.busy && !this.sat && !this.act && !this.goal && !this.lead && !this.brain) this.duckT = 2.5 + this.seed * 2;
      return;
    }
    if (this.fleeT > 0) {
      this.fleeT = Math.max(this.fleeT, 3);
      return;
    }
    if (this.duckT > 0 || this.scareT > 0) return;
    const old = this.model === 'elder_man',
      child = this.child;
    this.scareP = p.clone();
    this.brave = false;
    this.scareT = 0.1 + this.seed * 0.45;
    this.ducks = near && !child && (old || this.seed < 0.45) ? 1.4 + this.seed * 2 + (old ? 1.5 : 0) : 0;
  }
  private ducks = 0;
  private duckT = 0;
  private low = 0;
  private duck(r: Rig, dt: number) {
    this.low += ((this.duckT > 0 && !this.sat ? 1 : 0) - this.low) * (1 - Math.exp(-9 * dt));
    if (this.low < 0.004) this.low = 0;
    r.crouch = this.low;
    if (this.carry || this.held || this.act) return;
    const w = this.low;
    r.local('Spine2', _w);
    r.local('Head', _v);
    _w.subVectors(_v, _w).normalize();
    _v.addScaledVector(_w, 0.13); /* the crown, wherever the head points */
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      o.p.set(_v.x + x * 0.085, _v.y + 0.035, _v.z);
      o.f.set(-x * 0.6, 0.45, -0.6).normalize();
      o.n.set(-x * 0.6, -0.65, -0.45).normalize();
      o.dir = 1;
      o.grip = 0.2;
      o.w = w;
      o.elbow = w ? DUCK[i] : undefined;
    }
    r.bend = 0.22 * w;
  }
  private scareT = 0;
  private scareP = new THREE.Vector3();
  private brave = false;
  /** Greets with the right hand on the heart and a small bow. */
  greet(t = 1.9) {
    if (this.act || this.carry || this.hostile || this.down) return;
    this.heart = t;
    senses.hail?.(this, 1);
  }
  private salute(r: Rig, dt: number) {
    this.heart -= dt;
    const on = this.heart > 0 && !this.act;
    this.hw = Math.max(0, Math.min(1, this.hw + (on ? dt * 3 : -dt * 2.4)));
    const w = this.hw * this.hw * (3 - 2 * this.hw),
      o = r.palms[1];
    r.local('Spine2', _v);
    o.p.set(_v.x + 0.02, _v.y + 0.03, _v.z + 0.17);
    o.f.set(0.9, 0.42, 0.05).normalize();
    o.n.set(0, 0, -1);
    o.dir = 1;
    o.grip = 0.12;
    o.w = w;
    r.bend = 0.13 * w;
  }
  walkTo(x: number, z: number, o: { run?: boolean; stop?: number } = {}) {
    this.interrupt();
    this.err = null;
    if (this.down || this.gone) return Promise.resolve(false);
    if (this.busy) this.play(null);
    this.lead = null;
    return new Promise<boolean>((done) => {
      this.goal = { x, z, run: !!o.run, stop: o.stop ?? 0.35, done, tries: 0, ghost: 0 };
      this.path = this.c.nav.path(this.position.x, this.position.z, x, z, this.position.y, this);
      this.stuck = 0;
    });
  }
  private interrupt() {
    const g = this.goal;
    this.goal = null;
    this.path = [];
    g?.done(false);
  }
  follow(t: THREE.Vector3 | null, dist = 2.2) {
    this.interrupt();
    this.lead = t;
    this.leadD = dist;
    this.leadPath = [];
    if (t && this.busy) this.play(null);
  }
  faceTo(p: THREE.Vector3 | null) {
    this.face = p;
  }
  setHostile(on: boolean, o: { damage?: number; reach?: number; aggro?: number } = {}) {
    this.hostile = on && !this.down && !this.child;
    Object.assign(this.o, Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)));
    this.mode = 'idle';
    this.alert = false;
    this.cool = 0.6 + Math.random();
    if (on) {
      this.interrupt();
      this.lead = null;
    } else {
      this.freeTurn();
      this.guard(false);
    }
  }
  flee(from: THREE.Vector3) {
    if (this.down || this.downT > 0) return;
    this.interrupt();
    this.err = null;
    this.lead = null;
    if (this.busy) this.play(null);
    this.fleeT = 6 + Math.random() * 5;
    const a = Math.atan2(this.position.x - from.x, this.position.z - from.z) + (Math.random() - 0.5) * 0.9;
    this.fx = Math.sin(a);
    this.fz = Math.cos(a);
  }
  get fleeing() {
    return this.fleeT > 0;
  }
  /** No harm to children, nor to anybody on holy ground: every blow, shot, blast, car, fall and grip passes here, and for them it ends here. New kinds of harm must ask this first. He only runs away. */
  private safe(from?: THREE.Vector3) {
    const kept = this.child || holy(this.c.g, this.position);
    if (kept && from && !this.story && !this.ride && !this.aboard && this.fleeT <= 0) this.flee(from);
    return kept;
  }
  private blessed = false;
  /** A child, or he stands on holy ground, as of a moment ago. */ get kept() {
    return this.child || this.blessed;
  }
  hit(dmg: number, from: THREE.Vector3) {
    if (this.safe(from)) return;
    const v = carAt(this.c.g, from);
    if (v) this.crushed(v, dmg);
    else this.struck(dmg, from, dmg >= 20);
  }
  /** Friends of the story can be shoved but not beaten. */
  private get spared() {
    return this.story && !this.hostile && !this.foe && !this.model.startsWith('looter');
  }
  /** An enemy who thinks for himself instead of using his fists, see game/sangar. */ foe = false;
  /** a man with a gun turns and stops as fast as one who fights: combat/soldier.ts */ armed = false;
  private get sharp() {
    return this.hostile || this.armed;
  }
  /** Somebody has an arm round his neck. */ get caught() {
    return !!this.taken;
  }
  remove() {
    if (this.gone) return;
    this.ride?.end(false);
    this.interrupt();
    this.freeTurn();
    this.gone = true;
    Person.striding.delete(this);
    this.held?.o.removeFromParent();
    this.rig?.dispose();
    this.root.removeFromParent();
    const l = this.c.people,
      i = l.indexOf(this);
    if (i >= 0) l.splice(i, 1);
  }

  // ---- being hit ----
  get floored() {
    return this.down || this.downT > 0;
  }
  /** hit so hard that his arms drop */ private numb = false;
  stagger(s: number) {
    if (this.safe()) return;
    this.freeTurn();
    this.guard(false);
    this.stun = Math.max(this.stun, s);
    this.numb = this.stun > 0.8;
    this.mode = 'circle';
    this.cool = 0.8;
    this.rig?.play('hit', { upper: true, to: 0.32, soft: 0.11, fade: s > 0.8 ? 0.13 : 0.08, fadeOut: 0.25, speed: s > 0.8 ? 0.6 : 1 });
  }
  /** Pushed along the ground: metres a second that die away. A kick, a shove (fight/close.ts). */ shove(x: number, z: number) {
    if (this.safe()) return;
    this.kx += x;
    this.kz += z;
    const v = Math.hypot(this.kx, this.kz);
    if (this.rig && v > 0.8) aj.react?.(this, this.rig, 'shove', _v.set(this.kx, 0, this.kz), v);
  }
  /** The body gives way to a blow that comes from there. */
  private sway(from: THREE.Vector3, power: number, by: 'kick' | 1 | -1 | 0) {
    const dx = this.position.x - from.x,
      dz = this.position.z - from.z,
      l = Math.hypot(dx, dz) || 1,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    this.rig?.jolt.hit((dx * c - dz * s) / l, (dx * s + dz * c) / l, power, by === 'kick' ? 'body' : 'head', by === 'kick' ? 0 : by);
  }
  private turnTo: number | null = null;
  private thud = 0;
  struck(dmg: number, from: THREE.Vector3, heavy: boolean, crime = false, by: 'kick' | 1 | -1 = 1) {
    if (this.down || this.gone || this.safe(from)) return;
    if (this.ride?.inside) return this.shot(dmg);
    const g = this.c.g,
      dx = this.position.x - from.x,
      dz = this.position.z - from.z,
      l = Math.hypot(dx, dz) || 1;
    const away = (v: number) => {
      this.kx += (dx / l) * v;
      this.kz += (dz / l) * v;
    };
    if (this.hostile && !heavy && this.downT <= 0 && this.stun <= 0 && (this.mode === 'circle' || this.mode === 'chase') && Math.random() < 0.22) {
      this.rig?.play('block', { upper: true, soft: 0.09, fade: 0.05 });
      this.sway(from, 0.4, 0);
      setTimeout(() => {
        this.rig?.stop(true, 0.2);
        this.stance = false;
      }, 420);
      away(0.8);
      dmg *= 0.2;
      this.health = Math.max(1, this.health - dmg);
      g.emit('npc:hit', { npc: this, pos: this.position.clone(), blocked: true });
      return;
    }
    const spared = this.spared;
    if (!spared) this.health -= dmg;
    this.alert = true;
    if (g.time - this.struckT > 2.5) this.struckN = 0;
    this.struckT = g.time;
    this.struckN++;
    this.interrupt();
    if (this.busy && !this.sat) this.play(null);
    g.emit('npc:hit', { npc: this, pos: this.position.clone() });
    if (crime && !spared) g.emit('crime', { kind: 'assault', heat: 0.5 });
    this.c.panic(this.position, 16, this);
    if (this.health <= 0) {
      this.sway(from, 1.3, by);
      this.fall(from, heavy ? 3.4 : 2.4, true, heavy ? 0.45 : 0.42);
      return;
    }
    if (heavy && !spared && (this.struckN > 1 || Math.random() < 0.45)) {
      this.sway(from, 1.2, by);
      this.fall(from, 3.4, false, 0.45);
      return;
    }
    away(heavy ? 3 : 1.7);
    this.sway(from, heavy ? 1.15 : 0.9, by);
    this.turnTo = Math.atan2(-dx, -dz);
    this.stagger(heavy ? 0.62 : 0.4);
    this.busy = this.sat = false;
    if (!this.hostile && !this.story) setTimeout(() => this.flee(from), 420);
  }
  /** On his back, away from there. `at`: where the clip begins, further on for a harder blow. */
  fall(from: THREE.Vector3, v: number, forGood: boolean, at = 0.3) {
    if (this.safe(from)) return;
    this.freeTurn();
    this.guard(false);
    const dx = this.position.x - from.x,
      dz = this.position.z - from.z,
      l = Math.hypot(dx, dz) || 1;
    this.limp = Person.falls?.(this, from, v, forGood) ?? null;
    if (!this.limp) {
      this.turnTo = Math.atan2(-dx, -dz);
      this.kx += (dx / l) * v;
      this.kz += (dz / l) * v;
      this.rig?.stop(true, 0.15);
      this.rig?.play('knockdown', { hold: true, fade: 0.12, soft: 0.2, from: at, speed: 1.15 });
      this.thud = (0.86 - at) / 1.15;
    }
    this.busy = this.sat = false;
    const d = ((this.rig?.lib.get('knockdown').dur ?? 1.4) - at) / 1.15;
    this.downT = d + (forGood ? 1e9 : 0.6 + Math.random() * 0.6);
    this.fleeT = 0;
    this.interrupt();
    this.lead = null;
    if (forGood) {
      this.health = 0;
      this.down = true;
      this.hostile = false;
      this.c.g.emit('npc:down', { npc: this });
      if (this.ambient) this.downT = d + 9;
    }
  }
  /** Somebody helps him up from where he lies: he comes round with this much of his strength. */
  rise(health = 0.5) {
    if (this.gone || this.downT <= 0) return;
    this.health = this.max * health;
    this.downT = 1e-4;
  }
  /** Back on his feet after a fall by his own weight. */
  stood(p: THREE.Vector3, yaw: number) {
    this.limp = null;
    this.down = false;
    this.downT = 0;
    if (this.health <= 0) this.health = this.max * 0.4;
    const busy = this.loopC;
    this.stands(p, yaw);
    this.loopC = busy;
    this.stun = 0.2;
    if (this.ambient) this.flee(this.c.g.player.position);
  }
  // ---- in a car: ride.ts ----
  /** On his way into a car, in it or on his way out. */ ride: Ride | null = null;
  get seated(): Vehicle | null {
    return this.ride?.inside ? this.ride.car : null;
  }
  get scene() {
    return this.c.g.scene;
  }
  get vehicles() {
    return this.c.g.vehicles;
  }
  floorAt(p: THREE.Vector3) {
    return this.c.g.world.floorAt(p.x, p.z, p.y + 0.6);
  }
  /** Walks to his door and gets in; true once he sits. Seats: 0 at the wheel, 1 beside him, 2 behind him, 3 behind the one beside him. `now`: he sits there already. */
  getIn(v: Vehicle, seat = 1, o: { run?: boolean; now?: boolean } = {}): Promise<boolean> {
    if (this.down || this.gone) return Promise.resolve(false);
    this.ride?.end(false);
    const r = Ride.to(this, v, seat, o.run);
    if (!r) return Promise.resolve(false);
    this.interrupt();
    this.err = null;
    this.lead = null;
    if (this.busy) this.play(null);
    this.ride = r;
    if (o.now) r.jump();
    return r.sits;
  }
  /** Gets out by his door as soon as the car stands. */ getOut() {
    return this.ride?.out() ?? Promise.resolve();
  }
  /** Put down here, at rest. */ stands(p: THREE.Vector3, yaw: number) {
    this.position.copy(p);
    this.gy = p.y;
    this.yaw = yaw;
    this.vx = this.vz = this.kx = this.kz = this.vy = this.speed = 0;
    this.sat = this.busy = false;
    this.loopC = null;
    this.rig?.stop(undefined, 0.3);
  }
  private peek = 0;
  private peekT = 0;
  /** What his hands do while he sits in a car. */ hands: ((r: Rig, dt: number) => void) | null = null;
  /** Hit in his seat: there he stays. */ private shot(dmg: number) {
    const g = this.c.g;
    if (!this.spared) this.health -= dmg;
    this.rig?.jolt.hit(0, 1, 0.6, 'head', 0);
    g.emit('npc:hit', { npc: this, pos: this.position.clone() });
    if (this.health <= 0) {
      this.health = 0;
      this.down = true;
      this.hostile = false;
      g.emit('npc:down', { npc: this });
    }
  }
  /** In a car head, mouth and eyes are all that is his own: he looks where they drive, now and then out of his window or at whoever sits beside him. */
  private rides(dt: number) {
    const r = this.rig!,
      g = this.c.g,
      D = this.camD,
      e = (k: number) => 1 - Math.exp(-k * dt);
    r.setLod(D > 165 ? 2 : D > 19 && r.low.length > 0 ? 1 : 0);
    r.setNear(D < 7);
    r.cast(D < 24);
    if (r.lod === 2) return;
    const q = this.ride!,
      side = (q.car as unknown as { spec: { seat: number[] } }).spec.seat[0] * (q.seat & 1 ? -1 : 1) > 0 ? 1 : -1;
    if ((this.peekT -= dt) < 0) {
      const k = Math.random();
      this.peekT = 1.5 + Math.random() * 4;
      this.peek = k < 0.5 ? 0 : k < 0.8 ? side * (0.5 + Math.random() * 0.6) : -side * 0.8;
    }
    let y = g.time < this.talkT ? -side * 0.7 : this.peek,
      p = 0;
    if (this.look && q.stage === 'sit') {
      _v.copy(this.look).sub(this.position);
      y = Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(_v.x, _v.z) - this.yaw)));
      p = Math.atan2(_v.y - 0.6, Math.hypot(_v.x, _v.z));
    }
    if (q.stage !== 'sit') y = 0;
    if (this.down) {
      y = side * 0.5;
      p = -0.4;
      r.bend = 0.35;
      r.roll = side * -0.2;
    }
    this.lookYw += (y - this.lookYw) * e(3.5);
    this.lookP += (Math.max(-0.4, Math.min(0.4, p)) - this.lookP) * e(3.5);
    r.lookYaw = this.lookYw;
    r.lookPitch = this.lookP;
    r.eyeYaw = Math.max(-0.4, Math.min(0.4, y - this.lookYw));
    r.talk += ((g.time < this.talkT ? 1 : 0) - r.talk) * e(8);
    r.speed = r.legYaw = r.carry = r.fight = 0;
    r.ikOn = 0;
    if (q.stage === 'sit' && !this.down) this.hands?.(r, dt);
    r.update(dt);
  }
  /** Somebody has an arm round his neck: hold.ts moves him. */ private taken: Hold | null = null;
  /** From now on he can do nothing but be let down. */
  seize(h: Hold) {
    if (this.safe()) return;
    this.interrupt();
    this.err = null;
    this.lead = null;
    this.guard(false);
    this.stance = this.busy = this.sat = false;
    this.taken = h;
  }
  /** Let go before it was over: he comes round. */ unhand() {
    if (!this.taken) return;
    this.limp?.end();
    this.limp = null;
    this.taken.release();
    this.taken = null;
    this.position.copy(this.root.position);
    this.rig?.stop(undefined, 0.5);
    this.stagger(1);
  }
  /** He lies there for good; the body already does. */
  private laid(h: Hold) {
    this.taken = null;
    h.release();
    this.position.copy(this.root.position);
    this.gy = this.position.y;
    this.vx = this.vz = this.kx = this.kz = this.speed = 0;
    this.health = 0;
    this.down = true;
    this.hostile = false;
    this.downT = this.ambient ? 9 : 1e9;
    this.c.g.emit('npc:down', { npc: this });
  }
  private crushed(v: Vehicle, dmg: number) {
    if (this.down || this.gone || this.downT > 0) return;
    const l = velOf(v),
      sp = Math.hypot(l.x, l.z);
    const x = l.x,
      z = l.z,
      g = this.c.g;
    if (!this.spared) this.health -= dmg;
    g.emit('npc:hit', { npc: this, pos: this.position.clone() });
    _w.set(this.position.x - x, 0, this.position.z - z);
    this.fall(_w, 0.1, this.health <= 0);
    const q = rel(v, this.position.x, this.position.z),
      s = Math.sign(q.l) || this.side;
    this.wallD = 9;
    /* thrown ahead and off to the nearer side, or the car drives on through him */ this.kx = x * 1.1 + Math.cos(v.yaw) * s * 2.8;
    this.kz = z * 1.1 - Math.sin(v.yaw) * s * 2.8;
    this.vy = Math.min(4.2, 1 + sp * 0.2);
    this.c.panic(this.position, 22, this);
  }
  /** Lying, falling or a child: out of the way of the car's body, on the side where he already is. A child is out before it comes. */
  private clearOf(dt: number) {
    for (const v of this.c.movers) {
      const p = this.position,
        q = rel(v, p.x, p.z),
        o = q.hw + 0.4 - Math.abs(q.l),
        soon = this.kept && q.f * v.speed > 0 ? Math.abs(v.speed) * 0.25 : 0;
      if (o <= 0 || Math.abs(q.f) > q.hl + 0.4 + soon || Math.abs(v.position.y - p.y) > 2.2 || (soon && this.shielded(v))) continue;
      const s = (this.kept && this.wayOut(v, q)) || Math.sign(q.l) || this.side,
        k = Math.min(o, 7 * dt),
        x = Math.cos(v.yaw) * s,
        z = -Math.sin(v.yaw) * s;
      if (!this.ray(Math.atan2(x, z), 0.35 + k)) {
        p.x += x * k;
        p.z += z * k;
      }
    }
  }

  // ---- small reactions: a horn, a shoulder in the way
  /** Turns the head to a point for a moment. */
  heed(p: THREE.Vector3, t: number) {
    this.heedP = p;
    this.heedT = Math.max(this.heedT, t);
  }
  /** Seated, at work behind a stall, held by a scene: only the head turns. */
  private get rooted() {
    return (
      this.sat ||
      this.story ||
      this.hostile ||
      !!this.act ||
      !!this.brain ||
      !!this.goal ||
      !!this.lead ||
      this.floor !== null ||
      this.fleeT > 0 ||
      this.hop > 0 ||
      this.downT > 0 ||
      this.stun > 0
    );
  }
  /** Goes a few steps aside, waits, and returns when he has a place of his own. */
  private aside2(x: number, z: number, s: number, hold: number, car: Vehicle | null) {
    const o = this.err,
      clip = o ? o.clip : this.loopC,
      hx = o?.hx ?? this.position.x,
      hz = o?.hz ?? this.position.z,
      yaw = o?.yaw ?? this.yaw;
    if (this.busy && !this.carry) this.play(null);
    this.stuck = 0;
    this.err = { x, z, s, hold, t: 0, go: true, hx, hz, yaw, clip, car };
  }
  /** Strolls back to his place and takes up what he was doing. */
  goBack(x: number, z: number) {
    if (this.err || this.rooted) return;
    this.aside2(this.position.x, this.position.z, 1, 0, null);
    this.err!.hx = x;
    this.err!.hz = z;
  }
  private errand(dt: number) {
    const e = this.err!,
      p = this.position;
    e.t += dt;
    if (e.go) {
      this.tx = e.x;
      this.tz = e.z;
      this.ts = e.s;
      if (Math.hypot(e.x - p.x, e.z - p.z) < 0.15 || e.t > 4 || this.stuck > 0.5) {
        e.go = false;
        e.t = 0;
      }
      return;
    }
    if (e.t < e.hold) {
      if (this.heedP) this.wantYaw = Math.atan2(this.heedP.x - p.x, this.heedP.z - p.z);
      return;
    }
    if (!this.stays) {
      this.err = null;
      return;
    }
    const d = Math.hypot(e.hx - p.x, e.hz - p.z),
      P = this.c.g.player.position;
    if (d > 0.15 && e.t < 30 && this.stuck < 2) {
      const q = e.car && rel(e.car, e.hx, e.hz);
      if (Math.hypot(P.x - e.hx, P.z - e.hz) < 1 || (q && Math.abs(q.l) < q.hw + 0.7 && q.f > -q.hl - 1 && q.f < 14)) return;
      this.tx = e.hx;
      this.tz = e.hz;
      this.ts = Math.min(1.1, 0.35 + d * 2);
      return;
    }
    if (Math.abs(wrap(e.yaw - this.yaw)) > 0.12 && e.t < 32) {
      this.wantYaw = e.yaw;
      return;
    }
    const c = e.clip;
    this.err = null;
    if (c) void this.play(...c);
  }
  /** The hero's shoulder. True when it is a new bump. */
  private bumped() {
    const g = this.c.g,
      P = g.player,
      p = this.position;
    this.heed(P.position, 2.6);
    if (!this.ambient || g.time - this.bumpAt < 1.2) return false;
    const fresh = g.time - this.bumpAt > 4;
    this.bumpAt = g.time;
    const legs =
      !!this.rig && fresh && !this.act && !this.safe() && !!aj.react?.(this, this.rig, 'bump', _v.subVectors(p, P.position).setY(0), Math.hypot(P.velocity.x, P.velocity.z));
    if (!this.carry && !this.act && fresh && !legs) this.rig?.play('hit', { upper: true, speed: 1.15, fade: 0.12, fadeOut: 0.35 });
    if (this.rooted) return fresh;
    // One step sideways out of his way, a little back.
    const y = (P as unknown as { yaw: number }).yaw,
      lx = Math.cos(y),
      lz = -Math.sin(y),
      dx = p.x - P.position.x,
      dz = p.z - P.position.z,
      l = Math.hypot(dx, dz) || 1,
      s = Math.sign(dx * lx + dz * lz) || this.side;
    for (const [k, b] of [
      [s, 0.35],
      [-s, 0.35],
      [0, 0.7],
    ]) {
      const x = p.x + lx * k * 0.7 + (dx / l) * b,
        z = p.z + lz * k * 0.7 + (dz / l) * b;
      if (!this.c.free(p, x, z) || this.ray(Math.atan2(x - p.x, z - p.z), 0.95)) continue;
      this.aside2(x, z, 1.7, this.stays ? 1.6 : 0.5, null);
      break;
    }
    return fresh;
  }
  /** The hero comes straight at him: a step to the side before they touch. Who walks bends his way, who stands goes back to his place afterwards. */
  private makeWay() {
    const P = this.c.g.player,
      p = this.position,
      v = P.velocity,
      dx = p.x - P.position.x,
      dz = p.z - P.position.z,
      d = Math.hypot(dx, dz),
      sp = Math.hypot(v.x, v.z);
    if (
      d > 5 ||
      d < 0.3 ||
      sp < 0.8 ||
      P.state !== 'foot' ||
      !this.ambient ||
      this.hostile ||
      this.rooted ||
      this.err?.go ||
      Math.abs(P.position.y - p.y) > 1.2
    )
      return;
    const fx = v.x / sp,
      fz = v.z / sp,
      l = dx * fz - dz * fx,
      walks = this.ts > 0.2;
    if (dx * fx + dz * fz < 0 || Math.abs(l) > 0.62 || d > (walks ? 1.4 : 0.8) + 0.5 * sp) return;
    const s = Math.abs(l) > 0.12 ? Math.sign(l) : this.side;
    for (const k of [s, -s]) {
      const w = 0.85 - k * l,
        x = p.x + fz * k * w,
        z = p.z - fx * k * w;
      if (!this.c.free(p, x, z) || this.ray(Math.atan2(x - p.x, z - p.z), w + 0.3)) continue;
      this.side = k;
      if (walks) {
        const n = Math.hypot(this.tx - p.x, this.tz - p.z) || 1;
        this.tx = x + ((this.tx - p.x) / n) * 0.9;
        this.tz = z + ((this.tz - p.z) / n) * 0.9;
        this.ts = Math.max(this.ts, 1.35);
      } else {
        this.heed(P.position, 1.6);
        this.aside2(x, z, 1.7, this.stays ? 1.6 : 0.5, null);
      }
      return;
    }
  }
  get walking() {
    return !!this.goal;
  }
  /** The nearest place beside the road; null: he is there already, or there is none. */
  roadside(v: Vehicle): [number, number] | null {
    const p = this.position;
    if (this.c.free(p, p.x, p.z, true)) return null;
    const x = Math.cos(v.yaw),
      z = -Math.sin(v.yaw);
    for (let e = 0.6; e < 12; e += 0.6)
      for (const k of [this.side, -this.side]) if (this.c.free(p, p.x + x * e * k, p.z + z * e * k, true)) return [p.x + x * e * k, p.z + z * e * k];
    return null;
  }
  /** A horn: look round, and off the road when he stands before the car. */
  hear(v: Vehicle) {
    if (this.story || this.hostile || this.down || this.downT > 0 || this.fleeT > 0) return;
    const p = this.position,
      q = rel(v, p.x, p.z),
      d = Math.hypot(q.f, q.l);
    if (d > 16 || q.f < -1.5 || Math.abs(v.position.y - p.y) > 3) return;
    this.heed(v.position, 2.2 + this.seed * 1.4);
    if (this.rooted || q.f < 0 || q.f > 14 || Math.abs(q.l) > q.hw + 0.8) return;
    const x = Math.cos(v.yaw),
      z = -Math.sin(v.yaw),
      s = Math.abs(q.l) < 0.15 ? this.side : Math.sign(q.l);
    let spare: [number, number] | null = null;
    for (let e = q.hw + 1.1; e < 9; e += 0.6)
      for (const k of [s, -s]) {
        const o = k * e - q.l,
          X = p.x + x * o,
          Z = p.z + z * o;
        if (!this.c.free(p, X, Z) || (Math.abs(o) < 3 && this.ray(Math.atan2(X - p.x, Z - p.z), Math.abs(o) + 0.3))) continue;
        if (this.c.free(p, X, Z, true)) {
          this.aside2(X, Z, 2, 2.5 + this.seed, v);
          return;
        }
        spare ??= [X, Z];
      }
    if (spare) this.aside2(...spare, 2, 2.5 + this.seed, v);
  }

  // ---- thinking ----
  private freeTurn() {
    if (this.rig) this.rig.jolt.coil = 0;
    if (this.c.turn === this) {
      this.c.turn = null;
      this.c.turnT = 0.55 + Math.random() * 0.8;
    }
  }
  private guard(on: boolean) {
    if (on === this.stance) return;
    this.stance = on;
    if (on && this.rig) (this.box ??= new Boxer(this.rig)).guard(0.3);
    else this.rig?.stop(true, 0.25);
  }
  private fight(dt: number) {
    const P = this.c.g.player,
      p = P.position,
      dx = p.x - this.position.x,
      dz = p.z - this.position.z,
      d = Math.hypot(dx, dz) || 1,
      dy = Math.abs(p.y - this.position.y),
      to = Math.atan2(dx, dz);
    this.mt += dt;
    this.cool -= dt;
    this.ts = 0;
    this.strafe = false;
    this.wantYaw = null;
    if (P.state === 'dead') {
      this.guard(false);
      this.freeTurn();
      this.mode = 'idle';
      return;
    }
    if (!this.alert) {
      const low = ((P as unknown as { crouching?: boolean }).crouching ? 0.42 : 1) * (Math.abs(wrap(to - this.yaw)) > 1.5 ? 0.55 : 1);
      if (d < this.o.aggro * low && dy < 4 && (d < 3 || (this.n % 12 === 0 && this.sees(p)))) {
        this.alert = true;
        for (const q of this.c.people) if (q.hostile && !q.alert && q.position.distanceTo(this.position) < 11) q.alert = true;
      } else return;
    }
    if (this.busy) this.play(null);
    if (this.mode === 'idle') this.mode = 'chase';
    const reach = this.o.reach;
    this.look = p;
    const go = (x: number, z: number, s: number) => {
      this.tx = x;
      this.tz = z;
      this.ts = s;
    };
    if (P.state === 'vehicle') {
      this.freeTurn();
      this.guard(false);
      if (d > 5) this.hunt(p, d, 4.4, dt);
      else this.wantYaw = to;
      return;
    }
    switch (this.mode) {
      case 'chase':
        this.guard(d < 6);
        if (d < 3.6 && dy < 1.3) {
          this.mode = 'circle';
          this.mt = 0;
        } else this.hunt(p, d, d > 5 ? 4.6 : 3.2, dt);
        break;
      case 'circle': {
        this.guard(true);
        this.strafe = true;
        this.wantYaw = to;
        if (d > 5.2) {
          this.mode = 'chase';
          break;
        }
        if (this.mt > 2.2 + this.seed * 2) {
          this.mt = 0;
          if (Math.random() < 0.5) this.orbit *= -1;
        }
        const cam = this.c.g.camera.position,
          bh = wrap(Math.atan2(-dx, -dz) - Math.atan2(cam.x - p.x, cam.z - p.z)),
          hides = Math.abs(bh) < 1.05;
        if (hides) this.orbit = Math.sign(bh) || 1; // do not stand between the camera and the hero
        this.own = null;
        const R = 2.5 + this.seed * 0.7;
        const a = Math.atan2(-dx, -dz) + this.orbit * (hides ? 0.8 : 0.5),
          rr = d + (R - d) * 0.6;
        go(p.x + Math.sin(a) * rr, p.z + Math.cos(a) * rr, hides ? 2.3 : Math.abs(R - d) > 0.7 ? 1.7 : 0.95);
        if (this.wallD < 0.7) this.orbit *= -1;
        if (!hides && this.cool <= 0 && !this.c.turn && this.c.turnT <= 0 && dy < 1) {
          this.c.turn = this;
          this.mode = 'close';
          this.mt = 0;
          this.heavy = Math.random() < 0.28;
          this.clip = this.heavy ? 'kick' : Math.random() < 0.5 ? 'punch_l' : 'punch_r';
        }
        break;
      }
      case 'close':
        this.wantYaw = to;
        this.strafe = true;
        this.own ??= this.box?.can ? slow(this.clip) : null;
        if (d > Math.max(reach - 0.32, (this.own?.off ?? 0) + 0.2)) {
          go(p.x, p.z, 3.4);
          if (this.mt > 1.8) {
            this.freeTurn();
            this.mode = 'circle';
            this.cool = 0.7;
          }
        } else {
          this.mode = 'windup';
          this.mt = 0;
          this.snap = false;
          const r = this.rig;
          this.hitAt = this.heavy ? 0.62 : 0.44;
          if (r) {
            this.guard(false);
            if (this.own) this.box!.strike(this.own, 0, this.own.hit / this.hitAt, false, 0.16);
            else r.play(this.clip, { from: 0, speed: this.draw(r) / (this.hitAt - SNAP), fade: 0.14, fadeOut: 0.25 });
          }
        }
        break;
      case 'windup': {
        // he draws back slowly, which is the warning, and then strikes fast; the last tenth of a second no longer turns
        const left = this.hitAt - this.mt,
          o = this.own,
          off = o?.off ?? standOff(this.clip),
          r = this.rig,
          side = this.clip === 'punch_l' ? 1 : this.clip === 'punch_r' ? -1 : 0;
        this.wantYaw = left > 0.12 ? to : this.yaw;
        if (o && left > -dt) this.box!.pace(o, left, dt);
        const his = (P as unknown as { rig: Rig | null }).rig,
          far = o && his ? this.box!.short(o, d - off, chin(his, dx / d, dz / d, _w)) : d - off;
        if (far > 0.04 && left > 0) go(p.x, p.z, Math.min(3.6, (far / Math.max(0.06, left)) * 1.5));
        else if (o && far < -0.08 && left > 0.1) {
          /* too near for it: he makes room */ this.strafe = true;
          go(this.position.x - dx, this.position.z - dz, Math.min(1.4, (-far / left) * 1.5));
        }
        if (r) {
          r.jolt.quick = left > SNAP ? 9 : 34;
          r.jolt.coil = o ? 0 : side * (left > SNAP ? (this.heavy ? 0.6 : 0.5) : -0.12);
          if (left <= SNAP && !this.snap) {
            this.snap = true;
            if (!o) r.tempo(this.clip, (strikeTime(r, this.clip) - this.draw(r)) / Math.max(0.05, left));
            this.c.g.emit('npc:swing', { pos: this.position.clone().setY(this.position.y + 1.3) });
          }
        }
        if (left <= 1e-4) {
          this.mode = 'recover';
          this.mt = 0;
          this.spot = null;
          r?.tempo(o?.clip ?? this.clip, o ? 1.1 : 1.3);
          if (d < off + reach - 1.05 && dy < 1.2 && Math.abs(wrap(to - this.yaw)) < 0.9) {
            const mine = (P as unknown as { rig: Rig | null }).rig;
            if (side && mine) this.spot = chin(mine, dx / d, dz / d, new THREE.Vector3());
            const got = shared.receive?.(this.o.damage * (this.heavy ? 1.7 : 1), this.position, this.heavy);
            if (got === 'miss') this.spot = null;
            if (got === 'parry') {
              this.sway(p, 1.1, side ? 1 : 'kick');
              this.stagger(1.15);
              this.cool = 1.4;
              return;
            }
            if (got === 'block') {
              this.kx -= (dx / d) * 0.9;
              this.kz -= (dz / d) * 0.9;
              r?.tempo(o?.clip ?? this.clip, 1.6);
              this.sway(p, 0.35, 0);
            }
            if (got === 'hit' && r) {
              r.freeze = this.heavy ? 0.08 : 0.05;
              r.tempo(o?.clip ?? this.clip, o ? 1.2 : 1.5);
            }
          }
        }
        break;
      }
      case 'recover': {
        this.wantYaw = to;
        if (this.rig) this.rig.jolt.coil = 0;
        const o = this.own,
          back = !o || !this.rig?.playing(o.clip);
        if (!back && this.speed > 0.6 && this.mt > 0.3) this.rig!.let(o!.clip, 0.2);
        if (this.mt > 0.26 && back) this.guard(true);
        if (this.mt > 0.3) {
          this.strafe = true;
          const a = Math.atan2(-dx, -dz);
          go(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, 1.5);
        }
        if (this.mt > 0.75) {
          this.freeTurn();
          this.mode = 'circle';
          this.mt = 0;
          this.cool = 0.9 + Math.random() * 1.6;
        }
        break;
      }
    }
  }
  /** where the wrist is held after a blow that landed */ private spot: THREE.Vector3 | null = null;
  private snap = false;
  private rigHands = false;
  /** Seconds into the clip where the fist is about to leave, or the knee to come up. */
  private draw(r: Rig) {
    return Math.max(0, strikeTime(r, this.clip) - (this.clip === 'kick' ? 0.13 : 0.07));
  }
  /** The fist goes to the hero's face, not to where the clip happens to end. */
  private fist(r: Rig) {
    r.handW[0] = r.handW[1] = 0;
    const side = this.clip === 'punch_l' ? 1 : this.clip === 'punch_r' ? -1 : 0,
      wind = this.mode === 'windup';
    if (!this.hostile || !side || this.stun > 0 || this.downT > 0 || !(wind || (this.mode === 'recover' && this.spot))) return;
    const w = wind ? 1 - (this.hitAt - this.mt) / (this.own ? 0.14 : 0.07) : 1 - this.mt / (this.own ? 0.22 : 0.14);
    if (w <= 0) return;
    const i = side > 0 ? 0 : 1,
      o = r.handT[i],
      P = this.c.g.player.position,
      mine = (this.c.g.player as unknown as { rig: Rig | null }).rig;
    if (!wind) o.copy(this.spot!);
    else if (mine) {
      const dx = P.x - this.position.x,
        dz = P.z - this.position.z,
        l = Math.hypot(dx, dz) || 1;
      chin(mine, dx / l, dz / l, o);
    } else return;
    if (this.own) {
      const left = this.hitAt - this.mt,
        far = this.box!.short(this.own, Math.hypot(P.x - this.position.x, P.z - this.position.z) - this.own.off, o);
      return this.box!.meet(this.own, o, w, wind ? Math.max(0, far) * Math.min(1, left / 0.05) : 0);
    }
    const k = o.distanceTo(r.bone(i ? 'R_Hand' : 'L_Hand', _w)),
      u = Math.min(1, w);
    this.root.updateMatrixWorld();
    this.root.worldToLocal(o);
    r.handW[i] = u * u * (3 - 2 * u) * Math.max(0, Math.min(1, 2 - k / 0.4));
  }
  private sees(p: THREE.Vector3) {
    _v.set(this.position.x, this.position.y + 1.6, this.position.z);
    _w.set(p.x, p.y + 1.1, p.z).sub(_v);
    const l = _w.length();
    return !this.c.g.physics.raycast(_v, _w.divideScalar(l || 1), l, SOLID);
  }
  /** Chases a moving point, planning a route only when the straight way is shut. */ private asked: [number, number][] = [];
  private hunt(p: THREE.Vector3, d: number, s: number, dt: number) {
    this.leadT -= dt;
    if (this.leadT <= 0) {
      this.leadT = 0.9 + this.seed * 0.4;
      this.asked = d < 45 ? this.c.nav.path(this.position.x, this.position.z, p.x, p.z, this.position.y, this) : [];
      if (this.asked.length === 1 || d >= 45) this.leadPath = [];
    }
    if (this.asked.length) {
      /* until the new way is found he goes on along the old one */ this.leadPath = this.asked.length > 1 ? this.asked : [];
      this.asked = [];
    }
    while (this.leadPath.length && Math.hypot(this.leadPath[0][0] - this.position.x, this.leadPath[0][1] - this.position.z) < 0.7) this.leadPath.shift();
    const q = this.leadPath[0];
    this.tx = q ? q[0] : p.x;
    this.tz = q ? q[1] : p.z;
    this.ts = s;
  }

  update(dt: number, brain?: (dt: number) => void) {
    const c = this.c,
      g = c.g,
      pos = this.position;
    if (this.n++ % 10 === 0) this.blessed = holy(g, pos);
    this.camD = pos.distanceTo(g.camera.position);
    this.here = this.hereAt.distanceTo(pos) > 0.8 ? 0 : this.here + dt;
    this.hereAt.copy(pos);
    if (this.sinkT > 0 && (this.sinkT -= dt) <= 0) void this.rig?.play('sit_ground', { loop: true, fade: 0.5 });
    const near = this.camD < 45;
    this.stun = Math.max(0, this.stun - dt);
    this.heedT -= dt;
    if (this.rig && this.rig.freeze > 0) {
      this.rig.update(dt);
      return;
    }
    if (this.ride && this.ride.step(dt)) {
      if (this.ride) this.rides(dt);
      return;
    }
    if (this.taken && this.rig) {
      const h = this.taken;
      if (h.limp && !this.limp) this.limp = Person.falls?.(this, null, 0, true) ?? null;
      if (this.limp) {
        h.t += dt;
        this.limp.step(dt);
      } else {
        h.guard(dt);
        this.rig.setLod(0);
        this.rig.update(dt);
      }
      this.root.updateMatrixWorld(true);
      pos.copy(this.root.position);
      if (h.laid) this.laid(h);
      return;
    }
    if (this.limp?.step(dt)) return;
    if (this.aboard) {
      this.yaw = this.aboard(pos);
      this.gy = pos.y;
      this.speed = this.vx = this.vz = this.kx = this.kz = 0;
      if (this.downT > 0) this.downT -= dt;
      this.pose(dt, false);
      return;
    }
    this.ts = 0;
    this.wantYaw = null;
    this.strafe = false;
    let scared = false;
    if (this.scareT > 0 && (this.scareT -= dt) <= 0 && !this.down && this.downT <= 0) {
      if (this.brave && !this.rooted) {
        const p = this.scareP,
          a = Math.atan2(pos.x - p.x, pos.z - p.z),
          x = pos.x + Math.sin(a) * 2.5,
          z = pos.z + Math.cos(a) * 2.5;
        if (c.free(pos, x, z) && !this.ray(a, 2.7)) this.aside2(x, z, 1.9, 5 + this.seed * 4, null);
      } else if (this.ducks > 0) {
        this.interrupt();
        this.err = null;
        this.lead = null;
        if (this.busy) this.play(null);
        this.duckT = this.ducks;
        this.ducks = 0;
      } else this.flee(this.scareP);
    }
    if (this.thud > 0 && (this.thud -= dt) <= 0) {
      settle(this.rig);
      g.emit('body:fall', { pos: pos.clone() });
    }
    if (this.downT > 0) {
      this.downT -= dt;
      if (this.downT <= 0) {
        this.down = false;
        if (this.health <= 0) this.health = this.max * 0.4;
        const me = (this.token = {});
        this.stun = (this.rig?.lib.get('getup').dur ?? 1.5) / 1.15;
        this.busy = false;
        void this.rig?.play('getup', { speed: 1.15, fade: 0.15, fadeOut: 0.3 }).then(() => {
          if (this.token === me && this.ambient) this.flee(g.player.position);
        });
      }
    } else if (this.stun > 0) {
      if (this.hostile && this.alert && (this.stun < 0.2 || (!this.numb && !this.rig?.playing('hit')))) this.guard(true); /* the arms come up again before he is quite steady */
    } else {
      if (this.hop > 0) {
        this.hop -= dt;
        this.tx = pos.x + this.hx * 3;
        this.tz = pos.z + this.hz * 3;
        this.ts = 4.6;
        scared = true;
      } else if (this.fleeT > 0) {
        this.fleeT -= dt;
        this.tx = pos.x + this.fx * 6;
        this.tz = pos.z + this.fz * 6;
        this.ts = 4.7;
        scared = true;
        if (this.wallD < 1.2) {
          const a = Math.atan2(this.fx, this.fz) + this.side * 2 * dt;
          this.fx = Math.sin(a);
          this.fz = Math.cos(a);
        }
      } else if (this.duckT > 0 && !this.goal) {
        if ((this.duckT -= dt) <= 0 && !this.story) this.flee(this.scareP);
      } else if (this.hostile) this.fight(dt);
      else if (this.goal) this.travel(dt);
      else if (this.err && !this.lead) this.errand(dt);
      else if (this.lead) {
        const d = Math.hypot(this.lead.x - pos.x, this.lead.z - pos.z);
        if (d > this.leadD + (this.speed > 0.3 ? 0 : 0.8)) this.hunt(this.lead, d, d > this.leadD + 5 ? 4.4 : d > this.leadD + 1.8 ? 2.6 : 1.45, dt);
      } else if (!this.busy || this.carry) brain?.(dt);
      else brain?.(dt);
      if (this.face && (this.ts === 0 || this.strafe)) this.wantYaw = Math.atan2(this.face.x - pos.x, this.face.z - pos.z);
      if (near || this.camD < 90) this.traffic(dt);
      if (near) this.makeWay();
    }
    this.move(dt, near, scared);
    this.pose(dt, scared);
  }
  private travel(dt: number) {
    const G0 = this.goal!,
      p = this.position;
    while (this.path.length > 1 && Math.hypot(this.path[0][0] - p.x, this.path[0][1] - p.z) < 0.55) this.path.shift();
    const d = Math.hypot(G0.x - p.x, G0.z - p.z);
    const q = this.path[0] ?? [G0.x, G0.z];
    if (d < G0.stop) {
      this.goal = null;
      this.path = [];
      G0.done(true);
      return;
    }
    if (this.path.length === 1 && d > G0.stop && Math.hypot(q[0] - p.x, q[1] - p.z) < 0.4) {
      G0.tries++;
      if (G0.tries > 40) {
        G0.ghost = 1e9;
        this.path = [[G0.x, G0.z]];
      } else this.path = this.c.nav.path(p.x, p.z, G0.x, G0.z, p.y, this);
    }
    G0.ghost -= dt;
    this.tx = q[0];
    this.tz = q[1];
    this.ts = Math.min(G0.run ? 3.7 : 1.42, 0.5 + d * 2.2);
    if (this.stuck > 1.6) {
      this.stuck = 0;
      G0.tries++;
      if (G0.tries > 4) {
        G0.ghost = 2.5;
      }
      this.path = this.c.nav.path(p.x, p.z, G0.x, G0.z, p.y, this);
    }
  }
  /** The side on which he can get past this car, the nearer one first; 0: there is a wall on both. */
  private wayOut(v: Vehicle, q = rel(v, this.position.x, this.position.z)) {
    const n = Math.abs(q.l) < 0.15 ? this.side : Math.sign(q.l);
    for (const s of [n, -n]) if (!this.ray(Math.atan2(Math.cos(v.yaw) * s, -Math.sin(v.yaw) * s), q.hw + 0.7 - q.l * s)) return s;
    return 0;
  }
  penned(v: Vehicle) {
    return !this.wayOut(v) && !this.shielded(v);
  }
  /** A wall stands between him and this car: he is in a house or a yard beside the road. */
  private shielded(v: Vehicle) {
    const x = v.position.x - this.position.x,
      z = v.position.z - this.position.z,
      l = Math.hypot(x, z) - rel(v, this.position.x, this.position.z).hl;
    return l > 0 && !!this.feel(Math.atan2(x, z), l, 0.75, G.STATIC);
  }
  /** Step off the road for cars, jump when there is no time left. */
  private traffic(dt: number) {
    this.aside -= dt;
    /* beside the car he is getting into he only heeds what would touch him */ const own = this.ride?.car,
      into = !!own && own.position.distanceTo(this.position) < 5,
      w = into ? rel(own, this.position.x, this.position.z) : null,
      along = !!w && Math.abs(w.f) < w.hl + 0.2 && Math.abs(w.l) < w.hw + 1.2;
    for (const v of this.c.movers) {
      const q = rel(v, this.position.x, this.position.z),
        sp = v.speed,
        f = sp < 0 ? -q.f : q.f;
      if (f < 0 || f > (this.kept ? 70 : 26) || Math.abs(v.position.y - this.position.y) > 3) continue;
      const t = Math.max(0, f - q.hl) / Math.max(1, Math.abs(sp));
      if (t > 2.4 || Math.abs(q.l) > q.hw + (into ? 0.34 : 0.9) || (this.kept && this.shielded(v))) continue;
      const s = this.kept ? this.wayOut(v, q) : Math.abs(q.l) < 0.15 ? this.side : Math.sign(q.l),
        x = Math.cos(v.yaw) * s,
        z = -Math.sin(v.yaw) * s;
      if (!s) {
        /* walls on both sides: the car stops for him (vehicles/index.ts) and he runs on ahead of it */ if (!this.story && this.fleeT <= 0) this.flee(v.position);
        return;
      }
      if (this.kept && this.sat) this.play(null);
      if (along) this.through = 0;
      if (t < 0.75 && Math.abs(sp) > 4.5 && !along) {
        if (this.hop <= 0) {
          this.hop = 0.55;
          this.hx = x;
          this.hz = z;
          if (this.busy && !this.hostile) this.play(null);
        }
      } else if (!this.sat) {
        this.tx = this.position.x + x * 2;
        this.tz = this.position.z + z * 2;
        this.ts = Math.max(this.ts, 2);
        this.wantYaw = null;
        this.strafe = false;
      }
      return;
    }
  }
  private sx = 0;
  private sz = 0;
  private move(dt: number, near: boolean, scared: boolean) {
    const g = this.c.g,
      p = this.position;
    const still = this.busy && !scared && !this.goal && !this.lead;
    let wx = 0,
      wz = 0;
    const dx = this.tx - p.x,
      dz = this.tz - p.z,
      d = Math.hypot(dx, dz);
    if (this.ts > 0 && d > 0.05 && !(still && this.sat)) {
      wx = (dx / d) * this.ts;
      wz = (dz / d) * this.ts;
    }
    this.through = Math.max(0, this.through - dt);
    const ghost = (this.goal?.ghost ?? 0) > 0 || this.through > 0;
    const moving = wx * wx + wz * wz > 0.01;
    // whiskers: one ray ahead, two more only when it finds something
    if (near && moving && !ghost && (this.n % 5 === 0 || this.wallD < 0.8)) {
      const a = Math.atan2(wx, wz) + this.detour,
        L = 1.1 + this.ts * 0.35;
      const h = this.ray(a, L),
        P = this.c.g.player.position;
      /* who comes to strike walks up to the hero, not round him */ if (h && !((this.mode === 'close' || this.mode === 'windup') && h.dist > Math.hypot(P.x - p.x, P.z - p.z) - 0.6)) {
        this.wallD = h.dist;
        this.wallN.copy(h.normal);
        let best = 0,
          bs = 0;
        for (const o of [this.side * 0.6, -this.side * 0.6, this.side * 1.25, -this.side * 1.25, this.side * 2]) {
          const q = this.ray(Math.atan2(wx, wz) + o, L);
          const s = (q ? q.dist : L) - Math.abs(o) * 0.35;
          if (s > bs) {
            bs = s;
            best = o;
          }
        }
        this.detour = best;
        this.detourT = 0.45;
        if (best) this.side = Math.sign(best);
      } else {
        this.wallD = 9;
        if (this.detourT <= 0) this.detour = 0;
      }
    }
    this.detourT -= dt;
    if (!moving) {
      this.wallD = 9;
      this.detour = 0;
    }
    if (this.detour && moving && !ghost) {
      const s = Math.sin(this.detour),
        c = Math.cos(this.detour),
        x = wx * c + wz * s;
      wz = -wx * s + wz * c;
      wx = x;
    }
    // further off every fourth frame is enough
    if (this.camD > 60 || ghost) this.sx = this.sz = 0;
    else if (this.camD < 35 || this.n % 4 === 0) {
      this.sx = this.sz = 0;
      for (const q of this.c.people) {
        if (q === this || q.down || q.seated || (g.world.decks && Math.abs(q.position.y - p.y) > 2.5)) continue; /* one on a bridge, one below it */
        const ax = p.x - q.position.x,
          az = p.z - q.position.z,
          r2 = ax * ax + az * az;
        if (r2 > 0.8 || r2 < 1e-6) continue;
        const r = Math.sqrt(r2);
        if (moving || r < 0.5) {
          const k = (0.9 - r) * (this.hostile ? 2.4 : 1.6);
          this.sx += (ax / r) * k;
          this.sz += (az / r) * k;
          if (moving) {
            this.sx += (-az / r) * k * 0.5;
            this.sz += (ax / r) * k * 0.5;
          }
        }
      }
    }
    wx += this.sx;
    wz += this.sz;
    const k = 1 - Math.exp(-(scared || this.sharp ? 9 : Math.hypot(wx, wz) > Math.hypot(this.vx, this.vz) ? 3.4 : 5.5) * dt);
    /* nobody is at full pace with the first step */ this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;
    this.gx = wx;
    this.gz = wz;
    if (this.stun > 0 || this.downT > 0) this.vx = this.vz = 0;
    const kd = Math.exp(-(p.y > this.gy + 0.1 ? 1 : 5.5) * dt);
    this.kx *= kd;
    this.kz *= kd;
    let mx = this.vx + this.kx,
      mz = this.vz + this.kz;
    if (this.wallD < 0.45 && !ghost) {
      const n = this.wallN,
        o = mx * n.x + mz * n.z;
      if (o < 0) {
        mx -= n.x * o;
        mz -= n.z * o;
      }
    }
    if (near && Math.abs(this.kx) + Math.abs(this.kz) > 1) {
      const h = this.ray(Math.atan2(this.kx, this.kz), 0.6);
      if (h) this.kx = this.kz = 0;
    }
    p.x += mx * dt;
    p.z += mz * dt;
    if ((this.downT > 0 || this.kept) && this.camD < 90) this.clearOf(dt);
    const v = Math.hypot(this.vx, this.vz);
    this.speed += (v - this.speed) * (1 - Math.exp(-12 * dt));
    if (moving && this.ts > 0.5) {
      if (Math.hypot(mx, mz) < this.ts * 0.3 || this.wallD < 0.35) this.stuck += dt;
      else this.stuck = Math.max(0, this.stuck - dt * 0.6);
    }
    if (this.floor !== null && (moving || this.vy) && !this.through) this.floor = null;
    if (this.floor !== null) this.gy = this.floor;
    else if (near) {
      if (this.n % (this.camD < 18 ? 2 : 5) === 0 && (v > 0.02 || this.n % 30 === 0 || this.vy)) {
        // A ray that starts inside a stall or a cart is not ground: people would climb it.
        const y = g.physics.groundY(p.x, p.y + 0.75, p.z, 3.5),
          f = g.world.floorAt(p.x, p.z, p.y);
        this.gy = y === null || y > p.y + 0.74 || (y > this.gy + 0.5 && y > f + 0.1) ? f : y;
      }
    } else if (v > 0.02) this.gy = g.world.floorAt(p.x, p.z, p.y);
    if (this.vy > 0 || p.y > this.gy + 0.45) {
      this.vy -= 12 * dt;
      p.y += this.vy * dt;
      if (p.y <= this.gy) {
        p.y = this.gy;
        this.vy = 0;
      }
    } else {
      this.vy = 0;
      p.y += (this.gy - p.y) * (1 - Math.exp(-14 * dt));
    }
    let yaw = this.wantYaw;
    if (yaw === null && v > 0.25 && !this.strafe) yaw = Math.atan2(this.vx, this.vz);
    if (this.stun <= 0 && this.downT <= 0) this.turnTo = null;
    if (this.turnTo !== null) this.yaw += wrap(this.turnTo - this.yaw) * (1 - Math.exp(-13 * dt));
    if (yaw !== null && this.downT <= 0 && this.stun <= 0) {
      const turn = wrap(yaw - this.yaw) * (1 - Math.exp(-(this.sharp || scared ? 11 : this.ts ? 6 : 4) * dt)),
        max = this.hostile || scared || v > 1.8 ? 1e9 : this.armed ? 7 * dt : (v > 0.4 ? 5 : 3) * dt;
      this.yaw += Math.max(-max, Math.min(max, turn));
    }
  }
  /** What stands in the way in this direction: at the height of the hips, and low things such as firewood, a bench or a crate. */
  private ray(a: number, l: number) {
    const h = this.feel(a, l, 0.75),
      q = this.feel(a, h ? h.dist : l, 0.4);
    if (!q) return h;
    const w = this.c.g.world,
      x = q.point.x + Math.sin(a) * 0.05,
      z = q.point.z + Math.cos(a) * 0.05;
    return w.floorAt(x, z, this.position.y + 0.6) > this.position.y + 0.3 ? h : q; /* a step or a platform is there to be climbed */
  }
  private feel(a: number, l: number, up: number, what?: number) {
    _v.set(this.position.x, this.position.y + up, this.position.z);
    _w.set(Math.sin(a), 0, Math.cos(a));
    const h = this.c.g.physics.raycast(
      _v,
      _w,
      l,
      what ?? G.STATIC | G.PROP | G.TERRAIN | (this.downT > 0 ? 0 : G.VEHICLE) /* the car that hit him must not hold him: clearOf() */,
    );
    return h && h.normal.y < 0.6 ? h : null;
  }
  /** Shoved by the hero: never while seated, never into something solid. True when somebody of the street notices it anew. */
  nudge(x: number, z: number) {
    if (this.busy && this.story) return false;
    const l = Math.hypot(x, z);
    if (!this.sat && this.floor === null && l > 1e-6 && !this.ray(Math.atan2(x, z), 0.35 + l)) {
      this.position.x += x;
      this.position.z += z;
    }
    return this.bumped();
  }
  private store: Store | null = null;
  private goes = 0;
  /** everybody who walks with recorded steps now; looking for the next step costs time */ private static striding = new Set<Person>();
  /** the speed he is on his way to, over the ground */ private gx = 0;
  private gz = 0;
  /** Where he will be and look, from how move() brings him there. */
  private foresee = (A: Float32Array) => {
    const p = this.position,
      k = this.sharp ? 9 : Math.hypot(this.gx, this.gz) > this.speed ? 3.4 : 5.5,
      go = Math.hypot(this.gx, this.gz) > 0.25,
      to = this.wantYaw ?? (go && !this.strafe ? Math.atan2(this.gx, this.gz) : this.yaw),
      a = wrap(to - this.yaw);
    Steps.times.forEach((t, i) => {
      const f = (1 - Math.exp(-k * t)) / k,
        m = 4 * t;
      A[i * 3] = p.x + this.gx * t + (this.vx - this.gx) * f;
      A[i * 3 + 1] = p.z + this.gz * t + (this.vz - this.gz) * f;
      A[i * 3 + 2] = this.yaw + Math.max(-m, Math.min(m, a * (1 - Math.exp(-k * t))));
    });
  };
  /** Enemies and men of the street who are near walk with recorded steps, like the hero; whoever stands for a while goes back to his own way of standing. */
  private stride(r: Rig, D: number) {
    const L = Person.striding,
      on = !!this.store && D < (r.steps ? 17 : 15) && !this.sat && !this.down && !this.gone && r.walk !== 'walk_old';
    if (on && !L.has(this) && L.size < (this.hostile || this.story ? 12 : 7)) {
      L.add(this);
      r.steps ??= new Sets(this.store!);
      if (r.steps.quick === 1) r.steps.quick = 0.94 + 0.12 * Math.random();
      r.foresee = this.foresee;
      r.steps.every = this.sharp ? 0.12 : 0.2;
    } else if (!on && L.delete(this)) r.stepping = false;
  }
  /** by how much a road is drawn higher than the ground that carries him; -1: not known yet */ private tar = -1;
  private paved(p: { x: number; y: number; z: number }, n?: THREE.Vector3) {
    const h = this.c.g.world.heightAt(p.x, p.z);
    return Math.abs(p.y - h) < 0.12 ? paving.over(p.x, p.z, h, n) : 0;
  }
  /** how far a shoulder is turned for somebody who comes the other way, 1: he passes on the left */ private by = 0;
  private lets(r: Rig, k: number) {
    let to = 0;
    const was = this.by,
      p = this.position,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    if (aj.pass && Person.striding.has(this) && this.speed > 0.4 && this.speed < 2.4 && !this.hostile && !this.act && !this.carry && !this.held && !r.whole)
      for (const q of [this.c.g.player, ...this.c.people]) {
        const x = q.position.x - p.x,
          z = q.position.z - p.z,
          f = x * s + z * c,
          l = x * c - z * s;
        if (q === this || f < -0.3 || f > 1.5 || Math.abs(l) > 0.85 || Math.abs(q.position.y - p.y) > 1.2) continue;
        /* who walks the same way is not met */ if ((q instanceof Person ? q.speed : Math.hypot(q.velocity.x, q.velocity.z)) > 0.3 && Math.cos(q.yaw - this.yaw) > -0.3) continue;
        const a = Math.min(1, (0.85 - Math.abs(l)) / 0.3, (1.5 - f) / 0.6);
        if (a > Math.abs(to)) to = a * (Math.sign(Math.abs(l) > 0.06 ? l : this.by) || this.side);
      }
    this.by += (to - this.by) * k;
    if (Math.abs(this.by) < 0.01 && !to) this.by = 0;
    if (!aj.pass) this.by = 0;
    else if (was || this.by) aj.pass(r, this.by < 0 ? -1 : 1, Math.abs(this.by));
  }
  private pose(dt: number, scared: boolean) {
    this.root.position.copy(this.position);
    if (this.camD < 40) this.tar += (this.paved(this.position) - this.tar) * (this.tar < 0 ? 1 : 1 - Math.exp(-12 * dt));
    this.root.position.y += Math.max(0, this.tar);
    this.root.rotation.y = this.yaw;
    const r = this.rig;
    if (!r) return;
    /* a head right in front of the lens fills the picture */ {
      const k = this.c.g.camera.position,
        y = k.y - this.position.y;
      this.root.visible =
        this.c.g.player.camera.mode !== 'follow' ||
        y < 0 ||
        y > 2 ||
        Math.hypot(k.x - this.position.x, k.z - this.position.z) > (this.root.visible ? 0.6 : 0.8);
    }
    const D = this.camD,
      g = this.c.g;
    if (this.riseT > 0 && (this.riseT = Math.max(0, this.riseT - dt)) === 0) this.lap();
    if (this.coverT >= 0 && D < 28) {
      this.coverT = Math.max(0, this.coverT - dt);
      const on = this.lapOn || 1;
      if (r.sewLap(on) && this.coverT === 0) {
        this.coverT = -1;
        r.cover(on);
        g.engine.adopt(this.root);
      }
    }
    this.fold(r, dt, D);
    this.lodT -= dt;
    if (this.lodT <= 0) {
      this.lodT = 0.25;
      const cut = this.close ? 165 : r.lod === 0 ? 19 : 17.5;
      r.setLod(D > 165 ? 2 : D > cut && r.low.length > 0 ? 1 : 0);
      this.fine = this.close || D < (this.fine ? 8 : 7);
      r.setNear(this.fine);
      r.cast(D < 32);
      this.stride(r, D);
    }
    if (r.lod === 2) return;
    this.acc += dt;
    /* from a fast car nobody sees the finer things on people at the roadside */ const by = Math.abs(g.player.vehicle?.speed ?? 0) > 8 ? 0.45 : 1;
    let every = D < 18 * by ? 1 : D < 32 ? 2 : D < 55 ? 4 : 8;
    /* out of the picture, with room to spare: only a shadow can show him */ if (every < 4 && !this.hostile && !this.story) {
      const w = g.engine.view,
        p = this.position;
      w.look(-1);
      if (!w.ball(p.x, p.y + 1, p.z, 3)) every = D < 18 ? 3 : 4;
    }
    if (this.n % every) return;
    _v.copy(this.position);
    _v.y += 1;
    const e = (k: number) => 1 - Math.exp(-k * this.acc);
    r.heading = D < 24 && !this.sat ? this.yaw : null;
    const ready =
      this.hostile && this.alert && !this.busy && this.downT <= 0 && (this.stance || this.stun > 0 || this.mode === 'windup' || this.mode === 'recover');
    r.fight += ((ready ? 1 : 0) - r.fight) * e(8);
    this.box?.step(ready && D < 20, r.crouch < 0.1 && (this.speed < 0.45 || this.mode === 'windup' || (!!this.own && r.playing(this.own.clip))), this.acc);
    if (this.hostile || this.rigHands) {
      this.rigHands = this.hostile;
      this.fist(r);
    }
    r.speed += (this.speed - r.speed) * e(12);
    this.goes = this.speed > 0.15 || this.sharp ? 0.8 : this.goes - this.acc;
    r.stepping = this.goes > 0 && !scared && this.carry < 0.5 && Person.striding.has(this);
    if (r.stepping) r.steps!.calm(!this.sharp && this.speed < 2.2 && this.ts < 2.2);
    r.scared = scared ? 1 : 0;
    r.carry += (this.carry - r.carry) * e(6);
    let ly = 0,
      back = false;
    if (this.strafe && this.speed > 0.25) {
      ly = wrap(Math.atan2(this.vx, this.vz) - this.yaw);
      if (Math.abs(ly) > 1.75) {
        back = true;
        ly = wrap(ly + Math.PI);
      }
      ly = Math.max(-1.2, Math.min(1.2, ly));
    }
    r.back = back;
    r.legYaw += ((r.stepping ? 0 : ly) - r.legYaw) * e(9);
    let hy = 0,
      hp = 0;
    const P = g.player.position;
    const heed = this.heedT > 0;
    let at = heed ? this.heedP : this.look;
    if (!at && typeof P?.x === 'number' && !scared && ((this.story && this.position.distanceTo(P) < 5.5) || (!this.story && this.notices(P, this.acc)))) at = P;
    /* a friend who hides beside him looks about, at what is to be feared, and now and then at him */
    const hides =
        !!chief && this.story && !this.hostile && !scared && !this.down && this.downT <= 0 && !this.sat && D < 18 && this.duckT <= 0 && this.lowDown(r),
      H = hides ? (this.hide ??= new Hide()) : null;
    if (H) {
      H.follow(this.acc, { on: true, still: this.speed < 0.15, turns: 0 }, chief!);
      if (!this.look && !heed) at = H.at ?? (at === P && Math.sin(g.time * 0.6 + this.seed * 20) > 0.6 ? P : null);
    }
    if (H || this.hide) {
      r.shiftX = H?.x ?? 0;
      r.shiftY = H ? H.y - 0.05 * H.duck : 0;
      r.vital.duck = H?.duck ?? 0;
      if (!H) this.hide = null;
    }
    if (H && !at) {
      hy = H.yaw;
      hp = H.pitch + 0.2 * (1 - H.duck);
    } else if (at && !this.down && this.downT <= 0) {
      hy = wrap(Math.atan2(at.x - this.position.x, at.z - this.position.z) - this.yaw);
      hp = Math.atan2(at.y - this.position.y, Math.max(0.8, Math.hypot(at.x - this.position.x, at.z - this.position.z)));
      if (Math.abs(hy) > (heed ? 2.6 : 1.75)) hy = hp = 0;
      /* a call from behind: over the shoulder */ hy = Math.max(-1.1, Math.min(1.1, hy));
    }
    const some = H ? 1 - 0.8 * H.hush : 1;
    this.lookYw += (hy * some - this.lookYw) * e(4);
    this.lookP += (Math.max(-0.4, Math.min(0.4, hp * some)) - this.lookP) * e(4);
    r.lookYaw = this.lookYw;
    r.lookPitch = this.lookP;
    /* on a floor that he is told and that carries nobody, a ray finds the ground below it */ const told = this.floor !== null && this.through > 0,
      ik = !told && D < 16 * by && !this.sat && this.downT <= 0 && this.vy === 0 && Math.abs(this.position.y - this.gy) < 0.3 ? 1 : 0;
    r.ikOn += (ik - r.ikOn) * e(8);
    if (r.ikOn > 0.05 || (r.kneel > 0.05 && D < 16 * by)) {
      const s = Math.sin(this.yaw),
        c = Math.cos(this.yaw);
      for (let i = 0; i < 2; i++)
        if ((this.n + i) % 2 === 0 || this.speed > 1) {
          r.bone(i ? 'R_Foot' : 'L_Foot', _v);
          _v.y = this.position.y + 0.6;
          const h = g.physics.raycast(_v, DOWN, 1.1, SOLID);
          if (h && (h.dist < 1e-4 || (this.floor !== null && Math.abs(h.point.y - this.floor) > 0.1))) {
            /* not what he stands on, but the block of the house around his shop or the earth below its floor */ r.footY[i] = 0;
            r.footN[i].set(0, 1, 0);
          } else if (h && h.normal.y > 0.5) {
            r.footY[i] = h.point.y + this.paved(h.point, h.normal) - this.root.position.y;
            r.footN[i].set(h.normal.x * c - h.normal.z * s, h.normal.y, h.normal.x * s + h.normal.z * c);
          }
        }
    }
    r.talk += ((g.time < this.talkT ? 1 : 0) - r.talk) * e(8);
    r.eyeYaw = Math.max(-0.4, Math.min(0.4, hy - this.lookYw));
    r.eyePitch = hp - this.lookP;
    {
      const V = r.vital;
      V.fear += ((scared ? 0.8 : 0) - V.fear) * e(4);
      V.cold = this.ambient && !this.sat ? senses.chill * (0.55 + 0.45 * this.seed) : 0;
    }
    r.smile += ((g.time < this.talkT + 1.5 && !this.hostile ? 0.55 : (this.smiles -= this.acc) > 0 ? 0.6 : this.warm) - r.smile) * e(2);
    this.act?.(r, this.acc);
    if (aj.pass || this.by) this.lets(r, e(6));
    if (this.manner) this.habits(r, this.acc, scared);
    if (this.heart > 0 || this.hw > 0) this.salute(r, this.acc);
    if (this.duckT > 0 || this.low > 0) this.duck(r, this.acc);
    r.update(this.acc, D > 14 * by);
    this.acc = 0;
    this.worn?.(r);
    const h = this.held;
    if (h) {
      if (h.k === 'both') r.hold(h.o, 0.06, 0.05);
      else if (h.k === 'shaft') r.shaft(h.o, r.playing('work_dig'));
      else r.inHand(h.o, h.k, h.off);
    }
    const s = h?.k === 'Spine2' ? (h.o.userData.strap as THREE.Mesh | undefined) : undefined;
    if (s !== this.sling) {
      if (this.sling) this.sling.visible = false;
      if (s) strap(r, s, h!.off);
      if (s) s.visible = true;
      this.sling = s;
    }
  }
}
