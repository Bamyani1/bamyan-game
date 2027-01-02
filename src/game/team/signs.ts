import * as THREE from 'three';
import type { Hero, Lay } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { SOLID } from '../../core/physics';
import type { Pair } from '../../core/read';
import type { Game, V3 } from '../../core/types';
import { key } from '../../ui/keys';
import type { Run } from '../run';
import type { Row } from '../sangar/info';
import type { Mate, Team } from './mate';
import { ALL, DEEDS, SIGNS, TEACH, THERE, type Sign } from './words';
/** Arm signs to the friends, all on one key. A tap gives the sign that stands beside the key; held, four signs lie round the middle of the screen and the look chooses one. The camera stands still meanwhile. */
const KEY = 'KeyZ',
  TAP = 0.24,
  NEAR = 3,
  FAR = 45,
  PULL = 130,
  PICK = 42,
  WAVE = 1.15,
  { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
export const SIGN: Row[] = [
  [['Z'], 'Hand signal to your friends', ['D-pad down']],
  [['Hold Z'], 'Choose the signal: come, stay, go there, fire', ['Hold D-pad down']],
];
const CSS = `
.s-hud{position:absolute;inset:0;transition:opacity .25s;text-shadow:var(--sh)}.s-hud.off{opacity:0}
.s-team{position:absolute;left:2rem;bottom:21.8rem;display:flex;flex-direction:column;gap:.34rem;font-size:1.02rem}
.s-team::before{content:'';position:absolute;inset:-1.6rem -3rem -1.2rem -2rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.3) 60%,rgba(18,12,6,0))}.s-team p{margin:0;display:flex;align-items:center;gap:.5rem;transition:opacity .5s;white-space:nowrap}.s-team p.calm{opacity:.75}.s-team p.gone{opacity:.35}
.s-team i{width:.5rem;height:.5rem;border-radius:50%;background:#8fe3c5;box-shadow:0 0 .25rem rgba(18,12,6,.9);flex:none}.s-team .stay i,.s-team .go i{background:#e8b877}.s-team .down i{background:#ff6a4d}.s-team .down{color:#ffb39e}.s-team b{font:500 1.02rem Kufi;margin-right:.35rem}
.s-now{display:flex;align-items:center;gap:.5rem;margin-top:.25rem;font:500 1.1rem Kufi;white-space:nowrap}.s-now.gave{animation:s-gave .45s}@keyframes s-gave{40%{color:#f2bd6b;transform:translateX(.35rem)}}
.s-ring{position:absolute;left:50%;top:50%;width:26rem;height:18rem;transform:translate(-50%,-50%) scale(.94);opacity:0;transition:opacity .12s,transform .12s}.s-ring.on{opacity:1;transform:translate(-50%,-50%)}
.s-ring::before{content:'';position:absolute;inset:-3rem -5rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.62),rgba(18,12,6,.42) 60%,rgba(18,12,6,0))}
.s-ring div{position:absolute;display:grid;justify-items:center;gap:.1rem;font:500 1.3rem/1.35 Kufi;white-space:nowrap;transform:translate(-50%,-50%);opacity:.82;transition:color .1s,opacity .1s}.s-ring div .fa{font-size:1.15rem}.s-ring div.on{color:#f2bd6b;opacity:1}.s-ring div.no{opacity:.35}
.s-ring div::after{content:'';width:0;height:.14rem;background:#f2bd6b;transition:width .12s}.s-ring div.on::after{width:100%}
.s-who{left:50%;top:62%;font-size:1.05rem!important}.s-dot{position:absolute;left:50%;top:50%;width:.5rem;height:.5rem;margin:-.25rem;border-radius:50%;background:#f2bd6b}
.s-spot{position:absolute;left:0;top:0;transition:opacity .3s;opacity:0;font:500 .95rem Kufi;text-align:center;white-space:nowrap}.s-spot.on{opacity:1}.s-spot .fa{margin-left:.4rem}.s-spot.bare span{visibility:hidden}.s-spot u{display:block;width:1.1rem;height:1.1rem;margin:.2rem auto 0;border:.2rem solid #f2bd6b;border-top:0;border-left:0;transform:rotate(45deg) scale(.75);filter:drop-shadow(0 0 .2rem rgba(18,12,6,.9))}
`;
const el = (tag: string, cls = '', parent?: Element | null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
};
/** Where each lies round the middle, in parts of the ring: ahead, back to him, and on both sides. The right one turns between the two words about fire. */
const PLACE = { up: [50, 8], down: [50, 92], left: [8, 50], right: [92, 50] } as const;
type Side = keyof typeof PLACE;
const a = new THREE.Vector3(),
  b = new THREE.Vector3();

export class Signs {
  /** signs given so far */ given = 0;
  /** no signs now: a scene, or the mission wants the key */ off = false;
  /** the last one, for missions and tests */ last: { sign: Sign; who: Mate[]; at: V3 | null } | null = null;
  private root = el('div', 's-hud off');
  private css = el('style');
  private list = el('div', 's-team', this.root);
  private now = el('div', 's-now');
  private ring = el('div', 's-ring', this.root);
  private cells = {} as Record<Side, HTMLElement>;
  private who = el('div', 's-who', this.ring);
  private dot = el('i', 's-dot', this.ring);
  private spot = el('div', 's-spot', this.root);
  private rows = new Map<Mate, { e: HTMLElement; was: string; t: number }>();
  private t = 0;
  private held = -1;
  private x = 0;
  private y = 0;
  private at: V3 | null = null;
  /** a marked place on the ground: whoever looks at it means it, whatever stands between */ marked: V3 | null = null;
  private mark: V3 | null = null;
  private markT = 0;
  private one: Mate | null = null;
  private arm: { s: Sign; t: number; to: V3 | null } | null = null;
  private lay: Lay | null = null;
  constructor(
    private g: Game,
    readonly team: Team,
  ) {
    this.css.textContent = CSS;
    document.head.append(this.css);
    document.querySelector('.b-hud')!.append(this.root);
    for (const k of Object.keys(PLACE) as Side[]) {
      const e = (this.cells[k] = el('div', '', this.ring));
      e.style.left = PLACE[k][0] + '%';
      e.style.top = PLACE[k][1] + '%';
    }
    el('span', '', this.spot);
    el('u', '', this.spot);
  }
  remove() {
    this.letGo(true);
    this.root.remove();
    this.css.remove();
    this.above(0);
  }
  /** Markers at the edge of the picture stay above the list of friends. */ private above(n: number) {
    (this.g.ui as unknown as { keptLow: number }).keptLow = n ? 29 + 1.9 * n : 25;
  }
  get open() {
    return this.held > TAP;
  }
  /** A tap gives this one: to the place he looks at; back to him when they are sent; else they stay. */
  get next(): Sign {
    const l = this.whom();
    return l.length && l.every((m) => m.deed === 'stay' || m.deed === 'go') ? 'come' : this.at ? 'go' : 'stay';
  }
  private whom(): Mate[] {
    return this.one ? [this.one] : this.team.mates.filter((m) => m.able && !m.riding);
  }
  private side(): Side | null {
    return hypot(this.x, this.y) < PICK ? null : abs(this.x) > abs(this.y) ? (this.x > 0 ? 'right' : 'left') : this.y > 0 ? 'down' : 'up';
  }
  private of(k: Side): Sign {
    return k === 'up' ? 'go' : k === 'down' ? 'come' : k === 'left' ? 'stay' : this.team.fire === 'free' ? 'hold' : 'fire';
  }

  update(dt: number) {
    if (!dt) return;
    const g = this.g,
      i = g.input,
      P = g.player as unknown as Hero,
      any = this.team.mates.some((m) => m.able),
      can = any && !this.off && !this.team.held && !this.team.helping && P.state === 'foot' && !P.vehicle && !g.ui.blocking;
    this.root.classList.toggle('off', this.off || this.team.held || !this.team.mates.length);
    if (!can) {
      this.held = -1;
      this.ring.classList.remove('on');
    } else {
      if (this.held < 0) {
        if (i.pressed(KEY)) {
          this.look();
          this.held = 0;
          this.x = this.y = 0;
        }
      } else if (this.held >= 0) {
        this.held += dt;
        if (this.open || hypot(i.mouse.dx, i.mouse.dy) > 0) {
          this.x += i.mouse.dx;
          this.y += i.mouse.dy;
          const l = hypot(this.x, this.y);
          if (l > PULL) {
            this.x *= PULL / l;
            this.y *= PULL / l;
          }
          i.mouse.dx = i.mouse.dy = 0;
        }
      }
      if (this.held >= 0 && !i.down(KEY)) {
        const k = this.side(),
          s = this.open ? (k ? this.of(k) : null) : this.next;
        this.held = -1;
        if (s) this.give(s);
      }
    }
    this.wave(dt);
    if (this.markT > 0) this.markT -= dt;
    this.place();
    if ((this.t -= dt) <= 0 || this.open) {
      if (this.t <= 0) {
        this.t = 0.12;
        if (can && this.held < 0) this.look();
        this.draw(can, 0.12);
      }
      this.choose();
    }
  }
  give(s: Sign, at = this.at, who = this.whom()) {
    if (s === 'go' && !at) {
      this.g.audio.play('ui_hover', { vol: 0.5 });
      return false;
    }
    if (!who.length) return false;
    this.team.sign(s, at ?? undefined, who);
    this.given++;
    this.last = { sign: s, who, at: s === 'go' ? at!.clone() : null };
    if (s === 'go') {
      this.mark = at!.clone();
      this.markT = 5;
    } else if (s === 'come' || s === 'stay') this.markT = 0;
    this.g.audio.play('ui_click', { vol: 0.35 });
    this.raise(s, s === 'go' ? at!.clone() : null);
    this.now.classList.remove('gave');
    void this.now.offsetWidth;
    this.now.classList.add('gave');
    this.t = 0;
    return true;
  }
  /** The place in the middle of the picture where men can stand, and the friend he looks at. */
  private look() {
    const g = this.g,
      c = g.camera,
      P = g.player.position,
      d = c.getWorldDirection(a),
      h = g.physics.raycast(c.position, d, 70, SOLID);
    this.at = null;
    this.one = null;
    let k = 14;
    for (const m of this.team.mates) {
      if (!m.able || m.riding) continue;
      b.copy(m.pos).sub(c.position);
      b.y += 1;
      const l = b.dot(d);
      if (l < 0.5 || (h && l > h.dist + 0.5) || hypot(m.pos.x - P.x, m.pos.z - P.z) > k) continue;
      const off = Math.sqrt(max(0, b.lengthSq() - l * l));
      if (off < 0.5) {
        k = hypot(m.pos.x - P.x, m.pos.z - P.z);
        this.one = m;
      }
    }
    if (this.marked) {
      b.copy(this.marked).sub(c.position);
      const l = b.dot(d);
      b.y += 0.7;
      if (l > NEAR && b.addScaledVector(d, -b.dot(d)).length() < max(1.2, l * 0.06)) {
        this.at = this.marked.clone();
        return;
      }
    }
    if (!h) return;
    const t = new THREE.Vector3().copy(h.point);
    if (abs(h.normal.y) < 0.6) t.addScaledVector(h.normal, 0.7);
    t.y = g.world.floorAt(t.x, t.z, h.point.y + 0.6);
    const l = hypot(t.x - P.x, t.z - P.z);
    if (l < NEAR || l > FAR || this.team.nav.solid(t.x, t.z, t.y)) return;
    this.at = t;
  }

  // ---- on the screen
  private words(e: HTMLElement, [t, fa]: Pair, tag = 'span') {
    const k = t + fa + this.g.settings.dari;
    if (e.dataset.t === k) return;
    e.dataset.t = k;
    e.textContent = '';
    el(tag, '', e).textContent = t;
    if (this.g.settings.dari) {
      const f = el('span', 'fa', e);
      f.textContent = fa ?? '';
      f.dir = 'rtl';
    }
  }
  private draw(can: boolean, dt: number) {
    const T = this.team;
    for (const m of T.mates) {
      let r = this.rows.get(m);
      if (!r) {
        r = { e: el('p', '', this.list), was: '', t: 0 };
        el('i', '', r.e);
        el('span', '', r.e);
        el('span', 'fa', r.e).dir = 'rtl';
        this.rows.set(m, r);
      }
      /* at the wheel of a car of his own, or on his way there, the team has let him go: he is no loss */ const deed = m.deed === 'gone' && m.n.ride ? (m.n.seated ? 'ride' : 'go') : m.deed,
        w = DEEDS[deed],
        k = deed + this.g.settings.dari;
      if (r.was !== k) {
        r.was = k;
        r.t = 6;
        r.e.className = deed;
        const [, en, fa] = [...r.e.children] as HTMLElement[];
        en.innerHTML = '';
        el('b', '', en).textContent = m.name[0];
        en.append(' ' + w[0]);
        fa.textContent = this.g.settings.dari ? `${m.name[1]} ${w[1]}` : '';
      }
      r.t -= dt;
      r.e.classList.toggle('calm', r.t < 0 && m.deed !== 'down');
    }
    for (const [m, r] of this.rows)
      if (!T.mates.includes(m)) {
        r.e.remove();
        this.rows.delete(m);
      }
    this.above(T.mates.length);
    if (this.list.lastElementChild !== this.now) this.list.append(this.now);
    this.now.style.visibility = can ? '' : 'hidden';
    const s = SIGNS[this.next],
      n = this.one && T.mates.length > 1 ? this.one.name : null,
      cap = key('Z', this.g.input.usingPad),
      id = cap + s[0] + n?.[0] + this.g.settings.dari;
    if (this.now.dataset.t !== id) {
      this.now.dataset.t = id;
      this.now.textContent = '';
      el('span', 'b-key sm', this.now).textContent = cap;
      el('span', '', this.now).textContent = (n ? n[0] + ': ' : '') + s[0];
      if (this.g.settings.dari) {
        const f = el('span', 'fa', this.now);
        f.dir = 'rtl';
        f.textContent = (n ? n[1] + ': ' : '') + s[1];
      }
    }
  }
  private choose() {
    this.ring.classList.toggle('on', this.open);
    if (!this.open) return;
    const k = this.side();
    for (const q of Object.keys(PLACE) as Side[]) {
      const e = this.cells[q],
        s = this.of(q);
      this.words(e, SIGNS[s]);
      e.classList.toggle('on', q === k);
      e.classList.toggle('no', s === 'go' && !this.at);
    }
    this.words(this.who, this.one ? this.one.name : this.whom().length === 1 ? this.whom()[0].name : ALL);
    this.dot.style.transform = `translate(${this.x * 0.45}px,${this.y * 0.45}px)`;
    this.dot.style.opacity = k ? '1' : '.5';
  }
  /** The place they are sent to, or would be. */
  private place() {
    const p = this.open ? this.at : this.markT > 0 ? this.mark : null,
      c = this.g.camera;
    let on = false;
    if (p) {
      a.copy(p);
      a.y += 0.35;
      a.project(c);
      if (a.z < 1 && abs(a.x) < 0.97 && abs(a.y) < 0.95) {
        on = true;
        this.words(this.spot.firstElementChild as HTMLElement, THERE);
        this.spot.style.transform = `translate(${((a.x + 1) / 2) * innerWidth}px,${((1 - a.y) / 2) * innerHeight}px) translate(-50%,-100%)`;
      }
    }
    this.spot.classList.toggle('on', on);
    this.spot.classList.toggle('bare', this.open);
  }

  // ---- his left arm
  private raise(s: Sign, to: V3 | null) {
    this.arm = { s, t: 0, to };
    const P = this.g.player as unknown as Hero;
    if (this.lay?.on) return;
    this.letGo(true);
    this.arm = { s, t: 0, to };
    this.lay = P.lay((r) => this.hand(r));
  }
  private wave(dt: number) {
    if (this.arm && (this.arm.t += dt) > WAVE) this.letGo();
  }
  private letGo(now = false) {
    const P = this.g.player as unknown as Hero;
    if (!this.lay) return;
    this.lay.off();
    if (!P.pose || now) {
      const p = P.rig?.palms[0];
      if (p) {
        p.w = 0;
        p.elbow = undefined;
      }
    }
    this.lay = null;
    this.arm = null;
  }
  private hand(r: Rig) {
    const m = this.arm;
    if (!m) return;
    const o = r.palms[0],
      u = m.t / WAVE,
      w = min(1, u / 0.2, (1 - u) / 0.24),
      k = w <= 0 ? 0 : w * w * (3 - 2 * w),
      was = o.w,
      p = a,
      f = b;
    let n = [0, 0, 1],
      grip = 0.12;
    if (m.s === 'come') {
      const q = 0.5 - 0.5 * cos(max(0, u - 0.18) * 4.6 * PI);
      p.set(0.36 - 0.06 * q, 1.42 + 0.08 * q, 0.44 - 0.2 * q);
      f.set(-0.1, 0.75 + 0.25 * q, 0.6 - 0.75 * q);
      n = [0, 0.4 - 0.5 * q, -1];
    } else if (m.s === 'stay') {
      p.set(0.27, 1.38 - 0.07 * sin(min(1, u * 2.4) * PI), 0.52);
      f.set(0, 1, 0.12);
    } else if (m.s === 'hold') {
      p.set(0.36, 1.72, 0.16);
      f.set(0, 1, 0.05);
      grip = 1;
    } else if (m.s === 'fire') {
      const q = min(1, max(0, (u - 0.28) / 0.16));
      p.set(0.28, 1.68 - 0.3 * q, 0.2 + 0.36 * q);
      f.set(0, 1 - 0.95 * q, 0.1 + 0.9 * q);
      n = [-1, 0, 0];
    } else {
      const P = this.g.player,
        y = m.to ? atan2(m.to.x - P.position.x, m.to.z - P.position.z) - P.yaw : 0,
        s = max(-0.7, min(1.7, atan2(sin(y), cos(y)))),
        q = 0.5 + 0.06 * sin(min(1, u * 2.2) * PI);
      f.set(sin(s), 0.06, cos(s));
      p.set(0.17 + f.x * q, 1.43, 0.02 + f.z * q);
      n = [0, -1, 0];
      grip = 0.25;
    }
    const e = was > 0.02 ? k : 1;
    o.p.lerp(p, e);
    o.f.lerp(f.normalize(), e).normalize();
    o.n.lerp(a.set(n[0], n[1], n[2]).normalize(), e).normalize();
    o.dir = max(o.dir * (1 - k), k);
    o.grip += (grip - o.grip) * e;
    if (e === 1 || k > 0.5) o.elbow = undefined;
    o.w = max(was * (1 - k), k);
  }
}
/** The signs of a mission, on its screen until it ends. */
export function giveSigns(m: Run, team: Team): Signs {
  const s = new Signs(m.g, team);
  m.each((dt) => s.update(dt), true);
  m.after(() => s.remove());
  return s;
}
export { TEACH };
