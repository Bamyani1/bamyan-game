import * as THREE from 'three';
import type { Game } from '../../../core/types';
import { L, MB } from '../../../world/town/mb';
import { toGeometry, wireMaterial, wireMesh } from '../../../world/town/material';
/** The material the whole town wears, for things that are built in the same way. */
export function townStuff(g: Game): THREE.Material {
  let m: THREE.Material | undefined;
  g.scene.traverse((o) => {
    const q = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m && q?.name === 'town0') m = q;
  });
  if (!m) throw new Error('the town is not built yet');
  return m;
}
/** A telephone line on wooden poles: one pole at each point, the last end on a wall at height `up`. Gives back how to take it away. */
export function poles(g: Game, at: [x: number, z: number][], end: { x: number; z: number; up: number }) {
  const b = new MB(),
    seg: number[] = [],
    H = 6.2,
    top: [number, number, number][] = [],
    holds: ReturnType<typeof g.physics.staticBox>[] = [];
  at.forEach(([x, z], i) => {
    const y = g.world.heightAt(x, z),
      n = at[i + 1] ?? [end.x, end.z],
      p = at[i - 1] ?? [x, z],
      yaw = Math.atan2(n[0] - p[0], n[1] - p[1]);
    b.yawFrame(x, y, z, yaw);
    b.mat(L.WOOD, [128, 104, 78]);
    b.rod(0, -0.4, 0, 0, H + 0.25, 0, 0.11, 8, 0.08, true);
    b.box(-0.42, H - 0.05, -0.05, 0.42, H + 0.05, 0.05);
    b.mat(L.PLAIN, [214, 210, 200]);
    for (const s of [-0.34, 0.34]) b.cyl(s, H + 0.05, 0, 0.04, 0.11, 8, 0.03);
    b.world();
    top.push([x, y + H + 0.16, z]);
    holds.push(g.physics.staticBox(x, y + 1.5, z, 0.1, 1.5, 0.1));
  });
  top.push([end.x, g.world.heightAt(end.x, end.z) + end.up, end.z]);
  for (let i = 1; i < top.length; i++) {
    const [a, c] = [top[i - 1], top[i]],
      l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1,
      ox = ((c[2] - a[2]) / l) * 0.34,
      oz = (-(c[0] - a[0]) / l) * 0.34;
    for (const s of [-1, 1]) seg.push(a[0] + ox * s, a[1], a[2] + oz * s, c[0] + ox * s, c[1], c[2] + oz * s, 0.45);
  }
  const o = new THREE.Group(),
    wood = new THREE.Mesh(toGeometry(b.take()!), townStuff(g)),
    wm = wireMaterial(),
    wire = new THREE.Mesh(wireMesh(seg), wm);
  wood.castShadow = wood.receiveShadow = true;
  o.add(wood, wire);
  g.scene.add(o);
  g.engine.adopt(o);
  wire.onBeforeRender = (r, _s, c) => {
    const u = wm.userData.px as { value: number } | undefined;
    if (u) u.value = (2 * Math.tan(((c as THREE.PerspectiveCamera).fov * Math.PI) / 360)) / r.domElement.height;
  };
  return () => {
    o.removeFromParent();
    wood.geometry.dispose();
    wire.geometry.dispose();
    wm.dispose();
    for (const c of holds) g.physics.world.removeCollider(c, false);
  };
}
