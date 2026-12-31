// Part of `npm run build`: packs what dist/ holds, so that the game loads sooner. The files in public/ stay as the maker scripts wrote them, and `npm run dev` serves those. src/core/get.ts unpacks.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { packGlb } from './glb.mjs';
import { packGrid, packPlain, packRows } from './bytes.mjs';
/** Rows that are longer than the packer tries by itself: the recorded steps have two kinds, the other movements of people one. */
const WALK = 'assets/characters/steps.bin',
  rows = (n) => (n === WALK ? [132, 27] : /^assets\/characters\/\w+\.bin$/.test(n) ? [182] : undefined);
/** The turns of the bones in the recorded steps, to a fiftieth of a degree: finer than that is only noise from the studio. The last bit is a mark (src/actors/steps.ts). */
const calm = (b) => {
  const j = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/assets/characters/steps.json'), 'utf8')),
    o = Buffer.from(b);
  for (let i = 0; i < j.frames * j.bones.length * 6; i += 2) {
    const v = b.readInt16LE(i);
    o.writeInt16LE(Math.max(-32752, Math.min(32752, Math.round((v & ~1) / 16) * 16)) | (v & 1), i);
  }
  return o;
};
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
  const used = new Map() /* model: its pictures in assets/shared */;
  let now = '';
  const outside = (b, type) => {
    if (b.length < LEAST) return null;
    const h = hash(b);
    if ((shares.get(h) ?? 0) < 2) return null;
    const name = `shared/${h}.${type.split('/')[1]}`,
      to = path.join(dist, 'assets', name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to)) fs.writeFileSync(to, b);
    used.set(now, [...(used.get(now) ?? []), 'assets/' + name]);
    return name;
  };
  let was = 0,
    is = 0;
  for (const f of files) {
    const n = short(f),
      b = fs.readFileSync(f),
      side = Math.sqrt(b.length / 2);
    let to = null;
    now = n;
    if (n.endsWith('.glb')) to = packPlain(Buffer.from(await packGlb(b, models.includes(f) ? outside : undefined)));
    else if (/height\.bin$/.test(n) && Number.isInteger(side)) to = packGrid(b, side);
    else if (n.endsWith('.bin') && (rows(n) || loose(b))) to = packRows(n === WALK ? calm(b) : b, rows(n));
    else if (/\.(json|wasm)$/.test(n) && b.length > 2000) to = packPlain(b);
    if (!to || to.length > b.length * 0.97) continue;
    fs.writeFileSync(f, to);
    was += b.length;
    is += to.length;
  }
  return `packed ${(was / 1e6).toFixed(0)} MB into ${(is / 1e6).toFixed(0)} MB, ${first(dist, used)}`;
}
/** The physics keeps its program as text inside the code, a third larger than it is and nothing a plain host would pack: here it becomes a file of its own. */
const TEXT = /\w+\.toByteArray\("(AGFzbQ[^"]+)"\)\.buffer/;
/** What each city of the menu asks for, written down by tools/qa/download.mjs in the order of the game: `stand` before one can play there, `far` of that by a helper thread (which fetches for itself), `play` in the first minutes after. The loading screen counts against the size of `stand`, `far` and the code. The page fetches `stand` ahead from its first moment and `play` once the title stands (`ahead` in src/core/get.ts).
 *  To make the first load smaller, a part of the game stops waiting for a file, and the file moves from `stand` to `play`: download.mjs says whether the game agrees with the list. */
const FIRST = path.resolve(import.meta.dirname, 'first.json');
function first(dist, shared) {
  const l = JSON.parse(fs.readFileSync(FIRST, 'utf8')),
    stem = (n) => n.replace(/-[\w-]{8}(\.\w+)$/, '$1'),
    size = (n) => fs.statSync(path.join(dist, n), { throwIfNoEntry: false })?.size ?? 0,
    code = fs.readdirSync(path.join(dist, 'assets')).filter((n) => /\.(js|wasm)$/.test(n)),
    /* a model, then its pictures in assets/shared */ whole = (names) => names.flatMap((n) => [n, ...(shared.get(n) ?? [])]),
    all = {},
    list = {},
    marks = new Map(),
    /* the mark of a file's content: what the page keeps from visit to visit goes by it (src/core/get.ts) */ mark = (n) => marks.get(n) ?? (marks.set(n, crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, n))).digest('hex').slice(0, 10)), marks.get(n)),
    marked = (names) => Object.fromEntries(names.map((n) => [n, mark(n)]));
  for (const [c, o] of Object.entries(l)) {
    const seen = new Set(),
      once = (names) => names.filter((n) => !seen.has(n) && seen.add(n) && size(n));
    all[c] = [...new Set(whole([...o.stand, ...o.far])), ...code.filter((n) => o.code.includes(stem(n))).map((n) => 'assets/' + n)].reduce((n, f) => n + size(f), 0);
    list[c] = { stand: marked(once(whole(o.stand))), play: marked(once(whole(o.play))) };
  }
  const page = path.join(dist, 'index.html'),
    json = JSON.stringify(list).replaceAll('<', '\\u003c');
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<div id="load"', `<script id="first" type="application/json">${json}</script><div id="load" data-bytes='${JSON.stringify(all)}'`));
  return Object.entries(all).map(([c, n]) => `${(n / 1e6).toFixed(1)} MB before play in ${c}`).join(', ');
}
/** The version for testers stays in Bamyan: the ground of the other cities is 160 MB that nobody would see. */
const others = () => fs.readdirSync(path.resolve(import.meta.dirname, '../../src/city'), { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'bamyan');
/** Where the code asks for a file past src/core/get.ts: `npm run dev` would never show that it comes packed. HEAD only asks whether it is there. */
const plainFetches = () =>
  walk(path.resolve(import.meta.dirname, '../../src'))
    .filter((f) => f.endsWith('.ts') && !f.endsWith(path.join('core', 'get.ts')))
    .flatMap((f) =>
      fs
        .readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((l, i) => (/(?<![.\w])(?<!private |async |function )fetch\(/.test(l) && !l.includes("method: 'HEAD'") ? [`${path.relative('.', f)}:${i + 1}`] : [])),
    );
export const packer = () => {
  let dist, mode, written;
  return {
    name: 'pack',
    apply: 'build',
    configResolved: (c) => void ((dist = path.resolve(c.root, c.build.outDir)), (mode = c.mode)),
    transform(code, id) {
      if (!id.includes('rapier3d-compat')) return null;
      const [all, text] = code.match(TEXT) ?? [];
      if (!all) return this.warn('the program of the physics was not found, it stays inside the code');
      const file = this.emitFile({ type: 'asset', name: 'physics.wasm', source: Buffer.from(text, 'base64') });
      return {
        code: `import { get as fetched } from '/src/core/get.ts';\n${code.replace(all, `fetched(import.meta.ROLLUP_FILE_URL_${file}).then((r) => r.arrayBuffer())`)}`,
        map: null,
      };
    },
    buildStart() {
      const bad = plainFetches();
      if (bad.length) this.error(`only get() from src/core/get.ts unpacks the files of the game, here fetch() asks for them: ${bad.join(', ')}`);
    },
    writeBundle: () => void (written = true),
    async closeBundle() {
      if (!written) return;
      const t = Date.now();
      if (mode === 'testers') for (const { name } of others()) fs.rmSync(path.join(dist, 'data', name), { recursive: true, force: true });
      console.log(await pack(dist), `in ${((Date.now() - t) / 1000).toFixed(0)} s`);
    },
  };
};
