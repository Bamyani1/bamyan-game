import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import type { CameraRig, CameraShot, Game } from '../core/types';

/** What the camera follows this frame. */
export interface Subject { pos: THREE.Vector3; yaw: number; speed: number; crouch: number; aim: number; vehicle: boolean; bike: boolean; big: boolean; head: THREE.Vector3; eyeYaw: number }
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _l = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
const AROUND = [[0, 0.3], [0.35, 0.1], [-0.35, 0.1], [0, 0.6], [0.7, 0.2], [-0.7, 0.2], [0, 0.9], [1.15, 0.25], [-1.15, 0.25]];
const ID = { x: 0, y: 0, z: 0, w: 1 };

export class Camera implements CameraRig {
  yaw = 0; pitch = -0.12; mode: CameraRig['mode'] = 'follow';
  /** Extra step to the right, to see past something carried or led. */ beside = 0;
  /** 0 near, 1 far, 2 first person */ view = 1; private ball = new RAPIER.Ball(0.2); private feeler = new RAPIER.Ball(0.12);
  private sy = 0; private sp = -0.12; private pivot = new THREE.Vector3(); private dist = 3.4; private clear = 3.4; private fov = 60; private side = 0.45; private idle = 0; private snap = true; private lag = 0; private ph = 0;
  private trauma = 0; private decay = 1; private shots: CameraShot[] = []; private si = 0; private st = 0; private hold = false; private done: (() => void) | null = null; private age = 0;
  private zoom = 1; private zoomT = 1; private onShot: (() => void) | null = null; private before = 1; private wasV = false; private lastSpeed = 0;
  constructor(private g: Game) { if (g.q.get('cam')) this.mode = 'free'; }
  get first() { return this.mode === 'photo' || (this.mode === 'follow' && this.view === 2); }
  get zoomed() { return this.zoom; }
  shake(amp: number, secs: number) { if (amp >= this.trauma) { this.trauma = Math.min(1.5, amp); this.decay = this.trauma / Math.max(0.05, secs); } }
  /** Jump straight behind the subject. */
  reset(yaw?: number) { if (yaw !== undefined) { this.yaw = this.sy = yaw; this.pitch = this.sp = -0.12; } this.snap = true; }
  cinematic(shots: CameraShot[], opts?: { hold?: boolean }) {
    this.done?.(); if (!shots.length) return Promise.resolve(); this.shots = shots; this.si = 0; this.st = 0; this.age = 0; this.hold = !!opts?.hold; if (this.mode !== 'free') this.mode = 'cinematic';
    return new Promise<void>((r) => { this.done = r; });
  }
  release() { this.finish(); this.shots = []; if (this.mode !== 'free') this.mode = 'follow'; this.snap = true; }
  private finish() { const d = this.done; this.done = null; d?.(); }
  photo(on: boolean, onShot?: () => void) { if (this.mode === 'free') return; if (on) { this.finish(); this.mode = 'photo'; this.zoom = this.zoomT = 1; this.onShot = onShot ?? null; this.sy = this.yaw; this.sp = this.pitch; } else if (this.mode === 'photo') { this.mode = 'follow'; this.onShot = null; this.snap = true; } }

  /** Free distance along a ray for a small ball. */
  private sweep(from: THREE.Vector3, dir: THREE.Vector3, max: number, shape = this.ball) { /* on foot the view also stays out of cars and trucks */
    const h = this.g.physics.world.castShape({ x: from.x, y: from.y, z: from.z }, ID, { x: dir.x, y: dir.y, z: dir.z }, shape, 0, max, true, undefined, groups(0xffff, this.wasV ? SOLID : SOLID | G.VEHICLE)); return h ? Math.max(0, h.time_of_impact - 0.02) : max;
  }
  private turn = 0; private lift = 0; private turnTo = 0; private liftTo = 0; private probe = 0;
  /** Free length of the boom for a view turned by `t` and raised by `l`. */
  private room(yaw: number, t: number, l: number, need: number) { const y = yaw + t, p = Math.max(-1.2, this.sp - l); _r.set(-Math.cos(y), 0, Math.sin(y)); _b.copy(this.pivot).addScaledVector(_r, this.sweep(this.pivot, _r, this.side)); _l.set(-Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p)); return this.sweep(_b, _l, need); }
  /** Something close behind the hero: the view rises or steps round it, the smallest move that leaves room. */
  private avoid(yaw: number) {
    const need = 2.5, was = this.turnTo || this.liftTo; if (this.room(yaw, 0, 0, need + (was ? 0.3 : 0)) >= need - 0.05 + (was ? 0.3 : 0)) { this.turnTo = this.liftTo = 0; return; } const now = this.room(yaw, this.turnTo, this.liftTo, need); if (was && now >= need - 0.05) return;
    let b = now + 0.4; for (const [t, l] of AROUND) { const d = this.room(yaw, t, l, need); if (d > b) { b = d; this.turnTo = t; this.liftTo = l; if (d >= need - 0.05) return; b += 0.1; } }
  }
  update(dt: number, s: Subject) {
    const g = this.g, inp = g.input, cam = g.camera; inp.photo = this.mode === 'photo'; if (this.mode === 'free') return; this.age += dt;
    if (this.mode === 'cinematic') { this.cine(dt); this.applyShake(dt); return; }
    const m = inp.mouse, blocked = g.ui.blocking === true || !g.started, k = 0.0021 * (g.settings.sens || 1) * (this.mode === 'photo' ? 1 / this.zoom : 1);
    if (!blocked) { if (m.dx || m.dy) this.idle = 0; else this.idle += dt; this.yaw -= m.dx * k; this.pitch -= m.dy * k * (g.settings.invertY ? -1 : 1); if (inp.pressed('KeyV') && this.mode === 'follow') { this.view = (this.view + 1) % 3; this.snap = this.view !== 1; } }
    this.pitch = Math.max(-1.25, Math.min(this.first ? 1.25 : 0.85, this.pitch));
    if (s.vehicle !== this.wasV) { this.wasV = s.vehicle; this.idle = 9; this.before = this.view; if (s.vehicle) this.lag = 0; }
    if (this.mode === 'photo') { this.photoCam(dt, s, blocked); this.applyShake(dt); return; }
    const back = inp.down('KeyX') && !blocked ? Math.PI : 0; const v = Math.abs(s.speed);
    if (s.vehicle && this.idle > 2 && v > 1.5) { const t = s.yaw + (s.speed < -2 ? Math.PI : 0); this.yaw += wrap(t - this.yaw) * (1 - Math.exp(-(1.2 + Math.min(3.2, v * 0.16)) * dt)); this.pitch = damp(this.pitch, -0.13, 1.6, dt); }
    // light smoothing: enough to hide mouse steps, not enough to feel late
    this.sy += wrap(this.yaw - this.sy) * (1 - Math.exp(-(this.view === 2 ? 60 : 32) * dt)); this.sp = damp(this.sp, this.pitch, this.view === 2 ? 60 : 32, dt); if (this.snap) { this.sy = this.yaw; this.sp = this.pitch; }
    if (this.view === 2) { const yaw = this.sy + back; cam.position.copy(s.head); cam.position.x += Math.sin(s.eyeYaw) * 0.12; cam.position.z += Math.cos(s.eyeYaw) * 0.12; cam.position.y += 0.07; this.look(yaw, this.sp); this.setFov(damp(this.fov, s.vehicle ? 66 + Math.min(10, v * 0.35) : 68, 6, dt)); this.snap = false; this.applyShake(dt); return; }
    const yaw = this.sy + back, near = this.view === 0;
    // pivot: follows closely sideways, softly in height so that stairs and kerbs do not shake the view
    const h = s.aim * 0.14 + (s.vehicle ? (s.bike ? 1.35 : s.big ? 2.3 : 1.65) : 1.56 - s.crouch * 0.42); const acc = dt > 0 ? (v - this.lastSpeed) / dt : 0; this.lastSpeed = v; this.lag = damp(this.lag, s.vehicle ? Math.max(-0.5, Math.min(1.1, acc * 0.07 + v * 0.012)) : 0, 3, dt);
    _a.copy(s.pos); _a.y += h; if (this.snap || this.pivot.distanceToSquared(_a) > 25) this.pivot.copy(_a); else { const kx = s.vehicle ? 26 : 20; this.pivot.x = damp(this.pivot.x, _a.x, kx, dt); this.pivot.z = damp(this.pivot.z, _a.z, kx, dt); this.pivot.y = damp(this.pivot.y, _a.y, s.vehicle ? 9 : 10, dt); }
    const pinch = !s.vehicle && this.clear < 1.3; /* squeezed against something: step out quickly */
    if (s.vehicle || s.aim > 0.3) this.turnTo = this.liftTo = 0; else if (--this.probe <= 0) { this.probe = pinch ? 2 : 8; this.avoid(yaw); }
    if (this.snap) { this.turn = this.turnTo; this.lift = this.liftTo; } else { this.turn = damp(this.turn, this.turnTo, pinch ? 11 : 4, dt); this.lift = damp(this.lift, this.liftTo, pinch ? 11 : 4, dt); } const vy = yaw + this.turn, vp = Math.max(-1.2, this.sp - this.lift);
    _f.set(Math.sin(vy) * Math.cos(vp), Math.sin(vp), Math.cos(vy) * Math.cos(vp)); _r.set(-Math.cos(vy), 0, Math.sin(vy));
    const base = s.vehicle ? (s.bike ? 4.3 : s.big ? 9.2 : 6.3) * (near ? 0.8 : 1.08) + Math.min(1.6, v * 0.055) + this.lag : (near ? 2.05 : 3.5) + Math.min(0.45, v * 0.07) + s.aim * 0.55;
    const want = base * (this.sp > 0.1 ? 1 - Math.min(0.45, (this.sp - 0.1) * 0.7) : 1); this.side = damp(this.side, s.vehicle ? 0 : ((near ? 0.52 : 0.42 + s.aim * 0.12) + this.beside) * Math.min(1, Math.max(0.15, (this.dist - 0.5) / 1.5)), 5, dt);
    // shoulder point first, then the boom
    let sd = this.sweep(this.pivot, _r, this.side); _b.copy(this.pivot).addScaledVector(_r, sd); _l.copy(_f).negate(); const free = this.sweep(_b, _l, want);
    // feelers beside the boom ease the camera in before the wall arrives
    let soft = want; if (free >= want - 0.05) for (const a of [-0.32, 0.32]) { _a.copy(_l).applyAxisAngle(_u, a); const d = this.sweep(_b, _a, want, this.feeler); if (d < want) soft = Math.min(soft, Math.max(d * 1.25, want * 0.72)); }
    const goal = Math.min(free, soft); if (this.snap) this.dist = goal; else if (free < this.dist) this.dist = Math.max(free < 0.5 ? free : 0.35, Math.min(this.dist, damp(this.dist, free, 45, dt), free + 0.12)); else this.dist = damp(this.dist, goal, goal < this.dist || this.dist < 1.3 ? 7 : 2.6, dt); this.clear = free;
    if (this.dist > free) this.dist = free; cam.position.copy(_b).addScaledVector(_l, this.dist);
    const w = g.world; if (s.pos.y > w.heightAt(s.pos.x, s.pos.z) - 0.4) { const gy = w.heightAt(cam.position.x, cam.position.z) + 0.28; if (cam.position.y < gy) cam.position.y = gy; }
    this.look(vy, vp - (s.vehicle ? 0.03 : s.aim * 0.05)); this.setFov(damp(this.fov, s.vehicle ? 60 + Math.min(20, Math.max(0, v - 5) * 0.72) : 58 + Math.max(0, v - 3.8) * 2.4 - s.aim * 3, 4, dt)); this.snap = false; this.applyShake(dt);
  }
  /** True when the camera sits so close that the hero would fill the screen. */
  get tight() { return this.mode === 'follow' && this.view !== 2 && this.dist < 0.75; }
  private look(yaw: number, pitch: number) { const c = this.g.camera; c.up.set(0, 1, 0); _l.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(c.position); c.lookAt(_l); }
  private setFov(f: number) { this.fov = f; const c = this.g.camera; if (Math.abs(c.fov - f) > 0.02) { c.fov = f; c.updateProjectionMatrix(); } }
  private photoCam(dt: number, s: Subject, blocked: boolean) {
    const m = this.g.input.mouse, c = this.g.camera; this.ph += dt; if (!blocked) { this.zoomT = Math.max(1, Math.min(6, this.zoomT * Math.exp(-m.wheel * 0.16))); if (m.right) this.zoomT = Math.min(6, this.zoomT * Math.exp(dt * 1.4)); } this.zoom = damp(this.zoom, this.zoomT, 8, dt);
    this.sy += wrap(this.yaw - this.sy) * (1 - Math.exp(-14 * dt)); this.sp = damp(this.sp, this.pitch, 14, dt); c.position.copy(s.pos); c.position.y += 1.62 - s.crouch * 0.45 + Math.sin(this.ph * 1.3) * 0.006; const sw = 0.0035;
    this.look(this.sy + Math.sin(this.ph * 0.9) * sw + Math.sin(this.ph * 2.3) * sw * 0.4, this.sp + Math.cos(this.ph * 1.1) * sw); this.setFov(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) / this.zoom) * THREE.MathUtils.RAD2DEG);
    if (m.leftHit && !blocked && this.age > 0.3) { this.age = 0; const dir = c.getWorldDirection(new THREE.Vector3()); this.g.emit('photo', { pos: c.position.clone(), dir }); this.onShot?.(); this.shake(0.05, 0.12); }
  }
  private cine(dt: number) {
    const c = this.g.camera, inp = this.g.input; let s = this.shots[this.si]; if (!s) { if (!this.hold) this.release(); return; }
    if (this.done && this.age > 0.35 && (inp.pressed('Space') || inp.pressed('Enter'))) { this.si = this.shots.length - 1; s = this.shots[this.si]; this.st = s.dur; } else this.st += dt;
    while (this.st >= s.dur && this.si < this.shots.length - 1) { this.st -= s.dur; s = this.shots[++this.si]; }
    const t = Math.min(1, this.st / Math.max(0.01, s.dur)), e = s.ease === 'linear' ? t : t * t * t * (t * (6 * t - 15) + 10); const L = (a: number[], b: number[] | undefined, i: number) => a[i] + ((b ?? a)[i] - a[i]) * e;
    c.position.set(L(s.from, s.to, 0), L(s.from, s.to, 1), L(s.from, s.to, 2)); c.up.set(0, 1, 0); c.lookAt(L(s.look, s.lookTo, 0), L(s.look, s.lookTo, 1), L(s.look, s.lookTo, 2)); const f = s.fov ?? 50; this.setFov(f + ((s.fovTo ?? f) - f) * e);
    if (t >= 1 && this.si === this.shots.length - 1 && this.done) { if (this.hold) this.finish(); else this.release(); }
  }
  private applyShake(dt: number) {
    if (this.trauma <= 0) return; this.ph += dt; const c = this.g.camera, a = this.trauma * this.trauma * 0.5 + this.trauma * 0.25, t = performance.now() / 1000; const n = (k: number) => Math.sin(t * 37 * k + k * 5) * 0.6 + Math.sin(t * 61 * k + k * 11) * 0.4;
    c.rotateX(n(1) * 0.035 * a); c.rotateY(n(1.13) * 0.035 * a); c.rotateZ(n(0.87) * 0.03 * a); c.position.y += n(1.31) * 0.05 * a; this.trauma = Math.max(0, this.trauma - this.decay * dt);
  }
}
