// node unpack.mjs OUTDIR files... : decode the delivered (meshopt/webp/quantized) GLBs to plain GLBs so Blender can render exactly what ships
import {createRequire} from 'module';import {pathToFileURL} from 'url';
const rq=createRequire(process.env.PROPS_W+'/tools_npm/');const im=m=>import(pathToFileURL(rq.resolve(m)).href);
const {NodeIO}=await im('@gltf-transform/core');const {ALL_EXTENSIONS}=await im('@gltf-transform/extensions');const F=await im('@gltf-transform/functions');const {MeshoptDecoder}=await im('meshoptimizer');const sharp=(await im('sharp')).default;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});const [o,...fs]=process.argv.slice(2);
for(const f of fs){const d=await io.read(f);for(const e of d.getRoot().listExtensionsUsed())if(/meshopt/.test(e.extensionName))e.dispose();await d.transform(F.dequantize(),F.textureCompress({encoder:sharp,targetFormat:'png'}));await io.write(o+'/'+f.split('/').pop(),d);}
