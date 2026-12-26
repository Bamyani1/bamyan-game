import type { NpcModel } from '../core/types';
import { FOLK, INK, being, type Folk } from './people';
/** One person: whose head on whose clothes, and the colours (they multiply pale cloth). */
export interface Look {
  m: string;
  skin?: number;
  shirt?: number;
  legs?: number;
  over?: number;
  hat?: number;
  wrap?: number;
  age?: number;
  stubble?: number;
  /** on the hem and the knees, 0..1 */ dust?: number;
  pattern?: number;
  knit?: number;
  /** print on the scarf */ veil?: number;
  /** hair shows under it */ fringe?: boolean;
  /** walks and stands in a way of one's own: names of clips, how far the arms swing, a bent back */ way?: {
    walk?: string;
    idle?: string;
    swing?: number;
    stoop?: number;
    pace?: number;
    manner?: number;
    atEase?: 'strap' | 'back';
  };
  /** height and width of the body */ build?: [number, number];
}
export interface Role {
  model: NpcModel;
  look: number;
  is: Look;
}
const role = (look: number, model: NpcModel, is: Look): Role => ({ model, look, is });
/** Twelve more heads (tools/characters/faces), to be used as `h_thin+c_coat`. Behind each its age and shape; the numbers are the colour of the cheek, which the hands take over. */
export const FACES = {
  /* 34, full round cheeks, a broad soft chin */ w_soft: [182, 142, 111],
  /* 20, narrow, a small pointed chin, fair */ w_slim: [197, 158, 127],
  /* 26, wide cheekbones, a flat nose bridge */ w_wide: [187, 147, 111],
  /* 45, a long high nose, a square jaw */ w_firm: [176, 135, 104],
  /* 70, deep lines, sunken cheeks, a long nose tip */ w_gran: [172, 133, 101],
  /* 72, bony and hollow, a short white beard, turban */ h_thin: [162, 120, 91],
  /* 60, heavy, a thick nose and a double chin, short grey beard, cap */ h_stout: [171, 129, 101],
  /* 55, a long face, a bent nose, grey moustache and chin, brown turban */ h_grey: [156, 119, 90],
  /* 66, a heavy brow, a full white beard, pakol */ h_white: [167, 126, 97],
  /* 23, narrow, a big hooked nose, clean-shaven, short hair */ h_hawk: [179, 139, 106],
  /* 28, a wide jaw with a cleft chin, dark stubble, long hair */ h_jaw: [170, 130, 100],
  /* Qader: the head of h_beard, the beard of single hairs */ 'heads/h_qader': [167, 126, 96],
  /* Enayat: a long narrow face, a thin nose, a trimmed beard */ 'heads/h_enayat': [168, 127, 99],
  /* 25, a wide flat face, full lips, clean-shaven, cap */ h_broad: [175, 137, 106],
  /* the clothes of the three kinds of enemies, their hands; and the head of the runner */ 'enemy/c_coat_guard': [173, 131, 103],
  'enemy/c_plain_run': [173, 131, 103],
  'enemy/c_chapan_long': [173, 131, 103],
  'friends/c_plain_latif': [173, 131, 103],
  looter_a: [168, 127, 98],
} satisfies Record<string, [number, number, number]>;
/** her step is short and quick; he keeps his hands behind his back as he had to for years, his head low, and looks around */ const ROYA = {
    walk: 'walk_f',
    idle: 'idle_f',
    swing: 0.8,
    pace: 1.25,
    manner: 0.8,
    atEase: 'strap' as const,
  },
  ALI = { walk: 'walk_b', idle: 'idle_look', swing: 0.7, stoop: 0.09, pace: 1.1, manner: 0.7, atEase: 'back' as const };
/** The named people of Sangar. This is the one place for their looks: `npcs.spawn({ ...as('latif'), x, z })`, and `Hero.become('latif')` for those one can play. Jan Mohsen's clothes are in outfits.ts. */
export const CAST = {
  /** 24, mechanic and driver: stocky, jeans with oil at the knees, a rust-red sweater, hair cut short */
  latif: role(60, 'man_a', { m: 'h_short+friends/c_plain_latif', dust: 0.25, stubble: 0.4, age: 0.1, build: [1, 1.1] }),
  /** 39, his elder brother, the engineer: tall and thin, a dark wool coat over a white shirt, a trimmed beard, thick glasses */
  enayat: role(61, 'man_b', {
    m: 'heads/h_enayat+c_coat+g_goatee',
    shirt: 0xeee8dc,
    legs: 0x4a4b50,
    over: 0x363c46,
    dust: 0.1,
    hat: 0x8f8579,
    stubble: 0.3,
    age: 0.42,
    build: [1.04, 0.93],
  }),
  /** 27, commander of Bamyan, a boy of the valley: broad and well fed, all in dark cloth, the army's ink on head and shoulder */
  qader: role(62, 'man_c', {
    m: 'heads/h_qader+man_c',
    stubble: 0.3,
    shirt: 0x4a4c48,
    legs: 0x3c3c3a,
    over: 0x2a2a2c,
    wrap: INK,
    hat: INK,
    age: 0.12,
    dust: 0.05,
    build: [1.04, 1.1],
  }),
  /** the leader: tall, clean, educated; grey in the beard, a long plain chapan */
  sardar: role(63, 'man_c', { m: 'h_white+c_chapan', shirt: 0xf2ece0, legs: 0xf2ece0, over: 0x4a4c56, hat: 0x3a3c42, age: 0.65, build: [1.06, 0.99] }),
  /** the marksman from Herat: young, a knitted cap, an old field jacket, a plain scarf, a blanket rolled over his shoulder */
  ali: role(64, 'man_a', {
    m: 'h_ali+c_coat2',
    hat: 0x9a9184,
    wrap: 0x4f5b68,
    shirt: 0x8a8578,
    legs: 0x5c564a,
    stubble: 0.55,
    age: 0.2,
    dust: 0.45,
    build: [0.99, 0.96],
    way: ALI,
  }),
  /** ran a secret school in Kabul: dark blue dress to the knee, field jacket, sand-coloured scarf, a hand radio */
  roya: role(65, 'woman_a', {
    m: 'w_roya+c_dress3',
    shirt: 0x34506a,
    legs: 0x3a3c44,
    wrap: 0xc8b08a,
    dust: 0.12,
    fringe: true,
    age: 0.12,
    build: [1, 1],
    way: ROYA,
  }),
  /** the same two when one meets them first: she in a grey scarf in Mazar, he as a porter in Herat, in shirt and cap only */
  roya_grey: role(1065, 'woman_a', {
    m: 'w_roya+c_dress3',
    shirt: 0x34506a,
    legs: 0x3a3c44,
    wrap: 0x7d7f84,
    dust: 0.12,
    fringe: true,
    age: 0.12,
    build: [1, 1],
    way: ROYA,
  }),
  /** he on the night they took him: a wine-red scarf wound round his neck */
  enayat_taken: role(1061, 'man_b', {
    m: 'heads/h_enayat+c_coat+g_goatee+c_coat2:cowl',
    shirt: 0xeee8dc,
    legs: 0x4a4b50,
    over: 0x363c46,
    wrap: 0xb0483c,
    dust: 0.1,
    hat: 0x8f8579,
    stubble: 0.3,
    age: 0.42,
    build: [1.04, 0.93],
  }),
  ali_porter: role(1064, 'man_a', {
    m: 'h_ali+c_plain',
    hat: 0x9a9184,
    shirt: 0x7d7460,
    legs: 0x6a6252,
    stubble: 0.55,
    age: 0.2,
    dust: 0.7,
    build: [0.99, 0.96],
    way: ALI,
  }),
};
export type Who = keyof typeof CAST;
/** `as('latif')`, `as('haji')`: model and look of one of the four, or of one of the people in people.ts. */
export const as = (who: Who | Folk) => {
  const { model, look } = who in CAST ? CAST[who as Who] : FOLK[who as Folk];
  return { model, look, story: true };
};
export const roleOf = (look: number) => being(look)?.is ?? Object.values(CAST).find((r) => r.look === look)?.is;
