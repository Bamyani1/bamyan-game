import * as THREE from 'three';
import type { Game, V3, Vehicle } from '../../../core/types';
import type { Person } from '../../../actors/person';
import type { KeyBone } from '../../../actors/rig';
import { freeSpot } from '../../kit';
type Body = Vehicle & { model?: { hw: number }; spec?: { seat: [number, number, number] } };
type Legs = { solve(a: number, b: number, c: number, t: THREE.Vector3, knee?: boolean): void; write(): void };
/** Seats of the van besides the driver's: across, and behind the driver's. One beside him, two rows of two. */
export const SEATS: [number, number][] = [[0.38, 0], [-0.4, -1], [0.4, -1], [-0.4, -1.85], [0.4, -1.85]];
/** The figures are a little lower than life so that nobody's hair comes through the roof (as in vehicles/riders.ts). */
const TALL = 0.93, FLOOR = 0.3;
/** Beside the sliding door. */
export function door(c: Vehicle, out: V3): V3 { const k = ((c as Body).model?.hw ?? 0.85) + 0.55, b = -0.3; return out.set(c.position.x - Math.cos(c.yaw) * k + Math.sin(c.yaw) * b, c.position.y, c.position.z + Math.sin(c.yaw) * k + Math.cos(c.yaw) * b); }
/** Sits a person down in the van: out of the list of walkers, posed once and fixed to the body. */
export function sit(g: Game, car: Vehicle, p: Person, seat: number) {
  void p.walkTo(p.position.x, p.position.z); const l = g.npcs.list as unknown as Person[], i = l.indexOf(p); if (i >= 0) l.splice(i, 1);
  const r = p.rig, S = (car as Body).spec; if (!r || !S) { p.root.visible = false; return; }
  const [x, back] = SEATS[seat], at = [x, S.seat[1] - 0.02, S.seat[2] + back]; void p.play('sit_chair', { loop: true }); r.ikOn = 0; r.lookYaw = r.lookPitch = r.speed = 0; r.setLod(0); for (let n = 0; n < 10; n++) r.update(0.05);
  const hip = r.local('Pelvis', new THREE.Vector3()).clone(), y = hip.y - 0.1, q = r as unknown as Legs, K = (n: KeyBone) => r.key[n];
  for (const e of ['L', 'R'] as const) { const f = r.local(`${e}_Foot`, new THREE.Vector3()).clone(); f.y = Math.max(f.y, y + (FLOOR - at[1]) / TALL + 0.09); q.solve(K(`${e}_Thigh`), K(`${e}_Calf`), K(`${e}_Foot`), f, true); } q.write();
  car.root.add(p.root); p.root.rotation.set(0, 0, 0); p.root.scale.set(1, TALL, 1); p.root.position.set(at[0] - hip.x, at[1] - y * TALL, at[2] - hip.z);
}
/** Lets a person out at the sliding door; he walks off, away from the road. */
export function letOut(g: Game, car: Vehicle, p: Person) {
  const d = door(car, new THREE.Vector3()), f = freeSpot(g, d.x, d.z, 0.4); g.scene.add(p.root); p.root.visible = true; p.root.rotation.set(0, 0, 0); p.root.scale.setScalar(1);
  p.position.set(f.x, g.world.floorAt(f.x, f.z, car.position.y + 0.5), f.z); p.yaw = car.yaw - Math.PI / 2; void p.play(null); const l = g.npcs.list as unknown as Person[]; if (!l.includes(p)) l.push(p);
  const a = freeSpot(g, f.x - Math.cos(car.yaw) * 7 - Math.sin(car.yaw) * 14, f.z + Math.sin(car.yaw) * 7 - Math.cos(car.yaw) * 14, 0.7); void p.walkTo(a.x, a.z);
}
