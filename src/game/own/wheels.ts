import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import { G } from '../../core/physics';
import { here } from '../../city';
import { BASE, type Look } from '../../vehicles/specs';
import type { Save } from '../free';
import {
  COLOUR,
  FETCH,
  KITS,
  modelPrice,
  USED,
  usedOffer,
  MODELS,
  MOST,
  modelOf,
  said,
  paintCost,
  repairCost,
  SERVICE,
  serviceCost,
  WASH,
  WORN,
  worth,
  type Kit,
  type Ride,
} from './list';
import { box, mats, mesh, rod } from '../life/things';
import { sack, type Spot } from '../kit';
import { count, KG, ROOM } from './market';
import { bag, type Fill } from './bags';
import { Act, type Info } from '../life/act';
interface Work {
  t: Pair;
  price: number;
  run: () => void;
}
type Body = Vehicle & {
  vis: { paint(c: number): void };
  dust: number;
  mud: number;
  bare: number;
  bar: number;
  chains: number;
  dents: number[][];
  dented(l: number[][]): void;
  carry(kg: number, springs?: number): void;
  spec: { bike?: boolean };
  model: { box: THREE.Box3 };
  flipped: boolean;
  settle(): void;
  wake(): void;
  hung?: boolean;
  recover(road?: boolean): void;
};
/** Placed at rest while the player was far; once he is near, the ground is solid and the springs take the weight. */
const sit = (v: Body, d: number) => {
  if (v.hung && d < 80) {
    v.hung = false;
    v.wake();
  }
};
/** Where sacks lie, from the cargo point of the vehicle: x, y, z, turn, size. */
const STOW: Partial<Record<Look, [number, number, number, number, number][]>> = {
  bicycle: [[0, -0.03, 0, 1.57, 0.62]],
  motorbike: [
    [0, -0.1, -0.06, 1.57, 0.75],
    [0, 0.07, -0.05, 1.5, 0.7],
  ],
  zarang: [
    [0.23, -0.02, 0.14, 0, 0.62],
    [-0.23, -0.02, 0.14, 0.1, 0.62],
    [0.21, 0.13, 0.12, 0.1, 0.6],
    [-0.22, 0.13, 0.14, 0, 0.6],
  ],
  wagon: [
    [0.24, -0.12, 0.05, 0, 0.8],
    [-0.22, -0.12, 0.05, 0.1, 0.8],
    [0.02, 0.07, 0.02, 0.05, 0.75],
  ],
  buggy: [
    [0.12, 0, 0, 0.05, 0.72],
    [0.1, 0.17, 0.01, -0.06, 0.66],
  ],
  jeep: [
    [0.24, -0.12, 0.05, 0, 0.8],
    [-0.22, -0.12, 0.05, 0.1, 0.8],
    [0.02, 0.07, 0.02, 0.05, 0.75],
  ],
  surf: [
    [0.24, -0.12, 0.05, 0, 0.8],
    [-0.22, -0.12, 0.05, 0.1, 0.8],
    [0.02, 0.07, 0.02, 0.05, 0.75],
  ],
};
/** Seen from farther away than this, his vehicles are only notes in the save. */ const SHOW = 260,
  DROP = 320;
const _p = new THREE.Vector3();
/** His own vehicles: they stand where he left them, with their colour and their dents, in this game and the next. */
export class Wheels {
  private t = 0;
  private kept = 0;
  private shown = new Set<string>();
  constructor(
    private g: Game,
    private save: Save,
    private store: () => void,
  ) {}
  /** His vehicles in this city. They all stand in Bamyan: one he takes to Kabul waits at the bus station in the save until he is back (game/journey). */
  get rides(): Ride[] {
    return here.core ? (this.save.own?.cars ?? []) : [];
  }
  car(r: Ride) {
    return this.g.vehicles.get(r.id) as Body | undefined;
  }
  /** The record of the vehicle he sits in, if it is his. */
  /** the vehicle he sat in last, his own or not */ last: Body | null = null;
  get driven() {
    const v = this.g.player.vehicle;
    return v ? this.rides.find((r) => r.id === v.id) : undefined;
  }
  buy(look: Look, color: number, at: { x: number; y: number; z: number; yaw: number }, hp = 1): Ride {
    const own = (this.save.own ??= {}),
      l = (own.cars ??= []);
    let n = 1;
    while (l.some((q) => q.id === `own-${n}`)) n++;
    const r: Ride = { id: `own-${n}`, look, color, hp, x: at.x, y: at.y, z: at.z, yaw: at.yaw };
    l.push(r);
    this.put(r);
    this.marks();
    this.store();
    return r;
  }
  sell(r: Ride) {
    const l = this.rides,
      i = l.indexOf(r);
    if (i < 0) return;
    l.splice(i, 1);
    this.g.ui.unmark(r.id);
    this.shown.delete(r.id);
    this.car(r)?.remove();
    this.store();
  }
  /** Moves it, there and in the save. */
  bring(r: Ride, at: { x: number; y: number; z: number; yaw: number }) {
    r.x = at.x;
    r.y = at.y;
    r.z = at.z;
    r.yaw = at.yaw;
    this.put(r);
    this.store();
  }
  /** Bags it can take. */
  room(r: Ride) {
    const q = ROOM[r.look] ?? [0, 0];
    return q[0] + (r.kit?.includes('bags') ? q[1] : 0);
  }
  /** His vehicles that can be loaded here: those with bags first, then the nearest. */
  near(x: number, z: number, d = 24): Ride[] {
    const far = (r: Ride) => {
      const v = this.car(r);
      return Math.hypot((v?.position.x ?? r.x) - x, (v?.position.z ?? r.z) - z);
    };
    return this.rides.filter((r) => r.hp > 0 && far(r) < d).sort((a, b) => Number(!!count(b.load)) - Number(!!count(a.load)) || far(a) - far(b));
  }
  /** Shows the bags that are on it: as many sacks as there is room to see. */
  stow(r: Ride) {
    const v = this.car(r);
    if (!v) return;
    v.carry(count(r.load) * KG, r.kit?.includes('bags') && !v.spec.bike ? 1.3 : 1);
    const c = v.cargo,
      P = STOW[r.look] ?? [],
      n = r.load ? Math.min(P.length, Math.ceil((count(r.load) / Math.max(1, this.room(r))) * P.length)) : 0,
      old = c.children.filter((o) => o.name === 'bag');
    const kinds: Fill[] = [];
    for (const k in r.load) for (let i = 0; i < r.load[k][0]; i++) kinds.push(k === 'potato' || k === 'onion' ? k : 'flour');
    const see = (i: number) => kinds[Math.floor(((i + 0.5) / Math.max(1, n)) * kinds.length)] ?? 'potato';
    for (let i = old.length; i-- > 0;) if (i >= n || old[i].userData.kind !== see(i)) old[i].removeFromParent();
    for (let i = 0; i < n; i++) {
      if (old[i]?.parent) continue;
      const k = see(i),
        o = bag(k, i),
        [x, y, z, a, s] = P[i];
      o.name = 'bag';
      o.userData.kind = k;
      o.position.set(x, y, z);
      o.rotation.y = a;
      o.scale.setScalar(s);
      c.add(o);
      this.g.engine.adopt(o);
    }
  }
  /** The saddlebags and the front bar, on the real vehicle. */
  fit(r: Ride) {
    const v = this.car(r);
    if (!v) return;
    const c = v.cargo,
      has = (n: string) => c.children.some((o) => o.name === n),
      M = mats(),
      S = v.spec,
      m = v.model;
    v.bar = r.kit?.includes('bar') ? 0.5 : 0;
    v.chains = (r.run ?? 0) < SERVICE ? 1.25 : 1;
    const put = (n: string, make: () => THREE.Group) => {
      if (has(n)) return;
      let o = this.made.get(n + r.look);
      if (!o) {
        o = make();
        this.made.set(n + r.look, o);
      }
      o = o.clone();
      o.name = n;
      c.add(o);
      this.g.engine.adopt(o);
    };
    if (r.kit?.includes('bags') && S.bike)
      put('kit-bags', () => {
        const o = new THREE.Group();
        /* woven bags, joined by a cloth over the seat */ const G = sack().geometry;
        for (const s of [-1, 1]) {
          mesh(G, M.weave, s * 0.18, -0.27, 0.02, o).scale.set(0.22, 1.2, 0.44);
          mesh(box(0.012, 0.2, 0.2), M.weave, s * 0.165, -0.17, 0.02, o).rotation.z = s * 0.12;
        }
        mesh(box(0.32, 0.012, 0.2), M.weave, 0, -0.075, 0.02, o);
        return o;
      });
    if (r.kit?.includes('bar'))
      put('kit-bar', () => {
        const o = new THREE.Group(),
          w = m.box.max.x * 1.3,
          y = 0.46,
          z = m.box.max.z + 0.02;
        for (const h of [0, 0.24]) mesh(rod(0.026, w).rotateZ(Math.PI / 2), M.steel, 0, y + h, z, o);
        for (const s of [-1, -0.36, 0.36, 1]) mesh(rod(0.026, 0.3), M.steel, (s * w) / 2, y + 0.11, z, o);
        for (const s of [-1, 1]) mesh(rod(0.02, 0.2).rotateX(Math.PI / 2), M.steel, s * w * 0.3, y, z - 0.09, o);
        o.position.set(-c.position.x, -c.position.y, -c.position.z);
        return o;
      });
  }
  /** One of each addition for each vehicle; the copies share its shapes. */ private made = new Map<string, THREE.Group>();
  add(r: Ride, k: Kit) {
    (r.kit ??= []).push(k);
    this.fit(r);
    this.stow(r);
    this.store();
  }
  service(r: Ride) {
    r.run = 0;
    this.fit(r);
    this.store();
  }
  /** Dust, mud and snow. */
  wash(r: Ride) {
    r.dust = r.mud = 0;
    const v = this.car(r);
    if (v) {
      v.dust = v.mud = 0;
      v.bare = 1;
    }
    this.store();
  }
  /** What driving does to it: metres since the service, and wear when that is too long ago. */
  private odo: { id: string; x: number; z: number } | null = null;
  private roll() {
    const r = this.driven,
      v = r && this.car(r);
    if (!r || !v) {
      this.odo = null;
      return;
    }
    const p = v.position,
      o = this.odo;
    if (o?.id === r.id) {
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      if (d < 60) {
        const was = r.run ?? 0;
        r.run = Math.round((was + d) * 10) / 10;
        if (was < SERVICE && r.run >= SERVICE)
          (this.fit(r),
            this.g.ui.toast(
              ['Time for a service', 'وقت سرویس است'],
              r.look === 'bicycle'
                ? ['The workshop oils the chain. Without it, riding wears the bicycle down.', 'ورکشاپ زنجیر را روغن می‌دهد. بی آن بایسکل زود کهنه می‌شود.']
                : ['The workshop changes the oil. Without it, driving wears the vehicle down.', 'ورکشاپ موبلایل را بدل می‌کند. بی آن موتر زود کهنه می‌شود.'],
            ));
        if (was >= SERVICE && v.health > v.maxHealth * WORN) v.health = Math.max(v.maxHealth * WORN, v.health - (d / 1000) * 0.01 * v.maxHealth);
      }
    }
    this.odo = { id: r.id, x: p.x, z: p.z };
  }
  mend(r: Ride) {
    r.hp = 1;
    delete r.dents;
    this.car(r)?.repair();
    this.store();
  }
  paint(r: Ride, color: number, keep = true) {
    this.car(r)?.vis.paint(color);
    if (keep) {
      r.color = color;
      this.store();
    }
  }
  /** Puts the real vehicle at its place in the save. Whatever stands there by chance makes room. */
  private put(r: Ride) {
    const V = this.g.vehicles;
    if (V.parkedAt(r.x, r.z, 0.6)) V.keepClear(r.x, r.z, 3);
    for (const v of [...V.list]) if (!v.story && v !== this.g.player.vehicle && Math.hypot(v.position.x - r.x, v.position.z - r.z) < 3.2) v.remove();
    const v = V.spawn(BASE[r.look], { id: r.id, look: r.look, x: r.x, y: r.y, z: r.z, yaw: r.yaw, color: r.color, story: true }) as Body;
    v.dust = r.dust ?? 0.12;
    v.mud = r.mud ?? 0;
    if (r.dents?.length) v.dented(r.dents);
    v.settle();
    v.hung = true;
    if (r.hp < 1) v.health = Math.max(1, r.hp * v.maxHealth);
    this.stow(r);
    this.fit(r);
  }
  /** Writes down where it stands and how it is. */
  private note(r: Ride, v: Body) {
    if (v.flipped && v.driver !== 'player') return;
    r.x = Math.round(v.position.x * 100) / 100;
    r.y = Math.round(v.position.y * 100) / 100;
    r.z = Math.round(v.position.z * 100) / 100;
    r.yaw = Math.round(v.yaw * 1000) / 1000;
    r.hp = v.dead ? 0 : Math.max(0.01, Math.round((v.health / v.maxHealth) * 100) / 100);
    r.dust = Math.round(v.dust * 100) / 100;
    r.mud = Math.round(v.mud * 100) / 100 || undefined;
    r.dents = v.dents.length ? [...v.dents] : undefined;
    if (!r.hp && r.load) {
      delete r.load;
      this.stow(r);
      this.store();
      this.g.ui.toast(['The load is lost', 'بار از دست رفت'], ['All the bags broke open in the crash.', 'در تکر تمام بوجی‌ها پاره شد.']);
    }
  }
  update(dt: number, now = false) {
    if (this.g.player.vehicle) this.last = this.g.player.vehicle as Body;
    if (!now && (this.t -= dt) > 0) return;
    this.t = 0.5;
    const p = this.g.player.position,
      seen = this.rides;
    if (!seen.length) return;
    this.roll();
    for (const r of seen) {
      const v = this.car(r),
        d = v ? Math.hypot(v.position.x - p.x, v.position.z - p.z) : Math.hypot(r.x - p.x, r.z - p.z);
      if (v) {
        sit(v, d);
        this.note(r, v);
        if (d > DROP && this.g.player.vehicle !== v) v.remove();
      } else if (r.hp > 0 && d < SHOW) this.put(r);
    }
    this.marks();
    if (this.g.time > this.kept + 12) {
      this.kept = this.g.time;
      this.store();
    }
  }
  /** On the small map and the big one. Other parts of the game clear the marks, so they are looked after here. */
  private marks() {
    const ui = this.g.ui as unknown as { marks?: Map<string, unknown> };
    for (const r of this.rides) {
      const on = r.hp > 0 && this.driven !== r;
      if (!on) {
        this.g.ui.unmark(r.id);
        continue;
      }
      if (!ui.marks?.has(r.id))
        this.g.ui.mark({
          id: r.id,
          kind: 'place',
          near: 120,
          label: [`Your ${said(modelOf(r.look))}`, `${modelOf(r.look).dari} تو`],
          pos: () => {
            const v = this.car(r);
            return v ? _p.copy(v.position).setY(v.position.y + 1.9) : _p.set(r.x, r.y + 1.9, r.z);
          },
        });
    }
  }
  enter() {
    this.update(0, true);
  }
  leave() {
    for (const r of this.rides) {
      const v = this.car(r);
      if (v) this.note(r, v);
      this.g.ui.unmark(r.id);
    }
    this.store();
  }
  /** For a mission, on the black screen: the street belongs to the story. The one he sits in stays. */
  hide() {
    for (const r of this.rides) {
      const v = this.car(r);
      if (v) this.note(r, v);
      if (v && v !== this.g.player.vehicle) v.remove();
    }
  }
  /** A new game. */
  clear() {
    for (const v of [...this.g.vehicles.list])
      if (v.id.startsWith('own-')) {
        if (this.g.player.vehicle === v) this.g.vehicles.exit();
        v.remove();
      }
  }
}
/** The player stands between the camera and the vehicle. */
const inView = (g: Game, at: THREE.Vector3, d: THREE.Vector3, far: number) => {
  if (g.player.vehicle) return false;
  const p = g.player.position,
    x = p.x - at.x,
    z = p.z - at.z,
    l = x * d.x + z * d.z;
  return l > 1 && l < far + 0.6 && Math.abs(x * d.z - z * d.x) < 0.9 + l * 0.14;
};
/** Looking at vehicles, one after the other: the camera goes round to each. The player stands still, or sits in his own. */
abstract class Lot extends Act {
  protected sel = 0;
  private seen: Vehicle | null | undefined;
  protected busy = false;
  protected get wheels() {
    return this.L.wheels;
  }
  protected money(n: number) {
    return this.g.missions.money >= n;
  }
  protected click() {
    this.g.audio.play('ui_click', { vol: 0.4 });
  }
  begin() {
    this.seen = undefined;
    this.busy = false;
    this.g.player.setControl(false);
  }
  end() {
    this.busy = false;
    this.g.player.setControl(true);
  }
  /** W and S through `n` rows. */
  protected rows(n: number) {
    const i = this.g.input,
      d = i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : i.pressed('KeyW') || i.pressed('ArrowUp') ? -1 : 0;
    if (!d || !n) return false;
    this.sel = (this.sel + d + n) % n;
    this.click();
    return true;
  }
  protected side() {
    const i = this.g.input;
    return i.pressed('KeyD') || i.pressed('ArrowRight') ? 1 : i.pressed('KeyA') || i.pressed('ArrowLeft') ? -1 : 0;
  }
  /** From in front and a little to one side, where no wall is in the way; `turn` prefers a direction, seen from the nose. */
  protected frame(v: Vehicle | null, turn = 0.65) {
    if (v === this.seen) return;
    this.seen = v;
    if (!v) return;
    const m = (v as unknown as { model: { hl: number; box: THREE.Box3 } }).model,
      h = m.box.max.y,
      far = 2.1 + m.hl * 1.65,
      at = v.position.clone().setY(v.position.y + h * 0.42),
      P = this.g.physics;
    let from = at;
    for (const a of [turn, -turn, 0.15, turn + 1, -turn - 1, Math.PI - turn]) {
      const d = new THREE.Vector3(Math.sin(v.yaw + a), 0.17, Math.cos(v.yaw + a)).normalize();
      from = at.clone().addScaledVector(d, far);
      if (!P.raycast(at, d, far + 0.3, G.STATIC, v.body) && !inView(this.g, at, d, far)) break;
    }
    /* the panel covers the right side of the picture */ const r = new THREE.Vector3(at.x - from.x, 0, at.z - from.z).normalize();
    this.L.view(from, at.clone().add(new THREE.Vector3(-r.z, 0, r.x).multiplyScalar(far * 0.13)), 48);
  }
  protected again() {
    this.seen = undefined;
  }
}
/** Used vehicles on open ground beside the main road. The rows are real vehicles; the one he buys is the one he drives away. */
export class Seller extends Lot {
  info: Info = {
    id: 'seller',
    title: 'Vehicle seller',
    dari: 'موترفروشی',
    icon: 'coin',
    note: ['Bicycles, a motorbike and cars. He buys yours back at half price.', 'بایسکل، موترسایکل و موتر. از تو را به نیم قیمت پس می‌خرد.'],
    hours: [7, 19],
  };
  r = 3.4;
  room: [number, number] = [11, 6];
  sight = 130;
  within = 230;
  private who = 'The vehicle seller';
  private stock: (Body | null)[] = [];
  private tint: number[] = [];
  private selling = false;
  static GAP = 3.45;
  find(): Spot {
    const x = 623.6,
      z = -173.5;
    this.g.vehicles.keepClear(x + 3, z, 14.5);
    return { x, z, y: this.g.world.heightAt(x, z), yaw: Math.PI / 2 };
  }
  label(): Pair {
    return ['Look at the vehicles', 'موترها را ببین'];
  }
  private dated = 0;
  private get today() {
    return this.L.market.day;
  }
  private price(i: number) {
    return modelPrice(i, this.dated, this.L.friends[this.who] ?? 0);
  }
  get news(): Pair {
    const u = usedOffer(this.today);
    if (u < 0) return ['', ''];
    const p = modelPrice(u, this.today, this.L.friends[this.who] ?? 0);
    return [`Today: a used ${said(MODELS[u])} for ${p} afghani. `, `امروز یک ${MODELS[u].dari} کهنه به ${digits(p)} افغانی. `];
  }
  /** Still in sight at closing time. */ keep(p: THREE.Vector3) {
    return Math.hypot(p.x - this.spot.x, p.z - this.spot.z) < this.within + 25;
  }
  private place(i: number) {
    return this.w((i - (MODELS.length - 1) / 2) * -Seller.GAP, 0, 5.6);
  }
  build(root: THREE.Group) {
    this.dated = this.today;
    this.person('man_c', this.who, 1.5, 1.2, Math.PI + 0.9);
    const wait = this.g.vehicles.need(MODELS.map((m) => m.look));
    if (!wait) return this.fill();
    return wait.then(() => {
      if (this.root === root) this.fill();
    });
  }
  /** No trade before the row stands. */ can() {
    return super.can() && !!this.stock.length;
  }
  private fill() {
    const V = this.g.vehicles;
    this.stock = MODELS.map((m, i) => {
      const p = this.place(i),
        c = (i + this.dated) % m.colors.length;
      this.tint[i] = c;
      for (const v of [...V.list])
        if (Math.hypot(v.position.x - p.x, v.position.z - p.z) < 3) {
          if (v.story || v === this.g.player.vehicle) return null;
          v.remove();
        }
      const v = V.spawn(BASE[m.look], {
        id: `sale-${m.look}`,
        look: m.look,
        x: p.x,
        z: p.z,
        yaw: this.spot.yaw + Math.PI + (i % 2 ? 0.05 : -0.04),
        color: m.colors[c][1],
        locked: true,
        story: true,
      }) as Body;
      v.dust = 0.25;
      v.settle();
      v.hung = true;
      if (usedOffer(this.dated) === i) {
        v.health = USED * v.maxHealth;
        v.dust = 0.7;
      }
      return v;
    });
  }
  /** New vehicles stand there the next morning. */
  stale(p: THREE.Vector3) {
    return this.dated !== this.today && Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 60;
  }
  idle(_dt: number, d: number) {
    for (const v of this.stock) if (v?.hung) sit(v, d);
  }
  hide() {
    for (const v of this.stock) if (v && this.g.vehicles.list.includes(v)) v.remove();
    this.stock = [];
    super.hide();
  }
  begin() {
    super.begin();
    this.selling = false;
    this.sel = 1;
    this.g.ui.hush();
    void this.g.ui.say(this.who, ['Have a look. All of them run well.', 'بفرمایین، سیل کنین. همه‌اش خوب کار می‌کند.'], undefined, 3);
  }
  private live(i: number) {
    const v = this.stock[i];
    return v && !v.dead && this.g.vehicles.list.includes(v) ? v : null;
  }
  tick() {
    const g = this.g,
      i = g.input,
      W = this.wheels,
      m = g.missions.money,
      mine = W.rides.filter((r) => W.driven !== r);
    if (this.busy) return void this.L.ui.panel(null);
    if (this.selling && !mine.length) {
      this.selling = false;
      this.sel = 1;
    }
    if (this.selling) {
      this.rows(mine.length);
      this.sel = Math.min(this.sel, mine.length - 1);
      const r = mine[this.sel],
        v = W.car(r);
      this.frame(v && v.position.distanceTo(g.player.position) < 60 ? v : (this.stock.find((q) => q) ?? null));
      if (i.pressed('KeyQ')) {
        this.click();
        this.selling = false;
        this.sel = 1;
        return;
      }
      if (i.pressed('KeyE')) return void this.sell(r);
      return void this.L.ui.panel({
        title: ['Sell a vehicle', 'فروش موتر'],
        note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
        rows: mine.map((q) => ({ t: modelOf(q.look).name + (q.hp < 0.6 ? ', damaged' : ''), r: String(worth(q)) })),
        sel: this.sel,
        main: ['E', [`Sell for ${worth(r)} afghani`, `به ${digits(worth(r))} افغانی بفروش`]],
        keys: [
          ['W S', ['Choose', 'انتخاب کن']],
          ['Q', ['Back to his vehicles', 'پس به موترهای او']],
          ['X', ['Leave', 'برو']],
        ],
      });
    }
    this.rows(MODELS.length);
    const k = this.sel,
      M = MODELS[k],
      cost = this.price(k),
      used = usedOffer(this.dated),
      v = this.live(k),
      full = W.rides.length >= MOST;
    this.frame(v);
    const s = this.side();
    if (s && v) {
      this.tint[k] = (this.tint[k] + s + M.colors.length) % M.colors.length;
      v.vis.paint(M.colors[this.tint[k]][1]);
      this.click();
    }
    const c = M.colors[this.tint[k] ?? 0];
    if (i.pressed('KeyQ') && mine.length) {
      this.click();
      this.selling = true;
      this.sel = 0;
      this.again();
      return;
    }
    if (i.pressed('KeyE') && v && !full) {
      if (this.L.spend(cost)) return this.sold(k, c[1]);
      g.ui.hush();
      void g.ui.say(this.who, ['With that money you can only buy the horn! Come again.', 'با این پیسه فقط هارنش را می‌خری! باز بیا.'], undefined, 2.8);
    }
    this.L.ui.panel({
      title: ['Vehicles', 'موترها'],
      note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
      rows: MODELS.map((q, n) => ({
        t: q.name,
        fa: g.settings.dari ? q.dari : undefined,
        r: this.live(n) ? (n === used ? 'Worn, ' : '') + this.price(n) : 'Sold',
        off: !this.live(n) || this.price(n) > m,
      })),
      sel: k,
      main: !v
        ? undefined
        : full
          ? ['E', [`You have ${MOST} vehicles, sell one first`, `${digits(MOST)} موتر داری، اول یکی را بفروش`]]
          : ['E', cost > m ? ['Not enough money', 'پیسه‌ات کم است'] : [`Buy for ${cost} afghani`, `به ${digits(cost)} افغانی بخر`]],
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ['A D', [`Colour: ${c[0].toLowerCase()}`, `رنگ: ${COLOUR[c[0]] ?? c[0]}`]],
        ...(mine.length ? ([['Q', ['Sell one of yours', 'یکی از خودت را بفروش']]] as [string, Pair][]) : []),
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  private sold(k: number, color: number) {
    const v = this.stock[k]!,
      M = MODELS[k],
      g = this.g,
      p = v.position;
    const at = { x: p.x, y: p.y, z: p.z, yaw: v.yaw };
    v.remove();
    this.stock[k] = null;
    const worn = usedOffer(this.dated) === k;
    this.wheels.buy(M.look, color, at, worn ? USED : 1);
    g.audio.play('ui_pay');
    this.L.done('seller');
    this.L.friend(this.who, 1);
    g.ui.hush();
    void g.ui.say(this.who, ['Congratulations! Drive safely.', 'مبارک باشد! به خیر برانی.'], undefined, 3);
    g.ui.toast(
      [`${M.name}: yours now`, `${M.dari}: حالا از تو است`],
      worn
        ? ['It needs a service soon.', 'به زودی ورکشاپ کار دارد.']
        : ['It stays where you leave it, and the map shows it.', 'هر جا بمانی‌اش همانجا می‌باشد، و در نقشه معلوم می‌شود.'],
    );
    this.L.finish();
  }
  /** He drives it off while the screen is dark. */
  private async sell(r: Ride) {
    if (count(r.load)) {
      this.g.ui.hush();
      return void this.g.ui.say(
        this.who,
        ['Unload it first. I buy only the vehicle, not the bags.', 'اول بارش را خالی کن. مه فقط موتر می‌خرم، نی بوجی.'],
        undefined,
        2.6,
      );
    }
    const g = this.g,
      v = this.wheels.car(r),
      n = worth(r),
      near = !!v && v.position.distanceTo(g.player.position) < 90;
    this.busy = true;
    if (near) await g.ui.fade(1, 0.35);
    this.wheels.sell(r);
    this.L.pay(n, [`${modelOf(r.look).name} sold.`, `${modelOf(r.look).dari} فروخته شد.`]);
    this.again();
    if (near) await g.ui.fade(0, 0.5);
    this.busy = false;
  }
}
/** What the workshop can work on: one of his vehicles, or whatever he came in. */
interface Job {
  name: string;
  r?: Ride;
  v?: Body;
}
/** Repairs and paint, and bringing his vehicles here. On foot or from the driver's seat. */
export class Workshop extends Lot {
  info: Info = {
    id: 'workshop',
    title: 'Workshop',
    dari: 'ورکشاپ موتر',
    icon: 'wrench',
    note: [
      'Repairs, service, washing, paint and extras. They bring your vehicles here from anywhere.',
      'ترمیم، سرویس، شستن، رنگ و دیگر چیزها. موترهایت را از هر جا اینجا می‌آورند.',
    ],
    hours: [7, 20],
  };
  r = 4;
  locks = false;
  room: [number, number] = [4, 3];
  sight = 120;
  private who = 'The mechanic';
  private paint = -1;
  private job = 0;
  private mid = new THREE.Vector3();
  find(): Spot {
    const a = this.L.stand('garage', 751, -276);
    this.w.call({ spot: a }, 0, 0.8, 3, this.mid);
    return a;
  }
  get middle() {
    return this.mid;
  }
  label(): Pair {
    return ['Talk to the mechanic', 'با مستری گپ بزن'];
  }
  build(_root: THREE.Group) {
    this.person('man_a', this.who, -0.95, 1.35, Math.PI - 0.6);
  }
  /** In the bay or on the ground before it. */
  private here(v?: Vehicle) {
    return !!v && Math.hypot(v.position.x - this.mid.x, v.position.z - this.mid.z) < 14;
  }
  private get jobs(): Job[] {
    const W = this.wheels,
      b = W.last,
      came = b && this.g.vehicles.get(b.id) === b && !b.driver && this.here(b) && !W.rides.some((r) => r.id === b.id) ? b : null /* left before the workshop */,
      v = (this.g.player.vehicle as Body | null) ?? came,
      l: Job[] = W.rides.map((r) => ({ name: modelOf(r.look).name, r, v: W.car(r) }));
    if (v && !W.driven) l.unshift({ name: v.kind === 'police' ? 'Police pickup' : 'This vehicle', v });
    return l;
  }
  private hp(j: Job) {
    return j.v ? (j.v.dead ? 0 : j.v.health / j.v.maxHealth) : j.r!.hp;
  }
  private cost(j: Job) {
    return repairCost({ look: j.r?.look ?? ((j.v?.look ?? 'wagon') as Look), hp: this.hp(j) } as Ride);
  }
  begin() {
    super.begin();
    this.paint = -1;
    this.job = 0;
    const l = this.jobs,
      v = this.g.player.vehicle;
    this.sel = Math.max(
      0,
      l.findIndex((j) => (v ? j.v === v : this.here(j.v))),
    );
    this.g.ui.hush();
    void this.g.ui.say(
      this.who,
      l.length
        ? ['Welcome. What shall I repair?', 'خوش آمدی. چی را ترمیم کنم؟']
        : ["Where's your vehicle? Bring it here and I'll look at it.", 'موترت کجاست؟ اینجا بیارش که سیل کنم.'],
      undefined,
      2.8,
    );
  }
  tick() {
    const g = this.g,
      i = g.input,
      m = g.missions.money;
    if (this.busy) return void this.L.ui.panel(null);
    const l = this.jobs;
    if (!l.length)
      return void this.L.ui.panel({
        title: ['Workshop', 'ورکشاپ'],
        note: [
          "There's no vehicle here. Bring one, or buy one from the seller beside the main road.",
          'اینجا موتر نیست. با یکی بیا، یا از موترفروش پهلوی سرک عمومی بخر.',
        ],
        keys: [['X', ['Leave', 'برو']]],
      });
    this.sel = Math.min(this.sel, l.length - 1);
    if (this.paint >= 0) return this.painting(l[this.sel], m);
    if (this.rows(l.length)) this.job = 0;
    const j = l[this.sel],
      near = this.here(j.v),
      fix = this.cost(j),
      wreck = this.hp(j) <= 0,
      L = near ? this.works(j, fix, wreck) : [];
    const side = L.length > 1 ? this.side() : 0;
    if (side) {
      this.job = (this.job + side + L.length) % L.length;
      this.click();
    }
    this.job = Math.min(this.job, Math.max(0, L.length - 1));
    const work = L[this.job],
      price = near ? (work?.price ?? 0) : FETCH + (wreck ? fix : 0);
    this.frame(near ? j.v! : null, 0.45);
    this.g.engine.lift = near ? 1.5 : 1;
    const colors = j.r ? modelOf(j.r.look).colors : null;
    if (i.pressed('KeyQ') && near && colors && !wreck) {
      this.click();
      this.paint = Math.max(
        0,
        colors.findIndex((c) => c[1] === j.r!.color),
      );
      return;
    }
    if (i.pressed('KeyE') && price > 0) {
      if (!this.L.spend(price)) {
        g.ui.hush();
        void g.ui.say(this.who, ["You don't have enough money, my friend. Come again.", 'پیسه‌ات کم است، رفیق. باز بیا.'], undefined, 2.4);
      } else if (near) {
        work.run();
        this.job = 0;
      } else return void this.fetch(j, wreck);
    }
    this.L.ui.panel({
      title: ['Workshop', 'ورکشاپ'],
      note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
      rows: l.map((q) => ({ t: q.name, r: this.hp(q) <= 0 ? 'Wrecked' : `${Math.round(this.hp(q) * 100)}%` })),
      sel: this.sel,
      main: !price
        ? undefined
        : [
            'E',
            price > m
              ? [`${price} afghani: not enough money`, `${digits(price)} افغانی: پیسه‌ات کم است`]
              : near
                ? [`${work.t[0]} for ${price} afghani`, `${work.t[1]}، ${digits(price)} افغانی`]
                : wreck
                  ? [`Tow it here and repair, ${price} afghani`, `اینجا بیار و ترمیم کن، ${digits(price)} افغانی`]
                  : [`Bring it here for ${price} afghani`, `به ${digits(price)} افغانی اینجا بیارش`],
          ],
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ...(L.length > 1
          ? ([['A D', [`Other work (${this.job + 1} of ${L.length})`, `کار دیگر (${digits(this.job + 1)} از ${digits(L.length)})`]]] as [string, Pair][])
          : []),
        ...(near && colors && !wreck ? ([['Q', ['Another colour', 'رنگ دیگر']]] as [string, Pair][]) : []),
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  private painting(j: Job, m: number) {
    const g = this.g,
      i = g.input,
      r = j.r!,
      C = modelOf(r.look).colors,
      cost = paintCost(r.look),
      s = this.side();
    if (s) {
      this.paint = (this.paint + s + C.length) % C.length;
      this.wheels.paint(r, C[this.paint][1], false);
      this.click();
    }
    const c = C[this.paint],
      same = c[1] === r.color;
    if (i.pressed('KeyQ')) {
      this.click();
      this.wheels.paint(r, r.color, false);
      this.paint = -1;
      return;
    }
    if (i.pressed('KeyE') && !same && this.L.spend(cost)) {
      this.wheels.paint(r, c[1]);
      g.audio.play('ui_pay');
      this.L.done('workshop');
      g.ui.toast(['New colour', 'رنگ نو'], [c[0] + '.', (COLOUR[c[0]] ?? c[0]) + '.']);
      this.paint = -1;
      return;
    }
    this.L.ui.panel({
      title: ['Paint', 'رنگ'],
      note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
      rows: C.map((q) => ({ t: q[0], r: q[1] === r.color ? 'Now' : String(cost), off: q[1] !== r.color && cost > m })),
      sel: this.paint,
      main: same ? undefined : ['E', cost > m ? ['Not enough money', 'پیسه‌ات کم است'] : [`Paint for ${cost} afghani`, `به ${digits(cost)} افغانی رنگ کن`]],
      keys: [
        ['A D', ['Colour', 'رنگ']],
        ['Q', ['Back', 'پس برو']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  /** What can be done to it now, the most needed first. */
  private works(j: Job, fix: number, wreck: boolean) {
    const W = this.wheels,
      r = j.r,
      l: Work[] = [];
    if (fix > 0) l.push({ t: wreck ? ['Rebuild it', 'از سر جورش کن'] : ['Repair', 'ترمیم کن'], price: fix, run: () => this.fix(j) });
    if (!r || wreck) return l;
    const say = (t: Pair, n: Pair) => {
        this.g.audio.play('ui_pay');
        this.L.done('workshop');
        this.g.ui.toast(t, n);
      },
      bike = r.look === 'bicycle',
      oil: Work = {
        t: bike ? ['Oil the chain', 'زنجیر را روغن بده'] : ['Service with new oil', 'سرویس با موبلایل نو'],
        price: serviceCost(r.look),
        run: () => {
          W.service(r);
          this.g.audio.play('hammer_one', { pos: this.mid, vol: 0.5 });
          say(['Serviced', 'سرویس شد'], [`Good for ${SERVICE / 1000} km.`, `برای ${digits(SERVICE / 1000)} کیلومتر بس است.`]);
        },
      },
      due = (r.run ?? 0) >= SERVICE;
    if (due) l.push(oil);
    if (Math.max(j.v?.dust ?? 0, j.v?.mud ?? 0) > 0.05)
      l.push({
        t: ['Wash it', 'بشویش'],
        price: WASH,
        run: () => {
          W.wash(r);
          this.g.audio.play('pour', { pos: this.mid });
          say(
            ['Washed', 'شسته شد'],
            ['You can see the colour again. Passengers pay more in a clean car.', 'رنگش باز معلوم می‌شود. مسافر در موتر پاک زیادتر پیسه می‌دهد.'],
          );
        },
      });
    for (const k of KITS)
      if (k.for(r.look) && !r.kit?.includes(k.id))
        l.push({
          t: k.t(r.look),
          price: k.price(r.look),
          run: () => {
            W.add(r, k.id);
            this.g.audio.play('hammer_one', { pos: this.mid });
            say(k.t(r.look), k.note);
          },
        });
    if (!due && (r.run ?? 0) > SERVICE * 0.3) l.push(oil);
    return l;
  }
  private fix(j: Job) {
    if (j.r) this.wheels.mend(j.r);
    else j.v?.repair();
    this.g.audio.play('hammer_one', { pos: this.mid });
    this.g.audio.play('ui_pay');
    this.L.done('workshop');
    this.L.friend(this.who, 1);
    this.g.ui.toast(['Repaired', 'ترمیم شد'], ["It's as good as new.", 'مثل نو شد.']);
  }
  /** Into a free bay, nose to the street, while the screen is dark. */
  private async fetch(j: Job, wreck: boolean) {
    const g = this.g,
      bay = [2.6, -2.6]
        .map((x) => this.w(x, 0, 4.1))
        .find(
          (p) => !g.vehicles.list.some((v) => v !== j.v && (v.story || v === g.player.vehicle) && Math.hypot(v.position.x - p.x, v.position.z - p.z) < 3.4),
        );
    if (!bay) {
      this.L.pay(FETCH + (wreck ? this.cost(j) : 0));
      g.ui.toast(['Workshop', 'ورکشاپ'], ['Both places are taken. Drive one out first.', 'هر دو جای پر است. اول یکی را بیرون کن.']);
      return;
    }
    this.busy = true;
    await g.ui.fade(1, 0.35);
    if (wreck) this.wheels.mend(j.r!);
    this.wheels.bring(j.r!, { x: bay.x, y: g.world.floorAt(bay.x, bay.z, this.spot.y + 0.6), z: bay.z, yaw: this.spot.yaw + Math.PI });
    this.L.done('workshop');
    this.again();
    await g.ui.fade(0, 0.5);
    this.busy = false;
  }
  end() {
    this.g.engine.lift = 1;
    if (this.paint >= 0) {
      const r = this.jobs[this.sel]?.r;
      if (r) this.wheels.paint(r, r.color, false);
      this.paint = -1;
    }
    super.end();
  }
}
