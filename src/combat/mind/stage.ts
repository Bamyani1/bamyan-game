import * as THREE from 'three';
import type { V3 } from '../../core/types';
import type { Cry, Fighter, Fighters, Landed, Soldier } from '../types';
import type { Fair } from './fair';
import type { Ground } from './ground';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a mission may set, and what gets easier after the second loss. */
export interface Rules {
  /** How many aim at the player at the same time. */ most: number;
  /** × chance of a hit on him; × seconds until they notice and shoot. */ hit: number; react: number;
  /** Seconds between two hits on him at least; × what a hit of theirs takes from him and his friends. */ gap: number; harm: number;
  /** Metres at which a calm man sees somebody standing in full light. */ sight: number;
  /** Seconds they search before they go back to their rounds; `hot`: they never do. */ hunt: number; hot: boolean;
  /** They may go round the side, throw grenades, fall back. */ flank: boolean; grenades: boolean; back: boolean;
  /** 0..1: how much of a step at this place can be heard, for example beside a generator. */ quiet(p: { x: number; z: number }): number;
}
export const RULES: Rules = { most: 2, hit: 1, react: 1, gap: 0.9, harm: 0.45, sight: 42, hunt: 32, hot: false, flank: true, grenades: true, back: true, quiet: () => 1 };

/** What the player should see and hear coming. */
export interface Sign { kind: 'aim' | 'flank' | 'grenade' | 'hit'; who: Soldier; /** where he is, or where the grenade will land */ at: V3; /** aim: 0 the gun goes up, 1 he shoots */ k: number; /** when it is over, in game time */ till: number }

/** A grenade in the air or on the ground. */
export interface Flying { p: V3; fuse?: number; t: number; radius: number }
/** All that the minds know of the world, so that they can also be tried without the game. */
export interface Stage {
  time(): number; fighters: Fighters; ground: Ground; fair: Fair; rules: Rules;
  /** Something solid between two points? */ wall(a: V3, b: V3): boolean;
  /** Where the player looks from and to. */ camera(): { p: V3; d: V3 } | null;
  flying(): readonly Flying[]; random(): number;
  /** Where one of ours is being helped up: his friends stay round it. */ guarded(): { x: number; z: number; r: number } | null;
}
export type { Cry, Fighter, Landed, Soldier, V3 };
