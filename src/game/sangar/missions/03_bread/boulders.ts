import * as THREE from 'three';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { BOULDERS } from './place';
/** Boulders on the bare top, as high as a man who crouches: the way from the rock to the pass goes from one to the next. They lie there all morning. */
export async function boulders(m: Run) {
  const g = m.g,
    files = await m.guard(Promise.all([1, 2].map((n) => g.assets.model(`nature/rock_${n}.glb`)))),
    v = V();
  /* far from him the ground is only roughly known: set on that, they sink or float */ await m.until(() => BOULDERS.every(([, x, z]) => g.world.known(x, z)));
  for (const [kind, x, z, yaw, size] of BOULDERS) {
    const o = files[kind - 1]!.scene.clone();
    let y = 1e9;
    for (let i = 0; i < 8; i++) y = Math.min(y, g.world.floorAt(x + Math.sin(i * 0.785) * size, z + Math.cos(i * 0.785) * size));
    /* it sits in the ground on its lower side */ o.position.set(x, Math.max(y, g.world.floorAt(x, z) - 0.45 * size) - 0.05, z);
    o.rotation.y = yaw;
    o.scale.setScalar(size);
    o.updateMatrixWorld(true);
    const points: number[] = [];
    o.traverse((q) => {
      const e = q as THREE.Mesh;
      if (!e.isMesh) return;
      e.castShadow = e.receiveShadow = true;
      const p = e.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3)
        points.push(
          ...v
            .fromBufferAttribute(p as THREE.BufferAttribute, i)
            .applyMatrix4(e.matrixWorld)
            .toArray(),
        );
    });
    const c = g.physics.world.createCollider(g.physics.hullDesc(new Float32Array(points)));
    g.scene.add(o);
    g.engine.adopt(o);
    m.after(() => {
      o.removeFromParent();
      g.physics.world.removeCollider(c, false);
    });
  }
}
