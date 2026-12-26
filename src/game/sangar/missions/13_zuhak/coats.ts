import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, V3 } from '../../../../core/types';
import { lamp } from '../../../kit';
import { mats, once, rod } from '../../../life/things';
import { TONES, type Glow } from '../../glow';
import { COATS, PLACES } from './words';
/** The false army: thirty sticks at five places of the old road, and on each of them, once somebody has hung them up, a coat, a cap and a lamp. */
type P2 = [x: number, z: number];
/** The middle of each place on the old road, seen from the fort, the bridge and the fields. The road runs from the first to the fifth. */
export const PLACE: P2[] = [
  [14272, -680],
  [14302, -636],
  [14331, -594],
  [14362, -560],
  [14405, -545],
];
/** Metres along the road and to its side. */
const SPREAD: P2[] = [
  [-7.5, 3.4],
  [-4.5, -3.6],
  [-1.2, 4.3],
  [1.8, -3.3],
  [4.8, 3.5],
  [7.8, -4.2],
];
export interface Stick {
  i: number;
  place: number;
  p: V3;
  yaw: number;
  on: boolean;
}
const DYE = [0x5b5140, 0x6b4a36, 0x3f4a44, 0x4a4456, 0x70604a, 0x54382e],
  CAPS = [0x6a5a44, 0x4a4038, 0x8a7a60];
const coat = once(() => {
  const body = new THREE.LatheGeometry(
    [
      [0.33, 0.42],
      [0.31, 0.7],
      [0.25, 1.0],
      [0.25, 1.25],
      [0.235, 1.4],
      [0.14, 1.5],
      [0.07, 1.54],
      [0.055, 1.6],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    18,
  ).scale(1, 1, 0.58);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    /* folds, deeper at the hem */ const y = p.getY(i),
      a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + 0.09 * Math.max(0, 1.2 - y) * Math.sin(a * 7 + y * 2);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  body.computeVertexNormals();
  const sleeve = (s: number) =>
    new THREE.CylinderGeometry(0.07, 0.085, 0.62, 10)
      .translate(0, -0.31, 0)
      .rotateZ(s * 0.2)
      .translate(s * 0.235, 1.42, 0);
  return mergeGeometries([body, sleeve(-1), sleeve(1)].map((q) => q.toNonIndexed()))!;
});
/** A wool cap with a rolled edge. */
const cap = once(() =>
  mergeGeometries(
    [
      new THREE.CylinderGeometry(0.105, 0.115, 0.07, 16).translate(0, 1.76, 0),
      new THREE.TorusGeometry(0.112, 0.026, 8, 18).rotateX(Math.PI / 2).translate(0, 1.72, 0),
      new THREE.SphereGeometry(0.085, 12, 9).translate(0, 1.66, 0),
    ].map((q) => q.toNonIndexed()),
  )!,
);
const stick = once(() =>
  mergeGeometries(
    [
      rod(0.022, 1.7, 7).translate(0, 0.85, 0),
      rod(0.017, 0.86, 7)
        .rotateZ(Math.PI / 2)
        .translate(0.08, 1.4, 0),
    ].map((q) => q.toNonIndexed()),
  )!,
);
/** Where the lamp hangs from the end of the cross stick. */
const HOOK = new THREE.Vector3(0.48, 1.1, 0);
export class Coats {
  sticks: Stick[] = [];
  private group = new THREE.Group();
  private worn: THREE.InstancedMesh[] = [];
  private lamps: THREE.InstancedMesh[] = [];
  private o = new THREE.Object3D();
  private v = new THREE.Vector3();
  constructor(private g: Game) {
    const N = PLACES * COATS,
      M = mats(),
      inst = (geo: THREE.BufferGeometry, mat: THREE.Material, shade = true) => {
        const q = new THREE.InstancedMesh(geo, mat, N);
        q.castShadow = shade;
        q.receiveShadow = true;
        q.frustumCulled = false;
        this.group.add(q);
        return q;
      };
    PLACE.forEach(([x, z], k) => {
      const [a, b] = [PLACE[Math.max(0, k - 1)], PLACE[Math.min(PLACES - 1, k + 1)]],
        w = Math.atan2(b[0] - a[0], b[1] - a[1]),
        s = Math.sin(w),
        c = Math.cos(w);
      for (const [f, r] of SPREAD) {
        const X = x + s * f + c * r,
          Z = z + c * f - s * r,
          i = this.sticks.length;
        this.sticks.push({ i, place: k, p: new THREE.Vector3(X, g.world.heightAt(X, Z), Z), yaw: -1.75 + Math.sin(i * 5.3) * 0.5, on: false });
      }
    });
    const wood = inst(stick(), M.wood),
      cloth = inst(coat(), M.cloth),
      hats = inst(cap(), M.cloth);
    this.worn = [cloth, hats];
    const c = new THREE.Color();
    for (const s of this.sticks) {
      this.pose(wood, s, 1);
      cloth.setColorAt(s.i, c.setHex(DYE[s.i % DYE.length]).multiplyScalar(1.25));
      hats.setColorAt(s.i, c.setHex(CAPS[s.i % CAPS.length]).multiplyScalar(1.25));
    }
    for (const q of lamp().children)
      if ((q as THREE.Mesh).isMesh) this.lamps.push(inst((q as THREE.Mesh).geometry, (q as THREE.Mesh).material as THREE.Material, false));
    for (const s of this.sticks) this.set(s, false);
    g.scene.add(this.group);
    g.engine.adopt(this.group);
  }
  private pose(q: THREE.InstancedMesh, s: Stick, k: number, off?: V3) {
    const o = this.o;
    o.position.copy(s.p);
    o.rotation.set(Math.sin(s.i * 3.1) * 0.05, s.yaw, Math.cos(s.i * 2.3) * 0.05);
    o.scale.setScalar(k);
    if (off) o.position.add(this.v.copy(off).applyEuler(o.rotation));
    o.updateMatrix();
    q.setMatrixAt(s.i, o.matrix);
    q.instanceMatrix.needsUpdate = true;
  }
  /** Hangs coat, cap and lamp on this stick, or takes the light away again. */
  set(s: Stick, on: boolean) {
    s.on = on;
    for (const q of this.lamps) this.pose(q, s, on ? 1 : 0, HOOK);
    if (on || !this.dressed.has(s.i)) for (const q of this.worn) this.pose(q, s, on ? 1 : 0);
    if (on) this.dressed.add(s.i);
  }
  private dressed = new Set<number>();
  at(place: number) {
    return this.sticks.filter((s) => s.place === place);
  }
  burning(place: number) {
    return this.at(place).filter((s) => s.on).length;
  }
  flame(s: Stick, o = new THREE.Vector3()) {
    this.o.rotation.set(0, s.yaw, 0);
    return o
      .copy(HOOK)
      .applyEuler(this.o.rotation)
      .add(s.p)
      .setY(s.p.y + HOOK.y + 0.13);
  }
  /** Every lamp that burns, for the real light round it. */
  private lit: V3[] = [];
  private litN = -1;
  get flames() {
    const l = this.sticks.filter((s) => s.on);
    if (l.length !== this.litN) {
      this.litN = l.length;
      this.lit = l.map((s) => this.flame(s));
    }
    return this.lit;
  }
  /** The light on the coat and on the ground, seen from the other side of the valley too. */
  draw(l: Glow, t: number) {
    const c = this.g.camera.position;
    for (const s of this.sticks) {
      if (!s.on) continue;
      const p = this.flame(s, this.v),
        d = p.distanceTo(c),
        k = 0.92 + 0.08 * Math.sin(t * 9 + s.i * 2.7) * Math.sin(t * 5.3 + s.i);
      l.flash(p, 0.2 + d * 0.0045, TONES.lamp, 0.9 * k);
      l.flash(p, 0.8 + d * 0.007, TONES.lamp, 0.07 * k);
    }
  }
  remove() {
    this.group.removeFromParent();
    for (const q of [...this.worn, ...this.lamps]) q.dispose();
  }
}
/** For the loading screen. */
export const coatSamples = () => {
  const M = mats(),
    l: THREE.Object3D[] = [lamp()];
  for (const [g, m] of [
    [coat(), M.cloth],
    [stick(), M.wood],
  ] as const) {
    const q = new THREE.InstancedMesh(g, m, 1);
    q.setMatrixAt(0, new THREE.Matrix4());
    if (m === M.cloth) q.setColorAt(0, new THREE.Color(1, 1, 1));
    l.push(q);
  }
  for (const c of lamp().children)
    if ((c as THREE.Mesh).isMesh) {
      const q = new THREE.InstancedMesh((c as THREE.Mesh).geometry, (c as THREE.Mesh).material as THREE.Material, 1);
      q.setMatrixAt(0, new THREE.Matrix4());
      l.push(q);
    }
  return l;
};
