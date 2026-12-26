/** Round felt tents at the nine spots of the open map (OpenStreetMap: building=ger). Their colours and doors are made up, their places are not. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import type { AmirJson } from './data';
const R = 2.65;
const lathe = (p: number[], c: number) => {
  const q: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i += 2) q.push(new THREE.Vector2(p[i], p[i + 1]));
  return tint(new THREE.LatheGeometry(q, 40), c);
};
const tint = (q: THREE.BufferGeometry, c: number) => {
  const g = q.toNonIndexed(),
    k = new THREE.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
function tent() {
  const L = [
      lathe([R + 0.32, -1.3, R + 0.3, 0.1, R + 0.05, 0.14, 0.01, 0.14], 0x8c8272),
      lathe([R - 0.03, 0.12, R + 0.02, 0.8, R + 0.06, 1.5, R + 0.1, 1.56, R - 0.35, 1.98, 1.75, 2.42, 0.95, 2.8, 0.55, 2.94], 0xd9d3c2),
      lathe([0.62, 2.9, 0.6, 3.02, 0.35, 3.1, 0.001, 3.13], 0x6d6353),
      lathe([R + 0.07, 1.36, R + 0.095, 1.4, R + 0.1, 1.55, R + 0.12, 1.6], 0x9a3f2c),
    ],
    put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z));
  // ropes over the roof
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26,
      A = new THREE.Vector3(Math.sin(a) * (R + 0.13), 1.6, Math.cos(a) * (R + 0.13)),
      B = new THREE.Vector3(Math.sin(a) * 0.6, 2.97, Math.cos(a) * 0.6),
      M = A.clone().lerp(B, 0.5);
    M.y += 0.08;
    L.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A.clone().setY(0.2), A, M, B]), 14, 0.014, 5), 0x4d4335));
  }
  L.push(
    tint(put(new THREE.BoxGeometry(0.98, 1.6, 0.16), 0, 0.92, R + 0.02), 0x2f6f8f),
    tint(put(new THREE.BoxGeometry(1.16, 0.12, 0.24), 0, 1.76, R + 0.03), 0x6a4a2c),
    tint(put(new THREE.BoxGeometry(0.1, 1.66, 0.22), -0.54, 0.93, R + 0.03), 0x6a4a2c),
    tint(put(new THREE.BoxGeometry(0.1, 1.66, 0.22), 0.54, 0.93, R + 0.03), 0x6a4a2c),
    tint(put(new THREE.BoxGeometry(0.025, 1.5, 0.02), 0, 0.92, R + 0.105), 0x1d4457),
    tint(put(new THREE.BoxGeometry(1.3, 0.14, 0.5), 0, 0.02, R + 0.38), 0x8c8272),
  );
  const g = mergeGeometries(L)!;
  g.computeBoundingSphere();
  return g;
}
export function camp(g: Game, J: AmirJson, van: { x: number; z: number }) {
  const w = g.world,
    at = J.points.filter((p) => p.k === 'yurt');
  const m = new THREE.InstancedMesh(
    tent(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, name: 'felt', userData: { snow: true } }),
    at.length,
  );
  m.name = 'yurts';
  m.castShadow = m.receiveShadow = true;
  const o = new THREE.Object3D(),
    shade = new THREE.Color();
  at.forEach((p, i) => {
    const s = i * 12.9898,
      y = w.heightAt(p.x, p.z),
      yaw = Math.atan2(van.x - p.x, van.z - p.z) + 0.3 * Math.sin(s);
    o.position.set(p.x, y, p.z);
    o.rotation.y = yaw;
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, shade.setRGB(0.95 + 0.05 * Math.sin(s), 0.93 + 0.05 * Math.sin(s * 1.3), 0.9 + 0.06 * Math.sin(s * 2.1)));
    for (const t of [0, Math.PI / 4]) g.physics.stream(p.x, p.z, 3.2, () => g.physics.boxDesc(p.x, y + 1.2, p.z, 1.95, 1.5, 1.95, yaw + t));
  });
  m.computeBoundingSphere();
  return m;
}
