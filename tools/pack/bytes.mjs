// Packs lists of numbers without losing a bit; src/core/get.ts unpacks them. gzip alone finds little in them, because neighbours in the file are not neighbours in kind.
import zlib from 'zlib';
const BLOCK = 65536 /* as in get.ts */,
  zip = (b) => zlib.gzipSync(b, { level: 9 }),
  size = (b) => zlib.deflateRawSync(b, { level: 6 }).length,
  STEPS = [2, 4, 6, 8, 12, 16, 24];
const head = (kind, length, width = 0) => {
  const h = Buffer.alloc(12);
  h.write('SLS');
  h[3] = kind;
  h.writeUInt32LE(length, 4);
  h.writeUInt32LE(width, 8);
  return h;
};
const fold = (d) => ((d << 1) ^ (d >> 15)) & 65535;
/** A height map of whole numbers with two bytes, `w` in a row. */
export function packGrid(b, w) {
  const a = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
    n = a.length,
    out = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const x = i % w,
      p = (x ? a[i - 1] : 0) + (i >= w ? a[i - w] : 0) - (x && i >= w ? a[i - w - 1] : 0),
      z = fold(((a[i] - p) << 16) >> 16);
    out[i] = z;
    out[n + i] = z >> 8;
  }
  return Buffer.concat([head(1, b.length, w), zip(out)]);
}
function sort(b, s, how) {
  const n = Math.floor(b.length / s),
    out = Buffer.from(b);
  if (how === 2)
    for (let k = 0; k < s; k += 2)
      for (let i = 0, was = 0; i < n; i++) {
        const v = b[i * s + k] | (b[i * s + k + 1] << 8),
          z = fold(((v - was) << 16) >> 16);
        out[k * n + i] = z;
        out[(k + 1) * n + i] = z >> 8;
        was = v;
      }
  else for (let k = 0; k < s; k++) for (let i = 0; i < n; i++) out[k * n + i] = b[i * s + k] - (how && i ? b[(i - 1) * s + k] : 0);
  return out;
}
/** Every 64 kB takes the row length that packs best. `more`: row lengths this kind of file is known to have. */
export function packRows(b, more = []) {
  const how = [],
    parts = [];
  for (let at = 0; at < b.length; at += BLOCK) {
    const p = b.subarray(at, at + BLOCK);
    let best = { n: size(p), b: p, s: 1, how: 0 };
    for (const s of [...STEPS, ...more])
      /* pairs of bytes need an even row */ for (const h of s % 2 ? [0, 1] : [0, 1, 2]) {
        const q = sort(p, s, h),
          n = size(q);
        if (n < best.n) best = { n, b: q, s, how: h };
      }
    how.push(best.s, best.how);
    parts.push(best.b);
  }
  const a = Buffer.concat([head(0, b.length), zip(Buffer.concat([Buffer.from(how), ...parts]))]),
    g = packPlain(b);
  return a.length < g.length ? a : g;
}
export const packPlain = (b) => Buffer.concat([head(2, b.length), zip(b)]);
