import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import type { Mixer } from './mixer';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 1 inside the hours a..b with soft edges of `e` hours. */
const hours = (h: number, a: number, b: number, e = 1) => step(a - e, a + e, h) * (1 - step(b - e, b + e, h));
const CELL = 32, key = (x: number, z: number) => Math.floor((x + 4096) / CELL) * 1024 + Math.floor((z + 4096) / CELL);
type Bed = 'wind' | 'wind_high' | 'leaves' | 'crickets' | 'bazaar' | 'birds';
const BEDS: Bed[] = ['wind', 'wind_high', 'leaves', 'crickets', 'bazaar', 'birds'];
const RAYS = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.71, 0], [-0.7, 0.71, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

/** Work heard from its own spot: loop, x, z, metres above the ground, level, full level within, heard within, hours. */
const WORK: [string, number, number, number, number, number, number, number, number][] = [
  // treadle machines stand in the open tailor shops of the town layout
  ['sewing', 75, -208, 0.8, 0.6, 2.5, 28, 8, 18], ['sewing', 198, -219, 0.8, 0.6, 2.5, 28, 8.5, 17.5], ['sewing', 305, -250, 0.8, 0.6, 2.5, 28, 8, 18], ['sewing', 568, -240, 0.8, 0.6, 2.5, 28, 8, 17], ['sewing', 1104, -184, 0.8, 0.6, 2.5, 28, 8, 18],
  // behind the shops, for the hours without town power
  ['generator', 160, -275, 0.6, 0.5, 7, 110, 9, 21.5], ['generator', 700, -330, 0.6, 0.5, 7, 110, 9, 21.5],
  // shopkeepers sweep before they open
  ['broom', 96, -198, 0.3, 0.55, 3.5, 40, 5.8, 7.8], ['broom', 224, -234, 0.3, 0.55, 3.5, 40, 6.2, 8.2], ['broom', 652, -250, 0.3, 0.55, 3.5, 40, 6, 8],
];
const AROUND = [[130, 0], [-130, 0], [0, 130], [0, -130], [92, 92], [-92, 92], [92, -92], [-92, -92]];

/** Beds and distant one-shots that follow the place, the height and the hour. */
export class Ambience {
  private trees = new Map<number, number>(); private river: Float32Array = new Float32Array(0); private bed: Partial<Record<Bed, LoopHandle>> = {}; private lev: Record<Bed, number> = { wind: 0, wind_high: 0, leaves: 0, crickets: 0, bazaar: 0, birds: 0 }; private quiet: Record<Bed, number> = { wind: 0, wind_high: 0, leaves: 0, crickets: 0, bazaar: 0, birds: 0 };
  private rv: LoopHandle | null = null; private rp = new THREE.Vector3(); private rs = { vol: 0, pos: this.rp }; private bs = { vol: 0 }; private radios: { x: number; z: number; y: number; h: LoopHandle | null }[] = []; private forges: { x: number; z: number; y: number }[] = [];
  private work = WORK.map(([name, x, z, up, vol, ref, reach, a, b]) => ({ name, x, z, y: 0, up, vol, ref, reach, a, b, h: null as LoopHandle | null })); private t = 0; private rayT = 0; private ray = 0; private hit = new Float32Array(RAYS.length).fill(99); private o = new THREE.Vector3(); private next = { bird: 2, dog: 8, rooster: 5, herd: 12, donkey: 40, hammer: 3 }; indoor = 0; cave = 0; niche = 0; info: Record<string, number> = {};
  constructor(private g: Game, private m: Mixer) {}
  init() {
    const w = this.g.world, t = w.trees; if (t) for (let i = 0; i + 5 < t.length; i += 6) { const k = key(t[i], t[i + 2]); this.trees.set(k, (this.trees.get(k) ?? 0) + (t[i + 3] === 0 ? 1 : 0.6)); }
    const pts: number[] = []; for (const r of w.j.rivers) { const n = r.p.length / 2; for (let i = 0; i < n; i += 2) pts.push(r.p[i * 2], r.y[i] ?? w.heightAt(r.p[i * 2], r.p[i * 2 + 1]), r.p[i * 2 + 1], r.w); } this.river = new Float32Array(pts);
    const by = (x: number, z: number) => { const r = w.nearestRoad(x, z, 60, 4); const q = r ? r.road.p : null, i = r?.k ?? 0; return q ? { x: q[i], z: q[i + 2] - 7, y: w.heightAt(q[i], q[i + 2] - 7) + 2 } : { x, z, y: w.heightAt(x, z) + 2 }; };
    for (const x of [120, 610, 1010]) this.radios.push({ ...by(x, -245), h: null }); const tin = w.anchors.get('tinsmith_seat'); this.forges.push(tin ? { x: tin.x, y: tin.y + 0.5, z: tin.z } : by(300, -250), by(820, -250)); for (const k of this.work) k.y = w.heightAt(k.x, k.z) + k.up; const a = w.anchors.get('teahouse_door'); if (a) this.radios.push({ x: a.x, y: a.y + 2, z: a.z, h: null });
  }
  private set(b: Bed, v: number, dt: number) {
    this.lev[b] += (v - this.lev[b]) * Math.min(1, dt * 1.6); const l = this.lev[b]; let h = this.bed[b]; if (l > 0.012) { this.quiet[b] = 0; if (!h && this.m.has(b)) h = this.bed[b] = this.m.loop(b, { vol: 0 }); } else if (h && (this.quiet[b] += dt) > 4) { h.stop(0.5); this.bed[b] = undefined; return; } if (h) { this.bs.vol = l; h.set(this.bs); }
  }
  /** Distant sound in a random direction, softer than its table entry when far. */
  private far(name: string, lo: number, hi: number, vol: number, up = 1.5) { const a = Math.random() * 6.2832, d = lo + Math.random() * (hi - lo), x = this.m.lx + Math.cos(a) * d, z = this.m.lz + Math.sin(a) * d; this.m.shot(name, vol, 1, true, x, this.g.world.heightAt(x, z) + up, z); }
  private due(k: keyof Ambience['next'], dt: number, mean: number) { if ((this.next[k] -= dt) > 0) return false; this.next[k] = mean * (0.45 + Math.random() * 1.1); return true; }
  update(dt: number) {
    const g = this.g, w = g.world, m = this.m; this.o.set(m.lx, m.ly, m.lz); const pp = g.player.position; if (typeof pp?.x === 'number') this.o.set(pp.x, pp.y + 1.6, pp.z); const o = this.o;
    if ((this.rayT -= dt) <= 0) { this.rayT = 0.06; const r = g.physics.raycast(o, RAYS[this.ray], 20); this.hit[this.ray] = r ? r.dist : 99; this.ray = (this.ray + 1) % RAYS.length; }
    if ((this.t -= dt) > 0) return; const e = 0.2 - this.t; this.t = 0.2;
    const x = m.lx, z = m.lz, H = g.sky?.time ?? 12, h = this.hit, inMap = Math.abs(x) < w.half && Math.abs(z) < w.half;
    // Shelter: a low ceiling and walls close by. Inside the cliff it rings; in a mud house it only dulls.
    let walls = 0; for (let i = 1; i < 5; i++) if (h[i] < 14) walls++; const roof = h[0] < 9 ? 1 : 0, close = roof * step(1, 3.5, walls + (h[5] < 9 ? 0.5 : 0) + (h[6] < 9 ? 0.5 : 0)); this.indoor += (close - this.indoor) * Math.min(1, e * 4);
    const cl = w.j.cliff; let cd = 1e9; for (let i = 0; i < cl.pts.length; i += 8) cd = Math.min(cd, Math.hypot(cl.pts[i] - o.x, cl.pts[i + 1] - o.z)); const nearCliff = 1 - step(35, 60, cd); this.cave = this.indoor * (0.3 + 0.7 * nearCliff); const nb = Math.hypot(cl.big.x - o.x, cl.big.z - o.z), ns = Math.hypot(cl.small.x - o.x, cl.small.z - o.z); this.niche = Math.max(1 - step(14, 42, nb), 0.8 * (1 - step(10, 30, ns)), 0.18 * (1 - step(30, 90, cd))) * (1 - this.indoor); m.space(this.cave, this.niche, this.indoor);
    // Exposure: how far the listener stands above the lowest ground around.
    let low = 1e9; for (const [i, j] of AROUND) low = Math.min(low, w.heightAt(o.x + i, o.z + j)); const high = step(12, 48, o.y - low), day = hours(H, 6, 19.2), night = 1 - hours(H, 5.4, 19.8), gust = 0.8 + 0.2 * Math.sin(g.time * 0.11) * Math.sin(g.time * 0.043);
    let tree = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) tree += (this.trees.get(key(x + i * CELL, z + j * CELL)) ?? 0) * (i || j ? 0.35 : 1); tree = clamp(tree / 26);
    const urban = inMap ? w.urbanAt(x, z) : 0; let field = 0; if (inMap) field = (w.fieldAt(x, z) + w.fieldAt(x + 30, z) + w.fieldAt(x - 30, z) + w.fieldAt(x, z + 30) + w.fieldAt(x, z - 30)) / 5;
    const zr = x < -46 ? -201 : x > 1274 ? -123 : x > 900 ? -210 : -245, bz = Math.hypot(Math.max(0, -46 - x, x - 1274), Math.max(0, Math.abs(z - zr) - 25)), market = (1 - step(15, 130, bz)) * (0.35 + 0.65 * clamp(urban * 1.4)) * hours(H, 7.3, 18.8);
    this.set('wind', (0.42 + 0.3 * high) * gust * (1 - 0.35 * market), e); this.set('wind_high', 0.95 * high * gust, e); this.set('leaves', 0.8 * tree * gust, e); this.set('crickets', 0.75 * night * clamp(field * 1.2 + tree * 0.4) * (1 - 0.6 * urban), e); this.set('bazaar', 0.95 * market, e); this.set('birds', 0.55 * hours(H, 5.6, 9.5, 0.8) * clamp(tree * 1.2 + field * 0.4) * (1 - market), e);
    // River: one source at the nearest point of the water.
    let bd = 1e9, bi = -1; const R = this.river; for (let i = 0; i < R.length; i += 4) { const d = (R[i] - x) ** 2 + (R[i + 2] - z) ** 2; if (d < bd) { bd = d; bi = i; } } bd = Math.sqrt(bd); if (bi >= 0 && bd < 140) { if (!this.rv) { this.rp.set(R[bi], R[bi + 1], R[bi + 2]); this.rv = m.loop('river', { pos: this.rp, vol: 0, ref: 9 }); } const k = Math.min(1, e * 3); this.rp.x += (R[bi] - this.rp.x) * k; this.rp.y += (R[bi + 1] - this.rp.y) * k; this.rp.z += (R[bi + 2] - this.rp.z) * k; this.rs.vol = (1 - step(90, 135, bd)) * clamp(0.45 + R[bi + 3] / 18) * (1 + 0.3 * (inMap ? w.wetAt(x, z) : 0)); this.rv.set(this.rs); } else if (this.rv) { this.rv.stop(1); this.rv = null; }
    for (const r of this.radios) { const d = Math.hypot(r.x - x, r.z - z), on = d < 60 && H > 7 && H < 21; if (on && !r.h) { this.rp2.set(r.x, r.y, r.z); r.h = m.loop('radio', { pos: this.rp2, vol: 0.42, ref: 3 }); } else if (!on && r.h && (d > 75 || H < 7 || H > 21)) { r.h.stop(1.5); r.h = null; } }
    for (const k of this.work) { const d = Math.hypot(k.x - x, k.z - z), open = H > k.a && H < k.b; if (open && d < k.reach && !k.h) { this.rp2.set(k.x, k.y, k.z); k.h = m.loop(k.name, { pos: this.rp2, vol: k.vol, ref: k.ref }); } else if (k.h && (!open || d > k.reach * 1.25)) { k.h.stop(1.5); k.h = null; } }
    const out = 1 - 0.8 * this.indoor; if (day > 0.3 && this.due('bird', e, 5 - 3 * hours(H, 5.5, 9))) { const q = Math.random(); if (field > 0.35 && q < 0.5) this.far('bird_lark', 18, 60, 0.8 * out, 22); else if (tree > 0.12 || urban > 0.3) this.far(q > 0.88 && tree > 0.1 ? 'bird_magpie' : 'bird_sparrow', 8, 34, out, 5); }
    const live = clamp(0.25 + urban + field * 0.5); if (this.due('dog', e, night > 0.5 ? 22 : 60) && Math.random() < live) this.far('dog', 90, 260, 0.9 * out); if (this.due('rooster', e, 14 + 60 * (1 - hours(H, 4.6, 8.6))) && H > 4 && H < 17 && Math.random() < live) this.far('rooster', 60, 200, 0.9 * out);
    if (this.due('herd', e, 38) && day > 0.4 && field > 0.2 && urban < 0.6) this.far('sheep', 45, 130, out); if (this.due('donkey', e, 170) && day > 0.4 && Math.random() < live) this.far('donkey', 90, 260, out);
    if (this.due('hammer', e, 5) && hours(H, 8, 17.5) > 0.5) for (const f of this.forges) if (Math.hypot(f.x - x, f.z - z) < 170) { const q = Math.random(); m.shot(q < 0.12 ? 'snips' : q < 0.22 ? 'sheet' : 'hammer', 0.8, 1, true, f.x, f.y, f.z); break; }
    const n = this.info; n.high = high; n.tree = tree; n.field = field; n.urban = urban; n.market = market; n.river = bd; n.indoor = this.indoor; n.cave = this.cave; n.niche = this.niche; for (const b of BEDS) n[b] = this.lev[b];
  }
  private rp2 = new THREE.Vector3();
}
