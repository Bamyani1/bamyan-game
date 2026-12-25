import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Game, Npc } from '../../core/types';
export type Posed = {
  root: THREE.Object3D;
  pose: ((r: Rig, dt: number) => void) | null;
  posed: ((r: Rig) => void) | null;
  rig: Rig | null;
  roped: { p: THREE.Vector3; yaw: number; lean: number } | null;
};
/** Somebody sits on somebody else's back, once and for all in this pose. The hips are the origin of `pack`; the left hand is free and held out, for a lamp. */
export function pickaback(g: Game, who: Npc, wide = 0.27, legs = 0.34) {
  const n = who as unknown as Npc & { rig: Rig | null },
    r = n.rig!,
    pack = new THREE.Group(),
    list = g.npcs.list as Npc[],
    k = list.indexOf(who);
  if (k >= 0) list.splice(k, 1);
  n.faceTo(null);
  void n.play('sit_chair', { loop: true });
  r.ikOn = 0;
  r.lookYaw = 0.25;
  r.lookPitch = r.speed = 0;
  r.setLod(0);
  const hip = new THREE.Vector3();
  for (let j = 0; j < 14; j++) {
    r.local('Pelvis', hip);
    for (const i of [0, 1]) {
      const x = i ? -1 : 1;
      r.footT[i].set(hip.x + x * wide, hip.y - legs, hip.z + 0.2);
      r.footW[i] = 1;
      const q = r.palms[i];
      q.w = q.dir = q.grip = 1;
      if (i) {
        q.p.set(hip.x - 0.1, hip.y + 0.27, hip.z + 0.36);
        q.f.set(0.9, -0.2, 0.3).normalize();
        q.n.set(0, -0.3, -1).normalize();
      } else {
        q.p.set(hip.x + 0.3, hip.y + 0.42, hip.z + 0.46);
        q.f.set(-0.3, -0.45, 0.85).normalize();
        q.n.set(-0.9, -0.3, -0.3).normalize();
      }
    }
    r.update(0.05);
  }
  r.local('Pelvis', hip);
  const hand = r.palm(0, new THREE.Vector3()).sub(hip);
  n.root.position.copy(hip).negate();
  n.root.rotation.set(0, 0, 0);
  pack.add(n.root);
  return { pack, hand };
}
/** The hands of the one who carries, under the other one's legs. */
export function under(q: Rig, v: THREE.Vector3) {
  q.bend = 0.24;
  for (const i of [0, 1]) {
    const x = i ? -1 : 1,
      p = q.palms[i];
    q.local('Pelvis', v);
    p.w = p.dir = 1;
    p.grip = 0.4;
    p.p.set(v.x + x * 0.2, v.y - 0.02, v.z + 0.12);
    p.f.set(-x * 0.35, 0.25, -0.9).normalize();
    p.n.set(-x * 0.55, 0.8, 0).normalize();
  }
}
