import * as THREE from 'three';
import type { War } from '../../combat';
import type { Mind, Minds } from '../../combat/mind';
import type { Cry, Fighter, GunId, Soldier } from '../../combat/types';
import { SOLID } from '../../core/physics';
import type { Pair } from '../../core/read';
import type { Game, V3 } from '../../core/types';
import { key } from '../../ui/keys';
import type { HeroId } from '../sangar/info';
import { LEADS } from '../sangar/words';
/** What Roya and Ali can do in a fight. Everything is asked of the fight from outside; it does not know who leads. */
export interface Skill {
  update(dt: number): void;
  end(): void;
}
/** What each of them carries when a mission puts guns into their hands: `for (const a of KIT[hero]) await war.guns.give(a.gun, a)`. */
export const KIT: Record<'roya' | 'ali', { gun: GunId; spare: number }[]> = {
  roya: [{ gun: 'makarov', spare: 16 }],
  ali: [
    { gun: 'svd', spare: 30 },
    { gun: 'makarov', spare: 16 },
  ],
};
/** What a call over the enemy's radio means for her. */
export const HEARD: Record<Cry, Pair> = {
  who: ['Somebody heard a noise', 'کسی صدایی شنیده'],
  seen: ['They have seen us', 'ما را دیدند'],
  lost_him: ['They have lost us', 'ما را گم کردند'],
  help: ['They are calling for help', 'کمک می‌خواهند'],
  flank: ['One of them is going round us', 'یکی‌شان دور می‌زند'],
  cover_me: ['One of them is coming closer', 'یکی‌شان نزدیک می‌آید'],
  loading: ['One of them is loading', 'یکی‌شان تفنگ را پر می‌کند'],
  grenade: ['A grenade', 'بم دستی'],
  down: ['They have lost their leader', 'سرگروه‌شان افتاد'],
  back: ['They are falling back', 'پس می‌روند'],
  clear: ['They think we have gone', 'فکر می‌کنند ما رفته‌ایم'],
};
const SIDE: Pair[] = [
    ['Ahead', 'پیش رو'],
    ['Right', 'راست'],
    ['Behind', 'پشت سر'],
    ['Left', 'چپ'],
  ],
  ORDER: Pair = ['False order', 'فرمان دروغ'],
  USED: Pair = ['They will not believe a second one', 'بار دوم باور نمی‌کنند'];
/** What she says into their radio: that they are somewhere else, or that everybody has to go back. */
export const LIES: Record<'there' | 'back', Pair> = {
  there: ['They are over there! Everybody after them!', 'آن‌جا هستند! همه دنبال‌شان!'],
  back: ['Fall back! All of you, back!', 'پس بروید! همه پس!'],
};
const CSS = `
.k-hud{position:absolute;inset:0;text-shadow:var(--sh);transition:opacity .25s}.k-hud.off,#ui.titled .k-hud{opacity:0}
.k-air{position:absolute;left:2rem;top:42%;display:grid;gap:.1rem;font-size:1.1rem;transition:opacity .3s;opacity:0}.k-air.on{opacity:1}.k-air::before,.k-key::before{content:'';position:absolute;inset:-1.2rem -3rem -1.2rem -2rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.3) 60%,rgba(18,12,6,0))}
.k-air b{font:500 1rem Kufi;color:#f2bd6b}.k-air .fa{justify-self:start;font-size:1.02rem}.k-key{position:absolute;left:2rem;top:calc(42% + 6.4rem);display:flex;align-items:center;gap:.5rem;font:500 1.05rem Kufi;white-space:nowrap}.k-key.no{opacity:.4}
/* with friends listed in the same corner: her key under their list, what she hears above it */.b-hud:has(>.s-hud:not(.off)) .k-key{top:auto;bottom:19.1rem}.b-hud:has(>.s-hud:not(.off)) .k-air{top:auto;bottom:31.8rem}
.k-dot{position:absolute;left:0;top:0;width:.5rem;height:.5rem;margin:-.25rem;border-radius:50%;background:#f2bd6b;box-shadow:0 0 .25rem rgba(18,12,6,.9);opacity:0}`;
const el = (tag: string, cls = '', up?: Element | null) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    up?.append(e);
    return e;
  },
  v = new THREE.Vector3(),
  d = new THREE.Vector3(),
  eye = new THREE.Vector3();
/** Marks on the screen for places in the world. */
class Screen {
  root = el('div', 'k-hud');
  private css = el('style');
  private dots: HTMLElement[] = [];
  private n = 0;
  constructor(private g: Game) {
    this.css.textContent = CSS;
    document.head.append(this.css);
    document.querySelector('.b-hud')?.append(this.root);
  }
  begin() {
    this.n = 0;
  }
  dot(p: V3, up: number, size: number, k: number) {
    v.set(p.x, p.y + up, p.z).project(this.g.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
    const e = (this.dots[this.n] ??= el('i', 'k-dot', this.root));
    this.n++;
    e.style.transform = `translate(${(((v.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - v.y) / 2) * innerHeight).toFixed(1)}px) scale(${size.toFixed(2)})`;
    e.style.opacity = k.toFixed(2);
  }
  done() {
    for (let i = this.n; i < this.dots.length; i++) this.dots[i].style.opacity = '0';
  }
  words(e: HTMLElement, p: Pair, tag = 'span') {
    el(tag, '', e).textContent = p[0];
    if (this.g.settings.dari) {
      const f = el('span', 'fa', e);
      f.textContent = p[1] ?? '';
      f.dir = 'rtl';
    }
  }
  end() {
    this.root.remove();
    this.css.remove();
  }
}
/** Roya: her hand radio hears what they call to each other, and once in a fight they hear her. */
export class Radio implements Skill {
  private ui: Screen;
  private air: HTMLElement;
  private cap: HTMLElement;
  private shown = '';
  private t = 0;
  private hush = 0;
  private at: Soldier | null = null;
  private ears = new Map<Soldier, { was: Soldier['onCry']; mine: NonNullable<Soldier['onCry']> }>();
  private fought = false;
  private quiet = 0;
  /** what she heard last, for missions and tests */ last: Cry | null = null;
  /** her one false order is gone */ spent = false;
  /** what the last one did */ told: 'there' | 'back' | null = null;
  constructor(
    private g: Game,
    private w: War,
    private m: Minds,
  ) {
    this.ui = new Screen(g);
    this.air = el('div', 'k-air', this.ui.root);
    this.cap = el('div', 'k-key', this.ui.root);
  }
  private get foes(): Mind[] {
    return this.m.men.filter((q) => q.s.side === 'them' && q.able);
  }
  private listen() {
    for (const q of this.m.men) {
      const s = q.s;
      if (s.side !== 'them') continue;
      const e = this.ears.get(s);
      if (e && s.onCry === e.mine) continue;
      const was = s.onCry,
        mine = (c: Cry, by: Soldier) => {
          was?.(c, by);
          this.hear(c, by);
        };
      s.onCry = mine;
      this.ears.set(s, { was, mine });
    }
    for (const [s] of this.ears) if (!this.m.of(s)) this.ears.delete(s);
  }
  private hear(c: Cry, by: Soldier) {
    const g = this.g,
      P = g.player.position,
      l = Math.hypot(by.position.x - P.x, by.position.z - P.z);
    if (l > 160 || this.hush > 0) return;
    this.last = c;
    this.hush = 1.2;
    this.t = 3.6;
    this.at = by;
    const a = Math.atan2(by.position.x - P.x, by.position.z - P.z) - g.player.camera.yaw,
      side = SIDE[((Math.round((-a / Math.PI) * 2) % 4) + 4) % 4];
    this.air.textContent = '';
    const n = Math.round(l / 5) * 5;
    this.ui.words(this.air, [`${side[0]}, ${n} m`, `${side[1]}، ${n.toLocaleString('fa-AF')} متر`], 'b');
    this.ui.words(this.air, HEARD[c]);
    g.audio.play('ui_move', { vol: 0.35 });
  }
  /** Sends them where she looks; while one of them has her before his eyes, it sends the others back. */
  order(): boolean {
    const g = this.g,
      l = this.foes,
      me = this.w.fighters.player;
    if (this.spent || !l.length) return false;
    const squads = this.m.squads.filter((q) => q.side === 'them' && q.up.length),
      seen = l.some((q) => q.sees(me)),
      far = g.physics.raycast(g.camera.position, g.camera.getWorldDirection(d), 90, SOLID);
    if (!seen && !far) return false;
    this.told = seen ? 'back' : 'there';
    if (seen)
      for (const q of l) {
        if (!q.sees(me)) q.take('back');
        q.nerve = Math.min(q.nerve, 0.5);
      }
    else {
      const p = far!.point.clone().addScaledVector(far!.normal, 0.6);
      p.y = g.world.floorAt(p.x, p.z, p.y + 0.6);
      for (const q of squads)
        if (q.awake) {
          q.learn(me, p, false);
          q.known.get(me)?.vel.set(0, 0, 0);
        }
      this.m.hear(p, 59);
    }
    this.spent = true;
    g.audio.play('ui_click', { vol: 0.5 });
    g.ui.remark(LEADS.roya[0], LIES[this.told]);
    return true;
  }
  update(dt: number) {
    const g = this.g,
      ui = this.ui,
      foes = this.foes;
    this.listen();
    this.t -= dt;
    this.hush -= dt;
    const angry = this.m.angry;
    if (angry) {
      this.fought = true;
      this.quiet = 0;
    } else this.quiet += dt;
    if (!foes.length || (this.fought && this.quiet > 15)) {
      this.spent = this.fought = false;
    }
    const can = foes.length > 0 && !g.ui.blocking && g.player.state === 'foot';
    ui.root.classList.toggle('off', !can);
    this.air.classList.toggle('on', this.t > 0);
    ui.begin();
    if (this.t > 0 && this.at?.alive) ui.dot(this.at.position, 1.95, 1.2, Math.min(1, this.t));
    ui.done();
    if (!can) return;
    const k = `${key('T', g.input.usingPad)}|${this.spent}|${g.settings.dari}`;
    if (k !== this.shown) {
      this.shown = k;
      this.cap.textContent = '';
      this.cap.classList.toggle('no', this.spent);
      el('span', 'b-key sm', this.cap).textContent = key('T', g.input.usingPad);
      ui.words(this.cap, this.spent ? USED : ORDER);
    }
    if (g.input.pressed('KeyT') && !this.order()) g.audio.play('ui_hover', { vol: 0.5 });
  }
  end() {
    for (const [s, e] of this.ears) if (s.onCry === e.mine) s.onCry = e.was;
    this.ears.clear();
    this.ui.end();
  }
}
/** Seconds that holding the breath costs him nothing; how far his shots are felt, and how much heart each takes. */
const CALM = 2,
  FEAR = 14,
  HEART = 0.4,
  SEES = 90;
/** Ali: two calm seconds behind the glass, men who fear his shots, and he knows where a guard goes next. */
export class Marksman implements Skill {
  private ui: Screen;
  private held = 0;
  private off: () => void;
  private seen = new Map<Mind, number>();
  private turn = 0;
  constructor(
    private g: Game,
    private w: War,
    private m: Minds,
  ) {
    this.ui = new Screen(g);
    this.off = w.onNoise((_at, loud, by) => {
      if (by === w.fighters.player && loud >= 60 && w.guns.now?.gun.kind === 'sniper') this.fear(m.aimed);
    });
  }
  private fear(f: Fighter | null) {
    if (!f) return;
    for (const q of this.m.men) {
      if (q.s.side !== 'them' || !q.able) continue;
      const l = Math.hypot(q.s.position.x - f.position.x, q.s.position.z - f.position.z);
      if (l < FEAR) q.nerve = Math.max(0, q.nerve - HEART * (1 - (0.5 * l) / FEAR));
    }
  }
  /** Guards on their round whom he can see now or saw a moment ago. */
  private guards(dt: number): Mind[] {
    const g = this.g,
      l = this.m.men.filter((q) => q.s.side === 'them' && q.able && !q.awake && q.goal && q.s.position.distanceTo(g.player.position) < SEES);
    for (const [q, t] of this.seen) {
      if (t < dt || !l.includes(q)) this.seen.delete(q);
      else this.seen.set(q, t - dt);
    }
    const q = l[this.turn++ % Math.max(1, l.length)];
    if (q) {
      eye.copy(g.camera.position);
      q.s.chest(v);
      d.subVectors(v, eye);
      const n = d.length();
      g.camera.getWorldDirection(v);
      if (d.normalize().dot(v) > 0.5 && !g.physics.raycast(eye, d, n - 0.4, SOLID)) this.seen.set(q, 3);
    }
    return [...this.seen.keys()];
  }
  update(dt: number) {
    const G = this.w.guns,
      ui = this.ui,
      g = this.g;
    if (G.holding) {
      if (this.held < CALM) {
        this.held += dt;
        G.breath = 1;
      }
    } else if (G.breath >= 1) this.held = 0;
    ui.begin();
    if (!g.ui.blocking && g.player.state === 'foot')
      for (const q of this.guards(dt)) {
        const p = q.s.position,
          t = q.goal!,
          l = Math.hypot(t.x - p.x, t.z - p.z),
          n = Math.min(6, Math.floor(l / 1.6));
        for (let i = 1; i <= n; i++) {
          const k = i / n,
            x = p.x + (t.x - p.x) * k,
            z = p.z + (t.z - p.z) * k;
          eye.set(x, g.world.floorAt(x, z, p.y + 1), z);
          ui.dot(eye, 0.1, i === n ? 1.3 : 0.6, 0.35 + 0.5 * k);
        }
      }
    ui.done();
  }
  end() {
    this.off();
    this.ui.end();
  }
}
