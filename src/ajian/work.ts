// Men who work on the pavements of Kabul with Ajian's movements: each at his place by the hour, out of the same number of people as ever. They stop when she speaks to one of them.
import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from '../actors/ambient';
import type { Step } from '../actors/folk';
import type { Rig } from '../actors/rig';
import type { Library } from '../actors/look/library';
import { here } from '../city';
import { holy } from '../city/holy';
import { SPOTS } from '../game/life/kabul/spots';
import { Hands, V } from '../game/life/hands';
import { aj } from './aj';
import { add, pack, type Move, type Pack } from './clips';
import { around, forget, ROW, SOLID, tool, type Kind } from './tools';

/** near which place, what is done there, from and to which hour, by whom */
type Place = [near: [number, number], k: Kind, from: number, to: number, who: NpcModel];
const S = SPOTS,
  PLACES: Place[] = [
    [S.bakery_kote, 'dough', 5, 19, 'man_b'],
    [S.bakery_naw, 'dough', 5, 19, 'man_a'],
    [S.bolani_maiwand, 'dough', 8, 18, 'man_c'],
    [S.mantu_naw, 'pot', 9, 20, 'man_c'],
    [S.mantu_asmayi, 'pot', 9, 20, 'man_b'],
    [S.bolani_mandawi, 'pot', 9, 18, 'man_a'],
    [S.taxi_kote, 'pump', 7, 18, 'man_c'],
    [S.taxi_maiwand, 'pump', 7, 18, 'man_a'],
    [S.taxi_pashtun, 'pump', 7, 18, 'man_b'],
    [S.taxi_naw, 'pump', 7, 18, 'man_a'],
    [S.tea_kote, 'tray', 7, 20, 'elder_man'],
    [S.tea_maiwand, 'tray', 7, 20, 'man_b'],
    [S.tea_naw, 'tray', 7, 20, 'elder_man'],
    [S.tea_surkh, 'tray', 7, 20, 'man_c'],
    [S.fruit_mandawi, 'crate', 6, 17, 'man_b'],
    [S.cart_mandawi, 'crate', 6, 17, 'man_a'],
    [S.cart_upper, 'crate', 6, 17, 'man_c'],
    [S.fruit_kote, 'crate', 6, 17, 'man_a'],
    [S.fruit_maiwand, 'crate', 6, 17, 'man_c'],
    [S.fruit_naw, 'crate', 6, 17, 'man_b'],
    /* the lower garden of Babur, far from the graves and the mosque */ [[2366, 2383], 'rake', 7, 17, 'man_c'],
    /* the clearing in Zarnegar Park */ [[4050, 343], 'rake', 7, 17, 'man_a'],
    /* Shahr-e Naw Park */ [[3430, -1085], 'rake', 7, 17, 'man_b'],
  ],
  /** at most so many near her */ MOST = 4,
  OPEN = 62,
  CLOSE = 92,
  PARK = new Set<Kind>(['rake']);
/** Ground that has to be free, in the frame of the clip: x from and to, z from and to. */
const ROOM: Record<Kind, [number, number, number, number]> = {
  sweep: [-0.4, 0.5, -0.3, 0.9],
  rake: [-0.8, 0.9, -0.4, 2],
  dough: [-0.55, 0.65, -0.4, 0.95],
  pot: [-0.35, 0.35, -0.4, 0.7],
  pump: [-0.35, 0.85, -0.4, 1.05],
  tray: [-0.55, 0.45, -0.4, 0.9],
  crate: [-1.7, 0.7, -0.5, 3.1],
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (u: number) => u * u * (3 - 2 * u),
  R = Math.random,
  _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _a = new THREE.Quaternion(),
  _b = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/** How a pole is held while he does nothing with it: upright at his right side. */
const ASIDE: Partial<Record<Kind, THREE.Vector3>> = { sweep: V(-0.3, 0.115, 0.17), rake: V(-0.3, 0.07, 0.17) };

/** One man and his tool. */
export class Job {
  root = new THREE.Group();
  tool: THREE.Mesh;
  where?: Place;
  /** he is at it, and how far tool and hands are in the movement, 0..1 */ on = false;
  w = 0;
  /** seconds in the clip */ t = 0;
  done = false;
  /** he ran away or lies on the ground: nobody comes back to it */ left = false;
  more: THREE.Mesh[] = [];
  private hands = new Hands();
  private from = new THREE.Matrix4();
  private wall: ReturnType<Game['physics']['staticBox']> | null = null;
  private off = V(0, 0, 0);
  private sized = false;
  private fast = false;
  readonly m: Move;
  private clip: string;
  constructor(
    private W: Work,
    readonly k: Kind,
    readonly s: Soul,
    x: number,
    z: number,
    readonly yaw: number,
  ) {
    const g = W.g;
    this.clip = 'aj_' + k;
    this.m = W.p.moves.get(this.clip)!;
    this.hands.upright = true;
    this.tool = tool(k);
    this.root.add(this.tool);
    const o = around(k);
    if (o) this.root.add(o);
    this.root.name = 'aj_work_' + k;
    this.move(x, z, yaw);
    if (k === 'crate') {
      for (const [dx, dz] of ROW.slice(1)) {
        const c = tool(k);
        this.at(0, c.position, c.quaternion);
        c.position.x += dx;
        c.position.z += dz;
        this.root.add(c);
        this.more.push(c);
      }
    }
    this.at(0, this.tool.position, this.tool.quaternion);
    if (k === 'crate') this.tool.position.add(_p.set(ROW[0][0], 0, ROW[0][1]));
    const b = SOLID[k];
    if (b) {
      _p.set(b[0], b[1], b[2]);
      this.root.localToWorld(_p);
      this.wall = g.physics.staticBox(_p.x, _p.y, _p.z, b[3], b[4], b[5], yaw + b[6]);
    }
    g.scene.add(this.root);
    g.engine.adopt(this.root);
  }
  move(x: number, z: number, yaw: number) {
    const w = this.W.g.world;
    this.root.position.set(x, w.floorAt(x, z, w.heightAt(x, z) + 0.6), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
  }
  /** Table and tool as large as he is. */
  size(r = this.s.p.rig) {
    if (this.sized || !r) return;
    this.sized = true;
    this.root.scale.copy(this.s.p.root.scale);
    this.root.scale.y *= 1 + (r.tall - 1) * 0.5;
    this.root.updateMatrixWorld(true);
  }
  /** Where the clip has the tool at this moment. */
  private at(t: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const l = this.m.tool as number[],
      n = l.length / 7,
      u = Math.max(0, Math.min(n - 1.001, t * 30)),
      i = Math.floor(u),
      a = i * 7,
      b = a + 7;
    p.fromArray(l, a).lerp(_b.fromArray(l, b), u - i);
    q.fromArray(l, a + 3).slerp(_a.fromArray(l, b + 3), u - i);
  }
  private get dur() {
    return (this.m.n - 1) / 30;
  }
  /** Before every pose of his. */
  act = (r: Rig, dt: number) => {
    const p = this.s.p,
      T = this.tool;
    if (p.fleeing || p.floored || p.hostile || p.caught) return this.leave();
    this.W.learn(r.lib);
    this.size(r);
    const aside = ASIDE[this.k],
      once = this.k === 'crate',
      busy = this.on && (once || (!(this.s.rest > 0) && this.W.amb.asked !== p)),
      turn = wrap(this.yaw - p.yaw);
    /* the ground is where he stands on it */ if (!once || !this.on || this.t < 0.03) {
      const d = p.root.position.y - this.root.position.y;
      if (Math.abs(d) > 0.004 && Math.abs(d) < 0.3) {
        this.root.position.y += d;
        this.root.updateMatrixWorld(true);
      }
    }
    let go = busy;
    if (busy && !once) {
      /* pushed about by the crowd, or turned to her: back first */ _p.copy(this.root.position).sub(p.position).setY(0);
      p.position.addScaledVector(_p, Math.min(1, dt * 5));
      if (Math.abs(turn) > 0.04 && !r.playing(this.clip)) {
        p.yaw += Math.max(-dt * 3, Math.min(dt * 3, turn));
        go = Math.abs(turn) < 0.25;
      } else p.yaw = this.yaw;
    }
    if (go && !r.playing(this.clip)) {
      void r.play(this.clip, { loop: !once, fade: 0.45, fadeOut: 0.45, hold: once });
      if (once) this.t = 0;
      T.updateMatrix();
      this.from.copy(T.matrix);
      this.w = aside ? 0 : 1;
    } else if (!go && r.playing(this.clip)) {
      r.stop(false, 0.45);
      T.updateMatrix();
      this.from.copy(T.matrix);
    }
    this.w = Math.max(0, Math.min(1, this.w + (go ? dt : -dt) / 0.5));
    if (go) {
      if (!once || this.w > 0) {
        r.seek(this.clip, this.t);
        this.t += dt;
      }
      if (once) this.carry(r);
      else this.t %= this.dur;
    }
    if (!once) this.follow(dt, go, aside);
    this.lead(r, go, !!aside);
    this.hands.apply(r, dt);
  };
  /** The tool: with the clip, or upright beside him, and from one to the other. */
  private follow(dt: number, go: boolean, aside?: THREE.Vector3) {
    const T = this.tool,
      p = this.s.p,
      k = ease(this.w);
    if (go || this.w > 0) this.at(this.t, _p, _q);
    if (go && dt > 0 && p.camD < 16) {
      const v = _p.distanceTo(T.position) / dt,
        on = v > (this.fast ? 0.35 : 0.7);
      if (on && !this.fast && (this.k === 'sweep' || this.k === 'rake')) this.W.g.audio.play('cloth', { pos: p.position, vol: 0.22 });
      this.fast = on;
    }
    if (!aside) {
      /* it lies or stands where it was left */ if (go) {
        T.position.copy(_p);
        T.quaternion.copy(_q);
      }
      return;
    }
    const to = _b.copy(aside);
    p.root.updateMatrixWorld();
    this.root.worldToLocal(p.root.localToWorld(to));
    _a.setFromAxisAngle(UP, wrap(p.yaw - this.root.rotation.y));
    T.position.copy(to).lerp(_p, k);
    T.quaternion.copy(_a).slerp(_q, k);
  }
  /** The crate: on the ground, between his hands, on the bench. He goes the way of the clip. */
  private carry(r: Rig) {
    const p = this.s.p,
      m = this.m,
      w = m.way!,
      u = Math.min(m.n - 1.001, this.t * 30),
      i = Math.floor(u),
      f = u - i,
      a = (k: number) => w[i * 3 + k] + (w[i * 3 + 3 + k] - w[i * 3 + k]) * f,
      [dx, dz] = ROW[this.nth];
    _p.set(a(1) + dx, 0, a(0) + dz);
    this.root.localToWorld(_p);
    /* the last steps to the spot melt into the first bend */ if (this.t < 0.03) this.off.copy(p.position).sub(_p);
    const k = ease(Math.max(0, 1 - this.t / 0.7));
    p.position.x = _p.x + this.off.x * k;
    p.position.z = _p.z + this.off.z * k;
    p.yaw = wrap(this.yaw + a(2));
    const c = this.crate;
    this.at(this.t, c.position, c.quaternion);
    c.position.x += dx;
    c.position.z += dz;
    if (this.t >= this.dur - 0.05) {
      this.on = false;
      this.done = true;
      r.stop(false, 0.4);
    }
  }
  /** which crate of the row */ nth = 0;
  get crate() {
    return this.nth ? this.more[this.nth - 1] : this.tool;
  }
  /** His palms to the handles, near her only: the clip has them there already to a centimetre. */
  private lead(r: Rig, go: boolean, aside: boolean) {
    const m = this.m,
      H = this.hands,
      hold = m.touch as [number, number] | undefined;
    if (this.s.p.camD > 20 && !aside) return;
    const T = this.k === 'crate' ? this.crate : this.tool;
    T.updateMatrixWorld();
    for (const [i, side] of ['L', 'R'].entries()) {
      const on = m['grip' + side] as number[] | undefined,
        rest = m['rest' + side] as number[] | undefined;
      if (!go && !(aside && i === 1)) continue;
      if (hold && (this.t < hold[0] - 0.12 || this.t > hold[1])) continue;
      /* lower down while it stands beside him */ if (on) T.localToWorld(_p.fromArray(on).setY(aside ? on[1] - 0.2 * (1 - ease(this.w)) : on[1]));
      else this.root.localToWorld(_p.fromArray(rest!));
      H.world(i, _p, { grip: GRIP[this.k][on ? 0 : 1], quick: 70, w: aside && i === 0 ? this.w : 1 });
    }
  }
  /** What he has is left where it is; a pole falls. */
  leave() {
    const p = this.s.p;
    if (this.left) return;
    this.left = true;
    this.free();
    if (ASIDE[this.k]) {
      this.tool.position.y = 0.03;
      this.tool.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.5));
    }
    if (this.k === 'crate' && this.on && this.t > this.m.touch![0] && this.t < this.m.touch![1]) {
      this.crate.position.y = 0.17;
      this.W.g.audio.play('load_down', { pos: p.position, vol: 0.6 });
    }
    this.on = false;
  }
  /** His hands and his legs are his own again. */
  free() {
    const p = this.s.p,
      r = p.rig;
    if (p.act === this.act) p.act = null;
    if (!r) return;
    if (r.playing(this.clip)) r.stop(false, 0.3);
    for (const o of r.palms) o.w = o.dir = o.held = 0;
  }
  remove() {
    this.free();
    this.root.removeFromParent();
    if (this.wall) this.W.g.physics.world.removeCollider(this.wall, false);
    this.wall = null;
  }
}
/** how far the fingers close: on the handle, and the hand that only steadies something */
const GRIP: Record<Kind, [number, number]> = { sweep: [0.88, 0], rake: [0.88, 0], dough: [0.8, 0], pot: [0.85, 0.75], pump: [0.88, 0], tray: [0.18, 0.3], crate: [0.22, 0] };

class Work {
  jobs: Job[] = [];
  private wait = 0;
  private tries = new Map<Place, { look: Generator<[number, number, number] | null>; rest: number }>();
  private swept = new Set<object>();
  private libs = new Set<Library>();
  constructor(
    readonly g: Game,
    readonly p: Pack,
  ) {}
  get amb() {
    return (this.g.npcs as unknown as { ambient: Ambient }).ambient;
  }
  learn(lib: Library) {
    if (this.libs.has(lib)) return;
    this.libs.add(lib);
    add(this.p, lib, this.p.moves.keys());
  }
  /** Free ground beside the road, or in a park, near this place: one guess at a time. */
  private *look([[ax, az], k]: Place): Generator<[number, number, number] | null> {
    const A = this.amb,
      w = this.g.world,
      park = PARK.has(k),
      [x0, x1, z0, z1] = ROOM[k],
      pts: [number, number][] = [];
    for (let x = x0; x < x1 + 0.3; x += 0.45) for (let z = z0; z < z1 + 0.3; z += 0.45) pts.push([Math.min(x, x1), Math.min(z, z1)]);
    for (let r = park ? 0 : 4.5; r < 30; r += 1.1)
      for (let i = 0, n = Math.max(1, Math.round(r * 3)); i < n; i++) {
        const a = (i / n) * 6.283 + r,
          x = ax + Math.cos(a) * r,
          z = az + Math.sin(a) * r;
        if (holy(this.g, { x, z }) || A.kept(x, z)) continue;
        if (!park && (!A.offRoad(x, z, 0.5) || A.offRoad(x, z, 5))) continue;
        const q = w.nearestRoad(x, z, 30),
          p = q?.road.p,
          j = q ? Math.min(q.k, p!.length - 6) : 0,
          along = q ? Math.atan2(p![j + 3] - p![j], p![j + 5] - p![j + 2]) : a;
        let asked = 0;
        for (const d of k === 'crate' || k === 'rake' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) {
          const yaw = wrap(along + d),
            c = Math.cos(yaw),
            s = Math.sin(yaw),
            at = ([u, v]: [number, number]): [number, number] => [x + u * c + v * s, z - u * s + v * c];
          const y = w.heightAt(x, z);
          /* who stands at a table looks at the street */ if (!park && k !== 'crate' && d && !A.offRoad(...at([0, -0.4]), 0.9)) continue;
          if (!pts.every((o) => (([X, Z]) => (park || A.offRoad(X, Z, 0.25)) && !A.parked(X, Z, 0.35) && !A.nav.inBuilding(X, Z, 0.2) && Math.abs(w.heightAt(X, Z) - y) < 0.14)(at(o)))) continue;
          asked++;
          if (pts.every((o) => !A.solid(...at(o)))) yield [x, z, yaw];
          else yield null;
        }
        if (!asked && i % 12 === 11) yield null;
      }
  }
  /** seconds in which they may appear in view: the switch was only just turned */ private new = 4;
  /** Nobody sees it, or everything is new after a jump. */
  private unseen(x: number, z: number) {
    const A = this.amb;
    return A.fresh || this.new > 0 || A.unseen(x, this.g.world.heightAt(x, z), z);
  }
  /** For tests: what was found where. */ log: string[] = [];
  update(dt: number) {
    const g = this.g,
      P = g.player.position;
    if (typeof P?.x !== 'number') return;
    this.new -= dt;
    const A = this.amb,
      h = g.sky.time,
      brooms = (h >= 6 && h < 10.5) || (h >= 16 && h < 18),
      free = typeof g.missions?.active !== 'string' && !A.day.late() && g.sky.rain < 0.25 && g.sky.snow < 0.4;
    for (const [pl, q] of this.tries) {
      q.rest -= dt;
      if (q.rest > 0 || this.jobs.length >= MOST - +brooms) continue;
      for (let i = 0; i < 2; i++) {
        const n = q.look.next();
        if (n.done) {
          q.rest = 20;
          q.look = this.look(pl);
          break;
        }
        if (!n.value) continue;
        const [x, z, yaw] = n.value;
        /* further off the street itself takes people away again */ if (Math.hypot(x - P.x, z - P.z) > 40 || !this.unseen(x, z)) q.rest = 0.6;
        else if (Math.hypot(x - P.x, z - P.z) > 4.5 && this.jobs.every((j) => Math.hypot(j.root.position.x - x, j.root.position.z - z) > 6)) this.open(pl, x, z, yaw);
        break;
      }
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.5;
    for (const j of [...this.jobs]) {
      j.size();
      const d = Math.hypot(j.root.position.x - P.x, j.root.position.z - P.z),
        gone = !A.souls.includes(j.s),
        [, , from, to] = j.where ?? [0, 0, 5, 19];
      if (gone && !j.left) j.left = true;
      if (d > CLOSE || ((gone || j.left || !free || h < from || h >= to) && this.unseen(j.root.position.x, j.root.position.z))) this.close(j);
    }
    for (const pl of PLACES) {
      const [[x, z], , from, to] = pl,
        on = free && h >= from && h < to && Math.hypot(x - P.x, z - P.z) < OPEN && !this.jobs.some((j) => j.where === pl);
      if (!on) this.tries.delete(pl);
      else if (!this.tries.has(pl)) this.tries.set(pl, { look: this.look(pl), rest: 0 });
    }
    if (!brooms) this.swept.clear();
    else if (free) this.sweepers();
  }
  private open(pl: Place, x: number, z: number, yaw: number) {
    const A = this.amb,
      [, k, , , who] = pl,
      s = A.add('task', who, x, z, yaw),
      j = new Job(this, k, s, x, z, yaw);
    j.where = pl;
    this.jobs.push(j);
    this.tries.delete(pl);
    this.log.push(`${k} ${x.toFixed(1)},${z.toFixed(1)} ${yaw.toFixed(2)}`);
    if (k === 'crate') return this.crates(j);
    s.p.act = j.act;
    j.on = true;
    A.folk.plan(s, [() => j.left]);
  }
  /** One crate after the other up to the bench, with a rest between them. */
  private crates(j: Job) {
    const F = this.amb.folk,
      s = j.s,
      steps: Step[] = [];
    ROW.forEach(([dx, dz], i) => {
      const a = V(dx, 0, dz);
      let go: Step | null = null;
      steps.push(
        (dt, t) => (go ??= F.walk(s, ...this.on(j, a), 0.12))(dt, t),
        F.turn(s, j.yaw),
        F.run(() => {
          j.nth = i;
          j.t = 0;
          j.done = false;
          j.on = true;
          s.p.act = j.act;
        }),
        () => j.done || j.left,
        F.run(() => j.free()),
        F.wait(6 + R() * 12),
      );
    });
    F.plan(s, [...steps, F.wait(40 + R() * 60)]);
  }
  private on(j: Job, a: THREE.Vector3): [number, number] {
    _p.copy(a);
    j.root.localToWorld(_p);
    return [_p.x, _p.z];
  }
  /** Keepers sweep before their shops in the morning and towards evening. */
  private sweepers() {
    const A = this.amb,
      K = A.folk,
      F = K.fronts;
    if (!F || this.jobs.length >= MOST || this.jobs.filter((j) => j.k === 'sweep').length > 1) return;
    for (const s of A.souls) {
      const f = K.front(s),
        p = s.p;
      if (!f || s.job !== 'shop' || f.held || p.act || p.child || p.model.startsWith('woman') || this.swept.has(f) || p.camD > 42 || R() > 0.15) continue;
      const w = f.u.w,
        ok = (a: number, c: number) => (([x, z]) => !A.solid(x, z) && !A.parked(x, z, 0.35) && !A.nav.inBuilding(x, z, 0.3) && !holy(this.g, { x, z }))(F.at(f.u, a, c)),
        at = (c: number) => [0.22, 0.5, 0.78].map((u) => u * w).filter((a) => ok(a, c) && ok(a, c + 0.75)),
        /* past the goods that stand out */ c = [1.9, 2.4, 1.45, 2.9].find((q) => at(q).length);
      this.swept.add(f);
      if (c === undefined) continue;
      const rows = at(c),
        way = f.way ?? w / 2,
        past = K.run(() => (p.through = 7)),
        door = rows.reduce((a, b) => (Math.abs(b - way) < Math.abs(a - way) ? b : a));
      const [ox, oz] = F.at(f.u, 0, 1),
        [ux, uz] = F.at(f.u, 0, 2),
        out = Math.atan2(ux - ox, uz - oz),
        j = new Job(this, 'sweep', s, ox, oz, out),
        [px, pz] = K.post(f);
      this.jobs.push(j);
      this.log.push(`sweep ${ox.toFixed(1)},${oz.toFixed(1)} ${out.toFixed(2)}`);
      f.held = true;
      void p.play(null);
      const steps: Step[] = [
        past,
        K.walk(s, ...F.at(f.u, way, 0.5), 0.3),
        past,
        K.walk(s, ...F.at(f.u, door, c), 0.25),
      ];
      p.act = j.act;
      for (const a of rows) {
        const [x, z] = F.at(f.u, a, c);
        steps.push(
          K.walk(s, x, z, 0.15),
          K.turn(s, out),
          K.run(() => {
            j.move(p.position.x, p.position.z, out);
            j.on = true;
          }),
          K.wait(11 + R() * 6),
          K.run(() => (j.on = false)),
          K.wait(0.5),
        );
      }
      steps.push(
        K.walk(s, ...F.at(f.u, door, c), 0.25),
        past,
        K.walk(s, ...F.at(f.u, way, 0.5), 0.3),
        past,
        K.walk(s, px, pz, 0.3),
        K.turn(s, f.yaw),
        K.run(() => {
          this.close(j);
          K.settle(s, f);
        }),
      );
      K.plan(s, steps);
      return;
    }
  }
  /** The place is as it was; the man walks on, or is back in his shop. */
  close(j: Job) {
    const i = this.jobs.indexOf(j);
    if (i < 0) return;
    this.jobs.splice(i, 1);
    j.remove();
    const s = j.s;
    if (j.left || !this.amb.souls.includes(s) || s.job !== 'task') return;
    const f = this.amb.folk.front(s);
    if (!f) this.amb.folk.stroll(s);
  }
  stop() {
    for (const j of [...this.jobs]) {
      const s = j.s,
        K = this.amb.folk,
        f = K.front(s);
      this.close(j);
      if (!f || s.job !== 'task' || !this.amb.souls.includes(s)) continue;
      /* a keeper without his broom goes back in */ const [px, pz] = K.post(f);
      K.plan(s, [K.run(() => (s.p.through = 9)), K.walk(s, px, pz, 0.3), K.turn(s, f.yaw), K.run(() => K.settle(s, f))]);
    }
    for (const l of this.libs) for (const n of this.p.moves.keys()) l.clips.delete(n);
    forget();
  }
}
export async function start(g: Game) {
  if (here?.id !== 'kabul') return () => {};
  const w = new Work(g, await pack(g, 'work'));
  /* the tests ask it where somebody works */ aj.work = Object.assign((dt: number) => w.update(dt), { of: w });
  return () => {
    delete aj.work;
    w.stop();
  };
}
