import type { NpcModel } from '../core/types';
/** One person: whose head on whose clothes, and the colours (they multiply pale cloth). */
export interface Look { m: string; skin?: number; shirt?: number; legs?: number; over?: number; hat?: number; wrap?: number; age?: number; stubble?: number; /** on the hem and the knees, 0..1 */ dust?: number; pattern?: number; knit?: number; /** print on the scarf */ veil?: number; /** hair shows under it */ fringe?: boolean; /** walks and stands in a way of one's own: names of clips, how far the arms swing, a bent back */ way?: { walk?: string; idle?: string; swing?: number; stoop?: number; pace?: number; manner?: number; atEase?: 'strap' | 'back' }; /** height and width of the body */ build?: [number, number] }
export interface Role { model: NpcModel; look: number; is: Look }
const role = (look: number, model: NpcModel, is: Look): Role => ({ model, look, is });
/** her step is short and quick; he keeps his hands behind his back as he had to for years, his head low, and looks around */ const ROYA = { walk: 'walk_f', idle: 'idle_f', swing: 0.8, pace: 1.25, manner: 0.8, atEase: 'strap' as const }, ALI = { walk: 'walk_b', idle: 'idle_look', swing: 0.7, stoop: 0.09, pace: 1.1, manner: 0.7, atEase: 'back' as const };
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
  /** the marksman from Herat: young, a knitted cap, an old field jacket, a plain scarf, a blanket rolled over his shoulder */
  ali: role(64, 'man_a', { m: 'h_ali+c_coat2', hat: 0x9a9184, wrap: 0x4f5b68, shirt: 0x8a8578, legs: 0x5c564a, stubble: 0.55, age: 0.2, dust: 0.45, build: [0.99, 0.96], way: ALI }),
  /** ran a secret school in Kabul: dark blue dress to the knee, field jacket, sand-coloured scarf, a hand radio */
  roya: role(65, 'woman_a', { m: 'w_roya+c_dress3', shirt: 0x34506a, legs: 0x3a3c44, wrap: 0xc8b08a, dust: 0.12, fringe: true, age: 0.12, build: [1, 1], way: ROYA }),
  /** the same two when one meets them first: she in a grey scarf in Mazar, he as a porter in Herat, in shirt and cap only */
  roya_grey: role(66, 'woman_a', { m: 'w_roya+c_dress3', shirt: 0x34506a, legs: 0x3a3c44, wrap: 0x7d7f84, dust: 0.12, fringe: true, age: 0.12, build: [1, 1], way: ROYA }),
  ali_porter: role(67, 'man_a', { m: 'h_ali+c_plain', hat: 0x9a9184, shirt: 0x7d7460, legs: 0x6a6252, stubble: 0.55, age: 0.2, dust: 0.7, build: [0.99, 0.96], way: ALI }),
};
export type Who = keyof typeof CAST;
export const as = (who: Who) => { const { model, look } = CAST[who]; return { model, look, story: true }; };
export const roleOf = (look: number) => Object.values(CAST).find((r) => r.look === look)?.is;
