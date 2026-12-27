import * as THREE from 'three';
import { bind, unbind, type Bind } from '../../../actors/bind';
import type { Hero } from '../../../actors/player';
import { combat } from '../../../combat';
import type { Pair } from '../../../core/read';
import { C } from '../../../ui/kilim';
import { keyed } from '../../../ui/keys';
import { mats, mesh, rod } from '../../life/things';
import type { Run } from '../../run';
/** In a mission that asks for it wounds don't close by themselves. He carries a few bandages, finds more on the way, and binds himself while he holds a key: that takes a moment in which he has no gun and hardly moves, and a hit breaks it off. */
export interface Care {
  /** with how many he begins, and the most he can carry */ start: number;
  most: number;
  /** health that one gives back, and the seconds it takes */ gives: number;
  secs: number;
  /** m/s meanwhile */ pace: number;
}
export const CARE: Care = { start: 0, most: 2, gives: 40, secs: 3, pace: 1.5 };
const TEXT = {
    label: ['Take the bandage'],
    name: ['Bandage'],
    full: ['You carry enough bandages'],
    more: ['One more bandage'],
    hold: '{H}',
    teach: ['Wounds stay. Hold {H} to bandage yourself'],
  } as unknown as { label: Pair; name: Pair; full: Pair; more: Pair; hold: string; teach: Pair },
  /** below this share of his health the key is named */ HURT = 0.7,
  KEY = 'KeyH';
const CSS = `.b-care{position:absolute;left:15rem;bottom:2.1rem;display:flex;gap:.3rem;align-items:center;white-space:nowrap;font-size:1.05rem;line-height:1;text-shadow:var(--sh)}
.b-care i{width:.95rem;height:.95rem;border-radius:50%;background:radial-gradient(circle,#7d6a50 0 16%,${C.plaster} 18% 34%,#b9a888 36% 42%,${C.plaster} 44%);box-shadow:0 0 .15rem rgba(18,12,6,.9)}.b-care i.gone{opacity:.25}
.b-care span{margin-left:.4rem}.b-care u{position:absolute;left:0;bottom:-.5rem;width:9rem;height:.28rem;background:rgba(20,16,12,.6)}.b-care u::before{content:'';position:absolute;inset:0;background:${C.turq};transform:scaleX(var(--k));transform-origin:left}`;
const el = (tag: string, cls = '', parent?: Element) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.append(e);
  return e;
};
/** A roll of cloth, on its side. */
const roll = () => {
  const o = new THREE.Group(),
    cloth = mats().cloth;
  mesh(rod(0.045, 0.09, 18).rotateZ(Math.PI / 2), cloth, 0, 0.045, 0, o);
  return o;
};
let serial = 0;
export class Mend {
  count: number;
  /** 0..1 while he binds himself */ k = 0;
  /** bandages used, and times a hit broke it off */ used = 0;
  broken = 0;
  private on = true;
  private busy = false;
  /** one press, one bandage */ private spent = false;
  private wrap: Bind | null = null;
  private had: ReturnType<typeof combat>['guns']['now'] = null;
  private hp: number;
  private root = el('div', 'b-care');
  private css = el('style');
  private rolls: Element[] = [];
  private signs: string[] = [];
  private word = el('span');
  private bar = el('u');
  private shown = '';
  constructor(
    private m: Run,
    readonly care: Care = CARE,
  ) {
    const P = this.P;
    this.count = care.start;
    this.hp = P.health;
    P.mends = false;
    this.css.textContent = CSS;
    for (let i = 0; i < care.most; i++) this.rolls.push(el('i', '', this.root));
    this.root.append(this.word, this.bar);
    document.head.append(this.css);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
    m.teach('mend', TEXT.teach, { when: () => this.on && this.count > 0 && this.low, done: () => this.used > 0 || this.k > 0.3 });
  }
  private get P() {
    return this.m.g.player as unknown as Hero;
  }
  private get low() {
    return this.P.health < this.P.maxHealth * HURT;
  }
  /** A new try after he had been given one: he has at least so many. */
  least(n: number) {
    this.count = Math.max(this.count, n);
  }
  /** Somebody gives him one. */
  add() {
    if (this.count < this.care.most) this.count++;
    this.m.g.ui.toast(TEXT.more);
  }
  /** One lies there until he takes it; if he can't carry more, it stays. */
  lay(p: { x: number; z: number; y?: number; yaw?: number }) {
    const m = this.m,
      g = m.g,
      id = 'mend' + serial++,
      o = roll(),
      off = () => {
        g.interact.remove(id);
        g.ui.unmark(id);
        o.removeFromParent();
      };
    o.position.set(p.x, p.y ?? g.world.floorAt(p.x, p.z), p.z);
    o.rotation.y = p.yaw ?? 0.6;
    g.scene.add(o);
    g.engine.adopt(o);
    m.after(off);
    g.ui.mark({ id, pos: () => o.position, kind: 'place', label: TEXT.name, near: 9 });
    this.signs.push(id);
    g.interact.add({
      id,
      pos: () => o.position,
      r: 1.9,
      priority: 4,
      label: TEXT.label,
      enabled: () => this.on && !this.busy && this.P.state === 'foot',
      run: () => {
        if (this.count >= this.care.most) return void g.ui.toast(TEXT.full);
        this.count++;
        void this.P.play('pickup', { upper: true, speed: 1.4 });
        g.audio.play('cloth', { pos: o.position, vol: 0.7 });
        off();
      },
    });
  }
  /** From now on wounds close by themselves again. */
  end() {
    if (!this.on) return;
    this.on = false;
    this.stop();
    this.P.mends = true;
    for (const id of this.signs) this.m.g.ui.unmark(id);
    unbind(this.P);
    this.root.remove();
    this.css.remove();
  }
  private wants() {
    const g = this.m.g,
      I = g.input,
      w = combat(g).guns.now;
    /* on the controller this button loads the gun as long as there is something to load */ return (
      I.down(KEY) || (I.usingPad && !!w && !w.spare && I.down('KeyR'))
    );
  }
  private able() {
    const g = this.m.g,
      P = this.P;
    return (
      this.count > 0 &&
      P.health < P.maxHealth - 1 &&
      P.state === 'foot' &&
      !P.vehicle &&
      P.ready &&
      !g.ui.blocking &&
      !g.input.mouse.right &&
      !g.input.mouse.left
    );
  }
  private update(dt: number) {
    if (!dt || !this.on) return;
    const P = this.P,
      hit = P.health < this.hp - 0.5;
    this.hp = P.health;
    if (hit && this.busy) {
      this.broken++;
      this.spent = true;
      this.stop();
    } else if (this.wants() ? !this.spent && this.able() : (this.spent = false)) this.bind(dt);
    else if (this.busy) this.stop();
    this.draw();
  }
  private bind(dt: number) {
    const g = this.m.g,
      P = this.P,
      guns = combat(g).guns;
    if (!this.busy) {
      this.busy = true;
      this.k = 0;
      this.had = guns.now;
      if (this.had) guns.draw(null);
      g.audio.play('cloth', { pos: P.position, vol: 0.8 });
    }
    P.limit = this.care.pace;
    /* first the gun has to be out of his hands */ if (guns.on) return;
    this.wrap ??= bind(P, this.care.secs);
    this.k += dt / this.care.secs;
    if (this.k < 1) return;
    this.wrap = null;
    this.count--;
    this.used++;
    P.heal(this.care.gives);
    this.hp = P.health;
    g.audio.play('cloth', { pos: P.position, vol: 1 });
    this.stop();
    this.spent = true;
  }
  private stop() {
    if (!this.busy) return;
    const P = this.P;
    this.busy = false;
    this.k = 0;
    P.limit = 1e9;
    this.wrap?.stop();
    this.wrap = null;
    if (P.state === 'dead') return;
    if (this.had) combat(this.m.g).guns.draw(this.had);
    this.had = null;
  }
  private draw() {
    const home = document.querySelector('.b-corner');
    if (home && !this.root.parentElement) home.append(this.root);
    const g = this.m.g,
      pad = g.input.usingPad,
      ask = this.count > 0 && this.low && !this.busy;
    this.root.style.setProperty('--k', this.k.toFixed(3));
    const s = [this.count, ask, this.busy, pad].join();
    if (s === this.shown) return;
    this.shown = s;
    this.rolls.forEach((e, i) => e.classList.toggle('gone', i >= this.count));
    (this.bar as HTMLElement).hidden = !this.busy;
    (this.word as HTMLElement).hidden = !ask;
    if (ask) keyed(this.word as HTMLElement, TEXT.hold, pad);
  }
}
