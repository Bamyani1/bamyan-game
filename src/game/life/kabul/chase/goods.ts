/** Goods put out along the back streets he cuts through: crates of tomatoes and cartons before the shops. He drives through them and they fly. Three drawings for all of it, no bodies: nobody can get stuck on a tomato. */
import * as THREE from 'three';
import { white } from '../../../../core/plain';
import { canvasTex } from '../../things';
import { clamp } from '../../../../vehicles/specs';
import type { Car, Ctx } from '../../../../vehicles/car';
import type { Way } from './ways';
import { dice } from './ways';
interface Bit {
  /** crate, carton, fruit */ k: 0 | 1 | 2;
  i: number;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  /** half its height */ h: number;
  moves: boolean;
  /** not hit again before */ free: number;
}
const SIZE = [18, 20, 108],
  REACH = 170,
  o = [0, 0, 0, 0, 0, 0, 0],
  m = new THREE.Matrix4(),
  dq = new THREE.Quaternion(),
  ax = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1);
export class Goods {
  /** where stacks stand: metres along the way, and across it */ readonly spots: { s: number; lat: number }[] = [];
  private bits: Bit[] = [];
  private mesh: THREE.InstancedMesh[] = [];
  private at = -1;
  private gone = false;
  private loud = 0;
  /** pieces hit, for the test */ hits = 0;
  constructor(
    private x: Ctx,
    private way: Way,
    seed: number,
  ) {
    const r = dice(seed * 31 + 7);
    for (const [a, b] of way.lanes)
      for (let s = a + 35 + r() * 25; s < b - 20; s += 75 + r() * 80) {
        const i = Math.round(s / 2.5);
        if (way.right[i] - way.left[i] > 6.5) this.spots.push({ s, lat: way.right[i] - 0.9 });
      }
    if (this.spots.length) void this.build();
  }
  /** Brown card with a strip of tape, a fold and soft corners. */
  private card() {
    return canvasTex(64, 64, (x) => {
      for (const [c, ...r] of [
        ['#6f532f', 0, 0, 64, 64],
        ['#8f6e43', 2, 2, 60, 60],
        ['#b39665', 26, 0, 12, 64],
        ['#7b5d36', 2, 31, 60, 1.5],
        ['#4f3c24', 8, 44, 13, 9],
      ] as [string, number, number, number, number][]) {
        x.fillStyle = c;
        x.fillRect(...r);
      }
    });
  }
  private async build() {
    const { g } = this.x,
      crate = await g.assets.model('props/crate_tomatoes.glb'),
      parts: THREE.Mesh[] = [];
    if (this.gone || !crate) return;
    crate.scene.traverse((c) => void ((c as THREE.Mesh).isMesh && parts.push(c as THREE.Mesh)));
    const box = new THREE.BoxGeometry(0.46, 0.34, 0.36),
      ball = new THREE.IcosahedronGeometry(0.036, 1);
    this.mesh = [
      new THREE.InstancedMesh(parts[0].geometry, parts[0].material, SIZE[0]),
      new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.95, map: this.card() }), SIZE[1]),
      new THREE.InstancedMesh(ball, new THREE.MeshStandardMaterial({ color: 0xa31c0e, roughness: 0.45, map: white() }), SIZE[2]),
    ];
    for (const q of this.mesh) {
      q.castShadow = q !== this.mesh[2];
      q.receiveShadow = true;
      q.frustumCulled = false;
      q.visible = false;
      g.engine.scene.add(q);
    }
  }
  private put(k: 0 | 1 | 2, n: number, x: number, y: number, z: number, yaw: number, h: number) {
    if (n >= SIZE[k]) return;
    this.bits.push({ k, i: n, p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromAxisAngle(ax.set(0, 1, 0), yaw), v: new THREE.Vector3(), spin: new THREE.Vector3(), h, moves: false, free: 0 });
  }
  /** Three rows of crates and a heap of cartons, as they stand before a shop. */
  private lay(j: number) {
    const { s, lat } = this.spots[j],
      W = this.x.g.world,
      r = dice(j * 97 + 5),
      n = [0, 0, 0];
    this.at = j;
    this.bits = [];
    for (let c = 0; c < 15; c++) {
      const box = c > 8;
      this.way.path.at(s + (c % 9) * (box ? 0.8 : 0.62) + (box ? 6.4 : 0), o, lat + (r() - 0.5) * 0.3);
      const yaw = Math.atan2(o[2], o[3]) + Math.PI / 2 + (r() - 0.5) * 0.25,
        y = W.heightAt(o[0], o[1]);
      for (let f = 0; f < (box ? 2 + (c % 2) : 2); f++) {
        if (box) this.put(1, n[1]++, o[0], y + 0.17 + f * 0.345, o[1], yaw + r() * 0.3, 0.17);
        else {
          if (n[0] >= SIZE[0]) break;
          this.put(0, n[0]++, o[0], y + f * 0.245 + 0.12, o[1], yaw, 0.12);
          if (f) for (let t = 0; t < 12; t++) this.put(2, n[2]++, o[0] + (r() - 0.5) * 0.3, y + 0.46 + r() * 0.05, o[1] + (r() - 0.5) * 0.3, 0, 0.036);
        }
      }
    }
    for (const q of this.mesh) q.visible = true;
    this.draw(true);
  }
  private draw(all = false) {
    for (const b of this.bits)
      if (all || b.moves) {
        m.compose(b.p, b.q, ONE);
        /* the crate's own zero is its bottom */ if (b.k === 0) m.multiply(dropped);
        this.mesh[b.k].setMatrixAt(b.i, m);
      }
    for (const [k, q] of this.mesh.entries()) {
      if (all) q.count = Math.min(SIZE[k], this.bits.filter((b) => b.k === k).length);
      q.instanceMatrix.needsUpdate = true;
    }
  }
  /** `s`: how far the thief is. */
  tick(dt: number, s: number, cars: (Car | null)[]) {
    if (!this.mesh.length) return;
    const next = this.spots.findIndex((p) => p.s > s - 12);
    if (next >= 0 && next !== this.at && this.spots[next].s - s < REACH && !this.bits.some((b) => b.moves)) this.lay(next);
    if (!this.bits.length) return;
    let any = false,
      hit = 0;
    const W = this.x.g.world;
    this.loud -= dt;
    const now = this.x.g.time;
    for (const c of cars) {
      if (!c || Math.abs(c.speed) < 1.5 || c.position.distanceToSquared(this.bits[0].p) > 900) continue;
      const { hl, hw } = c.model;
      for (const b of this.bits) {
        if (b.free > now) continue;
        const dx = b.p.x - c.position.x,
          dz = b.p.z - c.position.z,
          f = dx * c.fwd.x + dz * c.fwd.z,
          l = dx * c.left.x + dz * c.left.z;
        if (Math.abs(f) > hl + 0.2 || Math.abs(l) > hw + 0.2 || b.p.y > c.position.y + 1.5) continue;
        /* lower ones go under the car, the rest fly ahead and to the side */ const k = 0.45 + Math.random() * 0.75,
          side = (Math.sign(l) || 1) * (0.8 + Math.random() * 3);
        b.v.set(c.vel.x * k + c.left.x * side, Math.abs(c.speed) * (0.08 + Math.random() * 0.2) + 0.8, c.vel.z * k + c.left.z * side);
        b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
        b.moves = true;
        b.free = now + 0.6;
        hit++;
      }
    }
    if (hit > 2 && this.loud < 0) {
      this.loud = 0.22;
      const a = this.x.g.audio,
        pos = this.bits[0].p;
      a.play(Math.random() < 0.5 ? 'crash_light' : 'door_wood_blows', { pos, vol: clamp(hit / 12, 0.3, 0.9) });
      a.play('potatoes', { pos, vol: 0.8 });
    }
    this.hits += hit;
    for (const b of this.bits) {
      if (!b.moves) continue;
      any = true;
      b.v.y -= 9.8 * dt;
      b.p.addScaledVector(b.v, dt);
      const w = b.spin.length();
      if (w > 0.01) b.q.premultiply(dq.setFromAxisAngle(ax.copy(b.spin).divideScalar(w), w * dt));
      const y = W.heightAt(b.p.x, b.p.z) + b.h;
      if (b.p.y < y) {
        b.p.y = y;
        b.v.y = Math.abs(b.v.y) < 1.2 ? 0 : -b.v.y * 0.32;
        const drag = Math.exp(-(b.k === 2 ? 1.3 : 4.5) * dt);
        b.v.x *= drag;
        b.v.z *= drag;
        b.spin.multiplyScalar(b.k === 2 ? 1 : Math.exp(-7 * dt));
        if (b.v.lengthSq() < 0.05) b.moves = false;
      }
    }
    if (any) this.draw();
  }
  drop() {
    this.gone = true;
    for (const q of this.mesh) {
      q.removeFromParent();
      q.dispose();
    }
    (this.mesh[1]?.material as THREE.MeshStandardMaterial | undefined)?.map?.dispose();
    for (const q of this.mesh.slice(1)) {
      q.geometry.dispose();
      (q.material as THREE.Material).dispose();
    }
    this.mesh = [];
    this.bits = [];
  }
}
const dropped = new THREE.Matrix4().makeTranslation(0, -0.12, 0);
