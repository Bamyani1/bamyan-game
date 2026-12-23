import * as THREE from 'three';
import type { NpcModel, VehicleKind } from '../core/types';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { Brain } from './ai';
import { Car, type Ctx } from './car';
import { SPECS, clamp } from './specs';
const MIX: [VehicleKind, number][] = [['taxi', 0.26], ['corolla', 0.27], ['van', 0.12], ['motorbike', 0.15], ['zarang', 0.1], ['hilux', 0.06], ['truck', 0.04]];
const pick = () => { let t = Math.random() * MIX.reduce((s, m) => s + m[1], 0); for (const [k, w] of MIX) if ((t -= w) <= 0) return k; return 'corolla' as VehicleKind; };
const v = new THREE.Vector3(), f = new THREE.Frustum(), m = new THREE.Matrix4(), sp = new THREE.Sphere();
interface Spot { x: number; z: number; yaw: number; kind: VehicleKind; color: number; car: Car | null; taken: boolean }
export class Traffic {
  density = 1; spots: Spot[] = []; private t = 0; private started = false; removedStuck = 0;
  constructor(private x: Ctx) { this.findSpots(); }
  /** Parked cars along the bazaar and the other paved streets. */
  private findSpots() {
    const W = this.x.g.world; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); W.j.roads.forEach((r) => { if (!r.paved || r.w < 7) return; let next = 10 + rnd() * 25, s = 0; for (let k = 3; k < r.p.length - 3; k += 3) { const dx = r.p[k] - r.p[k - 3], dz = r.p[k + 2] - r.p[k - 1], l = Math.hypot(dx, dz); s += l; if (s < next) continue; const px = r.p[k], pz = r.p[k + 2]; const bazaar = px > -60 && px < 1290 && pz > -310 && pz < -100; next = s + (bazaar ? 11 + rnd() * 38 : 70 + rnd() * 160); if (l < 0.5) continue; const side = r.oneway || rnd() < 0.5 ? 1 : -1; const tx = (dx / l) * side, tz = (dz / l) * side; const kind = (['corolla', 'taxi', 'corolla', 'van', 'hilux', 'motorbike', 'zarang', 'taxi'] as VehicleKind[])[(rnd() * 8) | 0], S = SPECS[kind]; const off = r.w / 2 + 0.25 + S.size[0] * 0.1; const x = px - tz * off, z = pz + tx * off; if (this.fits(x, z, Math.atan2(tx, tz), kind)) this.spots.push({ x, z, yaw: Math.atan2(tx, tz) + (rnd() - 0.5) * 0.09, kind, color: S.colors[(rnd() * S.colors.length) | 0], car: null, taken: false }); } });
  }
  private fits(x: number, z: number, yaw: number, kind: VehicleKind) { const W = this.x.g.world, S = SPECS[kind], s = Math.sin(yaw), c = Math.cos(yaw), w = S.size[0] / 2 + 0.25, l = S.size[2] / 2 + 0.4; if (!W.isClear(x, z, 3) || W.slopeAt(x, z) > 0.2 || W.wetAt(x, z) > 0.4) return false; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (this.x.roads.inBuilding(x + s * l * a + c * w * b, z + c * l * a - s * w * b)) return false; const own = W.nearestRoad(x, z, 12, 3); if (own && own.dist < own.road.w / 2 - 0.6) return false; return !this.spots.some((q) => Math.hypot(q.x - x, q.z - z) < (S.size[2] + SPECS[q.kind].size[2]) / 2 + 1); }
  look() { const c = this.x.g.camera; c.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, m.copy(c.matrixWorld).invert())); }
  inView(x: number, z: number, r = 4) { sp.center.set(x, this.x.g.world.heightAt(x, z) + 1, z); sp.radius = r; return f.intersectsSphere(sp); }
  /** Out of sight: behind the camera, far away, or behind a hill. */
  hidden(x: number, z: number, d: number) { if (d > 330 || !this.inView(x, z)) return true; const c = this.x.g.camera.position, W = this.x.g.world, y = W.heightAt(x, z) + 1.6; let n = 0; for (let i = 1; i < 24; i++) { const t = i / 24, px = c.x + (x - c.x) * t, pz = c.z + (z - c.z) * t; if (W.heightAt(px, pz) > c.y + (y - c.y) * t) return true; if (this.x.roads.inBuilding(px, pz) && c.y + (y - c.y) * t < W.heightAt(px, pz) + 3) n++; } return n > 1; }
  /** Puts an AI vehicle on a live road between two distances from the player. */
  spawnRoad(kind: VehicleKind, near: number, far: number, needHidden: boolean, towards?: THREE.Vector3): Car | null {
    const p = this.x.me(), S = this.x.roads.samples, W = this.x.g.world; for (let t = 0; t < 60; t++) { const s = S[(Math.random() * S.length) | 0]; void t; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < near || d > far) { const j = this.ring(near, far); if (!j) return null; Object.assign(tmp, j); } else Object.assign(tmp, s); const q = tmp, dd = Math.hypot(q.x - p.x, q.z - p.z); const r = W.j.roads[q.i]; if (kind === 'truck' && r.w < 5) continue; if (Math.random() > ({ primary: 1, secondary: 0.9, tertiary: 0.6, unclassified: 0.35 } as Record<string, number>)[r.cls] && Math.random() > 0.12) continue; if (needHidden && !this.hidden(q.x, q.z, dd)) continue; if (!W.isClear(q.x, q.z, 6) || this.x.list.some((c) => Math.hypot(c.position.x - q.x, c.position.z - q.z) < 16)) continue;
      let fwd = r.oneway || Math.random() < 0.5; const dx = r.p[q.k + 3] - r.p[q.k], dz = r.p[q.k + 5] - r.p[q.k + 2]; if (towards && !r.oneway) fwd = dx * (towards.x - q.x) + dz * (towards.z - q.z) > 0; const k = fwd ? 1 : -1, l = Math.hypot(dx, dz) || 1, off = Math.min(1.9, r.oneway ? 0 : r.w * 0.24); const x = q.x - (dz / l) * k * off, z = q.z + (dx / l) * k * off; const c = new Car(this.x, kind, { x, z, yaw: Math.atan2(dx * k, dz * k) }); c.driver = 'ai'; c.brain = new Brain(c, null, this.x, { i: q.i, fwd }); c.brain.v = 6; return c; }
    return null;
  }
  private ring(near: number, far: number) { const p = this.x.me(), S = this.x.roads.samples; const n0 = (Math.random() * S.length) | 0; for (let n = 0; n < S.length; n++) { const s = S[(n0 + n * 7) % S.length], d = Math.hypot(s.x - p.x, s.z - p.z); if (d >= near && d <= far) return s; } return null; }
  update(dt: number) {
    if ((this.t -= dt) > 0) return; this.t = 0.25; const x = this.x, p = x.me(), g = x.g; if (!Number.isFinite(p.x)) return; this.look(); const cars = x.list.filter((c) => c.traffic); const want = Math.round(18 * this.density);
    for (const c of cars) { const d = Math.hypot(c.position.x - p.x, c.position.z - p.z); c.seen = !this.hidden(c.position.x, c.position.z, d); if (d > 420 || ((d > 285 || cars.length > want + 2) && !c.seen && d > 60) || (!c.seen && d > 45 && (c.dead || c.brain?.done || !c.brain))) c.remove(); }
    if (this.density > 0) { let n = x.list.filter((c) => c.traffic).length; const bulk = !this.started || n < want * 0.4; for (let i = 0; i < (bulk ? want : 1) && n < want; i++) { const c = this.spawnRoad(pick(), this.started ? 85 : 30, 270, this.started); if (!c) break; c.traffic = true; n++; } if (n) this.started = true; }
    // parked cars come and go with distance
    for (const s of this.spots) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (s.car) { if (s.car.gone) { s.car = null; s.taken = true; } else if (!s.car.parked) { s.car = null; s.taken = true; } else if (d > 290) { s.car.remove(); s.car = null; } else if (d < 95 && !s.car.checked) { s.car.checked = true; if (this.overlaps(s.car)) { s.car.remove(); s.car = null; s.taken = true; } } } else if (s.taken) { if (d > 600) s.taken = false; } else if (d < 250 && this.density > 0 && (d > 70 || g.time < 2 || !this.inView(s.x, s.z)) && g.world.isClear(s.x, s.z, 3) && x.list.length < 60) { s.car = new Car(x, s.kind, { x: s.x, z: s.z, yaw: s.yaw, color: s.color }); s.car.parked = true; } }
    // left behind by the player
    const old = x.list.filter((c) => !c.traffic && !c.parked && !c.story && !c.police && !c.driver && c.touched > -1e8).sort((a, b) => a.touched - b.touched); old.forEach((c, i) => { const d = Math.hypot(c.position.x - p.x, c.position.z - p.z); if (d > 500 || (old.length - i > 4 && d > 120) || (c.dead && d > 150)) c.remove(); });
  }
  /** True if the parked car stands in a wall or stall that another module placed there. */
  overlaps(c: Car) { const M = c.model, b = c.root.localToWorld(v.set(0, (c.spec.clear + M.box.max.y) / 2 + 0.12, 0)); const q = c.root.quaternion; const h = this.x.g.physics.world.intersectionWithShape(b, q, new RAPIER.Cuboid(M.hw * 0.9, (M.box.max.y - c.spec.clear) / 2 - 0.1, M.hl * 0.95), undefined, groups(0xffff, G.STATIC | G.PROP)); return !!h; }
}
const tmp = { x: 0, z: 0, i: 0, k: 0 };
/** Wanted level, police pickups and arrest. */
export class Police {
  heat = 0; level = 0; enabled = true; private t = 0; private hold = 0; private busy = false; units: Car[] = []; private unseen = 0; private last = new THREE.Vector3(); private spawnT = 0;
  constructor(private x: Ctx, private tr: Traffic) {}
  add(n: number) { if (!this.enabled || this.busy || n <= 0) return; this.heat = clamp(this.heat + n, 0, 3); this.unseen = 0; this.emit(); }
  clear() { this.heat = 0; this.emit(); this.standDown(); }
  private emit() { const l = Math.min(3, Math.floor(this.heat + 1e-3)); if (l !== this.level) { this.level = l; this.x.g.emit('wanted', { level: l }); if (l === 0) this.standDown(); } }
  private standDown() { for (const u of this.units) { if (u.gone || u.dead) continue; const n = this.x.g.world.nearestRoad(u.position.x, u.position.z, 60, 4.4); u.police = false; if (n && this.x.roads.live[n.index]) { const p = n.road.p, k = Math.min(n.k, p.length - 6), f = n.road.oneway || (p[k + 3] - p[k]) * u.fwd.x + (p[k + 5] - p[k + 2]) * u.fwd.z > 0; u.brain?.stop(); u.brain = new Brain(u, null, this.x, { i: n.index, fwd: f }); u.traffic = true; } else { u.setAi({ mode: 'park' }); u.touched = this.x.g.time; u.traffic = true; } } this.units = []; }
  target = () => { const p = this.x.me(); return this.last.copy(p); };
  update(dt: number) {
    if (!this.enabled) { if (this.heat || this.units.length) this.clear(); return; } if (this.busy) return; this.t -= dt; const p = this.x.me(), g = this.x.g; this.units = this.units.filter((u) => !u.gone); if (this.level === 0 && !this.units.length) { if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.03); return; }
    let near = 1e9; for (const u of this.units) if (!u.dead) near = Math.min(near, Math.hypot(u.position.x - p.x, u.position.z - p.z));
    // slowed right down next to a patrol car: arrested
    const spd = this.x.player ? Math.abs(this.x.player.speed) : 0; const st = g.player.state; if (near < 8.5 && spd < 1.6 && st !== 'dead' && st !== 'scripted') { this.hold += dt; if (this.hold > 2.6) { void this.bust(); return; } } else this.hold = Math.max(0, this.hold - dt * 2);
    if (this.t > 0) return; this.t = 0.4; this.tr.look(); let sight = false; for (const u of this.units) { const d = Math.hypot(u.position.x - p.x, u.position.z - p.z); if (u.dead) continue; if (d < 75) { v.set(p.x - u.position.x, p.y - u.position.y, p.z - u.position.z).normalize(); const o = u.position.clone(); o.y += 1.6; if (d < 14 || !g.physics.raycast(o, v, d - 2, SOLID)) sight = true; } if (d > 340 || (d > 230 && this.tr.hidden(u.position.x, u.position.z, d) && spd > 12)) { u.remove(); } }
    this.unseen = sight ? 0 : this.unseen + 0.4; if (this.unseen > (near < 160 ? 18 : 10)) { this.heat = Math.max(0, this.heat - 0.4 * 0.05); this.emit(); } if (!this.level) return; const live = this.units.filter((u) => !u.dead && !u.gone);
    if (live.length < this.level && (this.spawnT -= 0.4) <= 0) { this.spawnT = 3; const post = g.world.anchor('police_post', 620, -255); const dp = Math.hypot(post.x - p.x, post.z - p.z); let u: Car | null = null; if (dp < 260 && dp > 25) { const n = g.world.nearestRoad(post.x, post.z, 60, 4.4); if (n && !this.x.list.some((c) => Math.hypot(c.position.x - n.road.p[n.k], c.position.z - n.road.p[n.k + 2]) < 7)) { const q = n.road.p, k = Math.min(n.k, q.length - 6); u = new Car(this.x, 'police', { x: q[k], z: q[k + 2], yaw: Math.atan2(q[k + 3] - q[k], q[k + 5] - q[k + 2]) }); } } u ??= this.tr.spawnRoad('police', 110, 230, true, p); if (u) { u.police = true; u.setAi({ mode: 'chase', target: this.target }); this.units.push(u); } }
    const S: [number, number][] = [[0, 5.5], [2.6, 1.5], [-2.6, 1.5]]; live.sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((u, i) => { if (u.brain) u.brain.slot = this.x.player && Math.hypot(u.position.x - p.x, u.position.z - p.z) < 30 ? S[i % 3] : null; });
  }
  private async bust() {
    const g = this.x.g; this.busy = true; this.hold = 0; g.emit('busted', {}); g.ui.banner('Busted', 'The police take you to the post', 'fail'); await g.ui.fade(1, 0.8); const post = g.world.anchor('police_post', 620, -255); if (this.x.player) { this.x.player.body.setLinvel({ x: 0, y: 0, z: 0 }, true); g.vehicles.exit(); } for (const u of this.units) if (!u.gone) u.remove(); this.units = []; this.heat = 0; this.level = 0; g.emit('wanted', { level: 0 }); g.player.respawn(post.x + Math.sin(post.yaw) * 3, post.z + Math.cos(post.yaw) * 3, post.yaw); await g.ui.fade(0, 0.8); this.busy = false;
  }
}
export const DRIVERS: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man'];
