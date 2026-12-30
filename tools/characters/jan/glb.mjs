// Packs what export.py wrote: node tools/characters/jan/glb.mjs <nodeModulesDir> <out>/raw public/assets/characters [name, height, size in the game]
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url';
const [,, nm, raw, dest, name = 'jan', height, size = 1] = process.argv, need = createRequire(nm + '/x.js'), load = (m) => import(pathToFileURL(need.resolve(m)));
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), file = `${dest}/manifest.json`, manifest = JSON.parse(fs.readFileSync(file, 'utf8')), jan = {};
for (const n of [name, name + '_lod1']) {
  const doc = await io.read(`${raw}/${n}.glb`), root = doc.getRoot(); await doc.transform(F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13, quantizeColor: 8 })); await io.write(`${dest}/${n}.glb`, doc);
  const triangles = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), it = { file: `${n}.glb`, triangles, sizeKB: Math.round(fs.statSync(`${dest}/${n}.glb`).size / 1024) }; if (n === name) Object.assign(jan, it, { height: +(height ?? manifest.characters.hero.height), rigScale: +size, materials: root.listMaterials().length }); else jan.lod1 = it; console.log(n, it.triangles, 'triangles', it.sizeKB, 'KB');
}
manifest.characters[name] = jan; fs.writeFileSync(file, JSON.stringify(manifest, null, 1));
