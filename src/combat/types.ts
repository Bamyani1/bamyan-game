/** Who can be seen, shot at and hit, and what a bullet is. Everything about fighting with guns talks through these types; `combat(g)` in index.ts gives the one that runs. */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { V3, Vehicle } from '../core/types';

export type Side = 'us' | 'them' | 'none';
export type Zone = 'head' | 'chest' | 'belly' | 'arm' | 'leg';
export type Struck = 'down' | 'hurt' | null;
/** What a bullet lands in; the sounds are called bullet_<stuff>. */
export type Stuff = 'stone' | 'mudbrick' | 'earth' | 'wood' | 'metal' | 'water' | 'cloth' | 'glass' | 'leaves' | 'body';
export type GunId = 'ak' | 'm4' | 'm16' | 'scar' | 'mp5' | 'm249' | 'm24' | 'm82' | 'pump' | 'm1911' | 'enfield' | 'svd' | 'pkm' | 'double' | 'makarov' | 'dshk';

export interface Hit { /** metres along the ray */ dist: number; zone: Zone; /** the bone that takes it, without Bip01_ */ bone: string }
export interface Blow { /** where it went in, world */ at: V3; /** its way, length 1 */ dir: V3; zone: Zone; bone: string; /** health it takes, zone and distance counted in */ damage: number; /** 1 = a rifle bullet; how hard the body is thrown */ power: number; by: Fighter | null }

/** One who takes part in a fight: the player, a friend, an enemy. Nobody reads g.player to find somebody to shoot at. */
export interface Fighter {
  readonly id: string; side: Side;
  /** Feet. */ readonly position: V3; readonly velocity: V3; readonly yaw: number;
  /** Not down, not gone, not dead: worth a bullet. */ readonly alive: boolean;
  readonly crouching: boolean;
  /** Where he sees from, and what one aims at. */ eyes(out: V3): V3; chest(out: V3): V3;
  /** 0 in the dark, 1 by day or in a lamp's light: how well he can be seen. */ readonly lit: number;
  /** Nobody sees or shoots at him before this moment (g.time), for example four seconds after a restart. */ safe: number;
  /** Does this ray meet him, and where? */ meet(from: V3, dir: V3, max: number): Hit | null;
  take(b: Blow): Struck;
  /** A bullet went by this close, in metres, or landed beside him. */ near?(at: V3, gap: number, by: Fighter | null): void;
  /** His own bodies in the physics, which his bullets leave out. */ readonly own?: RAPIER.RigidBody | null;
}
/** Everybody in the fight. */
export interface Fighters {
  readonly list: readonly Fighter[];
  /** The player: always there, always on side `us`. */ readonly player: Fighter;
  add(f: Fighter): () => void; remove(f: Fighter): void; get(id: string): Fighter | undefined;
  /** Those who are alive on the other side, nearest first. */ foes(of: Fighter, within?: number): Fighter[];
  friends(of: Fighter, within?: number): Fighter[];
}

/** The numbers of a gun. Angles in radians, times in seconds. */
export interface Gun {
  id: GunId; name: [string, string]; kind: 'rifle' | 'smg' | 'sniper' | 'shotgun' | 'pistol' | 'machine';
  /** single: a shot a press; burst: three; auto: as long as it is held; bolt and pump: a hand works it in between */ fire: 'single' | 'burst' | 'auto' | 'bolt' | 'pump'; gap: number; mag: number; spare: number;
  /** In the chest, near; it falls to `least` of it between the two distances. */ damage: number; fall: [number, number]; least: number; /** × in head, belly, arm, leg */ zones: [number, number, number, number]; pellets?: number; range: number; /** m/s, for the light of its path */ speed: number;
  /** Half angle: from the hip, through the sights; added by walking, by each shot and how fast that goes again. */ wide: { hip: number; aim: number; walk: number; shot: number; calm: number };
  /** Each shot: up, to the side (+-), how much of it comes back by itself, and the push on shoulder and camera. */ kick: { up: number; side: number; back: number; push: number; /** the pattern while held: [side, up] per shot, repeated from its 6th entry on */ path?: [number, number][] };
  aim: { /** seconds until the sights are up */ time: number; /** angle of view through the sights, degrees */ fov: number; /** × pace while aiming */ pace: number; scope?: number /** magnification of a glass */ };
  load: { /** with a round left in it, and empty */ time: number; empty: number; /** round by round */ each?: boolean };
  weight: number; /** how far off it is heard, m */ loud: number; sound: string;
}

export interface Shot { from: V3; /** length 1; the spread is already in it */ dir: V3; gun: Pick<Gun, 'damage' | 'range'> & Partial<Gun>; by: Fighter | null; /** left out: the shooter's own car */ skip?: RAPIER.RigidBody | null; /** no line of light */ dark?: boolean; /** where the line of light begins, when the ray starts elsewhere (at the camera) */ mouth?: V3 }
export interface Landed { dist: number; at: V3; normal: V3 | null; stuff: Stuff | null; who: Fighter | null; car: Vehicle | null; zone: Zone | null; struck: Struck }
export interface Lob { from: V3; vel: V3; by: Fighter | null; skip?: RAPIER.RigidBody | null; /** seconds until it bursts; without it bursts where it lands */ fuse?: number; damage: number; radius: number }

/** The one place where bullets fly. Path, light, dust, hole, sound where it lands, who hears it: all inside. */
export interface Combat {
  fighters: Fighters;
  shoot(s: Shot): Landed;
  /** Once per shot, whatever flies out of it: light and smoke at a barrel, in somebody's hands or on a car, and everybody around hears it. The sound itself is played by who fires. */ flash(at: V3, dir: V3, gun?: Partial<Gun>, by?: Fighter | null): void;
  lob(l: Lob): void; blast(at: V3, radius: number, damage: number, by: Fighter | null): void;
  /** Soft help for a thumb on a stick: slows the view over a foe and turns it a little with him. */ help(cam: { yaw: number; pitch: number }, eye: V3, dt: number, o?: { zoom?: number; skip?: Vehicle | null }): void;
  /** Told of every shot and burst, for those who listen. */ onNoise(f: (at: V3, loud: number, by: Fighter | null) => void): () => void;
  /** Nobody sees the player or shoots at him for this long. */ calm(secs: number): void;
}
/** The cross in the middle of the screen; a mounted gun sets the same fields as the one in his hands. */
export interface Cross { on: boolean; /** half angle in radians */ wide: number; /** 0..1, -1 when not loading */ load: number; blocked: boolean; /** somebody of theirs in the middle */ foe: boolean; hit(s: Struck, head?: boolean): void }
