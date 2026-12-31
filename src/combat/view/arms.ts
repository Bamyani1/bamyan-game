import * as THREE from 'three';
import type { Game } from '../../core/types';
import { next } from '../../core/next';
import { Layer } from './layer';
import { link, VIEW } from './link';
import type { Clip, GunView, Pose } from './gun';
import { Take } from './take';
/** His arms (jan.glb, docs/credits/part1_arms.json) and one gun as he sees them himself. */
const V = () => new THREE.Vector3(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  soft = (x: number) => x * x * (3 - 2 * x),
  TAU = Math.PI * 2;
/** The front post is made twice as wide: at this size of picture it would be a line of one pixel. */
const post = (g: THREE.BufferGeometry) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getZ(i) > 63 && p.getZ(i) < 66 && Math.abs(p.getX(i)) < 0.12 && p.getY(i) > 13.9 && p.getY(i) < 14.7) p.setX(i, p.getX(i) * 2);
};
/** Pulled back to nought like a thing on a spring: `w` how fast, `z` how much it swings over. */
class Spring {
  x = 0;
  v = 0;
  constructor(
    private w: number,
    private z: number,
  ) {}
  step(dt: number, to = 0) {
    for (let n = Math.ceil(dt / 0.004), h = n ? dt / n : 0; n-- > 0;) {
      this.v += (this.w * this.w * (to - this.x) - 2 * this.z * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  still() {
    this.x = this.v = 0;
  }
  /** heavier: swings further and slower */ heavy(k: number) {
    this.w /= k;
  }
}
/** What he wants, set anew in each picture. */
export interface Wish {
  sights: boolean;
  sprint: boolean;
  crouch: number;
  /** 0..1 a wall right before the barrel */ wall: number;
  /** m he leans */ side: number;
  /** m/s he goes ahead and to the right, as he looks */ ahead: number;
  right: number;
}
export class Arms {
  /** in the scene: what is drawn */ readonly o = new THREE.Group();
  /** beside it: the skeleton and the parts of the gun, near nought, so that far from the middle of the map nothing trembles */ private rig: THREE.Object3D;
  readonly take: Take;
  readonly layer: Layer;
  private rear = V();
  private front = V();
  private muzzle = V();
  private eject = V();
  /** forearms: wrist, how it stands at rest, the two joints that follow it */ private fore: {
    wrist: THREE.Object3D;
    rest: THREE.Quaternion;
    a: THREE.Bone;
    b: THREE.Bone;
  }[] = [];
  private pairs: { from: THREE.Object3D; to: THREE.Mesh }[] = [];
  private skin: THREE.SkinnedMesh | null = null;
  private base: THREE.Object3D;
  private bullet: THREE.Object3D | null;
  /** 0..1 over the sights, sprinting, crouched, a wall in the way, gone below the picture */ k = 0;
  run = 0;
  private low = 0;
  private wall = 0;
  drop = 1;
  readonly wish: Wish = { sights: false, sprint: false, crouch: 0, wall: 0, side: 0, ahead: 0, right: 0 };
  private t = 0;
  private wasUp = false;
  private back = new Spring(23, 0.62);
  private lift = new Spring(22, 0.52);
  private flip = new Spring(22, 0.52);
  private yaw = new Spring(24, 0.55);
  private tilt = new Spring(20, 0.5);
  private settle = new Spring(26, 0.5);
  private lagX = new Spring(11, 0.5);
  private lagY = new Spring(12, 0.55);
  /** his speed as the rifle follows it, a little late */ private went = { ahead: 0, right: 0 };
  private haul = { ahead: new Spring(12, 0.6), right: new Spring(12, 0.6) };
  private lean = new Spring(9, 0.9);
  private land = new Spring(17, 0.62);
  private float = new Spring(7, 1);
  private step2 = 0;
  /** 0..1 held up and turned, so that one sees the hand at the magazine */ private tend = new Spring(9, 1);
  /** where the gun is in the space of the camera */ private own = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();
  private p = V();
  /** the rear sight while he does nothing, in the space of the model */ private zero = V();
  /** the camera of the last picture drawn */ private cam = new THREE.Matrix4();
  constructor(
    private g: Pick<Game, 'engine' | 'scene' | 'camera'>,
    model: { scene: THREE.Object3D; animations: THREE.AnimationClip[] },
    jan: { scene: THREE.Object3D },
    readonly view: GunView,
  ) {
    const rig = (this.rig = model.scene),
      dressed = new Set<THREE.Material>();
    this.layer = new Layer(view);
    for (const s of [this.back, this.lift, this.flip, this.yaw, this.tilt]) s.heavy(view.heavy);
    this.rear.fromArray(view.rear);
    this.front.fromArray(view.front);
    this.muzzle.fromArray(view.muzzle);
    this.eject.fromArray(view.eject);
    rig.updateMatrixWorld(true);
    this.base = rig.getObjectByName('base')!;
    this.bullet = rig.getObjectByName('bullet') ?? null;
    const meshes: THREE.Mesh[] = [];
    rig.traverse((q) => void ((q as THREE.Mesh).isMesh && meshes.push(q as THREE.Mesh)));
    this.wear(jan.scene);
    for (const q of meshes) {
      const m = q.material as THREE.MeshStandardMaterial;
      if ((q as THREE.SkinnedMesh).isSkinnedMesh) q.removeFromParent();
      else {
        if (!dressed.has(m)) {
          dressed.add(m);
          this.layer.dress(m);
        }
        if (view.sound === 'own_ak' && q.parent?.name === 'base') {
          post(q.geometry);
          /* its steel is brighter than that of the other guns */ m.color.multiplyScalar(0.62);
        }
        const to = new THREE.Mesh(q.geometry, m);
        to.name = q.name;
        q.visible = false;
        this.pairs.push({ from: q, to });
        this.show1(to);
      }
    }
    this.o.name = 'own_arms';
    this.o.visible = false;
    this.o.matrixAutoUpdate = false;
    this.take = new Take(rig, model.animations[0], view);
    rig.updateMatrixWorld(true);
    this.zero.copy(this.rear).applyMatrix4(this.base.matrixWorld);
  }
  /** Jan's arms on the skeleton of this gun: the joints have the same names and the same rest. */
  private wear(jan: THREE.Object3D) {
    let from: THREE.SkinnedMesh | null = null;
    jan.traverse((q) => void ((q as THREE.SkinnedMesh).isSkinnedMesh && (from = q as THREE.SkinnedMesh)));
    const j = from as THREE.SkinnedMesh | null;
    if (!j) return;
    const bones = j.skeleton.bones.map((b) => {
      let o = this.rig.getObjectByName(b.name) as THREE.Bone | undefined;
      if (!o) {
        o = new THREE.Bone();
        o.name = b.name;
        o.position.copy(b.position);
        this.rig.getObjectByName(b.parent!.name)!.add(o);
      }
      return o;
    });
    const m = (j.material as THREE.MeshStandardMaterial).clone(),
      s = new THREE.SkinnedMesh(j.geometry, m);
    this.layer.dress(m, true);
    s.name = j.name;
    s.bindMode = THREE.DetachedBindMode;
    s.skeleton = new THREE.Skeleton(bones, j.skeleton.boneInverses);
    this.skin = s;
    this.show1(s);
    for (const [w, t] of [
      ['L_wrist_03', 'L_twist'],
      ['R_wrist_026', 'R_twist'],
    ])
      this.fore.push({
        wrist: this.rig.getObjectByName(w)!,
        rest: jan.getObjectByName(w)!.quaternion.clone().invert(),
        a: this.rig.getObjectByName(t + 1) as THREE.Bone,
        b: this.rig.getObjectByName(t + 2) as THREE.Bone,
      });
  }
  /** The skin of the forearm goes a third and two thirds of the way when the wrist turns about it. */
  private twist() {
    for (const { wrist, rest, a, b } of this.fore) {
      const q = this.q.multiplyQuaternions(wrist.quaternion, rest),
        t = 2 * Math.atan2(q.z, q.w),
        turn = Math.atan2(Math.sin(t), Math.cos(t));
      a.rotation.z = turn / 3;
      b.rotation.z = (turn * 2) / 3;
    }
  }
  private show1(m: THREE.Mesh) {
    m.frustumCulled = false;
    m.renderOrder = -1;
    m.receiveShadow = true;
    m.castShadow = false;
    m.matrixAutoUpdate = false;
    this.o.add(m);
  }
  play(c: Clip, fade?: number, rate?: number) {
    this.take.play(c, fade, rate);
  }
  /** One shot. `more`: how many right before it; `firm`: × its kick. */
  shot(more: number, firm = 1) {
    const f = (more ? 0.72 : 1) * this.view.kick * (0.4 + 0.6 * firm),
      s = soft(this.k),
      side = (Math.random() * 2 - 1) * (1 - 0.5 * s);
    this.back.v += ((1.05 - 0.2 * s) * f) / Math.sqrt(this.view.heavy);
    this.lift.v += (0.4 + 0.13 * s) * f;
    this.flip.v += (1.5 + 0.1 * s) * f;
    this.yaw.v += side * 0.5;
    this.tilt.v += (0.9 + side * 0.8) * (1 - 0.6 * s);
  }
  still() {
    for (const s of [this.back, this.lift, this.flip, this.yaw, this.tilt, this.settle, this.lagX, this.lagY, this.lean, this.land, this.float, this.tend, this.haul.ahead, this.haul.right])
      s.still();
    this.went.ahead = this.wish.ahead;
    this.went.right = this.wish.right;
    this.k = this.run = this.low = this.wall = 0;
    this.drop = 1;
    this.wasUp = false;
    this.take.play('rest', 0);
    this.take.step(0);
  }
  /** Everything that moves with time. */
  step(dt: number) {
    const w = this.wish,
      c = link.cam,
      go = (x: number, on: boolean, up: number, down: number) => clamp(x + (on ? dt / up : -dt / down));
    this.t += dt;
    this.k = go(this.k, w.sights, this.view.up, this.view.up * 0.84);
    this.run = go(this.run, w.sprint, 0.2, 0.17);
    this.low += (w.crouch - this.low) * (1 - Math.exp(-10 * dt));
    this.wall += (w.wall - this.wall) * (1 - Math.exp(-13 * dt));
    if (w.sights && (this.k === 1) !== this.wasUp) {
      this.wasUp = true;
      this.settle.v += 0.13;
    } else if (this.k < 0.6) this.wasUp = false;
    for (const s of [this.back, this.lift, this.flip, this.yaw, this.tilt, this.settle]) s.step(dt);
    this.lagX.step(dt, clamp(c.turn.yaw * 0.027, -0.15, 0.15));
    this.lagY.step(dt, clamp(c.turn.pitch * 0.024, -0.09, 0.09));
    this.lean.step(dt, clamp(c.side, -1, 1));
    this.land.step(dt, Math.sqrt(c.land));
    for (const k of ['ahead', 'right'] as const) {
      const d = w[k] - this.went[k];
      this.went[k] += d * (1 - Math.exp(-6 * dt));
      this.haul[k].step(dt, clamp(d * 0.0065, -0.022, 0.022));
    }
    this.float.step(dt, Math.min(1, c.air * 2.2));
    this.step2 += (Math.min(1, c.pace / 4.2) - this.step2) * (1 - Math.exp(-8 * dt));
    const c1 = this.take.clip;
    this.tend.step(dt, (c1 === 'load' || c1 === 'empty') && this.take.done < 0.8 ? 1 : 0);
    this.take.step(dt);
  }
  /** Works out where it lies in the view. */
  private place() {
    const s = soft(this.k),
      r = soft(this.run) * (1 - s),
      w = soft(clamp(this.wall)),
      P = this.pose,
      { hip: HIP, crouch: CROUCH, sights: SIGHTS, load: LOAD, sprint: SPRINT, wall: WALL } = this.view.poses,
      UNIT = this.view.unit,
      mix = (to: Pose, k: number) => {
        for (let i = 0; i < 6; i++) P[i] += (to[i] - P[i]) * k;
      };
    for (let i = 0; i < 6; i++) P[i] = HIP[i];
    mix(CROUCH, soft(clamp(this.low)));
    /* on the way up it swings in from below and turns a little */ const arc = Math.sin(Math.PI * this.k) * (this.wish.sights ? 1 : 0.6);
    mix(SIGHTS, s);
    P[1] -= 0.012 * arc;
    P[5] += 3.5 * arc;
    P[3] += 1.6 * arc;
    const W = this.view.work;
    if (W && this.take.clip === 'bolt') {
      const b = soft(clamp((this.take.t - W.from) / 0.2)) * soft(clamp((W.to - this.take.t) / 0.26));
      mix(W.pose, s * b);
      /* the recording lifts it towards his hand */ P[1] -= 0.016 * b * (1 - s);
    }
    const B = this.view.blow;
    if (B && this.take.clip === 'blow') {
      const x = this.take.t - B.hit,
        b = x < 0 ? soft(clamp(1 + x / 0.07)) - 0.35 * Math.sin(Math.PI * clamp(1 + x / 0.12)) : 1 - soft(clamp((x - 0.05) / 0.34));
      for (let i = 0; i < 6; i++) P[i] += B.add[i] * b;
    }
    mix(LOAD, this.tend.x * (1 - r));
    mix(SPRINT, r);
    mix(WALL, w * (1 - 0.35 * r));
    // breath, never quite the same twice
    const t = this.t,
      quiet = (1 - 0.86 * s) * (1 - 0.6 * r),
      b1 = Math.sin((t * TAU) / 3.6),
      b2 = Math.sin((t * TAU) / 5.3 + 1.1);
    const b3 = Math.sin((t * TAU) / 1.9 + 0.3);
    P[1] += quiet * (0.0017 * b1 + 0.0005 * b2);
    P[0] += quiet * (0.0019 * Math.sin((t * TAU) / 7.2 + 0.6) + 0.00045 * b3);
    P[3] += quiet * (0.22 * Math.sin((t * TAU) / 3.6 - 0.7) + 0.08 * b2);
    P[4] -= quiet * 0.1 * Math.sin((t * TAU) / 7.2 - 0.4);
    P[5] += quiet * 0.3 * b2;
    // steps: a flat eight, wider the faster he goes; sprinting the whole body swings it
    const a = link.cam.phase * TAU,
      m = this.step2 * next.bob,
      walk = m * (1 - 0.85 * s) * (1 - r),
      dash = r * next.bob * clamp(link.cam.pace / 5);
    P[0] += walk * 0.0085 * Math.sin(a) + dash * 0.026 * Math.sin(a);
    P[1] += walk * 0.0075 * -Math.cos(2 * a) + dash * 0.015 * -Math.cos(2 * a);
    P[2] += dash * 0.012 * Math.cos(2 * a);
    P[3] += walk * 0.5 * Math.sin(2 * a) + dash * 1.8 * Math.sin(2 * a);
    P[4] += walk * 0.7 * Math.sin(a) + dash * 5 * Math.sin(a);
    P[5] += walk * -1 * Math.sin(a) + dash * -5.5 * Math.sin(a + 0.4);
    // the weight that comes after the view, sideways steps, the air and the ground
    const h = 1 - 0.9 * s,
      D = 180 / Math.PI;
    P[4] -= this.lagX.x * D * h * 0.9;
    P[0] += this.lagX.x * 0.16 * h;
    P[5] -= this.lagX.x * D * h * 0.6;
    P[3] -= this.lagY.x * D * h * 0.8;
    P[1] -= this.lagY.x * 0.2 * h;
    P[5] -= this.lean.x * (3.2 - 2.4 * s) * (1 - r);
    P[0] -= this.lean.x * 0.006 * h;
    const l = this.land.x * next.bob * (1 - 0.6 * s);
    P[2] -= this.haul.ahead.x * h;
    P[1] -= Math.abs(this.haul.ahead.x) * 0.35 * h;
    P[3] += this.haul.ahead.x * 55 * h;
    P[0] -= this.haul.right.x * h;
    P[5] -= this.haul.right.x * 90 * h;
    P[1] -= l * 0.063 - this.float.x * 0.012 * h * next.bob;
    P[3] -= l * 8.7 - this.float.x * 1.5 * h * next.bob;
    // the shot, and the sights coming to rest
    P[2] -= this.back.x;
    P[1] += this.lift.x + this.settle.x * 0.6;
    P[3] += this.flip.x * D;
    P[4] += this.yaw.x * D;
    P[5] += this.tilt.x * D;
    const d = soft(clamp(this.drop));
    P[1] -= d * 0.2;
    P[3] -= d * 14;
    const slope = Math.atan2(this.front.y - this.rear.y, this.front.z - this.rear.z);
    this.e.set((P[3] * Math.PI) / 180 - slope, (P[4] * Math.PI) / 180, (P[5] * Math.PI) / 180);
    /* from the model, whose front is +z, to the camera, which looks along -z */ this.own
      .makeRotationFromEuler(this.e)
      .setPosition(P[0], P[1], -P[2])
      .multiply(this.m.makeRotationY(Math.PI))
      .multiply(this.m.makeScale(UNIT, UNIT, UNIT))
      .multiply(this.m.makeTranslation(-this.zero.x, -this.zero.y, -this.zero.z));
  }
  private pose: Pose = [0, 0, 0, 0, 0, 0];
  /** Hangs it on the finished camera of this picture. */
  hang(show: boolean) {
    const o = this.o,
      c = this.g.camera;
    o.visible = show;
    this.twist();
    this.rig.updateMatrixWorld(true);
    this.place();
    c.updateMatrixWorld();
    this.cam.copy(c.matrixWorld);
    if (!show) return;
    if (o.parent !== this.g.scene) this.g.scene.add(o);
    o.matrix.multiplyMatrices(this.cam, this.own);
    o.matrixWorldNeedsUpdate = true;
    for (const q of this.pairs) {
      q.to.matrix.copy(q.from.matrixWorld);
      q.to.visible = q.from !== this.bullet && q.from.parent !== this.bullet ? true : this.round;
    }
    this.layer.set(c.fov, VIEW.arms);
    const L = this.g.engine.uniforms.gLightDir.value;
    this.layer.spot.copy(c.position).addScaledVector(L, 0.75);
    this.layer.spot.y += 0.15;
  }
  /** a round shows between the lips of the magazine */ round = true;
  /** Right before drawing: the bones go to the chip while nothing else is under way. */
  send() {
    const s = this.skin?.skeleton;
    if (!s || !this.o.visible) return;
    s.update();
    if (!s.boneTexture) s.computeBoneTexture();
    this.g.engine.renderer.initTexture(s.boneTexture!);
  }
  /** A place on the gun: in the space of the camera as the arms' own lens has it. */
  private local(at: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(at).applyMatrix4(this.base.matrixWorld).applyMatrix4(this.own);
  }
  /** The same in the world, where the world's lens shows it at the same spot of the picture. */
  mark(n: 'muzzle' | 'eject', out: THREE.Vector3) {
    return this.layer.seen(this.local(n === 'muzzle' ? this.muzzle : this.eject, out)).applyMatrix4(this.cam);
  }
  /** Where a place is in the picture, in pixels from its middle (right, down); rows: height of the picture. */
  pixel(n: 'rear' | 'front' | 'muzzle' | 'eject', rows: number): [number, number] {
    const p = this.local(this[n], this.p),
      f = rows / 2 / Math.tan((VIEW.arms * Math.PI) / 360);
    return [(p.x / -p.z) * f, (-p.y / -p.z) * f];
  }
  /** Before the loading screen goes: is anything of it still unknown to the chip? */
  get things() {
    return this.o.children as THREE.Mesh[];
  }
  /** the way the barrel points as it is seen */ dir(out: THREE.Vector3) {
    this.local(this.muzzle, out);
    this.layer.seen(out);
    this.layer.seen(this.local(this.p.copy(this.muzzle).setZ(this.muzzle.z - 30), this.p));
    return out.sub(this.p).normalize().transformDirection(this.cam);
  }
}
