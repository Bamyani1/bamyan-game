import type { Pair } from '../../../core/read';
import * as THREE from 'three';
import type { V3, Vehicle } from '../../../core/types';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp } from '../hands';
import { Puffs } from '../things';
/** Places on the main road down the valley, away from the town. */
const AT: [number, number][] = [
  [4500, 520],
  [7868, 1167],
  [12233, -304],
];
/** Speed at which the engine catches, metres of road that are free for it. */
const CATCH = 2.3,
  FREE = 48;
type Car = Vehicle & {
  place(x: number, z: number, yaw: number, y?: number, lift?: number): void;
  setKin(on: boolean, v?: number): void;
  model: { box: THREE.Box3 };
};
/** A car that will not start, beside the road: two people push until the engine catches. Another place every day. */
export class Stuck extends Act {
  info: Info = {
    id: 'stuck',
    title: 'A push for the car',
    dari: 'تیله کردن موتر',
    icon: 'tyre',
    note: ["A car on the valley road won't start.", 'یک موتر در سرک دره چالان نمی‌شود.'],
    hours: [6, 19],
  };
  small = true;
  sight = 140;
  within = 170;
  r = 3.6;
  car: Car | null = null;
  v = 0;
  breath = 1;
  private spentAt = -1;
  private s = 0;
  private weary = false;
  private path: { x: number; z: number; yaw: number }[] = [];
  private smoke: Puffs | null = null;
  private t = 0;
  private gone = 0;
  private back = 2.2;
  private hh = new Hands();
  private lean = 0;
  private said = false;
  /** One car a day. */
  get absent() {
    return this.spentAt === this.g.sky.day && !this.root;
  }
  private get times() {
    return this.L.log.stuck?.n ?? 0;
  }
  find(): Spot {
    const w = this.g.world,
      [x, z] = AT[this.times % AT.length],
      here = { x, z, y: w.heightAt(x, z), yaw: 0 },
      n = w.nearestRoad(x, z, 120, 6);
    if (!n || !w.known(x, z)) return here;
    const p = n.road.p;
    let best = 1e9,
      at = here;
    /* a straight and level piece: the right lane, looking down the road */
    for (let k = 3; k < p.length - 6; k += 3) {
      const d = Math.hypot(p[k] - x, p[k + 2] - z);
      if (d > 200) continue;
      const P = this.lane(p, k, n.road.w);
      if (P.length < FREE) continue;
      const y0 = w.heightAt(P[0].x, P[0].z),
        y1 = w.heightAt(P[FREE - 1].x, P[FREE - 1].z),
        turn = Math.abs(Math.atan2(Math.sin(P[FREE - 1].yaw - P[0].yaw), Math.cos(P[FREE - 1].yaw - P[0].yaw))),
        sc = d * 0.02 + Math.abs(y1 - y0) * 4 + turn * 8;
      if (sc < best) {
        best = sc;
        this.path = P;
        at = { x: P[0].x, z: P[0].z, y: y0, yaw: P[0].yaw };
      }
    }
    return at;
  }
  /** One point for every metre of the right lane from corner k on. */
  private lane(p: number[], k: number, w: number) {
    const out: { x: number; z: number; yaw: number }[] = [],
      o = w / 2 - 1.15;
    for (let i = k; i < p.length - 3 && out.length < FREE + 4; i += 3) {
      const dx = p[i + 3] - p[i],
        dz = p[i + 5] - p[i + 2],
        l = Math.hypot(dx, dz) || 1,
        a = Math.atan2(dx, dz);
      for (let s = 0; s < l; s++) out.push({ x: p[i] + (dx / l) * s - (dz / l) * o, z: p[i + 2] + (dz / l) * s + (dx / l) * o, yaw: a });
    }
    return out;
  }
  private on_(s: number) {
    const i = clamp(Math.floor(s), 0, this.path.length - 2),
      a = this.path[i],
      b = this.path[i + 1],
      f = clamp(s - i),
      d = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: a.yaw + d * f };
  }
  /** Behind the car, a little to one side. */
  private behind(side: number, out = new THREE.Vector3()) {
    const c = this.car!,
      y = c.yaw,
      b = this.back + 0.42;
    return out.set(c.position.x - Math.sin(y) * b + Math.cos(y) * side, 0, c.position.z - Math.cos(y) * b - Math.sin(y) * side);
  }
  get stand(): Spot {
    if (!this.car) return this.spot;
    const p = this.behind(0.42);
    return { x: p.x, z: p.z, y: this.g.world.heightAt(p.x, p.z), yaw: this.car.yaw };
  }
  label(): Pair {
    return ['Help push the car', 'در تیله کردن موتر کمک کن'];
  }
  can() {
    return super.can() && !!this.car && !this.gone;
  }
  keep(p: V3) {
    return !!this.car && this.car.position.distanceTo(p) < 200;
  }
  stale(p: V3) {
    return this.gone > 0 && (!this.car || this.car.position.distanceTo(p) > 160) && Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 90;
  }
  build(root: THREE.Group) {
    this.s = this.v = this.gone = this.lean = 0;
    this.breath = 1;
    this.said = false;
    const a = this.path[0];
    if (!a) return;
    for (const m of [0, 9]) {
      const q = this.on_(m);
      this.g.vehicles.keepClear(q.x, q.z, 6);
    }
    const c = (this.car = this.g.vehicles.spawn('corolla', { x: a.x, z: a.z, yaw: a.yaw, story: true, id: 'stuck-car' }) as Car);
    c.setAi({ mode: 'park' });
    c.locked = true;
    this.back = -(c.model?.box.min.z ?? -2.15);
    const p = this.behind(-0.42),
      k = this.person('man_b', 'The cousin of the driver', 0, 0);
    k.position.set(p.x, this.g.world.heightAt(p.x, p.z), p.z);
    k.yaw = a.yaw + 2.6;
    k.brain = () => {
      k.ts = 0;
    };
    k.act = (r, dt) => this.mate(r, dt);
    this.smoke = new Puffs(8, 0xc8c8c4, 0.5, 0.55, 0.5, 0.35);
    root.add(this.smoke.o);
  }
  /** The cousin waves until somebody comes, then pushes beside the player. */
  private mate(r: Rig, dt: number) {
    const h = this.hh;
    if (this.gone) return;
    if (this.on) this.push(r, h, this.lean, true);
    else {
      this.t += dt;
      const near = this.g.player.position.distanceTo(this.people[0]?.position ?? this.g.player.position) < 45;
      if (near) h.body(1, V(-0.42 + 0.14 * Math.sin(this.t * 7), 1.72, 0.18), { f: V(0, 1, 0), n: V(0, 0, 1), grip: 0 });
    }
    h.apply(r, dt);
  }
  private push(r: Rig, h: Hands, k: number, other = false) {
    const y = 0.98 - 0.06 * k;
    h.bend(0.28 + 0.38 * k);
    h.look = -0.1 - 0.15 * k;
    h.stance(this.v > 0.15 ? 0.2 : 1);
    if (this.v > 0.05) r.speed = Math.max(r.speed, this.v);
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * 0.2, y, 0.46 + (other ? 0.02 : 0)), { f: V(q * 0.15, 0.9, 0.35), n: V(0, 0.25, 1), grip: 0.05, quick: 24 });
    }
  }
  begin() {
    this.breath = 1;
    this.weary = false;
    const c = this.g.player.camera;
    c.yaw = this.car!.yaw + 0.55;
    c.pitch = -0.16;
    const k = this.people[0];
    if (k) k.yaw = this.car!.yaw;
    void this.g.ui.say('The driver', ['It only needs a push. It needs one every morning.', 'فقط تیله کار دارد. هر صبح کار دارد.'], undefined, 3.6);
  }
  idle(dt: number) {
    const c = this.car;
    if (!c) return;
    if (this.smoke && this.root) {
      this.smoke.o.position.copy(
        this.root.worldToLocal(_v.set(c.position.x + Math.sin(c.yaw) * 1.5, c.position.y + 0.95, c.position.z + Math.cos(c.yaw) * 1.5)),
      );
      this.smoke.update(dt, !this.gone, 0.2);
    }
    if (this.gone) {
      this.gone += dt;
      const k = this.people[0];
      if (k && this.gone > 1.5 && !this.said) {
        this.said = true;
        void k.walkTo(k.position.x - Math.cos(c.yaw) * 6, k.position.z + Math.sin(c.yaw) * 6);
      }
    }
  }
  tick(dt: number) {
    const c = this.car,
      g = this.g,
      P = this.L.hero;
    if (!c || c.dead) {
      this.L.stop();
      return;
    }
    this.idle(dt);
    const hold = g.input.down('KeyE') && !this.weary && this.breath > 0;
    this.breath = clamp(this.breath + (hold ? -dt / 4.6 : dt / 2.6));
    if (this.breath <= 0) this.weary = true;
    else if (this.breath > 0.45) this.weary = false;
    this.lean += ((hold ? 1 : 0) - this.lean) * (1 - Math.exp(-7 * dt));
    this.v = Math.max(0, this.v + ((hold ? 0.62 : 0) - (this.v > 0 ? 0.08 + 0.15 * this.v : 0)) * dt);
    this.s += this.v * dt;
    const q = this.on_(this.s);
    c.place(q.x, q.z, q.yaw, undefined, 0);
    const a = this.behind(0.42),
      k = this.people[0],
      b = this.behind(-0.42, _w);
    P.place(a.x, g.world.heightAt(a.x, a.z), a.z, q.yaw);
    if (k) {
      k.position.set(b.x, g.world.heightAt(b.x, b.z), b.z);
      k.yaw = q.yaw;
    }
    if (hold) this.L.rest(-0.12 * dt * 4);
    if (this.v >= CATCH) {
      this.start(true);
      return;
    }
    if (this.s > FREE - 3) {
      this.start(false);
      return;
    }
    this.L.ui.panel(
      {
        title: [this.info.title, this.info.dari],
        note: this.weary
          ? ['Catch your breath', 'نفس بگیر']
          : this.breath < 0.35
            ? ['Let go of E and breathe, then push again', '{E} را ایلا کن و نفس بگیر، باز تیله کن']
            : this.v < 0.3
              ? ['Together, now!', 'حالا، همه یکجا!']
              : ["It's rolling. Faster!", 'می‌رود. تیزتر!'],
        main: ['E', ['Hold to push', 'بگیر و تیله کن']],
        keys: [['X', ['Leave', 'برو']]],
        gauge: { t: ['Speed', 'تیزی'], lo: 0.88, hi: 1 },
      },
      (this.v / CATCH) * 0.92,
    );
  }
  /** The engine catches and the car drives off, or the road is at its end and it stands again. */
  private start(ok: boolean) {
    const c = this.car!,
      g = this.g;
    if (!ok) {
      g.ui.toast(
        [this.info.title, this.info.dari],
        ["Too slow, the car has stopped. They're rolling it back so you can try again.", 'بسیار آهسته بود، موتر ایستاد شد. پسش می‌برند که باز کوشش کنی.'],
      );
      this.s = this.v = 0;
      const q = this.on_(0);
      c.place(q.x, q.z, q.yaw);
      this.L.stop();
      return;
    }
    this.gone = 0.01;
    this.spentAt = g.sky.day;
    g.audio.play('starter', { pos: c.position });
    const p = c.position,
      r = g.world.nearestRoad(p.x, p.z, 20, 6),
      pts: [number, number][] = this.path
        .slice(Math.floor(this.s) + 3)
        .filter((_, i) => i % 6 === 0)
        .map((o) => [o.x, o.z]);
    if (r) {
      const R = r.road.p,
        o = r.road.w / 2 - 1.3;
      let from = 0;
      const e = this.path[this.path.length - 1];
      for (let i = 0, b = 1e9; i < R.length; i += 3) {
        const d = Math.hypot(R[i] - e.x, R[i + 2] - e.z);
        if (d < b) {
          b = d;
          from = i;
        }
      }
      for (let i = from + 3, l = 0; i < R.length - 3 && l < 420; i += 3) {
        const dx = R[i + 3] - R[i],
          dz = R[i + 5] - R[i + 2],
          m = Math.hypot(dx, dz) || 1;
        l += m;
        pts.push([R[i] - (dz / m) * o, R[i + 2] + (dx / m) * o]);
      }
    }
    c.setAi({ mode: 'path', points: pts, speed: 11 });
    c.horn();
    this.L.put('apple', 2);
    this.L.done('stuck');
    void g.ui.say(
      'The driver',
      [
        "It's running! I can't stop now. Take the apples on the wall, they're for you!",
        'چالان شد! حالا ایستاد کرده نمی‌توانم. سیب‌های سر دیوار از تو، بگیرشان!',
      ],
      undefined,
      4,
    );
    g.ui.toast(['Two apples', 'دو سیب'], ['A present from the driver. They are in your bag.', 'تحفه موتروان. در خریطه‌ات است.']);
    this.L.stop();
  }
  pose(r: Rig, h: Hands) {
    this.push(r, h, this.lean);
  }
  end() {
    if (this.car && !this.gone) {
      this.v = 0;
    }
    const k = this.people[0];
    if (k && !this.gone) k.yaw = (this.car?.yaw ?? 0) + 2.6;
  }
  hide() {
    this.car?.remove();
    this.car = null;
    this.smoke = null;
    super.hide();
  }
}
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3();
