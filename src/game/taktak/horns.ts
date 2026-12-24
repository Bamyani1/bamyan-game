import * as THREE from 'three';
import type { Vehicle } from '../../core/types';
import type { Run } from '../run';
import { TONES, type Glow } from './glow';
import { flat, V, wrap, type Noise } from './noise';
import { horn, wirebox } from './props';
type V3 = THREE.Vector3;
/** Half the width of the field where a horn hears well, and how far it reaches. */
export const HALF = 0.34, REACH = 42; const NEAR = 11, GREY = 0x6b7075;
export interface Post { id: string; name: string; x: number; z: number; /** the truck stands like this */ yaw: number; /** where the horn listens, how far it swings to each side, and for how long */ base: number; swing: number; round: number }
/** A truck with a tin horn as big as a door. It swings to and fro; whoever walks in front of it is heard, whoever creeps is not, if he keeps his distance. */
export class Horn {
  o = horn(); private head: THREE.Object3D; car: Vehicle; box = wirebox(); wire = V(); cut = false; ear = 0; yaw: number; private t = Math.random() * 6; private rest = 0; private aim: V3 | null = null; private aimT = 0; pos = V(); inside = false; covered = false;
  constructor(private s: Horns, public p: Post, cut = false) {
    const m = s.m, g = m.g; this.yaw = p.base; this.head = this.o.getObjectByName('head')!; const y = g.world.heightAt(p.x, p.z); this.car = m.car(p.id, 'hilux', { x: p.x, y, z: p.z, yaw: p.yaw }, { color: GREY, locked: true, health: 400 }); this.car.cargo.add(this.o); g.engine.adopt(this.o); this.pos.set(p.x, y, p.z);
    const L = 3.15, X = p.x - Math.sin(p.yaw) * L, Z = p.z - Math.cos(p.yaw) * L; this.wire.set(X, g.world.floorAt(X, Z, y + 0.6), Z); this.box.position.copy(this.wire); this.box.rotation.y = p.yaw + Math.PI; g.scene.add(this.box); g.engine.adopt(this.box); this.cut = cut; if (cut) this.head.rotation.x = 0.62;
    g.interact.add({ id: 'wire-' + p.id, pos: this.wire, r: 1.9, label: 'Cut the wire', priority: 5, enabled: () => !this.cut && !s.busy && g.player.state === 'foot', run: () => void this.snip() }); if (!cut) g.ui.mark({ id: p.id, pos: () => this.head0(), kind: 'enemy', facing: () => this.yaw, sight: REACH, near: 70, label: p.name });
    m.after(() => { this.o.removeFromParent(); this.box.removeFromParent(); g.interact.remove('wire-' + p.id); g.ui.unmark(p.id); });
  }
  private top = V(); private head0() { return this.top.copy(this.pos).setY(this.pos.y + 2.4); }
  private async snip() { const s = this.s, m = s.m, g = m.g, P = g.player; s.busy = true; P.setControl(false); void P.play('pickup', { speed: 0.6 }); g.audio.play('wire_cut', { pos: this.wire }); let t = 0; try { await m.until((dt) => (t += dt) > 0.95 || P.state === 'dead'); } finally { s.busy = false; P.setControl(true); } if (P.state === 'dead') return; void P.play(null); this.silence(); s.onCut(this); }
  silence() { this.cut = true; this.ear = 0; this.s.m.g.ui.unmark(this.p.id); }
  /** It turns to a place, whether he was there or only a stone. */
  turn(p: V3, secs = 7) { if (this.cut) return; this.aim = p.clone(); this.aimT = secs; }
  update(dt: number, noise: Noise) {
    const g = this.s.m.g, P = g.player; this.rest -= dt; if (this.cut) { this.head.rotation.x += (0.62 - this.head.rotation.x) * Math.min(1, dt * 3); this.inside = false; return; } this.t += dt; this.aimT -= dt; const want = this.aimT > 0 && this.aim ? Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z) : this.p.base + Math.sin((this.t * Math.PI * 2) / this.p.round) * this.p.swing, d = wrap(want - this.yaw), top = (this.aimT > 0 ? 1.3 : 0.45) * dt; this.yaw = wrap(this.yaw + Math.max(-top, Math.min(top, d))); this.head.rotation.y = this.yaw - this.car.yaw;
    const l = flat(P.position, this.pos), a = Math.abs(wrap(Math.atan2(P.position.x - this.pos.x, P.position.z - this.pos.z) - this.yaw)); this.inside = P.state !== 'dead' && a < HALF && l < REACH && l > 1.5; this.covered = this.inside && !!noise.cover; const r = noise.heard, loud = P.state !== 'dead' && r > 0.6 && (this.inside ? r > 4.6 || l < NEAR : r > l);
    this.ear = Math.max(0, Math.min(1, this.ear + (loud ? dt / (l < 16 ? 0.5 : 0.75) : -dt * 0.5))); if (this.ear >= 1 && this.rest <= 0) { this.rest = 5; this.ear = 0.4; this.s.heard(this, P.position); }
  }
  draw(l: Glow, far: number, dim: number) { if (this.cut || far > 110) return; const k = Math.min(1, (110 - far) / 30) * dim; l.field(this.pos.x, this.pos.z, this.yaw, HALF, REACH, this.covered ? TONES.safe : this.ear > 0.02 || this.aimT > 0 ? TONES.heard : TONES.horn, k * (this.covered ? 0.24 : 0.31 + this.ear * 0.4)); }
}
export class Horns {
  list: Horn[] = []; busy = false; onCut: (h: Horn) => void = () => {}; onHear: (h: Horn, p: V3, twice: boolean) => void = () => {}; private last = -99;
  constructor(public m: Run) {}
  add(p: Post, cut = false) { const h = new Horn(this, p, cut); this.list.push(h); return h; }
  get live() { return this.list.filter((h) => !h.cut); }
  /** One horn knows the direction. Heard twice in a short time, they know the place. */
  heard(h: Horn, p: V3) { const t = this.m.g.time, twice = t - this.last < 22; this.last = t; h.turn(p); this.onHear(h, p.clone(), twice); }
  /** A sound that all of them near enough turn to. */
  turn(p: V3, r: number, secs = 7) { let n = 0; for (const h of this.live) if (flat(h.pos, p) < r) { h.turn(p, secs); n++; } return n; }
  update(dt: number, noise: Noise) { for (const h of this.list) h.update(dt, noise); }
  /** The horn that hears him best just now. */
  get ear() { let b: Horn | null = null; for (const h of this.list) if (h.ear > 0.02 && (!b || h.ear > b.ear)) b = h; return b; }
  draw(l: Glow, dim = 1) { const c = this.m.g.camera.position; for (const h of this.list) h.draw(l, flat(h.pos, c), dim); }
}
