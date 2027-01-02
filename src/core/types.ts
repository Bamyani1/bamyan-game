/** Shared contract. Every system talks to the others only through `Game` and these interfaces. */
import type { Beside } from './beside';
import type { Close, Fact, Pair } from './read';
import type * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Engine } from './engine';
import type { Physics } from './physics';
import type { Input } from './input';
import type { Assets } from './assets';
import type { World } from '../world/world';
import type { Sky } from '../world/sky';
import type { Terrain } from '../world/terrain';

export type V3 = THREE.Vector3;
export type Surface = 'dirt' | 'grass' | 'gravel' | 'asphalt' | 'rock' | 'water' | 'wood' | /** only under his own feet */ 'bags' | 'roof';

/** Lifecycle: init once (await assets here), then fixed(1/60) before physics, update(dt) after it, late(dt) last (camera, UI). */
export interface System {
  name: string;
  init?(): Promise<void> | void;
  /** Things that will come into the scene later, to be prepared while loading; `warmed` is called when that is done. */
  warm?(): THREE.Object3D[] | Promise<THREE.Object3D[]>;
  warmed?(): void;
  fixed?(dt: number): void;
  update?(dt: number): void;
  late?(dt: number): void;
}

export interface Interactable {
  id: string;
  pos: V3 | (() => V3);
  r: number;
  label: Pair;
  /** Higher wins when several are in range. */
  priority?: number;
  enabled?: () => boolean;
  run: () => void;
}
export interface InteractApi {
  add(i: Interactable): void;
  remove(id: string): void;
  readonly current: Interactable | null;
}

export interface CameraShot {
  from: [number, number, number];
  to?: [number, number, number];
  look: [number, number, number];
  lookTo?: [number, number, number];
  fov?: number;
  fovTo?: number;
  dur: number;
  ease?: 'linear' | 'inout';
}
export interface CameraRig {
  yaw: number;
  pitch: number;
  mode: 'follow' | 'cinematic' | 'photo' | 'free';
  /** seen from his own eyes */ readonly first?: boolean;
  /** Turns the view to an angle, `rate` each second. False: not now, the player turns it himself. */ lead(yaw: number, rate: number, dt: number): boolean;
  shake(amp: number, secs: number): void;
  /** A short push of the view along a way in the world; power 1 is a hard blow. */ kick(dir: { x: number; y: number; z: number }, power: number): void;
  /** Plays shots back to back; resolves after the last one (or when skipped). Returns control to follow mode afterwards. From play it glides into a first shot that begins near the present view; `cut` forbids that. */
  cinematic(shots: CameraShot[], opts?: { hold?: boolean; cut?: boolean }): Promise<void>;
  /** Back to play: a short glide when the view of play is near and in sight, a cut otherwise or with `cut`. */ release(opts?: { cut?: boolean }): void;
  /** Straight behind the player, at once. */ reset(yaw?: number): void;
  /** Handheld camera (first person, zoomable). `onShot` fires on left click. */
  photo(on: boolean, onShot?: () => void): void;
}

export interface PlayerApi {
  /** metres that his backpack stands out behind him, 0 without one */ readonly pack: number;
  /** whose body it is: jan, latif, roya, ali */ readonly who: string;
  root: THREE.Object3D;
  /** Feet position. */
  position: V3;
  velocity: V3;
  yaw: number;
  health: number;
  maxHealth: number;
  stamina: number;
  state: 'foot' | 'vehicle' | 'scripted' | 'dead';
  vehicle: Vehicle | null;
  camera: CameraRig;
  teleport(x: number, z: number, yaw?: number, y?: number): void;
  /** Moving low and quietly. */
  crouching: boolean;
  /** Carried by an animal, or careful with what he holds: this pace, no jumps. */
  mount: { walk: number; run: number; turn?: number; /** tied to a place with a rope this long */ rope?: { x: number; z: number; r: number } } | null;
  setControl(on: boolean): void;
  /** Plays a clip from anims.glb. Resolves at the end of a one-shot, at once for loops. null returns to locomotion. */
  play(clip: string | null, opts?: { loop?: boolean; upper?: boolean; speed?: number }): Promise<void>;
  damage(n: number, from?: V3): void;
  /** thrown off the feet and hurt */ tumble(n: number, from: V3): void;
  heal(n: number): void;
  /** Object held in both hands (switches to carry clips); null drops the reference. */
  carry(obj: THREE.Object3D | null): void;
  respawn(x: number, z: number, yaw?: number): void;
}

export type NpcModel = 'elder_man' | 'man_a' | 'man_b' | 'man_c' | 'woman_a' | 'woman_b' | 'woman_c' | 'boy' | 'looter_a' | 'looter_b' | 'police' | 'hero';
export interface NpcSpawn {
  model: NpcModel;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
  id?: string;
  name?: string;
  anim?: string;
  health?: number;
  /** story NPCs never despawn and are not scared off */ story?: boolean;
  /** which of the clothes and faces of this model, see LOOKS in person.ts; 0 is the plain one */ look?: number;
}
export interface Npc {
  id: string;
  name: string;
  model: NpcModel;
  root: THREE.Object3D;
  position: V3;
  yaw: number;
  health: number;
  down: boolean;
  hostile: boolean;
  /** A boy or a girl: nothing in the game can harm them. */ readonly child?: boolean;
  /** A child, or somebody on holy ground: no harm comes to him. */ readonly kept?: boolean;
  /** This car comes at him and he has no way out to either side. */ penned?(v: Vehicle): boolean;
  play(clip: string | null, opts?: { loop?: boolean; speed?: number }): Promise<void>;
  /** Walks there on the ground, avoiding walls. false if it was interrupted. */
  walkTo(x: number, z: number, opts?: { run?: boolean; stop?: number }): Promise<boolean>;
  follow(target: V3 | null, dist?: number): void;
  /** Walks to his door, gets in and rides along; true once he sits, false when the car left. Seats: 1 beside the driver, 2 behind him, 3 behind seat 1; 0 is the wheel. now: he sits there already. */
  getIn(v: Vehicle, seat?: number, opts?: { run?: boolean; now?: boolean }): Promise<boolean>;
  /** Gets out by his door as soon as the car stands. */ getOut(): Promise<void>;
  /** The car he sits in. */ readonly seated: Vehicle | null;
  /** Something carries him: the bed of a truck, a horse. */ readonly aboard?: unknown;
  faceTo(p: V3 | null): void;
  setHostile(on: boolean, opts?: { damage?: number; reach?: number; aggro?: number }): void;
  flee(from: V3): void;
  hit(dmg: number, from: V3): void;
  remove(): void;
}
export interface NpcApi {
  list: Npc[];
  spawn(o: NpcSpawn): Npc;
  get(id: string): Npc | undefined;
  /** 0..1 street life density. */
  setAmbient(d: number): void;
}

export type VehicleKind = 'corolla' | 'taxi' | 'hilux' | 'police' | 'van' | 'truck' | 'motorbike' | 'zarang';
export interface VehicleSpawn {
  x: number;
  z: number;
  y?: number;
  yaw?: number;
  color?: number;
  id?: string;
  locked?: boolean;
  health?: number;
  story?: boolean;
  /** body on the same base: wagon, jeep, minibus, jingle, tanker, cargo, tractor, bicycle */ look?: string;
}
export interface VehicleAi {
  /** 'path' drives waypoints; 'flee' runs along waypoints and reacts to the player; 'chase' hunts the target; 'park' stops. `speed` of 'path' may get less while he drives, never more than at the start. */
  mode: 'path' | 'flee' | 'chase' | 'park';
  points?: [number, number][];
  loop?: boolean;
  speed?: number;
  target?: () => V3;
  /** flee only: a race rider. Never waits for the player, rides round people and slower riders. grip: 1 = brakes as late as a careful thief, lane: metres right of the middle, wide: how far beside it he may pass where there is no road. `speed` and these may change while he rides. */
  race?: { grip: number; lane: number; wide?: number };
  /** path only: goes round slow ones in front, a bicycle or a donkey cart, when nobody comes the other way. */
  passes?: boolean;
}
export interface Vehicle {
  id: string;
  kind: VehicleKind;
  root: THREE.Object3D;
  body: RAPIER.RigidBody;
  /** the body it wears, see VehicleSpawn.look */ look?: string;
  /** no engine: bicycles */ mute?: boolean;
  position: V3;
  yaw: number;
  /** signed m/s along the nose */ speed: number;
  rpm: number;
  throttle: number;
  skid: number;
  surface: Surface;
  health: number;
  maxHealth: number;
  /** bullets stay outside */ readonly proof?: boolean;
  dead: boolean;
  locked: boolean;
  driver: 'player' | 'ai' | null;
  story: boolean;
  /** Bed or seat anchor for cargo, local space. */
  cargo: THREE.Object3D;
  setAi(ai: VehicleAi | null): void;
  damage(n: number): void;
  repair(): void;
  horn(): void;
  remove(): void;
}
export interface VehiclesApi {
  /** dust, smoke and snow in the air */ readonly fx: import('../vehicles/fx').Fx;
  list: Vehicle[];
  spawn(kind: VehicleKind, o: VehicleSpawn): Vehicle;
  get(id: string): Vehicle | undefined;
  nearest(p: V3, r: number): Vehicle | null;
  enter(v: Vehicle): void;
  exit(): void;
  setTraffic(d: number): void;
  /** Police heat, 0..3. */
  wanted: number;
  addHeat(n: number): void;
  clearHeat(): void;
  heatEnabled: boolean;
  /** The parked vehicle in a street row that covers this point, if any. pad: extra space in metres. */
  parkedAt(x: number, z: number, pad?: number): { x: number; z: number; yaw: number; kind: VehicleKind } | null;
  /** Keeps a place free of parked rows. r: metres. */
  keepClear(x: number, z: number, r: number): void;
  /** A free place to stand beside a car, metres to its left and to its front of its middle, or null. */
  stand(v: Vehicle, left: number, front: number): V3 | null;
  /** Before a car is made by the name of its look: over when the files of these looks, or of all that come after the title, are there. null: they are already. */ need(looks?: readonly string[]): Promise<unknown> | null;
  /** These looks, or all that come after the title, can be made now. Asks for nothing. */ has(looks?: readonly string[]): boolean;
  /** Somebody may want a car of this look in a moment: it is made ready beside the game. */ soon(look: string): Promise<void>;
  /** A new car of this look stands on a free place near the player, in the next colour of its list, and the one before it is gone. 'in': he sits in one, and it only changes colour. 'none': no room anywhere near. */ bring(look: string): Promise<'here' | 'in' | 'none'>;
  /** Fire and a loud bang at a place; hurts who stands near. With a vehicle: that one burns out. */ burst?(p: V3, v?: Vehicle): void;
  /** Shortest road route between two points as x,z waypoints. */
  route(from: V3, to: V3): [number, number][];
}

export interface MarkerOpts {
  id: string;
  pos: V3 | (() => V3);
  label?: Pair;
  /** in the picture only from this near, in metres; the maps always show it. Nobody is sent there, unless `map` is set too */ near?: number;
  kind?: 'objective' | 'story' | 'enemy' | 'vehicle' | 'place';
  /** world light column */ beam?: boolean;
  /** a small thing on the ground: the sign stands low over it, until he is beside it */ small?: boolean;
  /** on the maps only, with `near` also in the picture from that near */ map?: boolean;
  /** Facing, drawn as a sight cone on the minimap. */ facing?: () => number;
  /** Sight cone length in metres; a function gives it as it is now, for him as he stands or creeps there. */ sight?: number | (() => number);
}
export interface UiApi {
  /** All notices go, also those that wait: what they say is no longer true. */ sweep(): void;
  prompt(text: Pair | null, key?: string): void;
  objective(text: Pair | null, detail?: Pair): void;
  /** What a whole mission is about, over every goal; each new goal then first comes large into the middle. */ purpose(text: Pair | null): void;
  /** The goal on the screen is reached: a tick, then it makes room for the next one. */ did(): void;
  /** Shows or hides how the goal is done, once that is known. */ hint(on: boolean): void;
  /** The goal, its hint and its marker light up again. */ remind(): void;
  /** One button to press now, in the middle below the hero. With `done` it goes with a tick. */ teach(text: Pair | null, done?: boolean): void;
  /** The way to a far goal, on the ground and on the small map: along the roads (true), by these points, or none (false). null: only on the map, as between missions. `ground` false: a mission's way stands on the maps alone. */ way(
    w: boolean | [number, number][] | null,
    ground?: boolean,
  ): void;
  /** Metres still to go to the goal, along its way; null without a place. */ far(): number | null;
  /** One spoken line; resolves when done or skipped. dari is Persian script and says the same; a Pair holds both. It stays at least `secs`, and never shorter than it takes to read. */
  say(speaker: string, text: string | Pair, dari?: string, secs?: number): Promise<void>;
  /** A word about what is happening right now: left out while somebody else is still speaking, and then it answers false. */ remark(
    speaker: string,
    line: Pair,
  ): boolean;
  /** A warning that helps only now: it comes at once, before everything else that is or waits to be said. */ warn(speaker: string, line: Pair): void;
  toast(title: Pair, body?: Pair, whole?: boolean, now?: boolean): void;
  /** The same, but not before the screen has been calm for a while, and only between missions. */ later(title: Pair, body: Pair): void;
  banner(title: string, sub?: Pair, kind?: 'start' | 'pass' | 'fail'): void;
  /** The end of a mission in the middle of the screen, with a few facts. Over when read, or with Enter: then it answers true. */ card(
    title: string,
    sub: Pair,
    kind: 'pass' | 'fail',
    o?: { facts?: Fact[]; /** what to do better */ tip?: Pair; /** how near he was */ close?: Close; key?: Pair; secs?: number },
  ): Promise<boolean>;
  mark(m: MarkerOpts): void;
  unmark(id: string): void;
  timer(secs: number | null): void;
  /** One big word in the middle for a moment: 3, 2, 1, go. */
  count(text: string, secs?: number): void;
  meter(label: Pair | null, v?: number, max?: number): void;
  /** Points of a drift, under the top of the screen: `how` is x2, x3, done or lost. null takes them away. */ score(n: number | null, how?: string): void;
  fade(to: 0 | 1, secs?: number): Promise<void>;
  /** see ui/index.ts */ cover(on: boolean, secs?: number): void;
  /** The picture is black, or on its way there. */ readonly black: boolean;
  letterbox(on: boolean): void;
  hud(on: boolean): void;
  readonly blocking: boolean;
  /** Clears objective, subtitles, prompt, timer, meter, markers, letterbox. */
  reset(hints?: boolean): void;
  /** Other words for the line that is on the screen now. */
  reword(line: Pair): void;
  /** Empties the subtitle queue; pending lines resolve. */
  hush(): void;
  /** somebody speaks, or waits to speak */ readonly talking: boolean;
  /** the title of a mission stands on the screen, and hides the goal */ readonly titled: boolean;
  /** Something laid over the view, under everything else on the screen. null takes it away. */
  over(e: HTMLElement | null): void;
  /** The map in the corner; off where nobody could read one. A new mission has it back. */
  chart(on: boolean): void;
  /** The frame of the raised camera turns gold when the picture would be right. */
  photoGood(good: boolean): void;
  /** Shutter flash and a print of the current frame. */
  /** the flash, a print in the corner and a picture in the album; place: its page in the guide book */ snap(caption: string, place?: string): void;
  /** Full credits roll; resolves at the end or when skipped. */
  credits(): Promise<void>;
}
export interface MissionsApi {
  index: number;
  active: string | null;
  start(id: string): void;
  restart(): void;
  save(): void;
  /** false while a mission with a fight runs */ readonly kids: boolean;
  /** name of whoever leads the mission, English and Dari */ readonly hero: readonly [string, string];
  /** Story missions in order, for the map and the title screen. */
  readonly list: MissionInfo[];
  /** why he is doing this, while a mission runs */ readonly why: Pair | null;
  readonly hasSave: boolean;
  newGame(): void;
  resume(): void;
  /** saves and goes to another city (src/city); at: where he gets out there */ depart(
    to: import('../city/types').CityId,
    at?: import('../city/types').Spot | null,
  ): void;
  /** the road to another city, with its scenes */ readonly journey?: { readonly busy: boolean; leave(to: import('../city/types').CityId): Promise<void> };
  readonly sherds: number;
  readonly money: number;
}
export interface MissionInfo {
  id: string;
  title: string;
  dari?: string;
  sub: Pair;
  x: number;
  z: number;
  done: boolean;
  open: boolean;
}

export interface SoundOpts {
  pos?: V3;
  vol?: number;
  rate?: number;
  ref?: number;
  /** loop only: a single toot held on */ held?: boolean;
}
export interface LoopHandle {
  set(o: { vol?: number; rate?: number; pos?: V3 }): void;
  stop(fade?: number): void;
}
/** Somebody who speaks from his place in the world. */
export interface VoiceHandle extends LoopHandle {
  /** how long the recording is, in seconds */ readonly secs: number;
  /** how loud he is just now, 0..1, for his mouth */ level(): number;
}
export type ActionMood = 'hide' | 'search' | 'fight' | 'chase';
export type Volume = 'master' | 'music' | 'action' | 'sfx' | 'voice';
/** How a line is spoken, or what it comes through. */
export type VoiceWay = 'talk' | 'low' | 'whisper' | 'shout' | 'phone' | 'radio' | 'radios' | 'door';
/** The spoken lines of a mission: `<base><file>.m4a`, and `<base>list.json` names the files that are there. */
export interface VoiceSet {
  base: string;
  /** who ('*': whoever says it), the words as on the screen, the file, how */ lines: [who: string, text: string, file: string, way: VoiceWay][];
  /** whose mouth it comes from, or several places at once; null: the hero's */ from(file: string, who: string): (() => V3 | null) | (() => V3 | null)[] | null;
  /** many files: each is fetched when it is first wanted */ lazy?: boolean;
  /** said in the din of a big city: as loud as the people round him (this much), and the city is not turned down for it */ din?: number;
  /** these files are fetched at once, before all others; they must be there */ first?: string[];
  /** asked for every line; false: none of them is heard now */ when?(): boolean;
  /** the recording of a line in this speaker's own voice; where there is none, the plain one is heard */ as?(file: string, who: string): string;
}
export interface Spoken {
  /** how long it is; 0 until it is unpacked */ readonly secs: number;
  readonly on: boolean;
  /** 0 .. 1, now */ readonly level: number;
  /** s of it that have come out of the loudspeaker by now; null while none of it plays */ readonly heard: number | null;
  stop(fade?: number): void;
}
export interface AudioApi {
  /** spoken lines */ readonly voices?: {
    add(id: string, set: VoiceSet | null): Promise<void>;
    ready(who: string, text: string): boolean;
    long(who: string, text: string): Promise<number>;
    busy(aside?: boolean): boolean;
    say(who: string, text: string, near?: (() => V3 | null) | null): Spoken | null;
  };

  play(name: string, o?: SoundOpts): void;
  /** where and when strangers don't speak to him: on a hill above the city, in the empty street at night */ lone?(): boolean;
  /** is there such a sound */ has?(name: string): boolean;
  loop(name: string, o?: SoundOpts): LoopHandle;
  /** fetches these sounds and says whether all of them are here */ ready?(names: string[]): boolean;
  /** seconds of the audio clock: it stands still while nothing can be heard */ clock?(): number;
  /** a recorded voice from its place, dulled by distance and walls all the while; `at`: from this second on. null: it cannot be heard now */ voice?(
    name: string,
    o: { pos: V3; vol?: number; at?: number },
  ): VoiceHandle | null;
  /** In Sangar one 'tense' is enough: the piece rises and sinks by itself with the danger. 'chase': he runs. null: no music, but a fight has its own; for bread and goodbyes. 'quiet': none, not even in a fight. */ music(
    state: 'title' | 'explore' | 'tense' | 'quiet' | 'chase' | 'finale' | null,
  ): void;
  /** the music asked for last: 'chase' while he fights or flees */ readonly mood?: string | null;
  duck(on: boolean): void;
  /** car radio: on or to the next station, after the last one off */ radio(to: 'next' | 'off' | 'song'): void;
  /** the player's own music folder, on this computer only */ readonly mine?: {
    state: 'none' | 'asleep' | 'ready';
    name: string;
    count: number;
    choose(other?: boolean): Promise<string>;
    forget(): void;
  };
  /** Sangar's score. Without this call it follows the fight by itself. 'auto': by itself again; null: silence. won and lost play once. front 0..1: how much other fighting is heard far off. */ action?(
    mood: ActionMood | 'auto' | null,
    o?: { front?: number },
  ): void;
  /** 0..1, told again and again while it lasts: how nearly somebody the fight does not know has found him; 1: found */ danger?(k: number): void;
  setVolume(kind: Volume, v: number): void;
  /** sounds that only this mission has (its sounds.json), fetched now; rejects if a name is taken. base: folder of the files, or `url` in an entry */ add?(
    id: string,
    list: Record<string, object>,
    base?: string,
  ): Promise<void>;
  /** the mission is over */ forget?(id: string): void;
  /** fetches the sounds of a kind of scene beforehand, so that its first shot is heard */ prepare?(what: 'her' | 'guns' | 'wolf' | 'town'): Promise<void>;
}

export interface HeritageApi {
  /** 0 off .. 1 full: the light projection of Salsal in the big niche (finale). */
  setProjection(v: number): void;
  /** Both figures as they stood, in stone, for old pictures. Resolves when they are there. */
  old(on: boolean): Promise<void>;
  /** A lamp to carry about at night: move `pos`, `k` 0 out .. 1 burning. There is one; false gives it back. */
  lantern(on: boolean, tone?: THREE.Color): { pos: V3; k: number } | null;
  /** Metres that a point is in the rock of the Buddha cliff as it is drawn from near; below 0 it is before it. */
  sunk(x: number, y: number, z: number): number;
}

export interface Events {
  'vehicle:enter': { v: Vehicle };
  'vehicle:exit': { v: Vehicle };
  'vehicle:crash': { v: Vehicle; power: number; pos: V3 };
  'vehicle:dead': { v: Vehicle };
  'vehicle:hit': { a: Vehicle; b: Vehicle; power: number };
  'npc:hit': { npc: Npc; pos: V3; /** he had his arms up */ blocked?: boolean };
  'npc:down': { npc: Npc };
  /** his blow is on its way */ 'npc:swing': { pos: V3 };
  'npc:talk': { npc: Npc };
  /** the player lent somebody a hand */ 'folk:helped': { who: string };
  'player:damage': { n: number; from?: THREE.Vector3 };
  'player:dead': Record<string, never>;
  'player:punch': { pos: V3; hit: boolean };
  /** the fist starts */ 'player:swing': { pos: V3 };
  /** a blow on his raised arms; parry: just in time */ 'player:block': { pos: V3; parry: boolean };
  /** a falling body reaches the ground */ 'body:fall': { pos: V3 };
  'player:land': { speed: number };
  footstep: {
    pos: V3;
    surface: Surface;
    run: boolean;
    player: boolean;
    /** the hero's alone */ gait?: 'crouch' | 'walk' | 'run' | 'sprint';
    /** and his speed, m/s */ v?: number;
  };
  /** the hero breathes so hard that one hears it: 0..1 */ 'body:breath': { out: boolean; hard: number };
  /** the hero's hands and body on something, only in the test fight; hard: 0..1 */ 'body:move': {
    kind: 'vault' | 'climb' | 'land' | 'kneel' | 'slide';
    pos: V3;
    surface: Surface;
    hard: number;
  };
  /** the test fight changed version or began again */ 'next:change': Record<string, never>;
  'mission:start': { id: string; title: string };
  'mission:pass': { id: string; title: string };
  'mission:fail': { id: string; reason: string };
  'game:start': Record<string, never>;
  'game:pause': { on: boolean };
  'game:end': Record<string, never>;
  wanted: { level: number };
  photo: { pos: V3; dir: V3 };
  crime: { kind: string; heat: number };
  /** caught by the police */ busted: Record<string, never>;
  /** The player held Enter to skip a whole cutscene. */
  'scene:skip': Record<string, never>;
  /** A tile of the valleys outside the town (world/valley) was loaded or dropped. */
  'valley:enter': { i: number; k: number };
  'valley:leave': { i: number; k: number };
}
export type EventKey = keyof Events;

/** storm: thunder and lightning; dust: a dust storm; blizzard: snow with hard wind */
/** Hours that can be picked for free play; they follow the sun of the season. */
export type DayPart = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'golden' | 'sunset' | 'dusk' | 'night';
export type WeatherKind = 'clear' | 'fair' | 'windy' | 'shower' | 'fresh' | 'storm' | 'fog' | 'dust' | 'snow' | 'blizzard';
export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';
/** On `g.sky`. Changes by itself in free roam only; missions always get dry, calm weather. All numbers run smoothly from 0 to 1. */
export interface Weather {
  kind: WeatherKind;
  /** falling now */ rain: number;
  /** 0.25 is a normal day */ wind: number;
  /** in the air */ dust: number;
  /** ground and roofs; stays a while after rain */ wet: number;
  /** falling now */ snow: number;
  /** snow on the ground */ lie: number;
  readonly season: SeasonName;
  /** the numbers of the season */ readonly look: import('../world/season').Look;
  /** share of the tyres' and shoes' hold that is left here: 1 on dry ground */ grip(s: Surface): number;
  /** What a mission plays in. null: free roam, by the calendar and the settings. With no season given a mission is in summer. */ scene(
    s: { season?: SeasonName; weather?: WeatherKind } | null,
  ): void;
  /** Forces one weather (null: by itself again); secs = time to change. */ setWeather(k: WeatherKind | null, secs?: number): void;
}

export interface Settings {
  quality: 'low' | 'medium' | 'high' | 'ultra';
  sens: number;
  invertY: boolean;
  master: number;
  music: number;
  /** the score of a fight */ action: number;
  sfx: number;
  voice: number;
  /** Dari beside the English */ dari: boolean;
  /** how the switch DARI stood when this was saved */ dariWas?: boolean;
  /** the season of free roam; auto goes round by itself after the first story */ season?: 'auto' | SeasonName;
  /** the hour free roam stands still at; auto: the clock runs */ hour?: 'auto' | DayPart;
  /** the weather of free roam; auto: it changes by itself */ weather?: 'auto' | WeatherKind;
}

export interface Game {
  engine: Engine;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  physics: Physics;
  input: Input;
  assets: Assets;
  world: World;
  sky: Sky;
  /** Long sums about the whole map, only while the game loads. */ beside: Beside;
  terrain: Terrain;
  interact: InteractApi;
  /** how the town lives in Sangar's free play (game/town) */ town: import('../game/town/types').TownApi;
  player: PlayerApi;
  npcs: NpcApi;
  vehicles: VehiclesApi;
  ui: UiApi;
  missions: MissionsApi;
  audio: AudioApi;
  heritage: HeritageApi;
  settings: Settings;
  saveSettings(): void;
  /** Seconds of unpaused play. */
  time: number;
  paused: boolean;
  started: boolean;
  /** Speed of the game's clock, 1 is normal. Only fight/direct.ts sets it, for the slow moment at the end of a fight. */ rate: number;
  /** Behind a black picture: time nearly stands still while the world round the player is made. */ still?: boolean;
  /** URL parameters, used by the QA tools. */
  q: URLSearchParams;
  on<K extends EventKey>(k: K, f: (e: Events[K]) => void): () => void;
  emit<K extends EventKey>(k: K, e: Events[K]): void;
  setPaused(on: boolean): void;
}

/** Mapped things beside roads and houses, optional parts of world.json (tools/geo/roads3.py). p = x,z pairs; d = Dari name, may be ''. */
export interface MapWall {
  k: 'wall' | 'fence';
  h: number;
  p: number[];
}
export interface MapArea {
  k: 'cemetery' | 'park' | 'school' | 'hospital' | 'university' | 'parking' | 'pitch' | 'grass' | 'fuel' | 'airport' | 'ruins' | 'yard';
  n: string;
  d: string;
  p: number[];
}
/** k: tower, mast, gate, crossing, roundabout, tree, fuel, parking, bus_station, sign, tomb, shrine, viewpoint */
export interface MapPoint {
  k: string;
  x: number;
  z: number;
  n: string;
}
export interface MapStream {
  w: number;
  p: number[];
}
declare module '../world/world' {
  interface WorldJson {
    walls?: MapWall[];
    areas?: MapArea[];
    points?: MapPoint[];
    streams?: MapStream[];
  }
  /** s: mapped surface ('asphalt', 'concrete', 'dirt', 'gravel'); en, d: English and Dari name */
  interface Road {
    s?: string;
    en?: string;
    d?: string;
  }
  /** c: finer class than k (see tools/geo/buildings3.py) */
  interface Building {
    c?: string;
  }
}
