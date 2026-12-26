/** Keeps the player from getting lost: shows a button when it is needed, sees whether a goal comes nearer, and helps again when it does not. */
import type { Game } from '../core/types';
import type { Pair } from '../core/read';
import type { Said } from './run';
/** What a goal can bring with it. */
export interface Help {
  /** a friend says it when the player is stuck: plainly where to go or what to do */ nudge?: Said | Said[];
  /** how much is still to do, for a goal that is not a place: men, boxes, metres */ left?: () => number;
  /** the way there: along the roads, or by these points; false draws none */ way?: false | [x: number, z: number][];
}
export interface Lesson {
  /** shown only while this holds */ when?: () => boolean;
  /** without it: when he has used one of its keys */ done?: () => boolean;
}
/** Seconds without getting nearer, before the first reminder and before the later ones. */
const STUCK = [35, 45, 60],
  AWAY = 30,
  NEARER = 3,
  KEY = 'bamyan.learned';
const CODE: Record<string, string> = { Shift: 'ShiftLeft' },
  code = (k: string) => CODE[k] ?? (/^[A-Z]$/.test(k) ? 'Key' + k : /^\d$/.test(k) ? 'Digit' + k : k);
/** The keys that a hint names, where each stands in braces, in either language. */
const keysIn = (t?: Pair) => [...`${t?.[0] ?? ''} ${t?.[1] ?? ''}`.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
const used = (g: Game, keys: string[]) => {
  const i = g.input,
    m = i.mouse;
  return keys.some((k) =>
    k === 'Click' ? m.leftHit : k === 'RightClick' ? m.right : k === 'Scroll' ? !!m.wheel : k === 'Mouse' ? !!(m.dx || m.dy) : i.pressed(code(k)),
  );
};
/** Lesson to the mission that taught it. Playing that mission anew teaches it anew. */
let learned: Record<string, string> = {};
try {
  learned = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
} catch {
  /* unreadable: he learns again */
}
const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(learned));
  } catch {
    /* no room: only for today */
  }
};
export const unlearn = (mission: string) => {
  for (const [k, m] of Object.entries(learned)) if (m === mission) delete learned[k];
  keep();
};

export class Guide {
  private help: Help = {};
  private keys: string[] = [];
  private on = false;
  private t = 0;
  private tried = false;
  private how?: string;
  private look = 0;
  private best = Infinity;
  private idle = 0;
  private out = 0;
  private n = 0;
  private lessons: ({ id: string; text: Pair } & Lesson)[] = [];
  private now: Guide['lessons'][number] | null = null;
  private rest = 0;
  constructor(
    private g: Game,
    private mission: string,
    /** the way is shown on the maps alone */ private map = false,
  ) {}
  /** A new goal, or the same one in other words: only a new one starts to count again. */
  aim(text: Pair | null, detail: Pair | undefined, help: Help, fresh: boolean) {
    this.help = help;
    this.on = !!text;
    this.keys = keysIn(detail);
    this.g.ui.way(text ? (help.way ?? true) : null, !this.map);
    if (detail?.[0] !== this.how) {
      this.how = detail?.[0];
      this.t = 0;
      this.tried = false;
    }
    if (!fresh) return;
    this.t = this.idle = this.out = this.n = 0;
    this.tried = false;
    this.best = Infinity;
  }
  teach(id: string, text: Pair, o: Lesson) {
    if (!learned[id] && !this.lessons.some((l) => l.id === id)) this.lessons.push({ id, text, ...o });
  }
  /** The step is over, and with it what only this step teaches. */
  clear() {
    this.lessons = [];
    if (this.now) this.g.ui.teach(null);
    this.now = null;
  }
  update(dt: number) {
    const g = this.g;
    if (g.player.state === 'scripted') return void (this.now && (g.ui.teach(null), (this.now = null)));
    this.school(dt);
    if (!this.on || g.player.state === 'dead' || g.ui.titled) return;
    this.t += dt;
    if (this.keys.length && used(g, this.keys)) this.tried = true;
    if (this.tried && this.t > 10) {
      this.tried = false;
      this.t = 0;
      g.ui.hint(false);
    }
    this.idle += dt;
    if ((this.look += dt) < 0.25) return;
    const q = this.look;
    this.look = 0;
    const { left } = this.help,
      now = left ? left() : g.ui.far(),
      step = left ? 1e-3 : NEARER;
    if (now !== null) {
      if (now < this.best - step) {
        this.best = now;
        this.idle = this.out = 0;
      }
      this.out = !left && now > this.best + AWAY ? this.out + q : 0;
    }
    /* the friend waits until the others have spoken, but not for ever */ const most = STUCK[Math.min(this.n, STUCK.length - 1)] + (g.ui.talking ? 15 : 0);
    if (this.idle < most && (this.out < 6 || g.ui.talking)) return;
    if (now !== null) this.best = now;
    this.idle = this.out = 0;
    this.t = 0;
    g.ui.remind();
    const l = this.help.nudge,
      all = !l ? [] : Array.isArray(l[0]) ? (l as Said[]) : [l as Said],
      line = all[this.n % all.length];
    if (line && this.n < all.length + 2) g.ui.remark(line[0], [line[1], line[2]]);
    this.n++;
  }
  /** One button at a time, and no longer than it is needed. */
  private school(dt: number) {
    const ui = this.g.ui,
      end = (l: Lesson & { id: string }) => {
        learned[l.id] = this.mission;
        keep();
        this.lessons = this.lessons.filter((q) => q.id !== l.id);
      };
    for (const l of this.lessons) if (l !== this.now && l.done?.()) end(l);
    if (this.rest > 0) {
      this.rest -= dt;
      return;
    }
    const l = this.now;
    if (!l) {
      const q = this.lessons.find((k) => k.when?.() ?? true);
      if (q) {
        this.now = q;
        ui.teach(q.text);
      }
      return;
    }
    if (l.done ? l.done() : used(this.g, keysIn(l.text))) {
      end(l);
      this.now = null;
      this.rest = 1.6;
      ui.teach(null, true);
    } else if (l.when && !l.when()) {
      this.now = null;
      this.rest = 0.4;
      ui.teach(null);
    }
  }
}
