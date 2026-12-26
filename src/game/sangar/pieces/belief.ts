import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import type { Pair } from '../../../core/read';
import type { NpcModel, V3 } from '../../../core/types';
import { lamp } from '../../kit';
import type { Run } from '../../run';
/** An army that is not there: things that make the enemy count wrong, each worth so many men, the sum on the screen, and the scouts who come to look. */
export interface BeliefWords {
  /** what they believe now */ sum: (n: number) => Pair;
  /** what is needed */ need: (n: number) => Pair;
}
const CSS = `
.t-bel{position:absolute;left:50%;top:1.5rem;transform:translateX(-50%);width:21rem;text-align:center;text-shadow:var(--sh);transition:opacity .4s}.t-bel.off{opacity:0}
#ui.busy .t-bel,#ui.titled .t-bel{visibility:hidden}
.t-bel::before{content:'';position:absolute;inset:-1.5rem -5rem -1.2rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.25) 55%,rgba(18,12,6,0))}
.t-bel b{display:block;font:500 1.35rem/1.3 Kufi;font-variant-numeric:tabular-nums}.t-bel .fa{display:block;font-size:1.02rem;line-height:1.6}.t-bel b+.fa{font-weight:600;color:#fff}
.t-bel p{display:flex;justify-content:space-between;margin:.15rem 0 0;font-size:.95rem;opacity:.9}.t-bel p .fa{font-size:.95rem}
.t-bel div{position:relative;height:.5rem;margin-top:.35rem;background:rgba(26,20,17,.7);outline:.1rem solid rgba(234,223,201,.75)}
.t-bel i{position:absolute;inset:0;background:#d9a441;transform-origin:left;transition:transform .5s,background .3s}.t-bel.enough i{background:#5fc2a5}
.t-bel u{position:absolute;top:-.35rem;bottom:-.35rem;width:.18rem;margin-left:-.09rem;background:#fff}
.t-bel em{position:absolute;left:calc(50% + 7.6rem);top:0;font:500 1.35rem/1.3 Kufi;font-style:normal;color:#8fe3c5;animation:t-bel 1.3s both}.t-bel em.less{color:#ff9c80}
@keyframes t-bel{0%{opacity:0;transform:translateY(.8rem)}20%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translateY(-1.1rem)}}
`;
const el = (tag: string, cls: string, parent: Element, text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = text;
  parent.appendChild(e);
  return e;
};
export class Belief {
  private things = new Map<string, number>();
  private root: HTMLElement;
  private bar: HTMLElement;
  private text: HTMLElement;
  private fa: HTMLElement;
  private css: HTMLElement;
  /** `need`: from this number on they believe it. `most`: the end of the bar. */
  constructor(
    private m: Run,
    private words: BeliefWords,
    public need: number,
    most: number,
  ) {
    this.css = el('style', '', document.head, CSS);
    const r = (this.root = el('div', 't-bel off', document.querySelector('.b-hud')!));
    this.text = el('b', '', r);
    this.fa = el('span', 'fa', r);
    const box = el('div', '', r);
    this.bar = el('i', '', box);
    el('u', '', box).style.left = `${(need / most) * 100}%`;
    this.most = most;
    const [en, dari] = words.need(need),
      p = el('p', '', r);
    el('span', '', p, en);
    if (m.g.settings.dari) el('span', 'fa', p, dari);
    this.draw();
    m.after(() => {
      this.root.remove();
      this.css.remove();
    });
  }
  private most: number;
  get sum() {
    let n = 0;
    for (const v of this.things.values()) n += v;
    return n;
  }
  get enough() {
    return this.sum >= this.need;
  }
  has(id: string) {
    return this.things.has(id);
  }
  show(on: boolean) {
    this.root.classList.toggle('off', !on);
  }
  /** One more thing they count. `quiet`: without the number that rises, for a checkpoint. */
  add(id: string, n: number, quiet = false) {
    if (this.things.has(id)) return;
    this.things.set(id, n);
    this.draw();
    if (!quiet) this.float(`+${n}`);
  }
  /** They have seen through it. */
  drop(id: string) {
    const n = this.things.get(id);
    if (!n) return;
    this.things.delete(id);
    this.draw();
    this.float(`−${n}`, 'less');
  }
  private float(t: string, cls = '') {
    const e = el('em', cls, this.root, t);
    e.addEventListener('animationend', () => e.remove());
  }
  private draw() {
    const n = this.sum,
      [en, dari] = this.words.sum(n);
    this.text.textContent = en;
    this.fa.textContent = this.m.g.settings.dari ? (dari ?? '') : '';
    this.bar.style.transform = `scaleX(${Math.min(1, n / this.most)})`;
    this.root.classList.toggle('enough', n >= this.need);
  }
}
export interface LookPlan {
  model?: NpcModel;
  look?: number;
  name: string;
  /** the way he comes and goes back */ way: [number, number][];
  /** what he looks at */ at: V3;
  /** how long */ secs: number;
  /** m/s */ pace?: number;
  /** they wait for him already: he comes on faster */ hurry?: () => boolean;
  /** real people move about there now */ real: () => boolean;
  /** again and again while he sees none */ onFalse: () => void;
  /** seconds between two of these */ each?: number;
}
let serial = 0;
/** Somebody with a lantern who comes to look, and goes back to say how many they are. Real people in the right place keep the picture true; without them he sees through one thing after the other. */
export class Scout {
  n: Person;
  state: 'come' | 'look' | 'back' | 'gone' = 'come';
  /** seconds he has looked */ seen = 0;
  /** and how much of that he saw nobody */ alone = 0;
  private i = 1;
  private t = 0;
  private id = 'scout' + serial++;
  private light: THREE.Object3D;
  constructor(
    private m: Run,
    public plan: LookPlan,
  ) {
    const g = m.g,
      [a, b] = plan.way,
      n = (this.n = m.person(
        this.id,
        plan.model ?? 'looter_b',
        plan.name,
        { x: a[0], z: a[1], y: g.world.floorAt(a[0], a[1]), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) },
        { look: plan.look ?? 53 },
      ) as unknown as Person);
    n.foe = true;
    this.light = lamp();
    this.light.position.set(-0.3, 0.62, 0.22);
    n.root.add(this.light);
    g.engine.adopt(this.light);
    n.brain = () => this.walk();
    m.each((dt) => this.update(dt));
    m.after(() => this.remove(), true);
  }
  get position() {
    return this.n.position;
  }
  /** Where his lantern is, for a glow that is seen from far. */
  flame(o = new THREE.Vector3()) {
    return this.light.getWorldPosition(o).setY(o.y + 0.15);
  }
  /** Seconds until he stands there and looks. */
  get eta() {
    if (this.state !== 'come') return 0;
    const w = this.plan.way,
      p = this.n.position;
    let l = 0,
      x = p.x,
      z = p.z;
    for (let k = this.i; k < w.length; k++) {
      l += Math.hypot(w[k][0] - x, w[k][1] - z);
      [x, z] = w[k];
    }
    return l / this.pace;
  }
  private get pace() {
    return this.plan.pace ?? 1.6;
  }
  /** Something frightens him: he runs. */
  scare() {
    if (this.state === 'back' || this.state === 'gone') return;
    this.state = 'back';
    this.i = Math.max(0, Math.min(this.i, this.plan.way.length) - 1);
    this.run = true;
    this.n.faceTo(null);
  }
  private run = false;
  private walk() {
    const n = this.n,
      w = this.plan.way,
      p = n.position;
    n.through = 0.5;
    if (this.state === 'look' || this.state === 'gone') {
      n.ts = 0;
      return;
    }
    const q = w[this.i];
    if (!q) return;
    if (Math.hypot(q[0] - p.x, q[1] - p.z) < 0.8) {
      this.i += this.state === 'come' ? 1 : -1;
      if (this.i >= w.length) {
        this.state = 'look';
        n.ts = 0;
        n.faceTo(this.plan.at);
        return;
      }
      if (this.i < 0) return this.remove();
    }
    const k = w[Math.max(0, Math.min(w.length - 1, this.i))];
    n.tx = k[0];
    n.tz = k[1];
    n.ts = this.run ? 4.6 : this.plan.hurry?.() ? this.pace * 1.55 : this.pace;
  }
  private update(dt: number) {
    if (this.state !== 'look') return;
    this.seen += dt;
    if (this.plan.real()) this.t = Math.min(this.t, 0.4);
    else {
      this.alone += dt;
      if ((this.t += dt) > (this.plan.each ?? 1.6)) {
        this.t = 0;
        this.plan.onFalse();
      }
    }
    if (this.seen >= this.plan.secs) {
      this.state = 'back';
      this.i = this.plan.way.length - 1;
      this.n.faceTo(null);
    }
  }
  remove() {
    this.state = 'gone';
    if (this.n.gone) return;
    this.n.remove();
    this.m.people.delete(this.id);
  }
}
