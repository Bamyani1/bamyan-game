import * as THREE from 'three';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { BOULDERS } from './place';
/** Boulders on the bare top, as high as a man who crouches: the way from the rock to the pass goes from one to the next. They lie there all morning. */
export async function boulders(m: Run) {
  const g = m.g,
    files = await m.guard(Promise.all([1, 2].map((n) => g.assets.model(`nature/rock_${n}.glb`)))),
    v = V();
  const all = BOULDERS.map(([kind, x, z, yaw, size]) => {
    const o = files[kind - 1]!.scene.clone();
    o.rotation.y = yaw;
    o.scale.setScalar(size);
    o.updateMatrixWorld(true);
    const points: number[] = [];
    o.traverse((q) => {
      const e = q as THREE.Mesh;
      if (!e.isMesh) return;
      e.castShadow = e.receiveShadow = true;
      const p = e.geometry.attributes.position;
      for (let i = 0; i < p.count; i++)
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
    return () => {
      let y = 1e9;
      for (let i = 0; i < 8; i++) y = Math.min(y, g.world.floorAt(x + Math.sin(i * 0.785) * size, z + Math.cos(i * 0.785) * size));
      /* it sits in the ground on its lower side */ y = Math.max(y, g.world.floorAt(x, z) - 0.45 * size) - 0.05;
      if (Math.abs(o.position.y - y) < 0.01) return;
      o.position.set(x, y, z);
      o.updateMatrixWorld(true);
      c.setTranslation(o.position);
    };
  });
  /* far from him the ground is only roughly known, metres off: they follow it until its fine shape has come */ let t = 0;
  m.each((dt) => {
    if ((t -= dt) > 0) return;
    t = 0.5;
    for (const sit of all) sit();
  }, true);
}
