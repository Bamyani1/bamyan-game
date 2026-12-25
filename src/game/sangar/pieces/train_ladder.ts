import * as THREE from 'three';
import { Climb, type Edge } from '../../../actors/moves';
import type { Rig } from '../../../actors/rig';
import { G, SOLID } from '../../../core/physics';
import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import type { Train, Wagon } from './train';
import { BACK, FRONT, type Ladder, RUNG, roofY } from './train_look';
/** Climbing the ladders of the train: hands and feet go from rung to rung, at the top he pulls himself over the edge. Jump near one, or off a truck, and he catches it. */
const { max, min, abs, floor, sin, atan2, PI, exp } = Math, clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, V = () => new THREE.Vector3(), _v = V(), _w = V(), DOWN = new THREE.Vector3(0, -1, 0);
/** His middle from the plane of the ladder. */ const OFF = 0.46, /** rungs stand this far from the wall */ GAP = 0.1, PACE = 1.05, HURRY = 1.7, CYCLE = RUNG * 2, HANDS = 1.6, /** feet this far below the edge when he lets go of the rungs */ TOP = 1.0;
const SAY: Record<'up' | 'down', Pair> = { up: ['Climb up', 'بالا شو'], down: ['Climb down', 'پایین شو'] };
type Pose = ((r: Rig, dt: number) => void) | null;
interface Grip { w: Wagon; l: Ladder; /** his feet, above the plain */ y: number; v: number; /** 0..1 the way from where he was to the rungs, over so many seconds */ in: number; dur: number; from: THREE.Vector3; yaw: number; /** from the roof backwards */ over: boolean; /** from where the camera looks at him: from the open side */ look: number; /** swings after a catch: along the ladder's rungs and away from it */ swing: number; sv: number; /** the speed with which he comes */ push: number; arc: number; t: number }

export class Climber {
  on: Grip | null = null; private near: { w: Wagon; l: Ladder; top: boolean } | null = null; private rest = 0; /** seconds since he moved the view */ private idle = 9; private off: (() => void)[] = []; private p = V(); /** catches a ladder in the air by himself */ grabs = true; /** he has a ladder now */ caught?: (w: Wagon, l: Ladder) => void;
  constructor(private g: Game, private train: Train) {
    const add = (id: 'up' | 'down') => { const item = { id: 'train-' + id, pos: () => this.spot(), r: 2.2, label: SAY[id], priority: 2, enabled: () => !this.on && !!this.near && this.near.top === (id === 'down') && this.train.hero().ground && !this.train.hero().aboard && (id === 'down' || this.train.faces({ x: this.train.x + this.near.l.x, z: this.near.w.z + this.near.l.z })), run: () => { const n = this.near; if (n) this.take(n.w, n.l, n.top); } }; g.interact.add(item); this.off.push(() => g.interact.remove(item.id)); }; add('up'); add('down');
  }
  /** What posed him before he took the ladder. */ private was: Pose = null; private mine: Pose = (r) => this.pose(r);
  private free() { const P = this.train.hero(), r = P.rig; this.on = null; P.aboard = null; if (P.pose === this.mine) P.pose = this.was; P.setControl(true); this.stow(false); if (r) for (let i = 0; i < 2; i++) r.palms[i].w = r.footW[i] = 0; }
  private spot() { const n = this.near; return n ? n.w.out(n.l.x, n.top ? n.l.y1 + 0.3 : max(n.l.y0 + 0.9, 1.6), n.l.z, this.p) : this.p.copy(this.train.hero().position); }
  /** Where he hangs with his feet at y. */ private hang(w: Wagon, l: Ladder, y: number, o = V(), out = OFF) { return w.out(l.x + l.nx * out, y, l.z + l.nz * out, o); }
  /** The ladder he could take from where he stands. */
  private look() {
    const T = this.train, P = T.hero(), p = P.p; let best: Climber['near'] = null, bd = 1e9; if (P.state !== 'foot') { this.near = null; return; }
    for (const w of T.wagons) { if (abs(p.z - w.z) > w.half + 1.2) continue; for (const l of w.ladders) { const dx = p.x - T.x - l.x, dz = p.z - w.z - l.z, y = p.y - T.y, out = dx * l.nx + dz * l.nz, side = abs(dx * l.nz) + abs(dz * l.nx); if (side > 0.75) continue; const top = y > l.y1 - 0.5 && out > -1.15 && out < 0.35, low = y < l.y1 - 1.2 && y > l.y0 - 1.3 && out > 0 && out < 1.05; if (!top && !low) continue; const d = abs(out - (top ? -0.3 : 0.4)) + side; if (d < bd) { bd = d; best = { w, l, top }; } } } this.near = best;
  }
  /** He takes hold: from below or from the air, or from the roof above, backwards over the edge. */
  take(w: Wagon, l: Ladder, over = false, o: { from?: THREE.Vector3; dur?: number; swing?: number; y?: number; /** he comes flying in an arc this high */ arc?: number } = {}) {
    const P = this.train.hero(), T = this.train; T.hold(w); const base = l.y0 - 0.3, y = o.y ?? (over ? l.y1 - TOP - 0.15 : clamp(P.p.y - T.y, base, l.y1 - TOP - 0.1)), n = floor((y - base) / RUNG); this.on = { w, l, y: base + n * RUNG, v: 0, in: 0, dur: o.dur ?? (over ? 1.25 : 0.42), from: o.from ?? P.p.clone(), yaw: P.yaw, over, look: atan2(-(l.nx ? l.nx * 0.75 : (l.x > 0 ? 1 : -1) * 0.85), l.nx ? 0.65 : -l.nz * 0.5), swing: 0, sv: 0, push: o.swing ?? 0, arc: o.arc ?? 0, t: 0 }; this.stow(true); P.setControl(false); P.crouching = false; P.vault = null; P.aboard = { p: this.on.from.clone(), yaw: P.yaw, off: () => this.free() }; if (P.pose !== this.mine) { this.was = P.pose; P.pose = this.mine; }; this.g.audio.play?.('train_rung', { pos: this.hang(w, l, y + 1.4), vol: over ? 0.35 : 0.8 }); this.caught?.(w, l);
  }
  /** Both hands are needed: the gun goes on his back. */ stow: (on: boolean) => void = () => {};
  /** Lets go. `up`: over the edge; `jump`: off it, backwards. */
  private leave(how: 'up' | 'step' | 'jump') {
    const o = this.on!, P = this.train.hero(), { w, l } = o; this.free(); this.rest = how === 'jump' ? 0.7 : 0.3; P.ground = how !== 'jump'; const e = this.hang(w, l, o.y); P.p.copy(e); P.pp.copy(e);
    if (how === 'up') { /* to a place on the roof half a metre in */ const hatch = l.id === 'hatch', q = hatch ? 0.5 : 0.52, x = l.x - l.nx * q, z = l.z - l.nz * q, to = w.out(x, roofY(x), z), dir = new THREE.Vector3(-l.nx, 0, -l.nz), edge = w.out(l.x, l.y1, l.z), E: Edge = { from: e.clone(), to, dir, edge, top: edge.y, thick: 1, over: false, speed: 0 }; P.vault = P.hang = new Climb(E); P.after = 0; P.yaw = o.yaw; }
    else if (how === 'jump') { P.vy = 3.4; P.air = 0.12; P.kx = l.nx * 3.3; P.kz = l.nz * 3.3; P.knees.land(1.2); }
  }
  /** Is a ladder within reach of somebody in the air? Then he has it. */
  private snatch() {
    const T = this.train, P = T.hero(); if (!this.grabs || this.rest > 0 || P.ground || P.air < 0.12 || P.vault || P.aboard || P.vehicle || P.state !== 'foot') return; const p = P.p, v = P.velocity;
    for (const w of T.wagons) { if (abs(p.z - w.z) > w.half + 1) continue; for (const l of w.ladders) { if (l.id === 'hatch') continue; const dx = p.x - T.x - l.x, dz = p.z - w.z - l.z, y = p.y - T.y, out = dx * l.nx + dz * l.nz, side = abs(dx * l.nz) + abs(dz * l.nx); if (side > 0.62 || out < 0.12 || out > 0.85 || y < l.y0 - 0.9 || y > l.y1 - 0.7) continue; if (v.x * l.nx + v.z * l.nz > 0.8 || P.wish.m < 0.2) continue; this.take(w, l, false, { dur: 0.2, swing: clamp(v.z * l.nx + v.x * l.nz, -2.5, 2.5) * 0.12 }); return; } }
  }
  /** Jumped a little short: he gets the edge of the roof with his hands and pulls himself up. */
  private edge() {
    const T = this.train, P = T.hero(); if (!this.grabs || this.rest > 0 || P.ground || P.air < 0.12 || P.vault || P.aboard || P.vehicle || P.state !== 'foot' || P.vy > 0.5) return; const p = P.p, y = p.y - T.y, x = p.x - T.x; if (abs(x) > 1.3 || P.wish.m < 0.2) return;
    for (const w of T.wagons) { if (w.kind !== 'covered' && w.kind !== 'last') continue; for (const [z, n] of [[FRONT + 0.06, 1], [BACK - 0.06, -1]]) { const out = (p.z - w.z - z) * n, top = roofY(x); if (out < 0.1 || out > 0.62 || P.wish.z * n > -0.4 || y > top - 0.25 || y < top - 1.95) continue; T.hold(w); const dir = new THREE.Vector3(0, 0, -n), E: Edge = { from: p.clone(), to: w.out(x, top, z - n * 0.5), dir, edge: w.out(x, top, z), top: T.y + top, thick: 1, over: false, speed: 0 }; P.vault = P.hang = new Climb(E); P.after = 0; P.yaw = atan2(0, -n); this.g.audio.play?.('train_rung', { pos: E.edge }); this.g.audio.play?.('grunt', { pos: E.edge, vol: 0.5 }); this.rest = 0.5; return; } }
  }
  update(dt: number) {
    const g = this.g, T = this.train, P = T.hero(); this.rest = max(0, this.rest - dt); if (!this.on) { this.look(); this.snatch(); if (!this.on) this.edge(); } const o = this.on; if (!o || !P.aboard || dt <= 0) return; const { w, l } = o, base = l.y0 - 0.3, face = atan2(-l.nx, -l.nz), inp = g.input; o.t += dt;
    if (o.in < 1) { o.in = min(1, o.in + dt / o.dur); if (o.in >= 1 && o.push) { o.sv = o.push * 5; if (o.arc) g.player.camera.shake(0.16, 0.18); } }
    else {
      const low = base, high = l.y1 - TOP, free = g.ui.blocking !== true && P.camera.mode === 'follow'; let m = free ? inp.move.y : 0; if (m > 0 && this.under(o)) m = 0; const want = m * (inp.down('ShiftLeft') ? HURRY : PACE); o.v += (want - o.v) * (1 - exp(-10 * dt)); const was = o.y; o.y = clamp(o.y + o.v * dt, low, high + 0.001); if (floor((was - base) / RUNG) !== floor((o.y - base) / RUNG)) g.audio.play?.('train_rung', { pos: this.hang(w, l, o.y + 1.2), vol: 0.35 });
      if (m > 0.3 && o.y >= high) return this.leave('up'); if (free && inp.pressed('Space')) return m > 0.3 && o.y >= high - 0.3 ? this.leave('up') : this.leave('jump');
      if (m < -0.3 && o.y <= low + 0.01) { const h = g.physics.raycast(this.hang(w, l, o.y + 0.4, _v), DOWN, 0.75, SOLID); if (h) return this.leave('step'); }
    }
    if (o.l.id !== 'hatch') { const cam = P.camera, m = inp.mouse; this.idle = m.dx || m.dy ? 0 : this.idle + dt; if (this.idle > 0.8) { let c = o.look - cam.yaw; c -= 2 * PI * Math.round(c / (2 * PI)); cam.yaw += c * (1 - exp(-2.2 * dt)); } }
    /* a swing after the catch dies away like a hanging weight */ o.sv += (-46 * o.swing - 7 * o.sv) * dt; o.swing += o.sv * dt; const a = P.aboard, k = ease(o.in), end = this.hang(w, l, o.y, _w); if (o.over) { /* along the roof to the edge, back turned to it, then down over it */ const k1 = ease(o.in / 0.42), k2 = ease((o.in - 0.36) / 0.64), x = l.x - l.nx * 0.3, z = l.z - l.nz * 0.3; const lip = w.out(x, roofY(x), z, _v); a.p.lerpVectors(o.from, lip, k1); const out = ease((o.in - 0.36) / 0.36); a.p.x += (end.x - a.p.x) * out; a.p.z += (end.z - a.p.z) * out; a.p.y += (end.y - a.p.y) * k2 ** 1.3; } else if (o.arc) { /* thrown: even speed, up and down again */ a.p.lerpVectors(o.from, end, o.in); a.p.y += o.arc * 4 * o.in * (1 - o.in); } else a.p.lerpVectors(o.from, end, k);
    a.p.x += l.nz * o.swing; a.p.z += l.nx * o.swing; let d = face - o.yaw; d -= 2 * PI * Math.round(d / (2 * PI)); a.yaw = o.yaw + d * ease(o.in * (o.over ? 2.4 : 1.4));
  }
  /** Something above his head on the way up? */ private under(o: Grip) { return o.l.id === 'hatch' ? false : !!this.g.physics.raycast(this.hang(o.w, o.l, o.y + 1.7, _v), _w.set(0, 1, 0), 0.25, G.STATIC); }
  /** Hands and feet from rung to rung: each stays on one for two thirds of the way and then goes two higher. */
  private pose(r: Rig) {
    const o = this.on; if (!o) return; const { w, l } = o, P = this.train.hero(), root = P.root, k = ease(o.in * 1.3), base = l.y0, y = root.position.y - this.train.y, tx = l.nz, tz = -l.nx /* to his left */, count = floor((l.y1 - 0.06 - base) / RUNG); root.updateMatrixWorld(); r.loose = true; r.legYaw = 0;
    const limb = (phase: number, odd: number, reach: number, lift: number) => { const c = (y + reach - base) / CYCLE + phase, n = floor(c), u = clamp((c - n - 0.62) / 0.38), a = clamp(2 * n + odd, 0, count), b = clamp(2 * n + 2 + odd, 0, count), s = ease(u); return { y: base + RUNG * (a + (b - a) * s), out: sin(PI * u) * lift * min(1, b - a), held: u <= 0.02 || a === b }; };
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, h = limb(i ? 0.5 : 0, i ? 1 : 0, HANDS, 0.05), f = limb(i ? 0 : 0.5, i ? 0 : 1, 0.42, 0.09), q = r.palms[i];
      w.out(l.x + l.nx * (GAP + h.out) + tx * side * 0.15, h.y, l.z + l.nz * (GAP + h.out) + tz * side * 0.15, _v); root.worldToLocal(q.p.copy(_v)); q.f.set(0, 0.86, 0.5).normalize(); q.n.set(0, -0.5, 0.86).normalize(); q.dir = 1; q.grip = h.held ? 0.92 : 0.45; q.w = o.over ? ease((o.in - 0.45) / 0.3) : k;
      w.out(l.x + l.nx * (GAP + 0.1 + f.out) + tx * side * 0.11, f.y + 0.105, l.z + l.nz * (GAP + 0.1 + f.out) + tz * side * 0.11, _v); root.worldToLocal(r.footT[i].copy(_v)); r.footW[i] = o.over ? ease((o.in - 0.55) / 0.4) : k;
    }
    r.bend = max(r.bend, 0.1 + (o.over ? 0.7 * sin(PI * clamp(o.in / 0.9)) : 0)); r.elbows = 0.35; r.roll += o.swing * 0.5;
  }
  end() { if (this.on) this.free(); for (const f of this.off) f(); }
}
