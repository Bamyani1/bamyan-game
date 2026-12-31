import * as THREE from 'three';
import type { V3 } from '../../core/types';
import type { Cry, Fighter, Fighters, Landed, Soldier } from '../types';
import type { Fair } from './fair';
import type { Ground } from './ground';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Rules {
  /** How many aim at the player at once. */ most: number;
  /** × chance of a hit on him, × their seconds to notice and shoot. */ hit: number;
  react: number;
  /** Seconds between two hits; × what a hit takes from him and his friends. */ gap: number;
  harm: number;
  /** × chance that a shot of a friend hits; the share of the enemies whom friends may bring down; × what their hits take: they wound and hold down. */ mates: number;
  ends: number;
  wound: number;
  /** Metres at which a calm man sees him in full light. */ sight: number;
  /** Seconds of searching; `hot`: without end. */ hunt: number;
  hot: boolean;
  flank: boolean;
  grenades: boolean;
  back: boolean;
  /** × the metres from which they like to fight. */ near: number;
  /** × chance of a hit on him while he crouches; × while something stands before his legs. */ low: number;
  cover: number;
  /** Seconds in their sight, from the first shot at him on, in which every one goes past him or into the ground at his feet: time to understand and to get behind something. */ warn: number;
  /** One of the last may drop his gun and walk away. */ giveUp: boolean;
  /** Seconds until a calm man misses a mate who fell without a sound, and goes to look; 0: never. */ miss: number;
  /** 0..1: how much of a step can be heard there. */ quiet(p: { x: number; z: number }): number;
}
export const RULES: Rules = {
  most: 2,
  hit: 1,
  react: 1,
  gap: 0.9,
  harm: 0.45,
  mates: 1,
  ends: 1,
  wound: 0.45,
  sight: 42,
  hunt: 32,
  hot: false,
  flank: true,
  grenades: true,
  back: true,
  near: 1,
  low: 0.75,
  cover: 1,
  warn: 0,
  giveUp: true,
  miss: 0,
  quiet: () => 1,
};

/** What he says: the old calls, and those only `combat:shout` knows. */
export type Say = Cry | Own;
/** near: he comes from cover to cover; close: he walks right up to him. */ export type Own = 'near' | 'close' | 'run' | 'hold' | 'search' | 'give_up' | 'wolf';

export interface Sign {
  kind: 'aim' | 'flank' | 'grenade' | 'hit';
  who: Soldier;
  at: V3;
  /** aim: 0 the gun goes up, 1 he shoots */ k: number;
  till: number;
}

export interface Flying {
  at: V3;
  age: number;
  radius: number;
}
/** What light, shade and wind do to eyes and ears, see combat/elements.ts. */
export interface Air {
  /** metres one sees through dust and fog */ readonly far: number;
  /** 0..1: how much a low sun blinds him who looks there */ glare(f: Fighter, to: { x: number; z: number }): number;
  /** × the metres at which one hears it there */ hush(from: { x: number; z: number }, to: { x: number; z: number }): number;
}
export const CLEAR: Air = { far: 1e9, glare: () => 0, hush: () => 1 };
/** All the minds know of the world; a test without the game gives its own. */
export interface Stage {
  time(): number;
  fighters: Fighters;
  ground: Ground;
  fair: Fair;
  rules: Rules;
  air: Air;
  wall(a: V3, b: V3): boolean;
  camera(): { p: V3; d: V3 } | null;
  flying(): readonly Flying[];
  /** An enemy says something; `to`: the place he means. */ tell(by: Soldier, say: Say, to?: V3): void;
  random(): number;
  /** Where one of ours is being helped up. */ guarded(): { x: number; z: number; r: number } | null;
  /** Whom the player shoots at. */ aimed: Fighter | null;
}
export type { Cry, Fighter, Landed, Soldier, V3 };
