import * as THREE from 'three';
/** Parts of a body that move by themselves: a wing, flaps, lamps with a switch of their own. A part is eleven numbers in the model file (written by `apart` in tools/props/lib.py): hinge, axis, how far it turns when wide open, the way it is lifted, and its channel. */
export const enum Move {
  Wing,
  FlapL,
  FlapR,
  Lamps,
}
export const MOVES = 4;
const at = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  v = new THREE.Vector3();
/** turn and lift: 0 at rest to 1 wide open. */
export function pose(o: THREE.Object3D, use: number[], turn: number, lift: number) {
  at.fromArray(use);
  q.setFromAxisAngle(v.fromArray(use, 3), use[6] * turn);
  o.quaternion.copy(q);
  o.position.copy(at).sub(at.applyQuaternion(q)).addScaledVector(v.fromArray(use, 7), lift);
}
