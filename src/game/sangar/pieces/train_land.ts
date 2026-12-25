import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, RAPIER, groups } from '../../../core/physics';
import type { Game } from '../../../core/types';
import { mats } from '../../life/things';
import { RAIL } from './train_look';
/** The plain that moves past the train: pieces of 64 m that are taken away behind and laid down again in front. What stands on a piece depends only on where on the line it is, so the same place always looks the same. */
const LONG = 64, COUNT = 16, BEHIND = 6, SIDE = 190, ROUND = 4 /* pieces until the ground looks the same again */, SLEEPER = 0.64, POLE = -9;
const { sin, cos, floor, abs, max, min, PI } = Math, dice = (n: number) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); }, mod = (a: number, n: number) => ((a % n) + n) % n;
/** Soft noise that repeats along the line after ROUND pieces. */
const soft = (x: number, z: number, cell: number) => { const n = (LONG * ROUND) / cell, X = x / cell, Z = z / cell, i = floor(X), j = floor(Z), u = X - i, v = Z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p: number, r: number) => dice(p * 57.3 + mod(r, n) * 13.7 + cell); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
/** Height of the plain beside the line, flat near it. */
const rise = (x: number, z: number) => { const far = min(1, max(0, (abs(x) - 14) / 60)); return far * (soft(x, z, 64) * 3.4 + soft(x, z, 32) * 0.9 - 1.6); };
interface Piece { root: THREE.Group; n: number; ground: THREE.Mesh; things: THREE.InstancedMesh[] }

export class Land {
  root = new THREE.Group(); private pieces: Piece[] = []; private col: RAPIER.Collider[] = []; /** real things on the line: at which metre they stand */ private set = new Map<THREE.Object3D, number>(); private grounds: THREE.BufferGeometry[] = []; private lists: THREE.Matrix4[][][] = []; private tint!: THREE.Color[]; private own: { dispose(): void }[] = [];
  private constructor(private g: Game, private x: number, private y: number) { this.root.name = 'land'; }
  static async make(g: Game, x: number, y: number) {
    const l = new Land(g, x, y), A = g.assets, [soil, stones, bush, bush2, rock] = await Promise.all([A.pbr('dry_dirt', { vertexColors: true, color: 0xffffff }), A.pbr('gravel', { color: 0xc4b8a8 }), A.model('nature/shrub_2.glb'), A.model('nature/shrub_3.glb'), A.model('nature/rock_3.glb')]);
    const one = (m: Awaited<ReturnType<typeof A.model>>) => { let r: THREE.Mesh | null = null; m?.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) r ??= o as THREE.Mesh; }); return r as THREE.Mesh | null; };
    l.build(soil, stones, [one(bush), one(bush2), one(rock)].filter((m) => !!m)); l.solid(); return l;
  }
  private build(soil: THREE.Material, stones: THREE.Material, models: THREE.Mesh[]) {
    const M = mats(), wood = M.wood, iron = M.iron, bed = bedGeo(), ties = tieGeo(), pole = poleGeo(), wire = wireGeo(); for (let k = 0; k < ROUND; k++) this.grounds.push(groundGeo(k)); this.own.push(bed, ties, pole, wire, ...this.grounds, soil, stones);
    const COUNTS = [54, 44, 7]; for (let v = 0; v < 5; v++) this.lists.push(models.map((_, m) => scatter(v, m, COUNTS[m])));
    for (let i = 0; i < COUNT; i++) {
      const root = new THREE.Group(), mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; root.add(o); return o; }, ground = mesh(this.grounds[0], soil); mesh(bed, stones); mesh(ties, wood); mesh(pole, wood, true); mesh(wire, M.dark);
      const things = models.map((m, k) => { const o = new THREE.InstancedMesh(m.geometry, m.material, COUNTS[k]); o.receiveShadow = true; o.castShadow = k === 2; o.frustumCulled = false; root.add(o); return o; }); this.root.add(root); this.pieces.push({ root, n: NaN, ground, things });
    }
    /* rails look the same everywhere: they stay */ const l = LONG * COUNT, c = (COUNT / 2 - BEHIND) * LONG, rails = railGeo(l); this.own.push(rails); for (const s of [-1, 1]) { const o = new THREE.Mesh(rails, M.steel); o.position.set(this.x + s * 0.76, this.y, c); o.receiveShadow = true; o.name = 'rail'; this.root.add(o); }
    const wide = new THREE.PlaneGeometry(9000, 9000).rotateX(-PI / 2), U = wide.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 300, U.getY(i) * 300); const far = new THREE.Mesh(wide, new THREE.MeshStandardMaterial({ color: 0xa08b6c, roughness: 1 })); far.position.set(this.x, this.y - 1.75, c); far.receiveShadow = true; far.name = 'plain'; this.root.add(far); this.own.push(wide, far.material); this.hills();
  }
  /** Bare mountains along the horizon, too far off to move. */
  private hills() {
    const p: number[] = [], ix: number[] = [], c: number[] = [], N = 220; for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * PI, h = 60 + 250 * (0.5 + 0.5 * sin(a * 3 + 1)) * (0.45 + 0.55 * abs(sin(a * 11 + 2) * 0.6 + sin(a * 23) * 0.3 + sin(a * 47 + 1) * 0.18)); for (const [r, y, k] of [[3600, -8, 1], [3900, h * 0.42, 0.93], [4300, h, 0.86]]) { p.push(sin(a) * r, y + (k < 1 ? 14 * sin(a * 90 + k * 40) : 0), cos(a) * r); c.push(0.6 * k, 0.52 * k, 0.43 * k); } if (i < N) { const b = i * 3; for (const j of [0, 1]) ix.push(b + j, b + j + 1, b + j + 3, b + j + 1, b + j + 4, b + j + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); o.position.set(this.x, this.y, 0); o.name = 'hills'; this.root.add(o); this.own.push(g, o.material as THREE.Material);
  }
  /** Ground to fall on, drive on and shoot at. It is the same everywhere, so it need not move. */
  private solid() {
    const w = this.g.physics.world, put = (d: RAPIER.ColliderDesc) => this.col.push(w.createCollider(d.setFriction(1).setCollisionGroups(groups(G.TERRAIN, 0xffff)))); put(RAPIER.ColliderDesc.cuboid(400, 1, 700).setTranslation(this.x, this.y - 1, 0)); const pts = [-2.6, 0, -1.5, 0.24, 1.5, 0.24, 2.6, 0], v: number[] = []; for (const z of [-700, 700]) for (let i = 0; i < 8; i += 2) v.push(pts[i], pts[i + 1], z); const d = RAPIER.ColliderDesc.convexHull(new Float32Array(v)); if (d) put(d.setTranslation(this.x, this.y, 0));
  }
  /** A real thing on the line: where along it, and how far to the left. */ put(o: THREE.Object3D, along: number, x = 0) { this.set.set(o, along); o.position.x = this.x + x; o.position.y = this.y; this.root.add(o); return () => { this.set.delete(o); o.removeFromParent(); }; }
  /** `s`: metres along the line at the world's `z`; `k`: 0..1 how fast. */
  draw(s: number, z: number, k: number) {
    const first = floor(s / LONG) - BEHIND; for (let i = 0; i < COUNT; i++) { const n = first + i, p = this.pieces[mod(n, COUNT)]; p.root.position.set(this.x, this.y, z + n * LONG - s); if (p.n === n) continue; p.n = n; p.ground.geometry = this.grounds[mod(n, ROUND)]; const v = floor(dice(n * 1.37 + 5) * this.lists.length); p.things.forEach((o, m) => { this.lists[v][m].forEach((q, j) => o.setMatrixAt(j, q)); o.instanceMatrix.needsUpdate = true; }); }
    for (const [o, at] of this.set) { o.position.z = z + at - s; o.visible = abs(at - s) < 900; } this.root.rotation.z = 0; void k;
  }
  end() { for (const c of this.col) this.g.physics.world.removeCollider(c, false); for (const o of this.own) o.dispose(); for (const p of this.pieces) for (const t of p.things) t.dispose(); this.root.removeFromParent(); this.set.clear(); }
}

function groundGeo(k: number) {
  const X = [-SIDE, -140, -100, -72, -52, -38, -28, -20, -14, -9, -5.5, -2.7, 2.7, 5.5, 9, 14, 20, 28, 38, 52, 72, 100, 140, SIDE], m = 24, p: number[] = [], uv: number[] = [], c: number[] = [], nn: number[] = [], ix: number[] = [], w = X.length, q = new THREE.Vector3();
  for (let j = 0; j <= m; j++) for (const x of X) { const l = (j / m) * LONG, z = l + k * LONG, h = (a: number, b: number) => rise(a, b) - 1.6 * max(0, (abs(a) - 120) / 70) ** 2; p.push(x, h(x, z), l); q.set(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)).normalize(); nn.push(q.x, q.y, q.z); uv.push(x / 4.267, z / 4.267); const a = 0.72 + 0.3 * soft(x, z, 32) + 0.16 * soft(x, z, 8), track = abs(abs(x) - 5.5) < 1 ? 0.06 : 0; c.push(a * 1.02 + track, a * 0.93 + track, a * 0.8 + track); }
  for (let j = 0; j < m; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
/** Where bushes and stones lie on one of the five patterns. */
function scatter(v: number, m: number, n: number) {
  return Array.from({ length: n }, (_, i) => { const r = (k: number) => dice(v * 91.7 + m * 37.1 + i * 7.3 + k * 1.9), side = r(1) < 0.5 ? -1 : 1, near = i < n * 0.4, x = side * (m === 2 ? 5 + r(2) * 40 : near ? 3.2 + r(2) * 9 : 12 + r(2) ** 1.6 * 70), z = r(3) * LONG, s = m === 2 ? 0.25 + r(4) ** 3 * 0.9 : 0.55 + r(4) * 0.8; return new THREE.Matrix4().compose(new THREE.Vector3(x, abs(x) < 14 ? -0.02 : rise(x, z) - 0.06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r(5) * 6.28, 0)), new THREE.Vector3(s, s * (0.8 + r(6) * 0.4), s)); });
}
/** The bed of broken stone under the sleepers. */
function bedGeo() { const X = [-2.7, -1.55, -0.6, 0.6, 1.55, 2.7], Y = [-0.03, 0.24, 0.2, 0.2, 0.24, -0.03], m = 64, p: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i < 6; i++) { const z = (j / m) * LONG, e = j % m; p.push(X[i] + (i % 5 ? 0 : (dice(e * 3 + i) - 0.5) * 0.35), Y[i] + (i % 5 ? (dice(e * 7 + i) - 0.5) * 0.04 : 0), z); uv.push((X[i] * 1.05) / 1.6, z / 1.6); } for (let j = 0; j < m; j++) for (let i = 0; i < 5; i++) { const a = j * 6 + i; ix.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
function tieGeo() { const n = LONG / SLEEPER, a: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const z = (i + 0.5) * SLEEPER; a.push(new THREE.BoxGeometry(2.5 + dice(i) * 0.08, 0.14, 0.24).rotateY((dice(i + 9) - 0.5) * 0.03).translate((dice(i + 4) - 0.5) * 0.06, 0.2, z)); for (const s of [-0.76, 0.76]) a.push(new THREE.BoxGeometry(0.3, 0.03, 0.16).translate(s, 0.28, z)); } return mergeGeometries(a)!; }
/** Head, web and foot of a rail. */
function railGeo(l: number) { return mergeGeometries([new THREE.BoxGeometry(0.068, 0.04, l).translate(0, RAIL - 0.02, 0), new THREE.BoxGeometry(0.02, 0.08, l).translate(0, RAIL - 0.08, 0), new THREE.BoxGeometry(0.13, 0.02, l).translate(0, RAIL - 0.125, 0)])!; }
function poleGeo() { return mergeGeometries([new THREE.CylinderGeometry(0.085, 0.12, 7.4, 9).translate(POLE, 3.5, 32), new THREE.BoxGeometry(1.5, 0.09, 0.08).translate(POLE, 6.7, 32), new THREE.BoxGeometry(1.1, 0.09, 0.08).translate(POLE, 6.25, 32), ...[-0.65, -0.3, 0.3, 0.65].map((x) => new THREE.CylinderGeometry(0.03, 0.04, 0.13, 7).translate(POLE + x, 6.81, 32))])!; }
/** Four wires from pole to pole, hanging through in the middle. */
function wireGeo() { const a: THREE.BufferGeometry[] = [], n = 16; for (const x of [-0.65, -0.3, 0.3, 0.65]) { const p: number[] = [], uv: number[] = [], no: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, y = 6.86 - 4 * t * (1 - t) * 0.75, z = 32 + t * LONG; for (const [dx, dy] of [[0, 0.011], [0.01, -0.006], [-0.01, -0.006]]) { p.push(POLE + x + dx, y + dy, z); uv.push(0, 0); no.push(dx * 60, dy * 60, 0); } if (i < n) for (let k = 0; k < 3; k++) { const b = i * 3 + k, c = i * 3 + ((k + 1) % 3); ix.push(b, b + 3, c, c, b + 3, c + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); a.push(g); } return mergeGeometries(a)!; }
