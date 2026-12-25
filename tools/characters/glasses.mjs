// Glasses for one head, as a part of their own: node tools/characters/glasses.mjs <nodeModulesDir> public/assets/characters/h_goatee.glb public/assets/characters/g_goatee.glb [thick|thin|scarf]
// A look names them as a third part: 'h_goatee+c_coat+g_goatee'. Rims, bridge and arms only, no glass: a see-through part would be a new kind of material.
// They are measured on the head they are made for (eyes, lids, the side of the skull), so every head needs its own file. nodeModulesDir holds @gltf-transform/core, @gltf-transform/extensions and meshoptimizer.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , nm, file, out, style = 'thick'] = process.argv, r = createRequire(path.resolve(nm) + '/x.js'), imp = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer'); await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(file), R = d.getRoot();
const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
const node = R.listNodes().find((n) => n.getMesh() && n.getSkin()), skin = node.getSkin(), joints = skin.listJoints(), id = (n) => joints.findIndex((j) => j.getName() === 'Bip01_' + n), head = id('Head'), at = (n) => joints[id(n)].getWorldMatrix().slice(12, 15);
const M = mul(joints[head].getWorldMatrix(), skin.getInverseBindMatrices().getElement(head, [])), prims = node.getMesh().listPrimitives(), H = prims.find((p) => /_head$/.test(p.getMaterial().getName())), P = H.getAttribute('POSITION'), buf = P.getBuffer();
// the head in metres, as it stands
const hv = []; for (let i = 0; i < P.getCount(); i++) { const v = P.getElement(i, []); hv.push([0, 1, 2].map((c) => M[c] * v[0] + M[4 + c] * v[1] + M[8 + c] * v[2] + M[12 + c])); }
const eye = at('LEye'), lid = at('LEyeBlinkTop'), thick = style === 'thick', ex = Math.abs(eye[0]) + 0.002, cy = eye[1] - 0.001, z0 = lid[2] + 0.0105, A = thick ? 0.0235 : 0.021, B = thick ? 0.0185 : 0.013, rad = thick ? 0.0023 : 0.0011, back = (x) => z0 - Math.max(0, Math.abs(x) - 0.01) * 0.12;
/** how far the skull reaches to the side at this depth, at the height of the arms */
const side = (z, y) => Math.max(0.05, ...hv.filter((v) => Math.abs(v[2] - z) < 0.012 && Math.abs(v[1] - y) < 0.012).map((v) => Math.abs(v[0])));
const pos = [], nor = [], ix = [], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** A rod of six sides along a line of points; `flat` makes it wider than deep. */
function rod(line, closed, w = rad, h = rad) {
  const n = line.length, S = 6, base = pos.length / 3; let up = [0, 0, 1];
  line.forEach((p, i) => { const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = unit(sub(b, a)); let u = unit(cross(t, up)); if (Math.hypot(...cross(t, up)) < 0.2) u = unit(cross(t, [0, 1, 0])); const v = unit(cross(u, t)); up = v;
    for (let s = 0; s < S; s++) { const q = (s / S) * Math.PI * 2, c = Math.cos(q), k = Math.sin(q), e = [0, 1, 2].map((j) => u[j] * c * w + v[j] * k * h); pos.push(p[0] + e[0], p[1] + e[1], p[2] + e[2]); nor.push(...unit([0, 1, 2].map((j) => u[j] * c / w + v[j] * k / h))); } });
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let s = 0; s < S; s++) { const a = base + i * S + s, b = base + i * S + ((s + 1) % S), c = base + ((i + 1) % n) * S + s, e = base + ((i + 1) % n) * S + ((s + 1) % S); ix.push(a, c, b, b, c, e); }
}
for (const sx of [1, -1]) {
  const cx = sx * ex, rim = Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2, p = 2 / (thick ? 3.2 : 2.3), x = cx + A * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** p, y = cy + B * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** p; return [x, y, back(x)]; }); rod(rim, true, rad, rad * 0.8);
  if (style === 'scarf') continue; /* under a scarf the arms cannot be seen */
  const hx = sx * (ex + A - 0.0015), hy = cy + B * 0.45, ear = Math.max(0, at('Head')[2] + 0.012), arm = [0, 0.25, 0.5, 0.75, 1].map((k) => { const z = back(hx) + (ear - back(hx)) * k, y = hy + 0.002 * k; return [sx * Math.max(Math.abs(hx) + (0.004 * k), side(z, y) + 0.0035 * Math.min(1, k * 3)), y, z]; }), end = arm[arm.length - 1]; arm.push([end[0] - sx * 0.001, end[1] - 0.008, end[2] - 0.012], [end[0] - sx * 0.003, end[1] - 0.022, end[2] - 0.016]); rod(arm, false, rad * 0.75, rad * 1.1);
}
{ const x0 = ex - A + 0.002, y = cy + B * 0.45; rod([-1, -0.5, 0, 0.5, 1].map((k) => [k * x0, y + 0.0025 * (1 - k * k), back(0) + 0.0015 * (1 - k * k)]), false, rad * 0.9, rad * 0.9); }
// the file of the head with only this part in it: the same bones, every point on the head bone, as hair.mjs writes hair
const n = pos.length / 3, local = pos.map((v, i) => (v - M[12 + (i % 3)]) / M[(i % 3) * 5]), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = head; W[i * 4] = 255; }
const name = path.basename(out, '.glb'), mat = d.createMaterial(name + '_hat').setBaseColorFactor(thick ? [0.035, 0.03, 0.03, 1] : [0.2, 0.17, 0.12, 1]).setRoughnessFactor(0.38).setMetallicFactor(thick ? 0 : 0.6), acc = (a, type, norm = false) => d.createAccessor().setArray(a).setType(type).setNormalized(norm).setBuffer(buf);
const big = local.some((v) => Math.abs(v) > 1), g = d.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc(big ? Float32Array.from(local) : Int16Array.from(local, (v) => Math.round(v * 32767)), 'VEC3', !big)).setAttribute('NORMAL', acc(Int8Array.from(nor, (v) => Math.round(v * 127)), 'VEC3', true)).setAttribute('TEXCOORD_0', acc(new Uint16Array(n * 2).fill(32767), 'VEC2', true)).setAttribute('JOINTS_0', acc(J, 'VEC4')).setAttribute('WEIGHTS_0', acc(W, 'VEC4', true)).setIndices(acc(Uint16Array.from(ix), 'SCALAR'));
for (const p of prims) { node.getMesh().removePrimitive(p); p.dispose(); } node.getMesh().addPrimitive(g).setName(name); node.setName(name);
for (const m of R.listMaterials()) if (m !== mat) m.dispose(); for (const t of R.listTextures()) t.dispose(); for (const a of R.listAccessors()) if (!a.listParents().some((x) => x.propertyType !== 'Root')) a.dispose();
await io.write(out, d); /* far away they are not drawn: the far file holds the bones and nothing else */ { const m = node.getMesh(); node.setMesh(null); node.setSkin(null); m.dispose(); for (const a of [...g.listAttributes(), g.getIndices()]) a.dispose(); g.dispose(); mat.dispose(); skin.getInverseBindMatrices().dispose(); skin.dispose(); await io.write(out.replace(/\.glb$/, '_lod1.glb'), d); }
// the game puts on only what the list of parts names
{ const f = path.dirname(out) + '/manifest.json', far = out.replace(/\.glb$/, '_lod1.glb'), kb = (x) => Math.round(fs.statSync(x).size / 1024); if (fs.existsSync(f)) { const m = JSON.parse(fs.readFileSync(f)); m.characters[name] = { file: name + '.glb', triangles: ix.length / 3, height: 0, rigScale: 1, materials: 1, sizeKB: kb(out), lod1: { file: name + '_lod1.glb', triangles: 0, sizeKB: kb(far) } }; fs.writeFileSync(f, JSON.stringify(m, null, 1) + '\n'); } }
console.log(name, ix.length / 3, 'triangles,', fs.statSync(out).size, 'bytes; rim', (A * 2000).toFixed(0), 'x', (B * 2000).toFixed(0), 'mm at', z0.toFixed(3));
