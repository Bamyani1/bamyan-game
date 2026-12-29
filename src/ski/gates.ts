/** The gates of a ski race: on both sides a cloth between two thin sticks, red and blue by turns. Whoever brushes against one bends it over, and it springs back. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../core/types';
import { HALF, type Body, type Pass, type Way } from './mind';

/** metres between the two sticks of a side, and how high they stand */ const WIDE = 0.62,
  HIGH = 1.55;
const o = new THREE.Object3D(),
  q = new THREE.Quaternion(),
  side = new THREE.Vector3();
interface Side {
  p: THREE.Vector3;
  yaw: number;
  /** radians it is bent down the hill, and how fast */ bend: number;
  v: number;
}
function panel() {
  const white = (g: THREE.BufferGeometry, hex: number) => {
      const k = new THREE.Color(hex),
        n = g.attributes.position.count,
        c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) k.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    },
    stick = (x: number) => white(new THREE.CylinderGeometry(0.014, 0.018, HIGH + 0.3, 7).translate(x, HIGH / 2 - 0.15, 0), 0xffffff),
    cloth = new THREE.PlaneGeometry(WIDE, 0.62, 8, 4),
    y = cloth.attributes.position;
  /* it hangs a little loose between them */ for (let i = 0; i < y.count; i++) {
    const u = y.getX(i) / WIDE + 0.5,
      h = y.getY(i) / 0.62 + 0.5,
      belly = Math.sin(u * Math.PI);
    y.setXYZ(i, y.getX(i), y.getY(i) - 0.035 * belly * (h > 0.9 ? 1 : 0.5), 0.05 * belly * (1 - 0.6 * h) + 0.008 * Math.sin(u * 19 + h * 4));
  }
  cloth.translate(0, HIGH - 0.42, 0);
  cloth.computeVertexNormals();
  return mergeGeometries([stick(-WIDE / 2), stick(WIDE / 2), white(cloth, 0xe9e3d6)])!;
}

export class Gates {
  private list: Side[] = [];
  private mesh: THREE.InstancedMesh;
  private moving = new Set<number>();
  constructor(
    private g: Game,
    way: Way,
    passes: Pass[],
  ) {
    const m = (this.mesh = new THREE.InstancedMesh(panel(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), passes.length * 2)),
      red = new THREE.Color(0xc0281c),
      blue = new THREE.Color(0x2456a8);
    passes.forEach((p, i) => {
      for (const k of [-1, 1]) {
        const a = way.at(p.s, p.x + k * (HALF + WIDE / 2 + 0.1));
        m.setColorAt(this.list.length, i % 2 ? blue : red);
        this.list.push({ p: new THREE.Vector3(a.x, g.world.heightAt(a.x, a.z), a.z), yaw: a.yaw, bend: 0, v: 0 });
        this.set(this.list.length - 1);
      }
    });
    m.castShadow = true;
    m.name = 'ski-gates';
    m.computeBoundingSphere();
    g.scene.add(m);
    g.engine.adopt(m);
  }
  private set(i: number) {
    const s = this.list[i];
    o.position.copy(s.p);
    q.setFromAxisAngle(side.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), s.bend);
    o.rotation.set(0, s.yaw, 0);
    o.quaternion.premultiply(q);
    o.updateMatrix();
    this.mesh.setMatrixAt(i, o.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number, bodies: Body[]) {
    for (const b of bodies) {
      const v = Math.hypot(b.v.x, b.v.z);
      if (v < 1) continue;
      this.list.forEach((s, i) => {
        const dx = b.p.x - s.p.x,
          dz = b.p.z - s.p.z;
        if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return;
        const c = Math.cos(s.yaw),
          n = Math.sin(s.yaw);
        if (Math.abs(dx * c - dz * n) > WIDE / 2 + 0.28 || Math.abs(dx * n + dz * c) > 0.3 + v * dt) return;
        if (Math.abs(s.v) < 2) this.g.audio.play('cloth', { pos: s.p, vol: 0.9, rate: 1.25 });
        s.v = Math.min(9, 2 + v * 0.5);
        this.moving.add(i);
      });
    }
    for (const i of this.moving) {
      const s = this.list[i];
      for (let t = Math.min(dt, 0.1); t > 0; t -= 1 / 120) {
        const h = Math.min(t, 1 / 120);
        s.v += (-90 * s.bend - 4.5 * s.v) * h;
        s.bend = Math.min(1.35, s.bend + s.v * h);
      }
      if (Math.abs(s.bend) < 0.004 && Math.abs(s.v) < 0.05) {
        s.bend = s.v = 0;
        this.moving.delete(i);
      }
      this.set(i);
    }
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
