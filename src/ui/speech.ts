import type { Game, Spoken } from '../core/types';
import { heardTime, readTime, type Pair } from '../core/read';
/** All that people say on screen: how long a line stands, when the next one comes, and what was said before. */
export interface Line {
  who: string;
  text: string;
  dari: string;
  /** at least so long */ secs: number;
  t: number;
  /** seconds it has waited for its turn */ waited: number;
  /** when it was said: lines of one talk stay together */ at: number;
  /** a warning: nothing holds it back */ now?: boolean;
  /** what is heard of it */ voice?: Spoken | null;
  done: () => void;
}
export interface Said {
  who: string;
  text: string;
  dari: string;
}
/** Between two lines nothing stands there, so that everybody sees a new one has come. */
const PAUSE = 0.2,
  /** the same after a voice */ ANSWER = 0.1,
  /** a line waits so long for a shout to end */ LET = 2.5,
  /** and so long for its own voice to be unpacked */ LATE = 6;
/** In a fight a line of up to so many letters is a warning and comes at once. A longer one tells the story: it waits for a quiet moment, but not for ever. */
const WARNING = 62,
  LONGEST = 8;
/** Whoever fights or drives has only half an eye for it: the clock of a line goes so fast. */
const HANDS_FULL = 0.8;
const KEEP = 40;
/** A warning of so few words says what to do now: it does not wait behind a longer one. */
const order = (l: Line) => l.text.trim().split(/\s+/).length <= 6;
export class Speech {
  /** what was said, the newest last, for the pause menu */ readonly past: Said[] = [];
  /** lines the player never got to read, for the tests */ readonly cut: string[] = [];
  private q: Line[] = [];
  private rest = 0;
  private hold = 0;
  constructor(
    private g: Game,
    private out: {
      sub: HTMLElement;
      who: HTMLElement;
      en: HTMLElement;
      fa: HTMLElement;
      skip: HTMLElement;
      /** a scene with black bars runs */ scene(): boolean;
      menu(): boolean;
    },
  ) {}
  get busy() {
    return this.q.length > 0;
  }
  /** A remark fits in: nobody speaks, or only a long line waits for a quiet moment. */
  get free() {
    const l = this.q[0];
    return !l || (this.rest <= 0 && this.held(l));
  }
  private held(l: Line) {
    return l.t === 0 && !l.now && this.fighting && l.text.length > WARNING && l.waited < LONGEST;
  }
  /** The newest line goes first. A warning even takes the place of the line that stands there; that one stays in the pause menu. */
  first(warning = false) {
    const l = this.q.pop(),
      h = this.q[0];
    if (!l) return;
    l.now = warning;
    if (warning && h?.now && (!order(l) || order(h))) {
      /* one after the other */ let i = 1;
      while (this.q[i]?.now) i++;
      this.q.splice(i, 0, l);
      return;
    }
    if (warning && h && h.t > 0) {
      this.q.shift();
      if (h.t < 0.6 * this.time(h)) this.cut.push(h.text);
      this.end(h);
    }
    this.q.unshift(l);
    if (warning) this.rest = 0;
  }
  /** He fights or drives. */ get full() {
    return this.fighting || this.driving;
  }
  private get fighting() {
    return this.g.audio.mood === 'chase';
  }
  private get driving() {
    const v = this.g.player.vehicle;
    return !!v && Math.abs(v.speed) > 5;
  }
  private end(l: Line) {
    l.voice?.stop();
    l.done();
  }
  say(who: string, text: string, dari = '', secs = 0) {
    this.g.audio.voices?.ready(who, text);
    return new Promise<void>((done) => {
      this.q.push({ who, text, dari, secs, t: 0, waited: 0, at: this.g.time, done });
    });
  }
  /** New words for the line that is on screen now, such as a voice that gets clearer. */
  reword([text, dari = '']: Pair) {
    const l = this.q[0];
    if (!l) return;
    l.text = text;
    l.dari = dari;
    if (l.t > 0) {
      this.words(l);
      const p = this.past[this.past.length - 1];
      if (p) {
        p.text = text;
        p.dari = dari;
      }
    }
  }
  hush() {
    const q = this.q;
    this.q = [];
    this.clear();
    for (const l of q) {
      if (l.t === 0) this.keep(l);
      if (l.t < 0.6 * this.time(l)) this.cut.push(l.text);
      this.end(l);
    }
  }
  /** Seconds it stands there. */
  time(l: Line) {
    const v = l.voice?.secs ?? 0,
      dari = this.g.settings.dari ? l.dari : '';
    return v && !dari ? heardTime(l.text, v) : Math.max(v, l.secs, readTime(l.text, dari));
  }
  private keep(l: Line) {
    this.past.push({ who: l.who, text: l.text, dari: l.dari });
    if (this.past.length > KEEP) this.past.shift();
  }
  private words(l: Line) {
    const o = this.out;
    o.who.textContent = l.who;
    o.who.hidden = !l.who;
    o.en.textContent = l.text;
    o.fa.textContent = l.dari;
    o.fa.hidden = !l.dari || !this.g.settings.dari;
  }
  private clear() {
    this.out.sub.hidden = true;
    this.out.skip.hidden = true;
    this.g.audio.duck(false);
  }
  /** `title`: the name of the mission stands there, and speech waits for it. Returns true when the player wants that name gone. */
  update(dt: number, title: number, /** it has stood a moment */ seen = false): boolean {
    const g = this.g,
      i = g.input,
      o = this.out,
      l = this.q[0],
      scene = o.scene(),
      key = (f: 'pressed' | 'down') => i[f]('Enter') || (scene && (f === 'pressed' || i.usingPad) && i[f]('Space'));
    if (title > 0 && l) {
      o.sub.hidden = true;
      if (l.t > 0 && l.t < 1) {
        l.t = 0;
        l.voice?.stop();
        l.voice = null;
      }
      return !o.menu() && scene && seen && (i.pressed('Enter') || (i.usingPad && i.pressed('Space')));
    }
    o.skip.hidden = !(l && scene);
    this.rest -= dt;
    if (!l) return false;
    for (const q of this.q) if (q.t === 0) q.waited += dt;
    if (l.t === 0) {
      if (this.rest > 0) return false;
      if (!scene && this.held(l)) {
        /* a short line that was said at another moment does not wait behind it */ const k = this.q.findIndex(
          (q, i) => i > 0 && q.at !== this.q[i - 1].at && q.text.length <= WARNING,
        );
        if (k > 0) this.q.unshift(...this.q.splice(k, 1));
        return false;
      }
      if (!l.now && l.waited < LET && g.audio.voices?.busy(true)) return false;
      this.words(l);
      this.keep(l);
      l.voice = g.audio.voices?.say(l.who, l.text);
      o.sub.hidden = false;
      g.audio.duck(true);
      l.t = 1e-4;
      return false;
    }
    /* what is seen follows what is heard, also after a halt or when the voice came late */ const heard = l.voice?.heard ?? null;
    if (heard === null) l.t += scene || l.voice || !this.full ? dt : dt * HANDS_FULL;
    else l.t = Math.max(1e-4, heard);
    const next = !o.menu() && l.t > 0.15 && key('pressed');
    this.hold = key('down') ? this.hold + dt : 0;
    if (this.hold > 0.7) {
      this.hold = 0;
      for (const q of this.q) if (q.t === 0) this.keep(q);
      this.q.forEach((q) => (q.t ||= 99));
      g.emit('scene:skip', {});
      this.hush();
      return false;
    }
    const coming = l.voice?.on && !l.voice.secs && l.t < LATE;
    if ((l.t > this.time(l) && !coming) || next) {
      this.q.shift();
      this.rest = next ? 0 : l.voice?.secs ? ANSWER : PAUSE;
      this.clear();
      if (this.q.length) g.audio.duck(true);
      this.end(l);
    }
    return false;
  }
}
