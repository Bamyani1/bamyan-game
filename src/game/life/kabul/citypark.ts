/** Two rides in City Park: the big wheel, which turns on while he sits in it, and a bumper car he drives himself among seven others. The rides run by themselves (city/kabul/landmarks/citypark); here he gets on and off. */
import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import { CAR, FLOOR_Y, START, type Car } from '../../../city/kabul/landmarks/citypark/cars';
import { cabinAt } from '../../../city/kabul/landmarks/citypark/draw';
import { facing, ground, HALL, WHEEL, world } from '../../../city/kabul/landmarks/citypark/plan';
import { CABIN, FLOOR } from '../../../city/kabul/landmarks/citypark/rides';
import { HOURS, park, PRICE } from '../../../city/kabul/landmarks/citypark/state';
import { DESK } from '../../../city/kabul/landmarks/citypark/yard';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { V, type Hands } from '../hands';
const hip = new THREE.Vector3(),
  at = new THREE.Vector3(),
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A place in the park's axes as the game wants it. */
const spot = (s: number, o: number, y: number, a: number): Spot => ({ x: world(s, o)[0], y, z: world(s, o)[1], yaw: facing(a) });
abstract class Ride extends Act {
  walks = true;
  r = 2.4;
  room: [number, number] = [1.6, 0.4];
  protected busy = false;
  protected feet = { p: new THREE.Vector3(), yaw: 0, off: () => this.away(), far: 0, bare: true };
  protected abstract price: number;
  protected abstract out: Spot;
  build() {}
  can() {
    return super.can() && park.there && park.open;
  }
  get absent() {
    return !park.there;
  }
  /** He sits down while the picture is dark, and gets up the same way: so nobody climbs out high over the ground. */
  begin() {
    if (!this.L.spend(this.price)) {
      this.g.ui.toast([this.info.title], [`A ride costs ${this.price} afghani. You have ${Math.floor(this.L.save.money)}.`]);
      this.L.finish();
      return;
    }
    this.g.audio.play('ui_pay');
    void this.across(() => this.seat());
  }
  private async across(f: () => void) {
    this.busy = true;
    await this.g.ui.fade(1, 0.3);
    f();
    await new Promise((r) => setTimeout(r, 120));
    await this.g.ui.fade(0, 0.35);
    this.busy = false;
  }
  protected seat() {
    /* something else has taken him away meanwhile */ if (!this.on) return;
    const P = this.L.hero;
    this.move();
    P.aboard = this.feet;
    park.moved = () => this.move();
    void P.play('sit_chair', { loop: true });
  }
  /** V: out of his own eyes, or from behind him. */
  protected eyes() {
    if (!this.g.input.pressed('KeyV') || this.g.ui.blocking) return;
    const C = this.L.hero.camera;
    C.seat = !C.seat;
    C.reset();
  }
  quits() {
    if (!this.busy && this.L.hero.aboard === this.feet) void this.across(() => this.on && this.L.stop());
    return true;
  }
  /** A mission or a jump puts him somewhere else. */
  private away() {
    this.gone = true;
    if (this.on) this.L.stop();
  }
  private gone = false;
  end() {
    const P = this.L.hero,
      sat = P.aboard === this.feet;
    park.moved = null;
    this.left();
    this.hush();
    if (!sat) return;
    P.aboard = null;
    P.camera.seat = false;
    P.camera.reset();
    if (P.rig) P.rig.bend = 0;
    if (!this.gone) {
      const q = this.out;
      P.place(q.x, q.y, q.z, q.yaw);
      P.camera.yaw = q.yaw;
      this.L.done(this.info.id);
    }
    this.gone = false;
  }
  protected abstract left(): void;
  /** Puts his hips on the seat: the place of the seat in the park's axes, and where it looks. */
  protected sit(s: number, y: number, o: number, yaw: number) {
    const h = this.L.hero.rig?.hips(hip),
      up = h && h.y > 0.15 ? h.y : 0.48,
      back = h ? h.z : 0;
    this.feet.p.set(0, y + 0.09 - up, 0);
    [this.feet.p.x, this.feet.p.z] = world(s - Math.sin(yaw) * back, o - Math.cos(yaw) * back);
    this.feet.yaw = facing(yaw);
  }
  protected abstract move(): void;
}
/** what one sees from up there, in the city's metres */ const SIGHTS: [string, number, number][] = [
  ['TV Hill', 2400, 520],
  ['Abdul Rahman mosque', 3868, 347],
  ['Shah-Do Shamshira mosque', 3650, 895],
  ['Bala Hissar', 5352, 2064],
  ['Shahr-e Naw', 3400, -1000],
];
export class BigWheel extends Ride {
  info: Info = { id: 'ride_wheel', title: 'Big wheel in City Park', icon: 'view', note: [`A slow turn over the river, the old town and the hills. ${PRICE.wheel} afghani.`], hours: HOURS };
  protected price = PRICE.wheel;
  protected out = spot(WHEEL.s + 2.7, WHEEL.o - 1.6, FLOOR.wheel, Math.PI * 0.75);
  private i = 0;
  find() {
    return spot(WHEEL.s + 2.6, WHEEL.o - 1.1, FLOOR.wheel, -Math.PI / 2);
  }
  label(): [string] {
    return [`Ride the big wheel, ${this.price} afghani`];
  }
  build() {
    this.person('man_b', 'who minds the big wheel', -3.9, -1.7, 0.3);
  }
  protected seat() {
    /* the cabin that is at the bottom now, and on its way up */ const a = park.turns.wheel;
    let low = -2;
    for (let n = 0; n < WHEEL.cabins; n++) {
      const f = a + ((n - 0.3) / WHEEL.cabins) * 2 * Math.PI;
      if (-Math.cos(f) > low) (low = -Math.cos(f)), (this.i = n);
    }
    park.mine = this.i;
    super.seat();
    const C = this.L.hero.camera;
    C.seat = true;
    C.yaw = this.feet.yaw;
    C.pitch = 0.05;
  }
  protected move() {
    cabinAt(this.i, park.turns.wheel, at);
    this.sit(at.x - 0.1, at.y + CABIN.seat, at.z - 0.56, 0);
  }
  protected left() {
    if (park.mine < 0) return;
    park.mine = -1;
  }
  tick() {
    if (this.L.hero.aboard !== this.feet) return;
    const P = this.L.hero,
      up = P.position.y - ground(WHEEL.s, WHEEL.o),
      yaw = P.camera.yaw;
    this.eyes();
    this.hum('winch', 0.16, at.set(...this.hub()), 0.7, 7);
    this.hum('wind_high', Math.min(0.3, up * 0.014), undefined, 1);
    const p = P.position,
      seen = up > 9 ? SIGHTS.find(([, x, z]) => Math.abs(wrap(Math.atan2(x - p.x, z - p.z) - yaw)) < 0.14) : undefined;
    this.L.ui.panel({
      title: ['Big wheel'],
      note: [seen ? `Over there: ${seen[0]}` : `${Math.max(1, Math.round(up + 1.2))} metres over the park`],
      keys: [
        ['E', ['Get off']],
        ['V', ['Change the view']],
      ],
    });
    if (!park.open || (this.g.input.pressed('KeyE') && !this.g.ui.blocking)) this.quits();
  }
  private hub(): [number, number, number] {
    const [x, z] = world(WHEEL.s, WHEEL.o);
    return [x, FLOOR.wheel + WHEEL.hub, z];
  }
}
/** seconds of a ride */ const RIDE = 150;
export class BumperCars extends Ride {
  info: Info = { id: 'ride_cars', title: 'Bumper cars in City Park', icon: 'tyre', note: [`Drive one yourself among seven others. ${PRICE.cars} afghani.`], hours: HOURS };
  protected price = PRICE.cars;
  protected out = spot(HALL.s0 - 2.1, HALL.o0 + 2.2, ground(HALL.s0 - 2.1, HALL.o0 + 2.2), -Math.PI / 2);
  private t = 0;
  private seen = 0;
  private idleT = 0;
  private lean = new THREE.Vector2();
  private get car(): Car {
    return park.cars.list[0];
  }
  find() {
    const s = DESK.s - 1.05;
    return spot(s, DESK.o, ground(s, DESK.o), Math.PI / 2);
  }
  label(): [string] {
    return [`Drive a bumper car, ${this.price} afghani`];
  }
  build() {
    this.person('man_a', 'who sells the rides', 0.15, 1.72, Math.PI);
  }
  protected seat() {
    const c = this.car;
    Object.assign(c, START, { vs: 0, vo: 0, w: 0, gas: 0, steer: 0, jolt: 0, on: true, mine: true });
    park.cars.count = 0;
    this.t = RIDE;
    this.feet.far = 0.5;
    super.seat();
    const C = this.L.hero.camera;
    C.yaw = this.seen = this.feet.yaw;
    C.pitch = 0.16;
    this.idleT = 9;
  }
  protected move() {
    const c = this.car;
    this.sit(c.s - Math.sin(c.a) * 0.46, FLOOR_Y + CAR.seat, c.o - Math.cos(c.a) * 0.46, c.a);
  }
  protected left() {
    const c = this.car;
    if (!c.mine) return;
    Object.assign(c, START, { vs: 0, vo: 0, w: 0, gas: 0, steer: 0, on: false, mine: false });
  }
  end() {
    const n = park.cars.count,
      sat = this.L.hero.aboard === this.feet;
    super.end();
    if (sat && n) this.g.ui.toast([this.info.title], [`The current is off. ${n} ${n === 1 ? 'bump' : 'bumps'} this time.`]);
  }
  tick(dt: number) {
    const g = this.g,
      P = this.L.hero,
      c = this.car;
    if (P.aboard !== this.feet) return;
    const on = !g.ui.blocking && !this.busy;
    this.eyes();
    c.gas = on ? g.input.move.y : 0;
    c.steer = on ? -g.input.move.x : 0;
    /* the view turns with the nose, unless he looks around himself */ const C = P.camera;
    this.idleT = Math.abs(wrap(C.yaw - this.seen)) > 1e-4 ? 0 : this.idleT + dt;
    if (this.idleT > 0.9) C.yaw += wrap(facing(c.a) - C.yaw) * (1 - Math.exp(-2.6 * dt));
    this.seen = C.yaw;
    const v = Math.hypot(c.vs, c.vo);
    this.hum('roll_asphalt', Math.min(0.5, v * 0.16), P.position, 0.7 + v * 0.12);
    this.hum('winch', 0.12 + v * 0.07, P.position, 1.2 + v * 0.22);
    this.t -= dt;
    this.L.ui.panel({
      title: ['Bumper car'],
      note: [`${Math.max(0, Math.ceil(this.t))} seconds left, ${park.cars.count} ${park.cars.count === 1 ? 'bump' : 'bumps'}`],
      keys: [
        ['W', ['Drive']],
        ['S', ['Back']],
        ['A', ['Left']],
        ['D', ['Right']],
        ['V', ['Change the view']],
        ['X', ['Get out']],
      ],
    });
    if ((this.t <= 0 || !park.open) && !this.busy) this.quits();
  }
  /** Both hands on the wheel; a bump throws him a little. */
  pose(r: Rig, h: Hands, dt: number) {
    const P = this.L.hero;
    if (P.aboard !== this.feet) return;
    const c = this.car,
      k = Math.sin(c.a),
      l = Math.cos(c.a),
      e = 1 - Math.exp(-9 * dt);
    this.lean.x += ((c.js * k + c.jo * l) * Math.min(1, c.jolt * 0.35) - this.lean.x) * e;
    this.lean.y += ((c.js * l - c.jo * k) * Math.min(1, c.jolt * 0.35) - this.lean.y) * e;
    r.hips(hip);
    for (const i of [0, 1]) {
      const e = i ? -1 : 1,
        /* he turns it a quarter at most */ a = c.steer * 0.7;
      h.body(i, V(e * 0.14 * Math.cos(a) + this.lean.y * 0.03, hip.y + 0.25 + e * 0.07 * Math.sin(a), hip.z + 0.45), { f: V(-e * 0.25, 0.35, 0.9), n: V(-e * 0.3, -0.75, 0.3), grip: 0.85, quick: 24 });
    }
    h.bend(0.12 - this.lean.x * 0.25);
  }
}
