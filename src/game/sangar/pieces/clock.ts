import type { Pair } from '../../../core/read';
import { digits } from '../../../core/read';
import type { Run } from '../../run';
/** A night with a clock: it runs while he plays, jumps when he walks a long way, and shows who telephones when. Minutes are counted from midnight. */
export const hhmm = (min: number) => `${Math.floor(min / 60) % 24}:${String(Math.floor(min) % 60).padStart(2, '0')}`;
/** calls: rings on time; silent: nobody there any more; covered: somebody else answers for them; missed: one call did not come; awake: they know; cut: no line any more. */
export type State = 'calls' | 'silent' | 'covered' | 'missed' | 'awake' | 'cut';
export interface Post {
  id: string;
  name: Pair;
  /** minutes of the first call, and between two of them */ first: number;
  every: number;
  state: State;
}
export type Rung = 'quiet' | 'covered' | 'missed';
/** All that has to be remembered at a checkpoint. */
export interface Night {
  min: number;
  cover: number;
  state: Record<string, State>;
}
/** The next call of this post after `min`. */
export const nextCall = (p: Pick<Post, 'first' | 'every'>, min: number) => p.first + p.every * Math.max(0, Math.floor((min - p.first) / p.every + 1 + 1e-6));
/** Lets the time pass from `n.min` to `to` and tells of every call on the way. Also for looking ahead: it changes only `n`. */
export function pass(posts: Post[], n: Night, to: number, tell: (p: Post, how: Rung, at: number) => void = () => {}) {
  for (;;) {
    let best: Post | null = null,
      at = to;
    for (const p of posts) {
      const s = n.state[p.id];
      if (s !== 'calls' && s !== 'silent' && s !== 'covered') continue;
      const c = nextCall(p, n.min);
      if (c <= at) {
        best = p;
        at = c;
      }
    }
    if (!best) break;
    /* two at the same minute: both are heard */ for (const p of posts) {
      const s = n.state[p.id];
      if ((s !== 'calls' && s !== 'silent' && s !== 'covered') || nextCall(p, n.min) !== at) continue;
      if (s === 'calls') tell(p, 'quiet', at);
      else if (s === 'covered' || n.cover > 0) {
        if (s !== 'covered') n.cover--;
        n.state[p.id] = 'covered';
        tell(p, 'covered', at);
      } else {
        n.state[p.id] = 'missed';
        for (const q of posts) if (n.state[q.id] === 'calls') n.state[q.id] = 'awake';
        tell(p, 'missed', at);
      }
    }
    n.min = at;
  }
  n.min = Math.max(n.min, to);
}
export interface Words {
  now: Pair;
  sun: Pair;
  calls(t: string, m: number): Pair;
  silent: Pair;
  kaka: Pair;
  missed: Pair;
  awake: Pair;
  cut: Pair;
}
const CSS = `
.n-clock{position:absolute;right:2.2rem;top:1.9rem;display:grid;gap:.5rem;text-align:right;text-shadow:var(--sh);transition:opacity .3s;font-size:1.05rem}.n-clock.off{opacity:0}
.n-clock::before{content:'';position:absolute;inset:-2rem -2.2rem -2rem -4rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.55),rgba(18,12,6,.3) 60%,rgba(18,12,6,0))}
.n-clock .t{display:flex;justify-content:flex-end;align-items:baseline;gap:.9rem}.n-clock .t b{font:500 2.3rem/1 Kufi;font-variant-numeric:tabular-nums}.n-clock .t>span{font:500 1.02rem Kufi;color:#ffd592}
.n-clock p{margin:0;line-height:1.3;white-space:nowrap}.n-clock p b{font:500 1.05rem Kufi}.n-clock p i{display:inline-block;width:.55rem;height:.55rem;border-radius:50%;margin-left:.5rem;background:#ffd592}.n-clock p u{text-decoration:none;display:block;opacity:.9;margin-right:1.1rem}
.n-clock .done i{background:#8fe3c5}.n-clock .done{opacity:.8}.n-clock .bad i{background:#ff6a4d}.n-clock .bad u{color:#ffb39e}.n-clock .soon u{color:#ffd592;font-weight:700}.n-clock .en,.n-clock .fa{unicode-bidi:isolate}.n-clock .fa{margin-left:.7rem;color:#e5d6b6}.n-clock .bad .fa,.n-clock .soon .fa,.n-clock .t .fa{color:inherit}.n-clock p i{vertical-align:.08rem}
.n-way{position:absolute;inset:0;z-index:3;display:grid;place-content:center;justify-items:center;gap:.6rem;color:#f3e6cc;font:500 1.5rem Kufi}.n-way b{font:500 5rem/1 Kufi;font-variant-numeric:tabular-nums;color:#ffd592}.n-way p{margin:0}.n-way .fa{margin-left:1rem}`;
const el = (tag: string, cls = '', parent?: Element | null, text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

export class NightClock {
  /** minutes of the night in one second of play */ rate = 1 / 15;
  on = false;
  onCall: (p: Post, how: Rung, at: number) => void = () => {};
  /** shown under the posts */ note: Pair | null = null;
  hide = false;
  private root = el('div', 'n-clock off');
  private css = el('style');
  private last = '';
  constructor(
    private m: Run,
    readonly posts: Post[],
    readonly night: Night,
    private sun: number,
    private words: Words,
    /** the hour of the sky at this minute, if the story's night is not as long as the real one */ private hour = (min: number) => min / 60,
  ) {
    const g = m.g;
    for (const p of posts) p.state = night.state[p.id] ??= p.state;
    this.css.textContent = CSS;
    document.head.append(this.css);
    document.querySelector('.b-hud')?.append(this.root);
    g.sky.rate = 0;
    g.sky.frozen = false;
    this.sky(true);
    m.each((dt) => this.tick(dt), true);
    m.after(() => {
      this.root.remove();
      this.css.remove();
    });
  }
  get min() {
    return this.night.min;
  }
  state(id: string) {
    return this.night.state[id];
  }
  next(id: string) {
    return nextCall(
      this.posts.find((p) => p.id === id)!,
      this.min,
    );
  }
  /** Nobody of them answers any more. */
  silence(id: string) {
    const s = this.night.state;
    if (s[id] === 'calls' || s[id] === 'awake') s[id] = 'silent';
  }
  /** All who still sleep are awake, and nobody believes another voice any more. */
  wake() {
    this.night.cover = 0;
    let any = false;
    const s = this.night.state;
    for (const p of this.posts)
      if (s[p.id] === 'calls') {
        s[p.id] = 'awake';
        any = true;
      }
    return any;
  }
  /** Time passes at once: a long way on foot, or waiting. */
  skip(to: number, now = true) {
    pass(this.posts, this.night, to, (p, how, at) => this.onCall(p, how, at));
    this.sky(now);
  }
  /** On the dark screen, while he walks: the place he goes to, and the hands of the clock run. */
  async travel(to: number, name: Pair, secs = 2.6) {
    const m = this.m,
      g = m.g,
      e = el('div', 'n-way', document.querySelector('#ui')),
      b = el('b', '', e, hhmm(this.min)),
      p = el('p', '', e);
    this.pair(p, name);
    m.after(() => e.remove(), true);
    const from = this.min;
    let t = 0;
    await m.until((dt) => {
      t = Math.min(1, t + Math.min(dt, 0.1) / secs);
      const k = t * t * (3 - 2 * t);
      pass(this.posts, this.night, Math.max(this.min, from + (to - from) * k), (q, how, at) => this.onCall(q, how, at));
      b.textContent = hhmm(this.min);
      return t >= 1;
    });
    this.sky(true);
    await m.wait(0.35);
    e.remove();
  }
  private sky(now = false) {
    const S = this.m.g.sky,
      h = this.hour(this.min);
    if (now || Math.abs(S.time - h) > 0.03) S.set(h);
  }
  private tick(dt: number) {
    const g = this.m.g;
    if (this.on && !g.ui.titled && g.player.state !== 'scripted' && !g.ui.blocking && dt > 0) {
      pass(this.posts, this.night, this.min + dt * this.rate, (p, how, at) => this.onCall(p, how, at));
      this.sky();
    }
    this.draw();
  }
  private pair(e: Element, w: Pair) {
    el('span', 'en', e, w[0]);
    if (this.m.g.settings.dari) {
      const f = el('span', 'fa', e, w[1]);
      f.dir = 'rtl';
    }
  }
  private draw() {
    this.root.classList.toggle('off', this.hide || this.m.g.ui.titled);
    const t = Math.floor(this.min),
      k = [t, this.note?.[0], this.m.g.settings.dari, ...this.posts.map((p) => this.state(p.id))].join('|');
    if (k === this.last) return;
    this.last = k;
    const r = this.root,
      W = this.words;
    r.textContent = '';
    const top = el('div', 't', r),
      sun = el('span', '', top);
    this.pair(sun, [`${W.sun[0]} ${hhmm(this.sun)}`, `${W.sun[1]} ${digits(hhmm(this.sun))}`]);
    el('b', '', top, hhmm(t));
    /* with nobody left who could call, the time is enough */ if (this.posts.some((p) => ['calls', 'awake'].includes(this.state(p.id))))
      for (const p of this.posts) {
        const s = this.state(p.id),
          in_ = Math.ceil(nextCall(p, t) - t),
          e = el('p', s === 'calls' ? (in_ <= 5 ? 'soon' : '') : s === 'awake' ? 'bad' : 'done', r),
          h = el('b', '', e);
        this.pair(h, p.name);
        el('i', '', e);
        const u = el('u', '', e);
        this.pair(
          u,
          s === 'calls'
            ? W.calls(hhmm(nextCall(p, t)), in_)
            : s === 'silent'
              ? W.silent
              : s === 'covered'
                ? W.kaka
                : s === 'missed'
                  ? W.missed
                  : s === 'cut'
                    ? W.cut
                    : W.awake,
        );
      }
    if (this.note) {
      const e = el('p', 'done', r);
      this.pair(e, this.note);
    }
  }
}
