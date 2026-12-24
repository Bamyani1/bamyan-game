import * as THREE from 'three';
import { G, SOLID } from '../../core/physics';
import type { Game, V3, Vehicle } from '../../core/types';
import type { Rig } from '../../actors/rig';
import type { Camera } from '../../actors/camera';
import { TONES, type Glow } from './glow';
import { aim0, hold, letGo, muzzle, worn } from './hold';
import type { Noise, Source } from './noise';
import { rifle } from './props';
import { V, wrap } from './noise';
/** Something a bullet can meet. `test` gives the distance along the ray, or -1. */
export interface Target { test(o: V3, d: V3, max: number): number; hit(at: V3, d: V3, hidden: boolean): 'down' | 'hurt' | null }
/** What the hero offers to who carries a rifle, see actors/player.ts. */
type Armed = { gun: { aim: boolean } | null; pose: ((r: Rig, dt: number) => void) | null; posed: ((r: Rig) => void) | null; rig: Rig | null; root: THREE.Object3D; ground: boolean; stun: number };
const CLIP = 5, BOLT = 0.92, LOAD = 2.3, FAR = 260;
const BACK = worn('Spine2', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.5, 'ZXY')).setPosition(0.07, -0.08, -0.17));
interface Trail { a: V3; b: V3; t: number }
/** Kaka's rifle in the hands of Jan Mohsen: five shots, a bolt that wants its time, and a sharp report that everybody hears unless a hammer falls at the same moment. */
export class Rifle {
  o = rifle(); clip = CLIP; spare = 20; s = aim0(); private cool = 0; private load = -1; private flashT = 0; private trails: Trail[] = []; private sparks: { p: V3; t: number; r: number }[] = []; private dir = V(); private from = V(); private m = V(); private drawn = false; aiming = false; /** 0..1 grows with movement and shots, shown by the crosshair */ spread = 0; /** seconds since the last hit, for the sign on the crosshair */ hitT = 9; downed = false; shots = 0; hidden = 0;
  constructor(private g: Game, private noise: Noise, private targets: () => Target[], private report: (from: V3, hiddenBy: Source | null) => void) {}
  private get P() { return this.g.player as unknown as Armed & Game['player']; } private get cam() { return this.g.player.camera as unknown as Camera; }
  get out() { return this.drawn; }
  /** In his hands from now on. */
  take() {
    if (this.drawn) return; this.drawn = true; const P = this.P; P.root.add(this.o); this.g.engine.adopt(this.o); P.gun = { aim: false };
    P.posed = (r) => { if (this.slung) r.inHand(this.o, 'Spine2', BACK); };
    P.pose = (r) => { if (this.slung) return; if (!this.o.matrixAutoUpdate) this.o.matrixAutoUpdate = true; this.s.pitch = Math.max(-0.95, Math.min(0.95, this.cam.pitch + this.lift)); this.s.yaw = Math.max(-0.7, Math.min(0.7, wrap(this.cam.yaw - this.g.player.yaw))) * this.s.k; hold(r, this.o, this.s); };
  }
  /** Away: it lies nowhere, and his hands are free. */
  drop() { if (!this.drawn) return; this.drawn = this.aiming = false; const P = this.P; P.gun = null; P.pose = P.posed = null; this.slung = false; letGo(P.rig); this.o.removeFromParent(); this.cam.scope = 0; }
  /** Across his back while he carries something. */ private slung = false; sling(on: boolean) { if (on === this.slung) return; this.slung = on; if (on) { this.load = -1; this.s.load = this.s.k = 0; letGo(this.P.rig); } }
  /** The barrel points from the shoulder to where the eye looks. */ private lift = 0;
  more(n: number) { this.spare += n; }
  private ray(max: number) { const c = this.g.camera; c.updateMatrixWorld(); c.getWorldDirection(this.dir); const back = Math.max(0.2, c.position.distanceTo(this.g.player.position) * 0.86); this.from.copy(c.position).addScaledVector(this.dir, back); let d = max, t: Target | null = null; const w = this.g.physics.raycast(this.from, this.dir, max, SOLID | G.PROP | G.VEHICLE); if (w) d = w.dist; for (const q of this.targets()) { const k = q.test(this.from, this.dir, d + 0.35); if (k >= 0 && k < d + 0.35) { d = k; t = q; } } return { d, t, w: t ? null : w }; }
  /** Is a man in the middle of the view? */ on = false; private look = 0;
  update(dt: number, free: boolean) {
    const g = this.g, P = this.P, inp = g.input, m = inp.mouse; this.hitT += dt; for (const t of this.trails) t.t -= dt; this.trails = this.trails.filter((t) => t.t > 0); for (const s of this.sparks) s.t -= dt; this.sparks = this.sparks.filter((s) => s.t > 0); this.flashT = Math.max(0, this.flashT - dt); if (!this.drawn) return;
    const can = free && !this.slung && P.state === 'foot' && this.cam.mode === 'follow', want = can && m.right && this.load < 0; this.aiming = want; if (P.gun) P.gun.aim = want; this.s.k += ((want || (this.cool > 0.5 && can) ? 1 : 0) - this.s.k) * (1 - Math.exp(-(want ? 15 : 8) * dt)); this.cam.scope += ((want ? 1 : 0) - this.cam.scope) * (1 - Math.exp(-12 * dt)); this.s.kick *= Math.exp(-9 * dt); const v = Math.hypot(P.velocity.x, P.velocity.z), calm = (P.crouching ? 0.12 : 0.24) + Math.min(0.7, v * 0.16) + (want ? 0 : 0.55); this.spread += (calm - this.spread) * (1 - Math.exp(-(calm > this.spread ? 12 : 5) * dt));
    this.cool = Math.max(0, this.cool - dt); const u = this.cool > 0 && this.cool < BOLT - 0.16 ? 1 - this.cool / (BOLT - 0.16) : 0, was = this.s.bolt; this.s.bolt = u > 0 ? Math.sin(Math.PI * Math.min(1, u * 1.1)) : 0; if (was < 0.35 && this.s.bolt >= 0.35 && u < 0.5) g.audio.play('bolt', { pos: P.position, vol: 0.8 });
    if (this.load >= 0) { this.load += dt; this.s.load = Math.min(1, this.load / LOAD) * 0.999; if (this.load >= LOAD) { const n = Math.min(CLIP - this.clip, this.spare); this.clip += n; this.spare -= n; this.load = -1; this.s.load = 0; g.audio.play('bolt', { pos: P.position, vol: 0.9, rate: 1.06 }); } }
    if (can && (inp.pressed('KeyR') || (m.leftHit && !this.clip && this.cool <= 0)) && this.load < 0 && this.clip < CLIP) { if (this.spare > 0) { this.load = 0; g.audio.play('reload', { pos: P.position }); } else if (m.leftHit) g.audio.play('dry', { pos: P.position }); }
    if ((this.look -= dt) <= 0) { this.look = 0.08; this.on = false; if (want) { const r = this.ray(120); this.on = !!r.t; } }
    if (can && m.leftHit && this.cool <= 0 && this.load < 0 && this.clip > 0 && P.stun <= 0) this.fire();
  }
  private fire() {
    const g = this.g, P = this.P, cover = this.noise.covers(g.player.position, true); this.clip--; this.cool = BOLT; this.shots++; if (cover) this.hidden++; const { d, t, w } = this.ray(FAR); const wide = this.aiming ? this.spread * 0.006 : 0.012 + this.spread * 0.02; if (!t && wide > 0) { const a = Math.random() * 6.28, r = Math.random() * wide; this.dir.x += Math.cos(a) * r; this.dir.y += Math.sin(a) * r; this.dir.normalize(); }
    const end = this.from.clone().addScaledVector(this.dir, d); muzzle(this.o, this.m); this.trails.push({ a: this.m.clone(), b: end, t: 0.09 }); this.flashT = 0.07; g.audio.play('rifle', { vol: cover ? 0.55 : 1, rate: 0.98 + Math.random() * 0.04 }); if (!cover) g.audio.play('rifle_far', { pos: P.position, vol: 0.9 });
    this.s.kick = 1; this.spread = Math.min(1.2, this.spread + 0.55); this.cam.pitch += 0.018; this.cam.yaw += (Math.random() - 0.5) * 0.012; this.cam.shake(0.32, 0.18); this.report(g.player.position.clone(), cover);
    if (t) { const k = t.hit(end, this.dir, !!cover); if (k) { this.hitT = 0; this.downed = k === 'down'; g.audio.play(k === 'down' ? 'ui_objective' : 'thud', { vol: 0.35 }); } else this.spark(end); } else if (w) { this.spark(end, w.collider && (w.collider.collisionGroups() >>> 16) & G.VEHICLE ? 0.5 : 0.3); g.audio.play('ricochet', { pos: end, vol: 0.6 }); }
  }
  spark(p: V3, r = 0.35) { this.sparks.push({ p: p.clone(), t: 0.16, r }); }
  draw(l: Glow) { for (const t of this.trails) l.streak(t.a, t.b, 0.022, TONES.fire, (t.t / 0.09) * 0.55); for (const s of this.sparks) l.flash(s.p, s.r * (1.3 - s.t * 3), TONES.spark, s.t * 7, 5, s.p.x * 9); if (this.flashT > 0 && this.drawn) { muzzle(this.o, this.m); l.flash(this.m, 0.42, TONES.fire, this.flashT * 15, 5, this.shots); l.flash(this.m, 1.3, TONES.fire, this.flashT * 2.2); } }
  /** 0..1 while he loads, else -1. */
  get loading() { return this.load < 0 ? -1 : this.load / LOAD; } get ready() { return this.cool <= 0 && this.load < 0; }
  /** A car under a ray, for others who shoot. */
  static car(g: Game, p: V3): Vehicle | null { let b: Vehicle | null = null, d = 4.2; for (const v of g.vehicles.list) { const q = v.position.distanceTo(p); if (q < d) { d = q; b = v; } } return b; }
}
