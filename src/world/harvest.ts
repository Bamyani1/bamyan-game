import * as THREE from 'three';
import type { Game } from '../core/types';
import { RAPIER, G, groups } from '../core/physics';
import { KIND, plots } from './terrain';
/** The wheat harvest seen from far: sheaves leaning together in rows over the cut fields, and here and there a big straw stack. Plants near the camera (nature.ts) reach only 46 m. */
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const FAR = 420, NEAR = 85, MOVE = 20, MAX = 900;
class Shape { p: number[] = []; c: number[] = [];
  /** Rings of a turned body: [height, radius, shade]. dx, dz lean its top. */
  turn(x: number, z: number, rings: [number, number, number][], n: number, dx: number, dz: number, rough: number, col: THREE.Color) {
    const at = (k: number, i: number) => { const [y, r, l] = rings[k], a = (i / n) * 6.2832, q = r * (1 + (hash(i % n, k + x * 9 + z * 5) - 0.5) * rough), t = y / rings[rings.length - 1][0]; return { v: [x + dx * t + Math.cos(a) * q, y, z + dz * t + Math.sin(a) * q], l: l * (0.88 + 0.24 * hash(i % n + 3, k + z * 7)) }; };
    const put = (a: { v: number[]; l: number }) => { this.p.push(...a.v); this.c.push(col.r * a.l, col.g * a.l, col.b * a.l); };
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i), d = at(k + 1, i + 1); for (const q of [a, c, b]) put(q); if (rings[k + 1][1] > 0) for (const q of [b, c, d]) put(q); } return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; } }
const straw = new THREE.Color(0xc9ab6a), old = new THREE.Color(0xb99d63);
/** Five sheaves against each other, bound at the waist, ears up. */
function stook() { const s = new Shape(); for (let i = 0; i < 5; i++) { const a = i * 1.257, x = Math.cos(a) * 0.36, z = Math.sin(a) * 0.36; s.turn(x, z, [[0, 0.17, 0.62], [0.52, 0.1, 0.9], [0.92, 0.2, 1.12], [1, 0, 1]], 6, -x * 0.62, -z * 0.62, 0.35, straw); } return s.geo(); }
const stookFar = () => new Shape().turn(0, 0, [[0, 0.5, 0.7], [0.9, 0.3, 1.08], [1, 0, 1.05]], 5, 0, 0, 0.2, straw).geo();
/** A straw stack as high as a man can throw: steep sides, round top. */
const rick = () => new Shape().turn(0, 0, [[0, 1.5, 0.66], [0.5, 1.72, 0.86], [1.2, 1.62, 0.98], [1.8, 1.15, 1.06], [2.15, 0.55, 1.1], [2.3, 0, 1.1]], 12, 0, 0, 0.16, old).geo();
/** free: may something stand here (roads, water, bridges, story places)? */
export function harvest(g: Game, root: THREE.Object3D, free: (x: number, z: number, side: number) => boolean) {
  const w = g.world, n = plots.n, spots: number[] = [], stacks: number[] = [], seen = new Set<string>(), farms = new Set<number>();
  for (let o = 0; o < plots.kind.length; o++) { if (plots.kind[o] !== KIND.stubble) continue; const x = (o % n) * 2 - plots.half, z = ((o / n) | 0) * 2 - plots.half, a = (plots.dir[o] / 255) * Math.PI, c = Math.cos(a), s = Math.sin(a), u = (z * c - x * s) / 9.2, v = (x * c + z * s) / 7, U = Math.round(u), V = Math.round(v);
    if (Math.abs(u - U) * 9.2 > 1.45 || Math.abs(v - V) * 7 > 1.45) continue; const key = `${U},${V},${plots.dir[o]}`; if (seen.has(key)) continue; seen.add(key); const q = hash(U, V), across = U * 9.2 + (q - 0.5) * 1.2, along = V * 7 + (hash(V, U) - 0.5) * 2.6, X = along * c - across * s, Z = along * s + across * c;
    if (q < 0.12 || plots.kind[plots.at(X, Z)] !== KIND.stubble || w.plotEdgeAt(X, Z) < 2.5 || w.urbanAt(X, Z) > 0.6 || Math.hypot(X + 1649, Z + 583) < 38) continue; const k = Math.floor(X / 90 + 64) * 128 + Math.floor(Z / 90 + 64);
    if (!farms.has(k) && w.plotEdgeAt(X, Z) > 3.6 && free(X, Z, 5)) { farms.add(k); if (hash(k, 5) < 0.6) { stacks.push(X, w.heightAt(X, Z) - 0.12, Z, 0.8 + hash(k, 6) * 0.45, q * 6.28); const h = stacks[stacks.length - 4], r = 1.55 * stacks[stacks.length - 2]; g.physics.stream(X, Z, 2, () => RAPIER.ColliderDesc.cylinder(1, r).setTranslation(X, h + 1, Z).setCollisionGroups(groups(G.STATIC, 0xffff))); continue; } }
    if (free(X, Z, 1.5)) spots.push(X, w.heightAt(X, Z) - 0.03, Z, 0.85 + hash(U + 7, V) * 0.35, q * 6.28); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.8, side: THREE.DoubleSide }); mat.userData.snow = true; g.engine.adoptMaterial(mat);
  const mesh = (geo: THREE.BufferGeometry, max: number, shadow: boolean) => { const m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.name = 'harvest'; root.add(m); return m; };
  const close = mesh(stook(), 220, true), far = mesh(stookFar(), MAX, false), big = mesh(rick(), 160, true), o = new THREE.Object3D(), last = new THREE.Vector3(1e9, 0, 0); if (g.q.has('qa')) console.info(`harvest ${spots.length / 5} sheaves, ${stacks.length / 5} stacks`);
  const put = (m: THREE.InstancedMesh, a: number[], i: number) => { if (m.count >= m.instanceMatrix.count) return; o.position.set(a[i], a[i + 1], a[i + 2]); o.scale.setScalar(a[i + 3]); o.rotation.y = a[i + 4]; o.updateMatrix(); o.matrix.toArray(m.instanceMatrix.array, m.count * 16); m.count++; };
  return () => { const s = g.engine.uniforms.gSeason.value as THREE.Vector4, on = s.y < 0.35 && s.z < 0.5; close.visible = far.visible = big.visible = on; const P = g.camera.position; if (!on || Math.hypot(P.x - last.x, P.z - last.z) < MOVE) return; last.copy(P); close.count = far.count = big.count = 0;
    for (let i = 0; i < spots.length; i += 5) { const d = Math.hypot(spots[i] - P.x, spots[i + 2] - P.z); if (d < FAR) put(d < NEAR ? close : far, spots, i); } for (let i = 0; i < stacks.length; i += 5) if (Math.hypot(stacks[i] - P.x, stacks[i + 2] - P.z) < FAR * 2) put(big, stacks, i);
    for (const m of [close, far, big]) m.instanceMatrix.needsUpdate = true; };
}
