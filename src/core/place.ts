import * as THREE from 'three';
/** World matrices for one picture, instead of the way three.js does it: hidden groups wait until they are seen again, and a body part whose bones are in model space needs no inverse of its own. */
export function place(o: THREE.Object3D, moved = false) {
  if (!o.visible) {
    if (moved) o.matrixWorldNeedsUpdate = true;
    return;
  }
  const s = o as THREE.SkinnedMesh;
  if ((o as THREE.Camera).isCamera || (s.isSkinnedMesh && s.bindMode !== THREE.DetachedBindMode)) {
    o.updateMatrixWorld(moved);
    return;
  }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || moved) {
    if (o.matrixWorldAutoUpdate) {
      if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
      else o.matrixWorld.copy(o.matrix);
    }
    o.matrixWorldNeedsUpdate = false;
    moved = true;
  }
  const c = o.children;
  for (let i = 0, n = c.length; i < n; i++) place(c[i], moved);
}
