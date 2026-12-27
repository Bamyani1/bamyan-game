// The table of the radio repairman: five Poly Haven models (CC0) put together, few triangles, small pictures.
// node radio.mjs <folder with node_modules of @gltf-transform, meshoptimizer, sharp> <folder with one folder per model> <out.glb>
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import fs from 'fs';
const [, , nm, src, out] = process.argv,
  r = createRequire(nm + '/x.js'),
  im = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO, Document } = await im('@gltf-transform/core'),
  { ALL_EXTENSIONS, EXTTextureWebP } = await im('@gltf-transform/extensions'),
  F = await im('@gltf-transform/functions'),
  { MeshoptEncoder, MeshoptSimplifier } = await im('meshoptimizer'),
  sharp = (await im('sharp')).default;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }),
  doc = new Document(),
  root = doc.getRoot(),
  scene = doc.createScene('radio_bench'),
  T = 0.72,
  q = (x, y, z) => {
    const [a, b, c] = [x / 2, y / 2, z / 2].map((v) => [Math.sin(v), Math.cos(v)]);
    return [
      a[0] * b[1] * c[1] + a[1] * b[0] * c[0],
      a[1] * b[0] * c[1] - a[0] * b[1] * c[0],
      a[1] * b[1] * c[0] + a[0] * b[0] * c[1],
      a[1] * b[1] * c[1] - a[0] * b[0] * c[0],
    ];
  };
/* model, share of its triangles, pixels of its picture, then where it lies: x y z, turned about x y z, size */
const PUT = [
  ['small_wooden_table_01', 0.4, 512, [0, 0, 0, 0, 0, 0, 1.35]],
  ['boombox', 0.3, 512, [0.27, T, 0.02, 0, 0.35, 0, 0.78]],
  ['boombox', 0.3, 512, [-0.78, 0, 0.12, 0, 0.9, 0, 0.8]],
  ['television_02', 0.9, 256, [0.8, 0, -0.02, 0, -0.5, 0, 1]],
  ['retro_multimeter', 0.25, 256, [-0.4, T, 0.02, 0, 2.7, 0, 1]],
  ['screwdriver', 0.4, 128, [-0.12, T + 0.012, 0.14, Math.PI / 2, 0, 0.5, 1]],
  ['screwdriver', 0.4, 128, [-0.2, T + 0.012, 0.18, Math.PI / 2, 0, -0.9, 0.8]],
];
for (const [name, ratio, px, [x, y, z, a, b, c, s]] of PUT) {
  const one = await io.read(`${src}/${name}/${name}.gltf`);
  await one.transform(F.dedup(), F.weld(), F.simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.03 }));
  for (const m of one.getRoot().listMaterials()) {
    if (/glass/.test(m.getName())) m.setAlphaMode('OPAQUE').setBaseColorTexture(null).setBaseColorFactor([0.1, 0.11, 0.1, 1]);
    m.setNormalTexture(null)
      .setOcclusionTexture(null)
      .setMetallicRoughnessTexture(null)
      .setEmissiveTexture(null)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.6)
      .setDoubleSided(false);
    const t = m.getBaseColorTexture();
    t?.setImage(await sharp(t.getImage()).resize(px, px).webp({ quality: 80, effort: 6 }).toBuffer())
      .setMimeType('image/webp')
      .setURI('');
  }
  const was = new Set(root.listScenes());
  F.mergeDocuments(doc, one);
  for (const n of root.listScenes().filter((n) => !was.has(n))) {
    const g = doc
      .createNode(name)
      .setTranslation([x, y, z])
      .setRotation(q(a, b, c))
      .setScale([s, s, s]);
    for (const k of n.listChildren()) g.addChild(k);
    scene.addChild(g);
    n.dispose();
  }
}
root.setDefaultScene(scene);
doc.createExtension(EXTTextureWebP).setRequired(true);
await doc.transform(
  F.unpartition(),
  F.dedup(),
  F.flatten(),
  F.join({ keepNamed: false }),
  F.prune({ keepAttributes: false }),
  F.weld(),
  F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(out, doc);
let n = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3;
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB', n + ' triangles', root.listMeshes().flatMap((m) => m.listPrimitives()).length + ' pieces');
