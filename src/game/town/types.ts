import type { Pair } from '../../core/read';
import type { Order } from '../../actors/week';
import type { Mood } from '../../actors/day';
import type { City, Town } from '../sangar/info';
/** On `g.town`: how a town lives in Sangar's free play. While `state` is null the old game runs as ever. */
export interface TownApi { readonly state: Town | null; /** the hero stands in the town already; what the save says about it */ enter(state: Town, city?: City): void; leave(): void }
/** What holds in a town in one state. Hours are hours of the clock. */
export interface Rules { order: Order; mood: Mood; /** nobody may be outside between these hours */ curfew: [from: number, to: number] | null; /** pairs of soldiers round the player */ patrols: number; /** the loudspeaker: hour and words */ loud: [number, Pair][] }
/** A town on the map: where the posts stand (a point on the road they bar) and where only a loudspeaker hangs. */
export interface Place { /** what the voice on the telephone calls it */ name: Pair; posts: [x: number, z: number][]; horns: [x: number, z: number][] }
