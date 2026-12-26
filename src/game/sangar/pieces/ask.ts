import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Person } from '../../../actors/person';
import type { Pair } from '../../../core/read';
import type { Game, Vehicle } from '../../../core/types';
import { lamp, type Spot } from '../../kit';
import type { Run, Said } from '../../run';
import { Soldier } from '../../town/soldier';
import { horn } from '../../town/things';
import { barrier, desk, sandbags } from '../props';
/** A post on a road that asks who lives where, and the road itself measured in metres. */
type P2 = [number, number];
const UP = 1.32,
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A long road as one line: a place by its metres from the start, and the metres of a place. */
export class Road {
  readonly pts: P2[];
  private S: number[] = [0];
  readonly len: number;
  constructor(
    private g: Game,
    from: P2,
    to: P2,
  ) {
    const v = (p: P2) => new THREE.Vector3(p[0], 0, p[1]),
      all = g.vehicles.route(v(from), v(to));
    this.pts = all.filter((p, i) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.5);
    for (let i = 1; i < this.pts.length; i++) this.S.push(this.S[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.len = this.S[this.S.length - 1];
  }
  private line(s: number): P2 {
    const S = this.S;
    let a = 0,
      b = S.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (S[m] <= s) a = m;
      else b = m;
    }
    const k = Math.max(0, Math.min(1, (s - S[a]) / (S[b] - S[a] || 1))),
      p = this.pts[a],
      q = this.pts[b];
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  }
  /** `side`: metres to the right of the middle, seen down the road; `back`: looking the other way. */
  at(s: number, side = 0, back = false): Spot {
    const a = this.line(s - 5),
      b = this.line(s + 5),
      [x0, z0] = this.line(s),
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
      x = x0 - Math.cos(yaw) * side,
      z = z0 + Math.sin(yaw) * side;
    return { x, z, y: this.g.world.floorAt(x, z), yaw: back ? wrap(yaw + Math.PI) : yaw };
  }
  /** The metres of a place; `near`: the last answer, so that it is cheap in every frame. */
  s(p: { x: number; z: number }, near?: number): number {
    let best = 0,
      d = 1e9;
    for (let i = 0; i < this.pts.length - 1; i++) {
      if (near !== undefined && Math.abs(this.S[i] - near) > 160) continue;
      const a = this.pts[i],
        b = this.pts[i + 1],
        ux = b[0] - a[0],
        uz = b[1] - a[1],
        k = Math.max(0, Math.min(1, ((p.x - a[0]) * ux + (p.z - a[1]) * uz) / (ux * ux + uz * uz || 1))),
        e = (a[0] + ux * k - p.x) ** 2 + (a[1] + uz * k - p.z) ** 2;
      if (e < d) {
        d = e;
        best = this.S[i] + k * (this.S[i + 1] - this.S[i]);
      }
    }
    return near !== undefined && d > 6400 ? this.s(p) : best;
  }
  /** The line from one place to another, for a car that the game drives. */
  part(a: number, b: number): P2[] {
    const o: P2[] = [this.line(a)],
      n = Math.max(1, Math.round(Math.abs(b - a) / 12));
    for (let i = 1; i <= n; i++) o.push(this.line(a + ((b - a) * i) / n));
    return o;
  }
}
/** The pole over the road, sandbags, the table with the book, and the men. `wall`: poles from both sides that nobody opens. */
export class Gate {
  readonly men: Soldier[] = [];
  private root = new THREE.Group();
  private poles: THREE.Group[] = [];
  private fixed: RAPIER.Collider[] = [];
  private bar: RAPIER.Collider | null = null;
  private k = 0;
  private want = 0;
  private light: THREE.Object3D;
  private at0: Spot;
  private aims: THREE.Vector3[] = [];
  private busy = new Set<Soldier>();
  constructor(
    private m: Run,
    road: Road,
    readonly s: number,
    private o: { /** which of the five places have a man */ men?: number[]; wall?: boolean; open?: boolean } = {},
  ) {
    const g = m.g,
      W = 9,
      c = (this.at0 = road.at(s)),
      r = this.root;
    r.position.set(c.x, c.y, c.z);
    r.rotation.y = c.yaw;
    const put = (q: THREE.Object3D, x: number, z: number, yaw = 0) => {
      const p = this.spot(x, z);
      q.position.set(x, p.y - c.y, z);
      q.rotation.y = yaw;
      r.add(q);
      return q;
    };
    const pole = (x: number, l: number, turn: number) => {
      const b = put(barrier(l), x, 0, turn),
        up = new THREE.Group(),
        stripes = [b.children[1], b.children[2]];
      up.position.y = 1.02;
      for (const q of stripes) {
        q.position.y = -1.02;
        up.add(q);
      }
      b.add(up);
      this.poles.push(up);
      this.solid(x, 0, 0.3, 0.5, 0.3);
    };
    const ux = W / 2 - 1.2;
    if (o.wall) {
      pole(-W / 2 + 0.3, 4, 0);
      pole(W / 2 - 0.3, 4, Math.PI);
      for (const x of [-W / 2 - 1.6, W / 2 + 1.6]) {
        put(sandbags(5), x, 0.6);
        this.solid(x, 0.6, 1.25, 0.45, 0.2);
      }
    } else {
      pole(-W / 2 + 0.35, 6, 0);
      put(sandbags(5), ux, 0);
      this.solid(ux, 0, 1.25, 0.45, 0.2);
    }
    const tx = o.wall ? W / 2 + 1.6 : ux;
    put(horn(), W / 2 + (o.wall ? 3.2 : 0.4), 1.3, 0.4);
    put(desk(), tx, 1.5, Math.PI);
    this.solid(tx, 1.5, 0.43, 0.38, 0.25);
    this.light = put(lamp(), tx - 0.5, 0);
    this.light.position.y += 0.94;
    g.scene.add(r);
    g.engine.adopt(r);
    if (o.open) this.k = this.want = 1;
    else this.shut();
    const spots: [number, number, number][] = [
      [ux - 0.9, -1.1, Math.PI],
      [ux + 0.1, 0.72, Math.PI],
      [-W / 2 - 0.9, 1.3, Math.PI + 0.3],
      [-W / 2 - 2.2, 1.6, Math.PI],
      [W / 2 + 0.6, -1.2, Math.PI],
    ];
    for (const [x, z, y] of (o.men ?? [0, 1, 2]).map((i) => spots[i])) {
      const p = this.spot(x, z),
        n = new Soldier(g, p.x, p.z, c.yaw + y);
      this.men.push(n);
      this.aims.push(new THREE.Vector3(p.x + Math.sin(c.yaw + y) * 9, p.y, p.z + Math.cos(c.yaw + y) * 9));
      n.n.faceTo(this.aims[this.aims.length - 1]);
    }
    m.after(() => this.remove());
  }
  /** x to the left of the road's direction, z along it. */
  spot(x: number, z: number): Spot {
    const c = this.at0,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      X = c.x + k * x + s * z,
      Z = c.z - s * x + k * z;
    return { x: X, z: Z, y: this.m.g.world.floorAt(X, Z), yaw: c.yaw };
  }
  private solid(x: number, z: number, hx: number, hy: number, hz: number) {
    const p = this.spot(x, z);
    this.fixed.push(this.m.g.physics.staticBox(p.x, p.y + hy, p.z, hx, hy, hz, this.at0.yaw));
  }
  /** The pole is solid while it is down. */
  private shut() {
    const ph = this.m.g.physics,
      down = this.k < 0.35;
    if (down === !!this.bar) return;
    if (!down) {
      ph.world.removeCollider(this.bar!, false);
      this.bar = null;
      return;
    }
    const p = this.spot(this.o.wall ? 0 : -1.15, 0);
    this.bar = ph.staticBox(p.x, p.y + 0.95, p.z, this.o.wall ? 4.2 : 3, 0.2, 0.06, this.at0.yaw);
  }
  open(on: boolean) {
    if (this.want === +on) return;
    this.want = +on;
    this.m.g.audio.play('gear', { pos: this.men[0]?.pos ?? this.root.position, vol: 0.5 });
  }
  get up() {
    return this.k > 0.75;
  }
  update(dt: number) {
    const u = this.m.g.engine.uniforms.gNight.value as number;
    this.light.visible = u > 0.1;
    if (this.k !== this.want) {
      this.k += Math.max(-dt * 0.8, Math.min(dt * 0.8, this.want - this.k));
      this.shut();
    }
    const e = this.k * this.k * (3 - 2 * this.k);
    for (const p of this.poles) p.rotation.z = e * UP;
  }
  /** Somebody walks up to the window of the car, his rifle on his back. */
  async come(car: Vehicle) {
    const a = this.men[0],
      m = this.m,
      c = car as Vehicle & { model: { hw: number } },
      seat = 0.45,
      k = c.model.hw + 0.72,
      x = car.position.x + Math.cos(car.yaw) * k + Math.sin(car.yaw) * seat,
      z = car.position.z - Math.sin(car.yaw) * k + Math.cos(car.yaw) * seat;
    this.busy.add(a);
    a.arm(false);
    a.n.faceTo(null);
    let t = 0,
      there = false;
    void a.n.walkTo(x, z, { stop: 0.25 }).then(() => {
      there = true;
    });
    await m.until((dt) => (t += dt) > 7 || there);
    if (!there) {
      a.pos.set(x, m.g.world.floorAt(x, z), z);
    }
    a.n.faceTo(car.position);
    return a.n;
  }
  /** Back to his place. */
  back() {
    const a = this.men[0];
    if (!this.busy.delete(a)) return;
    const p = this.spot(9 / 2 - 2.1, -1.1);
    a.n.faceTo(null);
    void a.n.walkTo(p.x, p.z, { stop: 0.4 }).then(() => {
      a.arm(true);
      a.n.faceTo(this.aims[0]);
    });
  }
  remove() {
    const w = this.m.g.physics.world;
    for (const c of this.fixed) w.removeCollider(c, false);
    if (this.bar) w.removeCollider(this.bar, false);
    this.fixed = [];
    this.bar = null;
    for (const q of this.men) q.remove();
    this.men.length = 0;
    this.root.removeFromParent();
  }
}
/** Somebody who rides along. `home` is on the list once it has been said. */
export interface Fare {
  id: string;
  who: Pair;
  home: Pair;
  n?: Person;
  said: boolean;
}
export interface Words {
  title: Pair;
  where: (who: Pair) => Pair;
  empty: Pair;
  list: Pair;
  shut: Pair;
  choose: Pair;
  say: Pair;
  wait: Pair;
}
/** The list of who lives where: {T} opens it at any time, driving or standing. */
export class List {
  open = false;
  asking = false;
  constructor(
    private m: Run,
    private fares: () => Fare[],
    private w: Words,
  ) {
    m.each(() => {
      const g = m.g;
      if (g.ui.blocking || !g.input.pressed('KeyT') || !this.fares().length) return;
      this.open = !this.open;
      g.audio.play('paper', { vol: 0.6 });
      this.show();
    }, true);
    m.after(() => (m.g.ui as unknown as Panels).panel(null));
  }
  show() {
    if (this.asking && !this.open) return;
    const f = this.fares().filter((q) => q.said),
      ui = this.m.g.ui as unknown as Panels;
    ui.panel(
      !this.open
        ? null
        : {
            title: this.w.title,
            note: f.length ? undefined : this.w.empty,
            rows: f.map((q) => ({ t: q.who[0], fa: q.who[1], r: both(this.m.g, q.home) })),
            keys: [['T', this.w.shut]],
          },
    );
  }
  close() {
    this.open = false;
    (this.m.g.ui as unknown as Panels).panel(null);
  }
}
type Panels = { panel(p: object | null): void };
const both = (g: Game, p: Pair) => (g.settings.dari ? `${p[0]}  ${p[1]}` : p[0]);
export interface Question {
  fare: Fare;
  ask: Said;
  options: Pair[];
  right: Pair;
  good: Said;
  odd: Said;
  slow: Said;
  /** what the passenger adds after a wrong answer or a right one */ after?: Said;
}
/** One question at the window. Gives the number of wrong answers: with the second one he does not ask again. */
export async function ask(m: Run, list: List, words: Words, guard: Person, q: Question, secs = 26): Promise<number> {
  const g = m.g,
    I = g.input,
    ui = g.ui as unknown as Panels & Game['ui'],
    rows = q.options,
    easy = m.tries >= 2;
  let wrong = 0,
    sel = 0;
  list.asking = true;
  const off = () => {
    list.asking = false;
    list.close();
    g.ui.meter(null);
  };
  m.after(off, true);
  const draw = () => {
    if (list.open) return list.show();
    ui.panel({
      title: words.where(q.fare.who),
      rows: rows.map((p) => ({ t: p[0], fa: g.settings.dari ? p[1] : undefined, r: easy && p === q.right ? '◂' : '' })),
      sel,
      main: ['E', words.say],
      keys: [
        ['W S', words.choose],
        ['T', words.list],
      ],
    });
  };
  for (;;) {
    void guard.play('point', { upper: true });
    void m.say(...q.ask);
    let t = 0,
      was = false,
      pick = -1;
    draw();
    await m.until((dt) => {
      if (list.open !== was) {
        was = list.open;
        draw();
      }
      if (t > 5) g.ui.meter(words.wait, secs - t, secs);
      if (!easy) t += dt;
      if (!list.open) {
        const d = (I.pressed('KeyS') || I.pressed('ArrowDown') ? 1 : 0) - (I.pressed('KeyW') || I.pressed('ArrowUp') ? 1 : 0);
        if (d) {
          sel = (sel + d + rows.length) % rows.length;
          g.audio.play('ui_hover');
          draw();
        }
        for (let k = 0; k < rows.length; k++) if (I.pressed(`Digit${k + 1}`)) pick = k;
        if (I.pressed('KeyE') || I.pressed('Enter')) pick = sel;
      }
      return pick >= 0 || t > secs;
    });
    g.ui.meter(null);
    g.ui.hush();
    if (pick >= 0 && rows[pick] === q.right) {
      off();
      if (q.after) m.chat([q.after]);
      m.chat([q.good]);
      return wrong;
    }
    wrong++;
    g.audio.play('ui_fail', { vol: 0.5 });
    ui.panel(null);
    list.open = false;
    if (wrong > 1) {
      off();
      return wrong;
    }
    await m.say(...(pick < 0 ? q.slow : q.odd));
  }
}
