import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Game, Vehicle, VehicleAi } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Road } from '../../pieces/ask';
import { mount } from '../../props';
import { THEM } from '../../words';
import { Nails } from './dust';
import { CHASE, GOAL, LOST, MARK, METER, NUDGE, TEACH } from './words';
/** The way home: two gun pickups on his heels and the grey van with the prisoners behind them. */
type Driven = Vehicle & { ctl: { steer: number }; brain: { slot: [number, number] | null } | null; dust: number };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), gap = (a: Vehicle, b: Vehicle) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
/** A pickup of the Dark Army: a gun on its bed and a man behind it. */
export function pickup(m: Run, i: number, at: Parameters<Run['car']>[2]) {
  const g = m.g, v = m.car('pick' + i, 'hilux', at, { color: i ? 0x6a6250 : 0x5d5646, locked: true, health: 260 }) as Driven; v.dust = 0.5; const gun = mount(); v.cargo.add(gun); g.engine.adopt(gun);
  const n = m.person('gunner' + i, 'looter_a', THEM.one, { x: v.position.x, z: v.position.z, y: v.position.y, yaw: v.yaw }, { look: 52 + i }) as unknown as Person, c = v.position.clone(); n.aboard = (p) => { gun.getWorldPosition(c); p.set(c.x - Math.sin(v.yaw) * 0.62, c.y + 0.03, c.z - Math.cos(v.yaw) * 0.62); return v.yaw; };
  n.act = (r: Rig) => { for (let k = 0; k < 2; k++) { const o = r.palms[k], s = k ? -1 : 1; o.p.set(s * 0.13, 1.16, 0.3); o.f.set(-s * 0.2, 0.35, 0.92).normalize(); o.n.set(-s * 0.9, 0, 0.3).normalize(); o.dir = 1; o.grip = 0.85; o.w = 1; } r.bend = 0.12; }; return v;
}
/** The grey van. Three people sit in the back of it. */
export function greyVan(m: Run, at: Parameters<Run['car']>[2]) { const v = m.car('grey', 'van', at, { color: 0x6f7274, locked: true, health: 900 }) as Driven; v.dust = 0.6; return v; }
interface Hunt { v: Driven; ai: VehicleAi; out: boolean; ram: number; t: number; /** close enough to drive straight at him */ near: boolean }
/** Drives the van home on the same road, near him but not too near. */
export class Van {
  private ai: VehicleAi; s: number; constructor(private m: Run, readonly v: Driven, private road: Road, to: number) { this.s = road.s(v.position); this.ai = { mode: 'path', points: road.part(this.s, to), speed: 25 }; v.setAi(this.ai); this.ai.speed = 0; }
  /** `lead`: metres that it stays behind him; null: at its own pace. */
  update(car: Vehicle, at: number, lead: number | null) { this.s = this.road.s(this.v.position, this.s); this.ai.speed = lead === null ? 13.5 : clamp(Math.abs(car.speed) + (this.s - at - lead) * 0.16, 0, 25); }
}
/** Until both pickups stand. Stands in for the shooting: the second half puts the guns of src/combat here and keeps the rest. */
export async function fight(m: Run, car: Vehicle, road: Road, van: Van, end: number) {
  const g = m.g, nails = new Nails(g); let at = road.s(car.position), t = 0, cool = 0, grab = 0, last = 0, hinted = -99; m.after(() => { nails.drop(); g.ui.meter(null); }, true);
  const hunts: Hunt[] = [0, 1].map((i) => { const v = m.cars.get('pick' + i) as Driven, ahead = car.position.clone(), h: Hunt = { v, out: false, ram: 9 + i * 5, t: 0, near: false, /* from far off they aim at a place beyond him: a driver slows down before the end of his way, and would never catch up */ ai: { mode: 'chase', target: () => { if (h.near) return car.position; const q = road.at(at - 120); return ahead.set(q.x, car.position.y, q.z); }, speed: 28 } }; g.ui.mark({ id: 'pick' + i, pos: () => v.position, kind: 'enemy', label: MARK.pickup }); m.after(() => g.ui.unmark('pick' + i), true); return h; });
  const left = () => hunts.filter((h) => !h.out).length, show = () => m.goal(...GOAL.pickups(left()), { left, way: false, nudge: NUDGE.nails }); show(); m.chat([CHASE.why, CHASE.nails]);
  m.teach('road-nails', TEACH.nails, { when: () => cool <= 0 && hunts.some((h) => !h.out && behind(h.v) > 0 && behind(h.v) < 17), done: () => last > 0 });
  /** metres behind his bumper, below zero beside or before him */ const behind = (v: Vehicle) => { const dx = car.position.x - v.position.x, dz = car.position.z - v.position.z, a = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw), b = Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)); return b < 5 ? a - 4.4 : -1; };
  const out = (h: Hunt) => { h.out = true; h.t = 0; const s = road.s(h.v.position), p = h.v.position; g.audio.play('tyre_burst', { pos: p }); g.audio.play('skid_asphalt', { pos: p, vol: 0.8 }); g.player.camera.shake(0.06, 0.2); h.v.body.applyTorqueImpulse({ x: 0, y: (Math.random() < 0.5 ? -1 : 1) * 1500, z: 0 }, true); const e = road.at(s - 34, -3), f = road.at(s - 20, -2.2); h.v.setAi({ mode: 'path', points: [[p.x, p.z], [f.x, f.z], [e.x, e.z]], speed: 6 }); g.ui.unmark('pick' + hunts.indexOf(h)); if (left()) { m.chat([CHASE.one]); show(); } };
  hunts.forEach((h) => h.v.setAi(h.ai)); await m.until((dt) => {
    t += dt; cool -= dt; at = road.s(car.position, at); nails.update(dt); van.update(car, at, 62);
    if (g.input.pressed('KeyQ') && cool <= 0 && g.player.vehicle === car && !g.ui.blocking) { cool = 2.6; last = t; const near = hunts.some((h) => !h.out && behind(h.v) > -1 && behind(h.v) < 24), back = car.position.clone(); back.x -= Math.sin(car.yaw) * 3.4; back.z -= Math.cos(car.yaw) * 3.4; nails.throw(back, car.yaw); g.audio.play('coins', { pos: back, vol: 1 }); if (!near) { if (gap(van.v, car) < 40) { m.fail(...LOST.people); return false; } if (t - hinted > 9) { hinted = t; m.remark(CHASE.far); } } }
    let close = false; hunts.forEach((h, i) => {
      h.t += dt; if (h.out) { if (h.t > 5 && h.t < 5.2) h.v.setAi({ mode: 'park' }); return; } if (h.v.dead || nails.under(h.v)) return out(h); const d = gap(h.v, car); h.near = d < (h.near ? 46 : 32); if (d < 15 && Math.abs(car.speed) < 2.5) close = true;
      /* one behind the other, close behind him; now and then one of them pushes */ h.ram -= dt; if (h.ram < -2.4) h.ram = (m.tries > 1 ? 20 : 12) + i * 4; const b = h.v.brain, first = hunts[0].out || i === 0; if (b) b.slot = h.ram < 0 && t > 8 ? null : [i ? 1.2 : -0.6, first ? -12 : -21]; h.ai.speed = d > 90 ? 34 : clamp(Math.abs(car.speed) + 7, 9, 28);
    });
    grab = close ? grab + dt : Math.max(0, grab - dt * 3); if (grab > 2.5) g.ui.meter(METER.grab, 12 - grab, 9.5); else g.ui.meter(null); if (grab > 12) m.fail(...LOST.held); if (at < end) m.fail(...LOST.gone); return left() === 0;
  }); m.did(); g.ui.meter(null); m.chat([CHASE.both]);
}
/** Until the van stands behind him. */
export async function block(m: Run, car: Vehicle, road: Road, van: Van, end: number) {
  let at = road.s(car.position), held = 0, t = 0; m.goal(...GOAL.van, { way: false, nudge: NUDGE.van, left: () => Math.round(gap(van.v, car) / 25) }); m.mark('grey', () => van.v.position, 'objective', MARK.grey);
  await m.until((dt) => { t += dt; at = road.s(car.position, at); van.update(car, at, t < 3 ? 40 : null); const d = gap(van.v, car), front = van.s - at; /* it stands because he stands before it */ held = d < 17 && front > 2 && Math.abs(van.v.speed) < 1.4 && Math.abs(car.speed) < 2.5 ? held + dt : 0; if (d > 380 || van.s < end) m.fail(...LOST.gone); return held > 0.7; });
  van.v.setAi({ mode: 'park' }); m.g.ui.unmark('grey'); m.did();
}
export const parked = (g: Game, v: Vehicle) => { v.setAi(null); g.audio.play('van_open', { pos: v.position }); };
