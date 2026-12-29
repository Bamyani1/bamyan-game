import * as THREE from 'three';
/** Arms, rods and springs between a body and its wheels. Each form is drawn once for all the places it is used in. A place is ten numbers in the model file (written by tools/props/v_buggy.py): the ends a and b in vehicle space, the wheel, how much of that wheel's travel each end goes along with, and the length: 0 as it is, 1 reaches b, 2 a coil between its plates, anything else a fixed factor. Wheel 4 or 5 is a whole axle, front or rear: a goes with its left wheel, b with its right one. */
export const LINK = 10;
/** Room for the plates at the ends of a coil. */
const TOP = 0.03,
  PLATES = 0.09;
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  x = new THREE.Vector3(),
  y = new THREE.Vector3(),
  z = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/** Lays the i-th place of `use` between its ends. drop: how much lower than at rest each wheel stands. The form lies along +x from its first end. */
export function link(use: number[], i: number, drop: number[], m: THREE.Matrix4) {
  const o = i * LINK,
    w = use[o + 6],
    axle = w > 3 ? (w - 4) * 2 : -1,
    da = drop[axle < 0 ? w : axle] ?? 0,
    db = drop[axle < 0 ? w : axle + 1] ?? 0,
    l = use[o + 9];
  a.fromArray(use, o);
  b.fromArray(use, o + 3);
  a.y -= da * use[o + 7];
  b.y -= db * use[o + 8];
  x.subVectors(b, a);
  const n = x.length() || 1;
  x.divideScalar(n);
  z.crossVectors(x, UP).normalize();
  y.crossVectors(z, x);
  if (l === 2) a.addScaledVector(x, TOP);
  m.makeBasis(x, y, z).scale(y.set(l === 0 ? 1 : l === 1 ? n : l === 2 ? Math.max(0.05, n - PLATES) : l, 1, 1));
  return m.setPosition(a);
}
