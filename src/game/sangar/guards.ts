import * as THREE from 'three';
import { G, SOLID } from '../../core/physics';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import type { Run } from '../run';
import { TONES, type Glow } from './glow';
import { aim0, hold, letGo, muzzle } from './hold';
import { flat, V, wrap, type Noise } from './noise';
import { rifle } from './props';
import type { Target } from './rifle';
import { THEM } from './words';
/** The men of the armed group. They walk their rounds, they go and look when they hear or see something, and they shoot when they have found it. */
export type Mind = 'round' | 'look' | 'fight' | 'hunt';
const SIGHT = 17, HALF = 0.64, FIRE = 1.15, HURT = 15;
const a = V(), b = V(), c = V(), d = V();
let serial = 0;
export class Man implements Target {
  n: Person; gun = rifle(true); mind: Mind = 'round'; sus = 0; /** the place of his round he goes to or stands at */ i = 0; private t = 1 + Math.random() * 3; private s = aim0(); /** 0..1 while he takes aim */ aimT = -1; cool = 1 + Math.random(); private eyeT = Math.random() * 0.2; sees = false; private low = false; private going = false; private at: V3 | null = null; private flashT = 0; private moveT = 0; private seenT = 0; private hitT = 0; private done = false; private off: () => void; id = 'guard' + serial++; /** which of the six rounds is his, for the save; -1 for those who come later */ no = -1;
  constructor(private q: Squad, model: 'looter_a' | 'looter_b', look: number, private round: { x: number; z: number; wait?: number; yaw?: number }[], y?: number) {
    const g = q.m.g, p = round[0], P = q.m.person(this.id, model, THEM.one, { x: p.x, z: p.z, y: y ?? g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 }, { look, health: 100 }) as unknown as Person; this.n = P; P.foe = true; P.root.add(this.gun); g.engine.adopt(this.gun);
    P.act = (r: Rig) => { if (P.down) { if (!this.done) letGo(r); return; } hold(r, this.gun, this.s); }; const mark = () => { g.ui.unmark(this.id); g.ui.mark({ id: this.id, pos: () => P.position, kind: 'enemy', facing: q.hot ? undefined : () => P.yaw, sight: SIGHT, near: q.reach(this) } as never); }; mark(); this.mark = mark;
    g.interact.add({ id: this.id, pos: () => P.position, r: 1.75, label: ['Knock him out', 'بی‌هوشش کن'], priority: 6, enabled: () => !P.down && (this.mind === 'round' || this.mind === 'look') && this.behind() && g.player.state === 'foot', run: () => this.felled() }); this.off = () => { g.interact.remove(this.id); g.ui.unmark(this.id); }; q.m.after(this.off);
  }
  mark: () => void;
  private behind() { a.copy(this.q.m.g.player.position).sub(this.n.position); return Math.cos(this.n.yaw) * a.z + Math.sin(this.n.yaw) * a.x < 0.15 && Math.abs(a.y) < 1.2; }
  /** he went down without a sound */ mute = false;
  private felled() { const g = this.q.m.g, P = g.player; this.mute = true; void P.play('punch_r', { upper: true }); this.n.struck(999, P.position, true); g.audio.play('thud', { pos: this.n.position, vol: 0.7 }); this.q.noise.knock(4); this.q.quiet++; }
  get down() { return this.n.down; } get pos() { return this.n.position; }
  /** Head, trunk and legs from where his bones are. */
  test(o: V3, u: V3, max: number) {
    if (this.n.down) return -1; const p = this.n.position; a.subVectors(p, o); const l = a.dot(u); if (l < -1 || l > max + 2) return -1; b.copy(o).addScaledVector(u, l); if (Math.hypot(b.x - p.x, b.z - p.z) > 1.3) return -1; const r = this.n.rig; this.zone = 0; if (!r) return -1; r.bone('Head', c); c.y += 0.07; let k = ball(o, u, c, 0.17); if (k >= 0 && k < max) { this.zone = 3; return k; } r.bone('Spine2', c); r.bone('Pelvis', d); d.y -= 0.05; c.y += 0.12; k = rod(o, u, d, c, 0.29); if (k >= 0 && k < max) { /* breast or belly */ this.zone = o.y + u.y * k > d.y + (c.y - d.y) * 0.45 ? 2 : 1; return k; } c.copy(d); d.set(p.x, p.y + 0.1, p.z); k = rod(o, u, d, c, 0.24); return k >= 0 && k < max ? k : -1;
  }
  private zone = 0;
  hit(_at: V3, u: V3) {
    const g = this.q.m.g, dmg = [40, 62, 100, 200][this.zone]; a.copy(this.n.position).addScaledVector(u, -3); this.n.struck(dmg, a, false); this.aimT = -1; this.hitT = 0.5; if (this.n.down) { g.audio.play('body_fall', { pos: this.n.position }); return 'down' as const; } this.q.raise(g.player.position, this); return 'hurt' as const;
  }
  set(m: Mind) { if (this.mind === m) return; const was = this.mind; this.mind = m; this.t = 0; this.trip++; this.going = false; this.at = null; this.aimT = -1; this.low = false; this.n.faceTo(null); void this.n.play(null); if (m === 'fight' && was !== 'hunt') this.cool = 0.7 + Math.random() * 1.1; }
  /** Only the end of the last walk counts: a new one ends the one before. */
  private trip = 0; private goT = 0; private out = V(); private outT = 0; private gate = -1; /** until then he knows that there is no way through */ private wall = 0;
  private go(x: number, z: number, run: boolean) { const k = ++this.trip; this.going = true; this.goT = this.outT = this.q.m.g.time; this.out.copy(this.n.position); this.low = false; void this.n.play(null); this.n.faceTo(null); void this.n.walkTo(x, z, { run, stop: 0.6 }).then(() => { if (k === this.trip) this.going = false; }); }
  hear(p: V3) { if (this.down || this.mind === 'fight') return; const s = this.mind === 'hunt' ? 'hunt' : 'look'; this.mind = 'round'; this.set(s); this.at = p.clone(); this.t = 0.5 + Math.random() * 0.6; this.n.faceTo(p.clone()); this.sus = Math.max(this.sus, 0.4); }
  update(dt: number) {
    const q = this.q, g = q.m.g, P = g.player, n = this.n, p = n.position; this.flashT -= dt; this.s.kick *= Math.exp(-8 * dt); this.hitT -= dt; if (n.down) { if (!this.done) { this.done = true; this.off(); this.lay(); q.fallen(this); } return; }
    const alive = P.state !== 'dead', far = p.distanceTo(P.position), fight = this.mind === 'fight' || this.mind === 'hunt'; if ((this.eyeT -= dt) <= 0) { this.eyeT = far < 60 ? 0.14 : 0.4; this.sees = alive && this.see(far, fight); } if (this.sees) this.seenT = g.time;
    const ear = q.noise.heard; if (alive && ear > 0 && far < ear && !fight) { if (far < ear * 0.45) this.sus = Math.min(1, this.sus + dt * 0.7); if (this.mind === 'round' && this.t < 90) this.hear(P.position); }
    let up = 0;
    if (!fight) { const range = SIGHT * (P.crouching ? 0.63 : 1) * q.gloom; this.sus = Math.max(0, Math.min(1, this.sus + (this.sees ? (1.35 - far / range) * (P.crouching ? 0.8 : 1.6) : -0.3) * dt)); if (this.sees && this.sus > 0.3) { n.faceTo(P.position.clone()); this.t = Math.max(this.t, 1); if (this.going) this.go(p.x, p.z, false); } if (this.sus >= 1) { q.raise(P.position, this, true); return; } if (!this.going) this.t -= dt; /* he stands a while where he arrives */ if (this.mind === 'look') this.search(); else this.walk(); up = this.mind === 'look' ? 0.35 : 0; }
    else up = this.battle(dt, far);
    this.s.k += (up - this.s.k) * (1 - Math.exp(-7 * dt)); if (up > 0.9) { a.copy(q.known).setY(q.known.y + 1.1); this.s.pitch += (Math.atan2(a.y - p.y - 1.35, Math.max(1, flat(a, p))) - this.s.pitch) * Math.min(1, dt * 8); this.s.yaw = Math.max(-0.5, Math.min(0.5, wrap(Math.atan2(a.x - p.x, a.z - p.z) - n.yaw))); } else { this.s.yaw *= Math.exp(-6 * dt); this.s.pitch *= Math.exp(-6 * dt); }
  }
  private see(far: number, fight: boolean) {
    const g = this.q.m.g, P = g.player, n = this.n; const range = fight ? (this.q.hot ? 62 : 36) * this.q.gloom : SIGHT * (P.crouching ? 0.63 : 1) * this.q.gloom; if (far > range) return false; a.copy(n.position); a.y += this.low ? 1.1 : 1.6; b.copy(P.position); b.y += P.crouching ? 0.85 : 1.35; c.subVectors(b, a); const l = c.length(); c.divideScalar(l || 1); if (c.x * Math.sin(n.yaw) + c.z * Math.cos(n.yaw) < Math.cos(fight ? 1.35 : HALF) && far > (P.crouching ? 0.7 : 1.6)) return false; return !g.physics.raycast(a, c, l - 0.4, fight ? SOLID : SOLID | G.VEHICLE);
  }
  /** Seconds until he leaves the place he goes to or stands at. */
  get rest() { const q = this.round[this.i]; return this.mind !== 'round' ? 0 : Math.max(0, this.t) + (this.going ? flat(this.n.position, q) / 1.35 : 0); }
  private walk() { if (this.t > 0 || this.going) return; const r = this.round; if (r.length < 2) { this.t = 3 + Math.random() * 3; const y = (r[0].yaw ?? 0) + (Math.random() - 0.5) * 1.5, p = this.n.position; if (flat(p, r[0]) > 1.2) return this.go(r[0].x, r[0].z, false); this.n.faceTo(V(p.x + Math.sin(y) * 5, p.y + 1.4, p.z + Math.cos(y) * 5)); return; } this.i = (this.i + 1) % r.length; const q = r[this.i]; this.t = q.wait ?? 2.5 + Math.random() * 2; this.go(q.x, q.z, false); }
  private search() { if (this.t > 0 || this.going) return; if (this.at) { const p = this.at; this.at = null; const k = this.n.position, l = flat(p, k); this.t = 1.2; if (l > 2.5) this.go(k.x + ((p.x - k.x) * (l - 1.6)) / l, k.z + ((p.z - k.z) * (l - 1.6)) / l, false); this.left = 3; return; } if (this.left-- > 0) { const y = this.n.yaw + 1.7 + Math.random() * 1.6, p = this.n.position; this.n.faceTo(V(p.x + Math.sin(y) * 5, p.y + 1.4, p.z + Math.cos(y) * 5)); this.t = 1.3 + Math.random(); return; } this.sus = 0.1; this.set('round'); this.i = this.round.length - 1; }
  private left = 0;
  private here = V(); private hereT = 0;
  private battle(dt: number, far: number) {
    const q = this.q, g = q.m.g, P = g.player, p = this.n.position; this.cool -= dt; this.moveT -= dt; if (this.sees || !q.hot || flat(p, this.here) > 9) { this.here.copy(p); this.hereT = g.time; } else if (g.time - this.hereT > 18 && far > 5) { /* he found no way out of a yard */ this.hereT = g.time - 14; const d = q.wayRound(this); if (d) { this.trip++; this.going = false; p.set(d[0], g.world.floorAt(d[0], d[1]), d[1]); this.here.copy(p); this.hereT = g.time; q.saw(P.position); this.set('hunt'); this.go(P.position.x + 4, P.position.z, true); return 0; } } if (this.sees && P.state !== 'dead') { q.saw(P.position); if (this.mind === 'hunt') this.set('fight'); }
    if (this.going && g.time - this.outT > 4) { if (flat(p, this.out) < 3) this.way(); else { this.out.copy(p); this.outT = g.time; } }
    const lost = g.time - q.knownT; if (this.mind === 'fight' && lost > 6.5) this.set('hunt'); if (this.mind === 'hunt') return this.hunt();
    if (this.aimT >= 0) { /* he shows for a moment that he is about to shoot */ this.n.faceTo(q.known); if (!this.sees && lost > 0.5) { this.aimT = -1; this.cool = 0.5; q.free(this); return 1; } this.aimT += dt / (FIRE + (far > 30 ? 0.3 : 0)); if (this.aimT >= 1) { this.fire(far); this.aimT = -1; this.cool = 1.5 + Math.random() * 1.5; q.free(this); if (Math.random() < 0.4) this.moveT = 0; } return 1; }
    if (this.going) { /* he ran nearer to see him, and now he does */ if (this.sees && (this.near || g.time - this.goT > 3.5)) { this.near = false; this.go(p.x, p.z, false); } return 0.3; } if (!this.sees && !q.hot && g.time - this.seenT > 4 && g.time > this.wall && flat(p, q.known) > 9) { /* a wall between them: he comes nearer */ this.near = true; this.moveT = 5; const w = Math.random() * 6.28; this.go(q.known.x + Math.cos(w) * 6, q.known.z + Math.sin(w) * 6, true); return 0.3; } this.near = false; if (this.moveT <= 0 || (far > 42 && this.sees)) { this.moveT = 5 + Math.random() * 5; const s = q.shelter(this); if (s) { this.go(s.x, s.z, true); return 0.3; } }
    this.n.faceTo(q.known); if (this.cool <= 0 && this.sees && this.hitT <= 0 && q.ask(this)) { this.kneel(false); this.aimT = 0; g.audio.play('bolt', { pos: p, vol: 0.5 }); return 1; } this.kneel(this.cool > 0.4); return 0.75;
  }
  private near = false;
  /** Houses in between and no way found: first to the opening between them that leads there, else he waits. */
  private way() { const p = this.n.position, k = this.q.known; let b = -1, d = 1e9; this.q.gates.forEach(([x, z], i) => { const a = flat(p, { x, z }), l = a + flat(k, { x, z }); if (i !== this.gate && a > 3 && a < 60 && l < d) { d = l; b = i; } }); this.gate = b; if (b >= 0) return this.go(this.q.gates[b][0], this.q.gates[b][1], true); this.wall = this.q.m.g.time + 12; this.go(p.x, p.z, false); }
  private kneel(on: boolean) { if (on === this.low) return; this.low = on; void this.n.play(on ? 'crouch_idle' : null, { loop: true }); }
  /** He has lost him: slowly to the last place, then round about it. */
  private hunt() { const q = this.q, g = q.m.g; if (this.going) return 0.6; const p = q.known, l = flat(p, this.n.position); if (g.time - q.knownT > 17 && !q.hot) { this.set('round'); this.sus = 0.3; return 0; } if ((this.t -= 0.016) > 0) return 0.6; if (g.time < this.wall) { this.n.faceTo(p); return 0.6; } this.t = 0.6 + Math.random(); const r = l > 14 ? 5 : 11, w = Math.random() * 6.28; this.go(p.x + Math.cos(w) * Math.random() * r, p.z + Math.sin(w) * Math.random() * r, l > 30); return 0.6; }
  private fire(far: number) {
    const q = this.q, g = q.m.g, P = g.player; muzzle(this.gun, a); this.flashT = 0.08; this.s.kick = 1; g.audio.play('shot_grey', { pos: a, vol: 1 }); b.copy(P.position); b.y += P.crouching ? 0.75 : 1.2; c.subVectors(b, a); const l = c.length(); c.divideScalar(l); const v = Math.hypot(P.velocity.x, P.velocity.z), wall = g.physics.raycast(a, c, l - 0.35, SOLID); const good = (0.86 - Math.min(0.45, far * 0.0105)) * (v > 3 ? 0.6 : v > 1.2 ? 0.75 : 1) * (P.crouching ? 0.72 : 1) * (0.55 + 0.45 * q.gloom) * (q.lit ? 1.25 : 0.85) * (g.time - this.seenT < 0.6 ? 1 : 0.4);
    if (!wall && Math.random() < good) { d.copy(P.position).addScaledVector(c.setY(0).normalize(), -3); P.damage(HURT + Math.random() * 5, d.clone()); q.hurt(this.n.position); q.trail(a, b); } else { const e = b.clone(); if (wall) e.copy(wall.point); else { e.x += (Math.random() - 0.5) * 1.6; e.z += (Math.random() - 0.5) * 1.6; e.y += (Math.random() - 0.3) * 0.9; g.audio.play('whizz', { pos: P.position, vol: 0.7 }); c.subVectors(e, a).normalize(); e.addScaledVector(c, 7); } q.trail(a, e); }
  }
  private lay() { const g = this.q.m.g, r = this.n.rig; letGo(r); this.gun.updateWorldMatrix(true, false); g.scene.attach(this.gun); const p = this.n.position, w = this.n.yaw + 1.2; this.gun.position.set(p.x + Math.sin(w) * 0.75, g.world.floorAt(p.x, p.z, p.y + 0.5) + 0.035, p.z + Math.cos(w) * 0.75); this.gun.rotation.set(0, w + 0.7, Math.PI / 2); this.q.m.after(() => this.gun.removeFromParent()); }
  /** A lamp on his chest: it shows where he looks. */
  draw(l: Glow) { const n = this.n, g = this.q.m.g; if (!n.down && n.rig && n.position.distanceToSquared(g.camera.position) < 8100) { const y = n.yaw, s = Math.sin(y), c = Math.cos(y); n.rig.bone('Spine2', a); a.x += s * 0.2; a.z += c * 0.2; a.y += 0.1; b.subVectors(g.camera.position, a); const f = Math.max(0, (b.x * s + b.z * c) / (b.length() || 1)); l.flash(a, 0.06 + f * 0.07, TONES.lamp, 0.3 + f * 1.1); l.flash(a, 0.8, TONES.lamp, 0.03 + f * 0.05); l.field(n.position.x, n.position.z, y, 0.42, 9, TONES.lamp, 0.2, true); } if (this.flashT > 0) { muzzle(this.gun, a); l.flash(a, 0.34, TONES.fire, this.flashT * 13, 5, serial); } }
}
type V3 = THREE.Vector3;
const oc = V(), ab = V(), ao = V(), cr = V(), pp = V();
/** Ray against a ball and against a round bar; distance or -1. */
export const ball = (o: V3, u: V3, m: V3, r: number) => { oc.subVectors(o, m); const k = oc.dot(u), q = oc.lengthSq() - r * r, h = k * k - q; if (h < 0) return -1; const t = -k - Math.sqrt(h); return t > 0 ? t : q < 0 ? 0 : -1; };
export const rod = (o: V3, u: V3, m: V3, n: V3, r: number) => { ab.subVectors(n, m); const L = ab.length() || 1; ab.divideScalar(L); ao.subVectors(o, m); cr.crossVectors(u, ab); const s = cr.length(); if (s < 1e-4) return -1; const gap = Math.abs(ao.dot(cr)) / s; if (gap > r) return -1; const uu = u.dot(ab), t = (ao.dot(ab) * uu - ao.dot(u)) / (1 - uu * uu), w = t * uu + ao.dot(ab); pp.copy(o).addScaledVector(u, t); if (w < -0.05 || w > L + 0.05 || t < 0) return -1; return Math.max(0, t - Math.sqrt(r * r - gap * gap)); };
/** All of them together: what one knows, the others know too. */
export class Squad {
  /** A searchlight is on him: they shoot better. */ lit = false;
  /** Where the lanes and yards behind the houses open on the road. */ gates: [number, number][] = []; /** Doors they come out of. */ doors: [number, number][] = [];
  men: Man[] = []; known = V(); knownT = -99; /** the fight is on: nobody goes home */ hot = false; quiet = 0; /** 1 with the lamps on, less in the dark */ gloom = 1; private turn: Man[] = []; most = 2; private trails: { a: V3; b: V3; t: number }[] = []; /** where the last bullet that hit came from */ from: V3 | null = null; fromT = 0; onFallen: (m: Man) => void = () => {}; onRaise: (p: V3, by: Man | null, seen: boolean) => void = () => {}; reach: (m: Man) => number = () => 60;
  constructor(public m: Run, public noise: Noise) {}
  add(round: { x: number; z: number; wait?: number; yaw?: number }[], y?: number) { const i = this.men.length, k = new Man(this, i % 2 ? 'looter_b' : 'looter_a', 50 + (i % 5), round, y); this.men.push(k); return k; }
  get alive() { return this.men.filter((q) => !q.down); } get angry() { return this.men.some((q) => !q.down && (q.mind === 'fight' || q.mind === 'hunt')); } get sus() { let t = 0; for (const q of this.men) if (!q.down && (q.mind === 'round' || q.mind === 'look')) t = Math.max(t, q.sus); return t; }
  saw(p: V3) { this.known.copy(p); this.knownT = this.m.g.time; }
  /** Everybody within call takes up the fight. */
  raise(p: V3, by: Man | null, seen = false, r = 48) { this.saw(p); const o = by?.pos ?? p; let any = false; for (const q of this.men) if (!q.down && q.mind !== 'fight' && (q === by || q.pos.distanceTo(o) < r)) { q.set('fight'); any = true; } if (any || seen) this.onRaise(p, by, seen); }
  rouse(p: V3, r: number) { let n = 0; for (const q of [...this.men].sort((x, y) => x.pos.distanceToSquared(p) - y.pos.distanceToSquared(p))) if (!q.down && q.mind !== 'fight' && q.pos.distanceTo(p) < r && n++ < 2) q.hear(p); return n; }
  /** Two shoot at a time, the others keep their heads down. */
  ask(q: Man) { this.turn = this.turn.filter((o) => !o.down && o.aimT >= 0); if (this.turn.length >= this.most) return false; this.turn.push(q); return true; }
  free(q: Man) { this.turn = this.turn.filter((o) => o !== q); }
  fallen(q: Man) { this.free(q); this.onFallen(q); }
  hurt(p: V3) { this.from = p.clone(); this.fromT = 1.6; }
  trail(p: V3, q: V3) { this.trails.push({ a: p.clone(), b: q.clone(), t: 0.1 }); }
  /** A place where he can kneel behind something and stand up to shoot. */
  shelter(q: Man): { x: number; z: number } | null {
    const g = this.m.g, W = g.world, k = this.known, p = q.pos; let best = -1e9, r: { x: number; z: number } | null = null; for (let i = 0; i < 9; i++) { const w = Math.random() * 6.28, l = 3 + Math.random() * 11, x = p.x + Math.cos(w) * l, z = p.z + Math.sin(w) * l, y = W.floorAt(x, z, p.y + 0.6); if (Math.abs(y - p.y) > 1.4) continue; const e = flat({ x, z }, k); if (e < 9) continue; const nav = (q.n as unknown as { c: { nav: { solid(x: number, z: number, y: number): boolean } } }).c.nav; if (nav.solid(x, z, y)) continue;
      a.set(x, y + 0.65, z); b.copy(k).setY(k.y + 1.1).sub(a); const L = b.length(); b.divideScalar(L); const hid = !!g.physics.raycast(a, b, Math.min(L, 5), SOLID | 16 | 32); a.y = y + 1.5; b.copy(k).setY(k.y + 1.1).sub(a).normalize(); const open = !g.physics.raycast(a, b, L - 0.6, SOLID); let s = (hid ? 3 : 0) + (open ? 2.4 : 0) - Math.abs(e - 22) * 0.07 - l * 0.05; for (const o of this.men) if (o !== q && !o.down && flat(o.pos, { x, z }) < 3) s -= 2; if (s > best) { best = s; r = { x, z }; } } return r;
  }
  /** The fight must not wait for a man who is stuck behind the houses: while nobody looks he takes the way round and comes out of a door on the road. */
  wayRound(q: Man): [number, number] | null {
    const g = this.m.g, P = g.player.position, cam = g.camera; const unseen = (x: number, y: number, z: number) => { a.set(x, y + 1.2, z).sub(cam.position); const l = a.length(); a.divideScalar(l); cam.getWorldDirection(b); return b.dot(a) < 0.45 || !!g.physics.raycast(cam.position, a, l - 0.4, SOLID); }; const k = q.pos; if (!unseen(k.x, k.y, k.z)) return null;
    return [...this.doors].filter(([x, z]) => { const l = flat({ x, z }, P); return l > 26 && unseen(x, g.world.floorAt(x, z), z); }).sort((m, n) => flat({ x: m[0], z: m[1] }, P) - flat({ x: n[0], z: n[1] }, P))[0] ?? null;
  }
  update(dt: number) { this.fromT = Math.max(0, this.fromT - dt); for (const t of this.trails) t.t -= dt; this.trails = this.trails.filter((t) => t.t > 0); for (const q of this.men) q.update(dt); }
  draw(l: Glow) { for (const t of this.trails) l.streak(t.a, t.b, 0.02, TONES.fire, t.t * 4); for (const q of this.men) q.draw(l); }
}
