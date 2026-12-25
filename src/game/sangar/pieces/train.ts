import * as THREE from 'three';
import type { Climb } from '../../../actors/moves';
import type { Person } from '../../../actors/person';
import type { Hero } from '../../../actors/player';
import { MADE } from '../../../combat/stuff';
import type { Stuff } from '../../../combat/types';
import { G, RAPIER, SOLID, groups } from '../../../core/physics';
import type { Game } from '../../../core/types';
import type { Car } from '../../../vehicles/car';
import { Land } from './train_land';
import { type Build, type Kind, type Ladder, type Shape, builders, lengthOf } from './train_look';

/**
 * A train one can fight on. The carriage that carries the hero stands still in the world, and the plain, the rails and the other carriages move past it: so walking, jumping, cover, camera and guns need to know nothing of the journey.
 * When he falls off, the ground becomes what stands still, and the train rolls away from him.
 * It drives along +z; the engine is number 0. Speeds are in m/s over the ground, `at` is in metres along the line.
 */
/** Free play in each coupling to either side, metres: pulled apart or pushed together. */ export const SLACK = 0.09;
const STIFF = 1.1e7, DAMP = 7e5, SUB = 8, /** rolls on for kilometres, as real ones do */ DRAG = 0.024, PULL = 2.6e5, LOCO_BRAKE = 2.2e5, HAND_BRAKE = 0.75;
const { abs, max, min, sign, sin, cos, exp } = Math, clamp = (x: number, a: number, b: number) => max(a, min(b, x)), _v = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

/** The hero with what his body keeps to itself (actors/player.ts). */
export type Walker = Pick<Hero, keyof Hero> & { ground: boolean; p: THREE.Vector3; pp: THREE.Vector3; kx: number; kz: number; vy: number; s: number; air: number; fallV: number; vault: Climb | null; hang: Climb | null; after: number; wish: { x: number; z: number; m: number }; knees: { land(v: number): void } };

export class Wagon {
  root = new THREE.Group(); body: RAPIER.RigidBody; /** its middle in the world, and one step before */ z: number; pz: number; /** m/s over the ground */ v = 0; /** 0..1 its hand brake */ hand = 0; mass: number; half: number;
  /** the coupling to the next carriage behind holds */ joined = true; /** metres that coupling is longer (+) or shorter (-) than in its middle */ gap = 0; private was = 0;
  /** 1 while nobody is on it: then it sways on its springs, seen from the others */ free = 1; readonly shape: Shape; private cols: number[] = [];
  constructor(private t: Train, readonly i: number, readonly kind: Kind, z: number, b: Build) {
    const g = t.g; this.shape = b.shape; this.z = this.pz = z; this.half = lengthOf(kind) / 2; this.mass = b.shape.mass; this.root.add(b.root); this.root.position.set(t.x, t.y, z); this.root.name = 'wagon' + i; t.root.add(this.root);
    /* a fixed body that is set anew each step: on a kinematic one the walking solver of Rapier 0.21 gets caught on every flat floor */ this.body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(t.x, t.y, z));
    const put = (d: RAPIER.ColliderDesc, stuff: Stuff) => { const c = g.physics.world.createCollider(d.setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff)), this.body); MADE.set(c.handle, stuff); t.owner.set(c.handle, this); this.cols.push(c.handle); };
    for (const [x, y, w, hx, hy, hz, stuff] of b.shape.boxes) put(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, w), stuff);
    for (const m of b.shape.solids) { const d = RAPIER.ColliderDesc.convexHull(m.v); if (d) put(d, m.stuff); }
  }
  /** hooked to the one before it */ get held() { return this.i > 0 && this.t.wagons[this.i - 1].joined; }
  get ladders(): Ladder[] { return this.shape.ladders; }
  /** From its own space (x to the left, y from the plain, z ahead) into the world. */ out(x: number, y: number, z: number, o = new THREE.Vector3()) { return o.set(this.t.x + x, this.t.y + y, this.z + z); }
  /** A knock in the coupling behind it: how hard, m/s. */
  knock(dv: number) { const s = this.gap > SLACK ? 1 : this.gap < -SLACK ? -1 : 0, hit = s && s !== this.was ? abs(dv) : 0; if (s) this.was = s; else if (abs(this.gap) < SLACK * 0.5) this.was = 0; return hit > 0.035 ? hit : 0; }
  end() { for (const h of this.cols) { MADE.delete(h); this.t.owner.delete(h); } this.t.g.physics.world.removeRigidBody(this.body); }
}

/** What the train tells: a knock of the buffers (`push`) or of the hooks, somebody who fell off, the hook that opened. */
export interface TrainNews { knock?: (w: Wagon, how: 'push' | 'pull', hard: number) => void; fell?: (speed: number) => void; opened?: (w: Wagon) => void; frame?: (w: Wagon | null) => void }

export class Train {
  root = new THREE.Group(); wagons: Wagon[] = []; land!: Land; owner = new Map<number, Wagon>(); news: TrainNews = {};
  /** What stands still in the world: a carriage, or null for the ground. */ frame: Wagon | null; /** metres along the line where the world's `z` is */ at = 0; private pat = 0;
  /** the speed the driver wants */ want = 0; /** 0..1 the brake of the engine alone: the carriages run up on it and the buffers meet */ brake = 0; private off: (() => void)[] = [];
  /** People who travel on it and whom it has to carry along. */ crew = new Set<Person>(); /** seconds since he left it */ left = 0; private leanA = 0; private wasV = 0;
  private constructor(readonly g: Game, readonly x: number, readonly y: number, readonly z: number) { this.frame = null; this.root.name = 'train'; }

  /** `z` is where the middle of the last carriage stands. */
  static async make(g: Game, kinds: Kind[], x: number, y: number, z: number, o: { at?: number; speed?: number } = {}) {
    const t = new Train(g, x, y, z), make = await builders(g); let c = z; const spots: number[] = []; for (let i = kinds.length - 1; i >= 0; i--) { if (i < kinds.length - 1) c += (lengthOf(kinds[i]) + lengthOf(kinds[i + 1])) / 2; spots[i] = c; }
    t.wagons = kinds.map((k, i) => new Wagon(t, i, k, spots[i], make(k, i))); t.frame = t.wagons[kinds.length - 1]; t.at = t.pat = o.at ?? 0; t.want = o.speed ?? 0; for (const w of t.wagons) { w.v = t.want; if (t.want) w.gap = SLACK; } t.land = await Land.make(g, x, y); t.root.add(t.land.root); g.engine.adopt(t.root); g.scene.add(t.root);
    const first = (dt: number) => t.fixed(dt), then = (dt: number) => t.draw(dt), floor = (px: number, pz: number, py: number) => t.floor(px, pz, py); g.physics.first.add(first); g.physics.then.add(then); g.world.floors.push(floor); const wind = () => t.wind(); g.engine.before.push(wind); t.off.push(() => g.engine.before.splice(g.engine.before.indexOf(wind), 1), () => g.physics.first.delete(first), () => g.physics.then.delete(then), () => g.world.floors.splice(g.world.floors.indexOf(floor), 1)); t.draw(0); return t;
  }
  get last() { return this.wagons[this.wagons.length - 1]; } get engine() { return this.wagons[0]; }
  /** Speed over the ground of what stands still here. */ get speed() { return this.frame?.v ?? 0; }
  /** Where a thing of the world at `z` is on the line. */ along(z: number) { return this.at + z - this.z; }
  /** The highest place to stand at or below y + 1, for people and enemies. */
  floor(x: number, z: number, y: number) { const X = x - this.x, Y = y - this.y; if (abs(X) > 1.7) return null; let b: number | null = null; for (const w of this.wagons) { const d = z - w.z; if (abs(d) > w.half) continue; for (const f of w.shape.floors) { const h = f(X, d); if (h !== null && h <= Y + 1 && (b === null || h > b)) b = h; } } return b === null ? null : b + this.y; }
  /** The carriage under or around this place. */ wagonAt(p: { x: number; y: number; z: number }) { if (abs(p.x - this.x) > 1.9 || p.y < this.y + 0.9) return null; return this.wagons.find((w) => abs(p.z - w.z) <= w.half) ?? null; }

  /** Does he look that way? */ faces(p: { x: number; z: number }, least = 0.3) { const P = this.hero(), x = p.x - P.p.x, z = p.z - P.p.z, l = Math.hypot(x, z); return l < 0.25 || (x * sin(P.yaw) + z * cos(P.yaw)) / l > least; }

  // ---- the hook ----
  private dabT = 0;
  /** The driver brakes for so many seconds and drives on: from front to back the carriages run together. With 3 s the last buffers meet after 2.2 s and stay so for 2.5 s. */ dab(secs = 3) { this.dabT = secs; }
  /** Can it be opened behind this carriage? Only while the carriages push together. */ loose(w: Wagon) { return w.joined && w !== this.last && w.gap < -SLACK * 0.75; }
  unhook(w: Wagon) { if (!this.loose(w)) return false; w.joined = false; this.news.opened?.(w); return true; }

  // ---- one step ----
  hero() { return this.g.player as unknown as Walker; }
  private fixed(dt: number) {
    const W = this.wagons, E = W[0], h = dt / SUB; let hit: number[] | null = null; if (this.dabT > 0) { this.dabT -= dt; this.brake = this.dabT > 0 ? 1 : 0; }
    for (let k = 0; k < SUB; k++) {
      const F = W.map((w) => -sign(w.v) * min(abs(w.v) / h, DRAG + w.v * w.v * 6e-5 + w.hand * HAND_BRAKE) * w.mass); const dv = this.want - E.v; if (this.brake > 0) F[0] -= sign(E.v) * min((abs(E.v) / h) * E.mass, this.brake * LOCO_BRAKE); else F[0] += clamp(dv * 9e5, -LOCO_BRAKE * 0.5, PULL);
      for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], e = a.gap, r = a.v - b.v; let f = 0; if (e > SLACK && a.joined) f = max(0, STIFF * (e - SLACK) + DAMP * r); else if (e < -SLACK) f = min(0, STIFF * (e + SLACK) + DAMP * r); F[i] -= f; F[i + 1] += f; const n = a.knock(r); if (n) (hit ??= []).push(i, a.gap > 0 ? n : -n); }
      W.forEach((w, i) => { w.v += (F[i] / w.mass) * h; }); for (let i = 0; i < W.length - 1; i++) W[i].gap += (W[i].v - W[i + 1].v) * h;
    }
    if (hit) for (let i = 0; i < hit.length; i += 2) this.news.knock?.(W[hit[i]], hit[i + 1] > 0 ? 'pull' : 'push', abs(hit[i + 1]));
    this.support(dt); const u = this.speed; this.pat = this.at; this.at += u * dt;
    for (const w of W) { w.pz = w.z; const d = (w.v - u) * dt; if (abs(d) > 1e-7) { w.z += d; w.body.setTranslation({ x: this.x, y: this.y, z: w.z }, false); } }
    for (const p of this.crew) { if (p.down && !p.limp) continue; if (p.limp || p.down) this.posts.delete(p); else this.keep(p); const w = this.wagonAt(p.position); if (w && w !== this.frame && !p.limp) p.position.z += w.z - w.pz; else if (!w && p.position.y < this.y + 1.2) this.leave(p, u * dt); }
    this.sweep(u);
  }
  private posts = new Map<Person, Wagon>();
  /** Nobody steps off by himself: only a hit or a fall takes a man over the edge. */
  private keep(p: Person) { const w = this.posts.get(p) ?? this.wagonAt(p.position); if (!w) return; this.posts.set(p, w); const q = p.position, l = w.half - 0.7; q.x = clamp(q.x, this.x - 1.25, this.x + 1.25); q.z = clamp(q.z, w.z - l, w.z + l); }
  /** What has fallen beside the line stays behind with the ground. */
  private leave(p: Person, d: number) {
    const L = p.limp as unknown as { pos?: THREE.Vector3; fall?: { doll: { p: Float64Array; x?: Float64Array }; who: { position: THREE.Vector3 } } } | null, D = L?.fall?.doll; if (D) for (let i = 2; i < D.p.length; i += 3) D.p[i] -= d; if (L?.pos && L.pos !== p.position) L.pos.z -= d; p.position.z -= d; if (!D) p.root.position.z -= d;
  }
  private props = new Map<number, RAPIER.RigidBody>();
  /** Loose things on the ground are taken along by it. */
  carry(b: RAPIER.RigidBody) { this.props.set(b.handle, b); }
  private sweep(u: number) { for (const [k, b] of this.props) { if (!b.isValid()) { this.props.delete(k); continue; } const p = b.translation(); if (p.y > this.y + 0.5) continue; const v = b.linvel(); b.setLinvel({ x: v.x * 0.96, y: v.y, z: v.z + (-u - v.z) * 0.12 }, true); } }

  /** Which part of the world stands still: the carriage under his feet, or the ground once he has fallen on it. */
  private support(dt: number) {
    const P = this.hero(), g = this.g; if (P.vehicle || !g.started) return; this.left = this.wagonAt(P.p) ? 0 : this.left + dt; if (P.aboard) return;
    const h = g.physics.raycast(_v.set(P.p.x, P.p.y + 0.3, P.p.z), DOWN, P.ground ? 0.75 : 0.42, SOLID); if (!h) return; const w = this.owner.get(h.collider.handle) ?? null; if (w === this.frame) return;
    if (w) { this.hold(w); return; } const u = this.speed; if (abs(u) < 0.05) { this.hold(null); return; }
    this.hold(null); P.kz += u; if (abs(u) > 2.4) { const from = P.p.clone(); from.z -= sign(u) * 2; P.velocity.set(P.velocity.x, -2, u); this.news.fell?.(u); this.tumble(P, from, u); }
  }
  /** He hits the ground at the speed of the train and rolls. */
  private tumble(P: Walker, from: THREE.Vector3, u: number) { const hurt = clamp((abs(u) - 2) * 3.2, 4, 45); P.tumble(P.health > hurt + 6 ? hurt : max(1, P.health - 6), from); }
  /** From now on this stands still. Everything that moves by itself gets the speed it then has. */
  hold(w: Wagon | null) {
    if (w === this.frame) return; const d = this.speed - (w?.v ?? 0); this.frame = w; if (abs(d) > 1e-4) { for (const c of this.g.vehicles.list as unknown as Car[]) if (!c.kin) { const v = c.body.linvel(); c.body.setLinvel({ x: v.x, y: v.y, z: v.z + d }, true); } for (const b of this.props.values()) if (b.isValid()) { const v = b.linvel(); b.setLinvel({ x: v.x, y: v.y, z: v.z + d }, true); } } this.news.frame?.(w);
  }
  /** Lets a car drive on the plain that moves under it: its wheels, engine and brakes feel the speed over the ground. */
  drives(car: Car) {
    const f = car.fixed.bind(car), shift = (u: number) => { if (car.kin || !u) return; const v = car.body.linvel(); car.body.setLinvel({ x: v.x, y: v.y, z: v.z + u }, false); }; car.fixed = (dt) => { const u = this.speed; car.wake(); shift(u); f(dt); shift(-u); }; const back = () => { car.fixed = f; }; this.off.push(back); return back;
  }

  // ---- one picture ----
  /** Sway of a carriage on its springs: roll and rise, by where it is on the line. */
  private sway(i: number, s: number, k: number, o: { roll: number; y: number; x: number }) { const q = s + i * 17.3; o.roll = k * (0.0075 * sin(q * 0.31) + 0.0045 * sin(q * 0.83 + i) + 0.002 * sin(q * 2.1)); o.y = k * (0.006 * sin(q * 0.503 + 1) + 0.003 * sin(q * 1.9)); o.x = k * 0.012 * sin(q * 0.31 + 0.5); return o; }
  private s0 = { roll: 0, y: 0, x: 0 };
  private draw(dt: number) {
    const a = this.g.physics.alpha, P = this.hero(), pos = P.p ?? P.position, near = this.wagonAt(pos), k = min(1.15, abs(this.speed) / 12.5), busy = new Set<Wagon>(); if (near) busy.add(near); for (const p of this.crew) if (!p.gone) { const w = this.wagonAt(p.position); if (w) busy.add(w); }
    const s = this.pat + (this.at - this.pat) * a;
    for (const w of this.wagons) {
      w.free += ((busy.has(w) || !this.frame ? 0 : 1) - w.free) * (1 - exp(-2.5 * dt)); const o = this.sway(w.i, s + w.z - this.z, k * w.free * min(1, abs(w.v) / 4), this.s0), r = w.root; r.position.set(this.x + o.x, this.y + o.y, w.pz + (w.z - w.pz) * a); r.rotation.z = o.roll;
      if (w.shape.show) w.shape.show(w, this.along(r.position.z), dt);
    }
    this.land.draw(s, this.z); this.balance(dt, near, s, k);
  }
  /** The wind of the journey blows through cloth, smoke and dust. */
  private wind() { const w = this.g.engine.uniforms.gWind.value as THREE.Vector2, u = this.speed; if (u) w.y -= clamp(u * 0.22, -3.2, 3.2); }
  /** His own body gives way to the sway, and leans against it when the train brakes or pulls. */
  private balance(dt: number, near: Wagon | null, s: number, k: number) {
    const P = this.hero(), r = P.rig; if (!r || dt <= 0) return; const u = near ? near.v : this.speed, acc = clamp((u - this.wasV) / dt, -3, 3); this.wasV = u; this.leanA += (acc - this.leanA) * (1 - exp(-6 * dt)); if (!near || P.aboard || P.vehicle || !P.ground) return;
    /* rig.roll and pitch go back to rest at 7 and 6 a second (player.ts), so this much each picture holds them at the lean */ const side = this.sway(3, s, k, this.s0).roll * 2.4, back = this.leanA * 0.05, c = cos(P.yaw), n = sin(P.yaw); r.roll += (side * c - back * n) * (1 - exp(-7 * dt)); r.pitch += (back * c + side * n) * (1 - exp(-6 * dt));
  }
  end() { for (const f of this.off) f(); for (const w of this.wagons) w.end(); this.land.end(); this.root.removeFromParent(); this.crew.clear(); this.posts.clear(); this.props.clear(); }
}
