import type { Rank } from '../actors/people';
import type { GunId } from './types';
/** The types of the enemy, one row each: look, gun, behaviour and weakness together. A weakness is a time, a side or a distance, never a gun. foe.ts makes men of them. */
export type Kind = 'guard' | 'runner' | 'gunner' | 'sharp';
/** How he differs from a guard; what is not named stays as it is for everybody. */
export interface Ways {
  /** Who goes round, near and up to him. first: he before the others, sooner, also alone; last: only when nobody else is left; never */ goes?: 'first' | 'last' | 'never';
  /** × pace when he runs */ pace?: number;
  /** s behind the same piece of cover at most, from .. to, but where he has come to the side */ stay?: [number, number];
  /** m from the player where he ends when he goes round: best, at most; and how much he minds being seen on the way */ side?: [number, number, number];
  /** m: further off than this he keeps down as long as others shoot */ shy?: number;
  /** m: nearer than this he does not come to find him */ least?: number;
  /** shots until he puts in a new belt, although the old one is not empty */ belt?: number;
  /** s he goes on shooting at the place where he lost him; × the pause between two bursts */ pin?: number;
  rest?: number;
  /** shots in a row, from .. to */ row?: [number, number];
  /** × chance of a hit on somebody whose legs nothing hides */ free?: number;
  /** rad/s: no faster does his barrel come round */ turn?: number;
  /** health a hit of his takes from the player, wherever it goes in; never more than MOST */ wound?: number;
  glass?: Glass;
}
/** One aimed shot after another through a scope. */
export interface Glass {
  /** s it glints before each shot */ glint: number;
  /** s from shot to shot, from .. to */ every: [number, number];
  /** s he goes on aiming at the corner where he lost him */ hold: number;
  /** chance of a hit before the rules of fair.ts; with the player this near, m; and after he moved this far since the glint began, m */ hit: number;
  near: [number, number];
  moved: [number, number];
  /** m he sees through it by day once he is awake, but only within `cone` */ far: number;
  /** rad to each side he sees well while he aims, and × the seconds until he notices what is beside it */ cone: number;
  late: number;
}
export interface Row extends Ways {
  /** in ARMY of actors/people.ts */ rank: Rank;
  gun: GunId;
  health: number;
  skill: number;
  press: number;
  grenades: number;
}
/** No shot of a type takes more of the player's 100, not even on hard. */
export const MOST = 50;
export const KINDS: Record<Kind, Row> = {
  /** the measure: everything as for a man without a type */
  guard: { rank: 'soldier', gun: 'ak', health: 90, skill: 0.5, press: 0.5, grenades: 1 },
  /** drives out who sits behind one wall; light, and in the open while he runs */
  runner: {
    rank: 'raider',
    gun: 'mp5',
    health: 60,
    skill: 0.6,
    press: 0.9,
    grenades: 0,
    goes: 'first',
    pace: 1.2,
    stay: [4, 7],
    side: [6, 11, 2.5],
    shy: 22,
    rest: 0.5,
    row: [4, 7],
    wound: 20,
  },
  /** holds the open ground; loads for 5.6 s, walks slowly and cannot follow who runs across him close by */
  gunner: {
    rank: 'gunner',
    gun: 'pkm',
    health: 120,
    skill: 0.3,
    press: 0.1,
    grenades: 0,
    goes: 'last',
    least: 20,
    belt: 40,
    pin: 6,
    free: 1.6,
    turn: 0.35,
  },
  /** hits far off who stands still or looks twice round the same corner; his glass gives him away, and close by he is slow */
  sharp: {
    rank: 'marksman',
    gun: 'svd',
    health: 70,
    skill: 0.65,
    press: 0,
    grenades: 0,
    goes: 'never',
    least: 20,
    turn: 0.5,
    wound: 46,
    rest: 1.2,
    glass: { glint: 1, every: [2.5, 3], hold: 2, hit: 0.85, near: [14, 0.35], moved: [2.5, 0.12], far: 120, cone: 0.4, late: 4 },
  },
};
const NONE: Ways = {};
/** What is special about this one; nothing for a man without a type. */
export const ways = (f?: { kind?: Kind } | null): Ways => (f?.kind ? KINDS[f.kind] : NONE);
