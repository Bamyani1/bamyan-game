import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { combat, GUNS } from '../../../../combat';
import { Held } from '../../../../combat/arm';
import { gunModel } from '../../../../combat/models';
import { GunTruck, type TruckSpec } from '../../../../combat/truck';
import { G, groups } from '../../../../core/physics';
import type { V3, Vehicle, VehicleAi } from '../../../../core/types';
import { sack, type Spot } from '../../../kit';
import type { Run } from '../../../run';
import type { Road } from '../../pieces/ask';
import { Rifle } from '../../rifle';
import { limp, type Van } from './chase';
import { CHASE, GOAL, LOST, MARK, NUDGE, RIDE, TEACH } from './words';
/** The way home on the bed of the potato truck: one drives, Jan stands behind the sacks and shoots at tyres. */
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  clamp = (v: number, l: number, h: number) => Math.max(l, Math.min(h, v)),
  wrap = (w: number) => Math.atan2(Math.sin(w), Math.cos(w));
/** Seen from the truck: the floor, how far behind its middle he stands, how far he can step aside, and the sacks before him. */
const FLOOR = 1.5,
  BACK = -2.25,
  WIDE = 0.75,
  WALL = -3.15,
  HIGH = 3;
type Body = Vehicle & { cols: RAPIER.Collider[]; model: { wheels: { pos: V3; front: boolean }[]; hl: number }; place(x: number, z: number, yaw: number): void };
type Me = { aboard: { p: V3; yaw: number; off?: () => void } | null; col: RAPIER.Collider };

export class Bed {
  /** metres to the left of the middle */ x = 0;
  readonly rifle: Rifle;
  private off: (() => void)[] = [];
  private last: number;
  private gone = false;
  constructor(
    private m: Run,
    readonly truck: Vehicle,
  ) {
    const g = m.g,
      t = truck as Body;
    this.last = t.yaw;
    this.rifle = new Rifle(g);
    /* the canvas is off, and what stops bullets is the bed, the sacks and the wall of the cab */ t.root.traverse((o) => {
      const q = (o as THREE.Mesh).geometry;
      if (!(o as THREE.InstancedMesh).isInstancedMesh || !q) return;
      q.computeBoundingBox();
      const l = q.boundingBox!;
      if (l.min.y > 1.6 && l.max.y > 3.35 && l.max.z - l.min.z > 4) {
        o.layers.mask = 0;
        this.off.push(() => {
          o.layers.mask = 1;
        });
      }
    });
    const top = t.cols[1];
    top.setEnabled(false);
    this.off.push(() => {
      if (top.isValid()) top.setEnabled(true);
    });
    for (const [y, z, hy, hz] of [
      [FLOOR + HIGH * 0.135, WALL, HIGH * 0.135, 0.3],
      [2.35, 1.5, 0.8, 0.1],
    ]) {
      const q = g.physics.world.createCollider(
        RAPIER.ColliderDesc.cuboid(1.15, hy, hz).setTranslation(0, y, z).setDensity(0).setCollisionGroups(groups(G.VEHICLE, 0xffff)),
        t.body,
      );
      g.physics.owners.set(q.handle, t);
      this.off.push(() => {
        g.physics.owners.delete(q.handle);
        if (q.isValid()) g.physics.world.removeCollider(q, false);
      });
    }
    for (let y = 0; y < HIGH; y++)
      for (let i = 0; i < 3 - (y % 2); i++) {
        const s = sack();
        s.position.set((i - 1 + (y % 2) * 0.5) * 0.76, 0.14 + y * 0.27, WALL + 1.4 + (y % 2) * 0.05);
        s.rotation.y = Math.PI / 2 + ((i * 5 + y * 3) % 4) * 0.05 - 0.07;
        t.cargo.add(s);
        this.off.push(() => s.removeFromParent());
      }
    for (let i = 0; i < 6; i++) {
      const s = sack();
      s.position.set(((i % 3) - 1) * 0.72, 0.14 + (i > 2 ? 0.27 : 0), 1.9 - (i > 2 ? 0.1 : 0));
      s.rotation.y = i * 0.07 - 0.15;
      t.cargo.add(s);
      this.off.push(() => s.removeFromParent());
    }
    g.engine.adopt(t.cargo);
  }
  at(o: V3, x = this.x) {
    this.truck.root.updateWorldMatrix(true, false);
    return this.truck.root.localToWorld(o.set(x, FLOOR, BACK));
  }
  /** The hero stands there, with the rifle. The view turns with the truck, and he steps from side to side. */
  carry() {
    const g = this.m.g,
      P = g.player,
      me = P as unknown as Me,
      bed = this,
      p = V(),
      C = P.camera;
    this.at(p);
    P.teleport(p.x, p.z, this.truck.yaw + Math.PI, p.y);
    me.col.setEnabled(false);
    C.yaw = this.truck.yaw + Math.PI;
    C.pitch = -0.08;
    let yaw = C.yaw;
    me.aboard = {
      get p() {
        return bed.at(p);
      },
      get yaw() {
        return yaw;
      },
      off: () => this.down(),
    } as Me['aboard'];
    this.rifle.take();
    this.m.each((dt) => {
      if (this.gone || !me.aboard) return;
      const d = wrap(this.truck.yaw - this.last);
      C.yaw += d;
      yaw += d;
      this.last = this.truck.yaw;
      yaw += wrap(C.yaw - yaw) * (1 - Math.exp(-12 * dt));
      if (g.player.crouching) combat(g).me.safe = Math.max(combat(g).me.safe, g.time + 0.2);
      if (!g.ui.blocking) this.x = clamp(this.x - Math.cos(C.yaw - this.truck.yaw) * g.input.move.x * 1.5 * dt, -WIDE, WIDE);
    }, true);
  }
  /** He has his feet on the ground again. */
  down() {
    const me = this.m.g.player as unknown as Me;
    if (!me.aboard) return;
    me.aboard = null;
    me.col.setEnabled(true);
    this.rifle.drop();
  }
  drop() {
    if (this.gone) return;
    this.down();
    this.gone = true;
    for (const f of this.off.splice(0)) f();
  }
}
/** Jan behind the sacks while the hero drives. He shoots when a pickup is near and the truck runs steadily. */
export class Mate {
  private h: Held | null = null;
  private yaw: number;
  /** 0..1 until his next good shot */ k = 0;
  private rest = 2;
  private near: Vehicle | null = null;
  private lean = 0;
  constructor(
    private m: Run,
    private bed: Bed,
    readonly n: Person,
  ) {
    const g = m.g;
    this.yaw = bed.truck.yaw + Math.PI;
    n.aboard = (p) => {
      bed.at(p);
      return this.yaw;
    };
    n.act = (r: Rig, dt: number) => this.pose(r, dt);
    void gunModel(g, 'enfield')
      .then((q) => {
        if (n.aboard) {
          this.h = new Held(GUNS.enfield, q, (s) => g.audio.play(s, { pos: n.position, vol: 0.8 }));
          g.engine.adopt(q.o);
          n.root.add(q.o);
        }
      })
      .catch((e) => console.error('rifle of', n.id, e));
  }
  private pose(r: Rig, dt: number) {
    const h = this.h;
    if (!h) return;
    h.up = !!this.near;
    if (this.near) {
      this.near.root.getWorldPosition(a).sub(this.n.position);
      const l = Math.hypot(a.x, a.z),
        w = wrap(Math.atan2(a.x, a.z) - this.n.yaw);
      h.dir.set(Math.sin(w), (a.y - 0.9) / l, Math.cos(w)).normalize();
    }
    h.step(dt);
    h.place(r, dt);
  }
  /** What he shoots at, if his shot was a good one. `steady`: 0..1. */
  update(dt: number, foes: Vehicle[], steady: number): Vehicle | null {
    const p = this.n.position,
      q = foes.filter((v) => v.position.distanceTo(p) < 46).sort((u, v) => u.position.distanceTo(p) - v.position.distanceTo(p))[0] ?? null;
    this.near = q;
    this.rest -= dt;
    this.lean = this.bed.truck.yaw;
    const to = q ? Math.atan2(q.position.x - p.x, q.position.z - p.z) : this.lean + Math.PI;
    this.yaw += wrap(to - this.yaw) * (1 - Math.exp(-6 * dt));
    this.k = q ? clamp(this.k + dt * (steady > 0.5 ? 0.17 : -0.3), 0, 1) : Math.max(0, this.k - dt * 0.2);
    if (!q || this.rest > 0 || !this.h || this.h.k < 0.9) return null;
    const good = this.k >= 1;
    if (!good && this.k < 0.35) return null;
    this.rest = 2.3;
    if (good) this.k = 0;
    this.fire(q, good);
    return good ? q : null;
  }
  private fire(v: Vehicle, good: boolean) {
    const g = this.m.g,
      w = combat(g),
      h = this.h!,
      m = h.mark('muzzle', V()),
      s = Math.random() < 0.5 ? 1 : -1;
    wheel(v, s, b);
    if (!good) b.add(c.set((Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.5, 0));
    const d = b.sub(m).normalize().clone();
    w.shoot({ from: m, dir: d, gun: { ...GUNS.enfield, damage: 6 }, by: w.me, mouth: m, skip: this.bed.truck.body });
    w.flash(m, d, GUNS.enfield, w.me);
    g.audio.play(GUNS.enfield.sound, { pos: m });
    h.fire();
    h.work('work', 0.9);
  }
  /** Off the truck, beside its back. */
  down() {
    const n = this.n;
    if (!n.aboard) return;
    n.aboard = null;
    n.act = null;
    Held.free(n.rig);
    this.h?.o.removeFromParent();
    this.h = null;
  }
}
const wheel = (v: Vehicle, side: number, o: V3) => {
  const w = (v as Body).model.wheels.find((q) => q.front && Math.sign(q.pos.x) === side)!;
  v.root.updateWorldMatrix(true, false);
  return v.root.localToWorld(o.copy(w.pos));
};
/** Where a bullet that flew from `from` and landed at `at` has met a pickup: a front tyre, the radiator, or something that does not stop it. */
export function met(v: Vehicle, from: V3, at: V3): 'tyre' | 'front' | 'body' | null {
  const t = v as Body;
  v.root.updateWorldMatrix(true, false);
  const p = v.root.worldToLocal(a.copy(from)),
    d = v.root.worldToLocal(b.copy(at));
  if (d.length() > 4.5) return null;
  d.sub(p).normalize();
  for (const w of t.model.wheels)
    if (w.front) {
      c.subVectors(w.pos, p);
      const k = c.dot(d);
      if (c.addScaledVector(d, -k).length() < 0.46) return 'tyre';
    }
  const k = (t.model.hl - 0.15 - p.z) / d.z,
    x = p.x + d.x * k,
    y = p.y + d.y * k;
  return k > 0 && Math.abs(x) < 0.62 && y > 0.5 && y < 1.12 ? 'front' : 'body';
}
/** A pickup with the heavy gun. The mission drives it. */
export function gunPickup(m: Run, i: number, at: Spot) {
  const spec: TruckSpec = { from: at, to: at, id: 'pick' + i, health: 900, name: MARK.pickup, gunner: { model: 'looter_a', look: 52 + i }, chase: true },
    t = new GunTruck(m, spec);
  (t.car as Body).place(at.x, at.z, at.yaw);
  t.still = true;
  return t;
}
interface Foe {
  t: GunTruck;
  v: Vehicle;
  ai: VehicleAi & { race: { grip: number; lane: number } };
  out: boolean;
  time: number;
  /** good hits until it stands */ need: number;
  rest: number;
  s?: number;
}
const Q = ['tyre', 'front'];
/** Until both pickups stand. One comes near and shoots, the other waits behind it; the last one hides behind the grey van and pulls out beside it. */
export async function shootout(m: Run, bed: Bed, road: Road, van: Van, foes: GunTruck[], end: number) {
  const g = m.g,
    car = bed.truck,
    war = combat(g),
    P = g.player,
    drive: VehicleAi = { mode: 'path', points: road.part(road.s(car.position), end - 300), speed: 24 };
  let at = road.s(car.position),
    t = 0,
    turn = 0,
    turnT = -5,
    bad = 0,
    low = -20,
    talk = 0;
  car.setAi(drive);
  drive.speed = 17;
  const list: Foe[] = foes.map((f) => {
    const ai = { mode: 'path' as const, points: road.part(road.s(f.car.position), end - 300), speed: 28, race: { grip: 1, lane: 0 } };
    f.car.setAi(ai);
    return { t: f, v: f.car, ai, out: false, time: 0, need: m.tries > 2 ? 2 : 3, rest: 0 };
  });
  const left = () => list.reduce((n, f) => n + (f.out ? 0 : f.need), 0),
    show = () => m.goal(...GOAL.shoot(left()), { left, way: false, nudge: NUDGE.shoot });
  show();
  m.near('hits', left, ['Both stopped']);
  m.chat([RIDE.why, RIDE.low]);
  m.teach('road-shoot', TEACH.shoot, { done: () => bed.rifle.shots > 0 });
  m.teach('road-sacks', TEACH.sacks, { when: () => list.some((f) => f.t.warn > 0), done: () => P.crouching });
  const change = (lull = 0) => {
    turnT = -lull;
    if (!list[1 - turn].out) turn = 1 - turn;
  };
  const stop = (f: Foe) => {
    f.out = true;
    f.time = 0;
    f.t.still = true;
    war.fighters.remove(f.t);
    g.ui.unmark(f.t.id);
    if (!f.t.fate || f.t.fate === 'gunner') limp(f.v, road);
    change(7);
    if (left()) {
      m.remark(CHASE.one);
      show();
    }
  };
  const deaf = m.on('combat:land', (e) => {
    if (e.by !== war.me) return;
    const from = g.camera.position;
    if (grey(van.v, e.at)) {
      if (++bad > 2) m.fail(...LOST.shot);
      else m.chat([RIDE.van]);
      return;
    }
    for (const f of list) {
      if (f.out) continue;
      const k = met(f.v, from, e.at);
      if (!k) continue;
      if (!Q.includes(k)) {
        if (t - low > 14) {
          low = t;
          m.warn(RIDE.lower);
        }
        return;
      }
      f.need--;
      g.audio.play(k === 'tyre' ? 'tyre_burst' : 'crash_light', { pos: f.v.position });
      f.v.body.applyTorqueImpulse({ x: 0, y: (Math.random() < 0.5 ? -1 : 1) * 1300, z: 0 }, true);
      if (k === 'front') (f.v as { health: number }).health = 150;
      if (f.need <= 0) return stop(f);
      f.rest = 6;
      change(3);
      if (++talk < 3) m.remark(k === 'tyre' ? CHASE.tyre : RIDE.front);
      return show();
    }
  });
  await m.until((dt) => {
    t += dt;
    turnT += dt;
    at = road.s(car.position, at);
    const own = Math.abs(car.speed),
      last = list.filter((f) => !f.out).length === 1;
    van.update(dt, car, at, last ? 31 : 64);
    if (bed.rifle.spare < 5) bed.rifle.fill();
    if (turnT > 14) {
      if (last) turnT = -5;
      change();
    }
    list.forEach((f, i) => {
      f.time += dt;
      f.rest -= dt;
      if (!f.out && f.t.fate) stop(f);
      if (f.out) return;
      f.s = road.s(f.v.position, f.s);
      const mine = i === turn && f.rest <= 0 && turnT > 0,
        d = f.s - at,
        want = mine ? 19 : last ? 46 : f.rest > 0 ? 50 : 38;
      /* on the left lane, where nobody drives before it: behind the truck it would keep its distance */ const by = last && Math.abs(f.s - van.s) < 11;
      f.ai.race.lane = mine || by ? -3.2 : 0;
      f.ai.speed = clamp(own + (d - want) * 0.32, 5, 27);
      f.t.still = g.ui.titled || !mine || d > 36;
      f.t.learn(P.position);
    });
    if (at < end) m.fail(...LOST.gone);
    return left() === 0;
  });
  deaf();
  m.did();
  m.warn(RIDE.both);
}
/** Has a bullet hit the van with the prisoners? */
const grey = (v: Vehicle, at: V3) => {
  v.root.updateWorldMatrix(true, false);
  v.root.worldToLocal(c.copy(at));
  return Math.abs(c.x) < 1.15 && Math.abs(c.z) < (v as Body).model.hl + 0.2 && c.y > 0 && c.y < 2.7;
};
/** The truck slows down before the van, and one shot over its roof is enough. */
export async function overVan(m: Run, bed: Bed, road: Road, van: Van, end: number) {
  const g = m.g,
    car = bed.truck,
    war = combat(g);
  let at = road.s(car.position),
    bad = 0,
    done = false,
    speed = Math.max(9, Math.abs(car.speed)),
    gap = 99;
  const drive: VehicleAi = { mode: 'path', points: road.part(at, end), speed: 24 };
  car.setAi(drive);
  drive.speed = speed;
  m.goal(...GOAL.over, { way: false, nudge: NUDGE.over, left: () => (done ? 0 : 1) });
  m.mark('grey', () => van.v.position, 'objective', MARK.grey);
  const deaf = m.on('combat:land', (e) => {
    if (e.by !== war.me || done) return;
    if (grey(van.v, e.at)) {
      if (++bad > 1) m.fail(...LOST.shot);
      else m.chat([RIDE.van]);
    } else if (gap < 24 && Math.abs(van.v.speed) < 3) done = true;
  });
  await m.until((dt) => {
    at = road.s(car.position, at);
    van.update(dt, car, at, 15);
    gap = van.s - at;
    if (gap < 46) speed = Math.max(0, speed - 3.2 * dt);
    drive.speed = speed;
    van.most((gap - 14.5) * 0.6);
    return done;
  });
  deaf();
  g.ui.hush();
  await m.wait(0.5);
  car.setAi({ mode: 'park' });
  van.v.setAi({ mode: 'park' });
  g.ui.unmark('grey');
  m.did();
}
