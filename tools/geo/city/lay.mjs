// Lays out the tiles of a city in Node with the game's own workers (as tools/qa/same.mjs does for Bamyan). open(city, fit) loads the game; fit(record) may change the record of the city first. tile(i, k) gives the finished Town of that tile.
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite';
export const ROOT = path.resolve(import.meta.dirname, '../../..');
export async function open(id = 'kabul', fit = () => {}) {
  globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { drawImage() {}, getImageData: () => new ImageData(this.width, this.height), clearRect() {} }; } };
  globalThis.fetch = async (u) => { const f = path.join(ROOT, 'public', String(u).replace(/^[./]+/, '')); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 }); };
  const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } }), load = (f) => vite.ssrLoadModule('/src/' + f);
  async function worker(file) {
    let got = [], wake = null; const self = { postMessage: (d) => { got.push(d); wake?.(); } }, be = () => { got = []; Object.defineProperty(globalThis, 'self', { value: self, configurable: true, writable: true }); };
    be(); await load(file);
    return { hear: (f) => { be(); f(); return got[0]; }, say: async (data, answers = 1) => { be(); const done = self.onmessage({ data }); if (got.length < answers) await (done ?? new Promise((ok) => (wake = () => got.length >= answers && ok()))); wake = null; return got[0]; } };
  }
  const city = await (await load('city/index.ts')).pick(new URLSearchParams('city=' + id)); fit(city);
  const { World } = await load('world/world.ts'), { Town } = await load('world/town/layout.ts'), w = new World(); await w.load(city);
  let last = null; const bays = Town.prototype.bays; Town.prototype.bays = function () { last = this; return bays.call(this); };
  const land = await worker('world/valley/ground.worker.ts'), village = await worker('world/valley/village.worker.ts'), port = { onmessage: null, held: null, postMessage(d) { this.held = d; } };
  await village.say({ t: 'init', j: w.valley, edge: { roads: [], rivers: [] }, port, city }, 0); await land.say({ t: 'init', base: '/', j: w.valley, port, feet: null, city: city.tiles }, 0);
  return {
    city, w, load, Town, village, tiles: w.valley.tiles.map(([i, k]) => [i, k]), close: () => vite.close(),
    async tile(i, k) {
      const g = await land.say({ t: 'load', i, k }); if (g.t === 'fail') throw new Error(g.why); const d = port.held, t0 = performance.now(), out = village.hear(() => port.onmessage({ data: d })), T = last, own = new Set();
      for (const c of T.out.cells.values()) for (const H of c.houses) own.add(H);
      return { T, out, own, land: g, X: T.ox, Z: T.oz, ms: performance.now() - t0 };
    },
  };
}
