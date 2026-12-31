import type { Pair } from '../../../../core/read';
/** What is shown in the fight at the post and with the gun truck. */
type Goal = [title: Pair, how: Pair];
export const AIM = {
  ready: [['Get ready'], ['They are coming. Take the machine gun out of the crate and find cover']],
  armed: [['Get ready'], ['They are coming. Find cover']],
  hold: [['Hold the police post'], ['Shoot from cover, then change your place before they come round it']],
  trap: [['Set a trap for the gun truck'], ['Take the gas bottle from the bolani stall and put it into the ring']],
  wait: [['Shoot the gas bottle'], ['Get away from it, and shoot when the gun truck stands beside it']],
  stop: [['Stop the gun truck'], ['Stay behind a wall while it shoots. While the gunner loads, shoot him or the engine']],
} satisfies Record<string, Goal>;
export const TAKE: Pair = ['Take the machine gun'];
/** The first runner of the game, as he sets out. */
export const RUNNER: Pair = ['A runner is coming. Watch your side'];
export const LOST = {
  men: ['Nobody can hold one place for long. Shoot from cover, then go to the next one.'],
  runner: ['A runner comes round to your side. Shoot him while he is in the open, or go to the next cover.'],
  truck: ['Sandbags only stop the heavy gun for a few seconds. Go behind a wall while it shoots, and shoot while the gunner loads.'],
} satisfies Record<string, Pair>;
