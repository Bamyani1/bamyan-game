// Proves that the streets and houses of Bamyan did not change. No browser, no graphics chip: the game's own workers run here in Node.
//   node tools/qa/same.mjs            compare with tools/qa/same.json; lists what changed and ends with 1
//   node tools/qa/same.mjs --quick    the same without the near meshes (windows, doors and other small shapes), for while working
//   node tools/qa/same.mjs --accept   the change is meant: write the new state (commit same.json with the change)
//   node tools/qa/same.mjs --all      list every changed place, not only the first few of each kind
// Also as npm run same -- --accept. About 1 minute on 4 cores, half that with --quick; SAME_JOBS=2 uses fewer.
// It does not see colours of the ground, trees, people, missions or anything drawn by the graphics chip.
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fork } from 'child_process';
import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  BASE = path.join(ROOT, 'tools/qa/same.json'),
  args = process.argv.slice(2),
  t0 = Date.now();
const bad = args.filter((a) => !['--quick', '--accept', '--all'].includes(a));
if (bad.length) {
  console.error('same: unknown ' + bad.join(' '));
  process.exit(2);
}
const quick = args.includes('--quick') && !args.includes('--accept'),
  CHILD = !!process.env.SAME_CHILD;
if (CHILD) await child();
else await parent();

// ======== each child process loads the game and works through the pieces it is given
async function child() {
  const errors = [];
  console.error = (...a) => errors.push(a.map(String).join(' ')); // the builders catch their own faults and only log them

  // ---- what a browser would give the game
  function png(b) {
    let o = 8,
      w = 0,
      h = 0,
      n = 4;
    const data = [];
    while (o < b.length) {
      const len = b.readUInt32BE(o),
        type = b.toString('latin1', o + 4, o + 8),
        d = b.subarray(o + 8, o + 8 + len);
      if (type === 'IHDR') {
        w = d.readUInt32BE(0);
        h = d.readUInt32BE(4);
        n = { 2: 3, 6: 4 }[d[9]];
        if (d[8] !== 8 || !n || d[12]) throw new Error('same: only plain 8 bit RGB or RGBA pictures');
      } else if (type === 'IDAT') data.push(d);
      o += len + 12;
    }
    const raw = zlib.inflateSync(Buffer.concat(data)),
      row = w * n,
      px = new Uint8Array(row * h),
      out = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (row + 1)];
      for (let x = 0; x < row; x++) {
        const i = y * row + x,
          a = x >= n ? px[i - n] : 0,
          u = y ? px[i - row] : 0,
          c = x >= n && y ? px[i - row - n] : 0,
          p = a + u - c,
          pa = Math.abs(p - a),
          pu = Math.abs(p - u),
          pc = Math.abs(p - c);
        px[i] = raw[y * (row + 1) + 1 + x] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pu && pa <= pc ? a : pu <= pc ? u : c) : 0);
      }
    }
    for (let i = 0; i < w * h; i++) for (let k = 0; k < n; k++) out[i * 4 + k] = px[i * n + k];
    return { width: w, height: h, data: out };
  }
  globalThis.ImageData = class {
    constructor(w, h) {
      this.width = w;
      this.height = h;
      this.data = new Uint8ClampedArray(w * h * 4);
    }
  };
  globalThis.createImageBitmap = async (s) => {
    const b = s instanceof Blob ? Buffer.from(await s.arrayBuffer()) : null;
    return b && b[0] === 0x89 ? { ...png(b), close() {} } : { width: 1, height: 1, close() {} };
  }; // other pictures are colour only
  globalThis.OffscreenCanvas = class {
    constructor(w, h) {
      this.width = w;
      this.height = h;
    }
    getContext() {
      let im = null;
      return { drawImage: (b) => (im = b.data ? b : null), getImageData: () => im ?? new ImageData(this.width, this.height), clearRect() {} };
    }
  };
  const vite = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  const load = (f) => vite.ssrLoadModule('/src/' + f);
  globalThis.fetch = async (u) => {
    const f = path.join(ROOT, 'public', String(u).replace(/^[./]+/, ''));
    return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 });
  };
  /** A worker of the game in this thread: say() hands it a message and gives back what it answers. */
  async function worker(file) {
    let got = [],
      wake = null;
    const self = {
      postMessage: (d) => {
        got.push(d);
        wake?.();
      },
    };
    const be = () => {
      got = [];
      Object.defineProperty(globalThis, 'self', { value: self, configurable: true, writable: true });
    };
    be();
    await load(file);
    return {
      hear: (f) => {
        be();
        f();
        return got[0];
      },
      say: async (data, answers = 1) => {
        be();
        const done = self.onmessage({ data });
        if (got.length < answers) await (done ?? new Promise((ok) => (wake = () => got.length >= answers && ok())));
        wake = null;
        return got[0];
      },
    };
  }

  // ---- the fingerprint: for each kind of thing and each place a count and a hash
  const sums = new Map();
  const round = (_, v) => (typeof v === 'number' ? Math.round(v * 1000) : ArrayBuffer.isView(v) ? Array.from(v) : v); // to the millimetre
  const sum = (kind, where, n) => {
    const k = kind + '|' + where;
    let s = sums.get(k);
    if (!s) sums.set(k, (s = { n: 0, h: crypto.createHash('sha1') }));
    s.n += n;
    return s.h;
  };
  const add = (kind, where, v, n = 1) => sum(kind, where, n).update(JSON.stringify(v, round) ?? '');
  /** For big lists of numbers (meshes, strips, ground): their bytes, as they would go to the graphics chip. */
  const raw = (h, v) => {
    if (ArrayBuffer.isView(v)) h.update(v);
    else if (v && typeof v === 'object')
      for (const k of Object.keys(v)) {
        h.update(k);
        raw(h, v[k]);
      }
    else h.update(String(v));
  };
  const span = (v, s) => Math.floor(v / s) * s;
  const square = (x, z, s = 512) => `town x ${span(x, s)}..${span(x, s) + s}, z ${span(z, s)}..${span(z, s) + s}`;
  let F; // world/valley/format.ts
  const tile = (i, k) => `valley tile ${i},${k} (x ${F.edgeOf(i)}..${F.edgeOf(i) + 1024}, z ${F.edgeOf(k)}..${F.edgeOf(k) + 1024})`;
  const where = (x, z) => (Math.abs(x) < 2048 && Math.abs(z) < 2048 ? square(x, z) : tile(F.tileAt(x), F.tileAt(z)));

  /** Lists of a plan that have a place: name: [kind, numbers per thing, which is x, which is z]. */
  const LISTS = {
    boxes: ['solid things', 7, 0, 2],
    floors: ['solid things', 7, 0, 1],
    wires: ['wires and lamps', 7, 0, 2],
    night: ['wires and lamps', 4, 0, 2],
    lamps: ['wires and lamps', 3, 0, 2],
    shops: ['wires and lamps', 7, 0, 2],
    street: ['wires and lamps', 3, 0, 2],
    rooms: ['rooms and doors', 3, 0, 2],
    doors: ['rooms and doors', 4, 0, 2],
    stalls: ['street things', 5, 0, 2],
    flues: ['rooms and doors', 3, 0, 2],
    fires: ['rooms and doors', 4, 0, 2],
  };
  /** What a worker sends as its plan. at(x, z) names the place. A list that is new or has no place is taken as a whole, so nothing is left out. */
  function plan(msg, at, all) {
    for (const [name, v] of Object.entries(msg)) {
      if (['t', 'i', 'k', 'stats', 'occ'].includes(name)) continue;
      const L = LISTS[name];
      if (L) {
        const [kind, n, x, z] = L;
        for (let q = 0; q < v.length; q += n) add(kind, at(v[q + x], v[q + z]), [name, v.slice(q, q + n)]);
      } else if (name === 'hulls') for (const h of v) add('solid things', h.length === 25 ? at(h[0], h[2]) : at(h[2], h[3]), h);
      else if (name === 'ramps') for (const r of v) add('solid things', at(r.p[0], r.p[1]), r);
      else if (name === 'halls' || name === 'seats') for (const h of v) add('rooms and doors', at(h.x, h.z), h);
      else if (name === 'anchors') for (const a of v) add('rooms and doors', at(a[1], a[2]), a);
      else add('other lists', `${all}: ${name}`, v);
    }
  }
  /** What the worker holds itself. Running numbers (id, col, no) are left out: one new house would change them everywhere. */
  function things(O, at) {
    for (const c of O.cells.values()) {
      for (const { id, col, ...h } of c.houses) add('houses', at(h.cx, h.cz), h);
      for (const { no, ...u } of c.units) add('shops', at(u.x, u.z), u);
      for (const w of c.walls) add('yard walls and gates', at(w.x0, w.z0), w);
      for (const g of c.gates) add('yard walls and gates', at(g.x, g.z), g);
      for (const p of c.poles) add('street things', at(p.x, p.z), p);
      for (const { no, ...m } of c.misc) add('street things', at(m.x, m.z), m);
    }
  }
  const DETAIL = ['meshes near', 'meshes middle', 'meshes far'],
    LODS = quick ? [2, 1] : [2, 1, 0];
  const mesh = (lod, place, d) => {
    if (d.g) raw(sum(DETAIL[lod], place, d.g.i.length / 3), [d.g, d.parked]);
  };
  /** The line of a road or river, cut by place. n numbers per point, x first and z last. */
  function line(kind, r, n) {
    const { p, y, a, b, from, ...what } = r,
      bits = new Map();
    for (let q = 0; q < p.length; q += n) {
      const k = where(p[q], p[q + n - 1]);
      let l = bits.get(k);
      if (!l) bits.set(k, (l = []));
      l.push(p.slice(q, q + n), y?.[q / n] ?? 0);
    }
    for (const [k, l] of bits) add(kind, k, [what, l]);
  }
  /** Ground heights of one square grid. */
  function ground(place, h, res, i0, k0, m) {
    const o = new Float32Array(m * m);
    for (let k = 0; k < m; k++) o.set(h.subarray((k0 + k) * res + i0, (k0 + k) * res + i0 + m), k * m);
    raw(sum('map: ground heights', place, 1), o);
  }

  // ---- load the map as the game does
  await (await load('city/index.ts')).pick(new URLSearchParams());
  F = await load('world/valley/format.ts');
  const { World } = await load('world/world.ts'),
    { pave } = await load('world/strips.ts'),
    { Town, NC, CS, HALF } = await load('world/town/layout.ts');
  const w = new World();
  await w.load();
  /** Once, and only in a child that needs it. */
  const once = (f) => {
    let p = null;
    return () => (p ??= f());
  };
  // The mesh builder carries its last random number and material over to the next cell, so the order of work would show. Start each cell clean.
  const { MB } = await load('world/town/mb.ts'),
    reset = MB.prototype.reset;
  MB.prototype.reset = function () {
    this.seed = this.layer = 0;
    this.r = this.g = this.b = 255;
    reset.call(this);
  };
  // The plan is kept by each worker; bays() is called on it once it is finished.
  let last = null;
  const bays = Town.prototype.bays;
  Town.prototype.bays = function () {
    last = this;
    return bays.call(this);
  };

  function mapData() {
    for (const r of w.roads) line('map: roads', r, 3);
    for (const r of w.rivers) line('map: rivers', r, 2);
    for (const b of w.bridges) add('map: bridges', where(b.x, b.z), b);
    for (const q of [...(w.j.walls ?? []), ...(w.valley?.walls ?? [])]) add('map: walls', where(q.p[0], q.p[1]), q);
    for (const b of [...w.buildings, ...w.ruins]) add('map: house outlines', where(b.p[0], b.p[1]), b);
    for (const t of w.light?.tiles.values() ?? []) raw(sum('map: far-off house boxes', tile(t.i, t.k), t.houses.length / 7), t.houses);
    const m = (w.res - 1) / 8;
    for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) ground(square(i * 512 - w.half, k * 512 - w.half), w.h, w.res, i * m, k * m, m + 1);
  }
  /** The road surface as it is painted on the ground of the town (green of splat_a.png). */
  function paint() {
    const n = w.splatA.width,
      m = (n - 1) / 8,
      o = new Uint8Array((m + 1) * (m + 1));
    for (let k = 0; k < 8; k++)
      for (let i = 0; i < 8; i++) {
        for (let b = 0; b <= m; b++) for (let a = 0; a <= m; a++) o[b * (m + 1) + a] = w.splatA.data[((k * m + b) * n + i * m + a) * 4 + 1];
        raw(sum('street surfaces', square(i * 512 - w.half, k * 512 - w.half), 1), o);
      }
  }
  // ---- the town: town/index.ts itself says what its worker gets
  let SPAN;
  const paved = once(async () => pave(w.splatA.data, w.splatA.width, (2 * w.half) / (w.splatA.width - 1), -w.half, -w.half, w.j.roads)); // as terrain.ts does before the town looks
  const town = once(async () => {
    await paved();
    let init = null;
    globalThis.location = { href: 'http://same/' };
    globalThis.Worker = class {
      constructor(u) {
        this.u = String(u);
      }
      postMessage(d) {
        if (this.u.includes('cells.worker')) init = d;
      }
      terminate() {}
    };
    const T = await worker('world/town/cells.worker.ts'),
      index = await load('world/town/index.ts');
    SPAN = index.SPAN;
    index.create({ world: w, scene: { add() {} }, camera: {}, assets: { base: './assets/' } });
    const lay = await T.say(init);
    return { T, lay, out: last.out };
  });
  async function townPlan() {
    const { lay, out } = await town(),
      at = (x, z) => square(x, z);
    things(out, at);
    plan(lay, at, 'town');
    // and the streets of the town
    paint();
    const beside = await worker('core/beside.worker.ts'),
      { h, far, res, half, cell, splatA, splatB, trees, j } = w;
    await beside.say({ id: 1, job: 'map', q: { h, far, res, half, cell, splatA, splatB, trees } });
    const { r, err } = await beside.say({ id: 2, job: 'roads', q: { roads: j.roads, bridges: j.bridges } });
    if (err) throw new Error(err);
    for (const s of r.strips)
      for (let v = 0; v < s.ix.length; v += 3) {
        const q = [s.ix[v], s.ix[v + 1], s.ix[v + 2]],
          x = s.p[q[0] * 3],
          z = s.p[q[0] * 3 + 2];
        add('street surfaces', square(x, z), [s.kind, q.map((i) => [s.p.slice(i * 3, i * 3 + 3), s.uv.slice(i * 2, i * 2 + 2), s.a.slice(i * 2, i * 2 + 2)])]);
      }
    add('street surfaces', 'town: ground hidden under roads', r.under);
  }
  /** The meshes of one square of the town, s metres wide: near and middle by 512 m, far by 1024 m. */
  async function townMeshes(x, z, s) {
    const { T, lay } = await town();
    for (const lod of LODS)
      if ((lod === 2) === (s === 1024))
        for (let k = (z + HALF) / CS, k1 = k + s / CS; k < k1; k += SPAN[lod])
          for (let i = (x + HALF) / CS, i1 = i + s / CS; i < i1; i += SPAN[lod]) {
            let any = false;
            for (let a = 0; a < SPAN[lod] && !any; a++)
              for (let b = 0; b < SPAN[lod]; b++)
                if (lay.occ[(k + a) * NC + i + b]) {
                  any = true;
                  break;
                }
            if (any) mesh(lod, square(x, z, s), await T.say({ t: 'cell', key: `${lod},${i},${k}`, lod, cx: i, cz: k, span: SPAN[lod] }));
          }
  }
  // ---- the valleys and the lakes, tile by tile: the ground worker feeds the village worker as in the game
  const valleys = once(async () => {
    const { SPAN: S } = await load('world/town/index.ts'),
      { CELLS } = await load('world/valley/village.types.ts'),
      { feet } = await load('world/amir/flats.ts');
    const land = await worker('world/valley/ground.worker.ts'),
      village = await worker('world/valley/village.worker.ts');
    const port = {
      onmessage: null,
      held: null,
      postMessage(d) {
        this.held = d;
      },
    };
    const rim = (p, n) => p.some((v, q) => (q % n === 0 || q % n === n - 1) && Math.abs(v) > 2048 - 130); // as valley/village.ts
    await village.say(
      { t: 'init', j: w.valley, edge: { roads: w.j.roads.filter((r) => rim(r.p, 3)), rivers: w.j.rivers.filter((r) => rim(r.p, 2)) }, port },
      0,
    );
    await land.say({ t: 'init', base: '/', j: w.valley, port, feet: w.amir ? feet(w.amir) : null }, 0);
    return { S, CELLS, land, village, port };
  });
  async function valleyTile(i, k) {
    const { S, CELLS, land, village, port } = await valleys(),
      name = tile(i, k),
      g = await land.say({ t: 'load', i, k });
    if (g.t === 'fail') throw new Error(`same: ${name}: ${g.why}`);
    const tileIn = port.held;
    ground(name, tileIn.h, F.N, 0, 0, F.N);
    for (const b of tileIn.own) add('map: house outlines', name, b);
    for (const s of g.strips) raw(sum('street surfaces', name, 1), s);
    const lay = village.hear(() => port.onmessage({ data: tileIn })),
      at = () => name;
    things(last.out, at);
    plan(lay, at, name);
    for (const lod of LODS)
      for (let cz = 0; cz < CELLS; cz += S[lod])
        for (let cx = 0; cx < CELLS; cx += S[lod]) {
          let any = false;
          for (let a = 0; a < S[lod] && !any; a++)
            for (let b = 0; b < S[lod]; b++)
              if (lay.occ[(cz + a) * CELLS + cx + b]) {
                any = true;
                break;
              }
          if (any) mesh(lod, name, await village.say({ t: 'cell', key: 0, i, k, lod, cx, cz, span: S[lod] }));
        }
    await village.say({ t: 'drop', i, k }, 0);
  }

  // ---- the pieces of work, the same list in every child
  const pieces = [mapData, townPlan];
  for (const s of [512, 1024]) for (let z = -2048; z < 2048; z += s) for (let x = -2048; x < 2048; x += s) pieces.push(() => townMeshes(x, z, s));
  for (const [i, k] of w.valley?.tiles ?? []) pieces.push(() => valleyTile(i, k));
  process.on('message', async (n) => {
    if (n < 0) {
      await vite.close();
      process.exit(0);
    }
    sums.clear();
    await pieces[n]();
    process.send({ n, sums: [...sums].map(([k, s]) => [k, s.n, s.h.digest('hex')]), errors: errors.splice(0) });
  });
  process.send({ pieces: pieces.length });
}

// ======== the parent hands out the pieces and compares
async function parent() {
  const jobs = +process.env.SAME_JOBS || Math.min(4, os.availableParallelism()),
    done = [],
    errors = [];
  let next = 0;
  await Promise.all(
    Array.from(
      { length: jobs },
      () =>
        new Promise((ok, no) => {
          const c = fork(import.meta.filename, args, { env: { ...process.env, SAME_CHILD: '1' } });
          let total = 0;
          c.on('message', (m) => {
            if (m.pieces) total = m.pieces;
            else {
              done[m.n] = m.sums;
              errors.push(...m.errors);
            }
            c.send(next < total ? next++ : -1);
          });
          c.on('exit', (code) => (code ? no(new Error('same: a part of the check stopped with ' + code)) : ok()));
        }),
    ),
  ).catch((e) => {
    console.error(e.message);
    process.exit(2);
  });
  if (errors.length) {
    process.stderr.write(
      `same: the game's code reported ${errors.length} faults, so nothing can be proved:\n  ${[...new Set(errors)].slice(0, 5).join('\n  ')}\n`,
    );
    process.exit(2);
  }

  // ---- compare
  const all = new Map();
  for (const piece of done)
    for (const [k, n, hex] of piece) {
      const s = all.get(k);
      s ? all.set(k, [s[0] + n, s[1] + hex]) : all.set(k, [n, hex]);
    }
  const now = {};
  for (const k of [...all.keys()].sort()) {
    const [kind, place] = k.split('|'),
      [n, hex] = all.get(k);
    (now[kind] ??= {})[place] = `${n} ${crypto.createHash('sha1').update(hex).digest('hex').slice(0, 10)}`;
  }
  const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null,
    secs = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
  if (!old && !args.includes('--accept')) {
    console.log('same: there is no tools/qa/same.json yet; make it with --accept');
    process.exit(2);
  }
  const changes = [],
    count = (v) => v?.split(' ')[0] ?? 'none',
    rank = (k) => (k.startsWith('map:') ? 0 : k.startsWith('meshes') ? 2 : 1);
  for (const kind of Object.keys({ ...old?.kinds, ...now })
    .filter((k) => !quick || k !== 'meshes near')
    .sort((x, y) => rank(x) - rank(y) || x.localeCompare(y))) {
    const a = old?.kinds[kind] ?? {},
      b = now[kind] ?? {};
    const places = Object.keys({ ...a, ...b })
      .filter((p) => a[p] !== b[p])
      .map((p) => `${p}: ${count(a[p]) === count(b[p]) ? `changed (still ${count(b[p])})` : `${count(a[p])} -> ${count(b[p])}`}`);
    if (places.length) changes.push([kind, places]);
  }
  const list = () =>
    changes
      .map(([kind, places]) => {
        const n = args.includes('--all') ? places.length : 3;
        return (
          `  ${kind}: ${places.length} ${places.length === 1 ? 'place' : 'places'}\n` +
          places
            .slice(0, n)
            .map((p) => `      ${p}`)
            .join('\n') +
          (places.length > n ? `\n      and ${places.length - n} more (--all lists them)` : '')
        );
      })
      .join('\n');
  const total = (kind) => Object.values(now[kind] ?? {}).reduce((s, v) => s + +count(v), 0);
  const holds = `${total('houses')} houses, ${total('shops')} shops, ${total('map: roads')} road pieces${quick ? '; near meshes not looked at' : ''}`;
  if (args.includes('--accept')) {
    fs.writeFileSync(
      BASE,
      JSON.stringify(
        { about: 'Written by tools/qa/same.mjs --accept. Do not edit; after a merge conflict, run it again.', node: process.versions.node, kinds: now },
        null,
        1,
      ) + '\n',
    );
    console.log(old ? (changes.length ? `Accepted:\n${list()}` : 'Nothing had changed.') : 'First state written.');
    console.log(`same: new state in tools/qa/same.json: ${holds} (${secs()})`);
    process.exit(0);
  }
  if (!changes.length) {
    console.log(`same: Bamyan is unchanged: ${holds} (${secs()})`);
    process.exit(0);
  }
  console.log(`same: BAMYAN CHANGED (${secs()}). Each line is a place in metres (x east, z south) and how many things it held before and now.\n${list()}`);
  if (old.node.split('.')[0] !== process.versions.node.split('.')[0])
    console.log(`Note: the state was written with Node ${old.node}, this is ${process.versions.node}.`);
  console.log('If this change is meant: node tools/qa/same.mjs --accept');
  process.exit(1);
}
