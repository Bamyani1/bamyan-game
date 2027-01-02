import * as THREE from 'three';
import type { Game, MarkerOpts, System, UiApi, V3, Settings } from '../core/types';
import { C, canvas, strip, teeth, weave, type Dye } from './kilim';
import { arrow, badge, glyph, line, M, MapArt } from './mapdraw';
import { CSS } from './style';
import { Menus } from './menus';
import { Beams } from './beams';
import { ahead, long, Way } from './way';
import { ACT_CSS, ActPanel, type Panel } from './panel';
import { lifeOf } from './book';
import { away, FAR, GUIDE, here, km, wayTo } from './places';
import { inArea } from '../core/testers';
import { valleyPlaces } from './valleymap';
import { en, fa, reading, readTime, titleTime, type Close, type Fact, type Pair, type Words } from '../core/read';
import { textSize } from './loom';
import { twin } from './dari';
import { Speech } from './speech';
import { Input } from '../core/input';
import { useKeys } from '../core/keymap';
import { rumble } from '../core/rumble';
import { keep } from './album';
import { face, gist, hands, key as keyName, keyed, lead, lesson, type Doing } from './keys';
import { called } from '../game/sangar/words';
import { link } from '../combat/view/link';
import { minds } from '../combat/mind';

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: Element | null, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};
declare module '../core/types' {
  interface Settings {
    /** text size, 1 is normal */ text?: number;
    /** the small map */ map?: 'turn' | 'north' | 'off';
    /** place names over the small map */ names?: boolean;
    /** less movement in the menus */ still?: boolean;
  }
  interface MarkerOpts {
    /** follows a car: well above the roof, distance on top, so that the car stays in view */ high?: boolean;
  }
}
let still = false;
export const calm = () => still || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** So many seconds a notice may wait behind others while a mission runs. */
const STALE = 12;
export const looks = (S: Settings) => {
  still = !!S.still;
  textSize(S.text);
  reading.pace = S.pace ?? 1;
  reading.dari = S.dari;
  const r = document.documentElement;
  r.classList.toggle('dari', S.dari);
  r.classList.toggle('calm', still);
  r.classList.toggle('subbox', !!S.subsBox);
  r.style.setProperty('--subs', String(S.subs ?? 1));
  Input.pad = (S.pad ?? 1) / (S.sens || 1);
  useKeys(S.keys);
};
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const dpr = () => Math.min(2, devicePixelRatio || 1);
export const at = (p: V3 | (() => V3)) => (typeof p === 'function' ? p() : p);
interface Banner {
  title: string;
  sub?: Words;
  kind: 'start' | 'pass' | 'fail';
  facts?: Fact[];
  tip?: Words;
  close?: Close;
  key?: Words;
  secs?: number;
  done?: (picked: boolean) => void;
  /** he pressed its key, he did not just wait */ picked?: boolean;
}
export interface Mark extends MarkerOpts {
  el: HTMLElement;
  box: HTMLElement;
  d: HTMLElement;
  ar: HTMLElement;
  side?: number;
  /** where it would stand, its size, and which of its places it has now */ sx?: number;
  sy?: number;
  up?: boolean;
  far?: number;
  bw?: number;
  bh?: number;
  len?: number;
  em?: number;
  alt?: number;
  altT?: number;
  /** half the width of its name, in px */ half: number;
  /** seconds it has been there: the name of a goal goes when he has read it */ age: number;
  mute?: boolean;
}

/** The narrow woven edge that all signs and sheets share, as pictures for the style sheet. */
const woven = () => {
  const e = (n: string, a: Dye, b: Dye) => {
    const c = canvas(20, 40);
    weave(c.getContext('2d')!, 4, 5, 0, 10, (x, y) => (x === 4 ? 'walnut' : teeth(y, x, a, b)));
    return `--${n}:url(${c.toDataURL()})`;
  };
  return `:root{${e('wv', 'ochre', 'madder')};${e('wt', 'turq', 'night')};${e('ww', 'madder', 'wool')}}\n`;
};
export class Hud implements UiApi {
  root = document.getElementById('ui')!;
  art!: MapArt;
  marks = new Map<string, Mark>();
  waypoint: THREE.Vector3 | null = null;
  route: [number, number][] = [];
  menus!: Menus;
  beams: Beams;
  private hudEl = el('div', 'b-hud', this.root);
  private stage = el('div', '', this.root);
  private top = el('div', '', this.root);
  private mk = el('div', '', this.hudEl);
  private corner = el('div', 'b-corner', this.hudEl);
  private placeEl = el('div', 'b-place', this.corner);
  private mini = el('canvas', 'b-mini', this.corner);
  private bars = el('canvas', 'b-bars', this.corner);
  private heat = el('div', 'b-heat', this.corner);
  private obj = el('div', 'b-obj', this.hudEl);
  private objC = el('canvas', '', this.obj);
  private objA = el('i', 'aim', this.obj);
  private objT = el('b', '', this.obj);
  private objF = el('span', 'fa', this.obj);
  /** all of how to do it: with the reminder, and in the pause menu */ private objD = el('span', 'full', this.obj);
  private objE = el('span', 'fa full', this.obj);
  /** the key or the number in it */ private objG = el('span', 'gist', this.obj);
  private objH = el('span', 'fa gist', this.obj);
  private met = el('div', 'b-meter', this.obj);
  private metL = el('span', '', this.met);
  private metF = el('span', 'fa', this.met);
  private metB = el('i', '', el('div', '', this.met));
  private tim = el('div', 'b-timer', this.hudEl);
  private spd = el('div', 'b-speed', this.hudEl);
  private spdN = el('b', '', this.spd);
  private spdH: HTMLElement;
  private spdF: HTMLElement;
  private pr = el('div', 'b-prompt', this.hudEl);
  private prK = el('span', 'b-key', this.pr);
  private prB = el('div', '', this.pr);
  private prT = el('span', '', this.prB);
  private prF = el('span', 'fa', this.prB);
  private les = el('div', 'b-teach', this.hudEl);
  private lesT = el('span', '', this.les);
  private lesF = el('span', 'fa', this.les);
  private look = el('div', 'b-look', this.hudEl, 'Click to look around');
  private ph = el('div', 'b-photo', this.stage);
  private toasts = el('div', 'b-toasts', this.stage);
  private bar1 = el('div', 'b-bar t', this.stage);
  private bar2 = el('div', 'b-bar b', this.stage);
  private sub = el('div', 'b-sub', this.stage);
  private subW = el('b', '', this.sub);
  private subT = el('p', '', this.sub);
  private subD = el('p', 'fa', this.sub);
  private skip = el('div', 'b-skip', this.stage);
  readonly talk: Speech;
  private flash = el('div', 'b-flash', this.top);
  private fadeEl = el('div', 'b-fade', this.top);
  private big = el('div', 'b-count', this.stage);
  private pts = el('div', 'b-drift', this.hudEl);
  private ptsW = el('span', '', this.pts);
  private ptsN = el('b', '', this.pts);
  private ptsX = el('i', '', this.pts);
  private veil = el('div', 'b-veil', this.top);
  /** above the black, so that a mission can begin and end on it */ private ban = el('div', 'b-banner', this.top);
  private cash = el('div', 'b-cash', this.corner);
  private cashN = el('b', '', this.cash);
  private cashD = el('span', '', this.cash);
  private own: { t: Words; k: string } | null = null;
  private timeLeft: number | null = null;
  private hudOn = true;
  private hurt = 0;
  private blow = new THREE.Vector3();
  private hitFrom: THREE.Vector3 | null = null;
  private ban0 = 0;
  private banT = 0;
  /** A mission title is up: speech waits for it. */ private shown = false;
  private banQ: Banner[] = [];
  private cache = canvas(16, 16);
  private cc = { x: 1e9, z: 0, s: 0 };
  private routeT = 0;
  private lastBars = '';
  private placeT = 0;
  private placeAge = 0;
  private placeN = '';
  private hold = 0;
  private heatN = -1;
  private v = new THREE.Vector3();
  private toastQ: [Words, Words | undefined, number, boolean, boolean][] = [];
  /** seconds the notice on screen still stands */ private toastT = 0;

  constructor(private g: Game) {
    this.talk = new Speech(g, {
      sub: this.sub,
      who: this.subW,
      en: this.subT,
      fa: this.subD,
      skip: this.skip,
      scene: () => this.stage.classList.contains('b-lb'),
      menu: () => this.menus.open,
    });
    const st = document.createElement('style');
    st.textContent = (woven() + CSS + ACT_CSS).replaceAll(':focus-visible', ':is(:focus-visible,.pad :focus)');
    /* after a mouse click the browser hides the focus ring, and a controller needs it */ this.act = new ActPanel(this.hudEl, () => this.g.settings.dari);
    document.head.appendChild(st);
    this.beams = new Beams(g);
    this.ground = new Way(g);
    const sm = el('small', '', this.spd, 'km/h');
    void sm;
    this.spdH = el('i', '', el('div', '', this.spd));
    this.spdF = el('i', '', el('div', 'fuel', this.spd));
    for (let i = 0; i < 3; i++) el('i', '', this.heat);
    for (let i = 0; i < 4; i++) el('i', '', this.ph);
    el('u', '', this.ph);
    el('p', '', this.ph, 'Click or E to take the picture. Scroll to zoom. P to lower the camera.');
    el('b', '', this.ph);
    el('span', 'b-key', this.skip, 'Enter');
    el('span', '', this.skip, 'Next line, hold to skip');
    for (const e of [
      this.les,
      this.pts,
      this.obj,
      this.met,
      this.tim,
      this.spd,
      this.pr,
      this.look,
      this.ph,
      this.sub,
      this.ban,
      this.skip,
      this.heat,
      this.veil,
      this.cash,
    ])
      e.hidden = true;
    this.menus = new Menus(g, this);
  }
  async init() {
    const g = this.g;
    looks(g.settings);
    rumble(g);
    this.art = new MapArt(g.world, await g.beside.ask('relief', { splatA: g.world.splatA }));
    FAR.push(...valleyPlaces(g.world).filter((p) => inArea(p) && !GUIDE.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 60)));
    this.art.valley.ready = () => {
      this.cc.s = 0;
      this.menus.dirty = true;
    };
    g.on('player:damage', ({ n, from }) => {
      this.hurt = Math.min(1, this.hurt + 0.25 + n / 60);
      this.hitFrom = from ? this.blow.copy(from) : null;
    });
    g.on('player:dead', () => {
      this.hurt = 1;
    });
    addEventListener('resize', () => {
      this.lastBars = '';
      this.cc.x = 1e9;
      this.strip();
    });
    this.strip();
    document.fonts?.load('500 20px Kufi');
    document.fonts?.load('500 20px Kufi', 'بامیان');
    this.menus.init();
  }
  private strip() {
    const h = Math.max(8, Math.round((this.obj.clientHeight || 60) * dpr())),
      k = (0.55 * rem() * dpr()) / 4;
    this.objC.width = k * 4;
    this.objC.height = h;
    weave(this.objC.getContext('2d')!, k, 4, 0, Math.ceil(h / k), (c, r) => (c === 3 ? 'walnut' : teeth(r, c, 'ochre', 'madder')));
  }

  get blocking() {
    return this.menus.open;
  }
  prompt(text: Words | null, key = 'E') {
    this.own = text ? { t: text, k: key } : null;
  }
  /** The Dari half, if the player wants to see Dari. */
  private fa(e: HTMLElement, w: Words | null | undefined) {
    const t = this.g.settings.dari ? fa(w) : '';
    e.hidden = !t;
    keyed(e, t, this.g.input.usingPad);
  }
  private hints() {
    keyed(this.objD, en(this.det), this.g.input.usingPad);
    this.fa(this.objF, this.goalT);
    this.fa(this.objE, this.det);
    const pad = this.g.input.usingPad;
    this.objG.hidden = !gist(this.objG, en(this.det), pad);
    this.objH.hidden = this.objG.hidden || !this.g.settings.dari || !gist(this.objH, fa(this.det), pad);
  }
  private why = false;
  /** What a whole mission is about: it is said once, over the first goal, and each new goal first comes large into the middle. null: goals are only written in the corner. */
  purpose(t: Words | null) {
    if (t && en(t) !== this.objA.textContent) this.why = true;
    this.objA.textContent = en(t);
    this.objA.hidden = !t;
  }
  private largeT = 0;
  /** The new goal in the middle of the picture, until he has read it; then it stands in the corner. */
  private large(on: boolean) {
    this.largeT = on ? 3.4 : 0;
    this.obj.classList.toggle('big', on);
    this.obj.classList.toggle('why', on && this.why);
    if (on) this.why = false;
  }
  private howT = 0;
  /** All of how to do it, for as long as it takes to read. */
  private how(on: boolean) {
    this.howT = on && en(this.det) ? 3 + readTime(en(this.det), this.g.settings.dari ? fa(this.det) : '') : 0;
    this.obj.classList.toggle('how', this.howT > 0);
  }
  /** Somebody armed close by, or the gun in his hand: nothing large may cover them. */
  private danger() {
    return link.gun.out || [...this.marks.values()].some((m) => m.kind === 'enemy' && at(m.pos).distanceTo(this.g.player.position) < 70);
  }
  objective(text: Words | null, detail?: Words) {
    if (this.tickT > 0) {
      if (en(text) !== en(this.goalT)) {
        this.then = [text, detail];
        return;
      }
      this.tickT = 0;
      this.obj.classList.remove('did');
    }
    if (en(detail) !== en(this.det)) this.hint(true);
    const was = en(this.goalT);
    this.goalT = text ?? '';
    this.obj.hidden = !text && this.met.hidden;
    this.objT.textContent = en(text);
    this.det = detail ?? '';
    this.hints();
    this.objD.hidden = !detail;
    if (!text) {
      this.how(false);
      return this.large(false);
    }
    if (en(text) !== was) {
      this.how(false);
      this.mapT = 8;
      /* a new goal is seen and heard, the same goal in other words is not */ this.obj.classList.remove('new');
      void this.obj.offsetWidth;
      this.obj.classList.add('new');
      if (!this.objA.hidden && !this.danger()) this.large(true);
      if (was && this.g.started && !this.menus.open) this.g.audio.play('ui_objective', { vol: 0.5 });
    }
    requestAnimationFrame(() => this.strip());
  }
  /** The goal is reached: a tick for a moment, and only then the next one. */
  private tickT = 0;
  private then: [Words | null, Words?] = [null];
  did() {
    if (this.obj.hidden || !this.goalT || this.tickT > 0) return;
    this.tickT = 1.3;
    this.then = [null];
    this.obj.classList.remove('new', 'look');
    this.large(false);
    this.obj.classList.add('did');
    if (this.g.started) this.g.audio.play('ui_objective', { vol: 0.5, rate: 1.3 });
  }
  private ticks(dt: number) {
    if (this.largeT > 0 && !this.root.classList.contains('busy') && (this.largeT -= dt) <= 0) this.large(false);
    if (this.howT > 0 && (this.howT -= dt) <= 0) this.how(false);
    if (this.lit > 0 && (this.lit -= dt) <= 0) for (const e of [this.obj, this.mk]) e.classList.remove('look');
    if (this.tickT <= 0 || (this.tickT -= dt) > 0) return;
    this.obj.classList.remove('did');
    this.goalT = '';
    this.objective(...this.then);
  }
  hint(on: boolean) {
    this.obj.classList.toggle('known', !on);
  }
  private lit = 0;
  remind() {
    this.hint(true);
    this.how(true);
    this.mapT = 12;
    this.lit = 3.3;
    for (const e of [this.obj, this.mk]) {
      e.classList.remove('new', 'look');
      void e.offsetWidth;
      e.classList.add('look');
    }
    this.g.audio.play('ui_objective', { vol: 0.6 });
  }
  private lesson: Pair | null = null;
  private lesT0 = 0;
  teach(t: Pair | null, done = false) {
    this.les.classList.toggle('did', done);
    if (!t) {
      this.lesT0 = done ? 0.9 : 0.01;
      return;
    }
    this.lesT0 = 0;
    this.lesson = t;
    this.les.hidden = false;
    lesson(this.lesT, t[0], this.g.input.usingPad);
    this.fa(this.lesF, t);
  }
  private ground: Way;
  private path: boolean | [number, number][] | null = null;
  /** arrows lie on the ground too */ private arrowsOn = true;
  way(w: boolean | [number, number][] | null, ground = true) {
    this.arrowsOn = ground;
    if (w === this.path) return;
    this.path = w;
    this.routeT = 0;
    if (w !== true) this.route = [];
  }
  far() {
    const t = this.target(),
      p = this.g.player.position;
    if (!t) return null;
    const w = this.route,
      e = w[w.length - 1];
    if (w.length < 2 || this.waypoint) return t.distanceTo(p);
    const { rest, off } = ahead(w, p.x, p.z);
    return off + long(rest) + Math.hypot(e[0] - t.x, e[1] - t.z);
  }
  private goalT: Words = '';
  /** goal and hint as on screen, for the pause menu */ get aim(): [Words, Words] {
    if (this.tickT > 0) return [this.then[0] ?? '', this.then[1] ?? ''];
    return this.obj.hidden ? ['', ''] : [this.goalT, this.det];
  }
  say(who: string, text: string | Pair, dari?: string, secs = 0) {
    if (typeof text !== 'string') [text, dari] = text;
    const h = this.g.missions?.hero,
      name = (s: string) => called(h && s.includes('{hero') ? s.replaceAll('{hero}', h[0]).replaceAll('{hero-dari}', h[1]) : s);
    return this.talk.say(name(who), name(text), dari && name(dari), secs);
  }
  remark(who: string, line: Pair) {
    if (!this.talk.free) return false;
    void this.say(who, line);
    this.talk.first();
    return true;
  }
  warn(who: string, line: Pair) {
    void this.say(who, line);
    this.talk.first(true);
  }
  /** New words for the line that is on screen now, such as a voice that gets clearer. */
  reword(line: Pair) {
    this.talk.reword(line);
  }
  hush() {
    this.talk.hush();
  }
  get talking() {
    return this.talk.busy;
  }
  get titled() {
    return this.banT > 0.5;
  }
  private noted: [Words, Words | undefined, number, boolean, boolean] | null = null;
  /** The same message is not shown twice at a time. `whole`: all of it, also in a mission. `now`: the answer to what the player just did; the notice on screen makes way and comes back after it, unless it was such an answer itself. */
  toast(title: Words, body?: Words, whole = false, now = false) {
    const k = en(title) + '|' + en(body);
    if (
      this.toastQ.some((q) => en(q[0]) + '|' + en(q[1]) === k) ||
      [...this.toasts.children].some((e) => (e as HTMLElement).dataset.k === k && !e.classList.contains('out'))
    )
      return;
    if (now) {
      const t = this.toasts.firstElementChild;
      /* an answer to what he did before that is no longer true */ this.toastQ = this.toastQ.filter((q) => !q[4]);
      this.toastQ.unshift([title, body, this.g.time, whole, true]);
      if (t && !t.classList.contains('out') && this.noted) {
        if (!this.noted[4]) this.toastQ.splice(1, 0, this.noted);
        this.toastT = 0;
      }
    } else this.toastQ.push([title, body, this.g.time, whole, false]);
    this.pump();
  }
  /** Something the player should know once, but not now: it waits until nothing else has been on the screen for a while. */
  later(title: Words, body: Words) {
    if (!this.laterQ.some((q) => en(q[0]) === en(title))) this.laterQ.push([title, body]);
  }
  private laterQ: [Words, Words][] = [];
  /** seconds without a title, a notice, speech or a new page */ private calmT = 0;
  private rest(dt: number) {
    const L = lifeOf(this.g),
      loud = this.g.paused || this.banT > 0 || !!this.banQ.length || this.talk.busy || !!this.toasts.childElementCount || !!L?.guide?.fresh || !!this.newsN;
    this.calmT = loud ? 0 : this.calmT + dt;
    if (this.calmT < 7 || !this.laterQ.length || this.g.missions.active || L?.cur) return;
    const [t, b] = this.laterQ.shift()!;
    this.toast(t, b);
    this.calmT = 0;
  }
  private pump() {
    if (this.toasts.childElementCount || this.stage.classList.contains('b-lb')) return;
    let n = this.toastQ.shift();
    /* in a mission a notice that waited so long is no longer true */ while (n && this.g.missions?.active && this.g.time - n[2] > STALE)
      n = this.toastQ.shift();
    if (!n) return;
    const t = el('div', 'b-toast', this.toasts);
    this.noted = n;
    const [a, b, , whole] = n,
      pad = this.g.input.usingPad,
      d = this.g.settings.dari,
      put = (w: string, c = '') => {
        if (w) keyed(el('span', c, t), w, pad).dataset.t = w;
      };
    t.dataset.k = en(a) + '|' + en(b);
    el('b', '', t, en(a));
    if (d && fa(a)) el('b', 'fa', t, fa(a));
    /* in a mission only what helps now */ const cut = (w: string) => (this.g.missions?.active && !whole ? lead(w) : w);
    put(cut(en(b)));
    if (d) put(cut(fa(b)), 'fa');
    this.toastT = 0.6 + readTime(en(a) + ' ' + cut(en(b)), cut(fa(b)));
  }
  /** The clock of the notice on screen: it stops in the pause menu and goes slower while his hands are full. */
  private notice(dt: number) {
    const t = this.toasts.firstElementChild;
    if (!t || t.classList.contains('out')) return;
    if ((this.toastT -= this.talk.full ? 0.8 * dt : dt) <= 0) {
      t.classList.add('out');
      setTimeout(() => {
        t.remove();
        this.pump();
      }, 600);
    }
  }
  banner(title: string, sub?: Words, kind: 'start' | 'pass' | 'fail' = 'start') {
    if (kind === 'fail') this.drop();
    this.banQ.push({ title, sub, kind });
  }
  card(title: string, sub: Words, kind: 'pass' | 'fail', o: { facts?: Fact[]; tip?: Words; close?: Close; key?: Words; secs?: number } = {}) {
    this.drop();
    return new Promise<boolean>((done) => this.banQ.push({ title, sub, kind, ...o, done }));
  }
  /** Nothing waits for a title that will not be shown. */
  private drop() {
    const q = this.banQ;
    this.banQ = [];
    this.banT = 0;
    q.forEach((b) => b.done?.(false));
  }
  private showBanner(q: Banner) {
    const { title, sub, kind } = q,
      end = kind !== 'start',
      b = this.ban;
    this.cardOver();
    this.now = q;
    b.textContent = '';
    b.classList.remove('in');
    b.classList.toggle('end', end);
    const k = Math.round((2.1 * rem() * dpr()) / 7),
      n = end ? 96 : 72;
    const c = el('canvas', '', b);
    c.width = k * n;
    c.height = k * 7;
    weave(
      c.getContext('2d')!,
      k,
      n,
      0,
      7,
      kind === 'pass' ? strip(n, 'ochre', 'night') : kind === 'fail' ? strip(n, 'madder', 'soot') : strip(n, 'lapis', 'ochre'),
    );
    const [head, dari] = title.split('|'),
      d = this.g.settings.dari;
    el('h2', '', b, head);
    if (d && dari) el('div', 'fa', b, dari);
    if (sub) el('p', '', b, en(sub));
    if (d && fa(sub)) el('p', 'fa', b, fa(sub));
    if (q.tip) {
      el('p', 'tip', b, en(q.tip));
      if (d) el('p', 'fa tip', b, fa(q.tip));
    }
    if (q.facts?.length) {
      const l = el('dl', '', b);
      for (const f of q.facts) {
        const o = el('div', '', l);
        (['dt', 'dd'] as const).forEach((tag, i) => {
          el(tag, '', o, en(f[i]));
          if (d) el(tag, 'fa', o, fa(f[i]));
        });
      }
    }
    if (q.close) this.near(b, q.close);
    if (q.key) {
      const p = el('div', 'go', b);
      face(el('span', 'b-key', p), keyName('Enter', this.g.input.usingPad), this.g.input.usingPad);
      p.append(en(q.key));
      if (d && fa(q.key)) el('span', 'fa', p, fa(q.key));
    }
    twin(b, d);
    b.hidden = false;
    b.style.opacity = '1';
    void b.offsetWidth;
    b.classList.add('in');
    this.shown = !end;
    this.root.classList.add('titled');
    this.ban0 = this.banT = q.secs ?? (kind === 'fail' ? 3.4 : titleTime(sub));
    this.veil.hidden = !end;
    this.root.classList.toggle('ended', end);
    this.lost = kind === 'fail';
  }
  /** One bar: where he lost, his best try as a line to beat, and the goal at its end. */
  private near(b: HTMLElement, c: Close) {
    const o = el('div', 'near' + (c.first ? ' top' : ''), b),
      put = (cls: string, k: number, ws: Pair[], to: HTMLElement = o) => {
        const l = el('div', cls, to);
        l.style.setProperty('--k', String(k));
        for (const w of ws) {
          el('span', '', l, en(w));
          if (this.g.settings.dari && fa(w)) el('span', 'fa', l, fa(w));
        }
      };
    put('at', c.k, c.first ? [c.now, ['Your best try yet']] : [c.now]);
    const r = el('div', 'bar', o);
    r.style.setProperty('--k', String(c.k));
    el('i', '', r);
    if (c.best) el('u', '', r).style.setProperty('--k', String(c.best.k));
    put('end', 1, [c.end], r);
    if (c.best) put('best', c.best.k, [['Best try:'], c.best.say]);
  }
  private now: Banner | null = null;
  /** the colours go when something went wrong */ private lost = false;
  private grey = 0;
  private cardOver() {
    const q = this.now;
    this.now = null;
    q?.done?.(!!q.picked);
  }
  private title(dt: number) {
    const g = this.g,
      G = g.engine.grade.uniforms.get('desat');
    this.grey += ((this.lost ? 0.85 : 0) - this.grey) * (1 - Math.exp(-dt * (this.lost ? 4 : 9)));
    if (G) G.value = this.grey < 0.005 ? 0 : this.grey;
    this.ban.style.visibility = this.menus.open ? 'hidden' : '';
    if (this.banT > 0) {
      const q = this.now;
      if (q?.done && !this.menus.open && this.banT < (q.secs ?? 4) - 0.6 && (g.input.pressed('Enter') || (g.input.usingPad && g.input.pressed('Space')))) {
        q.picked = true;
        this.banT = Math.min(this.banT, 0.5);
      }
      this.banT -= dt;
      if (this.banT <= 0.5) {
        this.ban.style.opacity = '0';
        this.veil.hidden = true;
        this.lost = false;
        this.root.classList.remove('titled', 'ended');
        this.cardOver();
      }
      if (this.banT <= 0) this.ban.hidden = true;
    } else if (this.banQ.length && dt > 0) this.showBanner(this.banQ.shift()!);
    else if (this.lost) this.lost = false;
  }
  mark(m: MarkerOpts) {
    this.unmark(m.id);
    const e = el('div', 'b-mk', this.mk),
      box = el('div', '', e),
      c = el('canvas', '', box);
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    x.translate(32, 32);
    glyph(x, m.kind ?? 'objective', 22);
    const ar = el('span', 'ar', e);
    const d = el('span', 'd', box);
    if (m.label) {
      el('span', '', box, en(m.label));
      if (this.g.settings.dari && fa(m.label)) el('span', 'fa', box, fa(m.label));
    }
    this.marks.set(m.id, { ...m, el: e, box, d, ar, half: m.label ? box.offsetWidth / 2 : 0, age: 0 });
    /* it has no place yet */ e.hidden = true;
    if (m.beam) this.beams.add(m.id, m.pos, m.kind ?? 'objective');
  }
  unmark(id: string) {
    const m = this.marks.get(id);
    if (m) {
      m.el.remove();
      this.marks.delete(id);
      this.beams.remove(id);
    }
  }
  private act: ActPanel;
  /** Keys, prices and gauges of the activity in hand. */
  /** An activity is open: the mission title and its marker step aside. */ private busy = false;
  panel(p: Panel | null, v = 0) {
    this.act.set(p, v, this.g.input.usingPad);
    if (this.busy !== !!p) {
      this.busy = !!p;
      this.root.classList.toggle('busy', this.busy);
    }
  }
  private timT = 0;
  timer(s: number | null) {
    if (this.timeLeft === null && s !== null) this.timT = 6;
    this.timeLeft = s;
    this.tim.hidden = s === null;
  }
  /** 3, 2, 1, go. */
  count(text: string, secs = 0.9) {
    const b = this.big;
    b.textContent = text;
    b.hidden = !text;
    b.classList.remove('in');
    void b.offsetWidth;
    b.style.animationDuration = secs + 's';
    b.classList.add('in');
  }
  score(n: number | null, how = '') {
    this.pts.hidden = n === null;
    if (n === null) return;
    const over = how === 'done' || how === 'lost';
    this.ptsW.textContent = how === 'lost' ? 'Drift lost' : 'Drift';
    this.ptsN.textContent = String(n);
    if (this.ptsX.textContent !== (over ? '' : how)) {
      this.ptsX.textContent = over ? '' : how;
      this.pts.classList.remove('up');
      void this.pts.offsetWidth;
      if (how && !over) this.pts.classList.add('up');
    }
    this.pts.classList.toggle('done', how === 'done');
    this.pts.classList.toggle('lost', how === 'lost');
  }
  meter(label: Words | null, v = 0, max = 1) {
    this.met.hidden = !label;
    if (label) {
      this.obj.hidden = false;
      if (this.metL.textContent !== en(label)) {
        this.metL.textContent = en(label);
        this.fa(this.metF, label);
      }
      this.metB.style.transform = `scaleX(${Math.max(0, Math.min(1, v / max))})`;
    }
  }
  get black() {
    return this.fadeEl.classList.contains('on');
  }
  /** The picture stays black whatever a mission asks for meanwhile; given false, it does what was asked last. */
  cover(on: boolean, secs = 0.8) {
    const was = this.held;
    this.held = null;
    if (on) this.held = was ?? 0;
    else if (was === 0) void this.fade(0, secs);
  }
  private held: 0 | 1 | null = null;
  fade(to: 0 | 1, secs = 0.6) {
    if (this.held !== null) {
      this.held = to;
      return new Promise<void>((r) => setTimeout(r, secs * 1000 + 30));
    }
    const e = this.fadeEl;
    /* black for longer than a breath: three knots in the corner say that the game is at work */ if (!e.firstChild) {
      const h = el('div', 'b-hold', e);
      for (let i = 0; i < 3; i++) el('i', '', h);
    }
    e.classList.toggle('on', to === 1);
    e.style.transition = `opacity ${secs}s`;
    void e.offsetWidth;
    e.style.opacity = String(to);
    return new Promise<void>((r) => setTimeout(r, secs * 1000 + 30));
  }
  /** Black bars: a talk begins. Hints of the play before it go, new ones wait until it is over. */
  letterbox(on: boolean) {
    const was = this.stage.classList.contains('b-lb');
    this.stage.classList.toggle('b-lb', on);
    this.ban.classList.toggle('lb', on);
    if (on === was) return;
    if (on) this.sweep();
    else this.pump();
  }
  /** All hints go, also those that wait. */
  sweep() {
    this.toastQ = [];
    for (const t of [...this.toasts.children]) {
      t.classList.add('out');
      setTimeout(() => {
        t.remove();
        this.pump();
      }, 600);
    }
  }
  hud(on: boolean) {
    this.hudOn = on;
  }
  chart(on: boolean) {
    this.mini.style.visibility = this.placeEl.style.visibility = on ? '' : 'hidden';
  }
  /** `hints`: what was still to be read belongs to a try that is over. */
  reset(hints = false) {
    if (hints) this.sweep();
    this.tickT = 0;
    this.obj.classList.remove('did', 'known', 'look');
    this.teach(null);
    this.way(null);
    this.hush();
    this.count('');
    this.over(null);
    this.panel(null);
    this.prompt(null);
    this.meter(null);
    this.objective(null);
    this.purpose(null);
    this.timer(null);
    this.letterbox(false);
    this.hud(true);
    this.chart(true);
    for (const id of [...this.marks.keys()]) if (id !== 'waypoint') this.unmark(id);
  }
  credits() {
    return this.menus.credits();
  }
  /** Black dip between title camera shots. */
  dip(v: number) {
    this.fadeEl.style.transition = 'none';
    this.fadeEl.style.opacity = String(v);
  }
  setWaypoint(x: number | null, z = 0) {
    this.unmark('waypoint');
    this.waypoint = null;
    this.route = [];
    this.routeT = 0;
    if (x !== null) {
      this.waypoint = new THREE.Vector3(x, this.g.world.heightAt(x, z), z);
      const w = this.g.world,
        far = (this.trip = away({ z }, w));
      this.mark({
        id: 'waypoint',
        pos: this.waypoint,
        kind: 'waypoint' as never,
        label: far ? [`Road trip to ${w.atLakes ? 'Bamyan' : 'Band-e Amir'}`, `سفر به ${w.atLakes ? 'بامیان' : 'بند امیر'}`] : undefined,
      });
    }
  }
  /** The marker stands in the other land. After the trip it is set again, on the ground that is loaded now. */ private trip = false;
  private det: Words = '';
  private padWas = false;
  private doing: Doing = '';
  private laid: HTMLElement | null = null;
  over(e: HTMLElement | null) {
    if (this.laid && this.laid !== e) this.laid.remove();
    this.laid = e;
    if (e && e.parentElement !== this.stage) this.stage.prepend(e);
  }
  snap(caption: string, place?: string) {
    if (!calm()) {
      this.flash.style.transition = 'none';
      this.flash.style.opacity = '.85';
      requestAnimationFrame(() => {
        this.flash.style.transition = 'opacity .45s';
        this.flash.style.opacity = '0';
      });
    }
    requestAnimationFrame(() => {
      const s = this.g.engine.canvas;
      keep(s, caption, place);
      const p = el('div', 'b-print pre', this.top),
        c = el('canvas', '', p);
      c.width = 640;
      c.height = 430;
      const k = Math.min(s.width / 640, s.height / 430) * 0.8;
      c.getContext('2d')!.drawImage(s, (s.width - 640 * k) / 2, (s.height - 430 * k) / 2, 640 * k, 430 * k, 0, 0, 640, 430);
      el('span', '', p, caption);
      el('small', '', p, 'Kept in your book, under Pictures');
      void p.offsetWidth;
      p.classList.remove('pre');
      setTimeout(() => p.classList.add('pre'), 4500);
      setTimeout(() => p.remove(), 5200);
    });
  }

  late(dt: number) {
    const g = this.g,
      p0 = g.player,
      real = 1 / 60;
    this.ticks(dt);
    this.notice(dt);
    if (this.lesT0 > 0 && (this.lesT0 -= dt) <= 0) {
      this.les.hidden = true;
      this.lesson = null;
    }
    this.root.classList.toggle('foot', !p0.vehicle);
    const doing = p0.vehicle ? 'car' : g.input.use === 'gun' ? 'gun' : '';
    if (this.padWas !== g.input.usingPad || (this.doing !== doing && g.input.usingPad)) {
      /* hints follow the keyboard or the controller */ this.padWas = g.input.usingPad;
      this.doing = doing;
      hands(doing);
      if (this.lesson && !this.lesT0) this.teach(this.lesson);
      this.root.classList.toggle('pad', this.padWas);
      this.hints();
      this.toasts.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => keyed(e, e.dataset.t!, this.padWas));
      face(this.skip.firstElementChild as HTMLElement, keyName('Enter', this.padWas), this.padWas);
    }
    this.menus.late(dt || real);
    const show = this.hudOn && g.started && !this.menus.open;
    this.hudEl.classList.toggle('off', !show);
    this.beams.update(dt, show);
    this.ground.update(this.route, show && !!this.path && this.arrowsOn && g.settings.way !== false && p0.camera?.mode !== 'photo');
    this.hurt = Math.max(0, this.hurt - dt * 0.9);
    const p = g.player,
      ok = typeof p.position?.x === 'number';
    /* in a scene the red does not cover the faces */ const scene = this.stage.classList.contains('b-lb') ? 0.3 : 1,
      low = ok && g.started ? Math.max(0, 0.45 - p.health / (p.maxHealth || 100)) * 0.5 * scene : 0;
    const hu = g.engine.grade.uniforms.get('hurt');
    if (hu) hu.value = Math.min(1, this.hurt + low * (calm() ? 1 : 0.8 + 0.2 * Math.sin(g.time * 5)));
    const sd = g.engine.grade.uniforms.get('side')?.value as THREE.Vector3 | undefined;
    if (sd) {
      const b = this.hurt > 0.01 && this.hitFrom,
        a = b ? p0.camera.yaw - Math.atan2(b.x - p.position.x, b.z - p.position.z) : 0;
      sd.set(Math.sin(a), Math.cos(a), b ? this.hurt / (this.hurt + low) : 0);
    }
    this.speech(dt);
    this.title(dt);
    if (g.started) this.rest(dt);
    else this.laterQ = [];
    this.stage.hidden = this.menus.open;
    if (!g.started) this.had = null;
    if (!g.started || !ok) return;
    if (this.waypoint && this.trip !== away(this.waypoint, this.g.world)) this.setWaypoint(this.waypoint.x, this.waypoint.z);
    if (this.waypoint && this.waypoint.distanceTo(p.position) < 14) this.setWaypoint(null);
    const ph = p.camera?.mode === 'photo';
    if (this.ph.hidden === ph) {
      this.ph.hidden = !ph;
      this.ph.lastElementChild!.textContent = '';
      keyed(
        this.ph.lastElementChild!.previousElementSibling as HTMLElement,
        'Click or E to take the picture. Scroll to zoom. P to lower the camera.',
        g.input.usingPad,
      );
    }
    if (show) {
      this.markers(ph, dt);
      if (!ph) {
        this.guide(dt);
        this.where(dt);
        if (g.settings.map !== 'off') this.minimap(dt);
      }
      this.mini.hidden = g.settings.map === 'off';
      this.placeEl.hidden = g.settings.names === false;
      this.info(ph, dt);
      this.need(dt);
    }
    this.corner.style.visibility = ph ? 'hidden' : '';
    this.hudEl.classList.toggle('shoot', ph && !g.missions.active);
  }
  /** The mission sets this when the view would make a good photograph. */
  /** Focal length, hour and blur under the frame of the free camera. */
  photoInfo(t: string, time: boolean, more = '') {
    const [p, b] = [...this.ph.children].slice(-2);
    b.textContent = t;
    keyed(
      p as HTMLElement,
      `Click or E takes the picture. Scroll zooms. ${more}${time ? 'Z and X change the time. ' : ''}T changes the blur. P lowers the camera.`,
      this.g.input.usingPad,
    );
  }
  photoGood(on: boolean) {
    this.ph.classList.toggle('good', on);
  }
  private speech(dt: number) {
    if (this.talk.update(dt, this.shown ? this.banT : 0, this.ban0 - this.banT > 1.2)) this.banT = Math.min(this.banT, 0.5);
  }
  private info(ph: boolean, dt: number) {
    const g = this.g,
      p = g.player;
    const v = p.vehicle;
    this.spd.hidden = !v || ph;
    if (v) {
      this.spdN.textContent = String(Math.round(Math.abs(v.speed) * 3.6));
      this.spdH.parentElement!.hidden = v.health / (v.maxHealth || 1) > 0.65;
      this.spdH.style.transform = `scaleX(${Math.max(0, v.health / (v.maxHealth || 1))})`;
      this.spdH.style.background = v.health / v.maxHealth < 0.35 ? C.madder : C.turq;
      const f = (v as unknown as { fuel?: number }).fuel ?? 1;
      this.spdF.parentElement!.hidden = !!v.mute || f > 0.25;
      this.spdF.style.transform = `scaleX(${f})`;
      this.spdF.style.background = f < 0.12 ? C.madder : '';
    }
    const c = g.interact.current;
    const t = this.own ?? (c ? { t: c.label, k: 'E' } : null);
    this.pr.hidden = !t || ph || p.state === 'scripted' || !!lifeOf(g)?.cur;
    this.les.style.visibility = this.pr.hidden ? '' : 'hidden';
    if (t) {
      face(this.prK, keyName(t.k, g.input.usingPad), g.input.usingPad);
      if (this.prT.textContent !== en(t.t)) {
        this.prT.textContent = en(t.t);
        this.fa(this.prF, t.t);
        this.pr.classList.toggle('long', en(t.t).length > 34);
      }
    }
    if (this.timeLeft !== null) {
      this.timT -= dt;
      this.tim.classList.toggle('rest', this.timT <= 0 && this.timeLeft > 30);
      const s = Math.max(0, Math.ceil(this.timeLeft));
      const q = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (this.tim.textContent !== q) {
        this.tim.textContent = q;
        this.tim.classList.toggle('low', s <= 15);
        /* at its start, at each half minute, and when it gets short */ if (s % 30 === 0) this.timT = 4;
      }
    }
    const w = Math.ceil(Number(g.vehicles.wanted) || 0);
    if (w !== this.heatN) {
      this.heatN = w;
      this.heat.hidden = w <= 0;
      [...this.heat.children].forEach((e, i) => e.classList.toggle('on', i < w));
    }
    this.purse();
    this.look.hidden = g.input.locked || g.input.usingPad || g.q.has('qa');
    const a = Math.round((p.health / (p.maxHealth || 100)) * 24),
      b = Math.round(Math.min(1, p.stamina > 1.01 ? p.stamina / 100 : p.stamina) * 48),
      key = a + ',' + b;
    if (key !== this.lastBars) {
      this.lastBars = key;
      this.drawBars(a, b);
    }
  }
  /** seconds the small map and his health still stand */ private mapT = 0;
  private vitT = 0;
  /** The small map, the name of the place and his health are there while they help. In a mission on foot the map comes with a new goal, for a far one that no arrows lead to, and while somebody keeps watch; it goes in a fight. */
  private need(dt: number) {
    const g = this.g,
      P = g.player,
      run = !!g.missions.active,
      angry = minds(g).angry,
      near = (m: Mark, r: number) => at(m.pos).distanceTo(P.position) < r,
      all = [...this.marks.values()],
      t = this.target();
    this.mapT -= dt;
    this.vitT -= dt;
    if (
      !run ||
      P.vehicle ||
      P.mount ||
      this.waypoint ||
      (!angry && ((t && !this.arrowsOn && t.distanceTo(P.position) > 40) || all.some((m) => m.sight && near(m, 75))))
    )
      this.mapT = Math.max(this.mapT, 1.5);
    if (P.health < P.maxHealth || (P.stamina > 1.01 ? P.stamina / 100 : P.stamina) < 0.7 || angry || all.some((m) => m.kind === 'enemy' && near(m, 25)))
      this.vitT = 2.5;
    const c = this.hudEl.classList,
      map = this.mapT > 0 && !(run && angry && !P.vehicle);
    c.toggle('nomap', !map);
    c.toggle('novital', this.vitT <= 0);
    c.toggle('story', run);
  }
  /** The one goal among several: the mission's own, or the nearest, and not another one at every step. */
  private main = '';
  private first() {
    const P = this.g.player.position,
      l = [...this.marks.values()].filter((m) => ['objective', 'story'].includes(m.kind ?? 'objective'));
    let best = l.find((m) => m.id === 'back') ?? l.find((m) => m.id === 'goal');
    if (!best) {
      const d = (m: Mark) => at(m.pos).distanceTo(P) - (m.id === this.main ? 4 : 0);
      for (const m of l) if (!best || d(m) < d(best)) best = m;
    }
    this.main = best?.id ?? '';
  }
  /** What came in or went out, for a few seconds, beside the small map. */
  private purse() {
    const n = Number(this.g.missions.money) || 0,
      dt = 1 / 60;
    if (this.had === null || !this.g.started) {
      this.had = n;
      return;
    }
    if (n !== this.had) {
      const d = n - this.had + (this.cashT > 1 ? this.cashSum : 0);
      this.had = n;
      this.cashSum = d;
      this.cashT = 4.5;
      this.cash.hidden = false;
      this.cash.classList.remove('in', 'out');
      void this.cash.offsetWidth;
      this.cash.classList.add('in');
      this.cashN.textContent = `${n} afghani`;
      this.cashD.textContent = d ? (d > 0 ? '+' : '−') + Math.abs(d) : '';
      this.cashD.classList.toggle('less', d < 0);
    }
    if (this.cashT > 0) {
      this.cashT -= dt;
      if (this.cashT < 0.5) this.cash.classList.add('out');
      if (this.cashT <= 0) this.cash.hidden = true;
    }
  }
  private had: number | null = null;
  private cashT = 0;
  private cashSum = 0;
  private drawBars(a: number, b: number) {
    const D = dpr(),
      W = 12.5 * rem() * D,
      H = 1.7 * rem() * D,
      c = this.bars;
    if (c.width !== Math.round(W)) {
      c.width = W;
      c.height = H;
    }
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(26,20,17,.78)';
    x.fillRect(0, 0, c.width, c.height);
    const k = W / 24,
      m = H * 0.36;
    for (let i = 0; i < 24; i++) {
      x.save();
      x.translate((i + 0.5) * k, m);
      x.rotate(Math.PI / 4);
      const s = k * 0.34;
      x.fillStyle = i < a ? (a < 8 ? '#d8452f' : '#c4483a') : 'rgba(234,223,201,.2)';
      x.fillRect(-s, -s, 2 * s, 2 * s);
      if (i < a) {
        x.fillStyle = C.plaster;
        x.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6);
      }
      x.restore();
    }
    x.fillStyle = 'rgba(234,223,201,.16)';
    x.fillRect(k * 0.2, H * 0.76, W - k * 0.4, H * 0.12);
    x.fillStyle = C.ochre;
    x.fillRect(k * 0.2, H * 0.76, ((W - k * 0.4) * b) / 48, H * 0.12);
  }
  /** What a mission shows in the lower right corner, in rem: marks keep clear of it. */
  keptOff: [number, number] = [0, 0];
  /** rem from below that belong to the small map and what stands over it: team/signs.ts */ keptLow = 25;
  private markers(ph: boolean, dt: number) {
    const g = this.g,
      w = innerWidth,
      h = innerHeight,
      pad = 3 * rem(),
      v = this.v;
    g.camera.updateMatrixWorld();
    const o = this.obj,
      words = !o.hidden && !this.root.classList.contains('busy'),
      gx = words ? o.offsetLeft + o.offsetWidth : 0,
      gy = words ? o.offsetTop + o.offsetHeight : 0;
    this.first();
    const run = !!g.missions.active,
      aims = link.gun.out && g.input.mouse.right;
    for (const m of this.marks.values()) {
      const p = this.goal(at(m.pos)),
        d = p.distanceTo(g.player.position),
        goal = ['objective', 'story'].includes(m.kind ?? 'objective'),
        second = run && goal && m.id !== this.main;
      m.age += dt;
      const mute = second || (run && goal && m.age > 6 && this.lit <= 0 && !m.small);
      if (mute !== !!m.mute) {
        m.mute = mute;
        m.el.classList.toggle('mute', mute);
        m.el.classList.toggle('second', second);
        m.bw = 0;
      }
      const enemy = m.kind === 'enemy';
      v.copy(p);
      v.y += m.high ? 3.6 : enemy ? 2.3 : m.beam ? 2.4 : m.small ? 0.5 : 2;
      v.applyMatrix4(g.camera.matrixWorldInverse);
      const behind = v.z > 0;
      v.applyMatrix4(g.camera.projectionMatrix);
      let sx = (v.x * 0.5 + 0.5) * w,
        sy = (-v.y * 0.5 + 0.5) * h;
      if (behind) {
        sx = w - sx;
        sy = h - sy;
      }
      const side = Math.max(m.mute ? 0 : m.half, rem()) + 0.4 * rem();
      const off = behind || sx < pad || sx > w - pad || sy < pad || sy > h - pad;
      const hide =
        /* without a small map everything he is sent to stands in the picture */ (m.map &&
          !(d < (m.near ?? 0)) &&
          (m.kind === 'place' || g.settings.map !== 'off')) ||
        (ph && !enemy) ||
        (this.busy && m.kind === 'story') ||
        d < (m.beam ? 5 : m.small ? 1.2 : 2.5) ||
        (second && (d > 60 || off)) ||
        (enemy && (d > 90 || off)) ||
        (m.kind === 'place' && off) ||
        (!m.map && d > (m.near ?? 1e9));
      m.el.hidden = hide;
      if (hide) continue;
      if (off) {
        const cx = w / 2,
          cy = h / 2;
        let dx = sx - cx,
          dy = sy - cy;
        if (behind && Math.abs(dy) < h * 0.4) dy = h * 0.4;
        const k = Math.min((w / 2 - pad) / Math.max(1, Math.abs(dx)), (h / 2 - pad) / Math.max(1, Math.abs(dy)));
        dx *= k;
        dy *= k;
        sx = cx + dx;
        sy = cy + dy;
        /* what is behind him: at the side, not under the spoken lines */ if (sy > h * 0.6 && Math.abs(dx) < w * 0.3) {
          if (Math.abs(dx) > 40 || !m.side) m.side = dx < 0 ? -1 : 1;
          sx = m.side < 0 ? pad : w - pad;
          sy = h * 0.45;
        }
        if (sx < 20 * rem() && sy > h - this.keptLow * rem()) {
          if (dx * dx > dy * dy) sy = h - this.keptLow * rem();
          else sx = 20 * rem();
        }
        /* nor on the goal, name and all */ if (sx < gx + side && sy < gy + 2.5 * rem()) {
          if (dx * dx > dy * dy) sy = gy + 2.5 * rem();
          else sx = gx + side;
        }
        /* a low window has no room between the two: beside the list */ if (sx < 20 * rem() && sy > h - this.keptLow * rem() + 1) sx = 20 * rem();
        /* nor on the speed, or what else stands in that corner */ const [qx, qy] = this.spd.hidden ? this.keptOff : [15, 9];
        if (sx > w - qx * rem() && sy > h - qy * rem()) {
          if (dx * dx > dy * dy) sy = h - qy * rem();
          else sx = w - qx * rem();
        }
        const a = Math.atan2(dy, dx);
        m.ar.style.transform = `translate(${Math.cos(a) * 1.5}rem,${Math.sin(a) * 1.5}rem) rotate(${a}rad)`;
        m.up = Math.sin(a) > 0.35;
      } else m.up = !!m.high;
      m.ar.hidden = !off;
      m.box.style.opacity = goal && aims ? '.3' : second ? '.55' : m.kind === 'place' ? '.85' : '1';
      m.sx = sx;
      /* what truly stands behind the words of the goal keeps its place, but without its name */ const under =
        !off && sx < gx + side && sy - (m.high ? 5 : 0.9) * rem() < gy;
      m.el.classList.toggle('under', under);
      m.sy = sy;
      if (under) m.box.style.opacity = '.4';
      m.far = d;
      const t = enemy ? '' : d > 995 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / (d > 60 ? 5 : 1)) * (d > 60 ? 5 : 1) + ' m';
      if (m.d.textContent !== t) m.d.textContent = t;
      if (!m.bw || m.len !== t.length || m.em !== rem()) {
        m.len = t.length;
        m.em = rem();
        m.el.classList.remove('bare', 'under');
        m.bw = m.box.offsetWidth;
        m.bh = m.box.offsetHeight;
      }
    }
    this.apart(w, h);
  }
  /** No name lies over another one, over the hero, or over what stands at the edges: the goal comes first, the others go above or below, lose their name, or wait. */
  private apart(w: number, h: number) {
    const R = rem(),
      g = this.g,
      P = g.player,
      now = g.time,
      v = this.v,
      rank = (m: { kind?: string }) => (['objective', 'story'].includes(m.kind ?? 'objective') ? 0 : m.kind === 'place' ? 2 : 1),
      [qx, qy] = this.spd.hidden ? this.keptOff : [15, 9];
    type Box = [number, number, number, number];
    const full: Box[] = [
      [0, h - (this.keptLow - 6) * R, (this.keptLow > 25 ? 21 : 17.5) * R, h],
      [w - qx * R, h - qy * R, w, h],
      [0, 0, 2 * R + this.obj.offsetWidth, this.obj.hidden ? 0 : 1.8 * R + this.obj.offsetHeight],
    ];
    if (this.placeEl.classList.contains('on')) full.push([0, h - (this.keptLow - 3) * R, 2 * R + this.placeEl.offsetWidth, h - (this.keptLow - 6) * R]);
    if (this.toasts.childElementCount) full.push([w - 23.5 * R, 0, w, 2 * R + this.toasts.offsetHeight]);
    /* what lies on the ground in front of him has its sign before him, not over his head */ let him: Box | null = null;
    if (!P.vehicle && P.state === 'foot') {
      const y = (up: number) => {
          v.copy(P.position);
          v.y += up;
          v.project(g.camera);
          return (-v.y * 0.5 + 0.5) * h;
        },
        a = y(P.crouching ? 1.6 : 1.85),
        b = y(0),
        x = (v.x * 0.5 + 0.5) * w;
      if (v.z < 1 && b > a) full.push((him = [x - (b - a) * 0.2, a, x + (b - a) * 0.2, b]));
    }
    for (const m of [...this.marks.values()].filter((q) => !q.el.hidden).sort((a, b) => rank(a) - rank(b) || a.far! - b.far!)) {
      const sx = m.sx!,
        l = !!m.label && sx < 5.5 * R,
        r = !!m.label && sx > w - 5.5 * R,
        box = (y: number, up: boolean, bare = false): Box => {
          const W = bare ? 1.7 * R : m.bw!,
            H = bare ? 1.7 * R : m.bh!,
            x = l ? sx - 0.85 * R : r ? sx + 0.85 * R - W : sx - W / 2,
            t = up ? y - H + 0.85 * R : y - 0.85 * R;
          return [x, t, x + W, t + H];
        },
        hits = (b: Box) => full.filter((q) => !(m.small && q === him) && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
      const tries: (() => [number, boolean, boolean] | null)[] = [
        () => [m.sy!, !!m.up, false],
        () => [m.sy!, !m.up, false],
        ...[true, false].map((up) => () => {
          let y = m.sy!;
          for (let i = 0; i < 4; i++) {
            const q = hits(box(y, up));
            if (!q.length) break;
            y = up ? Math.min(...q.map((o) => o[1])) - R : Math.max(...q.map((o) => o[3])) + R;
          }
          return Math.abs(y - m.sy!) < (rank(m) ? 6 : 30) * R && y > 2 * R && y < h - 2 * R ? ([y, up, false] as [number, boolean, boolean]) : null;
        }),
        () => [m.sy!, false, true],
      ];
      let k = -1,
        put: [number, boolean, boolean] | null = null;
      const held = m.alt! > 0 && now - m.altT! < 0.7 ? [m.alt!] : [];
      for (const i of [...held, 0, 1, 2, 3, 4]) {
        const q = tries[i]();
        if (q && !hits(box(...q)).length) {
          k = i;
          put = q;
          break;
        }
      }
      if (k !== m.alt) {
        m.alt = k;
        m.altT = now;
      }
      if (!put && !rank(m)) put = [m.sy!, !!m.up, false];
      const e = m.el;
      e.style.visibility = put ? '' : 'hidden';
      if (!put) continue;
      full.push(box(...put));
      e.classList.toggle('up', put[1]);
      e.classList.toggle('bare', put[2]);
      e.classList.toggle('l', l);
      e.classList.toggle('r', r);
      e.style.transform = `translate(${sx | 0}px,${put[0] | 0}px)`;
    }
  }
  /** A goal in the other land (Bamyan or the lakes) is reached by the road trip: the way leads to where that starts. */
  goal(p: V3): V3 {
    const w = this.g.world;
    if (!away(p, w)) return p;
    const q = wayTo(p, w, this.g.player.position);
    return this.gate.set(q.x, w.heightAt(q.x, q.z), q.z);
  }
  private gate = new THREE.Vector3();
  target(): V3 | null {
    if (this.waypoint) return this.goal(this.waypoint);
    for (const k of ['objective', 'story'])
      for (const m of this.marks.values())
        if ((m.kind ?? 'objective') === k && (m.map || !m.near) /* only shown close by: nobody is sent there */) return this.goal(at(m.pos));
    return null;
  }
  arrows() {
    return this.ground.sample();
  }
  private guide(dt: number) {
    this.routeT -= dt;
    const p = this.g.player.position,
      t = this.target(),
      own = Array.isArray(this.path) && !this.waypoint ? this.path : null;
    if (own) {
      const { rest } = ahead(own, p.x, p.z);
      this.route = long(rest) > 6 ? rest : [];
      return;
    }
    if (!t || t.distanceTo(p) < 45 || (this.path === false && !this.waypoint)) {
      this.route = [];
      return;
    }
    while (this.route.length > 2 && Math.hypot(this.route[1][0] - p.x, this.route[1][1] - p.z) < 14) this.route.shift();
    if (this.routeT > 0) return;
    this.routeT = 1.6;
    const r = this.g.vehicles.route(p, t) as unknown;
    this.route = Array.isArray(r) ? r : [];
  }
  /** what there is to do, for the small map: gathered twice a second */ private acts: NonNullable<ReturnType<typeof lifeOf>>['list'] = [];
  private actsT = 0;
  /** how the small map was drawn last */ private drawn = { t: 0, x: 0, z: 0, a: 0, s: 1, h: 0, w: 0 };
  private minimap(dt: number) {
    const g = this.g,
      p = g.player.position,
      D = dpr(),
      W = Math.round(12.5 * rem() * D),
      c = this.mini;
    if (c.width !== W) c.width = c.height = W;
    const drive = g.player.vehicle;
    let watch = false;
    if (!drive)
      for (const m of this.marks.values())
        if (m.sight && at(m.pos).distanceTo(p) < 75) {
          watch = true;
          break;
        }
    /* close in while somebody keeps watch */ const span = drive ? 190 + Math.min(110, Math.abs(drive.speed) * 6) : watch ? 48 : 120;
    const s = W / 2 / span;
    this.zoom += (s - this.zoom) * (this.zoom ? Math.min(1, dt * 2.5) : 1);
    const S = this.zoom;
    const px = 1.7 * (W / 460),
      half = 440,
      cs = Math.round(half * 2 * px);
    if (Math.abs(p.x - this.cc.x) > 70 || Math.abs(p.z - this.cc.z) > 70 || this.cc.s !== px) {
      this.cc = { x: p.x, z: p.z, s: px };
      if (this.cache.width !== cs) this.cache = canvas(cs, cs);
      this.art.draw(this.cache.getContext('2d')!, { cx: p.x, cz: p.z, s: px, w: cs, h: cs });
      this.cache.getContext('2d')!.restore();
    }
    const x = c.getContext('2d')!,
      b = Math.round(0.72 * rem() * D);
    const e = g.camera.matrixWorld.elements;
    const a = g.settings.map === 'north' ? 0 : Math.atan2(-e[10], -e[8]) + Math.PI / 2;
    const R = W / 2;
    const head = (drive ? drive.yaw : g.player.yaw) || 0,
      l = this.drawn;
    l.t += dt;
    /* drawn again once something on it has moved half a pixel, and 15 times a second for people on it */ if (
      l.w === W &&
      l.t < 0.064 &&
      Math.hypot(p.x - l.x, p.z - l.z) * S + (Math.abs(a - l.a) + Math.abs(S / l.s - 1)) * R + Math.abs(head - l.h) * 8 * D < 0.5
    )
      return;
    Object.assign(l, { t: 0, x: p.x, z: p.z, a, s: S, h: head, w: W });
    x.save();
    x.fillStyle = '#c9b18c';
    x.fillRect(0, 0, W, W);
    x.translate(R, R);
    x.rotate(-a);
    x.scale(S, S);
    x.translate(-p.x, -p.z);
    x.drawImage(this.cache, this.cc.x - half, this.cc.z - half, half * 2, half * 2);
    const dark = 1 - g.engine.uniforms.gDay.value;
    if (dark > 0.02) {
      /* by night the paper lies in the dark like everything else, the marks on it do not */ x.globalCompositeOperation = 'multiply';
      x.fillStyle = `rgb(${255 - 150 * dark},${255 - 140 * dark},${255 - 105 * dark})`;
      x.fillRect(p.x - 2 * span, p.z - 2 * span, 4 * span, 4 * span);
      x.globalCompositeOperation = 'source-over';
    }
    line(x, this.route, S, 4 * D);
    for (const m of this.marks.values())
      if (m.facing) {
        const q = at(m.pos),
          f = Math.PI / 2 - m.facing();
        x.beginPath();
        x.moveTo(q.x, q.z);
        const far = typeof m.sight === 'function' ? m.sight() : (m.sight ?? 14) * ((g.player as unknown as { crouching?: boolean }).crouching ? 0.63 : 1);
        x.arc(q.x, q.z, far, f - 0.64, f + 0.64);
        x.closePath();
        x.fillStyle = 'rgba(200,40,28,.5)';
        x.fill();
        x.strokeStyle = '#8e1f14';
        x.lineWidth = (1.6 * D) / S;
        x.stroke();
      }
    x.restore();
    const put = (wx: number, wz: number, f: () => void, clamp: boolean) => {
      const dx = (wx - p.x) * S,
        dz = (wz - p.z) * S;
      let u = dx * Math.cos(a) + dz * Math.sin(a),
        v = -dx * Math.sin(a) + dz * Math.cos(a);
      const lim = R - b - 9 * D,
        o = Math.max(Math.abs(u), Math.abs(v));
      if (o > lim) {
        if (!clamp) return;
        u *= lim / o;
        v *= lim / o;
      }
      x.save();
      x.translate(R + u, R + v);
      f();
      x.restore();
    };
    const L = lifeOf(g);
    if (L?.on && (this.actsT -= dt) <= 0) {
      this.actsT = 0.5;
      this.acts = L.list;
    }
    if (L?.on) for (const a of this.acts) put(a.x, a.z, () => badge(x, a.icon, 7.5 * D, !a.open), false);
    for (const m of this.marks.values()) {
      const q = this.goal(at(m.pos));
      put(q.x, q.z, () => glyph(x, m.kind ?? 'objective', (m.kind === 'place' || m.kind === 'enemy' ? 5 : 7) * D), m.kind !== 'place' && m.kind !== 'enemy');
    }
    x.save();
    x.translate(R, R);
    x.rotate(Math.PI - head - a);
    arrow(x, 8.5 * D);
    x.restore();
    if (this.frame.width !== W) {
      this.frame = canvas(W, W);
      const f = this.frame.getContext('2d')!,
        k = b / 4,
        n = Math.floor(W / k);
      weave(f, W / n, n, 0, n, (i, j) => {
        const u = Math.min(i, n - 1 - i),
          v = Math.min(j, n - 1 - j),
          m = Math.min(u, v);
        if (m > 3) return null;
        if (m === 3) return 'walnut';
        return teeth((u <= v ? j : i) - (n >> 1), m, 'night', 'wool');
      });
    }
    x.drawImage(this.frame, 0, 0);
    put(
      p.x,
      p.z - 1e5,
      () => {
        x.fillStyle = C.night;
        x.beginPath();
        x.arc(0, 0, 8.5 * D, 0, 7);
        x.fill();
        x.fillStyle = C.plaster;
        x.font = `600 ${11 * D}px Kufi`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('N', 0, D);
      },
      true,
    );
  }
  /** The name of the quarter, road or place, with or without the small map. */
  /** Something to do that the player has not met yet, said once in the line under the place, one at a time. */
  private newsT = 0;
  private newsN = '';
  private news(L: ReturnType<typeof lifeOf>) {
    const p = this.g.player;
    if (!L?.on || L.cur || p.vehicle || L.blocked()) return (this.newsN = '');
    if (this.g.time < this.newsT) return this.newsN;
    this.newsN = '';
    if (this.calmT < 3 || (this.g.time < this.newsT + 40 && this.newsT)) return '';
    const shown = (L.save.shown ??= []),
      a = L.list.filter((q) => q.open && !q.n && !shown.includes(q.id) && Math.hypot(q.x - p.position.x, q.z - p.position.z) < 45)[0];
    if (!a) return '';
    shown.push(a.id);
    L.store();
    this.newsT = this.g.time + 9;
    return (this.newsN = `Close by: ${a.title}`);
  }
  /** the metres to the nearest thing to do, under the name of the place */ private byD: HTMLElement | null = null;
  private where(dt: number) {
    const g = this.g,
      p = g.player.position;
    this.placeT -= dt;
    this.placeAge += dt;
    if (this.placeT <= 0) {
      this.placeT = 0.8;
      const q = here(p.x, p.z, (a, b) => {
        const r = g.world.nearestRoad(a, b, 9)?.road;
        return r?.en ?? r?.name ?? '';
      });
      const L = lifeOf(g),
        by = L?.on ? L.list.find((a) => a.icon !== 'camera' && Math.hypot(a.x - p.x, a.z - p.z) < 6) : null;
      /* at a counter its own name, not that of the shop next door */ if (by && !(by.icon === 'seat' && q.place)) {
        q.name = by.title;
        q.fa = by.dari;
      }
      const nw = L?.on && q.place && L.guide?.fresh === q.place.id ? 'New page in the guide book' : this.news(L);
      /* free play: the nearest thing he has not tried yet stays in view, so there is always something to walk to */ const todo =
        L?.on && !L.cur && !by && !g.missions.active && !g.player.vehicle
          ? L.list
              .filter((a) => a.open && !a.n && a.icon !== 'camera')
              .map((a) => ({ a, d: Math.hypot(a.x - p.x, a.z - p.z) }))
              .filter((t) => t.d < 160)
              .sort((a, b) => a.d - b.d)[0]
          : undefined;
      const n = q.name + q.sub + nw + (todo?.a.title ?? '');
      if (n !== this.placeN) {
        this.placeN = n;
        this.placeAge = 0;
        this.placeEl.textContent = '';
        el('b', '', this.placeEl, q.name);
        el('span', 'fa', this.placeEl, q.fa);
        if (nw || q.sub) el('small', nw ? 'nw' : '', this.placeEl, nw || q.sub);
        this.byD = null;
        if (todo) {
          const s = el('small', 'by', this.placeEl, `Close by: ${todo.a.title}, `);
          this.byD = el('span', '', s);
          el('span', 'fa', s, `نزدیک: ${todo.a.dari}`);
        }
      }
      if (this.byD && todo) this.byD.textContent = km(todo.d);
      this.placeEl.classList.toggle('on', !!q.name);
    }
    this.placeEl.classList.toggle('old', this.placeAge > 7);
  }
  private zoom = 0;
  private frame = canvas(4, 4);
}
export function create(g: Game): System {
  const h = new Hud(g);
  g.ui = h;
  return { name: 'ui', init: () => h.init(), warm: () => [h.beams.sample(), h.arrows()], late: (dt) => h.late(dt) };
}
export { M };
