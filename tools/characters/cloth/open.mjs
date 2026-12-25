// node open.mjs file.glb out : the meshes of a file in head space as out.json and its pictures as out_<name>.webp
import fs from 'fs'; import { io } from './io.mjs';
const [, , file, out] = process.argv, d = await io.read(file), R = d.getRoot();
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
for (const n of R.listNodes()) { const m = n.getMesh(), s = n.getSkin(); if (!m || !s) continue; const J = s.listJoints(), h = J.findIndex((j) => j.getName() === 'Bip01_Head'), ib = s.getInverseBindMatrices().getElement(h, []), M = mul(J[h].getWorldMatrix(), ib); console.log(n.getName(), 'joints', J.length, 'head', h, 'M', M.map((x) => +x.toFixed(4)).join(' '));
  const E = {}; for (const b of J) if (/Eye$|Head$|Nose|Jaw|Neck/.test(b.getName())) E[b.getName()] = b.getWorldTranslation(); const L = [];
  for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), n = P.getCount(), pos = [], uv = [], nor = []; for (let i = 0; i < n; i++) { const v = P.getElement(i, []); for (let r = 0; r < 3; r++) pos.push(M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2] + M[12 + r]); nor.push(...N.getElement(i, [])); uv.push(...U.getElement(i, [])); } L.push({ mat: p.getMaterial().getName(), pos, nor, uv, ix: [...p.getIndices().getArray()], type: P.getComponentType(), norm: P.getNormalized(), attr: p.listSemantics() }); }
  fs.writeFileSync(out + '.json', JSON.stringify({ M, E, L })); }
for (const t of R.listTextures()) { fs.writeFileSync(out + '_' + t.getName() + '.webp', t.getImage()); console.log(t.getName(), t.getSize()); }
