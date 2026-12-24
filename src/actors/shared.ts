import * as THREE from 'three';
import type { Game, Npc, Vehicle, VehicleKind } from '../core/types';
import type { Rig } from './rig';

/** What the player and the NPCs need from each other beyond the public contract. */
export interface FighterNpc extends Npc { rig: Rig | null; struck(dmg: number, from: THREE.Vector3, heavy: boolean, crime?: boolean): void; ambient: boolean; stagger(secs: number): void }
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
} = { receive: null, nudge: null, horn: null, engaged: false, says: '' };

const HALF: Record<VehicleKind, [number, number]> = { corolla: [2.25, 0.88], taxi: [2.25, 0.88], hilux: [2.6, 0.95], police: [2.6, 0.95], van: [2.4, 0.92], truck: [4, 1.25], motorbike: [1, 0.36], zarang: [1.6, 0.62] };
export const vehicles = (g: Game): Vehicle[] => (Array.isArray(g.vehicles?.list) ? g.vehicles.list : []);
/** Where a point sits in a vehicle's frame: along the nose and to its left. */
export function rel(v: Vehicle, x: number, z: number) { const dx = x - v.position.x, dz = z - v.position.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw); const [hl, hw] = HALF[v.kind] ?? [2.2, 0.9]; return { f: dx * s + dz * c, l: dx * c - dz * s, hl, hw }; }
const lv = new THREE.Vector3();
export function velOf(v: Vehicle) { try { const l = v.body.linvel(); return lv.set(l.x, l.y, l.z); } catch { return lv.set(Math.sin(v.yaw) * v.speed, 0, Math.cos(v.yaw) * v.speed); } }
/** Vehicle whose body overlaps the point while moving fast enough to hurt. */
export function runOver(g: Game, p: THREE.Vector3, r: number, min: number): Vehicle | null {
  for (const v of vehicles(g)) { if (Math.abs(v.speed) < min || Math.abs(v.position.y - p.y) > 2.2) continue; const dx = v.position.x - p.x, dz = v.position.z - p.z; if (dx * dx + dz * dz > 30) continue; const q = rel(v, p.x, p.z); if (Math.abs(q.f) < q.hl + r && Math.abs(q.l) < q.hw + r) return v; } return null;
}
/** The moving vehicle whose centre is at this point: blows from cars come with their position as origin. */
export function carAt(g: Game, from: THREE.Vector3) { for (const v of vehicles(g)) if (Math.abs(v.speed) > 2 && v.position.distanceToSquared(from) < 0.3) return v; return null; }
const best = new Map<unknown, Map<string, number>>();
/** Seconds into a clip where the striking hand or foot reaches furthest. */
export function strikeTime(rig: Rig, name: string) {
  let m = best.get(rig.lib); if (!m) best.set(rig.lib, (m = new Map())); let t = m.get(name); if (t !== undefined) return t; const c = rig.lib.get(name); let bz = -1e9; t = c.dur * 0.4; const v = new THREE.Vector3(); const keys = (name === 'kick' ? ['L_Foot', 'R_Foot'] : name === 'punch_l' ? ['L_Hand'] : ['R_Hand']) as ('L_Foot' | 'R_Foot' | 'L_Hand' | 'R_Hand')[];
  for (let f = 0; f < c.n; f++) { rig.poseAt(c, f / 30); for (const k of keys) { const z = rig.local(k, v).z; if (z > bz) { bz = z; t = f / 30; } } } m.set(name, t); return t;
}
