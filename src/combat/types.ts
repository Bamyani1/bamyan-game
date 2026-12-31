/** Who can be seen, shot at and hit, and what a bullet is. Everything about fighting with guns talks through these types; `combat(g)` in index.ts gives the one that runs. */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Person } from '../actors/person';
import type { V3, Vehicle } from '../core/types';
import type { Kind } from './kinds';

export type Side = 'us' | 'them' | 'none';
export type Zone = 'head' | 'chest' | 'belly' | 'arm' | 'leg';
export type Struck = 'down' | 'hurt' | null;
/** What men call to each other. The mind says when, the mission or friends/ says the words. */
export type Cry = 'who' | 'seen' | 'lost_him' | 'help' | 'flank' | 'cover_me' | 'loading' | 'grenade' | 'down' | 'back' | 'clear';
/** What a bullet lands in; the sounds are called bullet_<stuff>. */
export type Stuff = 'stone' | 'mudbrick' | 'earth' | 'wood' | 'metal' | 'water' | 'cloth' | 'glass' | 'leaves' | 'body';
export type GunId =
  'ak' | 'm4' | 'm16' | 'scar' | 'mp5' | 'm249' | 'm24' | 'm82' | 'pump' | 'm1911' | 'enfield' | 'svd' | 'pkm' | 'double' | 'makarov' | 'dshk';

export interface Hit {
  /** metres along the ray */ dist: number;
  zone: Zone;
  /** the bone that takes it, without Bip01_ */ bone: string;
}
export interface Blow {
  /** where it went in, world */ at: V3;
  /** its way, length 1 */ dir: V3;
  zone: Zone;
  bone: string;
  /** health it takes, zone and distance counted in */ damage: number;
  /** 1 = a rifle bullet; how hard the body is thrown */ power: number;
  by: Fighter | null;
}

/** One who takes part in a fight: the player, a friend, an enemy. Nobody reads g.player to find somebody to shoot at. */
export interface Fighter {
  readonly id: string;
  side: Side;
  /** Feet. */ readonly position: V3;
  readonly velocity: V3;
  readonly yaw: number;
  /** Not down, not gone, not dead: worth a bullet. */ readonly alive: boolean;
  readonly crouching: boolean;
  /** Where he sees from, and what one aims at. */ eyes(out: V3): V3;
  chest(out: V3): V3;
  /** 0 in the dark, 1 by day or in a lamp's light: how well he can be seen. */ readonly lit: number;
  /** Nobody sees or shoots at him before this moment (g.time), for example four seconds after a restart. */ safe: number;
  /** Does this ray meet him, and where? */ meet(from: V3, dir: V3, max: number): Hit | null;
  take(b: Blow): Struck;
  /** A bullet went by this close, in metres, or landed beside him. */ near?(at: V3, gap: number, by: Fighter | null): void;
  /** What a bullet lands in; nothing: a body. */ readonly stuff?: Stuff;
  /** A flat thing, +z its face, that keeps its holes while it moves. */ readonly board?: Rides;
  /** Gorgak while he goes for somebody. */ readonly beast?: boolean;
  /** metres at which he is heard, where his pace does not say it */ readonly loud?: number;
  /** Not one of them, but worth a bullet: a lamp, a bottle of gas. */ readonly prize?: boolean;
  /** His own bodies in the physics, which his bullets leave out. */ readonly own?: RAPIER.RigidBody | null;
}
/** Everybody in the fight. */
export interface Fighters {
  readonly list: readonly Fighter[];
  /** The player: always there, always on side `us`. */ readonly player: Fighter;
  add(f: Fighter): () => void;
  remove(f: Fighter): void;
  get(id: string): Fighter | undefined;
  /** Those who are alive on the other side, nearest first. */ foes(of: Fighter, within?: number): Fighter[];
  friends(of: Fighter, within?: number): Fighter[];
}

/** The numbers of a gun. Angles in radians, times in seconds. */
export interface Gun {
  id: GunId;
  name: [string, string];
  kind: 'rifle' | 'smg' | 'sniper' | 'shotgun' | 'pistol' | 'machine';
  /** single: a shot a press; burst: three; auto: as long as it is held; bolt and pump: a hand works it in between */ fire:
    'single' | 'burst' | 'auto' | 'bolt' | 'pump';
  gap: number;
  mag: number;
  spare: number;
  /** In the chest, near; it falls to `least` of it between the two distances. */ damage: number;
  fall: [number, number];
  least: number;
  /** × in head, belly, arm, leg */ zones: [number, number, number, number];
  pellets?: number;
  range: number;
  /** m/s, for the light of its path */ speed: number;
  /** Half angle: from the hip, through the sights; added by walking, by each shot and how fast that goes again. */ wide: {
    hip: number;
    aim: number;
    walk: number;
    shot: number;
    calm: number;
  };
  /** Each shot: up, to the side (+-), how much of it comes back by itself, and the push on shoulder and camera. */ kick: {
    up: number;
    side: number;
    back: number;
    push: number;
    /** the pattern while held: [side, up] per shot, repeated from its 6th entry on */ path?: [number, number][];
  };
  aim: {
    /** seconds until the sights are up */ time: number;
    /** angle of view through the sights, degrees */ fov: number;
    /** × pace while aiming */ pace: number;
    scope?: number; /** magnification of a glass */
  };
  load: { /** with a round left in it, and empty */ time: number; empty: number; /** round by round */ each?: boolean };
  weight: number;
  /** how far off it is heard, m */ loud: number;
  sound: string;
}

export interface Shot {
  from: V3;
  /** length 1; the spread is already in it */ dir: V3;
  gun: Pick<Gun, 'damage' | 'range'> & Partial<Gun>;
  by: Fighter | null;
  /** left out: the shooter's own car */ skip?: RAPIER.RigidBody | null;
  /** no line of light */ dark?: boolean;
  /** where the line of light begins, when the ray starts elsewhere (at the camera) */ mouth?: V3;
}
/** Something that carries marks along; with speed 0 it stands still. */
export type Rides = Pick<Vehicle, 'root' | 'speed'>;
export interface Landed {
  dist: number;
  at: V3;
  normal: V3 | null;
  stuff: Stuff | null;
  who: Fighter | null;
  car: Vehicle | null;
  zone: Zone | null;
  struck: Struck;
}
export interface Lob {
  from: V3;
  vel: V3;
  by: Fighter | null;
  skip?: RAPIER.RigidBody | null;
  /** seconds until it bursts; without it bursts where it lands */ fuse?: number;
  damage: number;
  radius: number;
}

/** The one place where bullets fly. Path, light, dust, hole, sound where it lands, who hears it: all inside. */
export interface Combat {
  fighters: Fighters;
  shoot(s: Shot): Landed;
  /** Once per shot, whatever flies out of it: light and smoke at a barrel, in somebody's hands or on a car, and everybody around hears it. The sound itself is played by who fires. */ flash(
    at: V3,
    dir: V3,
    gun?: Partial<Gun>,
    by?: Fighter | null,
  ): void;
  readonly flying: { at: V3; /** seconds since it was thrown */ age: number; left: number; radius: number; by: Fighter | null }[];
  lob(l: Lob): void;
  blast(at: V3, radius: number, damage: number, by: Fighter | null): void;
  /** Soft help with aiming: the view is slower over a foe in sight; for a thumb on a stick it also turns a little with him. */ help(
    cam: { yaw: number; pitch: number },
    eye: V3,
    dt: number,
    o?: { zoom?: number; skip?: Vehicle | null },
  ): void;
  /** Told of every shot and burst, for those who listen. */ onNoise(f: (at: V3, loud: number, by: Fighter | null) => void): () => void;
  /** Nobody sees the player or shoots at him for this long. */ calm(secs: number): void;
}
/** The cross in the middle of the screen; a mounted gun sets the same fields as the one in his hands. */
export interface Cross {
  on: boolean;
  /** half angle in radians */ wide: number;
  /** 0..1, -1 when not loading */ load: number;
  blocked: boolean;
  /** somebody of theirs in the middle */ foe: boolean;
  hit(s: Struck, head?: boolean): void;
}

/** What whoever leads him may set. */
export interface Leash {
  /** He takes cover and moves only within r of it; null: anywhere. */ post: { x: number; z: number; r: number } | null;
  /** hold: he keeps down and shoots only when told. */ fire: 'free' | 'hold';
  /** 0..1: how well and how often he hits. */ skill: number;
  /** 0..1: how far forward he goes. */ press: number;
  /** Asked before each shot; false while somebody of ours is in between. */ clear?(from: V3, dir: V3, dist: number): boolean;
}
/** A man with a gun in his hands, on either side. The mind (mind/) decides, this carries it out: the same calls for enemies and friends. */
export interface Soldier extends Fighter, Leash {
  readonly person: Person;
  /** What he is (kinds.ts); nothing: a plain man with a gun. */ readonly kind?: Kind;
  readonly gun: Gun;
  /** in the gun, and with him */ rounds: number;
  spare: number;
  /** The mind moves him now; otherwise whoever leads him may walk him. */ busy: boolean;
  /** No mind, gun low: in a car, in a scene, on the ground. */ rest(on: boolean): void;
  readonly resting: boolean;
  /** Called instead of dying, if set: he goes down, `alive` is false, nobody shoots at him. */ onDown: (() => void) | null;
  rise(health: number): void;
  // what the mind uses
  /** metres still to go on his way */ readonly togo?: number;
  /** Along these points or straight there. True on arrival, false when something else came in between. */ go(
    way: { x: number; z: number }[],
    o?: { run?: boolean; stop?: number; /** he keeps looking there and walks sideways or backwards */ facing?: V3 | null },
  ): Promise<boolean>;
  halt(): void;
  readonly moving: boolean;
  low(on: boolean): void;
  readonly crouching: boolean;
  /** out of cover to one side: -1 left, 1 right */ lean(side: -1 | 0 | 1): void;
  look(at: V3 | null): void;
  /** Gun up at this point; null: gun low. */ aim(at: V3 | null): void;
  /** 0..1: how well the gun lies on it. */ readonly steady: number;
  /** One shot, if the gun is ready. `miss`: metres beside him on purpose. `warns`: it may also strike the ground at his feet, where he sees the dust. */ shoot(miss?: number, warns?: boolean): Landed | null;
  /** 0..1: his scope glints, for he is about to shoot. */ glint?: number;
  readonly ready: boolean;
  reload(): void;
  readonly loading: boolean;
  throw(at: V3): void;
  grenades: number;
  cry(c: Cry): void;
  /** The arm sign to what he calls (signal.ts); `to`: the place he means. */ sign?(c: string, to?: V3): void;
  onCry: ((c: Cry, by: Soldier) => void) | null;
  /** out of the fight for good */ remove(): void;
}
/** `soldier(g, person, o)` in soldier.ts makes one and puts him among the fighters. */
export interface SoldierSpec extends Partial<Leash> {
  side: Side;
  gun: GunId;
  kind?: Kind;
  id?: string;
  health?: number;
  spare?: number;
  grenades?: number;
}
