import * as THREE from 'three';
import type { LoopHandle } from '../core/types';
import type { Car } from './car';
import { G, SOLID } from '../core/physics';
import { clamp } from './specs';
/** Length of the rope, m; how hard it pulls, N; and how fast it winds in, m/s. */
const ROPE = 32,
  PULL = 44e3,
  PACE = 2.1,
  N = 18,
  SIDES = 6;
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  d = new THREE.Vector3(),
  o = new THREE.Vector3(),
  q = new THREE.Vector3(),
  u = new THREE.Vector3(),
  w = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/** A steel rope from the front of the car to a rock, a tree, another car or the slope ahead. Held, it winds in and pulls both ends together. */
export class Winch {
  on = false;
  reel = false;
  /** 0 to 1: how tight the rope is */ tight = 0;
  length = 0;
  private car: Car | null = null;
  private motor: LoopHandle | null = null;
  /** the hook: in the world, or on the other car */ private at = new THREE.Vector3();
  private out = 0;
  private mesh: THREE.Mesh | null = null;
  private hook: THREE.Mesh | null = null;
  constructor(
    private c: Car,
    private from: [number, number, number],
  ) {}
  get busy() {
    return this.on && (this.reel || this.out < 1 || this.tight > 0.05);
  }
  private end(v: THREE.Vector3) {
    return this.car ? v.copy(this.at).applyQuaternion(this.car.root.quaternion).add(this.car.root.position) : v.copy(this.at);
  }
  /** Looks ahead for something to hold on to: another car first, then rock, tree or wall, then the rising ground. */
  find() {
    const c = this.c,
      P = c.x.g.physics;
    o.set(...this.from)
      .applyQuaternion(c.root.quaternion)
      .add(c.root.position)
      .addScaledVector(c.fwd, 0.3);
    let best: { p: THREE.Vector3; car: Car | null; s: number } | null = null;
    for (let i = -7; i <= 7; i++)
      for (const up of [-0.06, 0.02, 0.12, 0.26]) {
        const y = c.yaw + i * 0.055;
        d.set(Math.sin(y), c.fwd.y + up, Math.cos(y)).normalize();
        const h = P.raycast(o, d, ROPE, SOLID | G.VEHICLE, c.body);
        if (!h || h.dist < 2.5) continue;
        const own = P.owners.get(h.collider.handle),
          car = own && own !== c && (own as Car).spec && (own as Car).body ? (own as Car) : null,
          /* the ground itself holds only where it rises before him */ earth = !car && h.normal.y > 0.72;
        if (earth && (h.point.y < o.y + 0.4 || h.dist < 7)) continue;
        const s = (car ? 0 : earth ? 60 : 14) + Math.abs(i) * 2.2 + h.dist * 0.5;
        if (!best || s < best.s) best = { p: h.point.clone(), car, s };
      }
    return best;
  }
  /** Q: hooks on, or lets go. Answers whether something holds it now. */
  toggle(): 'on' | 'off' | 'none' {
    if (this.on) {
      this.free();
      return 'off';
    }
    const f = this.find();
    if (!f) return 'none';
    this.on = true;
    this.car = f.car;
    this.at.copy(f.p);
    if (f.car) {
      this.at.sub(f.car.root.position).applyQuaternion(f.car.root.quaternion.clone().invert());
      f.car.wake();
    }
    this.length = this.start(a).distanceTo(f.p) + 0.4;
    this.out = 0;
    this.c.x.g.audio.play('metal_hit', { pos: this.c.position, vol: 0.5, rate: 1.3 });
    return 'on';
  }
  free() {
    if (!this.on) return;
    this.on = this.reel = false;
    this.car = null;
    this.tight = 0;
    this.c.x.g.audio.play('bolt_back', { pos: this.c.position, vol: 0.6, rate: 0.8 });
  }
  /** The car is taken away, and the rope with it. */
  gone() {
    this.free();
    this.hum();
    this.mesh?.removeFromParent();
    this.hook?.removeFromParent();
    this.mesh = this.hook = null;
  }
  private start(v: THREE.Vector3) {
    return v
      .set(...this.from)
      .applyQuaternion(this.c.root.quaternion)
      .add(this.c.root.position);
  }
  /** One step of the physics. */
  step(dt: number) {
    if (!this.on) return;
    const c = this.c,
      B = c.body,
      T = this.car;
    if (T && (T.dead || !c.x.list.includes(T))) return this.free();
    const t = B.translation(),
      r = B.rotation();
    a.set(...this.from).applyQuaternion(Q.set(r.x, r.y, r.z, r.w));
    w.copy(a);
    a.x += t.x;
    a.y += t.y;
    a.z += t.z;
    this.end(b);
    d.subVectors(b, a);
    const far = d.length();
    if (far > ROPE + 3) return this.free();
    d.divideScalar(far || 1);
    if (this.out < 1) this.out = Math.min(1, this.out + dt * 2.2);
    else if (this.reel && this.length > 1.7) this.length = Math.max(1.7, Math.min(this.length, far + 0.05) - PACE * dt);
    const slack = far - this.length;
    this.tight += (clamp(slack * 12 + 0.02, 0, 1) - this.tight) * Math.min(1, dt * 10);
    if (slack <= 0 || this.out < 1) return;
    /* speed of the two ends towards each other */ const l = B.linvel(),
      n = B.angvel();
    q.set(n.x, n.y, n.z).cross(w);
    q.x += l.x;
    q.y += l.y;
    q.z += l.z;
    let v = q.dot(d);
    if (T) {
      const m = T.body.linvel();
      v -= m.x * d.x + m.y * d.y + m.z * d.z;
    }
    const F = clamp(slack * 260e3 - v * 14e3, 0, PULL) * dt;
    c.wake();
    B.applyImpulseAtPoint({ x: d.x * F, y: d.y * F, z: d.z * F }, a, true);
    if (T) {
      T.wake();
      T.touched = c.x.g.time;
      T.body.applyImpulseAtPoint({ x: -d.x * F, y: -d.y * F, z: -d.z * F }, b, true);
    }
  }
  /** Its motor: lower the harder it pulls. */
  private hum() {
    const on = this.on && this.reel && this.length > 1.75;
    if (on) {
      const o = { pos: this.c.position, vol: 0.55 + 0.45 * this.tight, rate: 1.12 - 0.24 * this.tight };
      if (this.motor) this.motor.set(o);
      else this.motor = this.c.x.g.audio.loop('winch', o);
    } else if (this.motor) {
      this.motor.stop(0.12);
      this.motor = null;
    }
  }
  /** One picture: the rope hangs when it is loose and sings when it is tight. */
  frame() {
    this.hum();
    if (!this.on) {
      if (this.mesh) this.mesh.visible = this.hook!.visible = false;
      return;
    }
    const g = this.c.x.g;
    if (!this.mesh) {
      const m = new THREE.MeshStandardMaterial({ color: 0x55585a, metalness: 0.7, roughness: 0.45 }),
        geo = new THREE.BufferGeometry(),
        ix: number[] = [];
      g.engine.adoptMaterial(m);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * SIDES * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * SIDES * 3), 3));
      for (let i = 0; i < N; i++)
        for (let j = 0; j < SIDES; j++) {
          const s = i * SIDES + j,
            t = i * SIDES + ((j + 1) % SIDES);
          ix.push(s, t, s + SIDES, t, t + SIDES, s + SIDES);
        }
      geo.setIndex(ix);
      this.mesh = new THREE.Mesh(geo, m);
      this.mesh.frustumCulled = false;
      this.mesh.castShadow = true;
      this.hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 8, 18, 5), m);
      this.hook.castShadow = true;
      g.scene.add(this.mesh, this.hook);
    }
    this.mesh.visible = this.hook!.visible = true;
    this.start(a);
    this.end(b);
    b.lerpVectors(a, b, this.out);
    const far = a.distanceTo(b),
      loose = Math.max(0, this.length * this.out - far),
      sag = Math.sqrt(loose * far * 0.375),
      shake = this.tight * (this.reel ? 0.006 : 0.002),
      P = this.mesh.geometry.attributes.position as THREE.BufferAttribute,
      M = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    d.subVectors(b, a).normalize();
    u.crossVectors(d, UP).normalize();
    w.crossVectors(u, d);
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      q.lerpVectors(a, b, t);
      q.y -= sag * 4 * t * (1 - t);
      q.y += Math.sin(t * Math.PI) * (Math.random() - 0.5) * shake;
      q.y = Math.max(q.y, g.world.heightAt(q.x, q.z) + 0.02);
      for (let j = 0; j < SIDES; j++) {
        const k = (j / SIDES) * Math.PI * 2,
          x = Math.cos(k),
          y = Math.sin(k),
          n = i * SIDES + j;
        M.setXYZ(n, u.x * x + w.x * y, u.y * x + w.y * y, u.z * x + w.z * y);
        P.setXYZ(n, q.x + M.getX(n) * 0.011, q.y + M.getY(n) * 0.011, q.z + M.getZ(n) * 0.011);
      }
    }
    P.needsUpdate = M.needsUpdate = true;
    this.hook!.position.copy(b);
    this.hook!.quaternion.setFromUnitVectors(UP, d);
  }
}
const Q = new THREE.Quaternion();
