import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, V3 } from '../core/types';
import { once, std } from '../game/life/things';
/** The hand grenade: in a hand, in the air and on the ground. */
const paint = (g: THREE.BufferGeometry, hex: number) => {
  const q = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(hex),
    n = q.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return q;
};
const STEEL = 0x8e9196,
  OLIVE = 0x4d5233;
const shape = once(() => {
  const egg = new THREE.LatheGeometry(
      [
        [0, -0.036],
        [0.013, -0.035],
        [0.024, -0.029],
        [0.0315, -0.016],
        [0.0335, 0],
        [0.032, 0.013],
        [0.025, 0.026],
        [0.014, 0.033],
        [0.012, 0.034],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      22,
    ),
    band = new THREE.TorusGeometry(0.0335, 0.0012, 6, 24).rotateX(Math.PI / 2),
    neck = new THREE.CylinderGeometry(0.0105, 0.012, 0.02, 14).translate(0, 0.043, 0),
    head = new THREE.BoxGeometry(0.017, 0.011, 0.024).translate(0, 0.057, 0.002);
  /* the lever: over the head and down along the body */ const lever = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [
        [-0.011, 0.062],
        [0.012, 0.064],
        [0.029, 0.053],
        [0.037, 0.03],
        [0.0395, 0.004],
        [0.036, -0.02],
      ].map(([z, y]) => new THREE.Vector3(0, y, z)),
    ),
    18,
    0.0022,
    6,
  ).scale(3, 1, 1);
  return mergeGeometries([paint(egg, OLIVE), paint(band, 0xb59a3a), paint(neck, STEEL), paint(head, STEEL), paint(lever, 0x5d6146)])!;
});
const skin = once(() => {
  const m = std(0xffffff, 0.55, { metalness: 0.25, vertexColors: true });
  m.name = 'grenade';
  return m;
});
/** A little larger than a real one, so that the eye can follow it. */ const BIG = 1.3;
export const RADIUS = 0.034 * BIG;
const axis = new THREE.Vector3(),
  turn = new THREE.Quaternion();
export class Frags {
  private free: THREE.Mesh[] = [];
  constructor(private g: Game) {}
  /** One of them, in a hand (its place is up to that hand) or in the world. */
  take(where: THREE.Object3D = this.g.scene) {
    let o = this.free.pop();
    if (!o) {
      o = new THREE.Mesh(shape(), skin());
      o.name = 'grenade';
      o.castShadow = o.receiveShadow = true;
      this.g.engine.adopt(o);
    }
    o.visible = true;
    o.scale.setScalar(where === this.g.scene ? BIG : 1.08);
    where.add(o);
    return o;
  }
  back(o: THREE.Mesh | null | undefined) {
    if (!o?.parent) return;
    o.removeFromParent();
    this.free.push(o);
  }
  /** It tumbles in the air and rolls on the ground. */
  fly(o: THREE.Mesh, at: V3, vel: V3, bounced: boolean, dt: number) {
    o.position.copy(at);
    const v = Math.hypot(vel.x, vel.z);
    if (v < 0.05) return;
    axis.set(vel.z, 0, -vel.x).divideScalar(v);
    o.quaternion.premultiply(turn.setFromAxisAngle(axis, (bounced ? Math.min(16, v / RADIUS) : 8.5) * dt));
  }
}
