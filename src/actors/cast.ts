import type { NpcModel } from '../core/types';
/** One person: whose head on whose clothes, and the colours (they multiply pale cloth). */
export interface Look { m: string; skin?: number; shirt?: number; legs?: number; over?: number; hat?: number; wrap?: number; age?: number; stubble?: number; /** on the hem and the knees, 0..1 */ dust?: number; pattern?: number; knit?: number; /** print on the scarf */ veil?: number; /** hair shows under it */ fringe?: boolean; /** height and width of the body */ build?: [number, number] }
export interface Role { model: NpcModel; look: number; is: Look }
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
  /* 25, a wide flat face, full lips, clean-shaven, cap */ h_broad: [175, 137, 106],
} satisfies Record<string, [number, number, number]>;
/** The named people of Sangar. This is the one place for their looks: `npcs.spawn({ ...as('latif'), x, z })`, and `Hero.become('latif')` for those one can play. Jan Mohsen's clothes are in outfits.ts. */
export const CAST = {
  /** mechanic and driver: jeans, a rust-red sweater, hair cut short */
  latif: role(60, 'man_a', { m: 'h_short+c_plain~', shirt: 0x8a8678, legs: 0x5a6a86, knit: 0x6a4436, dust: 0.2, stubble: 0.35, age: 0.12, build: [1, 1.03] }),
  /** his elder brother, the engineer: a dark wool coat over a white shirt, a trimmed beard */
  enayat: role(61, 'man_b', { m: 'h_goatee+c_coat', shirt: 0xe6dfd0, legs: 0x4a4b50, over: 0x39404a, dust: 0.15, hat: 0x8f8579, stubble: 0.25, age: 0.45, build: [1.02, 0.97] }),
  /** commander of Bamyan: a broad man with a full beard in a heavy brown coat */
  qader: role(62, 'man_c', { m: 'h_beard+c_coat', shirt: 0x4c5048, legs: 0x3f3d36, over: 0x4a3826, hat: 0x6a6258, age: 0.45, build: [1.04, 1.1] }),
  /** the leader: tall, clean, educated; grey in the beard, a long plain chapan */
  sardar: role(63, 'man_c', { m: 'man_c+c_chapan', shirt: 0xf2ece0, legs: 0xf2ece0, over: 0x4a4c56, hat: 0x3a3c42, age: 0.65, build: [1.06, 0.99] }),
  /** the marksman from Herat: young, a dark cap and an old field jacket */
  ali: role(64, 'man_a', { m: 'h_curly+c_coat', shirt: 0x7a7c74, legs: 0x4e4a40, over: 0x4d5440, stubble: 0.55, age: 0.15, build: [0.99, 0.96] }),
  /** ran a secret school in Kabul: dark blue tunic, sand-coloured scarf */
  roya: role(65, 'woman_a', { m: 'w_young+c_dress2', shirt: 0x34506a, legs: 0x3a3c44, wrap: 0xc8b08a, dust: 0.12, fringe: true, age: 0.12, build: [1, 1] }),
};
export type Who = keyof typeof CAST;
export const as = (who: Who) => { const { model, look } = CAST[who]; return { model, look, story: true }; };
export const roleOf = (look: number) => Object.values(CAST).find((r) => r.look === look)?.is;
