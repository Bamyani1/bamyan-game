// Part of `npm run build`: packs what dist/ holds, so that the game loads sooner. The files in public/ stay as the maker scripts wrote them, and `npm run dev` serves those. src/core/get.ts unpacks.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { packGlb } from './glb.mjs';
import { packGrid, packPlain, packRows } from './bytes.mjs';
/** Rows that are longer than the packer tries by itself. */
const ROWS = { 'assets/characters/steps.bin': [132] };
const hash = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 12),
  walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
/** Tiles of the valley are packed already. */ const loose = (b) => packPlain(b.subarray(0, 65536)).length < 0.97 * Math.min(65536, b.length);
/** Pictures of at least this many bytes that several models hold lie once in assets/shared. */
const LEAST = 6000;
function pictures(b) {
  if (b.toString('latin1', 0, 4) !== 'glTF') return [];
  const n = b.readUInt32LE(12),
    j = JSON.parse(b.subarray(20, 20 + n));
  return (j.images ?? []).filter((i) => i.bufferView !== undefined).map((i) => {
    const v = j.bufferViews[i.bufferView],
      at = 28 + n + (v.byteOffset ?? 0);
    return b.subarray(at, at + v.byteLength);
  });
}
export async function pack(dist) {
  const files = ['assets', 'data'].map((d) => path.join(dist, d)).filter(fs.existsSync).flatMap(walk),
    short = (f) => path.relative(dist, f).replaceAll('\\', '/'),
    shares = new Map();
  /* trees.glb has a loader of its own */ const models = files.filter((f) => f.endsWith('.glb') && !f.endsWith('trees.glb'));
  for (const f of models) for (const h of new Set(pictures(fs.readFileSync(f)).filter((p) => p.length >= LEAST).map(hash))) shares.set(h, (shares.get(h) ?? 0) + 1);
  const outside = (b, type) => {
    if (b.length < LEAST) return null;
    const h = hash(b);
    if ((shares.get(h) ?? 0) < 2) return null;
    const name = `shared/${h}.${type.split('/')[1]}`,
      to = path.join(dist, 'assets', name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to)) fs.writeFileSync(to, b);
    return name;
  };
  let was = 0,
    is = 0;
  for (const f of files) {
    const n = short(f),
      b = fs.readFileSync(f),
      side = Math.sqrt(b.length / 2);
    let to = null;
    if (n.endsWith('.glb')) to = packPlain(Buffer.from(await packGlb(b, models.includes(f) ? outside : undefined)));
    else if (/height\.bin$/.test(n) && Number.isInteger(side)) to = packGrid(b, side);
    else if (n.endsWith('.bin') && loose(b)) to = packRows(b, ROWS[n]);
    else if (n.endsWith('.json') && b.length > 2000) to = packPlain(b);
    if (!to || to.length > b.length * 0.97) continue;
    fs.writeFileSync(f, to);
    was += b.length;
    is += to.length;
  }
  return `packed ${(was / 1e6).toFixed(0)} MB into ${(is / 1e6).toFixed(0)} MB`;
}
export const packer = () => {
  let dist;
  return {
    name: 'pack',
    apply: 'build',
    configResolved: (c) => void (dist = path.resolve(c.root, c.build.outDir)),
    async closeBundle() {
      const t = Date.now();
      console.log(await pack(dist), `in ${((Date.now() - t) / 1000).toFixed(0)} s`);
    },
  };
};
