import * as THREE from 'three';
import { G, SOLID } from '../../core/physics';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import type { Game, Vehicle } from '../../core/types';
import { onRoad } from '../kit';
import type { Run } from '../run';
import { TONES, type Glow } from './glow';
import { EARS, letGo } from './hold';
import { ball, rod, type Squad } from './listeners';
import { flat, V, wrap } from './noise';
import { cups, mount } from './props';
import type { Target } from './rifle';
type V3 = THREE.Vector3;
const WARN = 1.7, SHOTS = 12, GAP = 0.095, HURT = 6, RANGE = 75, BARREL = new THREE.Vector3(0, 0.02, 1.24);
const a = V(), b = V(), c = V(), d = V(), q0 = new THREE.Quaternion();
export type Fate = 'burnt' | 'gunner';
/** Where on the road it stops when he is at `k`. */
export const stopFor = (g: Game, k: { x: number; z: number }, dx = 24) => { const r = onRoad(g, k.x + dx, k.z, 5, 70); return { x: r.x, z: r.z }; };
/** The gun truck: it drives to where they heard him, stops, and rakes the place. Behind a wall one is safe; between two bursts one can move. */
export class GunTruck implements Target {
  car: Vehicle; private gun = mount(); private head: THREE.Object3D; gunner: Person; private yaw = 0; private pitch = 0; mode: 'come' | 'hold' | 'done' = 'come'; private t = 0; /** 0..1 before a burst */ warn = -1; private left = 0; private next = 0; private rest = 2.2; private aim = V(); sees = false; private eyeT = 0; private flashT = 0; private moveT = 0; private trails: { a: V3; b: V3; t: number }[] = []; fate: Fate | null = null; private stop: { x: number; z: number } | null = null; onDone: (f: Fate) => void = () => {};
  constructor(private q: Squad, from: [number, number], /** drives there whatever it sees on the way */ private fixed: { x: number; z: number } | null = null, health = 240) {
    const m = q.m, g = m.g, r = onRoad(g, from[0], from[1], 5, 120); const to = fixed ?? stopFor(g, q.known), pts = this.way(r, to); if (pts.length > 1) r.yaw = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); this.car = m.car('guntruck', 'hilux', r, { color: 0x53585c, locked: true, health }); this.car.cargo.add(this.gun); g.engine.adopt(this.gun); this.head = this.gun.getObjectByName('head')!; this.yaw = r.yaw; this.aim.copy(q.known);
    const n = (this.gunner = m.person('gunner', 'looter_a', 'Listener', r, { look: 52, health: 150 }) as unknown as Person); n.foe = true; const ear = cups(true); n.root.add(ear); g.engine.adopt(ear); n.held = { o: ear, k: 'Head', off: EARS }; n.aboard = (p) => { p.set(0, 0.03, -0.62).applyQuaternion(this.head.getWorldQuaternion(q0)).setY(0); this.gun.getWorldPosition(c); p.add(c); return this.yaw; };
    n.act = (r: Rig) => { if (n.down) { letGo(r); return; } this.grip(r); }; g.ui.mark({ id: 'guntruck', pos: () => this.car.position, kind: 'enemy', label: 'Gun truck', high: true } as never); m.after(() => { g.ui.unmark('guntruck'); this.gun.removeFromParent(); }); this.drive(to, 12.5);
  }
  /** Each time it does not see him it tries another side. */ private tries = 0; private place() { return stopFor(this.q.m.g, this.q.known, [9, -13, 24, -24][this.tries++ % 4]); }
  private way(s: { x: number; z: number }, e: { x: number; z: number }) { const g = this.q.m.g, H = g.world, p = g.vehicles.route(V(s.x, H.heightAt(s.x, s.z), s.z), V(e.x, H.heightAt(e.x, e.z), e.z)); return p?.length > 1 ? p : ([[s.x, s.z], [e.x, e.z]] as [number, number][]); }
  private drive(to: { x: number; z: number }, speed: number) { this.stop = to; this.mode = 'come'; this.t = 0; this.car.setAi({ mode: 'path', points: this.way(this.car.position, to), speed }); }
  /** Both hands on the grips behind the gun. */
  private grip(r: Rig) { for (let i = 0; i < 2; i++) { const o = r.palms[i], s = i ? -1 : 1; o.p.set(s * 0.13, 1.16 + Math.sin(-this.pitch) * 0.3, 0.3); o.f.set(-s * 0.2, 0.35, 0.92).normalize(); o.n.set(-s * 0.9, 0, 0.3).normalize(); o.dir = 1; o.grip = 0.85; o.w = 1; } this.duck += ((this.open ? 0 : 1) - this.duck) * 0.12; r.bend = 0.1 + this.duck * 0.42; }
  /** He stands up to load after a burst. */
  get open() { return this.mode === 'hold' && this.warn < 0 && this.left <= 0 && this.rest > 0; }
  private duck = 0;
  // ---- a bullet ----
  private part: 'head' | 'body' | 'car' = 'car';
  test(o: V3, u: V3, max: number) {
    if (this.fate) return -1; a.subVectors(this.car.position, o); const l = a.dot(u); if (l < -4 || l > max + 5) return -1; let best = -1; const r = this.gunner.rig; if (r && !this.gunner.down) { r.bone('Head', c); c.y += 0.07; let k = ball(o, u, c, 0.17); if (k >= 0 && k < max) { best = k; this.part = 'head'; } else { r.bone('Spine2', c); r.bone('Pelvis', d); c.y += 0.1; k = rod(o, u, d, c, 0.27); if (k >= 0 && k < max) { best = k; this.part = 'body'; } } }
    /* the plate before the gun stops what comes from the front; only while he loads his head stands above it */ if (best >= 0 && (this.part === 'body' || !this.open)) { b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); if (u.x * b.x + u.z * b.z < -0.55) { this.part = 'car'; return best - 0.5; } } if (best >= 0) return best;
    /* bonnet, cab and bed as three balls along the car */ for (const [z, y, w] of [[1.75, 0.95, 0.78], [0.2, 1.2, 0.86], [-1.5, 0.95, 0.8]]) { b.set(0, y, z).applyQuaternion(this.car.root.quaternion).add(this.car.root.position); const k = ball(o, u, b, w); if (k >= 0 && k < max + 0.6 && (best < 0 || k < best)) { best = k; this.part = 'car'; } } return best < 0 ? -1 : Math.min(best, max);
  }
  hit(at: V3, u: V3, hidden: boolean) {
    const g = this.q.m.g; if (this.part === 'car') { g.audio.play('metal_hit', { pos: at }); this.car.damage(hidden ? 58 : 34); this.look(); if (this.car.health <= 0 || this.car.dead) { this.burn(); return 'down' as const; } return 'hurt' as const; }
    a.copy(this.gunner.position).addScaledVector(u, -3); this.gunner.struck(this.part === 'head' ? (hidden ? 200 : 90) : hidden ? 110 : 62, a, false); if (this.gunner.down) { this.end('gunner'); return 'down' as const; } this.look(); return 'hurt' as const;
  }
  private look() { const q = this.q; q.saw(q.m.g.player.position); }
  /** A bang beside it, `d` metres away. */
  blast(p: V3, r: number) { if (this.fate) return; const l = p.distanceTo(this.car.position); if (l > r) return; this.car.damage(l < r * 0.72 ? 999 : 130); if (this.car.health <= 0 || this.car.dead) this.burn(); }
  private burn() { if (this.fate) return; const g = this.q.m.g; g.vehicles.burst?.(this.car.position.clone(), this.car); this.gunner.aboard = null; this.gunner.struck(999, this.car.position, true); this.end('burnt'); }
  private end(f: Fate) { if (this.fate) return; this.fate = f; this.mode = 'done'; this.warn = -1; this.left = 0; const g = this.q.m.g; g.ui.unmark('guntruck'); if (f === 'gunner') { const to = onRoad(g, this.car.position.x + 190, this.car.position.z, 5, 120); this.car.setAi({ mode: 'path', points: this.way(this.car.position, to), speed: 14 }); } this.onDone(f); }
  /** They did not find him: it drives off to the east, or is gone at once while the screen is dark. */
  leave(now = false) { const m = this.q.m, g = m.g, v = this.car, away = () => { v.remove(); if (!this.gunner.gone) this.gunner.remove(); this.gun.removeFromParent(); }; this.mode = 'done'; this.warn = -1; this.left = 0; g.ui.unmark('guntruck'); if (now) return away(); const to = onRoad(g, v.position.x + 200, v.position.z, 5, 120); v.setAi({ mode: 'path', points: this.way(v.position, to), speed: 11 }); let t = 0, done = false; m.each((dt) => { if (done || (t += dt) < 6) return; if (t > 50 || v.position.distanceTo(g.player.position) > 130) { done = true; away(); } }, true); }
  private muzzle(out: V3) { this.head.updateWorldMatrix(true, false); return out.copy(BARREL).applyMatrix4(this.head.matrixWorld); }
  update(dt: number) {
    for (const t of this.trails) t.t -= dt; this.trails = this.trails.filter((t) => t.t > 0); this.flashT -= dt; if (this.fate) return; const q = this.q, g = q.m.g, P = g.player, v = this.car; if (v.dead || v.health <= 0) return this.burn(); this.t += dt; if ((this.eyeT -= dt) <= 0) { this.eyeT = 0.12; this.muzzle(a); b.copy(P.position); b.y += P.crouching ? 0.8 : 1.25; const l = a.distanceTo(b); this.sees = P.state !== 'dead' && l < RANGE * (0.45 + 0.55 * q.gloom) && !g.physics.raycast(a, c.subVectors(b, a).normalize(), l - 0.4, SOLID); if (this.sees) q.saw(P.position); }
    if (this.mode === 'come') { const s = this.stop!, l = flat(v.position, s); if (l < 5 || (this.sees && !this.fixed && flat(v.position, P.position) < 40 && this.t > 1.5) || (this.t > 4 && Math.abs(v.speed) < 0.3 && l < 30) || this.t > 60) { v.setAi({ mode: 'park' }); this.mode = 'hold'; this.moveT = 11; this.fixed = null; } }
    else if ((this.moveT -= dt) < 0 && !this.sees && this.warn < 0 && this.left <= 0) { const to = this.place(); this.moveT = 9; if (flat(to, v.position) > 9) this.drive(to, 6.5); }
    /* the barrel follows slower than he can run */ const T = this.warn >= 0 || this.left > 0 ? 0.9 : 2.2; a.copy(q.known).setY(q.known.y + (P.crouching ? 0.75 : 1.1)); this.aim.lerp(a, 1 - Math.exp(-T * dt * 1.6)); this.gun.getWorldPosition(b); b.y += 1.14; const wy = Math.atan2(this.aim.x - b.x, this.aim.z - b.z), wp = Math.atan2(this.aim.y - b.y, Math.max(2, flat(this.aim, b))); this.yaw = wrap(this.yaw + Math.max(-1.7 * dt, Math.min(1.7 * dt, wrap(wy - this.yaw)))); this.pitch += (Math.max(-0.5, Math.min(0.45, wp)) - this.pitch) * Math.min(1, dt * 6); this.head.rotation.set(-this.pitch, this.yaw - v.yaw, 0, 'YXZ');
    if (P.state === 'dead') { this.warn = -1; this.left = 0; return; } this.rest -= dt; const slow = Math.abs(v.speed) < 3.5, on = Math.abs(wrap(wy - this.yaw)) < 0.16;
    if (this.left > 0) { if ((this.next -= dt) <= 0) { this.next = GAP; this.left--; this.fire(); if (!this.left) this.rest = 2.6 + Math.random() * 1.2; } } else if (this.warn >= 0) { this.warn += dt / WARN; if (this.warn >= 1) { this.warn = -1; this.left = SHOTS; this.next = 0; } } else if (this.rest <= 0 && slow && on && (this.sees || g.time - q.knownT < 5)) { this.warn = 0; g.audio.play('gun_ready', { pos: v.position }); }
  }
  private fire() {
    const q = this.q, g = q.m.g, P = g.player; this.muzzle(a); this.flashT = 0.06; g.audio.play('truck_gun', { pos: a }); c.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); c.x += (Math.random() - 0.5) * 0.05; c.y += (Math.random() - 0.5) * 0.03; c.z += (Math.random() - 0.5) * 0.05; c.normalize(); const h = g.physics.raycast(a, c, RANGE, SOLID | G.VEHICLE | G.PROP, this.car.body as never); let l = h ? h.dist : RANGE;
    if (P.state !== 'dead') { b.copy(P.position); d.copy(b); b.y += 0.15; d.y += P.crouching ? 1.0 : 1.65; const k = rod(a, c, b, d, 0.42); if (k >= 0 && k < l) { l = k; d.copy(P.position).addScaledVector(c, -3); P.damage(HURT, d.clone()); q.hurt(this.car.position); } else if (Math.random() < 0.3) g.audio.play('whizz', { pos: P.position, vol: 0.6 }); } const e = a.clone().addScaledVector(c, l); this.trails.push({ a: a.clone(), b: e, t: 0.08 }); if (h && Math.random() < 0.4) g.audio.play('ricochet', { pos: e, vol: 0.5 });
  }
  draw(l: Glow) { for (const t of this.trails) { l.streak(t.a, t.b, 0.035, TONES.fire, t.t * 7); l.flash(t.b, 0.3, TONES.spark, t.t * 9, 5, t.b.x); } if (this.fate) return; if (this.warn >= 0) { this.muzzle(a); l.streak(a, this.aim, 0.018, TONES.heard, 0.15 + this.warn * 0.55); } if (this.flashT > 0) { this.muzzle(a); l.flash(a, 0.62, TONES.fire, 1.3, 6, this.left); l.flash(a, 2.1, TONES.fire, 0.12); } }
}
/** A gas bottle from the bolani stall. A bullet does the rest. */
export class Bottle implements Target {
  gone = false; held = false; pos = V(); constructor(private m: Run, public o: THREE.Object3D, at: V3, private onBang: (p: V3) => void) {
    const g = m.g; this.pos.copy(at); o.position.copy(at); g.scene.add(o); g.engine.adopt(o); g.interact.add({ id: 'bottle', pos: this.pos, r: 1.8, label: 'Take the gas bottle', priority: 4, enabled: () => !this.gone && !this.held && g.player.state === 'foot', run: () => { this.held = true; g.player.carry(o); g.audio.play('load_up', { pos: this.pos }); } }); m.after(() => { g.interact.remove('bottle'); if (this.held) g.player.carry(null); o.removeFromParent(); });
  }
  /** Down at his feet. */
  put() { if (!this.held) return; const g = this.m.g, P = g.player, y = P.yaw, x = P.position.x + Math.sin(y) * 0.6, z = P.position.z + Math.cos(y) * 0.6; this.held = false; P.carry(null); g.scene.add(this.o); this.pos.set(x, g.world.floorAt(x, z, P.position.y + 0.6), z); this.o.position.copy(this.pos); this.o.rotation.set(0, y, 0); g.audio.play('load_down', { pos: this.pos }); }
  update() { if (this.held && this.m.g.player.state === 'dead') this.put(); }
  test(o: V3, u: V3, max: number) { if (this.gone || this.held) return -1; a.copy(this.pos).setY(this.pos.y + 0.05); b.copy(this.pos).setY(this.pos.y + 0.62); const k = rod(o, u, a, b, 0.24); return k >= 0 && k < max ? k : -1; }
  hit() { this.gone = true; this.o.removeFromParent(); const p = this.pos.clone().setY(this.pos.y + 0.4); this.m.g.vehicles.burst?.(p); this.onBang(p); return null; }
}
export const BANG = 7.5;
