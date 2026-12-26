import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import { el } from '../../../ui/index';
import { keyed } from '../../../ui/keys';
import { C } from '../../../ui/kilim';
import type { Run } from '../../run';
/** A page of paper beside the game: who was told what, what came of it, and what is known. The same page asks the questions of a riddle. */
export type Icon = 'bus' | 'cross' | 'scissors' | 'stop' | 'ball' | 'sack' | 'house' | 'path' | 'team' | 'lamp' | 'word';
export interface Row {
  icon: Icon;
  name: Pair;
  job: Pair;
  told?: { icon: Icon; name: Pair };
  /** what came of it */ end?: { good: boolean; text: Pair };
}
export interface Choice {
  icon?: Icon;
  text: Pair;
  /** what follows from it, written beside it */ then?: Pair;
}
const S = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON: Record<Icon, string> = {
  bus: S(
    '<path d="M3 6h16l2 6v5H3zM3 11h18M9 6v5M15 6v5"/><circle cx="7.5" cy="17.5" r="1.9" fill="#efe5cc"/><circle cx="16.5" cy="17.5" r="1.9" fill="#efe5cc"/>',
  ),
  cross: S('<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  scissors: S('<circle cx="6" cy="18" r="2.8"/><circle cx="18" cy="18" r="2.8"/><path d="M7.6 15.7 17 3M16.4 15.7 7 3"/>'),
  stop: S('<path d="M6 21V4M6 4h12v8H6M9.5 8h5"/>'),
  ball: S(
    '<circle cx="12" cy="12" r="9"/><path d="m12 7.6 4.2 3-1.6 4.9H9.4L7.8 10.6zM12 3v4.6M20.5 9.5l-4.3 1.1M17.3 19.3l-2.7-3.8M6.7 19.3l2.7-3.8M3.5 9.5l4.3 1.1"/>',
  ),
  sack: S('<path d="M8 6c-4 4-5 14-1 15h10c4-1 3-11-1-15zM8 6 6.5 3h11L16 6zM9 14h.01M13 12h.01M14 16.5h.01M10.5 17.5h.01"/>'),
  house: S('<path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>'),
  path: S('<path d="M4 21c9-2-1-7 7-9s1-6 9-8M16 4h4v4"/>'),
  team: S('<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2.5 20c0-8 11-8 11 0M14.5 14.5c4-1 7 1 7 5.500"/>'),
  lamp: S('<path d="M8 9h8l1.500 9h-11zM9 21h6M10 9V6h4v3M9 6a3 3 0 0 1 6 0M12 12v3"/>'),
  word: S('<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'),
};
const CSS = /* css */ `
.rm{position:absolute;right:2.2rem;bottom:12.5rem;width:29rem;padding:.8rem 1.1rem .9rem;background:#efe5cc;color:#231a12;border-top:.45rem solid ${C.madder};box-shadow:0 .7rem 2rem rgba(12,8,4,.5);font-size:1.04rem;line-height:1.25}
.b-lb .rm:not(.ask),.rm.off{display:none}.rm .fa{direction:rtl;text-align:right;line-height:1.5}.rm h4{margin:0 0 .35rem;font:500 1.2rem/1.25 Kufi;display:flex;justify-content:space-between;gap:1rem}
.rm .r{display:grid;grid-template-columns:11rem 1fr;gap:.8rem;align-items:center;padding:.4rem 0;border-top:.1rem solid rgba(59,42,24,.28)}.rm .c{display:flex;align-items:center;gap:.6rem;min-width:0}.rm .c>div{flex:1;min-width:0}.rm svg{width:2.1rem;height:2.1rem;flex:none}.rm b{font-weight:800}
.rm .p{display:flex;justify-content:space-between;gap:.2rem .8rem;flex-wrap:wrap}.rm .p>.fa{margin-left:auto}.rm.left{right:auto;left:2rem;bottom:auto;top:11.5rem}.rm .dim{color:#7a6448}.rm .end{font-weight:700;color:#5d4a33}.rm .end.hit{color:#a4321c}.rm .r.out{opacity:.5}.rm .r.hit{background:rgba(164,50,28,.13)}
.rm .n{display:flex;align-items:flex-start;gap:.6rem;padding:.4rem 0 .1rem;border-top:.1rem solid rgba(59,42,24,.28)}.rm .n svg{width:1.500rem;height:1.500rem;color:${C.madder}}.rm .n>div{flex:1}
.rm.ask{right:auto;left:50%;bottom:auto;top:50%;transform:translate(-50%,-50%);width:66rem;max-height:94vh;font-size:1.22rem;padding:1.2rem 1.7rem 1.3rem;z-index:3}.rm.ask .r{grid-template-columns:20rem 1fr}.rm.ask .n .p{flex-wrap:nowrap}.rm.ask .n .p>*{flex:1}
.rm .q{margin-top:.9rem;padding-top:.8rem;border-top:.3rem double ${C.madder}}.rm .q>.p{font-weight:800;font-size:1.36rem;gap:1.6rem;flex-wrap:nowrap}.rm .q>.p>*{flex:1}.rm .q>.p.want{font-weight:500;font-size:1.18rem;margin-top:.3rem}
.rm .o{display:flex;align-items:center;gap:.8rem;margin-top:.5rem;padding:.5rem .9rem;border:.16rem solid #a48d66;background:#f8f1de}.rm .o>div{flex:1}.rm .o .p{flex-wrap:nowrap;gap:1.6rem}.rm .o .p>*{flex:1}.rm .o.sel{border-color:#12223f;background:#12223f;color:#fff6e2}.rm .o.sel .dim{color:#e5d6b6}.rm .o.no{opacity:.55}.rm .o.no .p{text-decoration:line-through}
.rm .why{display:flex;justify-content:space-between;gap:1.6rem;min-height:3.6rem;margin-top:.7rem;align-items:center;font-weight:700}.rm .why>*{flex:1}.rm .why.bad{color:#a4321c}.rm .why.good{color:#1d6a4d}.rm .ks{display:flex;justify-content:space-between;gap:1rem;margin-top:.2rem}
.rm.pad .o>.b-key{display:none}.rm.new{animation:rm-new 1s ease-out}@keyframes rm-new{0%{box-shadow:0 0 0 .5rem #f3c16a}}`;
let styled = false;
export class Rumour {
  private e = el('div', 'rm off');
  private top = el('div', '', this.e);
  private low = el('div', '', this.e);
  private pad = false;
  private on = false;
  private keys: HTMLElement | null = null;
  /** For the robot: what is asked, and how many wrong answers there were. */ asked: { sel: number; wrong: Set<number>; n: number } | null = null;
  misses = 0;
  constructor(
    private m: Run,
    private title: Pair,
    private rows: Row[],
    private notes: Pair[] = [],
    private notesTitle: Pair = ['', ''],
  ) {
    if (!styled) {
      styled = true;
      el('style', '', document.head, CSS);
    }
    const g = m.g;
    this.draw();
    g.ui.over(this.e);
    m.after(() => g.ui.over(null));
    m.each(() => {
      if (g.input.usingPad !== this.pad) {
        this.pad = g.input.usingPad;
        this.hint();
      }
    }, true);
  }
  /** Beside the game while he plays; it hides by itself in every scene. */
  show(on: boolean) {
    this.on = on;
    if (on) this.m.g.ui.over(this.e);
    this.e.classList.toggle('off', !on);
  }
  /** The names of who leads stand on the page as well. */
  private own(p: Pair): Pair {
    const h = this.m.g.missions.hero as unknown as Pair;
    return [p[0].replaceAll('{hero}', h[0]), p[1]?.replaceAll('{hero-dari}', h[1] ?? '')];
  }
  private two(to: HTMLElement, t: Pair, cls = 'p', tag: 'div' | 'b' = 'div') {
    const [en, fa] = this.own(t),
      d = el('div', cls, to);
    el(tag, '', d, en);
    if (this.m.g.settings.dari) el(tag, 'fa', d, fa);
    return d;
  }
  private pic(to: HTMLElement, i: Icon) {
    to.insertAdjacentHTML('beforeend', ICON[i]);
  }
  private draw() {
    const t = this.top;
    t.textContent = '';
    const h = el('h4', '', t);
    el('span', '', h, this.title[0]);
    if (this.m.g.settings.dari) el('span', 'fa', h, this.title[1]);
    for (const r of this.rows) {
      if (this.notes.length && r.end && !r.end.good) continue;
      /* once more is known, only what counts */ const d = el('div', 'r' + (r.end ? (r.end.good ? ' hit' : ' out') : ''), t),
        a = el('div', 'c', d),
        b = el('div', 'c', d);
      this.pic(a, r.icon);
      const n = el('div', '', a);
      this.two(n, r.name, 'p', 'b');
      this.two(n, r.job, 'p dim');
      if (r.told) this.pic(b, r.told.icon);
      const q = el('div', '', b);
      if (r.told) this.two(q, r.told.name, 'p', 'b');
      else this.two(q, Rumour.empty, 'p dim');
      if (r.end) this.two(q, r.end.text, 'p end' + (r.end.good ? ' hit' : ''));
    }
    if (this.notes.length) {
      this.two(t, this.notesTitle, 'p dim');
      for (const n of this.notes) {
        const d = el('div', 'n', t);
        this.pic(d, 'word');
        this.two(el('div', '', d), n);
      }
    }
  }
  /** What stands where nothing was told yet. */ static empty: Pair = ['nothing yet', 'هنوز هیچ'];
  private flash() {
    this.e.classList.remove('new');
    void this.e.offsetWidth;
    this.e.classList.add('new');
  }
  /** At the left, when what he has to see lies at the right. */
  left(on: boolean) {
    this.e.classList.toggle('left', on);
    this.m.g.ui.chart(!on);
  }
  set(rows: Row[], notes: Pair[] = this.notes, loud = true) {
    this.rows = rows;
    this.notes = notes;
    this.draw();
    if (loud) this.flash();
  }
  private hint() {
    this.e.classList.toggle('pad', this.pad);
    if (!this.keys || !this.asked) return;
    const n = Array.from({ length: this.asked.n }, (_, i) => `{${i + 1}}`).join(' '),
      t: Pair = this.pad ? ['{W} {S} choose, {E} answers', '{W} {S} انتخاب، {E} جواب'] : [`Press ${n} to answer`, `برای جواب ${n} را بزن`];
    [...this.keys.children].forEach((e, i) => keyed(e as HTMLElement, t[i], this.pad));
  }
  /** Asks, with no hurry. `check` gives the reason why an answer is wrong: it is written down, the answer is struck out, and he chooses again. Resolves with the right one. */
  async ask(
    q: Pair,
    list: Choice[],
    o: { want?: Pair; check?: (i: number) => Pair | null; /** said after the right one */ right?: (i: number) => Pair | null } = {},
  ) {
    const g: Game = this.m.g,
      P = g.player,
      low = this.low,
      was = this.on,
      a = (this.asked = { sel: 0, wrong: new Set<number>(), n: list.length });
    this.show(true);
    this.e.classList.add('ask');
    P.setControl(false);
    g.ui.hud(false);
    const end = () => {
      this.asked = null;
      this.keys = null;
      low.textContent = '';
      this.e.classList.remove('ask');
      this.show(was);
      P.setControl(true);
      g.ui.hud(true);
    };
    this.m.after(end, true);
    const d = el('div', 'q', low);
    this.two(d, q);
    if (o.want) this.two(d, o.want, 'p want');
    const boxes = list.map((c, i) => {
        const b = el('div', 'o', d);
        el('span', 'b-key', b, String(i + 1));
        if (c.icon) this.pic(b, c.icon);
        const t = el('div', '', b);
        this.two(t, c.text, 'p', 'b');
        if (c.then) this.two(t, c.then, 'p dim');
        return b;
      }),
      why = el('div', 'why', d),
      ks = (this.keys = el('div', 'ks', d));
    el('span', '', ks);
    if (g.settings.dari) el('span', 'fa', ks);
    this.hint();
    const tell = (t: Pair | null, cls: string) => {
        why.textContent = '';
        why.className = 'why ' + cls;
        if (!t) return;
        const [x, y] = this.own(t);
        el('div', '', why, x);
        if (g.settings.dari) el('div', 'fa', why, y);
      },
      paint = () =>
        boxes.forEach((b, i) => {
          b.classList.toggle('sel', i === a.sel);
          b.classList.toggle('no', a.wrong.has(i));
        });
    paint();
    let t = 0,
      moved = false;
    const got = await new Promise<number>((ok, no) => {
      this.m
        .until((dt) => {
          t += dt;
          if (g.paused || g.ui.blocking) return false;
          if (t < 0.4) return false;
          const I = g.input,
            by = +I.pressed('KeyS') + +I.pressed('ArrowDown') - +I.pressed('KeyW') - +I.pressed('ArrowUp');
          if (by) {
            moved = true;
            a.sel = (a.sel + by + list.length) % list.length;
            g.audio.play('ui_hover', { vol: 0.6 });
            paint();
          }
          /* Enter also turns the lines of the talk: whoever taps through them has not answered */ let hit =
            I.pressed('KeyE') || (moved && I.pressed('Enter')) ? a.sel : -1;
          for (let i = 0; i < list.length; i++) if (I.pressed(`Digit${i + 1}`)) hit = i;
          if (hit < 0) return false;
          a.sel = hit;
          const bad = o.check?.(hit) ?? null;
          if (bad) {
            if (!a.wrong.has(hit)) this.misses++;
            a.wrong.add(hit);
            g.audio.play('ui_toast', { vol: 0.7 });
            tell(bad, 'bad');
            paint();
            return false;
          }
          paint();
          ok(hit);
          return true;
        })
        .catch(no);
    });
    g.audio.play('ui_objective', { vol: 0.6 });
    const fine = o.right?.(got) ?? null;
    if (fine) {
      a.wrong.clear();
      tell(fine, 'good');
      await this.m.wait(3.6);
    }
    end();
    return got;
  }
}
