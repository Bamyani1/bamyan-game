/** How near he was when he lost, for the card after it: one true number for the part of the step he was in, and his best try since the checkpoint. Nothing here is rounded in his favour. */
import { ahead, long } from '../ui/way';
import { digits, type Close, type Pair } from '../core/read';
const many = (one: string, more: string) => (n: number): Pair => [`${n} ${n === 1 ? one : more}`];
/** What is counted, and how it is said. */
const SAY = {
  men: many('man left', 'men left'),
  foes: many('enemy left', 'enemies left'),
  people: many('person still to come', 'people still to come'),
  hits: many('hit to go', 'hits to go'),
  blows: many('blow to go', 'blows to go'),
  trucks: many('truck still to pass', 'trucks still to pass'),
  sacks: many('sack to go', 'sacks to go'),
  metres: (n: number): Pair => [`${n} m to go`, `${digits(n)} متر مانده`],
  /** as the crow flies, where nobody knows the way */ away: (n: number): Pair => [`${n} m away`],
  seconds: many('second to go', 'seconds to go'),
  truck: (n: number): Pair => [`${n}% of the truck left`],
};
export type Unit = keyof typeof SAY;
/** What the right end of the bar is called where the mission gives it no name. */
const END: Record<Unit, Pair> = {
  men: ['All down'],
  foes: ['All down'],
  people: ['All there'],
  hits: ['Stopped'],
  blows: ['Through'],
  trucks: ['All past'],
  sacks: ['All home'],
  metres: ['There'],
  away: ['There'],
  seconds: ['Held'],
  truck: ['Stopped'],
};
const FAR = new Set<Unit>(['metres', 'away']);
/** A goal so near from the start tells nothing. */
const SHORT = 12;
interface Part {
  id: string;
  unit: Unit;
  left: () => number;
  end: Pair;
  all: number;
  /** what all is, where it is known; else the first number, and for things that are counted the most there were */ of?: () => number;
  /** a goal of its own accord: makes way for what the mission itself counts */ own: boolean;
}
/** One try: the parts he got through, and how far he was in the last one. */
export interface Try {
  through: string[];
  id: string;
  k: number;
  /** the number he reads */ n: number;
  say: Pair;
}
/** Metres from `p` to the end of a way, along it. */
export const along = (way: [number, number][], p: { x: number; z: number }) => {
  const { rest, off } = ahead(way, p.x, p.z);
  return long(rest) + off;
};
export class Nearness {
  private part: Part | null = null;
  private through: string[] = [];
  /** From here on this counts. Without `own` it stands until it is 0 or the step ends. */
  begin(step: string, unit: Unit, left: () => number, o: { end?: Pair; of?: number | (() => number); own?: boolean } = {}) {
    this.done();
    const old = this.part,
      end = o.end ?? END[unit],
      name = `${step}/${unit}/${end[0]}`;
    if (old && !old.own) {
      /* said again: it goes on. Something else: the mission has moved on */ if (o.own || old.id.split('#')[0] === name) return;
      this.end();
    }
    const of = typeof o.of === 'number' ? () => o.of as number : o.of,
      n = this.through.filter((q) => q.split('#')[0] === name).length;
    this.part = { id: n ? `${name}#${n}` : name, unit, left, end, all: of?.() ?? 0, of, own: !!o.own };
    this.tick();
  }
  /** Reached, or given up for something else: `own` ends only what a goal began by itself. */
  end(own = false) {
    const p = this.part;
    if (!p || (own && !p.own)) return;
    this.through.push(p.id);
    this.part = null;
  }
  /** At a checkpoint nothing before it counts. */
  clear() {
    this.part = null;
    this.through = [];
  }
  private done() {
    if (this.part && !this.part.own && this.part.all > 0 && this.part.left() <= 0) this.end();
  }
  tick() {
    const p = this.part;
    if (!p) return;
    if (p.of) p.all = p.of();
    else if (!p.all || !FAR.has(p.unit)) p.all = Math.max(p.all, p.left());
  }
  /** He has lost: what the card shows, and the best try from now on. */
  lost(best: Try | null): { close?: Close; best: Try | null } {
    this.tick();
    this.done();
    const p = this.part,
      l = p ? Math.max(0, p.left()) : 0;
    /* between two parts there is no number: only what he got through counts */ if (!p || !(p.all > 0))
      return { best: best && best.through.length >= this.through.length ? best : { through: [...this.through], id: '', k: 0, n: 0, say: [''] } };
    const k = Math.min(1, Math.max(0, 1 - l / p.all)),
      n = Math.ceil(p.unit === 'truck' ? (l / p.all) * 100 : l),
      say = SAY[p.unit](n),
      now: Try = { through: [...this.through], id: p.id, k, n, say },
      past = !!best?.through.includes(p.id),
      same = best?.id === p.id,
      top = past || (same && best!.k >= k) ? best! : now,
      /* neither better nor worse, unless the bar and the number both say so */ even = same && (k - best.k) * (best.n - n) <= 0,
      nearest = !!best && !even && (now.through.includes(best.id) || (same && best.k < k)),
      line = past ? { k: 1, say: ['got past this'] as Pair } : same && !even && !nearest ? { k: best.k, say: best.say } : undefined;
    /* it began beside the goal: that says nothing */ if (FAR.has(p.unit) && p.all < SHORT) return { best: top };
    return { close: { k, now: say, end: p.end, best: line, first: nearest }, best: top };
  }
}
