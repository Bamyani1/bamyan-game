import type { Library } from '../actors/rig';
import type { Game } from '../core/types';
/** One recorded movement of a fight (tools/characters/blows.py); its clip in the library has the same name. */
export interface Move { name: string; dur: number; /** seconds until the fist or foot arrives; 0: no blow */ hit: number; limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot' | null; /** level metres from where he stands to the wrist or ankle at that moment, and its height over the ground */ reach: number; high: number; /** his way over the ground, 30 a second: metres ahead, to his left, and his turn */ way: Float32Array | null }
export const moves = new Map<string, Move>();
/** Puts the recorded blows into this library, once. */
export async function blows(_g: Game, _lib: Library): Promise<void> {}
