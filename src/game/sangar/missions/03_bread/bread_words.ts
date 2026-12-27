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
    bind: ['Hold {H} to clean the leg and bind it'] as Pair,
    scarf: ['Take the scarf'] as Pair,
    take: ['Take it'] as Pair,
    arm: ['Take your gun'] as Pair,
    up: ['Go up the hill with Gorgak'] as Pair,
  },
  LIGHT: [why: Pair, tip: Pair] = [['The man above the rock heard you.'], ['Let go of every key while the light is over you.']];
