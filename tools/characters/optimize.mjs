// Compress out/glb/*.glb -> <dest>: webp textures, meshopt geometry, bones untouched; writes manifest.json.
// node optimize.mjs <nodeModulesDir> <outDir> <destDir>
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url';
const [,, nm, out, dest, ...only] = process.argv; const r = createRequire(nm + '/x.js'); const imp = m => import(pathToFileURL(r.resolve(m)));
const { NodeIO, Logger } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions');
const F = await imp('@gltf-transform/functions'); const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer'); const sharp = (await imp('sharp')).default;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const clips = JSON.parse(fs.readFileSync(`${out}/clips.json`)); fs.mkdirSync(dest, { recursive: true });
const manifest = { units: 'metres', up: '+Y', facing: '+Z', skeleton: { root: 'Rig', jointCount: 0, bones: { hips: 'Bip01_Pelvis', spine: ['Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2'], neck: 'Bip01_Neck', head: 'Bip01_Head', handL: 'Bip01_L_Hand', handR: 'Bip01_R_Hand', forearmL: 'Bip01_L_Forearm', forearmR: 'Bip01_R_Forearm', footL: 'Bip01_L_Foot', footR: 'Bip01_R_Foot', jaw: 'Bip01_MJaw' } }, characters: {}, animations: { file: 'anims.glb', fps: 30, clips: {} } };
if (fs.existsSync(`${dest}/manifest.json`)) { const old = JSON.parse(fs.readFileSync(`${dest}/manifest.json`)); Object.assign(manifest.characters, old.characters); manifest.animations = old.animations; manifest.skeleton.jointCount = old.skeleton.jointCount; }
for (const f of fs.readdirSync(`${out}/glb`).filter(f => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4).replace('_lod1', '')))).sort()) {
  const name = f.slice(0, -4), doc = await io.read(`${out}/glb/${f}`), root = doc.getRoot(); doc.setLogger(new Logger(Logger.Verbosity.WARN));
  if (name.startsWith('anims')) {
    for (const a of root.listAnimations()) for (const c of a.listChannels()) {
      const n = c.getTargetNode()?.getName() ?? '', p = c.getTargetPath(); let keep = p === 'rotation' && n.startsWith('Bip01') || p === 'translation' && n === 'Bip01_Pelvis';
      const v = c.getSampler().getOutput(), s = v.getElementSize(), arr = v.getArray(); 
      // face bones never move in these clips: drop them so the game can drive the jaw and eyelids itself
      if (keep && /Eye|Jaw|Lip|lip|Tongue|Mouth|Masseter|Caninus|Cheek|Nose/.test(n)) keep = false;
      if (!keep) { const smp = c.getSampler(); c.dispose(); if (!smp.listParents().some(q => q.propertyType === 'AnimationChannel')) smp.dispose(); }
    }
    await doc.transform(F.prune({ keepLeaves: true }), F.resample({ tolerance: 2e-4 }), F.quantize({ pattern: /^$/ }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    manifest.skeleton.jointCount = root.listNodes().filter(n => n.getName().startsWith('Bip01')).length;
    for (const a of root.listAnimations()) { const c = clips[a.getName()]; const T = Math.max(...a.listSamplers().map(s => s.getInput().getMax([])[0])); manifest.animations.clips[a.getName()] = { duration: +T.toFixed(3), loop: c.loop, ...(c.speed != null && { speed: c.speed }), hipHeight: c.hip_height, source: c.source }; }
  } else {
    const info = JSON.parse(fs.readFileSync(`${out}/glb/${name.replace('_lod1', '')}.json`)), lod = name.endsWith('_lod1');
    for (const m of root.listMaterials()) { m.setMetallicFactor(0); if (m.getAlphaMode() !== 'OPAQUE') m.setAlphaMode('MASK').setAlphaCutoff(.42); }
    for (const t of root.listTextures()) {        // colour at q80, normals a little higher to avoid blocky folds
      const nrm = root.listMaterials().some(m => m.getNormalTexture() === t), im = await sharp(t.getImage()).webp({ quality: nrm ? 86 : 82, effort: 6, smartSubsample: true, alphaQuality: 90 }).toBuffer(); t.setImage(im).setMimeType('image/webp').setURI('');
    }
    doc.createExtension((await imp('@gltf-transform/extensions')).EXTTextureWebP).setRequired(true);
    await doc.transform(F.dedup(), F.prune({ keepLeaves: true, keepAttributes: false }), F.weld(), F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }));
    let tri = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tri += p.getIndices().getCount() / 3;
    const e = manifest.characters[name.replace('_lod1', '')] ??= {}; if (lod) e.lod1 = { file: f, triangles: tri }; else Object.assign(e, { file: f, triangles: tri, height: info.height, rigScale: info.scale ?? 1, materials: root.listMaterials().length });
  }
  await io.write(`${dest}/${f}`, doc); const kb = Math.round(fs.statSync(`${dest}/${f}`).size / 1024);
  if (name.startsWith('anims')) manifest.animations.sizeKB = kb; else if (name.endsWith('_lod1')) manifest.characters[name.slice(0, -5)].lod1.sizeKB = kb; else manifest.characters[name].sizeKB = kb;
  console.log(f, kb + ' KB');
}
fs.writeFileSync(`${dest}/manifest.json`, JSON.stringify(manifest, null, 1));
