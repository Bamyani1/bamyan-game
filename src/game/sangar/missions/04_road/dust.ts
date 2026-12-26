import * as THREE from 'three';
import type { Game, V3, Vehicle } from '../../../../core/types';
import { sack } from '../../../kit';
import { mats, puffTex } from '../../../life/things';
/** What the way north needs to be seen: the dust behind the potato truck, its load, and the nails on the road. */
const DAY = new THREE.Color(0xb59a74),
  NIGHT = new THREE.Color(0x2b2a2c);
/** Clouds that stay on the road where they were made, and grow. One set of sprites, made once. */
export class Trail {
  readonly o = new THREE.Group();
  private s: { m: THREE.Sprite; mt: THREE.SpriteMaterial; t: number; k: number; vx: number; vz: number }[] = [];
  private due = 0;
  private next = 0;
  constructor(
    n = 44,
    private life = 3.1,
    private most = 0.62,
  ) {
    for (let i = 0; i < n; i++) {
      const mt = new THREE.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0, color: DAY }),
        m = new THREE.Sprite(mt);
      m.visible = false;
      this.o.add(m);
      this.s.push({ m, mt, t: 1e9, k: 1, vx: 0, vz: 0 });
    }
  }
  update(dt: number, g: Game, v: Vehicle, back: number) {
    const night = g.engine.uniforms.gNight.value as number,
      V = Math.abs(v.speed);
    this.due += dt * Math.min(14, V * 1.7);
    while (this.due > 1) {
      this.due -= 1;
      const q = this.s[(this.next = (this.next + 1) % this.s.length)],
        r = () => Math.random() - 0.5,
        x = r() * 2.4;
      q.t = 0;
      q.k = 0.8 + Math.random() * 0.5;
      q.vx = Math.sin(v.yaw) * V * 0.22 + r() * 0.8;
      q.vz = Math.cos(v.yaw) * V * 0.22 + r() * 0.8;
      q.m.position.set(
        v.position.x - Math.sin(v.yaw) * back + Math.cos(v.yaw) * x,
        v.position.y + 0.4 + Math.random() * 1.1,
        v.position.z - Math.cos(v.yaw) * back - Math.sin(v.yaw) * x,
      );
      q.mt.rotation = Math.random() * 6;
    }
    for (const q of this.s) {
      q.t += dt;
      const u = q.t / this.life;
      q.m.visible = u < 1;
      if (u >= 1) continue;
      const slow = Math.exp(-1.2 * q.t);
      q.m.position.x += q.vx * slow * dt;
      q.m.position.z += q.vz * slow * dt;
      q.m.position.y += 0.35 * dt;
      q.m.scale.setScalar((2.2 + u * 6.2) * q.k);
      q.mt.opacity = this.most * Math.min(1, u * 7) * (1 - u) ** 1.3;
      q.mt.color.lerpColors(DAY, NIGHT, Math.min(1, night * 0.9));
    }
  }
  drop() {
    this.o.removeFromParent();
    for (const q of this.s) q.mt.dispose();
  }
}
/** Two layers of sacks on the bed of the truck. */
export function load(v: Vehicle) {
  for (let y = 0; y < 2; y++)
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 4 - y; k++) {
        const s = sack();
        s.position.set((i - 1.5) * 0.52, 0.02 + y * 0.27, (k - 1.5 + y * 0.5) * 0.84);
        s.rotation.y = ((i * 7 + k * 3) % 5) * 0.05 - 0.1;
        v.cargo.add(s);
      }
}
const nail = () => new THREE.CylinderGeometry(0.011, 0.004, 0.13, 5),
  N = 46;
const heap = () => {
  const m = new THREE.InstancedMesh(nail(), mats().steel, N),
    q = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = i * 2.4,
      r = Math.sqrt((i + 0.5) / N) * 1.7;
    q.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r * 0.7);
    q.rotation.set(1.2 + ((i * 13) % 7) * 0.1, a * 3, 0);
    q.updateMatrix();
    m.setMatrixAt(i, q.matrix);
  }
  m.frustumCulled = false;
  return m;
};
/** Handfuls of nails on the road. Each lies there for some seconds. */
export class Nails {
  private p: { m: THREE.InstancedMesh; t: number }[] = [];
  private i = 0;
  constructor(private g: Game) {
    for (let i = 0; i < 3; i++) {
      const m = heap();
      m.visible = false;
      g.scene.add(m);
      g.engine.adopt(m);
      this.p.push({ m, t: 0 });
    }
  }
  throw(at: V3, yaw: number) {
    const q = this.p[(this.i = (this.i + 1) % 3)];
    q.t = 7;
    q.m.position.copy(at).setY(this.g.world.floorAt(at.x, at.z) + 0.02);
    q.m.rotation.y = yaw;
    q.m.visible = true;
  }
  /** Has this car driven onto a heap? It takes the nails with it. */
  burst(v: Vehicle, r = 2.3) {
    const q = this.p.find((q) => q.t > 0 && Math.hypot(q.m.position.x - v.position.x, q.m.position.z - v.position.z) < r);
    if (q) q.t = 0.01;
    return !!q;
  }
  update(dt: number) {
    for (const q of this.p) if (q.t > 0 && (q.t -= dt) <= 0) q.m.visible = false;
  }
  drop() {
    for (const q of this.p) {
      q.m.removeFromParent();
      q.m.dispose();
    }
  }
}
/** Drawn once while the game loads. */
export const samples = () => {
  const t = new Trail(1),
    s = t.o.children[0];
  s.visible = true;
  return [t.o, heap(), sack()];
};
