/** Builds the layout once, then geometry for one cell at a time. */
import { MB, type Geo } from './mb';
import { CS, HALF, NC, Town, type InitMsg } from './layout';
import { build } from './build';
import { houseFlues, plan } from './house';
import { shopFlues } from './shop';
import { siteFires, siteFlues } from './extras';
import { goes } from './street/goes';
import { use } from '../../city';
import bamyan from '../../city/bamyan';
let T: Town;
const m = new MB();
const post = (d: unknown, tr: Transferable[] = []) => (self as unknown as Worker).postMessage(d, tr);
self.onmessage = (e: MessageEvent) => {
  const d = e.data;
  if (d.t === 'init') {
    const t = performance.now();
    use(bamyan);
    T = new Town(d.m as InitMsg);
    const o = T.run();
    T.bays();
    T.gateways();
    const occ = new Uint8Array(NC * NC);
    for (const k of o.cells.keys()) occ[k] = 1;
    const pack = (a: number[]) => new Float32Array(a),
      flues: number[] = [],
      fires: number[] = [];
    for (const c of o.cells.values()) {
      houseFlues(c.houses, flues);
      shopFlues(c.units, flues);
      siteFlues(c.misc, flues);
      siteFires(c.misc, fires);
    }
    const doors: number[] = [],
      doorSize: number[] = [],
      leaves: number[] = [];
    for (const c of o.cells.values())
      for (const H of c.houses) {
        const R = plan(H, T),
          e = R.edges[H.fe],
          q = e?.ops.find((v) => v.t === 'd');
        if (!q) continue;
        const [x, z] = Town.pt(e, (q.x0 + q.x1) / 2, 0);
        doors.push(x, q.y0, z, Math.atan2(-e.az, e.ax));
        doorSize.push(q.x1 - q.x0, q.y1 - q.y0);
        if (H.walk !== undefined) {
          const [a, b] = Town.pt(e, (q.x0 + q.x1) / 2, -0.29);
          leaves.push(a, q.y0, b, Math.atan2(-e.az, e.ax), q.x1 - q.x0, q.y1 - q.y0, R.door, ...R.dtint);
        }
      }
    const { stalls, solid, flaps } = goes(T);
    post({
      t: 'layout',
      stalls,
      solid,
      flaps,
      doors: pack(doors),
      doorSize: pack(doorSize),
      leaves: pack(leaves),
      poles: pack([...o.cells.values()].flatMap((c) => c.poles.flatMap((p) => [p.x, p.z]))),
      flues,
      fires,
      boxes: pack(o.boxes),
      hulls: o.hulls,
      covers: pack(o.covers),
      ramps: o.ramps,
      floors: pack(o.floors),
      wires: pack(o.wires),
      night: pack(o.night),
      lamps: pack(o.lamps),
      shops: pack(o.shops),
      rooms: pack(o.rooms),
      soft: o.soft,
      halls: o.halls,
      seats: o.seats,
      street: pack(o.street),
      anchors: o.anchors,
      stats: { ...o.stats, ms: Math.round(performance.now() - t) },
      occ,
    });
  } else if (d.t === 'cell') {
    const { g, parked, covers, faces, ms } = build(m, T, d.lod, d.cx, d.cz, d.span);
    const tr = g
      ? Object.values(g as Omit<Geo, 'box'>)
          .filter((a) => ArrayBuffer.isView(a))
          .map((a) => (a as Uint8Array).buffer as ArrayBuffer)
      : [];
    if (faces) tr.push(faces.v.buffer as ArrayBuffer);
    post({ t: 'cell', key: d.key, g, parked, covers, faces, ms }, tr);
  }
};
void CS;
void HALF;
