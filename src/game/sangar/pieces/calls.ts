import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import type { LoopHandle } from '../../../core/types';
import { raise, type Raise } from '../../kit';
import type { Run } from '../../run';
import { CALLS, VAN, type Town } from './call_words';
import { nearness, vanSounds, type ListeningVan, type Wire } from './van';
import { Cord, handset } from './van_look';
export { TOWNS, type Town } from './call_words';
/** A telephone he can call from: its wire is what the van hears. `set`: the handset that lies on it. */
export interface Phone {
  wire: Wire;
  pos: THREE.Vector3;
  set?: THREE.Object3D;
}
export interface CallOpts {
  towns: Town[];
  /** seconds for one town */ secs?: number;
  /** towns called already, at a checkpoint */ from?: number;
  van?: ListeningVan | null;
}
const { min, max, ceil, abs, sin, cos, atan2 } = Math,
  CORD = 3.2,
  RING = 2.4;
const CSS = `
.t-calls{position:absolute;left:50%;top:1.5rem;transform:translateX(-50%);display:flex;align-items:center;gap:1.3rem;text-shadow:var(--sh);transition:opacity .3s;font:500 1.12rem Kufi;white-space:nowrap}.t-calls.off{opacity:0}
.t-calls::before{content:'';position:absolute;inset:-1.5rem -4rem -1.4rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.66),rgba(18,12,6,.4) 62%,rgba(18,12,6,0))}
.t-calls svg{width:6.4rem;height:3.9rem;overflow:visible;color:#ffd592;transition:color .2s}.t-calls .deaf{color:#cdbfa2;opacity:.75}.t-calls .close{color:#ff9d5c}.t-calls .still{color:#ff5a3c;animation:t-beat .34s ease-in-out infinite}@keyframes t-beat{50%{transform:scale(1.1)}}
.t-calls p{margin:0;line-height:1.6}.t-calls .fa{margin-left:.9rem;color:#e5d6b6;unicode-bidi:isolate}.t-calls .n{font-size:1.32rem}.t-calls .v{color:#ffd592}.t-calls .v .fa{color:inherit}.t-calls .v.bad{color:#ff8d74;font-weight:700}
.t-calls .bar{height:.34rem;margin:.18rem 0 .3rem;border-radius:.2rem;background:rgba(243,230,204,.24);overflow:hidden}.t-calls .bar i{display:block;height:100%;width:100%;transform-origin:left;background:#8fe3c5}`;
const DIAL =
  '<path d="M6 44A46 46 0 0 1 94 44" fill="none" stroke="currentColor" stroke-width="2.6" opacity=".55"/><path d="M42 6.5V-1.5L50-8l8 6.500V6.500Z" fill="currentColor"/><g class="a"><path d="M50 54V16" stroke="currentColor" stroke-width="4.200" stroke-linecap="round"/><path d="M50 9l6.500 12h-13Z" fill="currentColor"/></g><circle cx="50" cy="54" r="5" fill="currentColor"/>';
const el = (tag: string, cls = '', parent?: Element | null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
};
/**
 * Many short calls from a telephone while the listening van looks for it. One town after the other; whoever hangs up too early has to call that town again.
 * One button lifts the handset and puts it back. The sign shows the count, the town, and the arrow of the van as he would see it from above: straight up is his telephone.
 */
export class Calls {
  n: number;
  /** seconds spoken with this town */ t = 0;
  state: 'down' | 'rings' | 'talks' = 'down';
  cuts = 0;
  /** the counter can be used */ on = true;
  hide = false;
  readonly secs: number;
  /** a town has heard everything */ onTown: (n: number, town: Town) => void = () => {};
  onDone: () => void = () => {};
  onCut: (town: Town) => void = () => {};
  onCall: (town: Town) => void = () => {};
  private phones: Phone[] = [];
  private at: Phone | null = null;
  private g;
  private ring = 0;
  private far = 0;
  private noise: LoopHandle | null = null;
  private arm: Raise | null = null;
  private held: THREE.Object3D | null = null;
  private cord: Cord | null = null;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private root = el('div', 't-calls off');
  private css = el('style');
  private dial: SVGSVGElement;
  private arrow: Element;
  private rows: HTMLElement[];
  private fill: HTMLElement;
  private note: { text: Pair; t: number } | null = null;
  private seen = new WeakMap<Element, string>();
  constructor(
    private m: Run,
    private o: CallOpts,
  ) {
    const g = (this.g = m.g);
    this.n = o.from ?? 0;
    this.secs = o.secs ?? 15;
    vanSounds(m);
    this.css.textContent = CSS;
    document.head.append(this.css);
    document.querySelector('.b-hud')?.append(this.root);
    this.dial = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.dial.setAttribute('viewBox', '0 0 100 58');
    this.dial.innerHTML = DIAL;
    this.arrow = this.dial.querySelector('.a')!;
    if (o.van) this.root.append(this.dial);
    const box = el('div', '', this.root);
    this.rows = [el('p', 'n', box), el('p', '', box)];
    const bar = el('div', 'bar', box);
    this.fill = el('i', '', bar);
    this.rows.push(el('p', 'v', box));
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.quiet();
      this.arm?.end();
      this.arm = null;
      for (const p of this.phones) g.interact.remove('tel-' + p.wire.id);
      this.root.remove();
      this.css.remove();
    });
  }
  get town(): Town | undefined {
    return this.o.towns[this.n];
  }
  get busy() {
    return this.state !== 'down';
  }
  /** Another telephone he may use. */
  phone(p: Phone) {
    this.phones.push(p);
    const me = this;
    if (this.o.van && !this.o.van.wires.includes(p.wire)) this.o.van.wires.push(p.wire);
    this.g.interact.add({
      id: 'tel-' + p.wire.id,
      pos: p.pos,
      r: 1.9,
      priority: 6,
      get label() {
        return me.busy || !me.town ? CALLS.hang : CALLS.call(me.town.name);
      },
      enabled: () => me.on && (me.busy ? me.at === p : !!me.town) && me.g.player.state === 'foot',
      run: () => (me.busy ? me.hang() : me.call(p)),
    });
    return p;
  }
  /** A telephone nobody uses any more. */
  drop(p: Phone) {
    if (this.at === p) this.hang();
    this.phones = this.phones.filter((q) => q !== p);
    this.g.interact.remove('tel-' + p.wire.id);
  }
  call(p: Phone) {
    if (this.busy || !this.town || !this.on) return;
    const A = this.g.audio;
    this.at = p;
    this.state = 'rings';
    this.t = 0;
    this.ring = RING;
    this.far = 0.75;
    this.note = null;
    A.play('tel_crank');
    if (p.set) p.set.visible = false;
    this.arm?.end();
    const h = new THREE.Group(),
      s = handset();
    s.rotation.z = Math.PI / 2;
    h.add(s);
    this.arm = raise(this.g.player, h);
    this.arm.up();
    this.held = s;
    this.cord = new Cord();
    this.g.scene.add(this.cord.o);
    this.g.engine.adopt(this.cord.o);
    this.onCall(this.town);
  }
  /** The handset goes down. Before the time is over that town has not heard everything. */
  hang(why?: Pair) {
    if (!this.busy) return;
    const q = this.town,
      cut = this.state === 'talks' && this.t > 0;
    this.quiet();
    this.g.audio.play('tel_hang');
    this.t = 0;
    if (cut && q) {
      this.cuts++;
      this.note = { text: why ?? CALLS.cut(q.name), t: 5 };
      this.onCut(q);
    }
  }
  private quiet() {
    this.noise?.stop(0.08);
    this.noise = null;
    this.state = 'down';
    if (this.at) {
      this.at.wire.live = false;
      if (this.at.set) this.at.set.visible = true;
    }
    this.at = null;
    this.cord?.end();
    this.cord = null;
    this.arm?.down();
  }
  private update(dt: number) {
    const g = this.g,
      P = g.player,
      V = this.o.van;
    if (dt && this.busy) {
      const p = this.at!;
      if (P.state !== 'foot') this.hang();
      else if (Math.hypot(P.position.x - p.pos.x, P.position.z - p.pos.z) > CORD) this.hang(CALLS.cord);
      else if (this.state === 'rings') {
        if ((this.far -= dt) <= 0) {
          this.far = 9;
          g.audio.play('tel_far');
        }
        if ((this.ring -= dt) <= 0) {
          this.state = 'talks';
          p.wire.live = true;
          this.noise = g.audio.loop('line_noise', { vol: 0.2 });
        }
      } else {
        this.t += dt;
        /* the van's receiver sings along in the line: the nearer it is, the louder */ const k = V ? max(0, 1 - V.far(p.wire) / V.ear.k.reach) : 0;
        this.noise?.set({ vol: 0.12 + 1.1 * k * k, rate: 1 + 0.12 * (V?.ear.wire === p.wire ? V.ear.lock : 0) });
        if (this.t >= this.secs) this.heard();
      }
    }
    if (this.cord && this.held) {
      this.cord.o.visible = this.ring < RING - 0.4;
      this.held.getWorldPosition(this.b);
      this.b.y -= 0.09;
      this.cord.to(this.a.copy(this.at!.pos).setY(this.at!.pos.y + 0.02), this.b);
    }
    if (this.note && dt && (this.note.t -= dt) <= 0) this.note = null;
    this.draw();
  }
  private heard() {
    const q = this.town!;
    this.quiet();
    this.g.audio.play('tel_hang', { vol: 0.7 });
    this.n++;
    this.t = 0;
    this.note = { text: CALLS.done(q.name), t: 3 };
    this.onTown(this.n, q);
    if (!this.town) this.onDone();
  }
  private pair(e: HTMLElement, w: Pair) {
    const k = w[0] + this.g.settings.dari;
    if (this.seen.get(e) === k) return;
    this.seen.set(e, k);
    e.textContent = '';
    el('span', 'en', e).textContent = w[0];
    if (this.g.settings.dari) {
      const f = el('span', 'fa', e);
      f.dir = 'rtl';
      f.textContent = w[1] ?? '';
    }
  }
  private draw() {
    const V = this.o.van,
      q = this.town,
      [a, b, c] = this.rows;
    this.root.classList.toggle('off', this.hide || !!this.g.ui.titled);
    this.pair(a, CALLS.count(this.n, this.o.towns.length));
    this.pair(
      b,
      this.note && !this.busy
        ? this.note.text
        : !q
          ? CALLS.done(this.o.towns[this.n - 1].name)
          : this.state === 'rings'
            ? CALLS.rings(q.name)
            : this.busy
              ? CALLS.talks(q.name, max(1, ceil(this.secs - this.t)))
              : CALLS.next(q.name),
    );
    this.fill.style.transform = `scaleX(${min(1, this.t / this.secs).toFixed(3)})`;
    if (!V) return;
    const e = V.ear,
      mine = this.at?.wire ?? this.phones[this.phones.length - 1]?.wire,
      p = mine ?? this.g.player.position,
      still = e.lock >= 1,
      s = e.wire ? (still ? 'still' : e.state === 'close' ? 'close' : '') : 'deaf',
      o = V.car.position;
    this.dial.setAttribute('class', s);
    const w = atan2(p.x - o.x, p.z - o.z) - e.yaw,
      off = atan2(sin(w), cos(w));
    this.arrow.setAttribute('transform', `rotate(${(max(-1, min(1, off / 1.9)) * 78).toFixed(1)} 50 54)`);
    const other = e.wire && e.wire !== mine;
    this.pair(
      c,
      other
        ? VAN.other
        : still
          ? VAN.still
          : e.state === 'close'
            ? VAN.close
            : e.wire && abs(off) < 9 && this.g.time % 6 < 2.5
              ? VAN.hears
              : VAN[nearness(V.far(p))],
    );
    c.className = 'v' + (!other && (still || e.state === 'close') ? ' bad' : '');
  }
}
