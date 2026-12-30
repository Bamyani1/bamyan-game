// Packs what export.py wrote: node tools/characters/jan/glb.mjs <nodeModulesDir> <out>/raw public/assets/characters [name, height, size in the game]
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url';
const [,, nm, raw, dest, name = 'jan', height, size = 1] = process.argv, need = createRequire(nm + '/x.js'), load = (m) => import(pathToFileURL(need.resolve(m)));
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), file = `${dest}/manifest.json`, manifest = JSON.parse(fs.readFileSync(file, 'utf8')), jan = {};
const box = (p) => { const a = p.getAttribute('POSITION'); return [a.getMinNormalized([]), a.getMaxNormalized([])]; };
/** The half clear ends of his hair are drawn in the order of the file: from the head outwards, or a dark lock below leaves dots on the edge of the one above. `was`: its box in metres. */
function outwards(p, was) {
  const now = box(p), at = p.getAttribute('POSITION'), index = p.getIndices(), I = index.getArray(), far = new Float32Array(at.getCount()), top = was[1][1] - 0.125, q = [];
  for (let i = 0; i < far.length; i++) { at.getElement(i, q); const [x, y, z] = q.map((v, k) => was[0][k] + (v - now[0][k]) / (now[1][k] - now[0][k]) * (was[1][k] - was[0][k])); far[i] = Math.hypot(x, Math.max(0, y - top), z + 0.004); }
  const key = (t) => far[I[t * 3]] + far[I[t * 3 + 1]] + far[I[t * 3 + 2]], K = Float32Array.from({ length: I.length / 3 }, (_, t) => key(t)), order = Uint32Array.from(K.keys()).sort((a, b) => K[a] - K[b]), out = new I.constructor(I.length);
  order.forEach((t, i) => out.set(I.subarray(t * 3, t * 3 + 3), i * 3)); index.setArray(out);
}
for (const n of [name, name + '_lod1']) {
  const doc = await io.read(`${raw}/${n}.glb`), root = doc.getRoot(), hair = root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMaterial()?.getName() === 'jan_hair').map((p) => [p, box(p)]); await doc.transform(F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13, quantizeColor: 8 })); for (const [p, was] of hair) outwards(p, was); await io.write(`${dest}/${n}.glb`, doc);
  const triangles = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), it = { file: `${n}.glb`, triangles, sizeKB: Math.round(fs.statSync(`${dest}/${n}.glb`).size / 1024) }; if (n === name) Object.assign(jan, it, { height: +(height ?? manifest.characters.hero.height), rigScale: +size, materials: root.listMaterials().length }); else jan.lod1 = it; console.log(n, it.triangles, 'triangles', it.sizeKB, 'KB');
}
manifest.characters[name] = jan; fs.writeFileSync(file, JSON.stringify(manifest, null, 1));
