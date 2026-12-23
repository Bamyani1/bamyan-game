// Decode meshopt GLBs so Blender can read them: node unpack.mjs <nodeModulesDir> <in> <out>
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url';
const [,, nm, inn, out] = process.argv; const r = createRequire(nm + '/x.js'); const imp = m => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'); const { dequantize } = await imp('@gltf-transform/functions'); const { MeshoptDecoder } = await imp('meshoptimizer');
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of fs.readdirSync(inn)) { const d = await io.read(`${inn}/${f}`); await d.transform(dequantize()); d.getRoot().listExtensionsUsed().filter(e => /meshopt|quant/i.test(e.extensionName)).forEach(e => e.dispose()); await io.write(`${out}/${f}`, d); }
