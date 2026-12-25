/** Railway track and power lines of a small map, from the keys "rails" and "power" of its valley.json. The track has the measures of the train (game/sangar/pieces/train_look.ts): head of the rail 0.42 m over the ground of the bank, rails 0.76 m from the middle. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../core/types'; import { G, groups, RAPIER } from '../core/physics';
import { std } from '../game/life/things'; import { wireMaterial, wireMesh } from './town/material';
export const RAIL = 0.42, GAUGE = 1.52;
/** Metres of a stretch that is drawn or left out as one, between two sleepers, and how far off sleepers, track and towers are drawn. */
const LONG = 80, TIE = 0.64, TIES = 300, FAR = 1500, TOWERS = 4000;
const dice = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** A point of the track: place, direction in the plane, metres from its start. */
interface At { x: number; y: number; z: number; dx: number; dz: number; s: number }
export class Track {
  readonly long: number; private at: number[] = [0];
  constructor(readonly p: number[]) { for (let q = 3; q < p.length; q += 3) this.at.push(this.at[q / 3 - 1] + Math.hypot(p[q] - p[q - 3], p[q + 2] - p[q - 1])); this.long = this.at[this.at.length - 1]; }
  /** The middle of the track after `s` metres. */
  point(s: number): At {
    const { p, at } = this, n = at.length; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at[m] <= s) a = m; else b = m; } const t = (s - at[a]) / (at[a + 1] - at[a]), dir = (q: number) => { const i = Math.max(0, q - 1) * 3, k = Math.min(n - 1, q + 1) * 3, l = Math.hypot(p[k] - p[i], p[k + 2] - p[i + 2]); return [(p[k] - p[i]) / l, (p[k + 2] - p[i + 2]) / l]; };
    const [ax, az] = dir(a), [bx, bz] = dir(a + 1), dx = ax + (bx - ax) * t, dz = az + (bz - az) * t, l = Math.hypot(dx, dz), v = (e: number) => p[a * 3 + e] + (p[a * 3 + 3 + e] - p[a * 3 + e]) * t; return { x: v(0), y: v(1), z: v(2), dx: dx / l, dz: dz / l, s };
  }
}
/** An outline (across, up) drawn along the track, with a flat face for each of its edges. */
function sweep(L: At[], O: THREE.Vector3, shape: [number, number][], uvm: number, rough = 0) {
  const p: number[] = [], uv: number[] = [], ix: number[] = []; let u = 0;
  for (let e = 0; e < shape.length - 1; e++) { const w = Math.hypot(shape[e + 1][0] - shape[e][0], shape[e + 1][1] - shape[e][1]); L.forEach((a, q) => { for (const k of [e, e + 1]) { const [c, h] = shape[k], j = rough && k && k < shape.length - 1 ? (dice(a.s * 3.1 + k) - 0.5) * rough : 0; p.push(a.x - a.dz * c - O.x, a.y + h + j - O.y, a.z + a.dx * c - O.z); uv.push((u + (k - e) * w) / uvm, a.s / uvm); } if (q) { const o = p.length / 3 - 4; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }); u += w; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Left to right, so that the faces look up. */ const BED: [number, number][] = [[3.2, -0.42], [2.7, -0.03], [1.55, 0.24], [0.6, 0.2], [-0.6, 0.2], [-1.55, 0.24], [-2.7, -0.03], [-3.2, -0.42]], BAR: [number, number][] = [[0.068, 0.275], [0.065, 0.293], [0.012, 0.31], [0.01, 0.375], [0.036, 0.385], [0.036, RAIL], [-0.036, RAIL], [-0.036, 0.385], [-0.01, 0.375], [-0.012, 0.31], [-0.065, 0.293], [-0.068, 0.275]];
function tie() { return mergeGeometries([new THREE.BoxGeometry(2.55, 0.14, 0.24).translate(0, 0.2, 0), ...[-GAUGE / 2, GAUGE / 2].map((x) => new THREE.BoxGeometry(0.32, 0.03, 0.17).translate(x, 0.28, 0))])!; }
/** A lattice tower of 30 m for one circuit: four legs, crossed bars, three arms with hanging insulators. */
const TOP = 30, ARMS: [number, number][] = [[4.6, 21.5], [-4.6, 24], [3.8, 26.5]], DROP = 1.7, LEGS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
function tower() {
  const a: THREE.BufferGeometry[] = [], half = (y: number) => (y < 18 ? 2.7 - (y / 18) * 1.9 : 0.8 - ((y - 18) / 12) * 0.62), bar = (p: number[], q: number[], w: number) => { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), l = A.distanceTo(B), g = new THREE.BoxGeometry(w, l, w); a.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)); };
  const Y = [-0.4, 5, 9.5, 13.2, 16.2, 18.6, 21.5, 24, 26.5, TOP], C = LEGS;
  for (let e = 0; e < Y.length - 1; e++) { const y = Y[e], v = Y[e + 1], h = half(y), k = half(v); C.forEach(([x, z], i) => { const [X, Z] = C[(i + 1) % 4]; bar([x * h, y, z * h], [x * k, v, z * k], e < 5 ? 0.16 : 0.12); bar([x * h, y, z * h], [X * k, v, Z * k], 0.07); bar([X * h, y, Z * h], [x * k, v, z * k], 0.07); bar([x * k, v, z * k], [X * k, v, Z * k], 0.07); }); }
  for (const [x, y] of ARMS) { const s = Math.sign(x), h = half(y); for (const z of [1, -1]) { bar([s * h, y, z * h], [x, y, 0], 0.09); bar([s * h, y + 1.7, z * h], [x, y, 0], 0.07); } a.push(new THREE.CylinderGeometry(0.11, 0.11, DROP - 0.2, 7).translate(x, y - DROP / 2, 0)); }
  for (const [x, z] of C) a.push(new THREE.BoxGeometry(0.7, 0.9, 0.7).translate(x * 2.72, -0.15, z * 2.72)); return mergeGeometries(a)!;
}
export async function lineside(g: Game): Promise<{ update(): void; tracks: Track[] } | null> {
  const J = g.world.valley, rails = J?.rails ?? [], power = J?.power ?? []; if (!rails.length && !power.length) return null; const cam = g.camera.position, root = new THREE.Group(); root.name = 'lineside'; const show: { o: THREE.Object3D; x: number; z: number; r: number }[] = [], solid = (d: RAPIER.ColliderDesc) => g.physics.world.createCollider(d.setFriction(1).setCollisionGroups(groups(G.STATIC, 0xffff)));
  const put = (o: THREE.Object3D, x: number, z: number, r: number) => { root.add(o); show.push({ o, x, z, r }); }, tracks = rails.map((r) => new Track(r.p));
  if (tracks.length) {
    const stones = await g.assets.pbr('gravel', { color: 0xc4b8a8 }), iron = std(0x8d837a, 0.42, { metalness: 0.75 }), wood = std(0x5c5044, 0.95), one = tie(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1);
    for (const T of tracks) for (let s = 0; s < T.long - 1; s += LONG) {
      const end = Math.min(T.long - 0.01, s + LONG), n = Math.max(1, Math.round((end - s) / 5)), L = Array.from({ length: n + 1 }, (_, q) => T.point(s + ((end - s) * q) / n)), c = L[n >> 1], O = new THREE.Vector3(c.x, c.y, c.z), part = new THREE.Group(), mesh = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.receiveShadow = true; part.add(o); return o; };
      part.position.copy(O); const bed = mesh(sweep(L, O, BED, 1.6, 0.05), stones); mesh(mergeGeometries([-GAUGE / 2, GAUGE / 2].map((x) => sweep(L, O, BAR.map(([a, h]): [number, number] => [a + x, h]), 1)))!, iron); put(part, c.x, c.z, FAR);
      const ties = new THREE.InstancedMesh(one, wood, Math.round((end - s) / TIE)); for (let q = 0; q < ties.count; q++) { const a = T.point(s + (q + 0.5) * ((end - s) / ties.count)), k = a.s * 1.7; ties.setMatrixAt(q, M.compose(new THREE.Vector3(a.x - a.dz * (dice(k) - 0.5) * 0.06, a.y, a.z + a.dx * (dice(k) - 0.5) * 0.06), Q.setFromAxisAngle(UP, Math.atan2(a.dx, a.dz) + (dice(k + 9) - 0.5) * 0.03), S)); } ties.computeBoundingSphere(); ties.receiveShadow = true; put(ties, c.x, c.z, TIES);
      solid(RAPIER.ColliderDesc.trimesh(bed.geometry.attributes.position.array as Float32Array, new Uint32Array(bed.geometry.index!.array)).setTranslation(O.x, O.y, O.z));
    }
  }
  if (power.length) {
    const steel = std(0x9a9d9c, 0.6, { metalness: 0.5 }), one = tower(), wires: number[] = [];
    for (const p of power) {
      const n = p.length / 3, ends: THREE.Vector3[][] = []; for (let q = 0; q < n; q++) {
        const a = Math.max(0, q - 1) * 3, b = Math.min(n - 1, q + 1) * 3, yaw = n > 1 ? Math.atan2(p[b] - p[a], p[b + 2] - p[a + 2]) : 0, m = new THREE.Mesh(one, steel); m.position.set(p[q * 3], p[q * 3 + 1], p[q * 3 + 2]); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; m.updateMatrix(); put(m, m.position.x, m.position.z, TOWERS); ends.push(ARMS.map(([x, y]) => new THREE.Vector3(x, y - DROP, 0).applyMatrix4(m.matrix)));
        for (const [x, z] of LEGS) { const v = new THREE.Vector3(x * 2.6, 2, z * 2.6).applyMatrix4(m.matrix); solid(RAPIER.ColliderDesc.cuboid(0.35, 2.5, 0.35).setTranslation(v.x, v.y, v.z)); } if (q) ends[q].forEach((v, e) => { const u = ends[q - 1][e]; wires.push(u.x, u.y, u.z, v.x, v.y, v.z, (u.distanceTo(v) / 300) ** 2 * 7); });
      }
    }
    if (wires.length) { const w = new THREE.Mesh(wireMesh(wires, 24), wireMaterial(1600, 0.02)); w.renderOrder = 2; root.add(w); }
  }
  g.scene.add(root); g.engine.adopt(root); g.engine.still(root);
  return { tracks, update() { for (const { o, x, z, r } of show) o.visible = Math.hypot(x - cam.x, z - cam.z) < r; } };
}
