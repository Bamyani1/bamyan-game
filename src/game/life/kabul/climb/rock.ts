/** A rock to climb: its ways, the ledges between them, the falls, and the rope down. He takes part only while he hangs on rock or rope; on a ledge he walks as anywhere. */
import * as THREE from 'three';
import { build as limbs, Climb, type Edge } from '../../../../actors/over';
import type { Hero } from '../../../../actors/player';
import { SOLID } from '../../../../core/physics';
import type { Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import { Abseil, Cord, Front, Wall } from '../../../chapter2/rope';
import type { Spot } from '../../../kit';
import { Act, type Info } from '../../act';
import { clamp, ease } from '../../hands';
import type { Life } from '../../index';
import { mats, mesh } from '../../things';
import { Climber } from './climber';
import { holds, Line, Lot, type Hold, type Pitch } from './holds';
import type { Rock as Plan, Side } from './plan';
import { Stone } from './stone';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _v = V(),
  _d = V();
/** he falls no farther than this: lower down there is always a ledge on a way */ const LOW = 9.5,
  /** and no faster: hands and feet scrape along the rock */ FAST = 8;
interface Way {
  face: Face;
  step: number;
  i: number;
  p: Pitch;
  line: Line;
  holds: Hold[];
  top: number;
  /** where he stands below and above it, in the world */ foot: V3;
  head: V3;
}
interface Face {
  s: Side;
  front: Front;
  stone: Stone;
  lot: Lot;
  ways: Way[];
  rope: { wall: Wall; x: number; y: number; hook: THREE.Vector3; cord: Cord; pos: V3 };
}
export interface Start {
  name: string;
  way?: Way;
  face: Face;
  /** from above */ down: boolean;
  pos: V3;
}
type Now =
  | { k: 'rock'; c: Climber; w: Way }
  | { k: 'over'; then: Way | null }
  | { k: 'rope'; a: Abseil; f: Face; t: number; go: (r: number) => void }
  | { k: 'fall'; f: Face; x: number; y: number; z: number; y0: number; floor: number; v: number; hang: NonNullable<Hero['roped']> };
export class Rock extends Act {
  info: Info;
  locks = false;
  sole = true;
  within = 90;
  sight = 130;
  faces: Face[] = [];
  starts: Start[] = [];
  now: Now | null = null;
  private next: Start | null = null;
  private did = new Set<Way>();
  private soft = 0;
  constructor(
    L: Life,
    public plan: Plan,
  ) {
    super(L);
    this.info = { id: plan.id, title: plan.title, icon: 'cliff', note: [plan.note] };
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  private key(w: number) {
    return `${this.plan.id}_${w}`;
  }
  get news(): Pair {
    const n = this.plan.ways.filter((_, i) => this.L.log[this.key(i)]).length;
    return [n ? `${n} of ${this.plan.ways.length} ways climbed. ` : ''];
  }
  find(): Spot {
    const [x, z, y] = this.plan.at;
    return { x, z, y: this.g.world.floorAt(x, z, y), yaw: this.plan.sides[0].yaw };
  }
  label(): Pair {
    return [''];
  }
  /** Every way has its own beginning. */ can() {
    return false;
  }
  why() {
    return null;
  }
  clear() {}
  build() {}
  /** The ground at a place of a face, looking down from y. */
  private floor(f: Front, x: number, y: number, z: number) {
    const h = this.g.physics.raycast(f.out(_v.set(x, y, z)), _d.set(0, -1, 0), 40, SOLID);
    return h ? y - h.dist : -1e9;
  }
  private make(s: Side, m: THREE.Mesh): Face {
    const [x0, x1, y0, y1] = s.box,
      front = new Front(s.at[0], s.at[1], s.at[2], s.yaw),
      stone = new Stone(front, x0, x1, y0, y1, [m]),
      f = { s, front, stone, ways: [] as Way[] } as unknown as Face,
      all: Hold[] = [];
    s.steps.forEach((l, step) =>
      l.forEach((p, i) => {
        const q = p.p.map((a) => [...a] as [number, number]),
          x = q[0][0];
        /* the ground slopes: nearer to the rock it is higher */ let y = q[0][1],
          z = 0;
        for (let n = 0; n < 4; n++) {
          z = stone.out(x, y + 0.4, y + 1.4) + 0.45;
          y = this.floor(front, x, Math.max(y, q[0][1]) + 1.6, z);
        }
        const e = q[q.length - 1],
          top = stone.lip(e[0], e[1] - 1.5, e[1] + 2) ?? e[1];
        q[0][1] = y + 0.12;
        e[1] = top - 1.45;
        const line = new Line(q),
          /* none where the edge beside it is lower */ h = holds(p, line, top, step * 7 + i + 1).filter((o) => stone.z(o.x, o.y) > stone.z(o.x, o.y - 0.4) - 0.4),
          zt = stone.z(e[0], top - 0.2),
          /* out of a chimney he goes over its right side: behind it there is no room */ [xt, zh] = p.flue ? [e[0] + p.flue + 0.6, zt + 0.46] : [e[0], zt - 0.75],
          yt = this.floor(front, xt, top + 1.2, zh);
        all.push(...h);
        f.ways.push({
          face: f,
          step,
          i: f.ways.length,
          p,
          line,
          holds: h,
          top: Math.max(top - 0.3, Math.min(top + 0.4, yt)),
          foot: front.out(V(x, y, z)),
          head: front.out(V(xt, yt, zh)),
        });
      }),
    );
    f.lot = new Lot(this.g, this.root!, front, stone, all);
    /* the rope: round a steel ring in the rock, over the edge and down to the foot */ const { x, sides } = s.rope,
      high = s.steps[s.steps.length - 1][0].p.at(-1)![1],
      y = stone.lip(x, high - 1.5, high + 2) ?? high,
      z = stone.z(x, y - 0.1),
      back = z - 1.9,
      ground = this.floor(front, x, y + 1.5, back),
      hook = V(x, ground + 0.08, back),
      low = this.floor(front, x, y - 0.5, stone.out(x, y0, y - 0.6) + 0.4),
      wall = new Wall(this.g, sides[0] - 2.5, sides[1] + 2.5, y0, y1, 0, 0.25, front, stone.z, (a, b) => stone.out(a, b - 0.3, b + 0.3, 0.2)),
      cord = new Cord(this.g, 70, 0.011, front),
      pts = Array.from({ length: 70 }, (_, i) => {
        if (i < 6) return V(x, ground + 0.06 + ((y + 0.06 - ground) * i) / 6, back + ((z - back) * i) / 6);
        const k = (i - 6) / 63,
          Y = y - k * (y - low),
          X = x + Math.sin(k * 9) * 0.05;
        return V(X, Y + 0.03, stone.out(X, Y - 0.1, Y + 0.1, 0.05) + 0.03);
      });
    cord.set(pts);
    const ring = mesh(new THREE.TorusGeometry(0.05, 0.011, 8, 20), mats().steel, 0, 0, 0, this.root!);
    this.root!.worldToLocal(front.out(ring.position.copy(hook)));
    ring.rotation.y = s.yaw - this.spot.yaw + Math.PI / 2;
    const bolt = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), mats().iron, 0, 0, 0, this.root!);
    bolt.position.copy(ring.position).y -= 0.07;
    f.rope = { wall, x, y, hook, cord, pos: front.out(V(x, ground, z - 0.9)) };
    return f;
  }
  /** As soon as the finest shape of the rock is there. */
  private ready_() {
    const M = this.plan.sides.map((s) => this.g.scene.getObjectByName(s.mesh) as THREE.Mesh | undefined);
    if (!M.every((m) => m?.isMesh)) return;
    this.faces = this.plan.sides.map((s, i) => this.make(s, M[i]!));
    this.g.engine.adopt(this.root!);
    for (const f of this.faces) {
      for (const w of f.ways) {
        const name = w.p.ways.length > 1 ? 'the old wall' : this.plan.ways[w.p.ways[0]];
        this.starts.push({ name: `Climb: ${name[0].toLowerCase()}${name.slice(1)}`, way: w, face: f, down: false, pos: w.foot }, { name: 'Climb down here', way: w, face: f, down: true, pos: w.head });
      }
      this.starts.push({ name: 'Down on the rope', face: f, down: true, pos: f.rope.pos });
    }
    this.starts.forEach((s, i) =>
      this.g.interact.add({
        id: `${this.info.id}-${i}`,
        pos: s.pos,
        r: 1.5,
        label: [s.name],
        priority: 2,
        enabled: () => this.L.on && !!this.root && !this.L.cur && !this.g.player.vehicle && !this.L.blocked() && this.P.state === 'foot' && this.P.grounded && Math.abs(this.P.p.y - s.pos.y) < 1.2,
        run: () => this.go(s),
      }),
    );
  }
  go(s: Start) {
    this.next = s;
    this.L.start(this);
  }
  hide() {
    this.starts.forEach((_, i) => this.g.interact.remove(`${this.info.id}-${i}`));
    for (const f of this.faces) f.rope.cord.end();
    this.starts = [];
    this.faces = [];
    super.hide();
  }
  idle(dt: number, d: number) {
    if (!this.faces.length) {
      if (d < this.within) this.ready_();
      return;
    }
    for (const f of this.faces) f.lot.tick(dt);
    /* he has stepped off a ledge: the rock catches him as it does a climber */ const P = this.P;
    if (P.state !== 'foot' || P.grounded || (P as unknown as { vy: number }).vy > -6 || this.L.cur || P.roped) return;
    for (const f of this.faces) {
      const q = f.front.in(_v.copy(P.p)),
        [x0, x1, , y1] = f.s.box;
      if (q.x < x0 || q.x > x1 || q.y < 0.5 || q.y > y1 || q.z - f.stone.z(q.x, q.y) > 2.5 || q.z < f.stone.z(q.x, q.y) - 0.3) continue;
      const fl = this.under(f, q.x, q.y);
      if (q.y - fl > LOW - 2) continue;
      this.next = null;
      this.caught = { f, x: q.x, y: q.y, z: q.z, v: -(P as unknown as { vy: number }).vy };
      this.L.start(this);
      return;
    }
  }
  private caught: { f: Face; x: number; y: number; z: number; v: number } | null = null;
  private under(f: Face, x: number, y: number) {
    return this.floor(f.front, x, y + 0.6, f.stone.out(x, y - 0.5, y + 1) + 0.45);
  }
  begin() {
    const s = this.next,
      c = this.caught;
    this.next = this.caught = null;
    this.P.setControl(false);
    this.soft = 0;
    if (c) return this.fall(c.f, c.x, c.y, c.z, c.v);
    if (!s) return this.L.finish();
    this.g.player.camera.yaw = this.turned(s.face.front.yaw + Math.PI);
    if (s.way) this.rock(s.way, s.down);
    else this.rope(s.face);
  }
  /** The view comes round to the rock unless it nearly looks there. */
  private turned(yaw: number) {
    const c = this.g.player.camera.yaw,
      d = Math.atan2(Math.sin(c - yaw), Math.cos(c - yaw));
    return yaw + clamp(d, -0.9, 0.9);
  }
  private rock(w: Way, down: boolean) {
    if (!w.step && w.face === this.faces[0] && !down) this.did.clear();
    for (const f of this.faces) f.lot.mend();
    const [x, y] = down ? w.line.at(w.line.len) : w.line.at(0);
    this.now = { k: 'rock', w, c: new Climber(this.g, w.face.front, w.face.stone, w.line, w.p, w.holds, w.face.lot, w.top, x, down ? w.top - 1.8 : y + 0.1, down) };
  }
  /** Over the edge onto the ledge, as over any wall he can just reach. */
  private over(f: Face, x: number, top: number, then: Way | null) {
    const P = this.P,
      front = f.front,
      from = P.p.clone(),
      flue = then?.p.flue,
      z = flue ? front.in(_v.copy(from)).z : f.stone.z(x, top - 0.15),
      /** b metres past the edge */ on = (b: number, y: number) => (flue ? V(then!.line.at(99)[0] + flue + b, y, z) : V(x, y, z - b)),
      y = (b: number) => this.floor(front, on(b, 0).x, top + 1.3, on(b, 0).z);
    let thick = 0.16;
    while (thick < 1 && y(thick + 0.1) > top - 0.3) thick += 0.1;
    const over = thick < 0.45,
      b = over ? thick + 0.4 : 0.5,
      e: Edge = {
        from,
        to: front.out(on(b, y(b))),
        dir: front.turn(flue ? V(1, 0, 0) : V(0, 0, -1)),
        edge: front.out(on(0, top)),
        top: front.y + top,
        thick,
        over,
        speed: 0,
      };
    this.drop();
    P.p.copy(from);
    P.over.vault = P.over.hang = new Climb(e, P.rig ? limbs(P.rig) : { hip: 0.93, leg: 0.82, arm: 0.52 });
    P.over.touch('climb', 0.7);
    this.now = { k: 'over', then };
  }
  private rope(f: Face) {
    const P = this.P,
      R = f.rope,
      at = P.p.clone(),
      yaw0 = P.yaw;
    R.cord.o.visible = false;
    P.lent = true;
    const a = new Abseil({ g: this.g, after: () => {} } as never, R.wall, R.x, R.y, R.hook, 1.5),
      hang = P.roped!,
      pose = P.pose!,
      mine: NonNullable<Hero['roped']> = { p: at.clone(), yaw: yaw0, lean: 0, eye: [0.7, -0.3, 1.9, f.front.yaw + Math.PI] };
    a.sides = f.s.rope.sides;
    a.wind = 0;
    /* backwards over the edge, one step after the other */ const go = (t: number) => {
      const k = clamp(t),
        h = ease(clamp(k * 1.4)),
        v = ease(clamp(k * 1.5 - 0.5)),
        T = hang.p;
      mine.p.set(at.x + (T.x - at.x) * h, at.y + (T.y - at.y) * v, at.z + (T.z - at.z) * h);
      mine.yaw = yaw0 + Math.atan2(Math.sin(hang.yaw - yaw0), Math.cos(hang.yaw - yaw0)) * ease(clamp(k * 2));
      mine.lean = hang.lean * ease(clamp(k * 1.5 - 0.3));
      if (k >= 1) {
        hang.eye = mine.eye;
        P.roped = hang;
        P.pose = pose;
      }
    };
    P.roped = mine;
    P.pose = (r, dt) => {
      pose(r, dt);
      const t = this.now?.k === 'rope' ? this.now.t : 0,
        w = ease(clamp(t * 1.6 - 0.6));
      for (const i of [0, 1]) r.footW[i] *= w;
      for (const o of r.palms) o.w *= ease(clamp(t * 3));
      r.bend *= w;
    };
    go(0);
    P.position.copy(at);
    this.now = { k: 'rope', a, f, t: 0, go };
  }
  private fall(f: Face, x: number, y: number, z: number, v = 0) {
    const P = this.P,
      floor = this.under(f, x, y),
      hang = { p: P.p.clone(), yaw: P.yaw, lean: 0.1, eye: [0.3, 0, 1.6, f.front.yaw + Math.PI] as [number, number, number, number] };
    this.drop();
    /* nothing below him there: then he falls as anybody does */ if (y - floor > LOW) return this.L.stop();
    P.lent = true;
    P.pose = (r) => {
      r.speed = 0;
      r.ikOn = 0;
      r.bend = 0.3;
    };
    P.roped = hang;
    P.rig?.play('fall', { fade: 0.15 });
    this.g.audio.play('dust_hiss', { vol: 0.5, rate: 1.3 });
    this.now = { k: 'fall', f, x, y, z, y0: y + (v * v) / 27, floor, v, hang };
  }
  /** Lets go of whatever holds him now. */
  private drop() {
    const n = this.now,
      P = this.P;
    if (n?.k === 'rock') n.c.end();
    if (n?.k === 'rope') {
      P.roped = n.a.hang;
      n.a.end();
      P.roped = null;
      P.pose = P.posed = null;
      n.f.rope.cord.o.visible = true;
      if (P.rig) for (const o of P.rig.palms) o.elbow = undefined;
    }
    if (n?.k === 'fall') {
      P.roped = null;
      P.pose = P.posed = null;
      P.rig?.stop(false, 0.15);
    }
    P.lent = false;
    this.now = null;
  }
  end() {
    this.drop();
    this.P.setControl(true);
  }
  knocked() {
    return true;
  }
  /** X: he lets go of the rock, or lets the rope run. */
  quits() {
    const n = this.now;
    if (n?.k === 'rock' && n.c.state === 'on') {
      const q = n.w.face.front.in(_v.copy(this.P.p));
      this.fall(n.w.face, q.x, q.y, q.z);
    }
    if (n?.k === 'rope') this.soft = this.soft ? 0 : 1;
    return true;
  }
  private lands(f: Face, x: number, y: number, z: number, yaw: number) {
    f.front.out(_v.set(x, y, z));
    this.P.place(_v.x, _v.y, _v.z, yaw, true);
  }
  tick(dt: number) {
    for (const f of this.faces) f.lot.tick(dt);
    const n = this.now,
      P = this.P,
      I = this.g.input;
    if (!n) return;
    if (n.k === 'rock') {
      const c = n.c,
        M = I.move;
      c.tick(dt, { x: Math.abs(M.x) > 0.3 ? M.x : 0, y: Math.abs(M.y) > 0.3 ? M.y : 0, leap: I.pressed('Space') });
      if (c.state === 'top') {
        const q = n.w.face.front.in(_v.copy(P.p));
        return this.over(n.w.face, q.x, n.w.top, n.w);
      }
      if (c.state === 'fall') {
        const q = n.w.face.front.in(_v.copy(P.p));
        if (c.grip <= 0) this.g.ui.toast(['Your hands gave up'], ['Rest at the big white holds before they are empty.']);
        return this.fall(n.w.face, q.x, q.y, q.z);
      }
      if (c.state === 'foot') {
        const f = n.w.face,
          q = f.front.in(_v.copy(P.p)),
          z = Math.max(q.z, f.stone.out(c.x, c.y + 0.3, c.y + 1.5) + 0.42),
          y = this.floor(f.front, c.x, c.y + 1, z),
          yaw = P.yaw;
        this.drop();
        this.lands(f, c.x, y, z, yaw);
        return this.L.finish();
      }
      const w = n.w.p,
        hard = this.plan.ways[w.ways[0]];
      this.L.ui.panel(
        {
          title: [w.ways.length > 1 ? 'The old city wall' : hard.split(',')[0]],
          note: [c.grip < 0.25 ? 'Your hands are giving up!' : w.flue ? 'Back on one side, feet on the other' : c.rested ? 'A good hold. Rest here' : ''],
          gauge: { t: ['Strength in your hands'], lo: 0.25, hi: 1 },
          keys: w.flue
            ? [['W S', ['Up and down']], ['X', ['Let go']]]
            : [['W A S D', ['Climb']], ['Space', ['Leap that way']], ['X', ['Let go']]],
        },
        c.grip,
      );
    } else if (n.k === 'over') {
      if (P.over.vault) return;
      const w = n.then;
      if (w) this.up(w);
      return this.L.finish();
    } else if (n.k === 'rope') {
      if (n.t < 1) {
        n.go((n.t += dt / 1.5));
        return;
      }
      const a = n.a,
        M = I.move;
      if (M.y > 0.3) this.soft = 0;
      a.tick(dt, { down: M.y < -0.3 || this.soft ? 1 : 0, up: M.y > 0.3 ? 1 : 0, side: Math.abs(M.x) > 0.3 ? Math.sign(M.x) : 0, push: I.pressed('Space') });
      a.grip = 1;
      if (a.l < 1.55 && M.y > 0.3 && a.onWall) {
        const q = n.f.front.in(_v.copy(P.p));
        return this.over(n.f, q.x, n.f.rope.y, null);
      }
      const z = n.f.front.in(_v.copy(P.p)).z,
        y = this.floor(n.f.front, a.x, a.y + 1, Math.max(z, n.f.stone.out(a.x, a.y, a.y + 1) + 0.4));
      if (a.y < y + 0.15) {
        const yaw = P.yaw,
          x = a.x,
          Z = Math.max(z, n.f.stone.out(x, y + 0.3, y + 1.5) + 0.42);
        this.drop();
        this.lands(n.f, x, y, Z, yaw);
        this.g.audio.play('land', { vol: 0.5 });
        return this.L.finish();
      }
      this.L.ui.panel({
        title: ['On the rope'],
        note: [`${Math.max(0, Math.round(a.y - y))} metres to the ground`],
        keys: [['S W', ['Down and up']], ['A D', ['Sideways']], ['Space', ['Push off, hold S to fly']], ['X', [this.soft ? 'Hold the rope' : 'Let the rope run']]],
      });
    } else {
      n.v = Math.min(FAST, n.v + 9.81 * dt);
      n.y -= n.v * dt;
      const z = n.f.stone.out(n.x, n.y, n.y + 1.5) + 0.45;
      n.z += (z - n.z) * (1 - Math.exp(-12 * dt));
      n.hang.lean += (0.35 - n.hang.lean) * (1 - Math.exp(-3 * dt));
      if (n.y <= n.floor) {
        const far = Math.max(0, n.y0 - n.floor);
        const yaw = P.yaw,
          { f, x, floor, v } = n;
        this.drop();
        this.lands(f, x, floor, n.z, yaw);
        /* it hurts, but it does not kill him */ const hurt = Math.min(far < 1.5 ? 0 : far * 3, Math.max(0, this.g.player.health - 12));
        if (hurt) this.g.player.damage(Math.min(28, hurt));
        this.L.finish();
        P.setControl(true);
        P.over.land(Math.min(9.3, 3 + v * 0.8));
        return;
      }
      n.f.front.out(n.hang.p.set(n.x, n.y, n.z));
      P.position.copy(n.hang.p);
    }
  }
  /** He stands above a pitch. */
  private up(w: Way) {
    this.did.add(w);
    const last = w.face === this.faces[this.faces.length - 1] && w.step === w.face.s.steps.length - 1;
    if (!last) return;
    const all = this.faces.flatMap((f) => f.ways),
      n = this.plan.ways.findIndex((_, i) => all.every((q) => !q.p.ways.includes(i) || this.did.has(q)));
    this.L.done(this.info.id);
    if (n < 0) return void this.g.ui.toast(['You are at the top'], ['You mixed the ways. Climb one from the foot to the top to have it in your journal.']);
    const first = !this.L.log[this.key(n)];
    this.L.done(this.key(n));
    this.L.rest(4);
    this.g.ui.toast([this.plan.ways[n].split(',')[0]], [first ? `Climbed for the first time. ${this.news[0]}There is tea.` : 'Climbed again. There is tea.']);
  }
}
