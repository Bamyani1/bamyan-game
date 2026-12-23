// Load the delivered GLBs with three.js and prove every clip binds and moves every character.
// node check.mjs <nodeModulesDir> <assetsDir>
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url';
const [,, nm, dir, ...only] = process.argv; const r = createRequire(nm + '/x.js'); const base = r.resolve('three').replace(/build\/.*$/, '');
globalThis.self = globalThis; globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
const THREE = await import(pathToFileURL(base + 'build/three.module.js')); const { GLTFLoader } = await import(pathToFileURL(base + 'examples/jsm/loaders/GLTFLoader.js')); const { MeshoptDecoder } = await import(pathToFileURL(base + 'examples/jsm/libs/meshopt_decoder.module.js'));
const load = f => new Promise((ok, no) => { const b = fs.readFileSync(`${dir}/${f}`); const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); L.register(p => { p.loadTexture = async () => new THREE.Texture(); return { name: 'notex' }; }); L.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, no); });
const WANT = 'idle idle_look walk run sprint jump_start fall land crouch_idle crouch_walk punch_l punch_r kick block hit knockdown getup drive ride sit_ground sit_chair talk_a talk_b wave point carry_idle carry_walk pickup photo cheer scared_run work_dig'.split(' ');
const anims = (await load('anims.glb')).animations; const missing = WANT.filter(n => !anims.some(a => a.name === n)); console.log('clips', anims.length, 'missing', missing.join() || 'none');
let bad = missing.length;
const drift = anims.map(a => { const t = a.tracks.find(t => t.name.endsWith('.position')); const v = t.values, n = v.length; return [a.name, Math.hypot(v[n - 3] - v[0], v[n - 1] - v[2])]; }).filter(x => x[1] > .02); console.log('clips whose hips end away from their start (m):', drift.map(d => d[0] + ' ' + d[1].toFixed(2)).join(', ') || 'none');
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.glb') && f !== 'anims.glb' && (!only.length || only.includes(f.slice(0, -4).replace('_lod1', '')))).sort()) {
  const g = await load(f), root = g.scene; root.updateMatrixWorld(true); const skins = []; root.traverse(o => o.isSkinnedMesh && skins.push(o)); const bones = new Set(skins[0].skeleton.bones.map(b => b.name)); let un = 0;
  const mix = new THREE.AnimationMixer(root), head = root.getObjectByName('Bip01_Head'), hand = root.getObjectByName('Bip01_R_Hand'), p = new THREE.Vector3(), q = new THREE.Vector3(); let tri = 0; for (const s of skins) tri += s.geometry.index.count / 3;
  const box = new THREE.Box3(), nose = root.getObjectByName('Bip01_MNose').getWorldPosition(new THREE.Vector3()).z - head.getWorldPosition(new THREE.Vector3()).z; let lo = 9, still = [], nan = 0;
  for (const a of anims) {
    for (const t of a.tracks) if (!bones.has(t.name.split('.')[0])) un++;
    mix.stopAllAction(); const act = mix.clipAction(a); act.play(); mix.setTime(0); root.updateMatrixWorld(true); hand.getWorldPosition(p); const h0 = p.clone(); let mv = 0;
    for (const k of [.25, .5, .75]) { mix.setTime(a.duration * k); root.updateMatrixWorld(true); hand.getWorldPosition(q); mv = Math.max(mv, q.distanceTo(h0)); if (!isFinite(q.x)) nan++; }
    if (mv < 1e-4) still.push(a.name);
    if (a.name === 'idle') { box.makeEmpty(); for (const s of skins) { s.skeleton.update(); for (let i = 0; i < s.geometry.attributes.position.count; i += 3) { s.getVertexPosition(i, p).applyMatrix4(s.matrixWorld); box.expandByPoint(p); } } lo = box.min.y; }
  }
  const ok = !un && !nan && nose > .05 && Math.abs(lo) < .03; bad += !ok; console.log(ok ? 'ok ' : 'BAD', f.padEnd(20), 'tris', tri, 'bones', bones.size, 'unbound', un, 'feet y', lo.toFixed(3), 'top', box.max.y.toFixed(3), 'faces +Z', nose > .05, still.length ? 'static: ' + still.join() : '');
}
process.exit(bad ? 1 : 0);
