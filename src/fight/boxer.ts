import type { Rig } from '../actors/rig';
import { moves } from './clips';
import { Feet } from './feet';
/** One blow of the recorded boxer, as those who strike need it. */
export interface Blow {
  clip: string;
  /** s into the clip when it lands */ hit: number;
  /** how far from the middle of the other man he stands then */ off: number;
  /** 1 left fist, -1 right, 0 a foot */ side: 1 | -1 | 0;
  limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot';
}
/** Left, right, left: the third one is the hard one. */
const ROWS = [
    ['b_jab_l', 'b_cross_r', 'b_hook_l'],
    ['b_jab_l2', 'b_cross_r2', 'b_upper_l'],
    ['b_jab_l', 'b_cross_r2', 'b_hook_l'],
    ['b_jab_l2', 'b_cross_r', 'b_upper_l'],
  ],
  HARD = ['b_hook_r', 'b_upper_r'],
  KICKS = ['b_kick_front', 'b_kick_side_l2'],
  /** an opponent's, which one sees coming: they are drawn back far */ LEFT = ['b_hook_l', 'b_upper_l'],
  RIGHT = ['b_hook_r', 'b_upper_r'],
  FEET = ['b_kick_side_l', 'b_kick_front', 'b_kick_body_r2'];
const blows = new Map<string, Blow | null>();
/** Null: it was not recorded, or is not loaded. */
export function blow(clip: string): Blow | null {
  const had = blows.get(clip);
  if (had) return had;
  const m = moves.get(clip);
  if (!m?.limb) return null;
  const side = m.limb === 'L_Hand' ? 1 : m.limb === 'R_Hand' ? -1 : 0,
    /* a kick carries him forward before it lands */ gone = m.way ? m.way[Math.min(m.way.length / 3 - 1, Math.round(m.hit * 30)) * 3] : 0,
    b: Blow = { clip, hit: m.hit, off: m.reach - gone + (side ? 0.2 : 0.16), side, limb: m.limb };
  blows.set(clip, b);
  return b;
}
const one = (l: string[], n: number) => blow(l[n % l.length]);
/** The hero's next blow: the `n`-th of a row, `row` of them so far. */
export const next = (kind: 'row' | 'hard' | 'kick', n: number, row: number) => (kind === 'row' ? one(ROWS[row % ROWS.length], n) : one(kind === 'hard' ? HARD : KICKS, row));
/** An opponent's, for what the old clip was called. */
export const slow = (clip: string) => one(clip === 'kick' ? FEET : clip === 'punch_l' ? LEFT : RIGHT, (Math.random() * 6) | 0);

/** The body of somebody who fights with his fists: guard, handovers and feet. */
export class Boxer {
  private feet = new Feet();
  private t = 0;
  constructor(readonly r: Rig) {}
  /** The recordings are there. */ get can() {
    return this.r.lib.clips.has('b_ready');
  }
  /** Each picture before he is posed. `on`: he is in a fight; `stands`: his feet belong to it, not to his steps. */
  step(on: boolean, stands: boolean, dt: number) {
    const r = this.r;
    this.t = on && this.can ? 1.5 : this.t - dt;
    const live = this.t > 0;
    r.fights(live);
    this.feet.on = live && on && stands;
    if (live) r.footing = this.feet;
    else if (r.footing === this.feet) r.footing = null;
  }
  /** Fists up over whatever his legs do; `soft`: s it takes. */
  guard(soft = 0.25) {
    const r = this.r;
    if (this.can) void r.play('b_ready', { upper: true, loop: true, from: r.guardT, soft, fade: soft, fadeOut: 0.25 });
    else void r.play('punch_l', { upper: true, from: 0, to: 0.02, speed: 0.01, hold: true, fade: soft });
  }
  strike(b: Blow, from: number, rate: number, upper: boolean, soft: number) {
    void this.r.play(b.clip, { speed: rate, from, soft, fade: Math.min(0.1, soft), fadeOut: 0.2, upper });
  }
  /** The foot that is ahead steps in with the blow. */
  lunge(yaw: number, time: number) {
    this.feet.lunge(yaw, time);
  }
}
