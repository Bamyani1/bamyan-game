import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import { SOLID } from '../../../core/physics';
import { twoFaced } from '../../../core/plain';
import type { Pair } from '../../../core/read';
import type { CameraShot, Npc, PlayerApi, V3 } from '../../../core/types';
import { el } from '../../../ui/index';
import { canvasTex, once } from '../../life/things';
import type { Run } from '../../run';
import type { Row } from '../info';
import { sheet, step } from '../missions/07_exchange/board';
import { Order } from '../missions/07_exchange/order';
import type { Sheet } from '../missions/07_exchange/words';
import { blank, canvas, CSS, print, seal, type Color, type Seal } from './paper_look';
import { no, PAPERS } from './paper_words';
/**
 * Papers of the Dark Army: the hero takes them from a nail or a table, hangs them back, reads them, and shows them to a guard who looks at one part after the other.
 *   const papers = new Papers(m), nail = papers.lay(SLIPS, at, { yaw, wall: true });
 *   const slip = await papers.from(nail);  const { ok, part } = await papers.show(guard, slip, ROPE, { who: 'Guard', good: ROPE_GOOD });
 */
export interface Paper {
  id: string;
  name: Pair;
  color: Color;
  /** two holes at the left edge */ holes?: boolean;
  head: Pair;
  number?: number;
  /** lines such as day or truck: part, what it is, what stands there */ rows?: [part: string, name: Pair, value: Pair][];
  words?: Pair;
  /** null: the line for it is there and empty */ reason?: Pair | null;
  seal?: Seal;
}
/** One look of a guard: the part, when it is good, and what he says when it is not. */
export interface Ask {
  part: string;
  ok: (p: Paper) => boolean;
  bad: Pair;
}
/** The first thing that is wrong with this paper for somebody who asks for these, or -1. */
export const inspect = (p: Paper, asks: Ask[]) => asks.findIndex((a) => !a.ok(p));
/** For `keys` of a mission in which he carries papers. */
export const PAPER_KEY: Row = [['H'], 'Read your papers', ['RB']];
let styled = false;
export const style = () => {
  if (!styled) {
    styled = true;
    el('style', '', document.head, CSS);
  }
};

/** A paper on the screen. Without a colour it is not there yet: only a frame. */
export class Page {
  root = el('div', 'pp');
  private parts = new Map<string, HTMLElement>();
  constructor(
    private fa: boolean,
    p: Partial<Paper>,
  ) {
    style();
    this.draw(p);
  }
  private both(e: HTMLElement, t: Pair) {
    el('span', '', e, t[0]);
    if (this.fa) el('span', 'fa', e, t[1]);
  }
  private part(id: string, cls: string) {
    const e = el('div', cls, this.root);
    e.dataset.part = id;
    this.parts.set(id, e);
    return e;
  }
  draw(p: Partial<Paper>, land = false) {
    const r = this.root;
    r.textContent = '';
    this.parts.clear();
    r.dataset.part = 'paper';
    this.parts.set('paper', r);
    r.style.background = p.color ? '' : '#ffffff14';
    if (p.color) r.append(canvas(480, 692, (x) => blank(x, 480, 692, p.color!, !!p.holes)));
    if (p.color && p.head) this.both(el('h5', '', r), p.head);
    if (p.number !== undefined) this.both(this.part('number', 'no'), no(p.number));
    for (const [id, name, value] of p.rows ?? []) {
      const e = this.part(id, 'rw');
      el('small', '', e, name[0]);
      if (this.fa) el('small', 'fa', e, name[1]);
      else el('i', '', e);
      el('b', '', e, value[0]);
      if (this.fa) el('b', 'fa', e, value[1]);
    }
    if (p.words) this.both(this.part('words', 'tx'), p.words);
    if (p.reason !== undefined) {
      const e = this.part('reason', 'why');
      el('small', '', e, PAPERS.reason[0]);
      el('span', '', e);
      if (this.fa) el('small', 'fa', e, PAPERS.reason[1]);
      const line = el('i', '', e);
      if (p.reason) this.both(line, p.reason);
    }
    if (p.seal) this.part('seal', 'st' + (land ? ' land' : '')).append(print(256, p.seal));
  }
  /** Puts a frame round one part, and takes the last one of that kind away. */
  mark(id: string | null, kind: 'look' | 'good' | 'bad' | 'hint') {
    if (kind !== 'good') for (const e of this.parts.values()) e.classList.remove(kind);
    if (id) this.parts.get(id)?.classList.add(kind);
  }
  clear() {
    for (const e of this.parts.values()) e.classList.remove('look', 'good', 'bad', 'hint');
  }
}

const W = 0.148,
  H = 0.21,
  leaf = once(() => {
    const g = new THREE.PlaneGeometry(W, H, 6, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) / W) ** 2 * 0.03);
    g.computeVertexNormals();
    return twoFaced(g);
  });
/** The same paper as a thing in the world, upright, its writing towards +z. */
export function leafOf(p: Paper) {
  const map = canvasTex(256, 364, (x) => {
    blank(x, 256, 364, p.color, !!p.holes);
    x.fillStyle = 'rgba(35,26,18,.85)';
    x.font = "800 15px 'Alegreya Sans',sans-serif";
    x.fillText(p.head[0], 32, 32, 200);
    x.fillRect(32, 40, 200, 2);
    let y = 62;
    if (p.number !== undefined) {
      x.font = "800 20px 'Alegreya Sans',sans-serif";
      x.fillText(no(p.number)[0], 32, y);
      y += 14;
    }
    x.font = '700 13px ui-monospace,monospace';
    for (const [, name, value] of p.rows ?? []) {
      x.fillText(name[0], 32, y);
      x.fillText(value[0], 118, y, 114);
      y += 24;
    }
    let line = '';
    for (const w of [...(p.words?.[0].split(' ') ?? []), ''])
      if (!w || (line + w).length > 24) {
        x.fillText(line, 32, (y += 17), 200);
        line = w;
      } else line += (line ? ' ' : '') + w;
    if (p.seal) {
      x.translate(196, 304);
      x.rotate(-0.12);
      x.globalAlpha = 0.85;
      seal(x, 46, p.seal);
    }
  });
  map.userData.own = true;
  const o = new THREE.Mesh(leaf(), new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** For `warm` of a mission that shows papers. */
export const paperSamples = () => [leafOf({ id: '', name: ['', ''], color: 'white', head: ['', ''] })];
const toss = (o: THREE.Mesh) => {
  o.removeFromParent();
  const q = o.material as THREE.MeshStandardMaterial;
  q.map?.dispose();
  q.dispose();
};

type Posed = {
  root: THREE.Object3D;
  pose?: ((r: Rig, dt: number) => void) | null;
  posed?: ((r: Rig) => void) | null;
  act?: ((r: Rig, dt: number) => void) | null;
};
const UP = new THREE.Vector3(0, 1, 0),
  head = new THREE.Vector3(),
  a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  basis = new THREE.Matrix4();
/** A paper in somebody's hands: held out with the right one, or read with both. Space of the body: +z ahead, +x to his left. */
class InHand {
  private k = 0;
  private read: number;
  private want = 1;
  private hero: boolean;
  private steer = (r: Rig, dt: number) => {
    this.hands(r, dt);
    if (!this.hero) this.lay(r);
  };
  constructor(
    private who: Posed,
    readonly o: THREE.Mesh,
    private both: boolean,
  ) {
    this.read = +both;
    this.hero = 'posed' in who;
    who.root.add(o);
    o.visible = false;
    if (this.hero) {
      who.pose = this.steer;
      who.posed = (r) => this.lay(r);
    } else who.act = this.steer;
  }
  private hands(r: Rig, dt: number) {
    this.k = Math.max(0, Math.min(1, this.k + (this.want ? dt : -dt) / 0.55));
    this.read += (+this.both - this.read) * Math.min(1, dt * 5);
    const w = this.k * this.k * (3 - 2 * this.k),
      q = this.read,
      [L, R] = r.palms;
    r.local('Head', head);
    R.p.set(head.x - 0.1 - 0.02 * q, head.y - 0.37 + 0.05 * q, head.z + 0.45 - 0.15 * q);
    R.f.set(0.12, 0.05 + 0.5 * q, 1 - 0.25 * q).normalize();
    R.n.set(0.9, 0.4 - 0.3 * q, 0).normalize();
    R.dir = 1;
    R.grip = 0.42;
    R.w = w;
    L.p.set(head.x + 0.12, head.y - 0.32, head.z + 0.3);
    L.f.set(-0.12, 0.55, 0.75).normalize();
    L.n.set(-0.9, 0.1, 0).normalize();
    L.dir = 1;
    L.grip = 0.42;
    L.w = w * q;
    r.bend = 0.1 * w * q;
  }
  private lay(r: Rig) {
    const o = this.o;
    o.visible = this.k > 0.25;
    r.palm(1, a);
    r.palm(0, b);
    const q = this.read;
    b.lerp(a, 1 - q * 0.5);
    o.position.copy(b);
    o.position.y += 0.03 + 0.05 * q;
    o.position.z += 0.1 - 0.06 * q;
    /* lying on the hand it is turned to who takes it, read it is turned to himself */ const n = q > 0.5 ? a.set(0, 0.62, -0.78) : a.set(0, 0.86, 0.5),
      up = q > 0.5 ? b.set(0, 0.78, 0.62) : b.set(0, 0.5, -0.86);
    o.quaternion.setFromRotationMatrix(basis.makeBasis(head.copy(up).cross(n), up, n));
  }
  down() {
    this.want = 0;
  }
  end() {
    this.o.removeFromParent();
    const w = this.who,
      r = (w as unknown as { rig: Rig | null }).rig;
    if (this.hero ? w.pose !== this.steer : w.act !== this.steer) return;
    if (this.hero) w.pose = w.posed = null;
    else w.act = null;
    if (r) {
      r.palms[0].w = r.palms[1].w = r.bend = 0;
    }
  }
}

/** Where papers lie or hang. `gave`: the one he has taken from here. */
export interface Place {
  list: Paper[];
  gave: Paper | null;
  end(): void;
}
let serial = 0;
export class Papers {
  /** what he carries */ mine: Paper[] = [];
  /** a sheet is open */ busy = false;
  private pick: { at: number; n: number } | null = null;
  private places: Place[] = [];
  constructor(private m: Run) {
    style();
    m.each(() => {
      const g = m.g;
      if (!this.busy && this.mine.length && g.input.pressed('KeyH') && !g.paused && !g.ui.blocking && g.player.state === 'foot') void this.open();
    }, true);
    m.after(() => {
      for (const p of this.places) p.end();
    });
  }
  /** For the robot. */ get state() {
    return this.pick;
  }
  private get fa() {
    return !!this.m.g.settings.dari;
  }

  /** One sheet over the view, its hands busy with it, until `body` is done. */
  private async over<T>(title: Pair, keys: [string[], Pair][], body: (s: ReturnType<typeof sheet>) => Promise<T>) {
    const { m } = this,
      g = m.g,
      P = g.player,
      mine = P.state === 'foot',
      s = sheet(g, title, keys);
    this.busy = true;
    if (mine) P.setControl(false);
    g.ui.over(s.root);
    g.audio.play('cloth', { vol: 0.5 });
    let shut = false;
    const close = () => {
      if (shut) return;
      shut = true;
      this.busy = false;
      this.pick = null;
      g.input.use = '';
      g.ui.over(null);
      if (mine) P.setControl(true);
    };
    m.after(close, true);
    try {
      return await body(s);
    } finally {
      close();
    }
  }
  /** Papers side by side; answers which one he takes, or -1 when he leaves them. */
  choose(list: Paper[], title: Pair, take: Pair = PAPERS.take, leave: Pair | null = PAPERS.leave) {
    return this.over(title, [[['A', 'D'], PAPERS.choose], [['E'], take], ...(leave ? [[['X'], leave] as [string[], Pair]] : [])], async (s) => {
      const { m } = this,
        g = m.g,
        row = el('div', 'fan', s.body),
        pages = list.map((p) => new Page(this.fa, p));
      s.body.className = 'fg';
      for (const p of pages) row.append(p.root);
      const pick = (this.pick = { at: 0, n: list.length });
      let first = true,
        out = -2;
      const show = () => pages.forEach((p, i) => p.root.classList.toggle('sel', i === pick.at));
      show();
      await m.until(() => {
        s.tick();
        if (g.paused || g.ui.blocking) return false;
        g.input.use = 'hands';
        if (first) {
          first = false;
          return false;
        }
        const to = step(
          g,
          pick.at,
          pages.map((_, i) => ({ x: i * 100, y: 0 })),
        );
        if (to !== null) {
          pick.at = to;
          show();
        }
        if (g.input.pressed('KeyE')) out = pick.at;
        else if (leave && g.input.pressed('KeyX')) out = -1;
        return out > -2;
      });
      return out;
    });
  }
  /** Reads one paper, or looks through his own. */
  read(p: Paper) {
    return this.over(p.name, [[['E'], PAPERS.close]], async (s) => {
      s.body.className = 'fg';
      el('div', 'fan', s.body).append(new Page(this.fa, p).root);
      s.body.querySelector('.pp')!.classList.add('sel');
      let first = true;
      await this.m.until(() => {
        s.tick();
        if (first) return (first = false);
        return !this.m.g.paused && !this.m.g.ui.blocking && (this.m.g.input.pressed('KeyE') || this.m.g.input.pressed('KeyH'));
      });
    });
  }
  async open() {
    if (this.mine.length === 1) return this.read(this.mine[0]);
    const i = await this.choose(this.mine, PAPERS.yours, PAPERS.read, PAPERS.close);
    if (i >= 0) await this.read(this.mine[i]);
  }

  /** For the robot: the text with wrong letters that is open now. */ text: Order | null = null;
  /** A text with wrong letters that spell a word. He stands still over it, or the keys would also walk him about and press what is near. Answers how often he was wrong. */
  async spell(sheets: [Sheet, Sheet], title: Pair, stay = 1.5) {
    const { m } = this,
      P = m.g.player,
      mine = P.state === 'foot',
      t = (this.text = new Order(m, { sheets, title }));
    this.busy = true;
    if (mine) P.setControl(false);
    let shut = false;
    const close = () => {
      if (shut) return;
      shut = true;
      this.busy = false;
      this.text = null;
      t.close();
      if (mine) P.setControl(true);
    };
    m.after(close, true);
    try {
      await t.play();
      await m.wait(stay);
      return t.misses;
    } finally {
      close();
    }
  }

  /** Papers on a nail in the wall, or side by side on a table. Taking another one from the same place hangs the last one back. */
  lay(
    list: Paper[],
    at: V3,
    o: { yaw?: number; wall?: boolean; r?: number; title?: Pair; /** where he has to stand, if not at the papers */ from?: V3 } = {},
  ): Place {
    const { m } = this,
      g = m.g,
      root = new THREE.Group(),
      id = 'papers-' + serial++,
      all = [...list],
      made = new Map<Paper, THREE.Mesh>();
    root.position.copy(at);
    root.rotation.y = o.yaw ?? 0;
    g.scene.add(root);
    all.forEach((p, i) => {
      const q = leafOf(p),
        n = i - (all.length - 1) / 2;
      if (o.wall) {
        q.position.set(n * 0.035, -H / 2 - i * 0.012, 0.006 + i * 0.006);
        q.rotation.z = -n * 0.09;
      } else {
        q.position.set(n * (W + 0.03), 0.004, 0);
        q.rotation.set(-Math.PI / 2, 0, n * 0.12);
      }
      root.add(q);
      made.set(p, q);
    });
    g.engine.adopt(root);
    const place: Place = {
      list: all,
      gave: null,
      end: () => {
        g.interact.remove(id);
        root.removeFromParent();
        for (const q of made.values()) toss(q);
        made.clear();
      },
    };
    this.places.push(place);
    g.interact.add({
      id,
      pos: o.from ?? at,
      r: o.r ?? 1.8,
      label: PAPERS.look,
      priority: 5,
      enabled: () => !this.busy && !g.player.vehicle && place.list.length > 0,
      run: () => void this.open2(place, made, o.title ?? list[0].name),
    });
    return place;
  }
  private async open2(place: Place, made: Map<Paper, THREE.Mesh>, title: Pair) {
    const all = [...made.keys()],
      i = await this.choose(
        all.filter((p) => p !== place.gave),
        title,
      );
    if (i < 0) return;
    const p = all.filter((q) => q !== place.gave)[i];
    if (place.gave) {
      made.get(place.gave)!.visible = true;
      this.drop(place.gave);
    }
    place.gave = p;
    place.list = all.filter((q) => q !== p);
    made.get(p)!.visible = false;
    this.mine.push(p);
    this.m.g.audio.play('pickup', { vol: 0.6 });
  }
  /** Waits until he has taken one from this place. */
  async from(place: Place) {
    await this.m.until(() => !!place.gave && !this.busy);
    return place.gave!;
  }
  drop(p: Paper) {
    const i = this.mine.indexOf(p);
    if (i >= 0) this.mine.splice(i, 1);
  }

  /** Beside the two of them, a little from behind the hero, so that the guard's face and the paper are seen; they stand in the left half, the paper has the right one. Of all such places it takes the one with the most air and nothing close before the lens. */
  private beside(p: V3, q: V3): CameraShot {
    const ph = this.m.g.physics,
      mid = p
        .clone()
        .lerp(q, 0.5)
        .setY(p.y + 1.45),
      on = q.clone().sub(p).setY(0).normalize(),
      air = (from: V3, d: V3, max: number) => ph.raycast(from, d, max, SOLID)?.dist ?? max;
    let best = -1,
      shot: CameraShot | null = null;
    for (const s of [1, -1])
      for (const back of [0.55, 0.3, 0.8, 0.1]) {
        const d = new THREE.Vector3(on.z * s, 0, -on.x * s).multiplyScalar(Math.cos(back)).addScaledVector(on, -Math.sin(back)),
          l = Math.min(2.4, air(mid, d, 2.75) - 0.35);
        if (l < 1) continue;
        const c = mid.clone().addScaledVector(d, l),
          right = new THREE.Vector3(d.z, 0, -d.x),
          look = mid.clone().addScaledVector(right, l * 0.3),
          ahead = look.clone().sub(c).normalize();
        let free = 9;
        for (let k = -4; k <= 4; k++) free = Math.min(free, air(c, a.copy(ahead).applyAxisAngle(UP, k * 0.15), 3.2));
        const worth = l + free * 0.8 - Math.abs(back - 0.55) * 0.6;
        if (worth <= best) continue;
        best = worth;
        look.y -= 0.12;
        shot = { from: [c.x, c.y + 0.08, c.z], look: [look.x, look.y, look.z], fov: 46, dur: 1 };
      }
    return shot ?? { from: [p.x - on.x * 1.2, p.y + 1.9, p.z - on.z * 1.2], look: [q.x, q.y + 1.3, q.z], fov: 50, dur: 1 };
  }
  /** Hands the paper to a guard, who looks at one part after the other and stops at the first that is wrong. He gives it back unless he keeps it. */
  async show(n: Npc, p: Paper, asks: Ask[], o: { who: string; good: Pair; cam?: CameraShot; keep?: boolean; /** seconds for each part */ pace?: number }) {
    const { m } = this,
      g = m.g,
      P = g.player,
      page = new Page(this.fa, p),
      bad = inspect(p, asks),
      o3 = leafOf(p);
    g.engine.adopt(o3);
    this.busy = true;
    P.crouching = false;
    P.setControl(false);
    n.faceTo(P.position);
    P.teleport(P.position.x, P.position.z, Math.atan2(n.position.x - P.position.x, n.position.z - P.position.z), P.position.y);
    void P.camera.cinematic([o.cam ?? this.beside(P.position, n.position)], { hold: true });
    let held: InHand | null = new InHand(P as unknown as Posed & PlayerApi, o3, false),
      shut = false;
    page.root.classList.add('pp-one');
    const close = () => {
      if (shut) return;
      shut = true;
      held?.end();
      toss(o3);
      this.busy = false;
      g.ui.over(null);
      P.setControl(true);
      P.camera.release();
    };
    m.after(close, true);
    try {
      await m.wait(0.9);
      held.end();
      held = new InHand(n as unknown as Posed, o3, true);
      g.audio.play('cloth', { vol: 0.4, pos: n.position });
      await m.wait(0.7);
      g.ui.over(page.root);
      await m.wait(0.5);
      for (let i = 0; i < asks.length; i++) {
        page.mark(asks[i].part, 'look');
        await m.wait(o.pace ?? 1.1);
        page.mark(null, 'look');
        page.mark(asks[i].part, i === bad ? 'bad' : 'good');
        g.audio.play(i === bad ? 'ui_fail' : 'ui_hover', { vol: 0.5 });
        if (i === bad) break;
      }
      const line = bad < 0 ? o.good : asks[bad].bad;
      await m.say(o.who, line[0], line[1]);
      held.down();
      await m.wait(0.55);
      if (o.keep) this.drop(p);
    } finally {
      close();
    }
    return { ok: bad < 0, part: bad < 0 ? null : asks[bad].part };
  }
}
