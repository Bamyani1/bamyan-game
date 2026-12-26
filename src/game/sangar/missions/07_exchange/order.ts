import type { Pair } from '../../../../core/read';
import { el } from '../../../../ui/index';
import type { Run } from '../../../run';
import { sheet, step } from './board';
import { EN, FA, PAPER, type Sheet } from './words';
interface Word {
  s: Paper;
  i: number;
  e: HTMLElement;
  bad: number;
}
interface Paper {
  d: Sheet;
  e: HTMLElement;
  slots: HTMLElement[];
  got: Set<number>;
}
/** The order on paper, English and Dari side by side. One sheet is enough: its wrong letters make the hidden word. Other missions give their own `sheets`; in this one the last letter of the word is missing (`gap`). */
export class Order {
  private s;
  private words: Word[] = [];
  private papers: Paper[] = [];
  private sel = 0;
  private t = 0;
  private wrong = 0;
  private on = false;
  private ok: (() => void) | null = null;
  misses = 0;
  constructor(
    private m: Run,
    private o: { sheets: [Sheet, Sheet]; title: Pair; gap?: boolean } = { sheets: [EN, FA], title: PAPER.title, gap: true },
  ) {
    const g = m.g,
      [EN, FA] = o.sheets,
      s = (this.s = sheet(g, o.title, [
        [['W', 'A', 'S', 'D'], PAPER.choose],
        [['E'], PAPER.pick],
      ]));
    s.body.className = 'papers';
    if (g.settings.dari) s.tell(PAPER.either);
    for (const d of g.settings.dari ? [EN, FA] : [EN]) {
      const p: Paper = { d, e: el('div', 'paper' + (d === FA ? ' fa' : ''), s.body), slots: [], got: new Set() };
      this.papers.push(p);
      el('small', '', p.e, d.from);
      const w = el('div', 'w', p.e);
      d.words.forEach((t, i) => {
        if (t === '.' || t === '\n') {
          el(t === '.' ? 'i' : 'hr', '', w, t);
          return;
        }
        this.words.push({ s: p, i, e: el('span', '', w, t), bad: d.wrong.findIndex((q) => q.word === i) });
      });
      const k = el('div', 'slots', p.e);
      el('small', '', k, PAPER.letters[d === FA ? 1 : 0]);
      for (let i = 0; i < d.wrong.length; i++) p.slots.push(el('b', '', k));
    }
    g.ui.over(s.root);
    m.after(() => g.ui.over(null), true);
    m.each((dt) => this.tick(dt));
  }
  get state() {
    return {
      at: this.sel,
      on: this.on,
      words: this.words.map((w) => ({ bad: w.bad, got: w.s.got.has(w.bad), fa: w.s.d === this.o.sheets[1], r: this.box(w) })),
    };
  }
  private box(w: Word) {
    const r = w.e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }
  async play() {
    this.on = true;
    await this.m.guard(new Promise<void>((ok) => (this.ok = ok)));
    this.on = false;
  }
  /** The wrong letter stands out in its word and falls into its box. */
  private mark(w: Word, quiet = false) {
    const d = w.s.d,
      q = d.wrong[w.bad],
      t = d.words[w.i],
      c = t[q.at];
    w.s.got.add(w.bad);
    w.e.className = 'hit';
    w.e.textContent = '';
    w.e.append(t.slice(0, q.at));
    el('em', '', w.e, c);
    w.e.append(t.slice(q.at + 1));
    const b = w.s.slots[w.bad];
    b.textContent = c;
    b.classList.add('in');
    if (!quiet) this.s.tell([`${PAPER.is[0]} ${c}. ${PAPER.should[0]} ${q.was}.`, `${PAPER.is[1]}: ${c}. ${PAPER.should[1]}: ${q.was}.`], 'good');
  }
  private tick(dt: number) {
    const { s, m } = this,
      g = m.g;
    s.tick();
    if (g.paused || g.ui.blocking) return;
    this.words.forEach((w, i) => w.e.classList.toggle('sel', this.on && i === this.sel));
    if (!this.on) return;
    this.t += dt;
    const to = step(
      g,
      this.sel,
      this.words.map((w) => this.box(w)),
    );
    if (to !== null) this.sel = to;
    if (this.wrong >= 3 || this.t > 28) {
      this.wrong = 0;
      this.t = 0;
      for (const p of this.papers) this.words.find((w) => w.s === p && w.bad >= 0 && !p.got.has(w.bad))?.e.classList.add('help');
      s.tell(PAPER.help, 'good');
    }
    if (!g.input.pressed('KeyE')) return;
    const w = this.words[this.sel];
    if (w.bad < 0) {
      this.wrong++;
      this.misses++;
      w.e.classList.add('ok');
      s.tell(PAPER.right, 'bad');
      g.audio.play('ui_fail', { vol: 0.35 });
      return;
    }
    if (w.s.got.has(w.bad)) return;
    this.t = 0;
    this.wrong = 0;
    this.mark(w);
    g.audio.play('switch', {});
    if (w.s.got.size === w.s.slots.length) {
      for (const o of this.words) if (o.bad >= 0 && !o.s.got.has(o.bad)) this.mark(o, true);
      /* the last letter of the word is not there */ if (this.o.gap) for (const p of this.papers) el('b', 'gap', p.slots[0].parentElement, '?');
      this.on = false;
      g.audio.play('ui_objective', { vol: 0.7 });
      this.ok?.();
    }
  }
  close() {
    this.on = false;
    this.m.g.ui.over(null);
  }
}
