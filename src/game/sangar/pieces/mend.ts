import * as THREE from 'three';
import { bind, unbind, type Bind } from '../../../actors/bind';
import type { Person } from '../../../actors/person';
import type { Hero } from '../../../actors/player';
import { combat } from '../../../combat';
import type { Pair } from '../../../core/read';
import type { Game, V3 } from '../../../core/types';
import { C } from '../../../ui/kilim';
import { keyed } from '../../../ui/keys';
import { mats, mesh, rod } from '../../life/things';
import type { Run } from '../../run';
/** In Salsal wounds don't close by themselves. He carries at most two bandages and binds himself while he holds a key: that takes a moment in which he has no gun and hardly moves, and a hit breaks it off. The same bandage gets a hurt friend back on his feet in good shape (team/mate.ts), so it is him or the friend. More of them come from fighting well: a man taken by hand, from behind or with a shot to the head leaves his, and so does a gun truck that was stopped. */
export interface Care {
  /** the most he can carry */ most: number;
  /** health that one gives back, and the seconds it takes */ gives: number;
  secs: number;
  /** m/s meanwhile */ pace: number;
}
export const CARE: Care = { most: 2, gives: 40, secs: 3, pace: 1.5 };
const TEXT = {
    label: ['Take the bandage'],
    name: ['Bandage'],
    full: ['You carry enough bandages'],
    more: ['One more bandage'],
    hold: '{H}',
    teach: ['Wounds stay. Hold {H} to bandage yourself'],
    none: ['No bandage. Take one from a man you beat by hand, from behind or with a shot to the head'],
  } as unknown as { label: Pair; name: Pair; full: Pair; more: Pair; hold: string; teach: Pair; none: Pair },
  /** below this share of his health the key is named */ HURT = 0.7,
  KEY = 'KeyH',
  /** at a checkpoint he gets his breath back up to this share, so no step begins hopeless */ BREATH = 0.5,
  /** metres: a man beaten without a gun lies this near; from here a bandage beside a beaten man goes into his pocket */ HAND = 2.4,
  TAKES = 1.3,
  /** seconds until the body lies still, and how many of their bandages lie about at most */ FALL = 1.4,
  LEFT = 3;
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
const now = new WeakMap<Game, Mend>();
/** The bandages of the mission in hand; null in the old story and in free play, where wounds close by themselves. */
export const carried = (g: Game) => now.get(g) ?? null;
/** The one of this try, made when somebody first asks. */
export const care = (m: Run) => (m.data.care ??= new Mend(m)) as Mend;
/** Every try of Salsal begins whole, and from mission 3 on with a bandage: with those he had at the checkpoint, and with two once he has lost there twice. The first two missions hand out their own. */
export function tend(m: Run) {
  const c = care(m),
    P = m.g.player;
  P.heal(P.maxHealth);
  if ((m.mission.order ?? 0) > 2) c.least(Math.max(1, m.tries > 1 ? c.care.most : 0, (m.data.cloth as number | undefined) ?? 0));
  c.pause();
}
export class Mend {
  count = 0;
  /** 0..1 while he binds himself */ k = 0;
  /** bandages used, and times a hit broke it off */ used = 0;
  broken = 0;
  /** what he had at the last checkpoint */ kept = 0;
  private spoils: { o: THREE.Object3D; off: () => void }[] = [];
  private paid = new WeakSet<object>();
  private angry = new WeakSet<object>();
  private on = true;
  private busy = false;
  /** seconds a gun has stayed in his hands while he wants to bind */ private wait = 0;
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
    this.hp = P.health;
    P.mends = false;
    now.set(m.g, this);
    this.css.textContent = CSS;
    for (let i = 0; i < care.most; i++) this.rolls.push(el('i', '', this.root));
    this.root.append(this.word, this.bar);
    document.head.append(this.css);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.end();
      if (now.get(m.g) === this) now.delete(m.g);
    });
    this.earns();
    m.teach('mend', TEXT.teach, { when: () => this.on && this.count > 0 && this.low, done: () => this.used > 0 || this.k > 0.3 });
    m.teach('spoil', TEXT.none, { when: () => this.on && !this.count && this.low && this.hot, done: () => this.count > 0 });
  }
  /** Somebody is after him. */
  private get hot() {
    const W = combat(this.m.g);
    return W.fighters.foes(W.me, 60).length > 0;
  }
  /** Whoever fights well is paid for it. */
  private earns() {
    const { m } = this,
      g = m.g,
      W = combat(g),
      foe = (n: Person) => (n.foe || this.angry.has(n)) && !n.ride && !n.aboard;
    m.on('combat:hurt', ({ who, by, struck, zone }) => {
      if (by !== W.me || struck !== 'down' || zone !== 'head' || who.side !== 'them' || who.prize) return;
      const n = (who as { person?: Person }).person;
      if (n && foe(n)) this.spoil(n, n.position);
    });
    m.on('npc:hit', ({ npc }) => void (npc.hostile && this.angry.add(npc)));
    m.on('npc:down', ({ npc }) => {
      const n = npc as unknown as Person,
        P = this.P,
        near = Math.hypot(n.position.x - P.position.x, n.position.z - P.position.z) < HAND;
      if (near && P.state === 'foot' && foe(n) && (P.took === n || !W.guns.now)) this.spoil(n, n.position);
    });
    m.on('fight:blow', ({ who, by, got }) => {
      const n = who as unknown as Person;
      if (by === g.player && got === 'down' && n.down && foe(n)) this.spoil(n, n.position);
    });
  }
  /** His bandage lies beside him, a moment after he has fallen. Whoever has room for it takes it in passing. */
  private spoil(who: object, at: V3) {
    if (!this.on || this.paid.has(who)) return;
    this.paid.add(who);
    void this.m.wait(FALL).then(
      () => {
        if (!this.on) return;
        const g = this.m.g,
          P = this.P.position,
          l = Math.hypot(P.x - at.x, P.z - at.z) || 1,
          /* on the side he comes from */ x = at.x + ((P.x - at.x) / l) * 0.55,
          z = at.z + ((P.z - at.z) / l) * 0.55,
          s = this.put({ x, z, y: g.world.floorAt(x, z, at.y + 0.6) });
        this.spoils.push(s);
        while (this.spoils.length > LEFT) this.spoils.shift()!.off();
      },
      () => {},
    );
  }
  /** A gun truck that he has stopped. */
  private trucks() {
    const g = this.m.g,
      P = this.P.position;
    for (const t of combat(g).trucks) {
      if (!t.fate || this.paid.has(t)) continue;
      const p = t.car.position,
        l = Math.hypot(P.x - p.x, P.z - p.z) || 1;
      this.spoil(t, new THREE.Vector3(p.x + ((P.x - p.x) / l) * 3.4, p.y, p.z + ((P.z - p.z) / l) * 3.4));
    }
  }
  private pick() {
    const P = this.P;
    if (P.state !== 'foot' || this.busy || this.count >= this.care.most) return;
    const i = this.spoils.findIndex(({ o }) => o.position.distanceTo(P.position) < TAKES);
    if (i < 0) return;
    const [s] = this.spoils.splice(i, 1);
    this.m.g.audio.play('cloth', { pos: s.o.position, vol: 0.7 });
    s.off();
    this.add();
  }
  /** A checkpoint. */
  pause() {
    this.kept = this.count;
    const P = this.P;
    if (this.on && P.health < P.maxHealth * BREATH) P.heal(P.maxHealth * BREATH - P.health);
    this.hp = P.health;
  }
  /** One goes to a friend. */
  give() {
    if (!this.on || !this.count) return false;
    this.count--;
    this.m.g.audio.play('cloth', { pos: this.P.position, vol: 1 });
    return true;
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
  /** One lies there, with its sign. */
  private put(p: { x: number; z: number; y?: number; yaw?: number }) {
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
    return { id, o, off };
  }
  /** One lies there until he takes it; if he can't carry more, it stays. */
  lay(p: { x: number; z: number; y?: number; yaw?: number }) {
    const g = this.m.g,
      { id, o, off } = this.put(p);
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
  /** The last fight of the mission is over: no signs any more, and wounds close by themselves. */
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
    this.pick();
    this.trucks();
    this.draw();
  }
  private bind(dt: number) {
    const g = this.m.g,
      P = this.P,
      guns = combat(g).guns;
    if (!this.busy) {
      this.busy = true;
      this.k = this.wait = 0;
      this.had = guns.now;
      if (this.had) guns.draw(null);
      g.audio.play('cloth', { pos: P.position, vol: 0.8 });
    }
    P.limit = this.care.pace;
    /* first the gun has to be out of his hands; one that somebody hands him meanwhile goes back too */ if (guns.on) {
      if ((this.wait += dt) > 1.2) {
        this.wait = 0;
        this.had = guns.now ?? this.had;
        guns.draw(null);
      }
      return;
    }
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
