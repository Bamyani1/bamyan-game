/** The valleys around the town: tiles of 1 x 1 km that are loaded ahead of the player and dropped behind (docs/BIGGER_MAP.md). */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { edgeOf, inCore, middleOf, TILE, tileAt, tileKey } from './format';
import type { GroundIn, GroundOut } from './ground.worker';
import { Tile } from './tile';
/** Full detail is wanted this near to the edge of a tile, and dropped again this far from it. */
const NEAR = 1400, DROP = 2200;
/** Seconds the loader looks ahead, and the most of one frame that it may use, in milliseconds. */
const AHEAD = 12, SPEND = 1.6;
interface Spot { i: number; k: number; state: 'none' | 'asked' | 'here'; tile: Tile | null; tries: number; at: number }
export function create(g: Game): System {
  const w = g.world, J = w.valley, cam = g.camera.position, spots = new Map<number, Spot>(); let W: Worker | null = null, asked = 0, acc = 1, next: Tile | null = null, vx = 0, vz = 0, ox = 1e9, oz = 0, lowT = 1e9; const inbox: GroundOut[] = [];
  const stats = { shown: 0, asked: 0, maxStep: 0, maxTile: 0 }, send = (d: GroundIn, t: Transferable[] = []) => W?.postMessage(d, t);
  const away = (s: Spot, x: number, z: number) => { const x0 = edgeOf(s.i), z0 = edgeOf(s.k); return Math.hypot(Math.max(0, x0 - x, x - x0 - TILE), Math.max(0, z0 - z, z - z0 - TILE)); };
  const tileOf = (x: number, z: number) => spots.get(tileKey(tileAt(x), tileAt(z)))?.tile ?? null;
  if (J) {
    for (const [i, k] of J.tiles) spots.set(tileKey(i, k), { i, k, state: 'none', tile: null, tries: 0, at: 0 });
    w.beyond = { heightAt: (x, z) => tileOf(x, z)?.heightAt(x, z) ?? null, cover: (set, x, z, c) => { const t = tileOf(x, z); return t ? (set ? t.d.E : t.d.A)[t.at(x, z) * 4 + c] : 0; } };
  }
  /** Which ground heights the light code sees: the picture repeats every 4 km, so each of its 16 squares shows the tile nearest to the camera. */
  const core = g.engine.uniforms.tGroundH.value as THREE.DataTexture, low = J ? squares(core) : [], shown = Array.from({ length: 16 }, (_, q) => tileKey(q & 3, q >> 2)), one = new THREE.DataTexture(new Uint16Array(256 * 256), 256, 256, THREE.RedFormat, THREE.HalfFloatType), to = new THREE.Vector2();
  const heights = () => { for (let q = 0; q < 16; q++) { const a = tileAt(cam.x), b = tileAt(cam.z), near = (v: number, m: number) => v + ((((m - v) % 4) + 6) % 4) - 2, i = near(a, q & 3), k = near(b, q >> 2), key = tileKey(i, k); if (shown[q] === key) continue; const d = inCore(i, k) ? low[k * 4 + i] : spots.get(key)?.tile?.d.low; if (!d) continue; one.image = { data: d as Uint16Array<ArrayBuffer>, width: 256, height: 256 }; one.needsUpdate = true; g.engine.renderer.copyTextureToTexture(one, core, null, to.set((q & 3) * 256, (q >> 2) * 256)); shown[q] = key; return; } };
  const plan = (dt: number) => {
    const x = cam.x, z = cam.z; { const ux = (x - ox) / dt, uz = (z - oz) / dt, q = Math.hypot(ux, uz) > 60 ? 0 : 1; /* a jump is not a drive */ vx += (ux * q - vx) * 0.3; vz += (uz * q - vz) * 0.3; ox = x; oz = z; }
    let best: Spot | null = null, bd = NEAR; const now = performance.now();
    for (const s of spots.values()) {
      let d = away(s, x, z); if (s.state === 'here' && d > DROP) { g.emit('valley:leave', { i: s.i, k: s.k }); s.tile!.drop(); if (next === s.tile) next = null; s.tile = null; s.state = 'none'; const key = tileKey(s.i, s.k); shown.forEach((q, n) => { if (q === key) shown[n] = -1; }); continue; }
      if (s.state !== 'none' || now < s.at) continue; const far = d; for (let t = AHEAD / 3; t <= AHEAD; t += AHEAD / 3) d = Math.min(d, away(s, x + vx * t, z + vz * t) + 200); d = Math.min(far, d); if (d < bd) { bd = d; best = s; }
    }
    if (best && asked < 2) { best.state = 'asked'; asked++; send({ t: 'load', i: best.i, k: best.k }); }
  };
  const take = (d: GroundOut) => { asked--; const s = spots.get(tileKey(d.i, d.k))!; if (d.t === 'fail') { s.state = 'none'; s.at = performance.now() + 2000 * 2 ** Math.min(6, s.tries++); console.warn('valley tile', d.i, d.k, d.why); return; } s.state = 'here'; s.tries = 0; s.tile = new Tile(g, g.terrain, d); stats.asked = asked; g.emit('valley:enter', { i: s.i, k: s.k }); };
  /** One small step for the nearest tile that is not finished; returns false when there is nothing to do. */
  const work = () => {
    if (inbox.length) { take(inbox.shift()!); return true; }
    if (!next) { let bd = 1e9; for (const s of spots.values()) if (s.tile && !s.tile.shown) { const d = away(s, cam.x, cam.z); if (d < bd) { bd = d; next = s.tile; } } }
    if (next) { if (next.prepare()) { next.show(true); stats.shown++; next = null; } return true; } return false;
  };
  const p = () => (typeof g.player?.position?.x === 'number' ? g.player.position : cam);
  return {
    name: 'valley',
    init() {
      if (!J) return; W = new Worker(new URL('./ground.worker.ts', import.meta.url), { type: 'module' }); W.onmessage = (e: MessageEvent<GroundOut>) => inbox.push(e.data); W.onerror = (e) => console.error('valley worker', e.message);
      send({ t: 'init', base: new URL(import.meta.env.BASE_URL, location.href).href, j: J, port: null }); (window as unknown as { __valley?: unknown }).__valley = { stats, spots, get busy() { return asked + inbox.length + (next ? 1 : 0); } };
    },
    update(dt) {
      if (!W) return; const t0 = performance.now(), at = p(); acc += dt; if (acc > 0.25) { plan(acc); acc = 0; }
      // solid ground first: it must be there before anybody can stand on it
      for (const s of spots.values()) if (s.tile && away(s, at.x, at.z) < 500 && !s.tile.solid(at.x, at.z, 450)) break;
      let room = 1; for (const s of spots.values()) if (s.tile?.shown) { room -= s.tile.detail(room); s.tile.cull(); }
      if (room > 0) { work(); } lowT += dt; if (lowT > 0.1) { lowT = 0; heights(); } const ms = performance.now() - t0; if (ms > stats.maxStep) stats.maxStep = ms; void SPEND; void middleOf;
    },
  };
}
/** The ground heights of the town for the light code, cut into tiles. */
function squares(t: THREE.DataTexture) { const all = t.image.data as unknown as Uint16Array; return Array.from({ length: 16 }, (_, q) => { const o = new Uint16Array(256 * 256); for (let k = 0; k < 256; k++) o.set(all.subarray(((q >> 2) * 256 + k) * 1024 + (q & 3) * 256, ((q >> 2) * 256 + k) * 1024 + ((q & 3) + 1) * 256), k * 256); return o; }); }
