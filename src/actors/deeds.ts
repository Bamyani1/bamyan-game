import type { Hero } from './player';
import { fix, note } from './keeper';
/** Whose the whole body is. One action has it at a time: it is ended, wherever it is, as soon as a stronger or a later one begins. */
interface Deed {
  name: string;
  /** a higher one ends a lower one; of two equal ones the later goes on */ rank: number;
  /** goes together with */ with?: string[];
  on(h: Hero): boolean;
  end(h: Hero): void;
}
const DEEDS: Deed[] = [
  {
    name: 'fall',
    rank: 5,
    on: (h) => h.down > 0 || !!h.limp || h.state === 'dead',
    end: () => {},
  },
  {
    name: 'board',
    rank: 4,
    on: (h) => h.boarding || !!h.reach.slide,
    end(h) {
      h.reach.unboard();
      h.reach.slide = null;
    },
  },
  { name: 'takedown', rank: 3, on: (h) => !!h.reach.grab, end: (h) => h.reach.letDown() },
  {
    name: 'scene',
    rank: 3,
    with: ['lift', 'kneel', 'setdown'],
    on: (h) => h.busy && !h.sitting && !h.reach.grab && h.down <= 0 && !h.limp && h.riseT <= 0,
    end(h) {
      h.busy = false;
      h.rig?.stop(false, 0.2);
    },
  },
  { name: 'climb', rank: 2, on: (h) => !!h.over.vault, end: (h) => h.over.letGo() },
  {
    name: 'lift',
    rank: 2,
    with: ['scene', 'kneel'],
    on: (h) => !!h.reach.lift,
    end(h) {
      h.reach.lift = null;
      if (h.rig) h.reach.free(h.rig);
    },
  },
  { name: 'slide', rank: 2, on: (h) => h.skid.on, end: (h) => h.skid.end(h.rig, null) },
  { name: 'sit', rank: 2, with: ['setdown'], on: (h) => !!h.sitting, end: (h) => h.unseat() },
  {
    name: 'setdown',
    rank: 1,
    with: ['scene', 'kneel', 'sit'],
    on: (h) => !!h.reach.letGo,
    end(h) {
      h.reach.letGo = null;
      if (h.rig) h.reach.free(h.rig);
    },
  },
  { name: 'kneel', rank: 1, with: ['scene', 'lift', 'setdown'], on: (h) => h.reach.knee, end: (h) => void h.reach.kneel(false) },
  {
    name: 'dodge',
    rank: 1,
    on: (h) => h.dodge > 0,
    end(h) {
      h.dodge = 0;
    },
  },
  { name: 'strike', rank: 1, on: (h) => h.striking, end: (h) => h.endAttack() },
];
/** Clips that are held or go round until somebody ends them, and what he has to be doing for that. */
const sits = (h: Hero) => !!h.sitting || h.riseT > 0 || h.busy || h.posing || h.riding,
  rides = (h: Hero) => h.riding || h.boarding || !!h.aboard || !!h.mount || !!h.reach.slide || h.posing || h.busy,
  WHY: Record<string, (h: Hero) => boolean> = {
    jump_start: (h) => !h.grounded || h.over.leaps,
    fall: (h) => !h.grounded || h.over.air > 0,
    slide_in: (h) => h.skid.on,
    slide_go: (h) => h.skid.on,
    swim_idle: (h) => h.swim.on,
    swim_go: (h) => h.swim.on,
    knockdown: (h) => h.down > 0 || h.state === 'dead' || !!h.limp,
    squat: sits,
    sit_ground: sits,
    sit_chair: sits,
    drive: rides,
    ride: rides,
    photo: (h) => h.camera.mode === 'photo',
    punch_l: (h) => h.guardUp || h.striking,
    block: (h) => h.guardUp,
  };
/** So long a clip may go on without its reason, and he may be taken without a clip, seconds. */
const PATIENCE = 0.3;
export class Deeds {
  /** what he does, and since which picture */ private since = new Map<string, number>();
  private n = 0;
  private late = new Map<string, number>();
  constructor(private h: Hero) {}
  /** What has his body now. */ get now() {
    let best = '',
      k = 0;
    for (const d of DEEDS) if (this.since.has(d.name) && d.rank > k) [best, k] = [d.name, d.rank];
    return best;
  }
  /** Where he is and what he does, in a word, for the notes. */ get state() {
    const h = this.h;
    return (
      this.now ||
      (h.riding ? 'ride' : h.roped ? 'rope' : h.aboard ? 'aboard' : h.swim.on ? 'swim' : h.ski.on ? 'ski' : !h.grounded ? 'air' : h.crouching ? 'low' : h.real > 0.3 ? 'go' : 'stand') +
        (h.posing ? '+pose' : '')
    );
  }
  step(dt: number) {
    const { h, since } = this;
    this.n++;
    const on: Deed[] = [];
    for (const d of DEEDS)
      if (!d.on(h)) since.delete(d.name);
      else {
        if (!since.has(d.name)) since.set(d.name, this.n);
        on.push(d);
      }
    for (const a of on)
      for (const b of on) {
        if (a === b || a.with?.includes(b.name) || !since.has(a.name) || !since.has(b.name)) continue;
        if (a.rank > b.rank || (a.rank === b.rank && since.get(a.name)! > since.get(b.name)!)) {
          note('owner', b.name, a.name);
          if (!fix.on) continue;
          b.end(h);
          since.delete(b.name);
        }
      }
    this.clips(dt);
  }
  private overdue(k: string, bad: boolean, dt: number) {
    const t = bad ? (this.late.get(k) ?? 0) + dt : 0;
    if (t) this.late.set(k, t);
    else this.late.delete(k);
    return t > PATIENCE && t - dt <= PATIENCE;
  }
  private clips(dt: number) {
    const h = this.h,
      r = h.rig;
    if (!r) return;
    const held = r.lasting();
    for (const k of this.late.keys()) if (k !== 'busy' && !held.includes(k)) this.late.delete(k);
    for (const k of held)
      if (WHY[k] && this.overdue(k, !WHY[k](h), dt)) {
        note('clip', k, this.state);
        if (fix.on) r.let(k, 0.25);
      }
    if (this.overdue('busy', h.busy && !h.sitting && !h.reach.grab && h.down <= 0 && !h.limp && h.stun <= 0 && h.riseT <= 0 && !r.whole, dt)) {
      note('clip', 'busy', this.state);
      if (fix.on) h.busy = false;
    }
  }
}
