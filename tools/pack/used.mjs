// Which part of its pictures a model shows: node tools/pack/used.mjs <folder> <model.glb> ...   writes <folder>/<which model of the list, from 0>.<number of the picture>.uv, the corners of all triangles that wear it (two float32 each). For `pictures.py edges`. Steering wheels and the dark insides of wheels were never laid out on the picture of their car and take their shade from anywhere on it: they do not count where the body wears the picture.
import fs from 'fs';
import path from 'path';
import { MeshoptDecoder as D } from 'meshoptimizer/decoder';
await D.ready;
const [, , out, ...files] = process.argv,
  WIDE = {
    5121: [Uint8Array, 255],
    5123: [Uint16Array, 65535],
    5125: [Uint32Array, 1],
    5126: [Float32Array, 1],
  };
for (const [nth, f] of files.entries()) {
  const b = fs.readFileSync(f),
    n = b.readUInt32LE(12),
    j = JSON.parse(b.subarray(20, 20 + n)),
    data = b.subarray(28 + n);
  const view = (i) => {
    const v = j.bufferViews[i],
      p = v.extensions?.EXT_meshopt_compression;
    if (!p) return [data.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), v.byteStride];
    const to = new Uint8Array(p.count * p.byteStride);
    D.decodeGltfBuffer(to, p.count, p.byteStride, data.subarray(p.byteOffset ?? 0, (p.byteOffset ?? 0) + p.byteLength), p.mode, p.filter);
    return [to, v.byteStride ?? p.byteStride];
  };
  const read = (i, size) => {
    const a = j.accessors[i],
      [T, most] = WIDE[a.componentType],
      [raw, step] = view(a.bufferView),
      o = new Float64Array(a.count * size),
      s = step || size * T.BYTES_PER_ELEMENT,
      d = new DataView(raw.buffer, raw.byteOffset, raw.byteLength),
      get = {
        1: 'getUint8',
        2: 'getUint16',
        4: T === Float32Array ? 'getFloat32' : 'getUint32',
      }[T.BYTES_PER_ELEMENT];
    for (let k = 0; k < a.count; k++)
      for (let c = 0; c < size; c++) o[k * size + c] = d[get]((a.byteOffset ?? 0) + k * s + c * T.BYTES_PER_ELEMENT, true) / (a.normalized ? most : 1);
    return o;
  };
  const worn = new Map(),
    of = (t) => t && (Object.values(j.textures[t.index].extensions ?? {}).find((e) => 'source' in e)?.source ?? j.textures[t.index].source);
  const name = new Map((j.nodes ?? []).map((q) => [q.mesh, q.name])),
    body = new Set(); /* what the body wears comes first */
  const parts = (j.meshes ?? []).flatMap((m, i) => m.primitives.map((p) => [p, name.get(i) ?? ''])).sort((a, b) => (b[1] === 'body') - (a[1] === 'body'));
  for (const [p, n] of parts) {
    const m = j.materials?.[p.material],
      r = m?.pbrMetallicRoughness ?? {},
      pics = new Set([r.baseColorTexture, r.metallicRoughnessTexture, m?.normalTexture, m?.occlusionTexture, m?.emissiveTexture].filter(Boolean).map(of));
    if (!pics.size || p.attributes.TEXCOORD_0 === undefined) continue;
    const uv = read(p.attributes.TEXCOORD_0, 2),
      at = p.indices === undefined ? null : read(p.indices, 1),
      corners = new Float32Array((at?.length ?? uv.length / 2) * 2);
    for (let k = 0; k < corners.length / 2; k++) corners.set(uv.subarray((at ? at[k] : k) * 2, (at ? at[k] : k) * 2 + 2), k * 2);
    for (const i of pics) {
      if (n === 'body') body.add(i);
      else if (body.has(i) && /^(steering_)?wheel/.test(n)) continue;
      worn.set(i, [...(worn.get(i) ?? []), Buffer.from(corners.buffer)]);
    }
  }
  for (const [i, list] of worn) fs.writeFileSync(path.join(out, `${nth}.${i}.uv`), Buffer.concat(list));
}
