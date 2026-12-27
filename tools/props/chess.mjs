// The chess board of the two old men: Poly Haven "Chess Set" (CC0), a game after some moves, few triangles, small pictures.
// node chess.mjs <folder with node_modules of @gltf-transform, meshoptimizer, sharp> <chess_set.gltf> <out.glb>
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import fs from 'fs';
const [, , nm, src, out] = process.argv,
  r = createRequire(nm + '/x.js'),
  im = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await im('@gltf-transform/core'),
  { ALL_EXTENSIONS, EXTTextureWebP } = await im('@gltf-transform/extensions'),
  F = await im('@gltf-transform/functions'),
  { MeshoptEncoder, MeshoptSimplifier } = await im('meshoptimizer'),
  sharp = (await im('sharp')).default;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }),
  doc = await io.read(src),
  root = doc.getRoot(),
  S = 0.0578881,
  Y = 0.0173927,
  file = (c) => (3.5 - 'abcdefgh'.indexOf(c)) * S,
  at = (q) => [file(q[0]), Y, (+q[1] - 4.5) * S],
  piece = (q) => root.listNodes().find((n) => n.getMesh() && Math.hypot(n.getTranslation()[0] - at(q)[0], n.getTranslation()[2] - at(q)[2]) < S / 3 && n.getName() !== 'board');
/* the scan has king and queen on each other's squares */ for (const k of '18') {
  const a = piece('d' + k),
    b = piece('e' + k);
  a.setTranslation(at('e' + k));
  b.setTranslation(at('d' + k));
}
for (const m of 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 c1g5 h7h6'.split(' ')) piece(m.slice(0, 2)).setTranslation(at(m.slice(2)));
/* four taken pieces lie beside the board */ for (const [q, x, z] of [['f6', 0.31, 0.12], ['g5', -0.32, -0.1], ['a7', 0.3, 0.17], ['h2', -0.31, -0.16]])
{
  const h = Math.SQRT1_2,
    [u, v] = [Math.sin(z * 9) * h, Math.cos(z * 9) * h];
  piece(q).setTranslation([x, 0.012, z]).setRotation([v, u, -u, v]);
}
for (const m of root.listMaterials()) {
  const board = m.getName().endsWith('board');
  m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(board ? 0.55 : 0.5).setDoubleSided(false);
  const t = m.getBaseColorTexture(),
    px = board ? 512 : 128;
  t.setImage(await sharp(t.getImage()).resize(px, px).webp({ quality: 82, effort: 6 }).toBuffer())
    .setMimeType('image/webp')
    .setURI('');
}
doc.createExtension(EXTTextureWebP).setRequired(true);
await doc.transform(
  F.dedup(),
  F.weld(),
  F.simplify({ simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.02 }),
  F.flatten(),
  F.join({ keepNamed: false }),
  F.prune({ keepAttributes: false }),
  F.weld(),
  F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(out, doc);
let n = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3;
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB', n + ' triangles', root.listMeshes().length + ' meshes');
