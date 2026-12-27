import * as THREE from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { Game, Npc, Vehicle, VehicleKind } from '../core/types';
import type { Rig } from './rig';

/** What the player and the NPCs need from each other beyond the public contract. */
export interface FighterNpc extends Npc {
  rig: Rig | null;
  struck(
    dmg: number,
    from: THREE.Vector3,
    heavy: boolean,
    crime?: boolean,
    /** how it lands: a kick in the belly, or a fist that turns the head (1 to his left, -1 to his right) */ by?: 'kick' | 1 | -1,
  ): void;
  ambient: boolean;
  /** lies on the ground */ readonly floored: boolean;
  stagger(secs: number): void;
  /** one of a crowd so close that the hero may pass through him */ yields?: boolean;
}
export const shared: {
  /** An NPC blow landing on the player. */
  receive: ((n: number, from: THREE.Vector3, heavy: boolean) => 'hit' | 'block' | 'parry' | 'miss') | null;
  nudge: ((n: Npc, dx: number, dz: number) => void) | null;
  /** The hero sounds a horn. */
  horn: ((v: Vehicle) => void) | null;
  /** The player is busy with an activity: no street greetings. */
  engaged: boolean;
  /** Name on the line now being spoken. */
  says: string;
  /** A written line is on the screen, or another waits behind it. */
  lines: boolean;
} = { receive: null, nudge: null, horn: null, engaged: false, says: '', lines: false };

const HALF: Record<VehicleKind, [number, number]> = {
  corolla: [2.25, 0.88],
  taxi: [2.25, 0.88],
  hilux: [2.6, 0.95],
  police: [2.6, 0.95],
  van: [2.4, 0.92],
  truck: [4, 1.25],
  motorbike: [1, 0.36],
  zarang: [1.6, 0.62],
};
export const vehicles = (g: Game): Vehicle[] => (Array.isArray(g.vehicles?.list) ? g.vehicles.list : []);
/** Where a point sits in a vehicle's frame: along the nose and to its left. */
export function rel(v: Vehicle, x: number, z: number) {
  const dx = x - v.position.x,
    dz = z - v.position.z,
    s = Math.sin(v.yaw),
    c = Math.cos(v.yaw);
  const [hl, hw] = HALF[v.kind] ?? [2.2, 0.9];
  return { f: dx * s + dz * c, l: dx * c - dz * s, hl, hw };
}
type Body = Vehicle & { model?: { hl: number; hw: number }; cols?: Collider[]; kin?: boolean };
/** Half its length and half its width, as it is built. */
export const halves = (v: Vehicle) => {
  const m = (v as Body).model;
  return m ? ([m.hl, m.hw] as const) : (HALF[v.kind] ?? ([2.2, 0.9] as const));
};
const _s = { x: 0, z: 0 };
/** A rolling car does not go through somebody on foot: it takes him along and lets him off at the nearer side. Gives the step he has to make now; `by` gets the pieces of those cars, which then do not hold him. */
export function shoved(g: Game, p: THREE.Vector3, r: number, dt: number, by: Set<number>) {
  by.clear();
  _s.x = _s.z = 0;
  for (const v of vehicles(g) as Body[]) {
    const ax = p.x - v.position.x,
      az = p.z - v.position.z,
      t = ax * ax + az * az > 60 ? null : v.body.translation();
    /* with his feet higher up he stands on it */ if (!t || p.y > t.y + 0.45 || p.y < t.y - 1.9) continue;
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      l = v.kin ? null : v.body.linvel(),
      vx = l ? l.x : s * v.speed,
      vz = l ? l.z : c * v.speed,
      V = Math.hypot(vx, vz);
    if (V < 0.05) continue;
    const [hl, hw] = halves(v),
      dx = p.x - t.x - vx * dt,
      dz = p.z - t.z - vz * dt,
      f = dx * s + dz * c,
      q = dx * c - dz * s,
      a = Math.abs(f) - hl,
      b = Math.abs(q) - hw,
      /* a fast one hits him first: vehicles/index.ts, people() */ room = V > 3 ? r - 0.12 : r + 0.02,
      sf = Math.sign(f) || 1,
      sq = Math.sign(q) || 1;
    let mf = 0,
      mq = 0;
    if (a > 0 && b > 0) {
      const d = Math.hypot(a, b);
      if (d >= room) continue;
      mf = (sf * a * (room - d)) / (d || 1);
      mq = (sq * b * (room - d)) / (d || 1);
    } else if (Math.max(a, b) >= room) continue;
    else if (a > b) {
      mf = sf * (room - a);
      mq = sq * V * dt * 0.5;
    } else mq = sq * (room - b);
    const k = Math.min(1, (0.15 + V * dt) / Math.hypot(mf, mq));
    _s.x += (mf * s + mq * c) * k;
    _s.z += (mf * c - mq * s) * k;
    for (const o of v.cols ?? []) by.add(o.handle);
  }
  return by.size ? _s : null;
}
const lv = new THREE.Vector3();
export function velOf(v: Vehicle) {
  try {
    const l = v.body.linvel();
    return lv.set(l.x, l.y, l.z);
  } catch {
    return lv.set(Math.sin(v.yaw) * v.speed, 0, Math.cos(v.yaw) * v.speed);
  }
}
/** Vehicle whose body overlaps the point while moving fast enough to hurt. */
export function runOver(g: Game, p: THREE.Vector3, r: number, min: number): Vehicle | null {
  for (const v of vehicles(g)) {
    if (Math.abs(v.speed) < min || Math.abs(v.position.y - p.y) > 2.2) continue;
    const dx = v.position.x - p.x,
      dz = v.position.z - p.z;
    if (dx * dx + dz * dz > 30) continue;
    const q = rel(v, p.x, p.z);
    if (Math.abs(q.f) < q.hl + r && Math.abs(q.l) < q.hw + r) return v;
  }
  return null;
}
/** The moving vehicle whose centre is at this point: blows from cars come with their position as origin. */
export function carAt(g: Game, from: THREE.Vector3) {
  for (const v of vehicles(g)) if (Math.abs(v.speed) > 2 && v.position.distanceToSquared(from) < 0.3) return v;
  return null;
}
const best = new Map<unknown, Map<string, number>>();
/** Seconds into a clip where the striking hand or foot arrives: the first moment when it is as good as stretched out. */
export function strikeTime(rig: Rig, name: string) {
  let m = best.get(rig.lib);
  if (!m) best.set(rig.lib, (m = new Map()));
  const had = m.get(name);
  if (had !== undefined) return had;
  const c = rig.lib.get(name),
    v = new THREE.Vector3(),
    z: number[] = [];
  const keys = (name === 'kick' ? ['L_Foot', 'R_Foot'] : name === 'punch_l' ? ['L_Hand'] : ['R_Hand']) as ('L_Foot' | 'R_Foot' | 'L_Hand' | 'R_Hand')[];
  for (let f = 0; f < c.n; f++) {
    rig.poseAt(c, f / 30);
    z.push(Math.max(...keys.map((k) => rig.local(k, v).z)));
  }
  const most = Math.max(...z),
    t = z.findIndex((q) => q > most - 0.03) / 30;
  m.set(name, t);
  return t;
}
/** How far from the middle of the other man somebody stands when his fist or his foot lands. */
export const standOff = (clip: string) => (clip === 'kick' ? 1.1 : 0.84);
const _h = new THREE.Vector3();
/** Where the wrist goes so that the knuckles touch the face of that man, in the world; (x, z) is the direction of the blow. */
export function chin(r: Rig, x: number, z: number, out: THREE.Vector3) {
  r.bone('Head', _h);
  return out.set(_h.x - x * 0.2, _h.y + 0.035, _h.z - z * 0.2);
}
/** A body that has met the ground comes to rest: the legs do not bounce as in the clip. */
export const settle = (r: Rig | null) => {
  if (r) void r.play('knockdown', { hold: true, from: r.lib.get('knockdown').dur - 0.02, speed: 1, fade: 0.22 });
};
