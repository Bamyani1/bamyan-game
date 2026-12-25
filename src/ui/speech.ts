import type { Game } from '../core/types';
import { readTime, type Pair } from '../core/read';
/** All that people say on screen: how long a line stands, when the next one comes, and what was said before. */
export interface Line {
  who: string;
  text: string;
  dari: string;
  /** at least so long */ secs: number;
  t: number;
  /** seconds it has waited for its turn */ waited: number;
  done: () => void;
}
export interface Said {
  who: string;
  text: string;
  dari: string;
}
/** Between two lines nothing stands there, so that everybody sees a new one has come. */
const PAUSE = 0.45;
/** In a fight a line of up to so many letters is a warning and comes at once. A longer one tells the story: it waits for a quiet moment, but not for ever. */
const WARNING = 62,
  LONGEST = 20;
const KEEP = 40;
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
  private get fighting() {
    return this.g.audio.mood === 'chase';
  }
  private get driving() {
    const v = this.g.player.vehicle;
    return !!v && Math.abs(v.speed) > 5;
  }
  say(who: string, text: string, dari = '', secs = 0) {
    return new Promise<void>((done) => {
      this.q.push({ who, text, dari, secs, t: 0, waited: 0, done });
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
      l.done();
    }
  }
  private time(l: Line) {
    return Math.max(l.secs, readTime(l.text, this.g.settings.dari ? l.dari : ''));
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
  update(dt: number, title: number): boolean {
    const g = this.g,
      i = g.input,
      o = this.out,
      l = this.q[0],
      scene = o.scene(),
      key = (f: 'pressed' | 'down') => i[f]('Enter') || (scene && (f === 'pressed' || i.usingPad) && i[f]('Space'));
    if (title > 0 && l) {
      o.sub.hidden = true;
      if (l.t > 0 && l.t < 1) l.t = 0;
      return !o.menu() && scene && title < 3.6 && (i.pressed('Enter') || (i.usingPad && i.pressed('Space')));
    }
    o.skip.hidden = !(l && scene);
    this.rest -= dt;
    if (!l) return false;
    if (l.t === 0) {
      if (this.rest > 0) return false;
      l.waited += dt;
      if (!scene && this.fighting && l.text.length > WARNING && l.waited < LONGEST) return false;
      this.words(l);
      this.keep(l);
      o.sub.hidden = false;
      g.audio.duck(true);
      l.t = 1e-4;
      return false;
    }
    /* whoever drives or fights has only half an eye for it */ l.t += scene ? dt : dt * (this.fighting ? 0.6 : this.driving ? 0.7 : 1);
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
    if (l.t > this.time(l) || next) {
      this.q.shift();
      this.rest = next ? 0 : PAUSE;
      this.clear();
      if (this.q.length) g.audio.duck(true);
      l.done();
    }
    return false;
  }
}
