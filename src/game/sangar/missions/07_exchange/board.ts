import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import { el } from '../../../../ui/index';
import { key } from '../../../../ui/keys';
import type { Run } from '../../../run';
import { sketch, type ExchangeRoom } from '../../pieces/exchange_room';
import { CSS } from './looks';
import { BOARD, CALLS, PHONES, type Phone } from './words';
let styled = false;
/** An empty sheet over the view with its title, a place for one line in both languages, and the keys. */
export function sheet(g: Game, title: Pair, keys: [string[], Pair][]) {
  if (!styled) {
    styled = true;
    el('style', '', document.head, CSS);
  }
  const fa = g.settings.dari,
    root = el('div', 'xb'),
    h = el('h4', '', root);
  el('span', '', h, title[0]);
  if (fa) el('span', 'fa', h, title[1]);
  const body = el('div', '', root),
    said = el('div', 'say', root),
    ks = el('div', 'keys', root);
  let pad: boolean | null = null,
    rows = keys;
  const draw = () => {
    ks.textContent = '';
    for (const [k, t] of rows) {
      const d = el('div', '', ks);
      for (const q of g.input.usingPad && k.length > 1 ? ['Stick'] : k) el('span', 'b-key', d, key(q, g.input.usingPad));
      el('span', '', d, t[0]);
      if (fa) el('span', 'fa', d, t[1]);
    }
  };
  return {
    root,
    body,
    /** one line under the picture */ tell: (t: Pair | null, kind = '') => {
      said.className = 'say ' + kind;
      said.textContent = '';
      if (t) {
        el('span', '', said, t[0]);
        if (fa) el('span', 'fa', said, t[1]);
      }
    },
    keys: (k: [string[], Pair][]) => {
      rows = k;
      draw();
    },
    tick: () => {
      if (pad !== g.input.usingPad) {
        pad = g.input.usingPad;
        draw();
      }
    },
  };
}
/** The nearest thing in the direction of a key that was just pressed, by places on the screen; null when no such key was pressed. */
export function step(g: Game, at: number, p: { x: number; y: number }[], can: (i: number) => boolean = () => true) {
  const I = g.input,
    dx = +I.pressed('KeyD') - +I.pressed('KeyA'),
    dy = +I.pressed('KeyS') - +I.pressed('KeyW');
  if (!dx && !dy) return null;
  let best = at,
    b = 1e9;
  p.forEach((q, i) => {
    if (i === at || !can(i)) return;
    const x = q.x - p[at].x,
      y = q.y - p[at].y,
      on = dx ? x * dx : y * dy,
      off = Math.abs(dx ? y : x);
    if (on <= Math.max(2, off * 0.15)) return;
    const c = /* up and down goes to the next row, however much it is shifted */ dx ? on + off * 2.6 : on * 4 + off;
    if (c < b) {
      b = c;
      best = i;
    }
  });
  if (best !== at) g.audio.play('ui_hover', { vol: 0.6 });
  return best;
}
const WASD = ['W', 'A', 'S', 'D'];
/** The wall map with its twelve lamps. First Qader's line is looked for, then Kaka's is joined to it. */
export class Board {
  tries = 0;
  private s;
  private cells: { p: Phone; e: HTMLElement; t: HTMLElement; n: HTMLElement; lit: number; known: boolean }[] = [];
  private svg: SVGSVGElement;
  private sel = 4;
  private k = 0;
  private t = 0;
  private wrong = 0;
  private phase: 'off' | 'find' | 'join' | 'end' = 'off';
  private call: [string, string] | null = null;
  private left = 0;
  private hold = 0;
  private busy = false;
  private done: (() => void) | null = null;
  private seen = 0;
  constructor(
    private m: Run,
    private room: ExchangeRoom,
  ) {
    const g = m.g,
      s = (this.s = sheet(g, BOARD.title, [
        [WASD, BOARD.choose],
        [['E'], BOARD.ring],
      ]));
    s.body.className = 'map';
    const c = el('canvas', '', s.body);
    c.width = 1280;
    c.height = 720;
    sketch(c.getContext('2d')!, 1280, 720);
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.body.append(this.svg);
    for (const p of PHONES) {
      const e = el('div', 'l', s.body);
      e.style.left = p.x * 100 + '%';
      e.style.top = p.y * 100 + '%';
      el('i', '', e);
      this.cells.push({ p, e, t: el('u', '', e), n: el('span', '', e), lit: 0, known: false });
    }
    g.ui.over(s.root);
    m.after(() => g.ui.over(null), true);
    m.each((dt) => this.tick(dt));
  }
  private cell(id: string) {
    return this.cells.find((c) => c.p.id === id)!;
  }
  /** What the robot must know to play it: the sel-th lamp and what is asked. */
  get state() {
    return {
      at: this.sel,
      phase: this.phase,
      busy: this.busy,
      calls: this.k,
      best: this.cells.reduce((a, c, i) => (c.lit > this.cells[a].lit ? i : a), 0),
      kaka: this.cells.findIndex((c) => c.p.id === 'kaka'),
      p: PHONES,
    };
  }
  private cord(a: string, b: string, cls = '') {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'),
      A = this.cell(a).p,
      B = this.cell(b).p;
    for (const [k, v] of [
      ['x1', A.x],
      ['y1', A.y],
      ['x2', B.x],
      ['y2', B.y],
    ] as const)
      l.setAttribute(k, v * 100 + '%');
    if (cls) l.setAttribute('class', cls);
    this.svg.append(l);
    return l;
  }
  private light(id: string, on: boolean) {
    const c = this.cell(id);
    c.e.classList.toggle('on', on);
    this.room.lamp(id, on ? 'on' : c.e.classList.contains('got') ? 'found' : 'off');
  }
  private end() {
    if (!this.call) return;
    for (const q of this.call) this.light(q, false);
    this.svg.textContent = '';
    this.call = null;
    this.left = 1.5;
  }
  private know(c: (typeof this.cells)[0]) {
    if (c.known) return;
    c.known = true;
    c.n.textContent = c.p.name[0];
    if (this.m.g.settings.dari) {
      const f = el('span', 'fa', c.e, c.p.name[1]);
      f.style.marginTop = '-1px';
    }
  }
  /** Lets him play; resolves when the line is found, or the two are joined. */
  async play(phase: 'find' | 'join') {
    this.phase = phase;
    this.t = this.wrong = 0;
    if (phase === 'join') {
      this.s.tell(BOARD.kaka, 'good');
      this.s.keys([
        [WASD, BOARD.choose],
        [['E'], BOARD.join],
      ]);
      this.cell('kaka').e.classList.add('ring');
      this.know(this.cell('kaka'));
    }
    await this.m.guard(new Promise<void>((ok) => (this.done = ok)));
    this.phase = 'off';
  }
  private tick(dt: number) {
    const { m, s } = this,
      g = m.g;
    s.tick();
    if (g.paused || g.ui.blocking) return;
    this.t += this.phase === 'off' ? 0 : dt;
    this.hold = Math.max(0, this.hold - dt);
    /* the calls go on by themselves while Qader is looked for */
    if (this.phase === 'find' && !this.busy) {
      this.left -= dt;
      if (this.left <= 0) {
        if (this.call) this.end();
        else {
          this.call = CALLS[this.k++ % CALLS.length];
          this.left = 3.4;
          for (const q of this.call) {
            this.light(q, true);
            const c = this.cell(q);
            if (c.lit < 9) {
              c.lit++;
              el('b', '', c.t);
            }
          }
          this.cord(...this.call);
          g.audio.play('switch', { vol: 0.8 });
          g.audio.play('line_ring', { vol: 0.25 });
          if (!this.hold) s.tell(BOARD.call);
        }
      }
    }
    this.cells.forEach((c, i) => {
      c.e.classList.toggle('sel', i === this.sel && this.phase !== 'end');
    });
    if (this.phase === 'off' || this.phase === 'end') return;
    if (this.phase === 'find' && (this.wrong >= 3 || this.t > 45) && this.k >= 4 && !this.seen) {
      this.seen = 1;
      this.cell('qader').e.classList.add('help');
      s.tell(BOARD.help, 'good');
      this.hold = 6;
    }
    if (this.busy) return;
    const to = step(
      g,
      this.sel,
      PHONES.map((p) => ({ x: p.x * 160, y: p.y * 90 })),
    );
    if (to !== null) this.sel = to;
    if (g.input.pressed('KeyE')) void this.press();
  }
  private async press() {
    const { m, s } = this,
      g = m.g,
      c = this.cells[this.sel],
      id = c.p.id;
    this.busy = true;
    this.end();
    if (this.phase === 'join') {
      if (id === 'kaka') {
        c.e.classList.remove('ring');
        c.e.classList.add('got');
        this.cord('kaka', 'qader', 'cord');
        this.light('kaka', false);
        g.audio.play('bolt', {});
        this.phase = 'end';
        this.done?.();
      } else {
        this.wrong++;
        g.audio.play('ui_fail', { vol: 0.4 });
        s.tell(BOARD.notKaka, 'bad');
      }
      this.busy = false;
      return;
    }
    this.tries++;
    this.light(id, true);
    g.audio.play('line_ring', { vol: 0.7 });
    s.tell(null);
    await m.wait(1);
    this.know(c);
    if (id === 'qader') {
      c.e.classList.remove('help');
      c.e.classList.add('got');
      this.light(id, false);
      s.tell(c.p.says, 'good');
      g.audio.play('ui_objective', { vol: 0.6 });
      this.busy = false;
      this.phase = 'off';
      this.done?.();
      return;
    }
    s.tell([`${c.p.name[0]}: "${c.p.says[0]}"`, `${c.p.name[1]}: «${c.p.says[1]}»`]);
    await m.wait(3.6);
    this.light(id, false);
    if (id !== 'kaka') {
      this.wrong++;
      s.tell(BOARD.wrong, 'bad');
      this.hold = 6;
    } else this.hold = 2;
    this.left = 0.4;
    this.busy = false;
  }
  close() {
    this.end();
    this.phase = 'end';
    this.m.g.ui.over(null);
  }
}
