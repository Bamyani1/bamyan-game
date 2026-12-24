import type { Surface } from '../core/types'; import type { Harvest } from './sheaves'; import { inflate, type ValleyJson } from './valley/format'; import { lightHeight, readLight, type Light } from './valley/light'; import { End } from './end';
export interface Road { cls: string; w: number; paved: boolean; oneway: boolean; name: string; a: number; b: number; /** x,y,z triples every ~5 m */ p: number[] }
export interface Building { /** mud | shop | modern | civic | mosque | construction */ k: string; h: number; /** mean and lowest ground */ y: number; lo: number; /** footprint x,z pairs */ p: number[]; /** stable random 0..1 */ s: number; n: string }
export interface WorldJson {
  half: number; height: { res: number; min: number; max: number }; far: { res: number; half: number; min: number; max: number };
  /** pts: x,z every 4 m along the face from west to east. normal points out of the rock (south). foot/top: ground height at the face and plateau height at `depth` metres into the rock. */
  cliff: { pts: number[]; normal: number[]; foot: number[]; top: number[]; depth: number; big: { s: number; x: number; z: number }; small: { s: number; x: number; z: number } };
  gholghola: number[]; rivers: { w: number; p: number[]; y: number[]; /** an irrigation channel: calm, between grassy banks */ jui?: 1 }[]; bridges: { x: number; z: number; y: number; yaw: number; w: number; len: number; /** another road meets it there: metres without railing at its corners, left start, left end, right start, right end */ cut?: number[] }[];
  nodes: [number, number, number][]; roads: Road[]; places: { n: string; /** name in Dari */ d?: string; x: number; z: number; t: Record<string, string> }[];
}
const load = async (u: string) => { const r = await fetch(import.meta.env.BASE_URL + 'data/' + u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };
const pixels = async (u: string) => { const b = await createImageBitmap(await (await load(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
/** Size and height range of far_height.bin as tools/geo/height3.py writes it. */
const FAR = { res: 2049, half: 40960, min: -1100, max: 2600 };
/** Two mapped houses (first corner) that would wall off the walk from the road up to the great niche. */
const BLOCKS_NICHE = [[-981, -672], [-983, -660]];
/** The ground outside the town square, from the valley tiles (world/valley): null where there is none. */
export interface Beyond { /** its tile is loaded */ has(x: number, z: number): boolean; heightAt(x: number, z: number): number | null; /** one byte of splat_a (0) or splat_b (1) */ cover(set: 0 | 1, x: number, z: number, c: number): number; /** the tile drawn as on the survey map, if it is loaded */ picture(i: number, k: number): ImageBitmap | null; /** sheaves and straw stacks of a loaded tile */ harvest(i: number, k: number): Harvest | null }
/** Real Bamyan: x east, z south, metres; origin in the bazaar's west end. */
export class World {
  j!: WorldJson; buildings!: Building[]; h!: Float32Array; far!: Float32Array; private farSeen: Uint16Array | null = null; res = 2049; half = 2048; cell = 2; splatA!: ImageData; splatB!: ImageData;
  /** x, y, z, kind (0 poplar, 1 willow, 2 fruit), scale, rotation */ trees!: Float32Array; private rg = new Map<number, number[]>();
  /** the valleys around the square: what they hold, and their loaded ground */ valley: ValleyJson | null = null; light: Light | null = null; beyond: Beyond | null = null; /** holds the player back where the map ends */ end: End | null = null; /** of town and valleys together; `j` has only those of the town */ roads: Road[] = []; nodes: WorldJson['nodes'] = []; rivers: WorldJson['rivers'] = []; bridges: WorldJson['bridges'] = []; places: WorldJson['places'] = [];
  /** Extra walkable surfaces (cliff galleries, bridges, stairs) can register here so AI and spawns find their floor. */
  floors: ((x: number, z: number, y: number) => number | null)[] = [];
  /** Tops of the stovepipes on the roofs, x,y,z triples per town cell. */ flues = new Map<number, number[]>();
  /** Named places published by the modules that build them (see docs/ARCHITECTURE.md). y is the walkable floor. */
  anchors = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  setAnchor(name: string, x: number, z: number, yaw = 0, y?: number) { this.anchors.set(name, { x, z, yaw, y: y ?? this.heightAt(x, z) }); }
  /** Anchor by name, or a fallback on the ground at fx, fz. */
  anchor(name: string, fx = 0, fz = 0) { return this.anchors.get(name) ?? { x: fx, z: fz, y: this.heightAt(fx, fz), yaw: 0 }; }
  /** Circles kept free of props, trees, walls and parked cars: x, z, radius. */
  clear: [number, number, number][] = [[22, -345, 18], [35, -345, 18], [48, -345, 18]];
  isClear(x: number, z: number, pad = 0) { return !this.clear.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + pad); }
  async load() {
    const [j, v0, q, b, h, f, a, s, t] = await Promise.all([load('world.json').then((r) => r.json()), load('valley/valley.json').then((r) => r.json()).catch(() => null) as Promise<ValleyJson | null>, load('valley/light.bin').then(inflate).catch(() => null), load('buildings.json').then((r) => r.json()), load('height.bin').then((r) => r.arrayBuffer()), load('far_height.bin').then((r) => r.arrayBuffer()), pixels('splat_a.png'), pixels('splat_b.png'), load('trees.bin').then((r) => r.arrayBuffer())]);
    this.j = j; this.buildings = (b as Building[]).filter((q) => !BLOCKS_NICHE.some(([x, z]) => Math.hypot(q.p[0] - x, q.p[1] - z) < 1)); this.splatA = a; this.splatB = s; this.trees = new Float32Array(t); const un = (q: ArrayBuffer, lo: number, hi: number) => { const u = new Uint16Array(q), o = new Float32Array(u.length), k = (hi - lo) / 65535; for (let i = 0; i < u.length; i++) o[i] = lo + u[i] * k; return o; };
    if (f.byteLength === 2 * FAR.res * FAR.res) this.j.far = { ...FAR }; this.res = this.j.height.res; this.half = this.j.half; this.cell = (2 * this.half) / (this.res - 1); this.h = un(h, this.j.height.min, this.j.height.max); this.far = un(f, this.j.far.min, this.j.far.max); if (f.byteLength === 2 * FAR.res * FAR.res) this.farSeen = new Uint16Array(f);
    const v = q ? v0 : null; this.valley = v; this.light = v && q ? readLight(q, v) : null; this.end = v && new End(v.tiles); const both = <K extends 'roads' | 'nodes' | 'rivers' | 'bridges' | 'places'>(k: K) => (v ? [...this.j[k], ...v[k]] : this.j[k]) as WorldJson[K]; this.nodes = both('nodes'); this.rivers = both('rivers'); this.bridges = both('bridges'); this.places = both('places'); this.setRoads(both('roads'));
  }
  setRoads(roads: Road[]) {
    this.roads = roads; this.rg.clear(); roads.forEach((r, i) => { for (let k = 0; k < r.p.length; k += 3) { const c = this.key(r.p[k], r.p[k + 2]); let q = this.rg.get(c); if (!q) this.rg.set(c, (q = [])); q.push(i, k); } });
  }
  private key(x: number, z: number) { return Math.floor((x + 4096) / 32) * 1024 + Math.floor((z + 4096) / 32); }
  /** Terrain height (no buildings, bridges or cliff galleries). */
  heightAt(x: number, z: number) {
    const H = this.half; if (this.beyond && (x > H || x < -H || z > H || z < -H)) { const y = this.beyond.heightAt(x, z); if (y !== null) return y; } if (this.light && (x > H || x < -H || z > H || z < -H)) { const y = lightHeight(this.light, x, z); return y ?? this.farAt(x, z); }
    const n = this.res, fx = Math.min(n - 1.001, Math.max(0, (x + this.half) / this.cell)), fz = Math.min(n - 1.001, Math.max(0, (z + this.half) / this.cell)); const i = fx | 0, k = fz | 0, u = fx - i, v = fz - k, h = this.h, o = k * n + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v;
  }
  /** Height of the far ground, outside the town and the valleys. */
  private farAt(x: number, z: number) { const { half: H, res: n } = this.j.far, c = (n - 1) / (2 * H), a = Math.min(n - 1.001, Math.max(0, (x + H) * c)), b = Math.min(n - 1.001, Math.max(0, (z + H) * c)), i = a | 0, k = b | 0, u = a - i, v = b - k, f = this.far, o = k * n + i; return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + n] * (1 - u) + f[o + n + 1] * u) * v; }
  /** True where no far ground within hx, hz metres of the spot can be seen from the play area (odd values in far_height.bin mark ground that can). */
  farHidden(x: number, z: number, hx = Math.abs(x) > 7168 ? 330 : 64, hz = Math.abs(z) > 7168 ? 330 : 64) { const s = this.farSeen; if (!s) return false; const n = this.j.far.res, H = this.j.far.half, c = (2 * H) / (n - 1), i0 = Math.max(0, Math.floor((x - hx + H) / c) - 1), i1 = Math.min(n - 1, Math.ceil((x + hx + H) / c) + 1), k0 = Math.max(0, Math.floor((z - hz + H) / c) - 1), k1 = Math.min(n - 1, Math.ceil((z + hz + H) / c) + 1); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) if (s[k * n + i] & 1) return false; return true; }
  /** Highest registered floor at or below y + 1, or the terrain. */
  floorAt(x: number, z: number, y = 1e9) { let b = this.heightAt(x, z); for (const f of this.floors) { const q = f(x, z, y); if (q !== null && q > b && q <= y + 1) b = q; } return b; }
  /** True where the ground is there in full detail. */
  known(x: number, z: number) { const H = this.half; return (x < H && x > -H && z < H && z > -H) || !!this.beyond?.has(x, z); }
  slopeAt(x: number, z: number) { const e = 1.5; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  private px(im: ImageData, x: number, z: number, c: number) { const H = this.half; if (this.beyond && (x > H || x < -H || z > H || z < -H)) return this.beyond.cover(im === this.splatA ? 0 : 1, x, z, c) / 255; const i = Math.min(im.width - 1, Math.max(0, Math.round((x + this.half) / this.cell))), k = Math.min(im.height - 1, Math.max(0, Math.round((z + this.half) / this.cell))); return im.data[(k * im.width + i) * 4 + c] / 255; }
  /** 0..1 road surface. */ roadAt(x: number, z: number) { return this.px(this.splatA, x, z, 1); }
  /** 0..1 irrigated field cover. */ fieldAt(x: number, z: number) { return this.px(this.splatA, x, z, 0); }
  /** 1 potato, 2 wheat, 3 clover, 4 ploughed, 5 orchard (only meaningful where fieldAt > 0.5). */ cropAt(x: number, z: number) { return Math.round((this.px(this.splatB, x, z, 0) * 255) / 40); }
  /** Metres to the plot edge, up to 6. */ plotEdgeAt(x: number, z: number) { return this.px(this.splatB, x, z, 1) * 6; }
  wetAt(x: number, z: number) { return this.px(this.splatA, x, z, 2); }
  urbanAt(x: number, z: number) { return this.px(this.splatB, x, z, 2); }
  nearestRoad(x: number, z: number, max = 40, minW = 0): { road: Road; index: number; k: number; dist: number } | null {
    let b = max, r: { road: Road; index: number; k: number; dist: number } | null = null; const n = Math.ceil(max / 32);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const q = this.rg.get(this.key(x + i * 32, z + j * 32)); if (q) for (let m = 0; m < q.length; m += 2) { const rd = this.roads[q[m]]; if (rd.w < minW) continue; const p = rd.p, k = q[m + 1]; const d = Math.hypot(p[k] - x, p[k + 2] - z); if (d < b) { b = d; r = { road: rd, index: q[m], k, dist: d }; } } }
    return r;
  }
  surfaceAt(x: number, z: number): Surface {
    if (this.wetAt(x, z) > 0.98) return 'water'; if (this.px(this.splatA, x, z, 1) > 0.5) { const r = this.nearestRoad(x, z, 12); return r?.road.paved ? 'asphalt' : 'dirt'; }
    if (this.fieldAt(x, z) > 0.5) return this.cropAt(x, z) === 4 ? 'dirt' : 'grass'; if (this.wetAt(x, z) > 0.3) return 'gravel'; return this.slopeAt(x, z) > 0.55 ? 'rock' : 'dirt';
  }
  place(name: string) { return this.places.find((p) => p.n === name); }
}
