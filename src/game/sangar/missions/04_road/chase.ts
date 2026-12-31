import { combat } from '../../../../combat';
import type { Game, Vehicle, VehicleAi } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Road } from '../../pieces/ask';
import { Nails } from './dust';
import type { GunTruck } from '../../../../combat/truck';
import type { Mate } from './ride';
import { CHASE, GOAL, LOST, MARK, METER, NUDGE, RIDE, TEACH } from './words';
/** The way home: two gun pickups on his heels and the grey van with the prisoners behind them. */
type Driven = Vehicle & {
  place(x: number, z: number, yaw: number): void;
  ctl: { steer: number };
  brain: { slot: [number, number] | null } | null;
  dust: number;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  gap = (a: Vehicle, b: Vehicle) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
/** The grey van. Three people sit in the back of it. */
export function greyVan(m: Run, at: Parameters<Run['car']>[2]) {
  const v = m.car('grey', 'van', at, { color: 0x6f7274, locked: true, health: 900 }) as Driven;
  v.dust = 0.6;
  return v;
}
interface Hunt {
  v: Driven;
  ai: VehicleAi;
  out: boolean;
  t: number;
  /** tyres still to burst */ tyres: number;
  /** seconds that it stays back */ rest: number;
  /** seconds that the grey van has been in its way */ behind: number;
  s?: number;
  /** close enough to drive straight at him */ near: boolean;
}
/** Drives the van home on the same road, near him but not too near. */
export class Van {
  private ai: VehicleAi;
  s: number;
  private still = 0;
  constructor(
    private m: Run,
    readonly v: Driven,
    private road: Road,
    to: number,
  ) {
    this.s = road.s(v.position);
    this.ai = { mode: 'path', points: road.part(this.s, to), speed: 25 };
    v.setAi(this.ai);
    this.ai.speed = 0;
  }
  /** Not faster than this now. */
  most(v: number) {
    this.ai.speed = Math.min(this.ai.speed ?? 0, Math.max(0, v));
  }
  /** `lead`: metres that it stays behind him; null: at its own pace. */
  update(dt: number, car: Vehicle, at: number, lead: number | null) {
    this.s = this.road.s(this.v.position, this.s);
    this.ai.speed = lead === null ? 13.5 : clamp(Math.abs(car.speed) + (this.s - at - lead) * 0.16, 0, 25);
    /* something in its way that nobody sees: on behind it */ this.still =
      this.ai.speed > 4 && Math.abs(this.v.speed) < 0.7 && gap(this.v, car) > 45 ? this.still + dt : 0;
    if (this.still > 2.5) {
      this.still = 0;
      const q = this.road.at(this.s - 24, -2, true);
      this.v.place(q.x, q.z, q.yaw);
    }
  }
}
/** Out of his sight it stands beside the road, or the van would wait behind it. */
export function aside(v: Vehicle, road: Road) {
  v.setAi({ mode: 'park' });
  const q = road.at(road.s(v.position), -6.5, true);
  (v as Driven).place(q.x, q.z, q.yaw + 0.3);
}
/** It rolls out beside the road. */
export function limp(v: Vehicle, road: Road) {
  const p = v.position,
    s = road.s(p),
    e = road.at(s - 48, -6.5),
    f = road.at(s - 30, -4.5);
  v.body.applyTorqueImpulse({ x: 0, y: (Math.random() < 0.5 ? -1 : 1) * 1500, z: 0 }, true);
  v.setAi({
    mode: 'path',
    points: [
      [p.x, p.z],
      [f.x, f.z],
      [e.x, e.z],
    ],
    speed: 10,
  });
}
/** The hero drives, his friend shoots from the bed: until both pickups stand. */
export async function fight(m: Run, car: Vehicle, road: Road, van: Van, end: number, guns: GunTruck[], mate: Mate) {
  const g = m.g,
    nails = new Nails(g);
  let at = road.s(car.position),
    t = 0,
    cool = 0,
    grab = 0,
    last = 0,
    hinted = -99,
    turn = 0,
    turnT = 0,
    yaw0 = car.yaw,
    steady = 0;
  m.after(() => {
    nails.drop();
    g.ui.meter(null);
  }, true);
  const hunts: Hunt[] = [0, 1].map((i) => {
    const v = m.cars.get('pick' + i) as Driven,
      ahead = car.position.clone(),
      h: Hunt = {
        v,
        out: false,
        t: 0,
        tyres: m.tries > 2 ? 2 : 3,
        rest: 0,
        behind: 0,
        near: false,
        /* from far off they aim at a place beyond him: a driver slows down before the end of his way, and would never catch up */ ai: {
          mode: 'chase',
          target: () => {
            if (h.near) return car.position;
            const q = road.at(at - 120);
            return ahead.set(q.x, car.position.y, q.z);
          },
          speed: 28,
        },
      };
    g.ui.mark({ id: 'pick' + i, pos: () => v.position, kind: 'enemy', label: MARK.pickup });
    m.after(() => g.ui.unmark('pick' + i), true);
    return h;
  });
  const left = () => hunts.reduce((a, h) => a + (h.out ? 0 : h.tyres), 0),
    show = () => m.goal(...GOAL.pickups(left()), { left, way: false, nudge: NUDGE.nails });
  show();
  m.near('hits', left, ['Both stopped']);
  m.warn(CHASE.nails);
  m.chat([RIDE.calm]);
  m.teach('road-nails', TEACH.nails, { when: () => cool <= 0 && hunts.some((h) => !h.out && behind(h.v) > 0 && behind(h.v) < 17), done: () => last > 0 });
  /** metres behind his bumper, below zero beside or before him */ const behind = (v: Vehicle) => {
    const dx = car.position.x - v.position.x,
      dz = car.position.z - v.position.z,
      a = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw),
      b = Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw));
    return b < 5 ? a - 6.2 : -1;
  };
  /** One of them comes to his bumper, the other waits further back. After a while, or after a hit, they change places. */
  const change = (lull = 0) => {
    turnT = -lull;
    if (!hunts[1 - turn].out) turn = 1 - turn;
  };
  const hit = (h: Hunt, all = false) => {
    const p = h.v.position;
    g.audio.play('tyre_burst', { pos: p });
    g.audio.play('skid_asphalt', { pos: p, vol: 0.8 });
    g.player.camera.shake(0.06, 0.2);
    change(12);
    if (!all && --h.tyres > 0) {
      h.rest = 8;
      m.remark(CHASE.tyre);
      return show();
    }
    h.out = true;
    h.t = 0;
    const gun = guns[hunts.indexOf(h)];
    gun.still = true;
    combat(g).fighters.remove(gun);
    if (gun.fate !== 'burnt') limp(h.v, road);
    g.ui.unmark('pick' + hunts.indexOf(h));
    if (left()) {
      m.remark(CHASE.one);
      show();
    }
  };
  hunts.forEach((h) => h.v.setAi(h.ai));
  await m.until((dt) => {
    t += dt;
    cool -= dt;
    at = road.s(car.position, at);
    nails.update(dt);
    van.update(dt, car, at, Math.max(66, ...hunts.map((h) => (h.out ? 0 : gap(h.v, car) + 20))));
    if (g.input.pressed('KeyQ') && cool <= 0 && g.player.vehicle === car && !g.ui.blocking) {
      cool = 4;
      last = t;
      const near = hunts.some((h) => !h.out && behind(h.v) > -1 && behind(h.v) < 24),
        back = car.position.clone();
      back.x -= Math.sin(car.yaw) * 4.4;
      back.z -= Math.cos(car.yaw) * 4.4;
      nails.throw(back, car.yaw);
      g.audio.play('coins', { pos: back, vol: 1 });
      if (!near) {
        if (gap(van.v, car) < 40) {
          m.fail(...LOST.people);
          return false;
        }
        if (t - hinted > 9) {
          hinted = t;
          m.remark(CHASE.far);
        }
      }
    }
    let close = false;
    turnT += dt;
    const push = turnT > 7 && m.tries < 2,
      own = Math.abs(car.speed);
    if (turnT > (push ? 9.5 : 11)) change();
    hunts.forEach((h, i) => {
      h.t += dt;
      h.rest -= dt;
      if (h.out) {
        if (h.t < 90 && h.t > 7 && gap(h.v, car) > 60) {
          h.t = 99;
          aside(h.v, road);
        }
        return;
      }
      if (h.v.dead || guns[i].fate) return hit(h, true);
      const d = gap(h.v, car),
        mine = i === turn && h.rest <= 0 && turnT > 0;
      if (h.rest <= 0 && nails.burst(h.v)) return hit(h);
      h.near = d < (h.near ? 46 : 32);
      if (d < 15 && own < 2.5) close = true;
      const hs = road.s(h.v.position, h.s);
      h.s = hs;
      h.behind = d > 56 && hs > van.s - 3 ? h.behind + dt : 0;
      if (h.behind > 2.5) {
        h.behind = 0;
        const q = road.at(van.s - 17, -2, true);
        h.v.place(q.x, q.z, q.yaw);
      }
      const G = guns[i];
      G.learn(g.player.position);
      G.still = g.ui.titled || !mine || d > 55;
      const b = h.v.brain;
      if (b) b.slot = mine ? (push ? null : [0.4 - i * 0.8, -11]) : [i ? 1.6 : -1.6, -31];
      h.ai.speed = h.rest > 0 ? clamp(own - 3.5, 8, 28) : d > 90 ? 34 : clamp(own + 7, 9, 28);
    });
    const w = car.yaw - yaw0;
    yaw0 = car.yaw;
    const swing = (Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) / Math.max(dt, 1e-3)) * own;
    steady += ((swing < 2.2 && own > 5 ? 1 : 0) - steady) * Math.min(1, dt * 3);
    const won = mate.update(
        dt,
        hunts.filter((h) => !h.out && h.rest <= 0).map((h) => h.v),
        steady,
      ),
      h = hunts.find((q) => q.v === won);
    if (h) {
      m.remark(RIDE.hit);
      hit(h);
    }
    grab = close ? grab + dt : Math.max(0, grab - dt * 3);
    if (grab > 2.5) g.ui.meter(METER.grab, 12 - grab, 9.5);
    else g.ui.meter(METER.aim, mate.k);
    if (grab > 12) m.fail(...LOST.held);
    if (at < end) m.fail(...LOST.gone);
    return left() === 0;
  });
  m.did();
  g.ui.meter(null);
  m.warn(CHASE.both);
}
/** Until the van stands behind him. */
export async function block(m: Run, car: Vehicle, road: Road, van: Van, end: number) {
  let at = road.s(car.position),
    held = 0,
    t = 0;
  m.goal(...GOAL.van, { way: false, nudge: NUDGE.van, left: () => Math.round(gap(van.v, car) / 25) });
  m.mark('grey', () => van.v.position, 'objective', MARK.grey);
  await m.until((dt) => {
    t += dt;
    at = road.s(car.position, at);
    van.update(dt, car, at, t < 3 ? 40 : null);
    /* the truck is heavy: once past it, the van goes slowly enough to be caught */ if (van.s < at) van.most(9);
    const d = gap(van.v, car),
      front = van.s - at;
    /* he is on its lane before it, or stops the heavy truck beside it: it brakes, and does not drive round him */ const w = van.v,
      dx = car.position.x - w.position.x,
      dz = car.position.z - w.position.z,
      on = dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw),
      off = Math.abs(dx * Math.cos(w.yaw) - dz * Math.sin(w.yaw));
    if (on > 0 && on < 36 && (off < 3 || Math.abs(car.speed) < 8)) van.most((on - 10) * 0.5);
    /* it stands because he stands before it */ held = d < 17 && front > 2 && Math.abs(van.v.speed) < 1.4 && Math.abs(car.speed) < 2.5 ? held + dt : 0;
    if (d > 380 || van.s < end) m.fail(...LOST.gone);
    return held > 0.7;
  });
  van.v.setAi({ mode: 'park' });
  m.g.ui.unmark('grey');
  m.did();
}
export const parked = (g: Game, v: Vehicle) => {
  v.setAi(null);
  g.audio.play('van_open', { pos: v.position });
};
