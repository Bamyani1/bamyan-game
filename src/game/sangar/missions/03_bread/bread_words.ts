import type { Pair } from '../../../../core/read';
/** Goals, keys and losses at the rock and at the truck. Everything spoken stands in lines.ts. */
export const ROCK_SAYS = {
    go: ['Look under the low rock'] as Pair,
    gun: ['Lay your gun on the ground'] as Pair,
    lay: ['Lay the gun down'] as Pair,
    offer: ['Bring him the bread'] as Pair,
    come: ['Hold {W} to come closer, only while he looks away'] as Pair,
    still: ["Don't move until the light is gone"] as Pair,
    leg: ['Bind his leg'] as Pair,
    kneel: ['Kneel down beside him'] as Pair,
    bind: ['Hold {H} to clean the leg and bind it'] as Pair,
    scarf: ['Take the scarf'] as Pair,
    take: ['Take it'] as Pair,
    arm: ['Take your gun'] as Pair,
    up: ['Go up the hill with Gorgak'] as Pair,
  },
  LIGHT: [why: Pair, tip: Pair] = [['The man above the rock heard you.'], ['Let go of every key while the light is over you.']];
export const TRUCK_SAYS = {
  down: ['Run down to the truck'] as Pair,
  look: ['Look into the crate'] as Pair,
  lid: ['Lift the lid'] as Pair,
  last: ['Open the last crate'] as Pair,
  run: ['Run after the truck'] as Pair,
  hold: ['Hold on'] as Pair,
  scarf: ['Tie the scarf round your neck'] as Pair,
  tie: ['Tie it'] as Pair,
  home: ['Go down with Gorgak'] as Pair,
};
