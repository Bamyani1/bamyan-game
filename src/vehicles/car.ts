import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import type { Game, Surface, Vehicle, VehicleAi, VehicleKind, VehicleSpawn } from '../core/types';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { cabinOf, doorOf, seatAt } from './riders';
import type { Cabin } from '../actors/board';
import { BASE, SPECS, GRIP, SLIP, clamp, lorry, wrap, type Look, type Spec } from './specs';
import { TURNS, Visual, type Model, type Models } from './model';
import type { Rig } from '../actors/rig';
import { Hands, Sway } from './cabin';
import type { Fx } from './fx';
import type { Path, Roads } from './roads';
import type { Brain } from './ai';
import type { Tank } from './fuel';
import { CRANKS, TURN, WIND, floorAt, gripAt, pedalAt, pegAt, type Pose } from './riders';
import { shared } from '../actors/shared';
import { spring } from '../actors/view_math';
import { prop } from './stand';
import { Trailer } from './trailer';
import { ROOF, Special } from './special';
import { Tyres } from './tyres';
import { Drift } from './drift';
import { paints } from '../city/life';
export interface Ctx {
  g: Game;
  roads: Roads;
  models: Models;
  fx: Fx;
  list: Car[];
  player: Car | null;
  tank?: Tank;
  me: () => THREE.Vector3;
  pool: Map<Model, Visual[]>;
  makeBrain: (c: Car, ai: VehicleAi) => Brain;
  removed: (c: Car) => void;
  blast: (c: Car) => void;
  /** a passenger gets out */ dropOff: (c: Car) => void;
  /** a spot of the running mission is within r metres */ nearMission: (x: number, z: number, r: number) => boolean;
}
const UP = new THREE.Vector3(0, 1, 0),
  ZERO = { x: 0, y: 0, z: 0 },
  ID = { x: 0, y: 0, z: 0, w: 1 };
/** how much of the braking on Space (`Spec.halt`) pushes the nose down */ const DIVE = 0.4;
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  c = new THREE.Vector3(),
  d = new THREE.Vector3(),
  m4 = new THREE.Matrix4(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();
const RAYS = groups(0xffff, SOLID);
type Solid = Pick<Car, 'position' | 'fwd' | 'model'>;
/** Two wheels stand on two pairs of feelers, this far from the middle: inside the body, so that a wall beside it is never taken for ground. */ const TWIN = 0.17;
let seq = 0;
export class Car implements Vehicle {
  id: string;
  root: THREE.Object3D;
  body: RAPIER_T.RigidBody;
  position = new THREE.Vector3();
  yaw = 0;
  speed = 0;
  rpm = 0;
  throttle = 0;
  skid = 0;
  surface: Surface = 'dirt';
  health: number;
  maxHealth: number;
  dead = false;
  locked: boolean;
  /** no key and no word for getting in */ quiet = false;
  driver: 'player' | 'ai' | null = null;
  /** a real person sits at the wheel: no plain figure there */ manned = false;
  story: boolean;
  look: Look;
  mute: boolean;
  cargo: THREE.Object3D;
  spec: Spec;
  model: Model;
  vis: Visual;
  ctl: { gas: number; brake: number; steer: number; hand: boolean; drift?: boolean } = { gas: 0, brake: 0, steer: 0, hand: false };
  drift!: Drift;
  /** what this car can do beside driving, on the key Q */ special: Special | null = null;
  kin = false;
  brain: Brain | null = null;
  steer = 0;
  gear = 1;
  lights = false;
  dust = 0.25 + Math.random() * 0.3;
  /** housekeeping flags used by traffic */ traffic = false;
  checked = false;
  parked = false;
  police = false;
  frail = 1;
  born = 0;
  lastHit = -9;
  lastHitBy: unknown = null;
  touched = -1e9;
  maxRoll = 0;
  hornT = 0;
  camD = 0;
  seen = false;
  gone = false;
  burn = -1;
  fwd = new THREE.Vector3(0, 0, 1);
  left = new THREE.Vector3(1, 0, 0);
  up = new THREE.Vector3(0, 1, 0);
  vel = new THREE.Vector3();
  yawRate = 0;
  onGround = 0;
  slip = 0;
  private vc: RAPIER_T.DynamicRayCastVehicleController;
  cols: RAPIER_T.Collider[] = [];
  private st: number[] = [];
  private nw: number;
  private hubs: { x: number; z: number; r: number; front: boolean; vis: number[] }[] = [];
  private pp = new THREE.Vector3();
  private pq = new THREE.Quaternion();
  private cp = new THREE.Vector3();
  private cq = new THREE.Quaternion();
  private n = (seq * 7) % 20;
  private still = 0;
  private shift = 0;
  private lean = 0;
  /** how fast it tips over: it has weight */ private tips = { v: 0 };
  private steps = { v: 0 };
  private leanP = 0;
  private sunny = 1;
  private trail: { x: number; y: number; z: number; on: boolean }[] = [];
  private dustAcc = 0;
  private tyreAcc = 0;
  /** 0 to 1, how far the brake on Space has come in, `Spec.halt` */ private halting = 0;
  private smokeAcc = 0;
  private exAcc = 0;
  private pend = 0;
  private pendN = 0;
  private pendP = new THREE.Vector3();
  private pendO: unknown = null;
  private lastCrash = -9;
  pendV = 0;
  private v0 = new THREE.Vector3();
  private brakeOn = 0;
  private flip = 0;
  constructor(
    public x: Ctx,
    public kind: VehicleKind,
    o: VehicleSpawn,
  ) {
    const lk = o.look as Look;
    this.look = lk in BASE && x.models.has(lk) ? lk : kind;
    if (lk in BASE && this.look !== lk) console.warn(`vehicle ${lk} is not loaded, a ${kind} takes its place`);
    this.mute = this.look === 'bicycle';
    const S = (this.spec = this.look === kind ? SPECS[kind] : { ...SPECS[this.look], colors: kind === 'taxi' ? SPECS.taxi.colors : SPECS[this.look].colors }),
      g = x.g;
    this.model = x.models.get(this.look);
    this.id = o.id ?? `v${++seq}`;
    seq++;
    this.maxHealth = this.health = o.health ?? S.hp;
    this.lorry = lorry(S);
    if (S.clean) this.dust *= S.clean;
    this.locked = !!o.locked;
    this.story = !!o.story;
    this.born = g.time;
    this.vis = x.pool.get(this.model)?.pop() ?? new Visual(this.model, x.models);
    this.vis.reset();
    this.root = this.vis.root;
    this.root.name = 'vehicle_' + kind;
    this.cargo = this.vis.cargo;
    const paint = kind === 'taxi' ? S.colors : paints(this.look, S.colors);
    this.vis.paint(o.color ?? paint[(Math.random() * paint.length) | 0]);
    this.vis.dress(kind);
    g.scene.add(this.root);
    this.pose(o.x, o.z, o.yaw ?? 0, this.cp, this.cq, o.y);
    this.axes();
    this.cp.y += 0.03;
    this.pp.copy(this.cp);
    this.pq.copy(this.cq);
    const W = g.physics.world,
      M = this.model;
    const w = M.hw * 2,
      l = M.hl * 2,
      h = M.box.max.y,
      m = S.mass;
    const I = { x: (m / 12) * (h * h * 0.6 + l * l), y: (m / 12) * (w * w + l * l), z: (m / 12) * (w * w + h * h * 0.6) * (S.bike ? 6 : 1.25) };
    this.body = W.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(this.cp.x, this.cp.y, this.cp.z)
        .setRotation(this.cq)
        .setCcdEnabled(true)
        .setAngularDamping(0.45)
        .setLinearDamping(0)
        .setAdditionalMassProperties(m, { x: 0, y: S.comY, z: S.comZ }, I, ID),
    );
    const hx = S.open ?? M.hw - 0.03,
      z0 = M.box.min.z,
      z1 = M.box.max.z,
      hw = M.hw - 0.02,
      cl = S.clear,
      bt = S.belt,
      p: number[] = [];
    const ring = (y: number, zx0: number, zx1: number, k: number) => p.push(hx * k, y, zx0, -hx * k, y, zx0, hx * k, y, zx1, -hx * k, y, zx1);
    ring(cl, z0 * 0.7, z1 * 0.72, 0.85);
    ring(cl + 0.24, z0, z1, 1);
    ring(bt, z0, z1 * 0.98, 1);
    const top: number[] = [];
    const [c0, c1] = S.cabin;
    for (const [y, e, k] of [
      [bt - 0.05, 0, 1],
      [h, 0.18, 0.86],
    ] as const)
      for (const s of [1, -1]) top.push(s * hx * k, y, c0 + e, s * hx * k, y, c1 - e * 2.6);
    if (S.roof) {
      top.length = 0;
      for (const s of [1, -1]) {
        for (const [z, y, w] of S.roof) top.push(s * w, y, z);
        for (const z of [S.roof[0][0], c0, c1]) top.push(s * hx * 0.86, bt - 0.05, z);
      }
    }
    const axles = S.open
      ? [true, false].map((f) => {
          const q = M.wheels.filter((e) => e.front === f),
            z = q[0].pos.z,
            r = q[0].r;
          return [z - r * 0.8, z + r * 0.8].flatMap((e) => [r * 0.9, r * 1.95].flatMap((y) => [-hw, y, e, hw, y, e]));
        })
      : [];
    for (const pts of S.bike ? [p] : [p, top, ...axles]) {
      const ds = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
      if (!ds) continue;
      const col = W.createCollider(
        ds
          .setDensity(0)
          .setFriction(0.28)
          .setRestitution(0.22)
          .setCollisionGroups(groups(G.VEHICLE, 0xffff))
          .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
          .setContactForceEventThreshold(m * 25),
        this.body,
      );
      this.cols.push(col);
      g.physics.owners.set(col.handle, this);
    }
    this.vc = W.createVehicleController(this.body);
    this.vc.indexUpAxis = 1;
    this.vc.setIndexForwardAxis = 2;
    const ws = M.wheels;
    if (S.bike) {
      const f = ws.findIndex((q) => q.front),
        r = ws.findIndex((q) => !q.front);
      for (const [i, front] of [
        [f, true],
        [r, false],
      ] as const)
        for (const s of [1, -1]) this.hubs.push({ x: s * TWIN, z: ws[i]?.pos.z ?? (front ? S.size[5] : S.size[6]), r: ws[i]?.r ?? S.size[3], front, vis: [i] });
    } else ws.forEach((q, i) => this.hubs.push({ x: q.pos.x, z: q.pos.z, r: q.r, front: q.front, vis: [i] }));
    this.nw = this.hubs.length;
    this.tyres = new Tyres(this.hubs, S);
    this.drift = new Drift(S);
    if (S.skills) this.special = new Special(this, S.skills);
    const F = this.hubs.filter((q) => q.front),
      R = this.hubs.filter((q) => !q.front),
      zf = F.reduce((s, q) => s + q.z, 0) / F.length,
      zr = R.reduce((s, q) => s + q.z, 0) / R.length,
      sf = (S.comZ - zr) / (zf - zr);
    this.wb = zf - zr;
    this.zf = zf;
    this.zr = zr;
    this.hubs.forEach((q, i) => {
      const share = q.front ? sf / F.length : (1 - sf) / R.length,
        x0 = (9.81 * share) / S.k;
      this.st[i] = S.rest - x0;
      this.vc.addWheel({ x: q.x, y: q.r + S.rest - x0, z: q.z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, S.rest, q.r);
      const cr = Math.sqrt(S.k / this.nw) * (S.damp ?? 1);
      this.vc.setWheelSuspensionStiffness(i, S.k);
      this.vc.setWheelSuspensionCompression(i, cr * 0.75);
      this.vc.setWheelSuspensionRelaxation(i, cr * 1.15);
      this.vc.setWheelMaxSuspensionTravel(i, S.travel);
      this.vc.setWheelMaxSuspensionForce(i, m * 9.81 * 1.4);
      this.vc.setWheelSideFrictionStiffness(i, 1);
      this.trail.push({ x: 0, y: 0, z: 0, on: false });
    });
    if (this.look === 'tractor' && x.models.has('trailer')) this.trailer = new Trailer(this);
    if (S.bike) prop(this.vis, false);
    this.sync(1);
    x.list.push(this);
  }
  wb: number;
  zf: number;
  zr: number;
  tyres: Tyres;
  /** how far the engine has followed the pedal, -1 to 1 */ private pull = 0;
  /** the farm trailer behind a tractor */ trailer: Trailer | null = null;
  get wheelsLocal() {
    return this.hubs;
  }
  /** Resting pose on the ground at x, z. */
  pose(x: number, z: number, yaw: number, p: THREE.Vector3, q: THREE.Quaternion, y?: number) {
    Car.rest(this.x, this.model.spec, x, z, yaw, p, q, y);
  }
  static rest(ctx: Ctx, spec: Spec, x: number, z: number, yaw: number, p: THREE.Vector3, q: THREE.Quaternion, y?: number) {
    const W = ctx.g.world,
      R = ctx.roads;
    const h = (px: number, pz: number) => {
      const t = R.ground(px, pz);
      if (y === undefined) return t;
      const f = W.floorAt(px, pz, y);
      return Math.abs(f - y) < Math.abs(t - y) ? f : t;
    };
    const s = Math.sin(yaw),
      k = Math.cos(yaw),
      zf = spec.size[5],
      zr = spec.size[6],
      t = 0.6;
    const hf = h(x + s * zf, z + k * zf),
      hr = h(x + s * zr, z + k * zr),
      hl = h(x + k * t, z - s * t),
      hR = h(x - k * t, z + s * t);
    a.set(s * (zf - zr), hf - hr, k * (zf - zr)).normalize();
    b.set(2 * k * t, hl - hR, -2 * s * t).normalize();
    c.crossVectors(a, b).normalize();
    b.crossVectors(c, a);
    m4.makeBasis(b, c, a);
    q.setFromRotationMatrix(m4);
    p.set(x, (hf * -zr + hr * zf) / (zf - zr), z);
  }
  /** A gearbox worked by hand, for a mission: the gear with the speed each one tops out at, how much of the brakes is left, how strong the engine is, and a push along the road in m/s2 (below zero when the engine holds the wheels back). */ box: {
    gear: number;
    tops: number[];
    fade: number;
    hand: number;
    pull: number;
    push: number;
    /** ice under the wheels */ grip: number;
  } | null = null;
  /** The line last driven, so the same order given again goes on from here. */ trip: { points: unknown; path: Path | null; s: number } | null = null;
  setAi(ai: VehicleAi | null) {
    /* its body is no longer in the physics: a touch brings the whole game down */ if (this.gone) return;
    if (!ai) {
      this.brain?.stop();
      this.brain = null;
      if (this.driver === 'ai') this.driver = null;
      this.setKin(false);
      this.ctl.gas = 0;
      this.ctl.steer = 0;
      this.ctl.brake = 1;
      return;
    }
    if (this.dead) return;
    this.driver = 'ai';
    this.crumbs.length = 0;
    this.brain = this.x.makeBrain(this, ai);
    this.wake();
  }
  /** A car that slips out of a jam, or is far away, touches no other on its way: a body that moves on rails would throw the others through the street. */
  private thin = false;
  ghostly(on: boolean) {
    if (on === this.thin) return;
    if (!on && this.x.list.some((q) => q !== this && this.inside(q, 0.1))) return;
    this.thin = on;
    for (const c of this.cols) c.setCollisionGroups(groups(G.VEHICLE, on ? SOLID | G.PLAYER : 0xffff));
  }
  /** Air between this car and another, along its nose and beside it. */
  gap(q: Solid): [number, number] {
    const dx = q.position.x - this.position.x,
      dz = q.position.z - this.position.z,
      k = Math.abs(q.fwd.dot(this.fwd)),
      n = Math.abs(q.fwd.dot(this.left));
    return [
      Math.abs(dx * this.fwd.x + dz * this.fwd.z) - this.model.hl - q.model.hl * k - q.model.hw * n,
      Math.abs(dx * this.left.x + dz * this.left.z) - this.model.hw - q.model.hl * n - q.model.hw * k,
    ];
  }
  /** Has another car, or one that is about to appear, in its own body. */
  inside(q: Solid, air = 0) {
    return q.position.distanceToSquared(this.position) < 400 && Math.abs(q.position.y - this.position.y) < 2.6 && Math.max(...this.gap(q)) < air;
  }
  setKin(on: boolean, v = 0) {
    if (on === this.kin) return;
    this.wake();
    this.kin = on;
    this.body.setBodyType(on ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic, true);
    if (!on) {
      this.body.setLinvel({ x: this.fwd.x * v, y: this.fwd.y * v, z: this.fwd.z * v }, true);
      this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      this.vel.copy(this.fwd).multiplyScalar(v);
    }
  }
  /** Moves the vehicle at once. */
  place(x: number, z: number, yaw: number, y?: number, lift = 0.05) {
    this.wake();
    this.pose(x, z, yaw, this.cp, this.cq, y);
    this.axes();
    this.cp.y += lift;
    this.pp.copy(this.cp);
    this.pq.copy(this.cq);
    this.body.setTranslation(this.cp, true);
    this.body.setRotation(this.cq, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.steer = 0;
    this.arm = 0;
    this.crumbs.length = 0;
    this.pend = 0;
    this.still = 0;
    for (const t of this.trail) t.on = false;
    this.sync(1);
  }
  kinMove(p: THREE.Vector3, q: THREE.Quaternion, v: number, steer: number) {
    this.body.setNextKinematicTranslation(p);
    this.body.setNextKinematicRotation(q);
    this.cp.copy(p);
    this.cq.copy(q);
    this.speed = v;
    this.steer = steer;
    this.fwd.set(0, 0, 1).applyQuaternion(q);
    this.left.set(1, 0, 0).applyQuaternion(q);
    this.up.set(0, 1, 0).applyQuaternion(q);
    this.vel.copy(this.fwd).multiplyScalar(v);
    this.onGround = 1;
    const h = this.fwd;
    const y = Math.atan2(h.x, h.z);
    this.yawRate = wrap(y - this.yaw) * 60;
    this.yaw = y;
  }
  /** Start of a fixed step: remember the pose to draw from. */
  capture() {
    this.trailer?.capture();
    if (this.kin) return;
    const t = this.body.translation(),
      r = this.body.rotation();
    this.pp.set(t.x, t.y, t.z);
    this.pq.set(r.x, r.y, r.z, r.w);
  }
  /** Who sits inside: one of the street people, and up to three passengers (bits: beside the driver, behind left, behind right). */ who =
    (Math.random() * 4) | 0;
  pass = 0;
  private pose1 = -1;
  private turns = Math.random();
  private stand = 0;
  /** Bicycle without a street rider: only the pedals are drawn, turned by the road. */
  private cranks(dt: number, V: number) {
    this.stand = V < 0.6 ? this.stand + dt : 0;
    this.turns = (this.turns + 1 - (((V * dt) / 4.7) % 1)) % 1;
    const st = Math.round(this.turns * TURN) % TURN,
      rest = (this.turns - Math.round(this.turns * TURN) / TURN) * 6.2832,
      D = this.vis.driver,
      S = this.spec.seat,
      y = CRANKS[0] - S[1],
      z = CRANKS[1] - S[2],
      c = Math.cos(rest),
      s = Math.sin(rest);
    /* between two pictures the cranks turn about their axle */ D.rotation.x = -rest;
    D.position.set(S[0], S[1] + y - (y * c + z * s), S[2] + z - (z * c - y * s));
    if (this.pose1 === 1e4 + st) return;
    this.pose1 = 1e4 + st;
    this.vis.rider(this.x.models.riders.cranks(S, st));
  }
  /** 0 riding, 1 the left foot stands on the ground */ foot = 0;
  /** somebody left the headlights on */ beam = false;
  /** Two wheels: where the rider's foot (0 left, 1 right) goes, vehicle space. Left foot down when it stands. In an open car: on the pedals. */
  footAt(i: number, out: THREE.Vector3) {
    if (!this.spec.bike) return floorAt(this.look, i, this.spec.seat[0], out);
    if (this.mute) pedalAt(i, this.turns, out);
    else pegAt(i, out);
    const f = i ? 0 : this.foot;
    if (f > 0.001) {
      out.lerp(a.set(this.mute ? 0.3 : 0.27, 0.09, this.spec.seat[2] + 0.14), f);
      out.x += 0.1 * Math.sin(f * Math.PI);
    }
    return out;
  }
  /** Turns a direction with the bars. */
  barTurn(o: THREE.Vector3) {
    const f = this.model.fork;
    return f ? o.applyAxisAngle(f.axis, this.steer) : o;
  }
  handAt(i: number, out: THREE.Vector3) {
    const o = gripAt(this.look, i, out),
      f = this.model.fork;
    return o && f ? this.barTurn(o.sub(f.pos)).add(f.pos) : o;
  }
  private crew(dt: number, V: number) {
    const R = this.x.models.riders;
    if (!R.ready) return;
    const S = this.spec,
      D = this.vis.driver;
    if (D.rotation.x) {
      D.rotation.x = 0;
      D.position.set(...S.seat);
    }
    let pose: Pose = S.bike || this.look === 'cargo' ? 'ride' : 'drive',
      st = 0,
      k = 0;
    if (S.bike) {
      this.stand = V < 0.6 ? this.stand + dt : 0;
      if (this.stand > 0.25) {
        pose = 'foot';
        k = 1;
      } else if (this.mute) {
        pose = 'pedal';
        this.turns = (this.turns + 1 - (((V * dt) / 4.7) % 1)) % 1;
        st = (this.turns * TURN) | 0;
        k = 2 + st;
      }
    }
    if (pose === 'drive' && this.model.wheel && this.camD < 18) {
      /* close by, his hands go along with the wheel */ const w = (this.steer * TURNS) / WIND,
        now = this.pose1 >= 32 && this.pose1 < 8e3 ? (this.pose1 >> 5) - 50 : 0;
      st = Math.abs(w - now) > 0.7 ? clamp(Math.round(w), -4, 4) : now;
      k = 50 + st;
    }
    k = k * 32 + this.pass;
    if (k === this.pose1) return;
    const g = R.crew(this.look, S.seat, this.kind === 'police' ? -1 : this.who, pose, st, pose === 'drive' ? this.pass : 0, this.model.wheel);
    if (g) {
      this.pose1 = k;
      this.vis.rider(g);
    }
  }
  /** A boy sits beside the player, or waits in the car. */ mate = false;
  private boy() {
    if (this.pose1 === 2e4) return;
    const g = this.x.models.riders.mate(this.look, this.spec.seat);
    if (g) {
      this.pose1 = 2e4;
      this.vis.rider(g);
    } else this.vis.driver.visible = false;
  }
  prev() {
    this.pp.copy(this.cp);
    this.pq.copy(this.cq);
  }
  /** True when something other than the driver moved this sliding car. */
  shifted() {
    const t = this.body.translation();
    return Math.hypot(t.x - this.cp.x, t.z - this.cp.z) > 8;
  }
  fixed(dt: number) {
    this.trailer?.step();
    const B = this.body,
      S = this.spec;
    this.n++;
    this.leanP = this.lean;
    if (this.kin) {
      this.engine(dt);
      this.bikeLean(dt);
      return;
    }
    if (this.thin) this.ghostly(false);
    if (this.fresh) {
      this.fresh = false;
      return;
    } // Rapier never simulates a body whose first call is the wheel controller
    const C = this.ctl,
      Z = this.special,
      idle = Math.abs(C.gas) < 0.03 && (Math.abs(C.steer) < 0.05 || !this.driver) && !(Z?.busy && this.driver);
    if (this.rest) {
      const u = B.linvel(),
        w = B.angvel();
      if (idle && Math.abs(u.x) + Math.abs(u.y) + Math.abs(u.z) + Math.abs(w.x) + Math.abs(w.y) + Math.abs(w.z) < 0.16) {
        if (u.x || u.y || u.z || w.x || w.y || w.z) {
          B.setLinvel(ZERO, false);
          B.setAngvel(ZERO, false);
        }
        this.speed = 0;
        this.vel.set(0, 0, 0);
        this.throttle = 0;
        this.yawRate = 0;
        this.engine(dt);
        return;
      }
      this.wake();
    }
    const lv = B.linvel(),
      av = B.angvel(),
      r = B.rotation();
    q1.set(r.x, r.y, r.z, r.w);
    this.fwd.set(0, 0, 1).applyQuaternion(q1);
    this.left.set(1, 0, 0).applyQuaternion(q1);
    this.up.set(0, 1, 0).applyQuaternion(q1);
    this.vel.set(lv.x, lv.y, lv.z);
    const v = (this.speed = this.vel.dot(this.fwd)),
      side = this.vel.dot(this.left),
      sp = this.vel.length();
    this.yawRate = av.x * this.up.x + av.y * this.up.y + av.z * this.up.z;
    this.yaw = Math.atan2(this.fwd.x, this.fwd.z);
    const t = B.translation();
    if (!Number.isFinite(t.x + t.y + t.z)) {
      const p = this.position;
      this.place(p.x, p.z, this.yaw || 0);
      return;
    }
    if (this.n % (this.driver === 'player' ? 5 : 17) === 0) {
      const dk = this.x.roads.deck(t.x, t.z);
      this.surface = dk !== null && t.y > dk - 0.6 ? 'wood' : this.x.g.world.surfaceAt(t.x, t.z, t.y);
      const hh = this.x.g.world.heightAt(t.x, t.z);
      if (t.y < hh - 0.7 && dk === null) {
        this.place(t.x, t.z, this.yaw, undefined, 0.3);
        return;
      }
    }
    const [mu0, drag] = GRIP[this.surface],
      firm = this.surface === 'asphalt' || this.surface === 'wood';
    const X = this.box,
      snow = this.x.g.sky.lie ?? 0,
      mu =
        mu0 *
        S.grip *
        (Z?.hold(firm, snow) ?? 1) *
        this.x.g.sky.grip(this.surface) *
        (X?.grip ?? 1) *
        (firm ? 1 : (S.loose ?? 1)) *
        (1 - 0.14 * clamp(snow * 2, 0, 1)); /* nobody here has winter tyres */
    if (Z && this.driver) {
      Z.step(dt);
      const firm = 1 + Math.max(0, 0.0008 * v * v - 3) / 6;
      if (Math.abs(firm - this.firm) > 0.03 || (firm === 1 && this.firm !== 1)) this.springs(firm);
      if (Math.abs(Z.up - this.raised) > 1e-4) {
        this.raised = Z.up;
        this.rough = true;
        if (this.driver !== 'player') this.ruts();
      }
    }
    if (this.driver === 'player' && this.n % 2 === 0) this.ruts();
    const V = Math.abs(v);
    if (S.crawl) this.range(dt, V);
    const tyre = snow > 0.3 ? SLIP.snow : firm ? SLIP.firm : SLIP.loose;
    // steering: full lock when slow; when fast as much as the front tyres can use, plus countersteer once the tail is out
    const ack = Math.atan((this.wb * mu * 9.81) / Math.max(1, v * v)),
      more = tyre[0] * (S.bike ? 0.6 : 1) * clamp((V - 3) / 6, 0, 1),
      lim = Math.min(S.steer, ack + more);
    const slipA = V > 4 ? Math.atan2(side, V) : 0;
    this.slip = slipA;
    if (this.driver === 'player') {
      // his hand on the wheel: quick when slow, calmer the faster it goes, and back to the middle sooner than out of it. A stick is followed more closely than a key.
      // The turn grows evenly with the hand: first what the bend needs, and only near full lock the extra angle that makes the front tyres slide.
      const T = (0.2 + 0.16 * clamp((V - 8) / 22, 0, 1)) * (this.lorry ? 1.6 : S.bike ? 1.4 : 1) * (this.x.g.input.usingPad ? 0.5 : 1) * (S.quick ?? 1),
        home = Math.abs(C.steer) < Math.abs(this.arm) || C.steer * this.arm < 0,
        r = (dt / T) * (home ? 1.7 : 1);
      this.arm += clamp(C.steer - this.arm, -r, r);
      const h = Math.abs(this.arm);
      let want = Math.sign(this.arm) * Math.min(S.steer, h * Math.min(ack, S.steer) + h * h * more);
      if (V > 4 && v > 0 && !C.hand)
        want +=
          Math.sign(slipA) *
          Math.max(
            V > 6 ? clamp((Math.abs(slipA) - tyre[0] * 0.8) * 0.9, 0, 0.4) : 0,
            /* hands off: the front wheels turn the way the car goes, as a real steering does */ (1 - clamp(h * 4, 0, 1)) *
              Math.min(0.5, Math.max(0, Math.abs(slipA) - 0.02) * 0.8),
          );
      want = clamp(want, -S.steer, S.steer);
      if (S.drift && this.drift.ready(dt, (!!C.drift || !!Z?.drifting) && !C.hand, sp, v, this.onGround, this.arm, C.gas, Math.atan2(lv.x, lv.z), slipA) > 0)
        want = this.drift.wheel(want, slipA, this.arm);
      this.steer += clamp(want - this.steer, -5 * dt, 5 * dt);
    } else {
      this.arm = 0;
      const want = clamp(C.steer * lim, -S.steer, S.steer),
        back = Math.abs(want) < Math.abs(this.steer),
        rate = clamp(lim * (S.bike ? 3 : 7), 0.45, 2.6) * (back ? 1.6 : 1) * (this.lorry ? 0.6 : 1) * dt;
      this.steer += clamp(want - this.steer, -rate, rate);
    }
    // drive line: the engine follows the pedal, the gear decides how hard it can pull
    const gas = this.dead || (this.health <= 0 && !this.story) ? 0 : C.gas,
      top = gas < 0 ? (S.bike ? 1.3 : Math.min(this.lorry ? 4 : 6.5, S.top * 0.28)) : (Z?.top ?? S.top),
      dry = this.driver === 'player' && this.fuel <= 0 && !this.mute,
      weak = dry
        ? this.x.g.time % 1.7 < 0.45 || V > 6
          ? 0
          : 0.5 /* on the last fumes: it coughs along at a crawl */
        : this.health < this.maxHealth * 0.25
          ? 0.7
          : 1;
    this.pull += (gas - this.pull) * Math.min(1, dt / (S.lag ?? 0.07));
    if (this.pull * gas < 0 || Math.abs(this.pull) < 0.01) this.pull = 0;
    let F = 0;
    if (this.pull > 0) {
      const G = (X?.tops ?? Z?.tops ?? S.gears)[this.gear - 1],
        q = clamp(V / G, 0.3, 1.08);
      F = Math.min(S.force * (1 + this.low), (S.power / G) * (1 + q - q * q)) * this.pull * weak;
    } else if (this.pull < 0) F = Math.min(S.force * (1 + this.low), S.power / Math.max(3, V)) * this.pull * weak * (S.bike ? 0.35 : 0.8);
    if (Z) F *= Z.pull;
    if (V > top && v * gas > 0) F = 0;
    if (X) F = V > X.tops[X.gear - 1] && F * v > 0 ? 0 : F * X.pull;
    if (this.shift > 0) {
      this.shift -= dt;
      F *= 0.12;
    }
    if (this.mute && F > 0) F *= 1 + clamp(1.8 - V, 0, 1) * clamp(this.fwd.y * 6, 0, 1);
    /* too steep to pedal: standing up, then pushing */ this.throttle = Z?.both ? 1 : Math.abs(gas);
    let brake = X ? C.brake * X.fade + (C.hand ? X.hand : 0) : C.brake;
    const left = !this.driver || this.dead,
      soft = !!S.halt && C.hand;
    if (gas === 0 && V < 0.6 && brake === 0 && !left && !Z?.winch?.reel) brake = Math.abs(this.fwd.y) > 0.04 ? 1 : 0.35;
    let ground = 0;
    for (let i = 0; i < this.nw; i++) {
      if (this.vc.wheelIsInContact(i)) ground++;
      this.vc.setWheelSteering(i, this.hubs[i].front ? this.steer : 0);
      this.vc.setWheelFrictionSlip(i, 0);
    }
    this.onGround = ground / this.nw;
    this.vc.updateVehicle(dt, undefined, RAYS); /* gives the springs and where each wheel stands; the tyres are ours */
    const T = this.tyres;
    T.act(
      this,
      this.vc,
      dt,
      soft || (brake > 0.02 && gas * v <= 0) ? 0 : F,
      left ? 0 : soft ? (V < 1 ? 0.5 : 0.1) : brake,
      (C.hand && !X && !S.halt) || left,
      mu *
        (1 + ((S.crawl ?? 1) - 1) * this.low) *
        (this.driver === 'ai'
          ? 1.1 + 0.5 * clamp(snow * 2, 0, 1)
          : 1 +
            (S.bike ? 0.3 : 0.6) *
              clamp(snow * 2, 0, 1) *
              clamp((9 - V) / 5, 0, 1) *
              this.chains) /* snow chains (on a bike: feet): they bite when slow, and leave a fast car as slippery as before */,
      tyre,
      !firm || snow > 0.15 || this.fwd.y > 0.12,
    );
    if (Z && Z.burn > 0.2) {
      T.skid = Math.max(T.skid, Z.burn);
      this.hubs.forEach((q, i) => (T.spin[i] ||= !q.front));
    }
    const g = this.onGround,
      hang = g > 0.4 ? this.drift.on : 0;
    if (hang > 0) this.hangOut(dt, sp, mu, !firm, lv);
    if (S.wild) this.touch(dt, lv.y);
    if (soft && !left) {
      const l = B.linvel(),
        w = B.angvel(),
        U = this.up;
      this.halting = Math.min(1, this.halting + dt / 0.45);
      if (g > 0) {
        /* it bites softly, holds, and lets go a little before it stands; the springs stay free, so the nose dives and comes back */
        const dec = (S.halt! + 0.12 * sp) * this.halting * (2 - this.halting) * (0.55 + 0.45 * Math.min(1, sp / 4)),
          k = Math.max(0, 1 - (dec * dt) / Math.max(sp, 0.01)),
          n = l.x * U.x + l.y * U.y + l.z * U.z,
          y = (w.x * U.x + w.y * U.y + w.z * U.z) * 0.04;
        a.set(l.x - U.x * n, l.y - U.y * n, l.z - U.z * n);
        B.setLinvel({ x: a.x * k + U.x * n, y: a.y * k + U.y * n, z: a.z * k + U.z * n }, true);
        B.setAngvel({ x: w.x - U.x * y, y: w.y - U.y * y, z: w.z - U.z * y }, true);
        const go = a.length();
        if (go > 0.5) B.applyTorqueImpulse(b.crossVectors(U, a).multiplyScalar((S.mass * S.comY * DIVE * dec * Math.min(1, go / 3) * dt) / go), true);
        if (sp > 9) T.skid = Math.max(T.skid, 0.4 * this.halting);
      }
    } else this.halting = 0;
    // Wheels down: past about 12 degrees of roll against the slope of the ground, ease the body back. Hard hits can still tip it.
    if (g > 0 && !S.bike && this.up.y > 0.3 && this.x.g.time - this.lastHit > 0.5) {
      const W = this.x.g.world,
        hx = Math.cos(this.yaw),
        hz = -Math.sin(this.yaw),
        p = B.translation(),
        sl = W.onDeck(p.x, p.z, p.y) ? 0 : clamp((W.heightAt(p.x + hx, p.z + hz) - W.heightAt(p.x - hx, p.z - hz)) / 2, -0.6, 0.6),
        rl = this.left.y - sl;
      if (Math.abs(rl) > 0.21) {
        const w = B.angvel(),
          wr = w.x * this.fwd.x + w.y * this.fwd.y + w.z * this.fwd.z,
          out = wr * rl > 0 ? wr * 0.35 : 0,
          e = -out - (rl - Math.sign(rl) * 0.21) * 0.9;
        B.setAngvel({ x: w.x + this.fwd.x * e, y: w.y + this.fwd.y * e, z: w.z + this.fwd.z * e }, true);
      }
    }
    // drag, rolling resistance, downforce, heavier fall so that crests do not send cars flying
    const dr =
      ((S.power * 0.92) / (Z?.top ?? S.top) ** 3 / S.mass) * sp +
      (V > 0.3 ? ((drag + (gas === 0 ? (X ? 0.35 : 0.2 + 0.5 * clamp(V / S.gears[this.gear - 1], 0, 1)) : 0)) * g) / Math.max(sp, 1) : 0);
    if (X && g > 0 && X.push) {
      const k = X.push * g * S.mass * dt;
      B.applyImpulse({ x: this.fwd.x * k, y: this.fwd.y * k, z: this.fwd.z * k }, true);
    }
    const down = g > 0 ? 0.0008 * v * v : 2.2;
    B.applyImpulse(
      {
        x: (-lv.x * dr - this.up.x * down * (g > 0 ? 1 : 0)) * S.mass * dt,
        y: -(g > 0 ? this.up.y * down : down) * S.mass * dt - lv.y * dr * S.mass * dt * 0.2,
        z: (-lv.z * dr - this.up.z * down * (g > 0 ? 1 : 0)) * S.mass * dt,
      },
      true,
    );
    if (g < 0.3) {
      const w = B.angvel();
      B.setAngvel({ x: w.x * 0.985, y: w.y * 0.985, z: w.z * 0.985 }, true);
    } else if (Math.abs(slipA) > 0.45 && V > 5) {
      const w = B.angvel(),
        k = 1 - 0.03 * (1 - hang) * Math.min(1, (Math.abs(slipA) - 0.45) * 3);
      B.setAngvel({ x: w.x, y: w.y * k, z: w.z }, true);
    }
    if (S.bike) {
      const w = B.angvel(),
        wr = w.x * this.fwd.x + w.y * this.fwd.y + w.z * this.fwd.z;
      b.crossVectors(this.up, UP);
      const e = b.dot(this.fwd) * (g > 0 ? 5 : 9) - wr * 0.35;
      /* the rider holds the pitch and cannot spin faster than the tyres allow */ const L = this.left,
        U = this.up,
        wp = w.x * L.x + w.y * L.y + w.z * L.z,
        wy = w.x * U.x + w.y * U.y + w.z * U.z,
        lean = this.fwd.y,
        p = -wp * (g > 0 ? 0.04 : 0.12) + (Math.abs(lean) > 0.4 ? (lean - Math.sign(lean) * 0.4) * 1.6 : 0),
        my = Math.max(0.6, Math.min(2.6, (mu * 9.81 * (C.hand && this.driver === 'player' && !firm ? 2 : 1.25)) / Math.max(1, Math.abs(v)))),
        y =
          clamp(wy, -my, my) *
            (1 -
              0.12 *
                clamp(
                  (Math.abs(slipA) -
                    (this.driver === 'player' && !firm && tyre[0] < 0.22 && (gas > 0.5 || C.hand)
                      ? C.hand
                        ? 0.28
                        : 0.18
                      : 0.03)) /* on a dry track he lets it hang out while he holds the gas or the rear brake */ *
                    12,
                  0,
                  1,
                )) /* he catches the tail with his body */ -
          wy;
      B.setAngvel(
        { x: w.x + this.fwd.x * e + L.x * p + U.x * y, y: w.y + this.fwd.y * e + L.y * p + U.y * y, z: w.z + this.fwd.z * e + L.z * p + U.z * y },
        true,
      );
    }
    this.skid += ((g > 0 ? T.skid : 0) - this.skid) * Math.min(1, dt * 14);
    if (this.skid < 0.01) this.skid = 0;
    if (g > 0.5) this.maxRoll = Math.max(this.maxRoll, Math.abs(Math.asin(clamp(this.left.y, -1, 1))));
    this.engine(dt);
    this.bikeLean(dt);
    this.brakeOn = brake > 0.1 && this.driver ? 1 : C.hand ? 1 : 0;
    const E = this.x.g.world.end;
    if (E && this.driver === 'player' && !this.x.g.world.tracks.some((q) => q.has(t.x, t.z))) {
      const l = B.linvel();
      a.set(l.x, 0, l.z);
      if (E.hold(this.x.g, t.x, t.z, a, 4)) {
        /* whoever flies off the race track here is much too fast: he is braked hard, not stopped dead */ const k = Math.min(1, (30 * dt) / Math.hypot(a.x - l.x, a.z - l.z));
        B.setLinvel({ x: l.x + (a.x - l.x) * k, y: l.y, z: l.z + (a.z - l.z) * k }, true);
        this.brakeOn = 1;
      }
    }
    if (this.driver !== 'ai' && sp > 0.15) this.verge();
    if (this.driver === 'player' || this.slick) this.heed(dt, sp, g);
    // rest
    if (idle && !C.hand && sp < 0.12 && Math.abs(av.x) + Math.abs(av.y) + Math.abs(av.z) < 0.12 && g >= 0.5) {
      if (++this.still > 24) {
        this.rest = true;
        B.setGravityScale(0, true);
        B.setLinvel(ZERO, true);
        B.setAngvel(ZERO, true);
        this.speed = 0;
        this.skid = 0;
      }
    } else this.still = 0;
    if (this.up.y < 0.35 && sp < 1.5) this.flip += dt;
    else this.flip = 0;
    if (this.flip > (this.camD > 40 ? 1.2 : 2.5) && this.driver === 'ai' && !this.dead) this.recover();
  }
  /** Where the ground ends, at the edge of the map, a vehicle is braked in time and held, whatever its speed; along the edge it goes on. The same rule stops the hero on foot: no ground a little way ahead. */
  private verge() {
    const P = this.body.translation(),
      l = this.body.linvel(),
      hw = this.model.hw,
      hl = this.model.hl,
      R = this.x.roads;
    let vx = l.x,
      vz = l.z;
    for (const k of [0, 1]) {
      const v = k ? vz : vx,
        s = Math.sign(v),
        half = Math.abs(k ? this.fwd.z : this.fwd.x) * hl + Math.abs(k ? this.left.z : this.left.x) * hw + 0.3,
        far = (v * v) / 14 + Math.abs(v) / 30;
      if (Math.abs(v) < 0.05) continue;
      const at = (d: number) => (k ? R.has(P.x, P.z + s * (d + 15.5)) : R.has(P.x + s * (d + 15.5), P.z));
      /* the unseen wall stands 14 m inside the edge (world/terrain.ts, fence): stop before it, and do not crash into nothing */ if (at(half + far)) continue;
      let a = -half,
        b = half + far;
      for (let i = 0; i < 7; i++) {
        const m = (a + b) / 2;
        if (at(m)) a = m;
        else b = m;
      }
      const most = Math.sqrt(14 * Math.max(0, a - half));
      if (Math.abs(v) <= most) continue;
      if (k) vz = s * most;
      else vx = s * most;
      if (this.driver === 'player' && this.x.g.time > this.told) {
        this.told = this.x.g.time + 60;
        this.x.g.ui.toast(['The map ends here', 'آخر نقشه'], ['The road goes no further', 'از اینجا پیش سرک نیست']);
      }
    }
    if (vx !== l.x || vz !== l.z) this.body.setLinvel({ x: vx, y: l.y, z: vz }, true);
  }
  private told = -1;
  /** the last landing, 0 to 1, until the view has taken it */ land = 0;
  private air = 0;
  private drop = 0;
  /** Down again after a jump: how hard. */
  private touch(dt: number, vy: number) {
    if (this.onGround < 0.3) {
      this.air += dt;
      this.drop = Math.max(this.drop, -vy);
    } else if (this.onGround >= 0.5) {
      if (this.air > 0.15 && this.drop > 1.2) this.land = clamp((this.drop - 0.6) / 5, 0, 1);
      this.air = this.drop = 0;
    }
  }
  /** Holes and ruts: each spring is set a little longer or shorter by where its wheel stands. */
  private ruts() {
    const s = this.surface,
      V = Math.abs(this.speed),
      k =
        (s === 'asphalt' || s === 'wood' || s === 'water' ? 0 : s === 'gravel' || s === 'rock' ? 0.032 : 0.026) *
        clamp((V - 0.6) / 3, 0, 1) *
        (this.spec.bike ? 0.6 : 1) *
        (1 - 0.6 * clamp(this.x.g.sky.lie ?? 0, 0, 1));
    /* snow fills them */ if (!k && !this.rough) return;
    this.rough = k > 0;
    const p = this.body.translation();
    for (let i = 0; i < this.nw; i++) {
      const h = this.hubs[i],
        x = p.x + this.fwd.x * h.z + this.left.x * h.x,
        z = p.z + this.fwd.z * h.z + this.left.z * h.x;
      this.vc.setWheelSuspensionRestLength(
        i,
        this.spec.rest + this.raised + k * (0.6 * Math.sin(x * 2.3 + 1.7 * Math.sin(z * 1.1)) + 0.4 * Math.sin(z * 3.1 + 1.3 * Math.sin(x * 0.9))),
      );
    }
  }
  private rough = false;
  /** how much higher the body stands than usual, m */ private raised = 0;
  /** low gear, 0 to 1: in on a climb, across a slope, over rocks and when it stands with the foot down, out again with speed */ low = 0;
  private range(dt: number, V: number) {
    const L = this.tyres.load,
      all = L.reduce((s, q) => s + q, 0),
      tilt = Math.max(Math.abs(this.fwd.y) - 0.14, Math.abs(this.left.y) - 0.18) * 5,
      rocks = all > 0 ? (Math.max(...L) / all - 0.4) * 5 : 0,
      held = V < 1.2 && Math.abs(this.ctl.gas) > 0.5 ? 1 : 0,
      want = clamp(Math.max(tilt, rocks, held), 0, 1) * clamp((11 - V) / 5, 0, 1);
    this.low += clamp(want - this.low, -1.2 * dt, 4 * dt);
  }
  private fresh = true;
  /** At rest: no gravity and no wheel forces, so that nothing creeps or jitters; any push ends it. */
  rest = false;
  /** Stands still at once, also where the ground is not solid yet because the player is far. */
  /** Which way it looks: known at once after it is put somewhere, not only after the next step of the physics. */
  private axes() {
    const q = this.cq;
    this.fwd.set(0, 0, 1).applyQuaternion(q);
    this.left.set(1, 0, 0).applyQuaternion(q);
    this.up.set(0, 1, 0).applyQuaternion(q);
    this.yaw = Math.atan2(this.fwd.x, this.fwd.z);
  }
  settle() {
    this.axes();
    this.rest = true;
    this.body.setGravityScale(0, false);
    this.body.setLinvel(ZERO, false);
    this.body.setAngvel(ZERO, false);
  }
  wake() {
    this.still = 0;
    if (!this.rest) {
      this.body.wakeUp();
      return;
    }
    this.rest = false;
    this.body.setGravityScale(1, true);
  }
  get flipped() {
    return this.flip > 0.4 || this.up.y < 0.35;
  }
  private bikeLean(dt: number) {
    if (!this.spec.bike) return;
    const m = this.mute ? 0.36 : 0.6,
      w = clamp(Math.atan((this.speed * this.yawRate) / 9.81) * (this.mute ? 0.65 : 0.9), -m, m);
    /* a tight slow turn is mostly steered, not leaned */ this.lean = spring(this.lean, this.tips, w, 0.36, dt);
  }
  private engine(dt: number) {
    const S = this.spec,
      V = Math.abs(this.speed);
    if (!this.driver || this.dead) {
      this.rpm = Math.max(0, this.rpm - 2500 * dt);
      return;
    }
    const G = this.box?.tops ?? this.special?.tops ?? S.gears;
    if (this.box) this.gear = this.box.gear;
    else if (this.shift <= 0) {
      const g1 = this.gear,
        need = this.spec.mass * (9.81 * this.fwd.y + 0.25);
      if (g1 < G.length && V > G[g1 - 1] * 0.93 && (this.throttle < 0.2 || V > G[g1 - 1] * 1.02 || (S.power / G[g1]) * 1.2 > need) && this.speed > 0) {
        this.gear++;
        this.shift = S.change ?? 0.26;
      } else if (
        this.gear > 1 &&
        V < G[this.gear - 2] * (this.throttle < 0.7 ? 0.6 : (S.power / G[this.gear - 1]) * 1.2 < need ? 0.9 : S.mass > 2500 ? 0.7 : 0.8)
      ) {
        this.gear--;
        this.shift = 0.12;
      }
    }
    const idle = 850,
      max = this.lorry ? 2900 : S.bike || this.kind === 'zarang' ? 7800 : 5800;
    const th = this.kin ? 0.35 : this.throttle;
    let t = idle + (max - idle) * clamp(V / G[this.gear - 1], 0, 1.05);
    if (this.gear === 1) t = Math.max(t, idle + th * (max - idle) * 0.42);
    t += this.skid * th * 900 + th * 150;
    if (!this.kin && this.onGround < 0.3 && th > 0.3 && this.shift <= 0) t = Math.max(t, idle + th * (max - idle) * 0.92);
    /* wheels in the air, foot down */ this.rpm += (t - this.rpm) * Math.min(1, dt * (this.shift > 0 ? 9 : 14));
  }
  /** Drifting: the body turns as the hand wants, and the foot keeps the speed. */
  private hangOut(dt: number, sp: number, mu: number, loose: boolean, was: { x: number; z: number }) {
    const D = this.drift,
      B = this.body,
      w = B.angvel(),
      l = B.linvel(),
      U = this.up,
      held = (!!this.ctl.drift || !!this.special?.drifting) && !this.ctl.hand,
      gas = this.pull,
      k = (D.turn(held, this.slip, this.arm, gas, sp, loose) - (w.x * U.x + w.y * U.y + w.z * U.z)) * Math.min(1, dt * 11) * D.on;
    B.setAngvel({ x: w.x + U.x * k, y: w.y + U.y * k, z: w.z + U.z * k }, true);
    if (sp < 0.5) return;
    const x = was.x / sp,
      z = was.z / sp,
      dx = l.x - was.x,
      dz = l.z - was.z,
      [f, s] = D.carry(this.arm, gas, sp, mu, (dx * x + dz * z) / dt, (dx * z - dz * x) / dt, loose);
    B.setLinvel({ x: l.x + (x * f + z * s) * dt, y: l.y, z: l.z + (z * f - x * s) * dt }, true);
  }
  /** how far his arm has turned the wheel, -1 to 1 */ arm = 0;
  /** where the player last drove freely, newest last: x, y, z, yaw */ private crumbs: number[][] = [];
  private jam = 0;
  private slick = false;
  /** The player's car remembers where it drove freely. Jammed between things with the foot down, its sides get slippery, so that it can pull itself out. */
  private heed(dt: number, sp: number, g: number) {
    const mine = this.driver === 'player',
      C = this.ctl,
      t = this.body.translation(),
      k = this.crumbs,
      l = k[k.length - 1];
    if (mine && g === 1 && this.up.y > 0.85 && sp > 2 && this.x.g.time - this.lastHit > 1 && (!l || (l[0] - t.x) ** 2 + (l[2] - t.z) ** 2 > 9)) {
      k.push([t.x, t.y, t.z, this.yaw]);
      if (k.length > 24) k.shift();
    }
    this.jam = mine && Math.abs(C.gas) > 0.4 && sp < 0.5 ? this.jam + dt : !mine || sp > 1.2 || Math.abs(C.gas) < 0.1 ? 0 : this.jam;
    const slick = this.jam > 0.5;
    /* squeezed in: a hand's breadth at a time towards where there is room */ if (slick && (this.nudge -= dt) < 0) {
      this.nudge = 0.1;
      const s = Math.sign(C.gas),
        f = this.fwd;
      if (!this.room(t.x, t.y, t.z, this.yaw, -0.06) /* something touches it */ && this.room(t.x + f.x * 0.3 * s, t.y, t.z + f.z * 0.3 * s, this.yaw, 0.08))
        this.body.setTranslation({ x: t.x + f.x * 0.06 * s, y: t.y, z: t.z + f.z * 0.06 * s }, true);
    }
    if (slick === this.slick) return;
    this.slick = slick;
    for (const c of this.cols) {
      c.setFriction(slick ? 0 : 0.28);
      c.setFrictionCombineRule(slick ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average);
    }
  }
  private nudge = 0;
  /** Room for the whole vehicle at this place: nothing solid, no other vehicle. */
  private room(x: number, y: number, z: number, yaw: number, slim = 0) {
    const M = this.model,
      hy = Math.max(0.2, (M.box.max.y - this.spec.clear) / 2 - 0.1);
    return !this.x.g.physics.world.intersectionWithShape(
      { x, y: y + this.spec.clear + hy + 0.15, z },
      { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      new RAPIER.Cuboid(M.hw - slim, hy, M.hl - slim),
      undefined,
      groups(0xffff, G.STATIC | G.VEHICLE | G.PROP),
      undefined,
      this.body,
    );
  }
  /** The R key. On its roof with room around: back on its wheels. Else back to where it last drove freely, the newest such place that is free now; without one, to the nearest road. */
  free() {
    const t = this.body.translation(),
      k = this.crumbs;
    if (this.flipped && this.room(t.x, t.y - 0.4, t.z, this.yaw)) return this.recover();
    for (let i = k.length - 1; i >= 0; i--) {
      const [x, y, z, yaw] = k[i],
        d = (x - t.x) ** 2 + (z - t.z) ** 2;
      if (d < (this.model.hl + 2.5) ** 2 || d > 150 * 150 || !this.room(x, y, z, yaw)) continue;
      const older = k.slice(0, i);
      this.place(x, z, yaw, y, 0.2);
      this.crumbs = older;
      this.flip = 0;
      return;
    }
    this.recover(!this.flipped);
  }
  /** Puts the vehicle back on its wheels, or on the nearest road when it is stuck. */
  recover(road = false) {
    const t = this.body.translation();
    let x = t.x,
      z = t.z,
      yaw = this.yaw,
      top: number | undefined;
    if (road) {
      const up = !!this.x.g.world.onDeck(x, z, t.y),
        n = this.x.g.world.nearestRoad(x, z, 40, 3, t.y);
      if (n) {
        let p = n.road.p,
          k = Math.min(n.k, p.length - 6),
          b = 70;
        /* nearest stretch of any road with no car on it */ for (const r of this.x.g.world.roads)
          if (r.w >= 3 && (r.dk !== undefined) === up)
            for (let j = 0; j <= r.p.length - 6; j += 3) {
              const d = Math.hypot(r.p[j] - t.x, r.p[j + 2] - t.z);
              if (d < b && !this.x.list.some((c) => c !== this && Math.hypot(c.position.x - r.p[j], c.position.z - r.p[j + 2]) < 6)) {
                b = d;
                p = r.p;
                k = j;
              }
            }
        x = p[k];
        z = p[k + 2];
        if (up) top = p[k + 1];
        const y = Math.atan2(p[k + 3] - x, p[k + 5] - z);
        yaw = Math.cos(y - yaw) >= 0 ? y : y + Math.PI;
      }
    }
    const y = road ? top : t.y - 0.4;
    this.place(x, z, yaw, y, 0.35);
    this.flip = 0;
  }
  // ---- damage
  contact(dv: number, other: unknown, p: THREE.Vector3 | null) {
    if (this.pend === 0) {
      this.pendN = 5;
      this.pendO = null;
      this.pendV = this.vel.length();
      this.v0.copy(this.vel);
      if (p) this.pendP.copy(p);
      else this.pendP.copy(this.position).addScaledVector(this.fwd, this.model.hl * Math.sign(this.speed || 1));
    }
    this.pend += dv;
    if (other) this.pendO = other;
  }
  settleContacts() {
    if (!(this.pend > 0) || --this.pendN > 0) return;
    let pw = this.pend;
    this.pend = 0;
    if (this.kin) pw = Math.min(pw, 12) * 0.5;
    else {
      const l = this.body.linvel();
      pw = Math.min(pw, Math.hypot(this.v0.x - l.x, this.v0.y - l.y, this.v0.z - l.z));
    }
    const g = this.x.g;
    if (pw < 1.4 || g.time - this.lastCrash < 0.22) return;
    this.lastCrash = g.time;
    const o = this.pendO instanceof Car ? this.pendO : null;
    this.lastHit = g.time;
    this.lastHitBy = this.pendO;
    const pos = this.pendP.clone();
    g.emit('vehicle:crash', { v: this, power: pw, pos });
    if (o && this.id < o.id) {
      const f = this.pendV >= o.pendV;
      g.emit('vehicle:hit', { a: f ? this : o, b: f ? o : this, power: pw });
    }
    a.copy(pos);
    this.root.worldToLocal(a);
    b.copy(a);
    b.y = 0;
    if (Math.abs(b.x) / this.model.hw > Math.abs(b.z) / this.model.hl) b.set(-Math.sign(b.x), 0, 0);
    else b.set(0, 0, -Math.sign(b.z));
    const soft = b.z < 0 ? 1 - Math.max(this.bar, this.spec.bar ?? 0) : 1;
    this.damage(Math.max(0, pw - 1.8) * 1.7 * this.frail * soft);
    this.brain?.onHit(pw, o);
    a.copy(pos);
    this.root.worldToLocal(a);
    if (this.camD < 90) {
      if (pw * soft > 2.5) {
        const d = clamp((pw * soft - 1) * 0.045, 0.05, 0.42),
          r = clamp(0.35 + pw * soft * 0.075, 0.45, 1.25);
        this.vis.bash(a, b, d, r);
        if (this.story) {
          this.dents.push([a.x, a.y, a.z, b.x > 0 ? 1 : b.x < 0 ? 2 : b.z > 0 ? 3 : 4, d, r].map((q) => Math.round(q * 100) / 100));
          if (this.dents.length > 8) this.dents.shift();
        }
      }
      const n = Math.min(14, 3 + pw);
      for (let i = 0; i < n; i++) {
        this.x.fx.puff('dust', pos.x, pos.y, pos.z, rnd(3), Math.random() * 2, rnd(3), 0.4, 0.7, this.sunny, pos.y - 1.2);
        if (pw > 4) this.x.fx.puff(i & 1 ? 'spark' : 'clod', pos.x, pos.y, pos.z, rnd(7), 1 + Math.random() * 4, rnd(7), 0.05);
      }
    }
  }
  damage(n: number) {
    if (this.dead || n <= 0) return;
    this.health = Math.max(0, this.health - n);
    if (this.health > 0) return;
    if (this.story) this.die(false);
    else if (this.burn < 0) {
      this.burn = 5;
      if (this.driver === 'ai') {
        this.brain?.stop();
        this.brain = null;
        this.setKin(false);
      }
    }
  }
  /** The end of it. With a bang it burns out. */ die(boom: boolean) {
    if (this.dead) return;
    this.dead = true;
    this.burn = boom ? 40 : -1;
    this.setKin(false);
    this.brain?.stop();
    this.brain = null;
    if (this.driver === 'ai') this.driver = null;
    this.x.g.emit('vehicle:dead', { v: this });
    if (boom) this.x.blast(this);
  }
  /** Goods on board: they weigh on the springs and the tyres, and the engine has more to pull. `springs` above 1 are stiffer ones from the workshop. */
  carry(kg: number, springs = 1) {
    if (kg === this.goods && springs === this.stiff) return;
    this.goods = kg;
    this.stiff = springs;
    const S = this.spec,
      m = S.mass,
      all = m + kg,
      M = this.model,
      w = M.hw * 2,
      l = M.hl * 2,
      h = M.box.max.y,
      c = this.cargo.position;
    this.body.setAdditionalMassProperties(
      all,
      { x: 0, y: (S.comY * m + c.y * kg) / all, z: (S.comZ * m + c.z * kg) / all },
      { x: (all / 12) * (h * h * 0.6 + l * l), y: (all / 12) * (w * w + l * l), z: (all / 12) * (w * w + h * h * 0.6) * (S.bike ? 6 : 1.25) },
      ID,
      true,
    );
    this.springs(1);
  }
  private springs(firm: number) {
    this.firm = firm;
    const S = this.spec,
      all = S.mass + this.goods,
      k = (S.k * this.stiff * firm * S.mass) / all,
      cr = Math.sqrt(k / this.nw) * (S.damp ?? 1);
    for (let i = 0; i < this.nw; i++) {
      this.vc.setWheelSuspensionStiffness(i, k);
      this.vc.setWheelSuspensionCompression(i, cr * 0.75);
      this.vc.setWheelSuspensionRelaxation(i, cr * 1.15);
      this.vc.setWheelMaxSuspensionForce(i, all * 9.81 * 1.4 * firm);
    }
  }
  /** the air presses the car down: above 220 km/h the springs grow firmer, or the tail sits down on the road */ private firm = 1;
  goods = 0;
  private stiff = 1;
  /** a steel bar in front takes this part of a knock */ bar = 0;
  private lorry = false;
  get proof() {
    return !!this.spec.proof;
  }
  /** fresh oil and tight snow chains: 1 is the usual hold in snow */ chains = 1;
  /** The dents it has, the last eight: where, from which side, how deep and how wide. */ dents: number[][] = [];
  /** Puts back the dents of an earlier game. */
  dented(l: number[][]) {
    this.dents = l.slice(-8);
    for (const [x, y, z, s, d, r] of this.dents) this.vis.bash(a.set(x, y, z), b.set(s === 1 ? 1 : s === 2 ? -1 : 0, 0, s === 3 ? 1 : s === 4 ? -1 : 0), d, r);
  }
  repair() {
    this.dents = [];
    this.health = this.maxHealth;
    this.burn = -1;
    this.dead = false;
    const c = this.vis.a.array.slice();
    const kids = [...this.cargo.children];
    this.vis.reset();
    for (const k of kids) this.cargo.add(k);
    this.vis.a.array.set(c);
  }
  horn() {
    if (this.hornT > 0 || this.dead || (this.mute && this.driver !== 'player')) return;
    /* a bicycle rings its bell */ this.hornT = 0.5;
    if (this.driver === 'player') shared.horn?.(this);
    this.x.g.audio.play('horn', { pos: this.position, vol: 0.8, rate: this.spec.bike || this.kind === 'zarang' ? 1.35 : this.kind === 'truck' ? 0.72 : 1 });
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    this.special?.winch?.gone();
    this.trailer?.remove();
    const g = this.x.g;
    this.brain?.stop();
    this.brain = null;
    for (const c of this.cols) g.physics.owners.delete(c.handle);
    g.physics.world.removeVehicleController(this.vc);
    g.physics.world.removeRigidBody(this.body);
    g.scene.remove(this.root);
    let p = this.x.pool.get(this.model);
    if (!p) this.x.pool.set(this.model, (p = []));
    p.push(this.vis);
    const i = this.x.list.indexOf(this);
    if (i >= 0) this.x.list.splice(i, 1);
    this.x.removed(this);
  }
  // ---- drawing
  sync(alpha: number) {
    if (!this.kin) {
      const t = this.body.translation(),
        r = this.body.rotation();
      this.cp.set(t.x, t.y, t.z);
      this.cq.set(r.x, r.y, r.z, r.w);
    }
    this.root.position.lerpVectors(this.pp, this.cp, alpha);
    this.root.quaternion.slerpQuaternions(this.pq, this.cq, alpha);
    if (this.spec.bike) this.root.quaternion.multiply(q2.setFromAxisAngle(ZA, -(this.leanP + (this.lean - this.leanP) * alpha)));
    this.position.copy(this.root.position);
    this.root.updateMatrixWorld();
  }
  /** the four doors, front left and right, behind left and right: 1 to open, 0 to shut */ door = [0, 0, 0, 0];
  private rooms: (Cabin | null)[] = [];
  /** For whoever gets in, by seat (seatAt): actors/board.ts. Nothing for what one sits astride. */
  cabin(k = 0) {
    if (this.spec.bike || this.look === 'cargo') return null;
    if (this.rooms[k] !== undefined) return this.rooms[k];
    const at = seatAt(this.look, this.spec, k),
      row = k > 1 ? 2 : 0,
      i = (s: number) => row + (s > 0 ? 0 : 1);
    return (this.rooms[k] = at && {
      root: this.root,
      ...cabinOf(this.look, this.spec, this.model, k),
      open: (s) => this.vis.open[i(s)],
      move: (s, o) => {
        this.door[i(s)] = o ? 1 : 0;
      },
    });
  }
  /** The door to that seat, 0 to 3. */ way(k: number) {
    const at = seatAt(this.look, this.spec, k);
    return at && doorOf(this.spec, k, at);
  }
  private swing(dt: number) {
    const o = this.vis.open;
    for (let i = 0; i < 4; i++) {
      const w = this.door[i];
      if (o[i] === w) continue;
      if (!o[i]) this.x.g.audio.play('door_open', { pos: this.position, vol: 0.8 });
      o[i] = w > o[i] ? Math.min(w, o[i] + dt / 0.5) : Math.max(w, o[i] - dt / 0.42);
      if (!o[i]) this.x.g.audio.play('door', { pos: this.position });
    }
  }
  /** wet earth on the lower body, 0 to 1 */ mud = 0;
  /** how much of the snow that lies everywhere is off this vehicle, 0 to 1 */ bare = -1;
  /** Mud flies up from wet ground, dries to dust and washes off in rain and water. Snow stays on what is parked and blows off what drives. */
  private soil(dt: number, V: number) {
    const Y = this.x.g.sky,
      lie = Y.lie ?? 0,
      s = this.surface,
      earth = s === 'dirt' || s === 'grass' || s === 'gravel',
      wet = Math.max(Y.wet ?? 0, lie > 0.05 ? 0.45 : 0);
    if (this.bare < 0) this.bare = this.driver === 'ai' ? 0.45 + Math.random() * 0.45 : 0;
    if (earth && wet > 0.15) this.mud += (s === 'gravel' ? 0.5 : 1) * wet * Math.min(V, 14) * (1 + 2 * this.skid) * 0.0028 * dt;
    if (s === 'water') this.mud -= 0.12 * dt;
    else if ((Y.rain ?? 0) > 0.2) this.mud -= (Y.rain ?? 0) * 0.004 * dt;
    else if (wet < 0.1 && this.mud > 0) {
      const d = Math.min(this.mud, 0.004 * dt);
      this.mud -= d;
      this.dust += d * 0.6;
    }
    this.mud = clamp(this.mud, 0, 1);
    if (lie < 0.03) this.bare = this.driver === 'ai' ? 0.5 : 0;
    else {
      if (this.driver) this.bare = Math.max(this.bare, 0.34); /* he wipes the windows first */
      this.bare = clamp(this.bare + (V > 3 ? V * 0.0016 : 0) * dt - (Y.snow ?? 0) * (V > 3 ? 0.002 : 0.006) * dt, 0, 1);
    }
  }
  frame(dt: number, alpha: number, cam: THREE.Vector3, night: number) {
    this.sync(alpha);
    const fx = this.x.fx,
      S = this.spec,
      V = Math.abs(this.speed);
    const D = (this.camD = cam.distanceTo(this.position));
    this.hornT -= dt;
    const asleep = !this.kin && this.rest;
    this.root.visible = D < 900;
    if (D < 900) {
      this.vis.setLod(D < (this.driver === 'player' || this.spec.kept ? 45 : 24) ? 0 : D < 75 ? 1 : 2, D);
      if (!asleep || this.steer) {
        const W = this.model.wheels;
        for (let i = 0; i < this.nw; i++) {
          const h = this.hubs[i],
            k = h.vis[0];
          if (S.bike && i % 2) continue;
          const lock = (this.ctl.hand && !h.front) || (this.tyres.lock[i] === 1 && V > 1);
          if (!lock || this.kin) this.vis.spinA[k] = (this.vis.spinA[k] + ((this.speed + (this.tyres.spin[i] ? (6 + 24 * (this.special?.burn ?? 0)) * this.throttle : 0)) / W[k].r) * dt) % 6.2832;
          const len = this.kin ? 0 : (this.vc.wheelSuspensionLength(i) ?? this.st[i]) - this.st[i];
          this.vis.drop[k] += (clamp(len, -S.travel, S.travel * 0.7) - this.vis.drop[k]) * Math.min(1, dt * 40);
        }
      }
      this.special?.frame(dt);
      this.helm = this.driver === 'player' ? spring(this.helm, this.helms, this.steer, 0.2, dt) : this.steer;
      this.vis.wheels(this.steer, this.helm);
    }
    const bare = this.mute && this.driver !== 'ai' && D < 30;
    const boy = this.mate && this.driver !== 'ai';
    this.vis.driver.visible = bare || (boy && D < 70) || (this.driver === 'ai' && !this.manned && D < (S.bike || this.kind === 'zarang' ? 260 : 70));
    this.lights = (!!this.driver || this.beam) && (night > /* from sunset on */ 0.02 || (this.x.g.sky.rain ?? 0) > 0.2) && !this.dead;
    if (S.bike && D < 90) {
      prop(this.vis, !!this.driver);
      if (this.driver === 'player') {
        if (!this.mute) this.stand = V < 0.6 ? this.stand + dt : 0;
        this.foot = spring(this.foot, this.steps, this.stand > 0.25 ? 1 : 0, 0.26, dt);
      } else this.foot = 1;
    }
    if (bare) this.cranks(dt, V);
    else if (boy && this.vis.driver.visible) this.boy();
    else if (this.vis.driver.visible) this.crew(dt, V);
    const open = S.bike || this.kind === 'zarang';
    if (this.driver === 'player' || (!open && this.vis.driver.visible && D < 40)) {
      this.sway.update(dt, this.root, this.spec.seat, this.spec.snug);
      if (!open) this.vis.lean(this.sway);
    }
    this.trailer?.frame(alpha, D);
    const tail = (this.lights ? 0.22 : 0) + (this.brakeOn && !asleep ? 1 : 0) + (this.driver === 'ai' && this.brain && V < 0.3 && this.brain.waiting ? 1 : 0);
    this.dust = clamp(this.dust + (this.surface === 'water' ? -0.25 : GRIP[this.surface][2] * V * 0.00035 * Math.max(0, 1 - this.dust / (this.spec.clean ?? 0.62))) * dt, 0, 1); /* the wind takes some off again: its colour always shows */
    if (this.dead && !this.story) this.dust = Math.min(this.dust, 0.3);
    this.soil(dt, V);
    this.swing(dt);
    if (D < 75 && !S.bike) fx.under.add(this, this.model.wheels, this.vis.drop, S.clear);
    this.vis.state(
      this.dust,
      1 - this.health / this.maxHealth,
      (this.lights && !this.mute ? 1 : 0) + (this.blinking = this.signals(dt, V)),
      Math.min(1.2, tail),
      this.dead && !this.story ? 1 : 0,
      this.mud,
      this.bare,
    );
    if (this.lights && !this.mute && this.driver === 'ai' && D < 170)
      fx.addPool(this.root.matrixWorld, this.model.box.max.z, S.bike ? 0.7 : 1, clamp((night - 0.12) * 4, 0, 1) * (1 - D / 200));
    if (this.lights && !this.mute && D < 700 && fx) {
      const v = d.subVectors(cam, this.position).normalize();
      const f = v.dot(this.fwd);
      if (f > 0.05)
        for (const h of this.model.heads) {
          a.copy(h).applyMatrix4(this.root.matrixWorld);
          if (D < 8 && b.subVectors(cam, a).dot(this.fwd) < 0.1) continue;
          /* from the seat he is behind his own lamps */ const k = f * f * (1.2 + D * 0.012);
          fx.addFlare(a, 0.5 + k, 1.4 * f, 1.15 * f, 0.8 * f);
        }
      else if (f < -0.05 && tail > 0.1)
        for (const h of this.model.tails) {
          a.copy(h).applyMatrix4(this.root.matrixWorld);
          fx.addFlare(a, 0.5 + D * 0.004, 0.9 * tail, 0.03, 0.02);
        }
    }
    if (this.special?.lamps && !this.dead && D < 700) {
      const f = d.subVectors(cam, this.position).normalize().dot(this.fwd);
      if (f > 0.05)
        for (const x of [-1, -0.33, 0.33, 1]) {
          a.set(x * ROOF[0], ROOF[1], ROOF[2] + 0.05).applyMatrix4(this.root.matrixWorld);
          const k = f * f * (0.9 + D * 0.01) * (0.35 + 0.65 * Math.min(1, night * 2));
          fx.addFlare(a, 0.3 + k, 1.5 * f, 1.4 * f, 1.25 * f);
        }
    }
    if (this.flame > 0) {
      const [fy, fz] = S.pipe!;
      a.set(0, fy, fz - 0.12).applyMatrix4(this.root.matrixWorld);
      fx.addFlare(a, 0.35 + 0.6 * this.flame, 2.6 * this.flame, 1.1 * this.flame, 0.25 * this.flame);
      this.flame = Math.max(0, this.flame - dt * 9);
    }
    if (this.police && this.brain && !this.dead && D < 500) {
      const s = (this.x.g.time * 5) % 2 < 1 ? 1 : -1;
      a.copy(this.vis.top);
      a.x += s * 0.35;
      a.y += 0.06;
      a.applyMatrix4(this.root.matrixWorld);
      fx.addFlare(a, 1.1 + D * 0.012, 0.1, 0.35, 2.4);
    }
    if (dt <= 0 || D > 320) return;
    this.effects(dt, D, asleep);
  }
  private flame = 0;
  /** A shot in its pipe: a flame jumps out. */
  spit(k: number) {
    const p = this.spec.pipe;
    if (!p) return;
    this.flame = Math.max(this.flame, k);
    for (let i = 0; i < 2 + 4 * k; i++) {
      a.set(rnd(0.05), p[0] + rnd(0.05), p[1]).applyMatrix4(this.root.matrixWorld);
      const s = 2 + 5 * k * Math.random();
      this.x.fx.puff('fire', a.x, a.y, a.z, this.vel.x - this.fwd.x * s, this.vel.y + 0.2, this.vel.z - this.fwd.z * s, 0.1 + 0.12 * k, 0.9, 1, -1e4, 0.25);
    }
  }
  /** the lamp bits of this frame, for the arrows on the dashboard */ blinking = 0;
  /** petrol or diesel in the tank, 0 to 1 */ fuel = 0.35 + Math.random() * 0.6;
  /** how the people inside lean */ sway = new Sway();
  hands: Hands | null = null;
  /** the wheel follows his arms, a little later than the tyres */ private helm = 0;
  private helms = { v: 0 };
  /** 1 while he turns round to drive backwards */ private back = 0;
  private backs = { v: 0 };
  /** The player's hands go along with the wheel. */
  hold(r: Rig, root: THREE.Object3D, dt: number) {
    const w = this.model.wheel;
    if (!w || this.spec.bike || this.kind === 'zarang') return false;
    (this.hands ??= new Hands()).update(dt, this.helm * TURNS);
    this.hands.hold(r, w, this.root, root);
    r.roll = 0;
    r.thrown = this.sway.x * -1.1;
    r.bend = this.sway.z * 0.8;
    r.twist = -0.42 * (this.back = spring(this.back, this.backs, this.speed < -0.6 ? 1 : 0, 0.5, dt));
    return true;
  }
  /** which side blinks: 1 left, -1 right, 2 both; set by the drivers, worked out for the player */ blink = 0;
  private blinkT = 0;
  /** Lamp bits for the shader: 2 left indicator, 4 right, 8 reverse. The player's indicator follows a held steering key at town speed. */
  private signals(dt: number, V: number) {
    if (this.driver === 'player') {
      const s = this.ctl.steer;
      this.steerT = Math.abs(s) > 0.5 && V < 14 && V > 1 ? Math.min(1, this.steerT + dt * 2.5) : Math.max(0, this.steerT - dt);
      if (this.steerT >= 1) this.blink = Math.sign(s);
      else if (this.steerT <= 0) this.blink = 0;
    } else if (!this.driver && this.blink !== 2) this.blink = 0;
    const back = this.driver && !this.dead && this.speed < -0.3 && !this.spec.bike ? 8 : 0;
    if (!this.blink || this.dead || this.mute) {
      this.blinkT = 0;
      return back;
    }
    this.blinkT = (this.blinkT + dt * 1.45) % 1;
    return back + (this.blinkT < 0.55 ? (this.blink !== -1 ? 2 : 0) + (this.blink !== 1 ? 4 : 0) : 0);
  }
  private steerT = 0;
  private effects(dt: number, D: number, asleep: boolean) {
    const fx = this.x.fx,
      V = Math.abs(this.speed),
      S = this.spec,
      P = this.position;
    if (this.n % 30 === 0) this.sunny = fx.sunAt(P.x, P.y, P.z);
    const big = clamp(S.mass / 1500, 0.45, 1.8);
    if (!asleep && this.onGround > 0) {
      const wet = this.surface === 'water',
        amt = wet ? 1 : Math.max(GRIP[this.surface][2], this.surface === 'asphalt' ? 0 : 0.55 * this.drift.on);
      this.dustAcc +=
        dt *
        (V * (1.5 + this.skid * 2.2) + this.skid * this.throttle * 22) *
        (S.wild ? 2.4 : 1) *
        amt *
        (wet ? 1 : 0.3) *
        (1 - Math.min(1, Math.max(this.x.g.sky.wet, this.x.g.sky.lie * 1.5) * 2.5)) *
        (D < 90 ? 1 : D < 180 ? 0.5 : 0.25) *
        (this.driver === 'player' || this.camD < 40 ? 1.25 : 0.8);
      if (V > 2.2 || this.skid > 0.3)
        while (this.dustAcc > 1) {
          this.dustAcc -= 1;
          const h = this.hubs[(Math.random() * this.nw) | 0],
            back = wet ? h : this.hubs[Math.random() < 0.72 ? this.nw - 1 - ((Math.random() * 2) | 0) : (Math.random() * this.nw) | 0];
          a.set(
            back.x + rnd(0.12),
            0.12,
            wet || V < 4 ? back.z - 0.15 : this.model.box.min.z - 0.15 /* behind the bumper: inside the car's own shadow a bright puff looks like a flicker */,
          ).applyMatrix4(this.root.matrixWorld);
          const k = Math.min(1, V / 16);
          if (wet) {
            fx.puff(
              'water',
              a.x,
              a.y,
              a.z,
              this.vel.x * 0.4 + this.left.x * Math.sign(h.x) * (1 + V * 0.22) + rnd(1),
              1.5 + V * 0.28 * Math.random(),
              this.vel.z * 0.4 + this.left.z * Math.sign(h.x) * (1 + V * 0.22) + rnd(1),
              0.18 + k * 0.4,
              1,
              this.sunny,
              a.y - 0.3,
            );
          } else {
            const w = this.x.g.engine.uniforms.gWind.value as THREE.Vector2,
              sd = (w.x * this.left.x + w.y * this.left.z < 0 ? -1 : 1) * (1.2 + V * 0.09);
            /* drifts off to the lee side of the road */ fx.puff(
              'dust',
              a.x,
              a.y,
              a.z,
              this.vel.x * 0.16 + this.left.x * sd + rnd(0.7),
              0.35 + Math.random() * (0.5 + k * 1.1),
              this.vel.z * 0.16 + this.left.z * sd + rnd(0.7),
              (0.45 + 0.75 * k + this.skid * 0.4) * (S.wild ? 0.9 : big),
              (0.35 + 0.65 * k + this.skid * 0.3) *
                (S.wild ? 1.1 : 0.8) *
                (this.surface === 'asphalt' && this.skid < 0.3 ? 0.35 : 1) *
                (D > 90 ? 1.3 : 1) *
                (this.brain?.mode === 'flee' ? 0.4 : 1) /* whoever follows must see the car in its dust */,
              this.sunny,
              a.y - 0.14,
              D > 90 ? 1.3 : 1,
            );
            if (D < 50 && Math.random() < (this.skid > 0.4 ? 0.3 : S.wild && amt > 0.5 ? 0.25 * this.throttle : 0))
              fx.puff(
                'clod',
                a.x,
                a.y,
                a.z,
                this.vel.x * 0.3 + rnd(2),
                1.5 + Math.random() * 2.5,
                this.vel.z * 0.3 + rnd(2),
                0.035 + Math.random() * 0.04,
                1,
                this.sunny,
              );
          }
        }
      else this.dustAcc = Math.min(this.dustAcc, 1);
    }
    if (D < 110 && Math.max(this.drift.on, this.special?.burn ?? 0) > 0.3 && this.skid > 0.3 && this.onGround > 0.3 && this.surface === 'asphalt' && this.x.g.sky.wet < 0.3) {
      /* burnt rubber */ this.tyreAcc += dt * this.skid * (this.drift.spot || this.special?.burn ? 44 : 26 + V * 1.3);
      while (this.tyreAcc > 1) {
        this.tyreAcc -= 1;
        const h = this.hubs[this.nw - 1 - ((Math.random() * 2) | 0)];
        a.set(h.x + rnd(0.14), 0.1, h.z - h.r * 0.5).applyMatrix4(this.root.matrixWorld);
        fx.puff(
          'tyre',
          a.x,
          a.y,
          a.z,
          this.vel.x * 0.3 - this.fwd.x * 1.5 + rnd(0.8),
          0.3 + Math.random() * 0.7,
          this.vel.z * 0.3 - this.fwd.z * 1.5 + rnd(0.8),
          0.35 + Math.random() * 0.3,
          0.5 + 0.5 * this.skid,
          this.sunny,
          a.y - 0.1,
        );
      }
    }
    if (D < 110 && !this.kin)
      for (let i = 0; i < this.nw; i++) {
        const t = this.trail[i],
          hard = this.skid > 0.22,
          soft =
            (this.surface !== 'asphalt' || this.x.g.sky.lie > 0.15) &&
            this.surface !== 'water' &&
            this.surface !== 'wood' &&
            this.surface !== 'rock' &&
            this.driver === 'player';
        if (S.bike && i % 2) continue;
        if (!this.vc.wheelIsInContact(i) || !(hard || soft) || (V < 1 && !hard)) {
          t.on = false;
          continue;
        }
        const p = this.vc.wheelContactPoint(i);
        if (!p) {
          t.on = false;
          continue;
        }
        const px = S.bike ? p.x - this.left.x * TWIN : p.x,
          pz = S.bike ? p.z - this.left.z * TWIN : p.z;
        if (t.on) {
          const l = Math.hypot(px - t.x, pz - t.z);
          if (l < 0.45) continue;
          if (l < 3) {
            const asp = this.surface === 'asphalt';
            fx.track(
              t.x,
              t.y,
              t.z,
              px,
              p.y,
              pz,
              S.bike ? 0.05 : this.lorry ? 0.16 : this.drift.on > 0.3 && !this.hubs[i].front ? 0.15 : 0.09,
              asp ? 0.01 : 0.2,
              asp ? 0.01 : 0.145,
              asp ? 0.01 : 0.09,
              asp ? 0.25 + this.skid * 0.45 : hard ? 0.5 : 0.24,
            );
          }
        }
        t.x = px;
        t.y = p.y;
        t.z = pz;
        t.on = true;
      }
    if (this.driver && !this.dead && !this.mute && D < 45) {
      this.exAcc += dt * (4 + this.throttle * 16);
      while (this.exAcc > 1) {
        this.exAcc -= 1;
        a.set(this.model.hw * 0.55, 0.28, this.model.box.min.z + 0.05).applyMatrix4(this.root.matrixWorld);
        fx.puff(
          'exhaust',
          a.x,
          a.y,
          a.z,
          -this.fwd.x * 1.2 + this.vel.x * 0.5,
          0.2,
          -this.fwd.z * 1.2 + this.vel.z * 0.5,
          0.12,
          (this.lorry ? 3 : 1) * (0.5 + this.throttle),
          this.sunny,
        );
      }
    }
    const hp = this.health / this.maxHealth;
    const bf = this.dead ? (this.story ? 0.6 : clamp(this.burn / 40, 0, 1)) : this.burn >= 0 ? 1.3 : hp < 0.35 ? 0.3 + (0.35 - hp) * 2 : 0;
    if (bf > 0.01) {
      this.smokeAcc += dt * 11 * bf;
      const fz = S.bike ? 0 : this.kind === 'truck' || this.kind === 'van' ? this.model.box.max.z * 0.8 : this.model.box.max.z * 0.68;
      while (this.smokeAcc > 1) {
        this.smokeAcc -= 1;
        a.set(rnd(this.model.hw * 0.6), S.belt, fz + rnd(0.3)).applyMatrix4(this.root.matrixWorld);
        fx.puff('smoke', a.x, a.y, a.z, this.vel.x * 0.5 + rnd(0.4), 0.6, this.vel.z * 0.5 + rnd(0.4), 0.4, clamp(bf + 0.2, 0.3, 1), this.sunny);
        if (this.burn > 0 && (!this.dead || this.burn > 12))
          for (let i = 0; i < 5; i++) {
            a.set(rnd(this.model.hw * 0.8), S.belt - 0.1, this.dead ? rnd(this.model.hl * 0.7) : fz + rnd(0.4)).applyMatrix4(this.root.matrixWorld);
            fx.puff('fire', a.x, a.y, a.z, this.vel.x * 0.8 + rnd(0.4), 0.6, this.vel.z * 0.8 + rnd(0.4), 0.95);
          }
      }
    }
    if (this.burn >= 0) {
      this.burn -= dt;
      if (this.burn < 0) {
        if (!this.dead) this.die(true);
        else this.burn = -1;
      }
    }
  }
}
const ZA = new THREE.Vector3(0, 0, 1);
const rnd = (s: number) => (Math.random() * 2 - 1) * s;
const isF = (h: { front: boolean }) => h.front;
