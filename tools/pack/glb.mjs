// Makes a .glb smaller without a visible change: every list of numbers goes through meshopt, floats keep BITS bits (a point of a 5 m car moves by less than 0.1 mm), whole numbers and pictures stay as they are.
// outside(bytes, type): where a picture lies that does not stay in the model, or null.
import { MeshoptEncoder as E } from 'meshoptimizer/encoder';
import { MeshoptDecoder as D } from 'meshoptimizer/decoder';
const EXT = 'EXT_meshopt_compression',
  SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 },
  BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 },
  /* bits that a float keeps: directions need fewer than places */ KEEP = { NORMAL: 12, TANGENT: 12 },
  BITS = 15,
  /* bits for the two numbers a direction is folded into (octahedral): 10 keep it within a quarter of a degree */ OCT = 10;
const pad = (n) => (n + 3) & ~3;
/** Where the numbers of an accessor lie. */
const width = (a) => SIZE[a.type] * BYTES[a.componentType];
export async function packGlb(file, outside = () => null) {
  await Promise.all([E.ready, D.ready]);
  const src = Buffer.from(file),
    long = src.readUInt32LE(12),
    j = JSON.parse(src.subarray(20, 20 + long).toString()),
    bin = src.subarray(28 + long);
  if (!j.bufferViews || (j.buffers ?? []).some((b) => b.uri)) return file;
  const users = j.bufferViews.map(() => []);
  for (const a of j.accessors ?? []) {
    if (a.sparse) return file;
    if (a.bufferView !== undefined) users[a.bufferView].push(a);
  }
  const lists = new Set((j.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.indices)).filter((i) => i !== undefined).map((i) => j.accessors[i])),
    named = new Map((j.meshes ?? []).flatMap((m) => m.primitives.flatMap((p) => Object.entries(p.attributes).map(([k, i]) => [j.accessors[i], k])))),
    out = [];
  let at = 0,
    whole = 0;
  const put = (b) => {
    const o = at;
    out.push(b, Buffer.alloc(pad(b.length) - b.length));
    at += pad(b.length);
    return o;
  };
  j.bufferViews.forEach((v, i) => {
    const old = v.extensions?.[EXT],
      use = users[i];
    let raw;
    if (old) {
      raw = new Uint8Array(old.count * old.byteStride);
      D.decodeGltfBuffer(raw, old.count, old.byteStride, bin.subarray(old.byteOffset ?? 0, (old.byteOffset ?? 0) + old.byteLength), old.mode, old.filter);
    } else raw = Uint8Array.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const plain = () => {
      j.bufferViews[i] = { ...v, buffer: 0, byteOffset: put(raw), byteLength: raw.length };
      delete j.bufferViews[i].extensions;
    };
    if (!use.length) {
      const pic = j.images?.find((p) => p.bufferView === i),
        name = pic && outside(raw, pic.mimeType);
      if (!name) return plain();
      delete pic.bufferView;
      pic.uri = name;
      j.bufferViews[i] = { buffer: 0, byteOffset: 0, byteLength: 0 };
      return;
    }
    const step = v.byteStride ?? old?.byteStride ?? width(use[0]),
      index = use.every((a) => lists.has(a)),
      even = use.every((a) => (v.byteStride || width(a) === step) && (a.byteOffset ?? 0) % (index ? step : 1) === 0),
      count = Math.floor(raw.length / step);
    if (!even || (index ? step < 2 : step % 4 || step > 256) || count * step !== raw.length || count < 8) return plain();
    let best = null;
    const tryOut = (data, mode, filter) => {
      const b = E.encodeGltfBuffer(data, count, step, mode, 0);
      if (!best || b.length < best.b.length) best = { b, mode, filter };
    };
    if (index) {
      if (count % 3 === 0 && use.every((a) => ((a.byteOffset ?? 0) / step) % 3 === 0 && a.count % 3 === 0)) tryOut(raw, 'TRIANGLES');
      else tryOut(raw, 'INDICES');
    } else {
      tryOut(raw, 'ATTRIBUTES');
      if (use.every((a) => a.componentType === 5126 && a.type !== 'MAT4' && !(a.type === 'SCALAR' && a.min)))
        tryOut(E.encodeFilterExp(new Float32Array(raw.buffer, 0, raw.length / 4), count, step, Math.max(...use.map((a) => KEEP[named.get(a)] ?? BITS)), 'SharedVector'), 'ATTRIBUTES', 'EXPONENTIAL');
    }
    /* normals that the maker wrote as 16-bit whole numbers: folded, they pack a third smaller and move less than a quarter of a degree. 8-bit ones stay: folding them gains little and moves them a whole degree. */ if (!index && step === 8 && use.every((a) => named.get(a) === 'NORMAL' && a.type === 'VEC3' && a.normalized && a.componentType === 5122)) {
      const t = new Int16Array(raw.buffer, raw.byteOffset, count * 4),
        f = new Float32Array(count * 4);
      for (let k = 0; k < count * 4; k += 4) {
        const l = Math.hypot(t[k], t[k + 1], t[k + 2]) || 1;
        for (let c = 0; c < 3; c++) f[k + c] = t[k + c] / l;
      }
      tryOut(E.encodeFilterOct(f, count, step, OCT), 'ATTRIBUTES', 'OCTAHEDRAL');
    }
    if (best.b.length > raw.length * 0.95) return plain();
    const { extensions: _, ...rest } = v;
    j.bufferViews[i] = {
      ...rest,
      buffer: 1,
      byteOffset: whole,
      byteLength: raw.length,
      extensions: { [EXT]: { buffer: 0, byteOffset: put(best.b), byteLength: best.b.length, byteStride: step, count, mode: best.mode, ...(best.filter && { filter: best.filter }) } },
    };
    whole += pad(raw.length);
  });
  j.buffers = [{ byteLength: at }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = (j[k] ?? []).filter((x) => x !== EXT);
  if (whole) {
    j.buffers.push({ byteLength: whole, extensions: { [EXT]: { fallback: true } } });
    j.extensionsUsed.push(EXT);
    j.extensionsRequired.push(EXT);
  }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (!j[k].length) delete j[k];
  let head = Buffer.from(JSON.stringify(j));
  head = Buffer.concat([head, Buffer.alloc(pad(head.length) - head.length, 32)]);
  const top = Buffer.alloc(20),
    mid = Buffer.alloc(8);
  top.write('glTF');
  top.writeUInt32LE(2, 4);
  top.writeUInt32LE(28 + head.length + at, 8);
  top.writeUInt32LE(head.length, 12);
  top.write('JSON', 16);
  mid.writeUInt32LE(at);
  mid.write('BIN\0', 4);
  return Buffer.concat([top, head, mid, ...out]);
}
