import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import { GUN } from './props';
/** Holds a rifle: low across the body, or at the shoulder. Works for the hero and for everybody else, in the space of the body: +z ahead, +x to his left. */
const Y = new THREE.Vector3(0, 1, 0),
  a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  d = new THREE.Vector3(),
  up = new THREE.Vector3(),
  side = new THREE.Vector3(),
  wrist = new THREE.Vector3(),
  M = new THREE.Matrix4();
const LOW = new THREE.Vector3(0.62, -0.36, 0.7).normalize(),
  ELB = [new THREE.Vector3(0.35, -0.75, 0.1).normalize(), new THREE.Vector3(-0.8, -0.55, -0.1).normalize()];
export interface Aim {
  /** 0 low, 1 at the shoulder */ k: number;
  /** up and down, radians */ pitch: number;
  /** the barrel turns this far to the left of the body */ yaw: number;
  /** 1 right after a shot, dies away */ kick: number;
  /** 0..1 the right hand at the bolt */ bolt: number;
  /** 0..1 the left hand at the magazine */ load: number;
}
export const aim0 = (): Aim => ({ k: 0, pitch: 0, yaw: 0, kick: 0, bolt: 0, load: 0 });
/** Sets the hands before the body is posed, and puts the rifle between them. `o` is a child of the body. */
export function hold(r: Rig, o: THREE.Object3D, s: Aim) {
  const e = s.k * s.k * (3 - 2 * s.k);
  r.local('Spine2', a);
  const cp = Math.cos(s.pitch),
    sy = Math.sin(s.yaw),
    cy = Math.cos(s.yaw);
  d.set(sy * cp, Math.sin(s.pitch), cy * cp);
  d.lerp(LOW, 1 - e).normalize();
  /* at the shoulder the butt sits in the hollow under the collar bone; low, the grip hangs beside the hip */ b.set(
    -0.135,
    a.y + 0.145,
    a.z + 0.085,
  ).addScaledVector(d, -GUN.butt - s.kick * 0.055);
  up.set(-0.15, a.y - 0.2, a.z + 0.2);
  b.lerp(up, 1 - e);
  b.y += s.kick * 0.012;
  const load = s.load * (1 - 0.35 * e);
  d.y += s.kick * 0.045 * e + load * 0.25;
  d.normalize();
  side.crossVectors(Y, d).normalize();
  up.crossVectors(d, side);
  M.makeBasis(side, up, d);
  /* it may come from his back, see Rig.inHand */ o.matrixAutoUpdate = true;
  o.position.copy(b);
  o.quaternion.setFromRotationMatrix(M);
  const R = r.palms[1],
    L = r.palms[0];
  R.p
    .copy(b)
    .addScaledVector(up, -0.03 + s.bolt * 0.055)
    .addScaledVector(side, -0.018 - s.bolt * 0.03)
    .addScaledVector(d, -0.02 + s.bolt * (0.05 - 0.09 * Math.sin(s.bolt * Math.PI)));
  R.f.copy(d).multiplyScalar(0.75).addScaledVector(up, -0.5).addScaledVector(side, 0.3).normalize();
  R.n.copy(side).multiplyScalar(0.92).addScaledVector(up, 0.25).normalize();
  R.dir = 1;
  R.grip = 0.85 - s.bolt * 0.3;
  R.w = 1;
  R.elbow = ELB[1];
  L.p
    .copy(b)
    .addScaledVector(d, GUN.left.z - load * 0.26)
    .addScaledVector(up, GUN.left.y - 0.035 - load * 0.06 * Math.abs(Math.sin(s.load * 9)))
    .addScaledVector(side, 0.012);
  /* where his arm doesn't reach the end of the wood he takes it nearer to the lock */ r.local('L_UpperArm', a);
  r.local('L_Forearm', b);
  const arm = a.distanceTo(b) + b.distanceTo(r.local('L_Hand', wrist)) + 0.055,
    ahead = b.copy(L.p).sub(a).dot(d),
    off = ahead * ahead - b.lengthSq() + arm * arm;
  if (b.lengthSq() > arm * arm) L.p.addScaledVector(d, -Math.min(0.2, ahead - Math.sqrt(Math.max(0, off))));
  L.f.copy(side).multiplyScalar(-0.8).addScaledVector(d, 0.5).addScaledVector(up, 0.25).normalize();
  L.n.copy(up).multiplyScalar(0.95).addScaledVector(side, -0.25).normalize();
  L.dir = 1;
  L.grip = 0.75;
  L.w = 1;
  L.elbow = ELB[0];
  r.bend = 0.07 * e;
  r.twist = -0.32 * e;
}
/** A thing worn on the head or across the back: `m` is where it sits on an upright body, measured from the bone. The bones themselves lie on their side. */
const LIE = { Head: new THREE.Quaternion(-0.537, -0.46, -0.537, 0.46).normalize(), Spine2: new THREE.Quaternion(-0.49, -0.51, -0.49, 0.51).normalize() };
export const worn = (k: 'Head' | 'Spine2', m: THREE.Matrix4) => new THREE.Matrix4().makeRotationFromQuaternion(LIE[k]).multiply(m);
export const CHEST = worn('Spine2', new THREE.Matrix4().makeRotationX(-0.12).setPosition(0.085, 0.03, 0.135));
/** A rifle on his back, muzzle up behind the left shoulder. */ export const SLUNG = worn('Spine2', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.5, 'ZXY')).setPosition(0.07, -0.08, -0.17));
export function letGo(r: Rig | null) {
  if (!r) return;
  for (const q of r.palms) {
    q.w = 0;
    q.elbow = undefined;
  }
  r.bend = r.twist = 0;
}
export const muzzle = (o: THREE.Object3D, out: THREE.Vector3) => {
  o.updateWorldMatrix(true, false);
  return out.copy(GUN.muzzle).applyMatrix4(o.matrixWorld);
};
