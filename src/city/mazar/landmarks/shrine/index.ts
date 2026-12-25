/** The Blue Shrine of Mazar-e Sharif: buildings, court and garden. Holy ground: no weapon is drawn here and nobody fights (HOLY). Built beside the game by shrine.worker.ts, each block in four levels that take over from each other dot by dot. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types'; import { G, groups, RAPIER } from '../../../../core/physics';
import { shared, tileMaterial, type Range } from './material'; import type { Lod } from './mesh'; import { BENCH, lay, MID, PIGEONS, rise, toOwn, toWorld, YAW } from './plan'; import { BLOCKS, type Block } from './shape'; import { Pigeons } from './pigeons'; import type { Ask, Built } from './shrine.worker';
/** Metres from the eye up to which a level is drawn, and from which distance to a block it is asked for. */
const REACH = [34, 120, 560], ASK = [130, 420], FAR = 9000;
interface Part { b: Block; box: THREE.Box3; at: (THREE.Mesh | null | 'asked')[] }
/** Which squares of a mesh are at a distance where it is drawn (1), or only close enough to throw a shadow (2). */
interface Seen { box: Float32Array; on: Uint8Array; row: Map<number, number>; lod: Lod }
export function create(g: Game): System {
  const group = new THREE.Group(), w = new Worker(new URL('./shrine.worker.ts', import.meta.url), { type: 'module' }), open = new Map<number, [(r: never) => void, (e: Error) => void]>(); let n = 0; w.onmessage = (e: MessageEvent<{ id: number; r: never; err?: string }>) => { const c = open.get(e.data.id)!; open.delete(e.data.id); if (e.data.err) c[1](new Error(e.data.err)); else c[0](e.data.r); };
  const ask = <T>(q: Omit<Extract<Ask, { job: 'build' }>, 'id'> | { job: 'sheet' }) => new Promise<T>((ok, no) => { const id = ++n; open.set(id, [ok as (r: never) => void, no]); w.postMessage({ id, ...q }); });
  const ranges: Range[] = [0, 1, 2, 3].map(() => ({ lo: { value: 0 }, hi: { value: FAR } })), parts: Part[] = BLOCKS.map((b) => ({ b, box: new THREE.Box3(), at: [null, null, null, null] })), ready: { p: Part; lod: Lod; m: THREE.Mesh }[] = [], eye = new THREE.Vector3(); let birds: Pigeons | null = null; /** where pigeons sit on the front: u, height, v */ const LEDGE = Array.from({ length: 60 }, (_, i) => (i < 22 ? [-6.6 + i * 0.6, 16.87, 29.2] : i < 34 ? [-12.6 + (i - 22) * 0.45, 13.67, 28.46] : i < 46 ? [7.1 + (i - 34) * 0.45, 13.67, 28.46] : [-12 + (i - 46) * 1.6, 10.26, 59.36])).filter((_, i) => (i * 7) % 10 < 7); let mats: THREE.MeshStandardMaterial[] = [];
  /* the third level throws the shadows for all: its far sides do, so it needs no room to what it stands for */
  group.name = 'mazarShrine'; group.position.set(MID.x, MID.y, MID.z); group.rotation.y = YAW; group.updateMatrixWorld(true);
  const seen = new Map<THREE.Mesh, Seen>();
  /** low: fences and bushes, whose shadows only matter close by */ const mesh = (d: Built, lod: Lod, low: boolean) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); e.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3)); e.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); e.setAttribute('k', new THREE.BufferAttribute(d.k, 4, true)); e.setIndex(new THREE.BufferAttribute(d.idx, 1)); e.boundingBox = new THREE.Box3(new THREE.Vector3(...d.box.slice(0, 3)), new THREE.Vector3(...d.box.slice(3))); e.boundingSphere = e.boundingBox.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(e, mats[lod]); m.receiveShadow = true; m.matrixAutoUpdate = false; if (lod === 2) m.castShadow = true;
    const P = d.parts, B = P.box, q = new THREE.Box3(), s: Seen = { box: B, on: new Uint8Array(P.key.length), row: new Map(Array.from(P.key, (k, i) => [k, i])), lod }; for (let i = 0; i < B.length; i += 6) { q.min.fromArray(B, i); q.max.fromArray(B, i + 3); q.applyMatrix4(group.matrixWorld); q.min.toArray(B, i); q.max.toArray(B, i + 3); } e.userData.parts = P; seen.set(m, s); g.engine.view.divide(m, (key, _, pass) => { const v = s.on[s.row.get(key)!]; return pass < 0 ? v === 1 : v > 0 && !(low && pass > 0); }, lod === 2); return m; };
  const get = async (p: Part, lod: Lod) => { p.at[lod] = 'asked'; const d = await ask<Built>({ job: 'build', block: p.b, lod }), m = mesh(d, lod, p.b === 'court' || p.b === 'garden'); m.name = `shrine ${p.b} ${lod}`; if (lod === 3) p.box.copy(m.geometry.boundingBox!); return { d, m }; };
  const put = (p: Part, lod: Lod, m: THREE.Mesh) => { p.at[lod] = m; group.add(m); m.updateMatrixWorld(true); };
  let took = 0; const solid = (d: Built) => { const t0 = performance.now(); const q = d.pos.slice(), v = new THREE.Vector3(); for (let i = 0; i < q.length; i += 3) { v.fromArray(q, i).applyMatrix4(group.matrixWorld).toArray(q, i); } g.physics.world.createCollider(RAPIER.ColliderDesc.trimesh(q, d.idx).setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff))); took += performance.now() - t0; };
  return {
    name: 'mazarShrine',
    async init() {
      const s = await ask<{ image: ImageBitmap; mean: Float32Array }>({ job: 'sheet' }), sh = shared(s.image, s.mean); mats = ranges.map((r) => { const m = tileMaterial(sh, r); g.engine.adoptMaterial(m); return m; });
      await Promise.all(parts.flatMap((p) => ([3, 2] as Lod[]).map(async (lod) => { const { d, m } = await get(p, lod); if (lod === 2) solid(p.b === 'court' || p.b === 'garden' ? await ask<Built>({ job: 'build', block: p.b, lod, solid: true }) : d); put(p, lod, m); }))); g.scene.add(group); birds = new Pigeons(g, LEDGE); g.scene.add(birds.mesh);
      g.world.floors.push((x, z, y) => { const [u, v] = toOwn(x, z), r = rise(u, v); if (r === null) return null; const h = MID.y + lay(u, v) + r; return h <= y + 1 ? h : null; }); const at = (name: string, u: number, v: number, yaw: number) => { const [x, z] = toWorld(u, v); g.world.setAnchor(name, x, z, yaw + YAW, MID.y + lay(u, v) + (rise(u, v) ?? 0)); };
      for (const [name, u, v, yaw] of [['shrine_front', 0, 40, Math.PI], ['shrine_south_gate', -1.3, 66, Math.PI], ['shrine_north_gate', 0, -72, 0], ['shrine_east_gate', 72, -16, -Math.PI / 2]] as const) { at(name, u, v, yaw); }
      at('shrine_bench', BENCH.u, BENCH.v, Math.PI); at('shrine_pigeons', PIGEONS.u, PIGEONS.v + PIGEONS.r, Math.PI);
      if (g.q.has('qa')) (window as unknown as { __shrine: unknown }).__shrine = { group, parts, ranges, seen, took };
    },
    update() {
      birds?.update();
      eye.copy(g.camera.position); group.worldToLocal(eye); const r = ready.shift(); if (r) put(r.p, r.lod, r.m);
      let own = [true, true]; for (const p of parts) { const d = p.box.distanceToPoint(eye); for (const lod of [0, 1] as Lod[]) { if (!p.at[lod] && d < ASK[lod]) get(p, lod).then(({ m }) => ready.push({ p, lod, m }), (e) => console.error('shrine', e)); if (d < REACH[lod] && !(p.at[lod] instanceof THREE.Mesh)) own[lod] = false; } }
      const a = own[0] ? REACH[0] : 0, b = own[1] ? REACH[1] : a; ranges[0].hi.value = ranges[1].lo.value = a; ranges[1].hi.value = ranges[2].lo.value = b; ranges[2].hi.value = ranges[3].lo.value = REACH[2];
      const lo = [0, a, b, REACH[2]], hi = [a, b, REACH[2], FAR], c = g.camera.position; for (const [m, s] of seen) { if (!m.parent) continue; const B = s.box; let any = false; for (let i = 0, e = 0; i < s.on.length; i++, e += 6) { const near = Math.hypot(Math.max(B[e] - c.x, 0, c.x - B[e + 3]), Math.max(B[e + 1] - c.y, 0, c.y - B[e + 4]), Math.max(B[e + 2] - c.z, 0, c.z - B[e + 5])), far = Math.hypot(Math.max(c.x - B[e], B[e + 3] - c.x), Math.max(c.y - B[e + 1], B[e + 4] - c.y), Math.max(c.z - B[e + 2], B[e + 5] - c.z)); s.on[i] = near < hi[s.lod] && far > lo[s.lod] * 0.88 ? 1 : s.lod === 2 && near < 230 ? 2 : 0; if (s.on[i]) any = true; } m.visible = any; }
    },
  };
}
