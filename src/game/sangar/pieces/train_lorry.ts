import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import type { Car } from '../../../vehicles/car';
import type { Train, Wagon } from './train';
import type { Climber } from './train_ladder';
import type { Ladder } from './train_look';
/** A truck that a friend drives beside the train, the hero on its bed: he may walk from side to side, and once it keeps level with a ladder he jumps across. */
const { max, min, abs, sin, cos, exp, hypot } = Math, clamp = (x: number, a: number, b: number) => max(a, min(b, x)), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();
/** The bed: how far he can go to the sides, along it, and its floor, in the space of the truck. */ const BED = { x: 0.52, z: [-1.55, -0.72], y: 0.03 }, REACH = 1.7, LEVEL = 0.95, HOLD = 3;
const NEAR: Pair = ['Hold on, a little closer', 'محکم بگیر، کمی نزدیک‌تر'], NOW: Pair = ['Jump with {Space}!', 'با {Space} خیز بزن!'];

export class Lorry {
  car!: Car; /** seconds it has kept level with the ladder */ level = 0; on = false; /** where the friend steers: metres from the side of the train, and ahead of the ladder */ want = { gap: 1, ahead: 0 }; private at = { x: 0, z: -1.1 }; private vx = 0; private vz = 0; private sway = { x: 0, z: 0, vx: 0, vz: 0 }; private last = new THREE.Vector3(); private back: (() => void)[] = []; private was: ((r: Rig, dt: number) => void) | null = null; private mine = (r: Rig) => this.pose(r); jumped?: (caught: boolean) => void;
  private constructor(private g: Game, private t: Train, private c: Climber, readonly w: Wagon, readonly l: Ladder) {}
  /** `side`: 1 to the left of the train. */
  static start(g: Game, t: Train, c: Climber, w: Wagon, l: Ladder, gap = 2.6) {
    const o = new Lorry(g, t, c, w, l), p = w.out(l.x + l.nx * (gap + 0.9), 0.05, l.z - 6); o.car = g.vehicles.spawn('hilux', { x: p.x, z: p.z, y: p.y, yaw: 0, id: 'train-truck', story: true } as never) as unknown as Car; const car = o.car; car.setAi(null); car.driver = 'ai'; car.wake(); o.back.push(t.drives(car)); const f = car.fixed; car.fixed = (dt) => { o.steer(); f(dt); }; o.back.push(() => { car.fixed = f; }); return o;
  }
  /** The friend at the wheel: keeps the bed level with the ladder and the side of the truck a metre from the train. */
  private steer() {
    const c = this.car, T = this.t, { w, l } = this; if (c.dead) return; const p = c.body.translation(), u = c.body.linvel(), over = T.speed, half = c.model.hw, X = T.x + l.x + l.nx * (this.want.gap + half), Z = w.z + l.z + 1.1 + this.want.ahead; const ex = X - p.x, ez = Z - p.z;
    /* never into the train: the nearer he is, the slower he comes in */ const vx = clamp(ex * 0.9, -1.1, 1.1), v = max(2, u.z + over), yaw = clamp(Math.atan2(vx, v), -0.3, 0.3), d = yaw - c.yaw - c.yawRate * 0.18; c.ctl.steer = clamp(d * 3.2, -1, 1);
    const go = w.v - over + clamp(ez * 0.7, -5, 4), a = (go - u.z) * 0.55 + clamp(ez, -1, 1) * 0.04 + 0.1; c.ctl.gas = clamp(a, 0, 1); c.ctl.brake = a < -0.12 ? clamp(-a * 0.7, 0, 1) : 0; c.ctl.hand = false;
  }
  /** Puts the hero on the bed. */
  ride(turn = true) { const P = this.t.hero(); this.t.hold(this.w); P.setControl(false); this.on = true; this.last.copy(this.car.position); this.was = P.pose; P.pose = this.mine; P.aboard = { p: this.spot(new THREE.Vector3()), yaw: this.car.yaw, off: () => this.free() }; if (turn) P.camera.reset(0); }
  private free() { const P = this.t.hero(); this.on = false; P.aboard = null; if (P.pose === this.mine) P.pose = this.was; const r = P.rig; if (r) for (let i = 0; i < 2; i++) r.palms[i].w = r.footW[i] = 0; P.setControl(true); this.g.ui.teach(null); }
  private spot(o: THREE.Vector3) { return this.car.root.localToWorld(o.set(this.at.x, this.floor, this.at.z)); }
  private get floor() { return BED.y + this.deck; } private deck = 0.62;
  /** How far he is from hanging on the rungs: sideways and along. */
  private gap() { const p = this.t.hero().position, L = this.l, q = this.w.out(L.x, 0, L.z, _v); return { out: (p.x - q.x) * L.nx + (p.z - q.z) * L.nz, along: abs((p.x - q.x) * L.nz) + abs((p.z - q.z) * L.nx) }; }
  update(dt: number) {
    if (dt <= 0) return; const car = this.car, P = this.t.hero(), g = this.g, inp = g.input; car.root.updateWorldMatrix(true, false); if (!this.on && !this.c.on && !P.vehicle && P.state === 'foot' && P.ground) { /* he landed on the bed again */ const q = car.root.worldToLocal(_v.copy(P.p)); if (abs(q.x) < 0.7 && q.z > BED.z[0] - 0.4 && q.z < BED.z[1] + 0.3 && abs(q.y - this.floor) < 0.3) { this.at.x = clamp(q.x, -BED.x, BED.x); this.at.z = clamp(q.z, BED.z[0], BED.z[1]); this.ride(false); } } if (!this.on || !P.aboard) return;
    /* he goes about on the bed, one hand on the bar behind the cabin */ const G = this.gap(), close = G.along < LEVEL && G.out < REACH + 0.5, cy = P.camera.yaw - car.yaw, free = P.camera.mode === 'follow' && g.ui.blocking !== true, mx = free ? inp.move.x : 0, my = free ? inp.move.y : 0, wx = sin(cy) * my - cos(cy) * mx, wz = cos(cy) * my + sin(cy) * mx, k = 1 - exp(-8 * dt); const near = -this.l.nx * BED.x; /* close to the ladder he steps to that side by himself */ this.vx += ((close && !mx && !my ? clamp((near - this.at.x) * 3, -0.8, 0.8) : wx * 1.2) - this.vx) * k; this.vz += (wz * 1.2 - this.vz) * k; this.at.x = clamp(this.at.x + this.vx * dt, -BED.x, BED.x); this.at.z = clamp(this.at.z + this.vz * dt, BED.z[0], BED.z[1]); if (abs(this.at.x) >= BED.x) this.vx = 0;
    /* his body gives way to what the truck does */ const v = car.body.linvel(), S = this.sway, ax = clamp((v.x - this.last.x) / dt, -9, 9), az = clamp((v.z - this.last.z) / dt, -9, 9); this.last.set(v.x, 0, v.z); S.vx += (-60 * S.x - 9 * S.vx - ax * 0.5) * dt; S.vz += (-60 * S.z - 9 * S.vz - az * 0.5) * dt; S.x = clamp(S.x + S.vx * dt, -0.14, 0.14); S.z = clamp(S.z + S.vz * dt, -0.14, 0.14);
    this.spot(P.aboard.p); const L = this.l, to = Math.atan2(-L.nx, -L.nz); this.face += ((close ? to * 0.72 : to * 0.3) - this.face) * (1 - exp(-4 * dt)); P.aboard.yaw = car.yaw + this.face;
    const ok = G.along < LEVEL && G.out < REACH; this.level = ok ? this.level + dt : max(0, this.level - dt * 2); g.ui.teach(this.level > HOLD ? NOW : close ? NEAR : null); if (free && inp.pressed('Space')) this.leap(G.along < LEVEL + 0.35 && G.out < REACH + 0.35);
  }
  private face = 0;
  private leap(caught: boolean) {
    const P = this.t.hero(), from = P.position.clone(), v = this.car.body.linvel(), { w, l } = this, G = this.gap(); this.free(); this.jumped?.(caught);
    if (caught) { const far = max(0, G.out - 0.46), dur = 0.42 + 0.14 * hypot(far, G.along); this.c.take(w, l, false, { from, dur, y: max(l.y0 - 0.3, 1.32), arc: 0.34, swing: clamp((v.z * l.nx) * 0.25 + 0.5, -0.9, 0.9) }); this.want = { gap: 4.5, ahead: -11 }; this.g.audio.play('grunt', { pos: from, vol: 0.5 }); }
    else { P.p.copy(from); P.pp.copy(from); P.ground = false; P.air = 0.12; P.vy = 3.6; P.kx = v.x - l.nx * 2.6; P.kz = v.z; P.yaw = Math.atan2(-l.nx, -l.nz); void P.rig?.play('fall', { fade: 0.15 }); }
  }
  private pose(r: Rig) {
    const c = this.car, P = this.t.hero(); if (!this.on) return; r.squat = max(r.squat, 0.05 + 1.2 * (abs(this.sway.x) + abs(this.sway.z))); const a = P.aboard!.yaw - c.yaw, S = this.sway; r.roll = (S.x * cos(a) - S.z * sin(a)) * -1.6; r.pitch = (S.z * cos(a) + S.x * sin(a)) * 1.6;
    /* a hand on the bar above the cabin while he stands near it */ const near = clamp((this.at.z + 1.4) / 0.25, 0, 1), q = r.palms[this.l.nx > 0 ? 0 : 1], i = this.l.nx > 0 ? 1 : -1; c.root.localToWorld(_w.set(clamp(this.at.x + 0.22 * i, -0.6, 0.6), this.floor + 0.97, -0.8)); P.root.updateMatrixWorld(); P.root.worldToLocal(q.p.copy(_w)); P.root.getWorldQuaternion(_q).invert(); q.f.set(0, -0.15, 1).applyQuaternion(c.root.quaternion).applyQuaternion(_q).normalize(); q.n.set(0, -1, 0); q.dir = 1; q.grip = 0.75; q.w = near * 0.95;
  }
  end() { if (this.on) this.free(); for (const f of this.back.reverse()) f(); this.car.remove(); }
}
