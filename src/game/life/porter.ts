import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { NpcModel, Vehicle } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import { G } from '../../core/physics';
import { sack, type Spot } from '../kit';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease } from './hands';
import { drop, mesh, share, std, planks } from './things';
interface Item {
  o: THREE.Object3D;
  at: 'pile' | 'hand' | 'move' | 'done';
  slot: THREE.Vector3;
  yaw: number;
  half: number;
}
const _a = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  UP = V(0, 1, 0);
/** Carry things from a pile to their places, one by one. */
abstract class Haul extends Act {
  sight = 90;
  locks = false;
  r = 2.6;
  room: [number, number] = [3, 1.5];
  protected items: Item[] = [];
  protected move: { i: Item; from: THREE.Vector3; t: number } | null = null;
  protected earned = 0;
  protected abstract each: number;
  protected abstract words: { lift: Pair; put: Pair; goal: string };
  protected reach = 1.7;
  private far = 0;
  protected abstract doneAll(): void;
  protected get left() {
    return this.items.filter((i) => i.at !== 'done').length;
  }
  protected target() {
    return this.items.find((i) => i.at === 'hand')?.slot ?? this.items.find((i) => i.at === 'pile')?.o.position ?? this.w(0, 0, 0, _a);
  }
  begin() {
    this.earned = 0;
    this.far = 0;
    this.g.ui.mark({
      id: 'haul',
      pos: () => {
        const p = this.target();
        return V(p.x, p.y + 0.9, p.z);
      },
      kind: 'objective',
    });
  }
  tick(dt: number) {
    const g = this.g,
      P = this.L.hero,
      p = P.position,
      e = g.input.pressed('KeyE');
    let main: [string, Pair] | undefined;
    const held = this.items.find((i) => i.at === 'hand');
    if (this.move) {
      const m = this.move,
        i = m.i;
      m.t += dt / (0.8 + Math.max(0, i.slot.y - p.y - 1) * 0.4);
      const k = ease(m.t / 0.85),
        up = Math.max(0, i.slot.y - m.from.y);
      i.o.position.set(
        m.from.x + (i.slot.x - m.from.x) * ease((m.t - 0.25) / 0.6),
        m.from.y + (i.slot.y - m.from.y) * (up > 0.3 ? ease(m.t / 0.5) : k) + Math.sin(k * Math.PI) * 0.08,
        m.from.z + (i.slot.z - m.from.z) * ease((m.t - 0.25) / 0.6),
      );
      i.o.quaternion.slerp(_q.setFromEuler(_e.set(0, i.yaw, 0)), 1 - Math.exp(-7 * dt));
      if (m.t >= 1) {
        i.o.position.copy(i.slot);
        i.at = 'done';
        this.move = null;
        P.setControl(true);
        g.audio.play('load_down', { pos: i.slot });
        this.earned += this.each;
        this.L.pay(this.each);
        this.L.rest(-1.6);
        if (!this.left) {
          this.L.done(this.info.id);
          this.doneAll();
          return;
        }
      }
    } else if (held) {
      if (Math.hypot(p.x - held.slot.x, p.z - held.slot.z) < this.reach) {
        main = ['E', this.words.put];
        if (e) {
          P.carry(null);
          held.at = 'move';
          P.setControl(false);
          this.move = { i: held, from: held.o.position.clone(), t: 0 };
        }
      }
    } else {
      let b: Item | null = null,
        d = 1.5;
      for (const i of this.items)
        if (i.at === 'pile') {
          const q = Math.hypot(i.o.position.x - p.x, i.o.position.z - p.z) - i.o.position.y * 0.001;
          if (q < d) {
            d = q;
            b = i;
          }
        }
      if (b) {
        main = ['E', this.words.lift];
        if (e) {
          b.at = 'hand';
          P.carry(b.o);
          g.audio.play('load_up');
        }
      }
    }
    const s = this.spot;
    this.far = Math.hypot(p.x - s.x, p.z - s.z) > 40 ? this.far + dt : 0;
    if (this.far > 2) {
      g.ui.toast([this.info.title, this.info.dari], ['You walked away from the work.', 'از کار رفتی.']);
      this.L.stop();
      return;
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [`${this.left} left, ${this.earned} afghani earned`, `${digits(this.left)} مانده، ${digits(this.earned)} افغانی گرفتی`],
      main,
      keys: [['X', ['Finish work', 'کار را بس کن']]],
    });
  }
  pose(_r: Rig, h: Hands) {
    const m = this.move;
    if (!m) return;
    const o = m.i.o.position,
      y = this.L.hero.yaw,
      low = clamp((1.05 - (o.y - this.L.hero.position.y)) / 0.9);
    h.bend(0.75 * low);
    h.look = o.y - this.L.hero.position.y > 1.4 ? 0.4 : -0.3 * low;
    _q.setFromAxisAngle(UP, y);
    for (const k of [0, 1])
      h.world(
        k,
        _a
          .set((k ? -1 : 1) * m.i.half, 0.12, -0.08)
          .applyQuaternion(_q)
          .add(o),
        { f: V(k ? 0.2 : -0.2, 0.1, 1), n: V(k ? 1 : -1, 0, 0.2), grip: 0.15, quick: 24 },
      );
  }
  end() {
    const P = this.L.hero,
      h = this.items.find((i) => i.at === 'hand');
    if (h) {
      P.carry(null);
      h.at = 'pile';
      h.o.position.y = this.g.world.heightAt(h.o.position.x, h.o.position.z);
    }
    if (this.move) {
      this.move.i.o.position.copy(this.move.i.slot);
      this.move.i.at = 'done';
      this.move = null;
      P.setControl(true);
      this.earned += this.each;
      this.L.pay(this.each);
      if (!this.left) {
        this.L.done(this.info.id);
        this.doneAll();
      }
    }
    this.g.ui.unmark('haul');
    if (this.earned) this.L.friend(this.boss, 1);
  }
  protected abstract boss: string;
  protected async put(o: THREE.Object3D | null, from: THREE.Vector3, slot: THREE.Vector3, yaw: number, half: number) {
    if (!o || !this.root) return;
    o.removeFromParent();
    o.position.copy(from);
    o.rotation.set(0, yaw + 0.4, 0);
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.items.push({ o, at: 'pile', slot, yaw, half });
  }
  hide() {
    for (const i of this.items) {
      i.o.removeFromParent();
      drop(i.o);
    }
    this.items = [];
    super.hide();
  }
}
/** Unload the traders' sacks and crates in the yard. */
export class Porter extends Haul {
  info: Info = {
    id: 'porter',
    title: 'Porter in the yard',
    dari: 'جوالی در سرای',
    icon: 'sack',
    note: ['Carry sacks and crates from the truck to the store. 15 afghani each.', 'بوجی و کریت را از لاری به گدام ببر. هر کدام ۱۵ افغانی.'],
    hours: [6.5, 18],
  };
  protected each = 15;
  protected words: { lift: Pair; put: Pair; goal: string } = { lift: ['Lift it', 'بالایش کن'], put: ['Stack it here', 'اینجا سر هم بمان'], goal: 'the stack' };
  protected boss = 'The yard clerk';
  private truck: Vehicle | null = null;
  find(): Spot {
    return this.L.stand('yard_load', 343, -178);
  }
  label(): Pair {
    return ['Carry loads, 15 afghani each', 'بار ببر، هر کدام ۱۵ افغانی'];
  }
  async build(root: THREE.Group) {
    const y = this.spot.yaw,
      t = this.w(4.7, 0, 0.4);
    this.truck = this.g.vehicles.spawn('truck', { x: t.x, z: t.z, yaw: y, locked: true, story: true });
    for (const [a, b] of [
      [1.6, -2.8],
      [-0.6, -2.2],
      [-2.8, -1.4],
      [0, 1],
    ]) {
      const q = this.w(a, 0, b);
      this.g.vehicles.keepClear(q.x, q.z, 4);
    }
    const c = this.person('man_b', 'The yard clerk', -1.1, 2.3, -2.6);
    c.brain = () => {
      c.ts = 0;
    };
    const g = (a: number, b: number, h = 0) => {
      const p = this.w(a, 0, b);
      p.y = this.g.world.heightAt(p.x, p.z) + h;
      return p;
    };
    const deck = planks(1.9, 1.2);
    deck.position.set(-2.4, 0, -1.6);
    root.add(deck);
    const crate = async (n: string) => {
      const o = share(await this.g.assets.instance(`props/${n}.glb`));
      return o;
    };
    for (let i = 0; i < 4; i++)
      await this.put(sack(), g(0.9 + (i % 2) * 0.55, -2.6 - (i >> 1) * 0.95), g(-2.95 + (i % 3) * 0.52, -1.6, 0.11 + (i === 3 ? 0.27 : 0)), y, 0.22);
    for (const [i, n] of ['crate_potatoes', 'crate_onions', 'crate_wood'].entries())
      await this.put(await crate(n), g(2.2, -2.5 - i * 0.8), g(-1.75, -1.95 + i * 0.44, 0.1), y + Math.PI / 2, 0.2);
  }
  begin() {
    super.begin();
    void this.g.ui.say(
      'The yard clerk',
      ['Carry the load from the truck to the boards. Lift with your legs, not with your back.', 'بار را از لاری تا سر تخته‌ها ببر. با پای زور بزن، نی با کمر.'],
      undefined,
      4,
    );
  }
  protected doneAll() {
    this.g.ui.toast(['Porter in the yard', 'جوالی در سرای'], ['The truck is empty. Good work.', 'لاری خالی شد. کارت خوب بود.']);
    this.L.stop();
  }
  can() {
    return super.can() && (!this.root || this.left > 0);
  }
  hide() {
    this.truck?.remove();
    this.truck = null;
    super.hide();
  }
}
/** The shared minivan leaves for Kabul before the sun is high. */
export class Minivan extends Haul {
  info: Info = {
    id: 'minivan',
    title: 'The Kabul minivan',
    dari: 'مینی‌بس کابل',
    icon: 'sack',
    note: ['Load the roof before it leaves for Kabul. 20 afghani a bag.', 'پیش از رفتنش به کابل، سر بامش را بار کن. هر بوجی ۲۰ افغانی.'],
    hours: [3.5, 7.5],
  };
  protected each = 20;
  protected words: { lift: Pair; put: Pair; goal: string } = {
    lift: ['Lift the bag', 'بوجی را بالا کن'],
    put: ['Lift it onto the roof', 'سر بام بالایش کن'],
    goal: 'the roof',
  };
  protected boss = 'The Kabul driver';
  protected reach = 1.75;
  private van: Vehicle | null = null;
  private riders: Person[] = [];
  private chief: Person | null = null;
  /** how many have found their seat, or given up */ private set = 0;
  private leave = -1;
  private gone = false;
  private roof = 1.95;
  find(): Spot {
    return this.L.stand('minivan_stand', 636, -208);
  }
  label(): Pair {
    return ['Load the minivan, 20 afghani a bag', 'مینی‌بس را بار کن، هر بوجی ۲۰ افغانی'];
  }
  can() {
    return super.can() && (!this.root || this.left > 0) && !this.gone;
  }
  protected spent: Pair = ['The van has left, come tomorrow morning', 'مینی‌بس رفته، صبا صبح بیا'];
  /** The next morning there is a van again. */
  onClock(t: number) {
    if (this.gone && (t < 2.8 || t > 8.5)) {
      this.gone = false;
      if (this.root && !this.on) this.hide();
    }
  }
  async build(root: THREE.Group) {
    void root;
    const h = this.g.sky.time;
    if (this.gone || h < 2.8 || h > 8.5) return;
    const p = this.w(0, 0, 2.1),
      y0 = this.spot.yaw + Math.PI / 2,
      y = (this.way(p.x, p.z, y0)?.cost ?? 99) <= (this.way(p.x, p.z, y0 + Math.PI)?.cost ?? 99) ? y0 : y0 + Math.PI;
    for (const z of [-1.4, 2.1])
      for (const x of [-1.6, 1.6]) {
        const q = this.w(x, 0, z);
        this.g.vehicles.keepClear(q.x, q.z, 4);
      }
    const v = (this.van = this.g.vehicles.spawn('van', { x: p.x, z: p.z, yaw: y, locked: true, story: true }));
    this.leave = -1;
    const d = (this.chief = this.person('man_a', 'The Kabul driver', 1.9, 0.6, -2.4));
    d.brain = () => {
      d.ts = 0;
    };
    this.riders = (['woman_a', 'man_c', 'boy', 'elder_man'] as NpcModel[]).map((m, i) => {
      const n = this.person(m, 'Traveller', -1.7 - i * 0.62, 0.35 + (i % 2) * 0.7, 0.9 + i * 0.15);
      n.brain = () => {
        n.ts = 0;
      };
      return n;
    });
    await new Promise((r) => setTimeout(r, 900));
    if (!this.root) return;
    const b = new THREE.Box3().setFromObject(v.root);
    this.roof = Math.min(2.15, b.max.y - this.g.world.heightAt(p.x, p.z)) - 0.09;
    const f = V(Math.sin(y), 0, Math.cos(y));
    const cols = [0xa65a3a, 0x3f6d7c, 0x7d6b3a, 0x8a7a68];
    for (let i = 0; i < 4; i++) {
      const o = i === 3 ? sack() : this.bundle(cols[i]);
      const g = this.w(-0.3 + i * 0.62 - 0.9, 0, -0.75);
      g.y = this.g.world.heightAt(g.x, g.z);
      const s = p.clone().addScaledVector(f, 0.55 - i * 0.56);
      const n = this.w(0, 0, 0);
      const q = n.sub(p).setY(0).normalize();
      s.addScaledVector(q, 0.22);
      s.y = this.g.world.heightAt(p.x, p.z) + this.roof;
      await this.put(o, g, s, y, 0.23);
    }
  }
  /** The way out of the yard: straight to a road, or round one corner, with room for the van on both sides. */
  private way(x0: number, z0: number, yaw: number): { cost: number; pts: [number, number][] } | null {
    const w = this.g.world,
      P = this.g.physics,
      N = 30,
      turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    let best: { cost: number; pts: [number, number][] } | null = null;
    const free = (x: number, z: number, a: number) => {
      let l = 45;
      const s = Math.sin(a),
        c = Math.cos(a);
      for (const o of [-1.3, 0, 1.3])
        for (const h of [0.6, 1.6]) l = Math.min(l, P.raycast(_a.set(x + c * o, w.heightAt(x, z) + h, z - s * o), V(s, 0, c), l, G.STATIC | G.PROP)?.dist ?? l);
      return l;
    };
    const seek = (x: number, z: number, head: number, cost: number, pre: [number, number][]) => {
      for (let i = 0; i < N; i++) {
        const a = head + (i / N) * Math.PI * 2,
          l = free(x, z, a) - 2.4;
        for (let d = 4; d < l; d += 1.5) {
          const X = x + Math.sin(a) * d,
            Z = z + Math.cos(a) * d,
            q = w.nearestRoad(X, Z, 6, 4);
          if (!q || q.dist > 1.2) continue;
          const k = cost + d + 9 * turn(a, head);
          if (!best || k < best.cost) best = { cost: k, pts: [...pre, [X, Z]] };
          break;
        }
      }
    };
    seek(x0, z0, yaw, 0, []);
    if (!best)
      for (let i = 0; i < N; i++) {
        const a = yaw + (i / N) * Math.PI * 2,
          l = free(x0, z0, a) - 3;
        for (const d of [8, 14, 20, 28])
          if (d < l) {
            const X = x0 + Math.sin(a) * d,
              Z = z0 + Math.cos(a) * d;
            seek(X, Z, a, d + 9 * turn(a, yaw), [[X, Z]]);
          }
      }
    return best;
  }
  /** A knotted cloth bundle. */
  private bundle(c: number) {
    const g = new THREE.SphereGeometry(0.25, 20, 14),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(z, x),
        k = 1 + 0.05 * Math.sin(a * 5 + y * 9) + 0.12 * Math.max(0, y / 0.25) ** 5;
      p.setXYZ(i, x * k * 1.05, Math.max(-0.17, y * 0.82 * k) + 0.17, z * k * 1.25);
    }
    g.computeVertexNormals();
    const m = std(c, 1),
      o = new THREE.Group();
    mesh(g, m, 0, 0, 0, o);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.ConeGeometry(0.05, 0.16, 8), m, s * 0.07, 0.42, 0, o);
      e.rotation.z = -s * 0.9;
    }
    return o;
  }
  begin() {
    super.begin();
    void this.g.ui.say(
      'The Kabul driver',
      ["Put the bags on the roof, please. We're leaving for Kabul soon.", 'بکس‌ها را سر بام موتر بمان. زود طرف کابل می‌رویم.'],
      undefined,
      4,
    );
  }
  protected doneAll() {
    this.g.ui.toast(
      ['The Kabul minivan', 'مینی‌بس کابل'],
      ['All the bags are on the roof. The minivan is leaving for Kabul.', 'تمام بوجی‌ها سر بام است. مینی‌بس طرف کابل می‌رود.'],
    );
    this.L.stop();
    this.leave = 0;
  }
  idle(dt: number) {
    const v = this.van;
    if (!v || this.leave < 0) return;
    const o = this.leave;
    this.leave += dt;
    for (const i of this.items) if (i.at === 'done' && i.o.parent !== v.root) v.root.attach(i.o);
    if (o === 0) {
      this.set = 0;
      [...this.riders, this.chief!].forEach((r, i) => {
        r.brain = null as never;
        void r.getIn(v, [4, 5, 3, 2, 0][i]).then(() => this.set++);
      });
    }
    if (o < 100 && this.leave > 4 && (this.set > 4 || this.leave > 45)) {
      this.leave = 100;
      this.chief!.remove();
      /* the plain figure at the wheel takes over */ v.horn();
      const to = V(1500, 0, -230);
      const way = this.way(v.position.x, v.position.z, v.yaw)?.pts ?? [],
        end = way[way.length - 1];
      /* a point every 20 m at most: two that are far apart would be joined by road, through the wall of the yard */ const out: [number, number][] = [];
      let from: [number, number] = [v.position.x, v.position.z];
      for (const p of way) {
        const n = Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 20);
        for (let i = 1; i <= n; i++) out.push([from[0] + ((p[0] - from[0]) * i) / n, from[1] + ((p[1] - from[1]) * i) / n]);
        from = p;
      }
      v.setAi({
        mode: 'path',
        points: [[v.position.x, v.position.z], ...out, ...this.g.vehicles.route(end ? V(end[0], 0, end[1]) : v.position, to)],
        speed: 9,
      });
    }
    if (this.leave > 160) {
      for (const r of this.riders) r.remove();
      v.remove();
      this.van = null;
      this.gone = true;
      this.leave = -1;
    }
  }
  keep(p: THREE.Vector3) {
    return !!this.van && this.leave >= 0 && p.distanceTo(this.van.position) < 160;
  }
  hide() {
    if (this.leave >= 0) this.gone = true;
    this.van?.remove();
    this.van = null;
    this.leave = -1;
    this.riders = [];
    super.hide();
  }
}
