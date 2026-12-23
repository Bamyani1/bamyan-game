import * as THREE from 'three';
import type { VehicleAi } from '../core/types';
import { SOLID } from '../core/physics';
import { Path, type Edge } from './roads';
import { clamp, wrap } from './specs';
import type { Car, Ctx } from './car';
const o = [0, 0, 0, 0, 0, 0], pr = [0, 0], P = new THREE.Vector3(), Q = new THREE.Quaternion(), P2 = new THREE.Vector3(), Q2 = new THREE.Quaternion(), dv = new THREE.Vector3(), ro = new THREE.Vector3();
/** Drives one vehicle: along a line (traffic, path, flee) or straight at a target (chase). Far from the player it slides the body along the line; near the player it uses the pedals. */
export class Brain {
  mode: VehicleAi['mode'] | 'traffic'; path: Path | null = null; s = 0; lat = 0; dodge = 0; private dodgeT = 0; waiting = false; v = 0; done = false; private think = Math.random() * 0.1; private vt = 0; private gap = 1e9; private blocker: unknown = null; private blocked = 0; private stuck = 0; private rev = 0; private tries = 0; private ghost = 0; private yawOff = 0; private yOff = 0; private wob = 0; private boost = 0; private repath = 0; private honk = 0; private direct = false; edges: Edge[] = []; private nextTry = 0;
  /** chase: offset from the target in its own frame, set by the police to box in. */ slot: [number, number] | null = null; cruise = 1; stopped = 0;
  constructor(private c: Car, public ai: VehicleAi | null, private x: Ctx, edge?: Edge, k = 0) {
    this.mode = ai ? ai.mode : 'traffic'; if (edge) { this.edges = [edge]; this.grow(); this.s = Math.max(0, this.path!.project(c.position.x, c.position.z, 0, 1e9, pr)); this.cruise = 0.85 + Math.random() * 0.25; void k; }
    if (ai && (ai.mode === 'path' || ai.mode === 'flee') && ai.points?.length && c.trip?.points === ai.points && c.trip.path) { this.path = c.trip.path; this.s = c.trip.path.project(c.position.x, c.position.z, c.trip.s, 60, pr); this.lat = pr[0]; } else if (ai && (ai.mode === 'path' || ai.mode === 'flee') && ai.points?.length) { const p = c.position; let pts = ai.points; if (Math.hypot(pts[0][0] - p.x, pts[0][1] - p.z) > 12) pts = [[p.x, p.z], ...pts]; if (ai.loop) pts = [...pts, pts[0]]; this.line(x.roads.expand(pts), ai.speed ?? (ai.mode === 'flee' ? 21 : 11)); c.trip = { points: ai.points, path: this.path, s: this.s }; }
    this.v = Math.max(0, c.speed);
  }
  private line(pts: [number, number][], speed: number) { const fl = this.mode !== 'path' && this.mode !== 'traffic'; if (pts.length < 2) { this.path = null; return; } const W = this.x.g.world; const rows = pts.map((p) => [p[0], p[1], W.nearestRoad(p[0], p[1], 9, 3)?.road.w ?? 4, speed, 0]); this.path = new Path(rows, fl ? 0.06 : 0.24, fl ? 5.2 : 2.6, fl ? 5 : 2.6, !!this.ai?.loop); this.s = this.path.project(this.c.position.x, this.c.position.z, 0, 60, pr); this.lat = pr[0]; }
  /** Traffic: keep 160 m or more of road ahead; `behind` is what is already driven. */
  private grow(behind = 0) {
    const R = this.x.roads, roads = this.x.g.world.j.roads; let guard = 0; const len = () => this.edges.reduce((s, e) => s + R.len[e.i], 0);
    while ((this.edges.length < 3 || len() - behind < 160) && guard++ < 14) { const e = this.edges[this.edges.length - 1], n = R.other(e); const opts: Edge[] = [], ws: number[] = [], late = this.edges.slice(-9); for (const i of R.adj[n]) { if (!R.live[i] || i === e.i) continue; const r = roads[i], fwd = r.a === n; if (r.oneway && !fwd) continue; if (this.c.spec.mass > 3000 && r.w < 5) continue; if (!this.edgeClear(i)) continue; opts.push({ i, fwd }); ws.push(late.some((q) => q.i === i) ? 0.001 : r.cls === 'primary' ? 6 : r.cls === 'secondary' ? 5 : r.cls === 'tertiary' ? 3 : r.cls === 'unclassified' ? 2 : 0.7); } if (!opts.length) { if (roads[e.i].oneway) break; this.edges.push({ i: e.i, fwd: !e.fwd }); continue; } let t = Math.random() * ws.reduce((a, b) => a + b, 0), j = 0; while (j < ws.length - 1 && (t -= ws[j]) > 0) j++; this.edges.push(opts[j]); }
    const pts: number[][] = []; for (let i = 0; i < this.edges.length; i++) { const e = this.edges[i], q = R.points(e), pe = this.edges[i - 1]; if (pe && pe.i === e.i) { const l = q[0], m = q[1] ?? l; const dx = l[0] - m[0], dz = l[1] - m[1], d = Math.hypot(dx, dz) || 1; for (const [f, r] of [[3, 1.5], [6, 0], [3, -1.5]]) pts.push([l[0] + (dx / d) * f + (dz / d) * r * 2, l[1] + (dz / d) * f - (dx / d) * r * 2, 3, 3, 0]); } for (const p of pts.length && !(pe && pe.i === e.i) ? q.slice(1) : q) pts.push(p); } this.path = new Path(pts, 0.24, 2.2, 1.9);
  }
  private edgeClear(i: number) { const W = this.x.g.world, p = W.j.roads[i].p; if (!W.clear.length) return true; for (let k = 0; k < p.length; k += 6) if (!W.isClear(p[k], p[k + 2], 1)) return false; return true; }
  stop() { this.done = true; }
  onHit(pw: number, by: Car | null) { if (this.mode === 'flee' && by && pw > 2) { this.wob = 0.9; this.boost = 2.6; } else if (this.mode === 'traffic' && by?.driver === 'player') { this.honk = 0.6; this.stopped = 2.5; } }
  update(dt: number) {
    const c = this.c; if (c.dead) return; if (this.stopped > 0) this.stopped -= dt; if (this.mode === 'park') { this.brakeOnly(); return; } if (this.mode === 'flee' && c.health <= 0) { this.brakeOnly(); return; }
    const me = this.x.me(), far = Math.hypot(me.x - c.position.x, me.z - c.position.z); if ((this.think -= dt) <= 0) { this.think = 0.09 + Math.random() * 0.03; this.plan(me, far); }
    if (this.mode === 'chase' && this.direct) { if (c.kin) c.setKin(false, this.v); this.driveDirect(dt); return; } if (!this.path || this.done) { this.brakeOnly(); return; }
    this.ghost -= dt; const near = far < (c.kin ? 56 : 66) || (this.mode === 'flee' && far < 85) || (this.x.g.time - c.lastHit < 6 && far < 130); const wantKin = this.ghost > 0 || !near;
    if (wantKin && !c.kin) this.toKin(); else if (!wantKin && c.kin && Math.abs(this.lat) < 6) { c.setKin(false, this.v); c.prev(); } if (c.kin) this.slide(dt); else this.pedals(dt);
  }
  private toKin() { const c = this.c, p = this.path!; this.s = p.project(c.position.x, c.position.z, this.s, 40, pr); if (pr[1] > (this.mode === 'flee' ? 30 : 14) && !(c.camD > 60 || !c.seen)) return; if (c.flipped) c.recover(); this.lat = pr[0]; this.v = Math.max(0, c.speed); this.poseAt(this.s, this.lat, P, Q); this.yOff = clamp(c.position.y - P.y, -1, 1.5); const y0 = c.yaw; dv.set(0, 0, 1).applyQuaternion(Q); this.yawOff = wrap(y0 - Math.atan2(dv.x, dv.z)); c.setKin(true); }
  private poseAt(s: number, lat: number, p: THREE.Vector3, q: THREE.Quaternion) { const L = this.path!, c = this.c; L.at(s + c.zf, o, lat); const fx = o[0], fz = o[1]; L.at(s + c.zr, o, lat); let dx = fx - o[0], dz = fz - o[1]; const l = Math.hypot(dx, dz); if (l < 0.3) { dx = o[2]; dz = o[3]; } const y = Math.atan2(dx, dz); L.at(s, o, lat); c.pose(o[0], o[1], y, p, q); }
  /** Far movement: along the line, no forces. */
  private slide(dt: number) {
    const c = this.c, L = this.path!; const acc = this.mode === 'traffic' ? 2 : 4.5; this.v += clamp(this.vt - this.v, -7 * dt, acc * dt); if (this.v < 0.02 && this.vt < 0.05) this.v = 0; this.s += this.v * dt; const target = this.dodge, k = clamp(target - this.lat, -1.8 * dt, 1.8 * dt); if (this.v > 0.2 || Math.abs(this.lat - target) > 2) this.lat += k; const f = Math.exp(-3 * dt); this.yawOff *= f; this.yOff *= f; if (this.v === 0 && Math.abs(this.yawOff) < 1e-3 && Math.abs(this.yOff) < 1e-3) { c.prev(); c.speed = 0; this.ends(); return; }
    c.prev(); this.poseAt(this.s, this.lat, P, Q); if (Math.abs(this.yawOff) > 1e-3) Q.premultiply(Q2.setFromAxisAngle(dv.set(0, 1, 0), this.yawOff)); P.y += this.yOff; c.kinMove(P, Q, this.v, Math.atan(o[5] * c.wb)); this.ends(); if (Math.random() < dt * 2) c.surface = this.x.roads.deck(P.x, P.z) !== null ? 'wood' : this.x.g.world.surfaceAt(P.x, P.z);
  }
  private ends() {
    const L = this.path!; if (this.mode === 'traffic') { if (L.len - this.s < 75) { const R = this.x.roads; let cut = 0, i = 0; const lat = this.lat; while (i < this.edges.length - 2) { const l = R.len[this.edges[i].i]; if (cut + l > this.s - 12) break; cut += l; i++; } this.edges.splice(0, i); this.grow(Math.max(0, this.s - cut)); const p = this.c.position; this.s = this.path!.project(p.x, p.z, Math.max(0, this.s - cut), 60, pr); this.lat = this.c.kin ? pr[0] : lat; if (this.path!.len - this.s < 8) this.done = true; } } else if (!L.loop && this.s > L.len - 1.5) { this.done = true; this.v = 0; }
  }
  /** Near movement: steering, throttle and brake through the physics. */
  private pedals(dt: number) {
    const c = this.c, L = this.path!, C = c.ctl, p = c.position; this.s = L.project(p.x, p.z, this.s, 22, pr); this.lat = pr[0]; if (pr[1] > 25) { this.s = L.project(p.x, p.z, this.s, 150, pr); if (pr[1] > 60) this.s = L.project(p.x, p.z, 0, 1e9, pr); } if (c.trip?.path === L) c.trip.s = this.s; this.ends(); if (this.done) { this.brakeOnly(); return; } const v = c.speed, fl = this.mode === 'flee';
    if (this.rev > 0) { this.rev -= dt; C.gas = -0.55; C.brake = 0; C.hand = false; C.steer = clamp(-Math.sign(this.aim(5)) * 0.9, -1, 1); this.v = 0; if (this.rev <= 0) this.stuck = 0; return; }
    const la = (fl ? 5 + v * 0.42 : 3.2 + v * 0.5) + c.spec.mass / 4000; const e = this.aim(la); const dist = Math.hypot(o[0] - p.x, o[1] - p.z); let st = Math.atan2(2 * c.wb * Math.sin(e), Math.max(2, dist)); if (this.wob > 0) { this.wob -= dt; st += Math.sin(this.wob * 13) * 0.09 * this.wob; } const lim = Math.min(c.spec.steer, Math.atan((c.wb * 7.5) / Math.max(1, v * v)) + 0.045); C.steer = clamp(st / lim, -1, 1); C.hand = false;
    const off = Math.abs(e) > 0.9 ? 4 : 1e9; const vt = Math.min(this.vt, off); this.v = v; const er = vt - v; if (vt < 0.15 && v < 1.2) { C.gas = 0; C.brake = 0.8; } else { C.gas = clamp(er * (fl ? 0.9 : 0.5) + 0.12 + (vt > 0.3 ? c.fwd.y * 3 : 0), 0, fl ? 1 : 0.75); C.brake = er < -0.8 ? clamp(-er * 0.2, 0.05, 1) : 0; if (C.brake) C.gas = 0; }
    if (vt > 1 && Math.abs(v) < 0.5 && !this.waiting) { this.stuck += dt; if (this.stuck > (fl ? 1.2 : 2.6)) { this.stuck = 0; if (++this.tries % 3 === 0 || pr[1] > 9) { this.ghost = 3; } else this.rev = 1.3; } } else if (v > 3) { this.stuck = 0; if (this.tries && Math.random() < dt * 0.1) this.tries = 0; }
  }
  /** Angle to the point `la` metres ahead on the line; leaves the point in `o`. */
  private aim(la: number) { const c = this.c; this.path!.at(Math.min(this.path!.len, this.s + la), o, this.dodge); return wrap(Math.atan2(o[0] - c.position.x, o[1] - c.position.z) - c.yaw); }
  private brakeOnly() { const c = this.c; this.v = Math.max(0, this.v * 0.96 - 0.05); if (c.kin) { if (this.v > 0.1 && this.path && !this.done) { this.vt = 0; this.slide(1 / 60); return; } c.prev(); c.speed = 0; this.v = 0; if (Math.hypot(this.x.me().x - c.position.x, this.x.me().z - c.position.z) < 56) c.setKin(false); return; } c.ctl.gas = 0; c.ctl.steer = 0; c.ctl.brake = c.speed > 0.4 ? 0.7 : 1; c.ctl.hand = false; }
  // ---- decisions, about ten times a second
  private plan(me: THREE.Vector3, far: number) {
    const c = this.c, g = this.x.g, T = 0.1; this.honk -= T; this.waiting = false; if (this.mode === 'chase') { this.planChase(me, T); if (this.direct) return; } const L = this.path; if (!L) return; L.at(this.s + 1, o); let v = o[4] * (this.mode === 'traffic' ? this.cruise : 1);
    if (this.mode === 'flee') { // rubber band on the gap to the player
      const sp = this.ai!.speed ?? 21; const k = far < 18 ? 1.3 : far < 35 ? 1.15 : far < 65 ? 1 : far < 95 ? 0.8 : far < 125 ? 0.6 : 0.36; this.boost -= T; v = Math.min(v, sp); v = Math.min(sp * 1.35, v * Math.min(1.12, k) * (k > 1.12 && o[4] > sp * 0.9 ? k / 1.12 : 1)); if (this.boost > 0) v *= 1.08; if (far > 135) v = Math.min(v, 5); if (c.health < c.maxHealth * 0.3) v *= 0.82; }
    if (this.mode !== 'path' || !this.ai?.loop) { const left = L.len - this.s; if (this.mode !== 'traffic') v = Math.min(v, Math.sqrt(2 * 3 * Math.max(0, left - 1)) + 0.2); }
    if (this.mode === 'traffic') v = Math.min(v, this.turn(L)); this.look(me, v, far); const sb = this.mode === 'flee' ? 6 : 3.6; const stand = this.mode === 'flee' ? 0.5 : 2.2; if (this.gap < 1e8) { const room = Math.max(0, this.gap - stand); v = Math.min(v, Math.sqrt(2 * sb * 0.7 * room + this.bv * this.bv)); if (room < 0.3 && this.bv < 0.4) v = 0; }
    if (this.mode === 'flee' && this.ghost > 0) v = Math.min(v, 4.5); /* pushing through a jam */ if (this.stopped > 0 && this.mode === 'traffic') v = 0; this.vt = v; this.unblock(T, far);
  }
  private bv = 0; /** waiting at a roundabout */ hold = false; /** place in the line behind a waiting car */ queue = 0; private cross = false;
  /** Speed allowed by the tiny roundabouts: wait at the edge until the one inside is out. */
  private turn(L: Path) {
    const c = this.c, now = this.x.g.time; let v = 1e9; this.hold = false; this.cross = false;
    for (const r of this.x.roads.rings) {
      const d = Math.hypot(r.x - c.position.x, r.z - c.position.z); if (d > r.r + 45) { if (r.who === c) r.who = null; continue; } const w = r.who as Car | null; if (w && w !== c && (w.gone || w.dead || w.driver !== 'ai' || now - r.t > 14)) r.who = null;
      let e = -1; for (let q = 0; q <= 28; q += 2) { L.at(this.s + q, o); if (Math.hypot(o[0] - r.x, o[1] - r.z) < r.r + 1.5) { e = q; break; } }
      if (r.who === c) { if (d < r.r + 1) r.in = true; if ((r.in && d > r.r + c.model.hl + 1) || (e < 0 && d > r.r + 6)) r.who = null; else this.cross = true; continue; } if (e < 0 || d < r.r + 1.5) continue;
      if (!r.who && !this.queue) { if (e < 12) { r.who = c; r.in = false; r.t = now; this.cross = true; } continue; } const room = e - c.model.hl - 3; v = Math.min(v, room < 0.4 ? 0 : Math.sqrt(5 * room)); if (room < 3) { this.hold = true; this.waiting = true; }
    }
    return v;
  }
  /** Nearest thing in the lane ahead: sets gap, bv (its speed along the lane) and blocker. */
  private look(me: THREE.Vector3, v: number, far: number) {
    const c = this.c, L = this.path!, reach = clamp(7 + (c.speed * c.speed) / 5 + v * 0.8, 9, this.mode === 'flee' ? 34 : 46), hw = Math.min(c.model.hw, 1.3) + (this.mode === 'flee' ? 0.25 : 0.4); this.gap = 1e9; this.blocker = null; this.bv = 0; const n = Math.ceil(reach / 2); const lx = LX, lz = LZ; for (let i = 0; i <= n; i++) { const s = this.s + c.model.hl + i * 2; if (!L.loop && s > L.len + 4) { lx[i] = 1e9; continue; } const w = Math.min(1, (i * 2 + 2) / 9); L.at(s, o, this.dodge * w + this.lat * (1 - w)); lx[i] = o[0]; lz[i] = o[1]; if (i === 1) { TX[0] = o[2]; TX[1] = o[3]; } }
    const test = (x: number, z: number, r: number, vx: number, vz: number, who: unknown) => { const dx = x - c.position.x, dz = z - c.position.z; if (dx * dx + dz * dz > (reach + 8) ** 2 || dx * c.fwd.x + dz * c.fwd.z < c.model.hl * 0.6) return; const R2 = (hw + r) ** 2; for (let i = 0; i <= n; i++) { const a = x - lx[i], b = z - lz[i]; if (a * a + b * b < R2) { const g = Math.max(0, i * 2 - r * 0.5); if (g < this.gap) { this.gap = g; this.blocker = who; this.bv = Math.max(0, vx * TX[0] + vz * TX[1]); } return; } } };
    if (this.mode !== 'flee' || this.ghost <= 0) for (const q of this.x.list) { if (q === c) continue; if (this.yields(q)) continue; const h = q.model.hl - 0.6, w = Math.min(0.95, q.model.hw); for (const k of q.model.hl > 3 ? K5 : q.spec.bike ? K1 : K3) test(q.position.x + q.fwd.x * h * k, q.position.z + q.fwd.z * h * k, w, q.vel.x, q.vel.z, q); }
    if (far < reach + 10 && !this.x.player) test(me.x, me.z, 0.45, 0, 0, 'player'); if (far < 160 && this.mode !== 'flee') for (const p of this.x.g.npcs.list) if (!p.down) test(p.position.x, p.position.z, 0.4, 0, 0, p);
  }
  /** Two AI drivers in each other's way: the one with the lower id goes first. */
  private yields(q: Car) { if (!q.brain || q.driver !== 'ai') return false; const b = q.brain; if (this.cross && b.hold) return true; if (b.blocker === this.c && this.c.id < q.id && this.gap > 0) return true; return this.mode === 'flee' ? false : b.ghost > 0; }
  private unblock(T: number, far: number) {
    const c = this.c, b = this.blocker as Car | null; if (this.dodgeT > 0) { this.dodgeT -= T; if (this.dodgeT <= 0 && b) this.dodgeT = 0.5; } else if (this.dodge) { this.dodge = Math.abs(this.dodge) < 0.12 ? 0 : this.dodge * 0.94; }
    if (!b || this.gap > 26) { this.queue = 0; this.blocked = Math.max(0, this.blocked - T * 2); return; } const slow = this.bv < 1.2, isCar = b instanceof Object && 'spec' in b; if (Math.abs(c.speed) < 1.5) { this.blocked += T; this.waiting = this.gap < 9; }
    const line = isCar && b.brain && this.mode === 'traffic' ? (b.brain.hold ? 1 : b.brain.queue ? b.brain.queue + 1 : 0) : 0; this.queue = line > 6 ? 0 : line; if (this.queue) { this.blocked = Math.min(this.blocked, 1); return; } // no overtaking in a queue
    if (this.blocked > 1.6 && this.honk <= 0 && far < 90) { this.honk = 2.5 + Math.random() * 5; c.horn(); }
    const eager = this.mode === 'flee' || (isCar && (!b.driver || b.dead) && this.gap < 24); if (slow && (eager || this.blocked > 3.5) && c.x.g.time > this.nextTry) { // go round, on the free side
      this.nextTry = c.x.g.time + 0.5; const bp = isCar ? b.position : (b as unknown as { position?: THREE.Vector3 }).position ?? this.x.me(); this.path!.project(bp.x, bp.z, this.s, 60, pr); const need = (isCar ? Math.min(b.model.hw + 0.35, 1.7) : 0.6) + c.model.hw + 0.75; const L = pr[0] - need, R = pr[0] + need; const max = this.blocked > 9 ? 6 : 4.2; const pick = Math.abs(L) < Math.abs(R) * 1.5 ? [L, R] : [R, L]; for (const d of pick) if (Math.abs(d) < max && (this.mode === 'flee' || this.oncomingFree(d))) { this.dodge = d; this.dodgeT = 3; break; } }
    if (this.mode === 'flee' && this.blocked > 2.5) { this.ghost = 4; this.blocked = 0; this.rev = 0; } // boxed in: shove the cars aside
    if (this.mode === 'traffic' && this.blocked > 14 && isCar) { this.ghost = 4; this.blocked = 5; }
  }
  private oncomingFree(d: number) { if (d > 0) return true; for (const q of this.x.list) if (q !== this.c && q.speed > 1.5) { const dx = q.position.x - this.c.position.x, dz = q.position.z - this.c.position.z; if (dx * dx + dz * dz < 1600 && dx * this.c.fwd.x + dz * this.c.fwd.z > 0 && q.fwd.dot(this.c.fwd) < -0.5) return false; } return true; }
  private planChase(_me: THREE.Vector3, T: number) {
    const c = this.c, t = this.ai!.target?.(); if (!t) { this.path = null; this.direct = false; return; } const d = Math.hypot(t.x - c.position.x, t.z - c.position.z); this.repath -= T; const was = this.direct; this.direct = d < (was ? 48 : 34) || (!!this.path && this.s > this.path.len - 6 && d < 160);
    if (!this.direct && (this.repath <= 0 || !this.path || was)) { this.repath = 1.6; const r = this.x.roads.route(c.position.x, c.position.z, t.x, t.z); r.unshift([c.position.x, c.position.z]); if (r.length > 2) { const [a, b, e] = r; if ((b[0] - a[0]) * (e[0] - b[0]) + (b[1] - a[1]) * (e[1] - b[1]) < 0) r.splice(1, 1); } this.done = false; const lead = this.x.player ? Math.abs(this.x.player.speed) : 4; this.line(r, clamp(Math.max(lead * 1.12, 12) + (d - 40) * 0.09, 10, (this.ai!.speed ?? c.spec.top) * (d > 90 ? 1.1 : 1))); }
  }
  private driveDirect(dt: number) {
    const c = this.c, t = this.ai!.target!(), C = c.ctl; const pc = this.x.player; let tx = t.x, tz = t.z, tv = 0; if (pc && pc !== c && Math.hypot(pc.position.x - t.x, pc.position.z - t.z) < 4) { tv = Math.max(0, pc.speed); const lead = clamp(c.position.distanceTo(pc.position) / 22, 0, 0.9); tx += pc.vel.x * lead; tz += pc.vel.z * lead; if (this.slot) { tx += pc.fwd.x * this.slot[1] - pc.fwd.z * this.slot[0]; tz += pc.fwd.z * this.slot[1] + pc.fwd.x * this.slot[0]; } }
    const dx = tx - c.position.x, dz = tz - c.position.z, d = Math.hypot(dx, dz); let e = wrap(Math.atan2(dx, dz) - c.yaw); if (this.rev > 0) { this.rev -= dt; C.gas = -0.8; C.brake = 0; C.steer = -Math.sign(e); return; }
    let vt = tv + Math.max(0, d - (pc ? 2 : 7)) * 0.55 + (pc && tv > 3 ? 2 : 0); vt = Math.min(vt, this.ai!.speed ?? c.spec.top); if (Math.abs(e) > 0.6) vt = Math.min(vt, 9);
    if ((this.think * 100 | 0) % 3 === 0) { const L = 5 + c.speed * 0.7; let best = 0; this.steerAway = 0; ro.copy(c.position); ro.y += 0.9; for (const a of [0, 0.3, -0.3]) { dv.set(Math.sin(c.yaw + a), c.fwd.y, Math.cos(c.yaw + a)).normalize(); const h = this.x.g.physics.raycast(ro, dv, L, SOLID); if (h && h.normal.y < 0.6) { const w = 1 - h.dist / L; if (w > best) { best = w; this.steerAway = (a > 0 ? -1 : a < 0 ? 1 : e > 0 ? 1 : -1) * w; } } } }
    if (d > 7) e += this.steerAway * 1.2; const lim = Math.min(c.spec.steer, Math.atan((c.wb * 7.5) / Math.max(1, c.speed ** 2)) + 0.045); C.steer = clamp(Math.atan2(2 * c.wb * Math.sin(e), Math.min(d, 6 + c.speed * 0.4)) / lim, -1, 1); if (Math.abs(e) > 1.9 && d < 16 && c.speed < 4) { this.rev = 0.9; return; } const er = vt - c.speed; C.gas = clamp(er * 0.7, 0, 1); C.brake = er < -1.5 ? clamp(-er * 0.18, 0, 1) : 0; C.hand = false; if (vt < 0.5) { C.gas = 0; C.brake = 0.9; }
    this.v = c.speed; if (vt > 2 && Math.abs(c.speed) < 0.5) { this.stuck += dt; if (this.stuck > 1.3) { this.stuck = 0; if (d > 6) this.rev = 1.2; } } else this.stuck = 0;
  }
  private steerAway = 0;
}
const LX = new Float64Array(40), LZ = new Float64Array(40), TX = [0, 0], K1 = [0], K3 = [-1, 0, 1], K5 = [-1, -0.5, 0, 0.5, 1];
