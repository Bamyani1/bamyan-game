/** Builds the layout once, then geometry for one cell at a time. */
import { MB, type Geo } from './mb';
import { CS, HALF, NC, Town, type InitMsg } from './layout';
import { gate, house, houseFlues, plan, wall } from './house';
import { shopFlues, unit } from './shop';
import { misc, pole, siteFlues } from './extras';
import { yardThing } from './yards/things';
import { FAR, SITES } from './sites_build';
let T: Town; const m = new MB(); const BIG = new Set(['teahouse', 'depot', 'garage', 'police', 'bridge', ...Object.keys(SITES)]);
/** span: cells per side merged into one mesh (1 for full detail). */
function build(lod: number, cx: number, cz: number, span: number) {
  m.reset(); m.rec = !lod; const parked: number[] = []; const t = performance.now(); for (let k = cz; k < cz + span; k++) for (let i = cx; i < cx + span; i++) { const c = T.out.cells.get(k * NC + i); if (!c) continue; m.cx = i; m.cz = k; const safe = (f: () => void) => { try { f(); } catch (e) { console.error('town build', i, k, e); } m.weather(); m.glow = 0; m.cast = 2; m.world(); };
    for (const h of c.houses) safe(() => house(m, h, T, lod)); for (const w of c.walls) if (lod < 2 || w.k !== 4) safe(() => wall(m, w, T, lod)); for (const g of c.gates) if (lod < 2) safe(() => gate(m, g, lod)); for (const u of c.units) safe(() => unit(m, u, T, lod)); for (const o of c.misc) { m.cast = BIG.has(o.t) ? 2 : 1; if (lod < 2 || o.t === 'teahouse' || o.t === 'depot' || o.t === 'garage' || o.t === 'bridge' || FAR.has(o.t)) safe(() => yardThing(m, o, T, lod) || misc(m, o, T, SITES[o.t] ? lod : Math.min(1, lod), parked)); m.cast = 2; } for (const p of c.poles) if (lod < 2) safe(() => pole(m, p, lod)); }
  const g = m.take(); return { g, parked, ms: performance.now() - t };
}
const post = (d: unknown, tr: Transferable[] = []) => (self as unknown as Worker).postMessage(d, tr);
self.onmessage = (e: MessageEvent) => { const d = e.data; if (d.t === 'init') { const t = performance.now(); T = new Town(d.m as InitMsg); const o = T.run(); T.bays(); const occ = new Uint8Array(NC * NC); for (const k of o.cells.keys()) occ[k] = 1; const pack = (a: number[]) => new Float32Array(a), flues: number[] = []; for (const c of o.cells.values()) { houseFlues(c.houses, flues); shopFlues(c.units, flues); siteFlues(c.misc, flues); } const doors: number[] = [], doorSize: number[] = [], leaves: number[] = []; for (const c of o.cells.values()) for (const H of c.houses) { const R = plan(H, T), e = R.edges[H.fe], q = e?.ops.find((v) => v.t === 'd'); if (!q) continue; const [x, z] = Town.pt(e, (q.x0 + q.x1) / 2, 0); doors.push(x, q.y0, z, Math.atan2(-e.az, e.ax)); doorSize.push(q.x1 - q.x0, q.y1 - q.y0); if (H.walk !== undefined) { const [a, b] = Town.pt(e, (q.x0 + q.x1) / 2, -0.29); leaves.push(a, q.y0, b, Math.atan2(-e.az, e.ax), q.x1 - q.x0, q.y1 - q.y0, R.door, ...R.dtint); } } post({ t: 'layout', doors: pack(doors), doorSize: pack(doorSize), leaves: pack(leaves), flues, boxes: pack(o.boxes), hulls: o.hulls, ramps: o.ramps, floors: pack(o.floors), wires: pack(o.wires), night: pack(o.night), lamps: pack(o.lamps), rooms: pack(o.rooms), soft: o.soft, halls: o.halls, seats: o.seats, street: pack(o.street), anchors: o.anchors, stats: { ...o.stats, ms: Math.round(performance.now() - t) }, occ }); }
  else if (d.t === 'cell') { const { g, parked, ms } = build(d.lod, d.cx, d.cz, d.span); const tr = g ? Object.values(g as Omit<Geo, 'box'>).filter((a) => ArrayBuffer.isView(a)).map((a) => (a as Uint8Array).buffer as ArrayBuffer) : []; post({ t: 'cell', key: d.key, g, parked, ms }, tr); } };
void CS; void HALF;
