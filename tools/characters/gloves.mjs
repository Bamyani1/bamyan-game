// Where Jan's fingerless gloves end, from the sewn file to the hands of another one: node tools/characters/gloves.mjs <nodeModulesDir> <sewn.glb> public/assets/characters/hero.glb
// Both files have the same hands. weigh.py measured the value (_BACK, 0.5 of it is the edge); look/build.ts reads it. nodeModulesDir as for hair.mjs.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const [, , nm, from, file] = process.argv,
  r = createRequire(path.resolve(nm) + '/x.js'),
  imp = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core'),
  { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'),
  { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer');
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
/** The points of the body that a hand or a finger moves, in metres. */
const hands = async (f) => {
  const d = await io.read(f),
    body = (p) => /_body$/.test(p.getMaterial().getName()),
    n = d
      .getRoot()
      .listNodes()
      .find((q) => q.getSkin() && q.getMesh()?.listPrimitives().some(body)),
    p = n.getMesh().listPrimitives().find(body),
    bones = n.getSkin().listJoints(),
    hand = bones.map((j) => /_(Hand|Finger\d+)$/.test(j.getName())),
    M = mul(bones[0].getWorldMatrix(), n.getSkin().getInverseBindMatrices().getElement(0, [])),
    [P, J, W] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((k) => p.getAttribute(k)),
    points = [];
  for (let i = 0; i < P.getCount(); i++) {
    const w = W.getElement(i, []);
    if (!J.getElement(i, []).some((j, k) => hand[j] && w[k] > 0)) continue;
    const [x, y, z] = P.getElement(i, []);
    points.push({ i, p: [0, 1, 2].map((k) => M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]) });
  }
  return { d, p, n: P.getCount(), points };
};
const A = await hands(from),
  B = await hands(file),
  back = A.p.getAttribute('_BACK'),
  out = new Uint8Array(B.n);
let set = 0;
for (const q of B.points) {
  let best = 1e-3,
    v = 0;
  for (const s of A.points) {
    const e = Math.hypot(...s.p.map((c, k) => c - q.p[k]));
    if (e < best) [best, v] = [e, back.getElement(s.i, [])[0]];
  }
  out[q.i] = Math.round(v * 255);
  set += v > 0;
}
if (!set) throw new Error('no hand is the same in both files');
B.p.setAttribute('_BACK', B.d.createAccessor().setArray(out).setType('SCALAR').setNormalized(true).setBuffer(B.p.getAttribute('POSITION').getBuffer()));
await io.write(file, B.d);
console.log(set, 'points in gloves,', Math.round(fs.statSync(file).size / 1024), 'KB');
