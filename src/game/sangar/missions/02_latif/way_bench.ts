import * as THREE from 'three';
import { mats, mesh, naanGeo, naanMat, rod } from '../../../life/things';
import type { Run } from '../../../run';
import type { Night } from '../../night';
import { V } from '../../noise';
import { CLOTH } from './place';
import { tea } from './tea_room';
/** The guards' bench behind the generator: they have just had tea. His first bandage lies on it. */
const LONG = 1.5,
  DEEP = 0.36,
  HIGH = 0.45,
  YAW = 0.45;
/** Their glasses, a full and an empty one, drawn once while the game loads. */
export const glasses = (g: Run['g']) =>
  Promise.all(
    [true, false].map(async (full) => {
      const p = (await g.assets.instance('props/tea_glass.glb')) ?? new THREE.Group();
      tea(p, full);
      return p;
    }),
  );
export function bench(n: Night) {
  const { g } = n.m,
    o = new THREE.Group(),
    { wood } = mats(),
    top = new THREE.BoxGeometry(LONG, 0.035, DEEP / 2 - 0.012),
    side = new THREE.BoxGeometry(0.035, 0.07, DEEP - 0.06),
    y = g.world.floorAt(CLOTH.x, CLOTH.z);
  for (const s of [-1, 1]) {
    mesh(top, wood, 0, HIGH - 0.018, (s * DEEP) / 4, o);
    mesh(side, wood, s * (LONG / 2 - 0.14), HIGH - 0.07, 0, o);
    for (const t of [-1, 1]) mesh(rod(0.022, HIGH - 0.03, 8), wood, s * (LONG / 2 - 0.14), (HIGH - 0.03) / 2, t * (DEEP / 2 - 0.06), o);
  }
  const bread = mesh(naanGeo(), naanMat(), -0.08, HIGH + 0.006, 0.02, o);
  bread.rotation.y = 1.3;
  o.position.set(CLOTH.x, y, CLOTH.z);
  o.rotation.y = YAW;
  g.scene.add(o);
  const put = async (f: string, k: number, x: number, z: number, yaw = 0, full = true) => {
    const p = await g.assets.instance(`props/${f}.glb`);
    if (!p) return;
    p.scale.setScalar(k);
    p.position.set(x, HIGH, z);
    p.rotation.y = yaw;
    if (f === 'tea_glass') tea(p, full);
    o.add(p);
    g.engine.adopt(p);
  };
  void put('teapot', 0.8, -0.52, 0, 0.6);
  void put('tea_glass', 1.2, -0.32, 0.09);
  void put('tea_glass', 1.2, 0.2, -0.08, 0, false);
  g.engine.adopt(o);
  const box = g.physics.staticBox(CLOTH.x, y + HIGH / 2, CLOTH.z, LONG / 2, HIGH / 2, DEEP / 2, YAW);
  n.m.after(() => {
    g.physics.world.removeCollider(box, false);
    o.removeFromParent();
  });
  if (n.keep.had) return;
  const at = V(0.5, HIGH, 0.02).applyAxisAngle(V(0, 1, 0), YAW);
  n.mend.lay({ x: CLOTH.x + at.x, z: CLOTH.z + at.z, y: y + HIGH, yaw: YAW + 1.2 });
}
