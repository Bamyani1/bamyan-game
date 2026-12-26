import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Pair } from '../../../core/read';
import type { CameraShot, Game, V3 } from '../../../core/types';
import { el } from '../../../ui/index';
import { lamp } from '../../kit';
import { box, canvasTex, mats, mesh, once, rod, std } from '../../life/things';
import type { Run } from '../../run';
import { sheet, step } from '../missions/07_exchange/board';
import { blank, canvas, INK, potato, print, type Color, type Seal } from './paper_look';
import { FORGE, GOAL, HELP, no, PAPERS, PART, WRONG } from './paper_words';
import { leafOf, Page, type Paper } from './papers';
/**
 * Forging an order at a table: paper, seal, number, words and reason, each one a goal and a choice. At the end a friend looks at every part, and names the first that is wrong; only that one is made again.
 *   const table = new Table(m, at, yaw);  const { paper } = await new Forge(m, POTATO).play();  papers.mine.push(paper);
 */
export type Part = 'paper' | 'seal' | 'number' | 'words' | 'reason';
export const PARTS: Part[] = ['paper', 'seal', 'number', 'words', 'reason'];
/** What there is to choose from, and which of it is right; several may be. */
interface Choice<T> {
  of: T[];
  good: number[];
}
export interface ForgeSpec {
  title: Pair;
  /** who looks at it at the end */ friend: Pair;
  real: Paper;
  blank: { id: string; name: Pair; head: Pair };
  paper: Choice<{ color: Color; holes?: boolean }>;
  /** how each potato is cut: only what stands the wrong way round prints right */ seal: Choice<Seal>;
  number: Choice<number>;
  /** `note`: what this order brings, where every choice is allowed */ words: Choice<{ text: Pair; note?: Pair }> & { help?: Pair };
  reason: Choice<Pair | null>;
}
export type Made = Partial<Record<Part, number>>;
/** The parts that somebody who knows the real orders would see. */
export const judge = (s: ForgeSpec, made: Made): Part[] => PARTS.filter((p) => made[p] === undefined || !s[p].good.includes(made[p]!));
/** The order as far as it is made. The seal comes last. */
export function draft(s: ForgeSpec, made: Made, sealed = false): Partial<Paper> {
  const { paper: p, seal: q, number: n, words: w, reason: r } = made,
    cut = q === undefined ? undefined : s.seal.of[q];
  return {
    ...s.blank,
    ...(p === undefined ? {} : s.paper.of[p]),
    number: n === undefined ? undefined : s.number.of[n],
    words: w === undefined ? undefined : s.words.of[w].text,
    reason: r === undefined ? undefined : s.reason.of[r],
    seal: sealed && cut ? { ...cut, mirror: !cut.mirror } : undefined,
  };
}

export class Forge {
  misses = 0;
  made: Made;
  private s;
  private real: Page;
  private ours: Page;
  private work: HTMLElement;
  private tabs = new Map<Part, HTMLElement>();
  private cells: HTMLElement[] = [];
  private at = 0;
  private part: Part | 'stamp' | '' = '';
  private pressed = new Set<number>();
  private failed: Partial<Record<Part, number>> = {};
  /** `made`: parts that are there already, such as the cut seal in a later mission. */
  constructor(
    private m: Run,
    private spec: ForgeSpec,
    made: Made = {},
    /** his hand in the world, each time something is pressed on paper */ private onPress: () => void = () => {},
  ) {
    const g = m.g,
      fa = !!g.settings.dari,
      s = (this.s = sheet(g, spec.title, []));
    this.made = { ...made };
    s.body.className = 'fg';
    const both = (e: HTMLElement, t: Pair) => {
      el('span', '', e, t[0]);
      if (fa) el('span', 'fa', e, t[1]);
    };
    const col = (t: Pair, p: Page) => {
      const c = el('div', 'col', s.body);
      both(el('small', '', c), t);
      c.append(p.root);
      return p;
    };
    this.real = col(FORGE.real, new Page(fa, spec.real));
    const mid = el('div', 'mid', s.body),
      tabs = el('div', 'tabs', mid);
    for (const p of PARTS) {
      const t = el('div', '', tabs);
      both(t, PART[p]);
      this.tabs.set(p, t);
    }
    this.work = el('div', 'work', mid);
    this.ours = col(FORGE.ours, new Page(fa, draft(spec, this.made)));
    g.ui.over(s.root);
    m.after(() => this.close(), true);
  }
  /** What the robot must know. */ get state() {
    return {
      part: this.part,
      at: this.at,
      n: this.cells.length,
      pressed: [...this.pressed],
      good: this.part && this.part !== 'stamp' ? this.spec[this.part].good[0] : 0,
      rects: this.cells.map((c) => this.middle(c)),
    };
  }
  private middle(e: HTMLElement) {
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }
  private get fa() {
    return !!this.m.g.settings.dari;
  }
  private says(t: Pair, kind: string) {
    const f = this.spec.friend;
    this.s.tell([`${f[0]}: "${t[0]}"`, `${f[1]}: «${t[1]}»`], kind);
  }
  private mark(now: Part | null) {
    for (const [p, e] of this.tabs) {
      e.classList.toggle('on', p === now);
      e.classList.toggle('done', p !== now && this.made[p] !== undefined);
    }
  }

  async play(): Promise<{ paper: Paper; made: Made; misses: number }> {
    const { m } = this,
      g = m.g;
    let todo = PARTS.filter((p) => this.made[p] === undefined);
    for (;;) {
      for (const p of todo) {
        await this.choose(p);
        this.ours.draw(draft(this.spec, this.made));
        m.did();
        await m.wait(0.35);
      }
      await this.stamp();
      const bad = judge(this.spec, this.made);
      this.part = '';
      this.s.keys([]);
      for (const p of PARTS) {
        this.ours.mark(p, 'look');
        this.real.mark(p, 'look');
        await m.wait(0.55);
        this.ours.mark(null, 'look');
        this.real.mark(null, 'look');
        this.ours.mark(p, p === bad[0] ? 'bad' : 'good');
        if (p === bad[0]) break;
        g.audio.play('ui_hover', { vol: 0.4 });
      }
      if (!bad.length) break;
      const p = bad[0];
      this.misses++;
      this.failed[p] = (this.failed[p] ?? 0) + 1;
      g.audio.play('ui_fail', { vol: 0.5 });
      this.says(WRONG[p], 'bad');
      await m.wait(2.6);
      this.at = this.made[p]!;
      delete this.made[p];
      this.ours.draw(draft(this.spec, this.made));
      todo = [p];
    }
    g.audio.play('ui_objective', { vol: 0.7 });
    this.says(FORGE.good, 'good');
    await m.wait(3.2);
    this.close();
    return { paper: draft(this.spec, this.made, true) as Paper, made: this.made, misses: this.misses };
  }
  close() {
    this.part = '';
    const ui = this.m.g.ui;
    if (this.s.root.isConnected) ui.over(null);
  }

  private cell(cls: string) {
    const e = el('div', 'ch ' + cls, this.work.querySelector<HTMLElement>('.po') ?? this.work);
    this.cells.push(e);
    return e;
  }
  private fill(p: Part) {
    const { spec, work, fa } = this;
    work.textContent = '';
    this.cells = [];
    this.pressed.clear();
    work.className = 'work' + (p === 'paper' || p === 'seal' ? '' : ' list');
    const line = (t: Pair, cls = '') => {
      const e = this.cell('tx-c ' + cls);
      el('span', '', e, t[0]);
      if (fa) el('span', 'fa', e, t[1]);
      return e;
    };
    if (p === 'paper') for (const q of spec.paper.of) this.cell('sh').append(canvas(280, 404, (x) => blank(x, 280, 404, q.color, !!q.holes, 11)));
    if (p === 'seal') {
      el('div', 'po', work);
      spec.seal.of.forEach((q, i) => {
        const c = this.cell('');
        c.append(potato(220, q, i + 1));
        el('div', 'scrap', c);
      });
    }
    if (p === 'number') for (const n of spec.number.of) line(no(n), 'nm');
    if (p === 'words')
      for (const w of spec.words.of) {
        const e = line(w.text);
        if (w.note) {
          el('span', 'note', e, w.note[0]);
          if (fa) el('span', 'note fa', e, w.note[1]);
        }
      }
    if (p === 'reason') for (const r of spec.reason.of) line(r ?? FORGE.empty);
  }
  /** One part: go from one to the other, take one. A potato is pressed on the scrap paper first. */
  private async choose(p: Part) {
    const { m, s } = this,
      g = m.g,
      again = this.failed[p] ?? 0,
      from = again ? this.at : 0;
    this.fill(p);
    this.part = p;
    this.at = from;
    this.mark(p);
    s.tell(null);
    m.goal(...GOAL[p]);
    this.real.clear();
    let t = 0,
      helped = false,
      out = -1,
      label: Pair | null = null,
      first = true;
    const help = () => {
      helped = true;
      const h = p === 'words' ? this.spec.words.help : HELP[p];
      if (h) this.says(h, 'good');
      this.real.mark(p, 'hint');
    };
    await m.until((dt) => {
      s.tick();
      if (g.paused || g.ui.blocking) return false;
      g.input.use = 'hands';
      t += dt;
      if (first) {
        first = false;
        if (again >= 2) help();
        return false;
      }
      const to = step(
        g,
        this.at,
        this.cells.map((c) => this.middle(c)),
      );
      if (to !== null) this.at = to;
      this.cells.forEach((c, i) => c.classList.toggle('sel', i === this.at));
      const test = p === 'seal' && !this.pressed.has(this.at),
        want = test ? FORGE.print : PAPERS.take;
      if (label !== want) {
        label = want;
        s.keys([
          [['W', 'A', 'S', 'D'], PAPERS.choose],
          [['E'], want],
        ]);
      }
      if (t > 40 && !helped) help();
      if (!g.input.pressed('KeyE')) return false;
      if (!test) {
        out = this.at;
        return true;
      }
      const i = this.at,
        cut = this.spec.seal.of[i],
        c = this.cells[i];
      this.pressed.add(i);
      c.querySelector('canvas')!.replaceWith(potato(220, cut, i + 1, true));
      c.querySelector('.scrap')!.append(print(220, { ...cut, mirror: !cut.mirror }, i + 3));
      g.audio.play('stamp', { vol: 0.6 });
      this.onPress();
      this.real.mark('seal', 'hint');
      if (!helped) s.tell(FORGE.pressed);
      return false;
    });
    g.input.use = '';
    this.cells[out].classList.add('kept');
    this.real.clear();
    g.audio.play(p === 'paper' ? 'cloth' : 'ui_click', { vol: 0.6 });
    this.made[p] = out;
    this.mark(null);
  }
  /** The last touch: the seal comes down on our order. */
  private async stamp() {
    const { m, s, work } = this,
      g = m.g,
      q = this.made.seal!;
    this.part = 'stamp';
    this.cells = [];
    work.className = 'work';
    work.textContent = '';
    const d = el('div', 'stamp', work);
    d.append(potato(320, this.spec.seal.of[q], q + 1, true));
    s.tell(FORGE.ready);
    s.keys([[['E'], FORGE.stamp]]);
    m.goal(...GOAL.stamp);
    let first = true;
    await m.until(() => {
      s.tick();
      if (first) return (first = false);
      g.input.use = 'hands';
      return !g.paused && !g.ui.blocking && g.input.pressed('KeyE');
    });
    g.input.use = '';
    d.classList.add('down');
    this.onPress();
    await m.wait(0.45);
    this.ours.draw(draft(this.spec, this.made, true), true);
    g.audio.play('stamp', { vol: 1 });
    m.did();
    s.tell(null);
    await m.wait(0.7);
  }
}

const violet = once(() => std(new THREE.Color(INK).getHex(), 0.55)),
  skin = once(() => std(0x9a7444, 0.9)),
  half = once(() => new THREE.SphereGeometry(0.036, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.8, 0.96)),
  disc = once(() => new THREE.CircleGeometry(0.0355, 24).rotateX(-Math.PI / 2).scale(1, 1, 0.96));
/** Half a potato on the table, its cut side up, with the seal in it. */
const cutOf = (s: Seal, seed: number) => {
  const o = new THREE.Group(),
    map = canvasTex(128, 128, (x) => x.drawImage(potato(139, s, seed), -5.5, -5.5));
  map.userData.own = true;
  mesh(half(), skin(), 0, 0.029, 0, o);
  mesh(disc(), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }), 0, 0.0292, 0, o);
  return o;
};
const plain = (color: Color, holes: boolean): Paper => ({ id: color, name: ['', ''], color, holes, head: ['', ''] });
/** The low table of the forger: three stacks of paper, cut potatoes, ink, a knife and a lamp. Its front (+z) is where one sits. */
export class Table {
  root = new THREE.Group();
  private own: THREE.Object3D[] = [];
  private t = -1;
  private g: Game;
  constructor(
    private m: Run,
    at: V3,
    yaw: number,
    spec: ForgeSpec,
  ) {
    const g = (this.g = m.g),
      o = this.root,
      M = mats(),
      top = 0.26;
    o.position.copy(at);
    o.rotation.y = yaw;
    mesh(box(0.96, 0.03, 0.5), M.wood, 0, top - 0.015, 0, o);
    for (const x of [-0.43, 0.43]) for (const z of [-0.2, 0.2]) mesh(box(0.045, top - 0.03, 0.045), M.wood, x, (top - 0.03) / 2, z, o);
    spec.paper.of.forEach((q, i) => {
      const s = mesh(box(0.147, 0.014, 0.208), M.cloth, -0.36 + i * 0.175, top + 0.007, -0.11, o),
        l = leafOf(plain(q.color, !!q.holes));
      l.rotation.x = -Math.PI / 2;
      l.position.set(s.position.x, top + 0.0155, -0.11);
      o.add(l);
      this.own.push(l);
    });
    spec.seal.of.forEach((q, i) => {
      const c = cutOf(q, i + 1);
      c.position.set(0.2 + (i % 2) * 0.085, top, -0.15 + (i >> 1) * 0.085);
      c.rotation.y = i * 1.3;
      o.add(c);
      this.own.push(c);
    });
    mesh(box(0.1, 0.018, 0.07), M.dark, 0.24, top + 0.009, 0.12, o);
    mesh(box(0.086, 0.004, 0.056), violet(), 0.24, top + 0.0195, 0.12, o);
    const k = new THREE.Group();
    mesh(box(0.016, 0.004, 0.11), M.steel, 0, 0.004, -0.055, k);
    mesh(rod(0.009, 0.09, 8).rotateX(Math.PI / 2), M.wood, 0, 0.009, 0.045, k);
    k.position.set(0.36, top, 0.1);
    k.rotation.y = 0.5;
    o.add(k);
    const l = lamp();
    l.position.set(0.41, top, -0.16);
    l.scale.setScalar(0.8);
    o.add(l);
    g.scene.add(o);
    g.engine.adopt(o);
    m.after(() => this.end());
  }
  /** Where one looks from, with him left of the sheet and the table before him. */
  view(): CameraShot {
    const c = this.root.localToWorld(new THREE.Vector3(-0.35, 1.25, -1.75)),
      l = this.root.localToWorld(new THREE.Vector3(-0.78, 0.72, 0.4));
    return { from: [c.x, c.y, c.z], look: [l.x, l.y, l.z], fov: 44, dur: 1 };
  }
  /** His right hand comes down on the table once. */
  press = () => {
    const P = this.g.player as unknown as { root: THREE.Object3D; pose: ((r: Rig, dt: number) => void) | null },
      to = P.root.worldToLocal(this.root.localToWorld(new THREE.Vector3(0.02, 0.33, 0.1)));
    if (this.t >= 0 || P.pose) return;
    this.t = 0;
    const f = (r: Rig, dt: number) => {
      this.t += dt;
      const k = Math.min(1, this.t / 0.3) * Math.min(1, Math.max(0, (1.05 - this.t) / 0.4)),
        p = r.palms[1];
      p.p.set(to.x, to.y + 0.13 * Math.abs(Math.cos(Math.min(1, this.t / 0.5) * Math.PI * 0.5)), to.z);
      p.f.set(0.35, -0.35, 1).normalize();
      p.n.set(0, -1, -0.3).normalize();
      p.dir = 1;
      p.grip = 0.6;
      p.w = k * k * (3 - 2 * k);
      r.bend = 0.14 * p.w;
      if (this.t > 1.05) {
        p.w = r.bend = 0;
        this.t = -1;
        if (P.pose === f) P.pose = null;
      }
    };
    P.pose = f;
    this.stop = () => {
      if (P.pose === f) {
        P.pose = null;
        const r = (P as unknown as { rig: Rig | null }).rig;
        if (r) r.palms[1].w = r.bend = 0;
      }
    };
  };
  private stop = () => {};
  end() {
    this.stop();
    this.root.removeFromParent();
    for (const q of this.own)
      q.traverse((c) => {
        const t = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (t?.map?.userData.own) {
          t.map.dispose();
          t.dispose();
        }
      });
    this.own = [];
  }
}
/** For `warm` of a mission with this table. */
export const forgeSamples = () => [mesh(half(), skin()), mesh(half(), violet()), cutOf({}, 1), lamp()];
