// node pack.mjs <base.glb> <new.json of weigh.py> <out.glb> : the base with other parts of the same names on its bones; all its other parts stay as they are
import fs from 'fs';
import { io } from '../cloth/io.mjs';

const [, , base, file, out] = process.argv;
const d = await io.read(base);
const R = d.getRoot();
const node = R.listNodes().find((n) => n.getMesh() && n.getSkin());
const mesh = node.getMesh();
const buffer = R.listBuffers()[0];
const add = (a, type, norm) => d.createAccessor().setArray(a).setType(type).setNormalized(norm).setBuffer(buffer);
const whole = (v, Kind, most) => Kind.from(v, (x) => Math.round(Math.max(-1, Math.min(1, x)) * most));
for (const q of JSON.parse(fs.readFileSync(file)).parts) {
  const was = mesh.listPrimitives().find((p) => p.getMaterial().getName() === q.name);
  if (q.worn) {
    /* today's body, only moved under the new clothes */
    was.setAttribute('POSITION', add(whole(q.pos, Int16Array, 32767), 'VEC3', true)).setAttribute('JOINTS_0', add(Uint8Array.from(q.si), 'VEC4', false)).setAttribute('WEIGHTS_0', add(Uint8Array.from(q.sw), 'VEC4', true)).setAttribute('_BACK', add(Uint8Array.from(q.back, (v) => Math.round(v * 127)), 'SCALAR', true));
    continue;
  }
  const m = was.getMaterial();
  m.setExtras({ ...m.getExtras(), sewn: 1 });
  m.getBaseColorTexture().setImage(fs.readFileSync(q.c)).setMimeType('image/webp');
  m.getNormalTexture().setImage(fs.readFileSync(q.n)).setMimeType('image/webp');
  if (q.pos.some((v) => Math.abs(v) > 1)) throw new Error(`${q.name} is larger than the numbers of the file allow`);
  const n = q.pos.length / 3;
  const now = { POSITION: add(whole(q.pos, Int16Array, 32767), 'VEC3', true), NORMAL: add(whole(q.nor, Int8Array, 127), 'VEC3', true), TEXCOORD_0: add(whole(q.uv, Uint16Array, 65535), 'VEC2', true), JOINTS_0: add(Uint8Array.from(q.si), 'VEC4', false), WEIGHTS_0: add(Uint8Array.from(q.sw), 'VEC4', true) };
  if (q.name === 'hero_body') now._BACK = add(Uint8Array.from(q.back, (v) => Math.round(v * 127)), 'SCALAR', true);
  const gone = [was.getIndices(), ...was.listAttributes()];
  for (const [k, a] of Object.entries(now)) was.setAttribute(k, a);
  was.setIndices(add(n > 65535 ? Uint32Array.from(q.ix) : Uint16Array.from(q.ix), 'SCALAR', false));
  for (const a of gone) if (!a.listParents().some((p) => p.propertyType === 'Primitive')) a.dispose();
  console.log(q.name, n, 'points', q.ix.length / 3, 'triangles');
}
await io.write(out, d);
console.log(out, Math.round(fs.statSync(out).size / 1024), 'KB');
