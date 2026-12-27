import * as THREE from 'three';
import { box, mats, mesh, once, rod, std } from '../../../life/things';
import type { Run } from '../../../run';
import { V } from '../../noise';
import type { Busy } from './busy';
/** The crate of bullets that Sohrab finds in the police post and carries home. */
const W = 0.42,
  H = 0.2,
  D = 0.26,
  brass = once(() => std(0xb08a3e, 0.35, { metalness: 0.85 })),
  green = once(() => std(0x4a5238, 0.85));
export function bullets() {
  const o = new THREE.Group(),
    lid = new THREE.Group(),
    M = mats(),
    n = [11, 7],
    rounds = new THREE.InstancedMesh(rod(0.0062, 0.05, 7), brass(), n[0] * n[1]),
    at = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    mesh(box(0.016, H, D), green(), (s * W) / 2, H / 2, 0, o);
    mesh(box(W, H, 0.016), green(), 0, H / 2, (s * D) / 2, o);
    mesh(box(0.012, 0.022, 0.13), M.iron, s * (W / 2 + 0.013), H * 0.66, 0, o);
  }
  mesh(box(W - 0.02, H * 0.62, D - 0.02), M.wood, 0, H * 0.31, 0, o);
  for (let i = 0; i < rounds.count; i++)
    rounds.setMatrixAt(i, at.makeTranslation(((i % n[0]) - (n[0] - 1) / 2) * 0.034, H * 0.62 + 0.02, (Math.floor(i / n[0]) - (n[1] - 1) / 2) * 0.031));
  o.add(rounds);
  lid.name = 'lid';
  lid.position.set(0, H, -D / 2);
  mesh(box(W + 0.02, 0.016, D + 0.02), green(), 0, 0.008, D / 2, lid);
  for (const s of [-1, 1]) mesh(box(0.03, 0.006, D + 0.024), M.iron, s * 0.13, 0.018, D / 2, lid);
  o.add(lid);
  return o;
}
/** Sohrab opens it, sees what is in there, and carries it away before him. */
export async function takes(m: Run, mate: Busy, crate: THREE.Object3D, to: { x: number; z: number }) {
  const r = mate.who,
    lid = crate.getObjectByName('lid')!;
  let t = 0;
  const till = (end: number, f: (k: number) => void) => {
    const from = t;
    return m.until((dt) => (f(Math.min(1, ((t += dt) - from) / (end - from))), t >= end));
  };
  r.faceTo(crate.position);
  mate.to(0, () => lid.localToWorld(V(0.05, 0.03, D)), 0.5);
  await till(0.8, (k) => (mate.low = k));
  m.g.audio.play('door_wood_open', { pos: crate.position, vol: 0.25 });
  await till(1.2, (k) => (lid.rotation.x = -1.9 * k));
  mate.to(0, null);
  await till(3, () => {});
  await till(3.3, (k) => (lid.rotation.x = -1.9 * (1 - k)));
  bears(m, mate, crate, 1.3);
  await till(4.6, (k) => (mate.low = 1 - Math.max(0, k * 1.6 - 0.6)));
  r.look = null;
  r.faceTo(null);
  void r.walkTo(to.x, to.z, { stop: 0.3 }).catch(() => {});
}
/** He has the crate before his belly from now on, a hand on each side. `secs`: how long it takes until it is up there; for the first third he only gets hold of it. */
export function bears(m: Run, mate: Busy, crate: THREE.Object3D, secs = 0) {
  const r = mate.who,
    p = crate.position.clone(),
    q = crate.quaternion.clone(),
    to = V(),
    turn = new THREE.Quaternion(),
    UP = V(0, 1, 0);
  let t = 0;
  mate.straight();
  for (const i of [0, 1] as const) mate.to(i, () => crate.localToWorld(V((i ? -1 : 1) * (W / 2 + 0.02), 0.11, 0)), 0.6);
  m.each((dt) => {
    if (!crate.parent || r.gone) return;
    const e = secs ? Math.max(0, Math.min(1, ((t += dt) / secs - 0.33) / 0.67)) : 1,
      k = e * e * (3 - 2 * e);
    r.root.localToWorld(to.set(0, 0.95, 0.38));
    crate.position.lerpVectors(p, to, k);
    crate.quaternion.slerpQuaternions(q, turn.setFromAxisAngle(UP, r.yaw), k);
    crate.updateMatrixWorld();
  });
}
