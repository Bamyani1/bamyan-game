import * as THREE from 'three';
import type { V3, Vehicle } from '../../../core/types';
import type { Car } from '../../../vehicles/car';
import type { Run } from '../../run';
/** The sounds of the truck's back and of the jam below a flyover, cut from film recordings by tools/audio/convoy.py. */
const SOUNDS = {
  truck_bolt: { slot: 1, takes: 2, vol: 0.9, ref: 7, prio: 6 },
  truck_back_open: { vol: 1, ref: 8, prio: 6 },
  truck_back_shut: { slot: 1.2, takes: 2, vol: 1, ref: 9, prio: 6 },
  money_bag: { slot: 0.7, takes: 4, vol: 0.8, ref: 5, prio: 5, jit: 0.06 },
  jam_below: { slot: 3.2, takes: 7, vol: 0.8, ref: 20, prio: 3, jit: 0.07 },
};
let users = 0;
/** Fetches them, and gives them back when nobody needs them any more. */
export function convoySounds(m: Run) {
  const A = m.g.audio;
  users++;
  void A.add?.('convoy', SOUNDS, `${m.g.assets.base}sangar/convoy/`).catch((e: unknown) => console.warn(e));
  m.after(() => {
    if (!--users) A.forget?.('convoy');
  });
}
/** What a mission has to have before the truck may come: `await m.guard(moneyTruck(g))`. */
export const moneyTruck = async (g: Run['g']) => {
  await g.vehicles.need?.(['armored']);
  await g.assets.model(BAG);
};
const BAG = 'props/money_bag.glb',
  /** seconds a door takes, metres behind the truck where one stands to reach in */ SWING = 1.5,
  REACH = 0.75,
  FLOOR = 0;
/** Where the bags are, from the middle of the strong room's floor: x, y, z, turn, size. Last in, first out. */
const PLACES: [number, number, number, number, number][] = [];
for (const z of [1.1, 0.62, 0.14, -0.34, -0.82, -1.28]) for (const x of [-0.31, 0.31]) PLACES.push([x + (z % 0.3) * 0.1, FLOOR, z, x * 9 + z * 4, 0.94 + ((z * 7) % 1) * 0.06]);
/** The strong room of the armoured truck: two steel doors that open one after the other, and bags of money that can be taken out and put back. */
export class StrongRoom {
  readonly bags: THREE.Object3D[] = [];
  /** the bars are off; before that `open` only rattles */ unlocked: boolean;
  private want = [0, 0];
  private turn = [0, 0];
  private o = new THREE.Group();
  constructor(
    private m: Run,
    readonly car: Vehicle,
    opt: { bags?: number; locked?: boolean } = {},
  ) {
    this.unlocked = !opt.locked;
    convoySounds(m);
    car.cargo.add(this.o);
    this.o.visible = false;
    const n = Math.min(opt.bags ?? 12, PLACES.length);
    void m.g.assets.model(BAG).then((q) => {
      if (!q || this.gone) return;
      for (let i = 0; i < n; i++) this.stow(q.scene.clone());
      m.g.engine.adopt(this.o);
      this.full = true;
    });
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  /** the bags are there */ full = false;
  private gone = false;
  private stow(b: THREE.Object3D) {
    const [x, y, z, a, k] = PLACES[this.bags.length];
    b.position.set(x, y, z);
    b.rotation.set(0, a, 0);
    b.scale.setScalar(k);
    this.o.add(b);
    this.bags.push(b);
  }
  /** How far both doors are open, 0 to 1. */
  get wide() {
    return Math.min(...this.turn);
  }
  /** The place on the ground before the doors, and the height of the sill. */
  at(o: V3): V3 {
    this.car.root.updateWorldMatrix(true, false);
    return this.car.root.localToWorld(o.set(0, 0.995, -(this.car as Car).model.hl - REACH));
  }
  /** Opens or shuts the doors. False while the bars are on. */
  open(on = true) {
    if (on && !this.unlocked) {
      this.sound('truck_bolt', 0.6);
      return false;
    }
    if (on && !this.want[0] && !this.want[1]) {
      this.sound('truck_bolt');
      this.sound('truck_back_open');
    }
    this.want = on ? [1, 1] : [0, 0];
    return true;
  }
  /** The bars come off, with their noise. */
  unlock() {
    this.unlocked = true;
    this.sound('truck_bolt');
  }
  /** Takes the next bag out, for a hand, a cart or the ground; null: none left, or the doors are shut. */
  take(): THREE.Object3D | null {
    if (this.wide < 0.5) return null;
    const b = this.bags.pop();
    if (!b) return null;
    this.sound('money_bag');
    b.removeFromParent();
    return b;
  }
  /** Puts one in. */
  put(b: THREE.Object3D) {
    if (this.bags.length >= PLACES.length) return false;
    this.stow(b);
    this.sound('money_bag');
    return true;
  }
  private sound(name: string, vol = 1) {
    const at = this.at(new THREE.Vector3());
    this.m.g.audio.play(name, { pos: at, vol });
  }
  private update(dt: number) {
    const c = this.car as Car;
    if (!c.vis) return;
    for (const i of [0, 1]) {
      const t = this.turn[i],
        w = this.want[i],
        /* the right one overlaps the left: it goes first and comes last */ free = w ? i === 1 || this.turn[1] > 0.25 : i === 0 || this.turn[0] < 0.25;
      if (t !== w && free) {
        /* nobody pushes heavy steel at one speed */ const k = (0.35 + 1.5 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t)))) / SWING;
        this.turn[i] = w ? Math.min(1, t + k * dt) : Math.max(0, t - k * dt);
        if (!this.turn[i]) this.sound('truck_back_shut', i ? 1 : 0.7);
      }
      c.vis.turn[1 + i] = this.turn[i];
    }
    this.o.visible = this.turn[0] + this.turn[1] > 0;
  }
  private end() {
    this.gone = true;
    this.o.removeFromParent();
    const v = (this.car as Car).vis;
    if (v) v.turn[1] = v.turn[2] = 0;
  }
}
