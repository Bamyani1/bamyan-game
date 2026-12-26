import type { Pair } from '../../../../core/read';
import type { MapArt } from '../../../../ui/mapdraw';
import { el } from '../../../../ui/index';
import type { Run } from '../../../run';
import { hhmm } from '../../pieces/clock';
import { sheet, step } from '../07_exchange/board';
import { chat, type Keep } from './base';
import { foresee, HILLS, IDS, type Look } from './places';
import { HILL, MAP, names, type HillId } from './words';
/** The map on the ground: how they do it, in which order, and what will happen then. */
const CSS = /* css */ `
.xb.hills{bottom:11.5rem}.xb.hills .say{display:none}.xb .plan{flex:1;min-height:0;display:flex;gap:1.6rem}.xb .plan .m{position:relative;height:100%;aspect-ratio:.74;flex:none}.xb .plan canvas,.xb .plan svg{position:absolute;inset:0;width:100%;height:100%}
.xb .plan path{fill:none;stroke:#b8301f;stroke-width:.32rem;stroke-dasharray:.75rem .5rem;filter:drop-shadow(0 0 .1rem #fff8e8)}
.xb .plan .p{position:absolute;transform:translate(-50%,-50%);width:2.1rem;height:2.1rem;border-radius:50%;display:grid;place-items:center;background:#12223f;color:#fff6e2;font:500 1.15rem/1 Kufi;border:.16rem solid #fff6e2}.xb .plan .p.sel{outline:.28rem solid #f2a93b}.xb .plan .p.got{background:#b8301f}.xb .plan .p.you{border-radius:.2rem;width:1.1rem;height:1.1rem;background:#1f4480}
.xb .plan .t{position:absolute;transform:translate(-50%,1.15rem);background:rgba(240,228,198,.93);color:#241810;font-weight:800;font-size:.98rem;line-height:1.25;padding:.05rem .4rem;white-space:nowrap;text-align:center}.xb .plan .t span{display:block}
.xb .plan .s{flex:1;min-width:0;display:flex;flex-direction:column;gap:.6rem;justify-content:flex-start}.xb .plan h5{margin:0 0 .2rem;font:500 1.25rem/1.35 Kufi;color:#ffd592;display:flex;justify-content:space-between;gap:1rem}
.xb .plan .o{padding:.5rem .8rem;border-left:.3rem solid transparent;background:rgba(255,246,226,.05);opacity:.82;font-size:1.08rem;line-height:1.32}.xb .plan .o.sel{border-color:#f2a93b;background:rgba(242,169,59,.16);opacity:1}.xb .plan .o.help{box-shadow:inset 0 0 0 .14rem #8fe3c5}.xb .plan .o>b{display:flex;justify-content:space-between;gap:1rem;font:500 1.15rem/1.4 Kufi}
.xb .plan .o p{margin:.1rem 0 0;display:flex;justify-content:space-between;gap:1.2rem}.xb .plan .o p .fa{text-align:right}.xb .plan .o p>*{flex:1}.xb .plan .o p.bad{color:#ffb39e}.xb .plan .o p.good{color:#a9ecd2}.xb .plan .go{display:flex;gap:1rem}.xb .plan .go .o{flex:1}`;
/** Metres round the middle of the map. */
const MID = { x: -420, z: 60, h: 2260 },
  KEYS = ['W', 'A', 'S', 'D'];
type Row = [en: string, fa?: string, look?: string];
const row = (w: readonly [string, string?], look?: string): Row => [w[0], w[1], look];
type Phase = 'mode' | 'pick' | 'mine' | 'ready' | 'end';
export class Plan {
  phase: Phase = 'mode';
  sel = 0;
  order: HillId[] = [];
  mode: Keep['mode'] = 'one';
  private s;
  private side: HTMLElement;
  private map: HTMLElement;
  private svg: SVGSVGElement;
  private pins = new Map<HillId, HTMLElement>();
  private t = 0;
  private told = false;
  private ok: (() => void) | null = null;
  private was = '';
  constructor(private m: Run) {
    const g = m.g,
      fa = g.settings.dari;
    if (!document.querySelector('#hills-css')) el('style', '', document.head, CSS).id = 'hills-css';
    const s = (this.s = sheet(g, MAP.title as unknown as Pair, [
      [KEYS, MAP.choose as unknown as Pair],
      [['E'], MAP.take as unknown as Pair],
    ]));
    s.root.classList.add('hills');
    s.body.className = 'plan';
    this.map = el('div', 'm', s.body);
    this.side = el('div', 's', s.body);
    const c = el('canvas', '', this.map),
      h = 1400,
      w = Math.round(h * 0.74);
    c.width = w;
    c.height = h;
    const art = (g.ui as unknown as { art: MapArt }).art;
    art.draw(c.getContext('2d')!, { cx: MID.x, cz: MID.z, s: h / MID.h, w, h, d: 2 });
    c.getContext('2d')!.restore();
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', '0 0 74 100');
    this.svg.setAttribute('preserveAspectRatio', 'none');
    this.map.append(this.svg);
    const at = (e: HTMLElement, x: number, z: number) => {
        const [a, b] = this.at(x, z);
        e.style.left = `${(a / 74) * 100}%`;
        e.style.top = `${b}%`;
        return e;
      },
      name = (w: readonly [string, string?], x: number, z: number) => {
        const e = at(el('div', 't', this.map), x, z);
        el('span', '', e, w[0]);
        if (fa) el('span', 'fa', e, w[1]).dir = 'rtl';
      };
    at(el('div', 'p you', this.map), HERE[0], HERE[1]);
    name(MAP.here, HERE[0], HERE[1]);
    for (const id of IDS) {
      const [x, z] = HILLS[id].gun;
      this.pins.set(id, at(el('div', 'p', this.map), x, z));
      name(HILL[id], x, z);
    }
    g.ui.over(s.root);
    m.after(() => g.ui.over(null), true);
    m.each((dt) => this.tick(dt));
    this.draw();
  }
  private at(x: number, z: number): [number, number] {
    return [((x - MID.x) / (MID.h * 0.74) + 0.5) * 74, ((z - MID.z) / MID.h + 0.5) * 100];
  }
  /** Until he says: go. */
  async choose() {
    await this.m.guard(new Promise<void>((f) => (this.ok = f)));
    return { mode: this.mode, order: this.order };
  }
  /** What can be chosen now. */
  private get list(): HillId[] {
    return IDS.filter((i) => this.phase === 'mine' || !this.order.includes(i));
  }
  private get many() {
    return this.phase === 'mode' || this.phase === 'ready' ? 2 : this.list.length;
  }
  private tick(dt: number) {
    const g = this.m.g;
    this.s.tick();
    if (this.phase === 'end' || g.paused || g.ui.blocking) return;
    if (this.phase === 'pick' && !this.told && (this.t += dt) > 20) {
      this.told = true;
      chat(this.m, MAP.advice);
      this.draw(true);
    }
    const flat = this.phase === 'ready',
      to =
        step(
          g,
          this.sel,
          Array.from({ length: this.many }, (_, i) => (flat ? { x: i * 100, y: 0 } : { x: 0, y: i * 60 })),
        ) ??
        (flat
          ? null
          : step(
              g,
              this.sel,
              Array.from({ length: this.many }, (_, i) => ({ x: i * 100, y: 0 })),
            ));
    if (to !== null) this.sel = to;
    if (g.input.pressed('KeyE')) this.press();
    this.draw();
  }
  private press() {
    const g = this.m.g,
      p = this.phase;
    g.audio.play('ui_click', { vol: 0.6 });
    if (p === 'mode') {
      this.mode = this.sel ? 'all' : 'one';
      this.phase = this.sel ? 'mine' : 'pick';
      this.t = 0;
    } else if (p === 'pick') {
      this.order.push(this.list[this.sel]);
      if (this.order.length === 2) {
        this.order.push(this.list[0]);
        this.phase = 'ready';
      }
    } else if (p === 'mine') {
      const id = this.list[this.sel],
        last: HillId = id === 'yurt' ? 'lib' : 'yurt';
      this.order = [id, IDS.find((q) => q !== id && q !== last)!, last];
      this.phase = 'ready';
    } else if (p === 'ready') {
      if (this.sel) {
        this.phase = 'mode';
        this.order = [];
      } else {
        this.phase = 'end';
        g.audio.play('ui_objective', { vol: 0.6 });
        g.ui.over(null);
        this.ok?.();
        return;
      }
    }
    this.sel = 0;
  }
  // ---- on the paper
  private two(e: HTMLElement, w: readonly [string, string?], tag = 'span') {
    el(tag as 'span', '', e, w[0]);
    if (this.m.g.settings.dari) el('span', 'fa', e, w[1]).dir = 'rtl';
    return e;
  }
  private option(i: number, w: readonly [string, string?], lines: Row[] = [], parent = this.side) {
    const e = el('div', 'o' + (i === this.sel ? ' sel' : ''), parent);
    this.two(el('b', '', e), w);
    for (const [a, b, k] of lines) this.two(el('p', k ?? '', e), [a, b]);
    return e;
  }
  private facts(l: Look): Row[] {
    const o: Row[] = [row(MAP.arrive(hhmm(l.arrive)))];
    if (l.wait) o.push(row(MAP.wait(hhmm(l.wait))));
    if (l.covered) o.push(row(MAP.kaka(hhmm(l.covered)), 'good'));
    if (l.missed) o.push(row(MAP.missed(hhmm(l.missed)), 'bad'));
    return o;
  }
  private draw(force = false) {
    const k = [this.phase, this.sel, this.order.join(), this.told, this.m.g.settings.dari].join('|');
    if (k === this.was && !force) return;
    this.was = k;
    const S = this.side,
      p = this.phase,
      h5 = (w: readonly [string, string?]) => this.two(el('h5', '', S), w);
    S.textContent = '';
    const pick = p === 'pick' || p === 'mine' ? this.list[this.sel] : null,
      way = p === 'pick' && pick ? [...this.order, pick] : this.order;
    if (p === 'mode') {
      h5(MAP.how);
      this.option(0, MAP.one[0], [row(MAP.one[1])]);
      this.option(1, MAP.all[0], [row(MAP.all[1])]);
    }
    if (p === 'pick') {
      h5(this.order.length ? MAP.second : MAP.first);
      this.list.forEach((id, i) => {
        const l = foresee([...this.order, id]).at(-1)!,
          e = this.option(i, HILL[id], [row(MAP.calls(...CALL[id])), row(MAP.arrive(hhmm(l.arrive))), ...(l.wait ? [row(MAP.wait(hhmm(l.wait)))] : [])]);
        if (this.told && id === ['view', 'lib'][this.order.length] && (!this.order.length || this.order[0] === 'view')) e.classList.add('help');
      });
    }
    if (p === 'mine') {
      h5(MAP.mine);
      this.list.forEach((id, i) => this.option(i, HILL[id], [row(MAP.arrive('4:16'))]));
    }
    if (p === 'ready') {
      const all = this.mode === 'all',
        f = all ? [] : foresee(this.order);
      h5(MAP.ready);
      this.order.forEach((id, i) => {
        const l = f[i],
          e = this.option(
            -1,
            [`${i + 1}. ${HILL[id][0]}`, HILL[id][1]],
            all ? [row(i ? MAP.group(this.friend(i)) : MAP.cut)] : [...this.facts(l), l.awake ? row(MAP.awake, 'bad') : row(MAP.asleep, 'good')],
          );
        e.style.opacity = '1';
      });
      const good = !all && !f.some((l) => l.awake);
      this.two(el('p', '', el('div', 'o', S)), all ? MAP.loud : good ? MAP.good : MAP.late);
      const go = el('div', 'go', S);
      this.option(0, MAP.go, [], go);
      this.option(1, MAP.again, [], go);
    }
    for (const [id, e] of this.pins) {
      const i = way.indexOf(id);
      e.className = 'p' + (id === pick ? ' sel' : '') + (this.order.includes(id) ? ' got' : '');
      e.textContent = this.mode === 'all' ? '' : i >= 0 ? String(i + 1) : '';
    }
    this.svg.textContent = '';
    const line = (a: readonly [number, number], b: readonly [number, number]) => {
      const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'),
        [x, y] = this.at(...a),
        [u, v] = this.at(...b);
      q.setAttribute('d', `M${x} ${y}L${u} ${v}`);
      q.setAttribute('vector-effect', 'non-scaling-stroke');
      this.svg.append(q);
    };
    let from: readonly [number, number] = HERE;
    for (const id of p === 'mine' && pick ? [pick] : way) {
      line(from, HILLS[id].gun);
      if (this.mode === 'one') from = HILLS[id].gun;
    }
  }
  /** Who leads the other groups. */
  private friend(i: number): Pair {
    const [, pal, fa] = names(this.m.data.hero);
    return i === 1 ? ['Nabi', 'نبی'] : [pal, fa];
  }
}
const HERE: readonly [number, number] = [-971, -672],
  CALL: Record<HillId, [string, string]> = { view: ['4:00', '4:30'], lib: ['4:15', '4:45'], yurt: ['4:15', '4:45'] };
