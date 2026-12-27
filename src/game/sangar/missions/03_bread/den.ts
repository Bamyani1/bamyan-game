import * as THREE from 'three';
import type { Run } from '../../../run';
import { lay, on, type P2 } from './common';
/** The low rock Gorgak lies under: a long flat stone on two others, its back in the slope. */
const { sin, cos } = Math;
/** name, how big, where (left, up, ahead of the middle), how it is turned */
type Stone = [name: string, size: number, at: [number, number, number], turn: [number, number, number]];
const STONES: Stone[] = [
  ['rock_3', 3.1, [0.1, 0.94, -0.95], [-0.13, 0.12, -0.03]],
  ['rock_1', 0.92, [2.0, -0.3, -0.85], [0, 0.5, 0]],
  ['rock_4', 2.1, [-1.75, -0.3, -1.1], [0, 0.25, 0]],
  ['rock_2', 0.62, [0.35, -0.45, -2.25], [0, 1.3, 0]],
  ['rock_4', 1.5, [-0.8, -0.4, -2.2], [0, 1.7, 0]],
  ['rock_1', 1.15, [1.35, -0.45, -2.3], [0, 2, 0]],
  ['rock_5', 1.25, [0.2, -0.35, -2.9], [0, 0.9, 0]],
  ['rock_2', 0.9, [-2.6, -0.3, -1.6], [0, 0.4, 0]],
  ['rock_1', 0.7, [2.75, -0.25, -1.9], [0, 2.6, 0]],
  ['rock_3', 0.6, [2.6, -0.08, 0.6], [0, 0.8, 0]],
  ['rock_3', 0.42, [-2.3, -0.06, 0.55], [0, 2.4, 0]],
];
/** `at.yaw`: the way it opens. */
export async function den(m: Run, at: Required<P2>) {
  const g = m.g,
    o = new THREE.Group(),
    got = await m.guard(Promise.all(STONES.map(([n]) => g.assets.model(`nature/${n}.glb`)))),
    base = on(m, at).y;
  STONES.forEach(([, size, [x, y, z], turn], i) => {
    const s = got[i]!.scene.clone(),
      wx = at.x + cos(at.yaw) * x + sin(at.yaw) * z,
      wz = at.z - sin(at.yaw) * x + cos(at.yaw) * z;
    s.scale.setScalar(size);
    s.rotation.set(...turn);
    /* the roof hangs at its height, the others stand on the ground */ s.position.set(x, y + (i ? on(m, { x: wx, z: wz }).y - base : 0), z);
    s.traverse((c) => {
      c.castShadow = c.receiveShadow = true;
    });
    o.add(s);
  });
  lay(m, o, at);
  o.updateMatrixWorld(true);
  o.traverse((c) => {
    const q = c as THREE.Mesh;
    if (!q.isMesh) return;
    const k = g.physics.trimesh(q);
    m.after(() => g.physics.world.removeCollider(k, false));
  });
  return o;
}
