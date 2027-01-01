import type { Pair } from '../../core/read';
import type { Order } from '../../actors/week';
import type { Mood } from '../../actors/day';
import type { City, Town } from '../sangar/info';
/** On `g.town`: how a town lives in Sangar's free play. While `state` is null the old game runs as ever. */
export interface TownApi {
  /** in their hands, or asleep */ readonly held: boolean;
  /** soldiers stop or chase him, or have him */ readonly hunted: boolean;
  /** they run after him or fight him */ readonly chased: boolean;
  /** on the road to the lakes or back: nobody takes him */ travelling: boolean;
  /** metres to the nearest soldier on his feet, from there or from the hero */ guards(p?: { x: number; z: number }): number;
  readonly state: Town | null;
  /** the hero stands in the town already; what the save says about it */ enter(state: Town, city?: City): void;
  leave(): void;
}
/** What holds in a town in one state. Hours are hours of the clock. */
export interface Rules {
  order: Order;
  mood: Mood;
  /** nobody may be outside between these hours */ curfew: [from: number, to: number] | null;
  /** pairs of soldiers round the player */ patrols: number;
  /** the loudspeaker: hour and words */ loud: [number, Pair][];
}
/** A town on the map: where the posts stand (a point on the road they bar) and where only a loudspeaker hangs. */
export interface Place {
  /** what the voice on the telephone calls it */ name: Pair;
  posts: [x: number, z: number][];
  horns: [x: number, z: number][];
  /** ways on foot round a crossing, one for each post that has one: for missions that send a patrol there */ rounds?: [x: number, z: number][][];
}
