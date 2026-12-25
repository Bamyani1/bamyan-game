// NODE_LIBS points at a folder with node_modules that has @gltf-transform/core, @gltf-transform/extensions and meshoptimizer
import { createRequire } from 'module'; import path from 'path'; import { pathToFileURL } from 'url';
const r = createRequire(path.resolve(process.env.NODE_LIBS) + '/x.js'), imp = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); await MeshoptDecoder.ready; await MeshoptEncoder.ready;
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
