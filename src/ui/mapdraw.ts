/** The survey map: relief painted once from the real terrain, everything else as lines and shapes that stay sharp at any zoom. */
import type { World } from '../world/world';
import { ValleyMap } from './valleymap';
import { here } from '../city';
export const M = {
  water: '#3a78b4',
  road: '#fffaf0',
  casing: '#a08a6a',
  paved: '#ffffff',
  house: '#b9966f',
  civic: '#8a5b3c',
  mosque: '#2f8f84',
  route: '#b8301f',
  you: '#1f4480',
  ink: '#2c1d14',
};
export interface View {
  cx: number;
  cz: number;
  /** px per metre */ s: number;
  w: number;
  h: number;
  rot?: number;
  /** screen px per css px */ d?: number;
}
/** What the map shows; the player switches these on the map screen. */
export interface Layers {
  relief: boolean;
  trees: boolean;
  houses: boolean;
  names: boolean;
  life: boolean;
}
interface Cell {
  house: Path2D;
  shop: Path2D;
  civic: Path2D;
  care: Path2D;
  learn: Path2D;
  mosque: Path2D;
  tree: Path2D;
  thin: Path2D;
  thick: Path2D;
  plot: Path2D;
}
interface Way {
  p: Path2D;
  pts: number[];
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  w: number;
  cls: string;
  name: string;
  /** on a flyover: drawn over the others, with dark edges */ dk: boolean;
  /** a race track that he has not found yet stays off the map */ track?: { seen: boolean };
}
const CELL = 256,
  cellAt = (v: number) => Math.floor((v + 16384) / CELL),
  FOOT = new Set(['path', 'footway', 'steps', 'pedestrian']);
/** Road colours by class, widest road last. */
const WAY: Record<string, [string, string, number, number]> = {
  track: ['#8a6238', '', 0, 1.2],
  path: ['#a4502c', '', 0, 1.1],
  footway: ['#a4502c', '', 0, 1.1],
  steps: ['#a4502c', '', 0, 1.4],
  service: ['#fffdf6', '#ab9777', 1, 1.2],
  residential: ['#fffdf6', '#9c8767', 2, 1.6],
  unclassified: ['#fffdf6', '#937d5c', 3, 2.2],
  raceway: ['#6a686b', '#2f2c2a', 4, 3],
  tertiary: ['#fdf3c4', '#8f7747', 4, 2.8],
  secondary: ['#fbe08e', '#8d6d33', 5, 3.4],
  primary: ['#f3b45c', '#8a5423', 6, 4.4],
};
const AREA: Record<string, [string, string]> = {
  airport: ['rgba(214,208,204,.7)', '#94887e'],
  school: ['rgba(240,226,150,.6)', '#a8904a'],
  university: ['rgba(240,226,150,.6)', '#a8904a'],
  hospital: ['rgba(238,190,176,.7)', '#b06a58'],
  park: ['rgba(150,190,120,.75)', '#6d8c4c'],
  grass: ['rgba(168,196,126,.75)', '#7d9556'],
  pitch: ['rgba(120,176,112,.9)', '#f8f4e6'],
  parking: ['rgba(206,204,206,.85)', '#8c8a90'],
  fuel: ['rgba(206,204,206,.85)', '#8c8a90'],
  ruins: ['rgba(176,120,84,.28)', '#8a4a2a'],
  yard: ['rgba(214,200,176,.6)', '#a08a6a'],
};
export const RUNWAY: [number, number, number, number] = [-2040, 1893, -21, 1162];
const poly = (p: Path2D, a: number[]) => {
  p.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]);
};
export class MapArt {
  base!: HTMLCanvasElement;
  private cells = new Map<number, Cell>();
  private roads: Way[] = [];
  private rivers: { p: Path2D; w: number; pts: number[]; x0: number; x1: number; z0: number; z1: number }[] = [];
  /** the land around the town */ valley: ValleyMap;
  private ghol = new Path2D();
  private cliff = new Path2D();
  private teeth = new Path2D();
  private areas: { k: string; p: Path2D }[] = [];
  private walls = new Path2D();
  private runway = new Path2D();
  private tags: [number, number, number, string][] = [];
  private lined = false;
  layers: Layers = { relief: true, trees: true, houses: true, names: true, life: true };
  /** ground: from relief.ts */
  constructor(
    private w: World,
    ground: Uint8ClampedArray<ArrayBuffer>,
  ) {
    const n = Math.sqrt(ground.length / 4),
      c = (this.base = document.createElement('canvas'));
    c.width = c.height = n;
    c.getContext('2d')!.putImageData(new ImageData(ground, n, n), 0, 0);
    this.valley = new ValleyMap(w);
    this.paths();
  }
  private cell(x: number, z: number) {
    const k = cellAt(x) * 1000 + cellAt(z);
    let c = this.cells.get(k);
    if (!c) {
      const p = () => new Path2D();
      this.cells.set(k, (c = { house: p(), shop: p(), civic: p(), care: p(), learn: p(), mosque: p(), tree: p(), thin: p(), thick: p(), plot: p() }));
      this.valley.fill(c, cellAt(x) * CELL - 16384, cellAt(z) * CELL - 16384, CELL);
    }
    return c;
  }
  private paths() {
    const j = this.w.j;
    for (const r of [...this.w.rivers, ...(j.streams ?? [])]) {
      const p = new Path2D(),
        b = [1e9, -1e9, 1e9, -1e9];
      poly(p, r.p);
      r.p.forEach((v, i) => {
        const o = i & 1 ? 2 : 0;
        b[o] = Math.min(b[o], v);
        b[o + 1] = Math.max(b[o + 1], v);
      });
      this.rivers.push({ p, w: r.w, pts: r.p, x0: b[0], x1: b[1], z0: b[2], z1: b[3] });
    }
    this.rivers.sort((a, b) => a.w - b.w);
    for (const [r, track] of [...this.w.roads.map((r) => [r, undefined] as const), ...this.w.tracks.map((t) => [t.road, t] as const)]) {
      const p = new Path2D(),
        pts: number[] = [];
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < r.p.length; i += 3) {
        const a = r.p[i],
          b = r.p[i + 2];
        p.lineTo(a, b);
        pts.push(a, b);
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        z0 = Math.min(z0, b);
        z1 = Math.max(z1, b);
      }
      this.roads.push({ p, pts, x0, x1, z0, z1, w: r.w, cls: WAY[r.cls] ? r.cls : 'residential', name: here.core ? r.name : (r.en ?? ''), track, dk: r.dk !== undefined });
    }
    this.roads.sort((a, b) => +a.dk - +b.dk || WAY[a.cls][2] - WAY[b.cls][2] || a.w - b.w);
    for (const b of this.w.buildings) {
      const c = this.cell(b.p[0], b.p[1]),
        k = b.c ?? '',
        p =
          b.k === 'mosque' || k === 'mosque'
            ? c.mosque
            : k === 'hospital' || k === 'clinic'
              ? c.care
              : k === 'school' || k === 'university'
                ? c.learn
                : b.k === 'shop' || k === 'shop' || k === 'workshop'
                  ? c.shop
                  : b.k === 'civic' || b.k === 'modern'
                    ? c.civic
                    : c.house;
      poly(p, b.p);
      p.closePath();
    }
    const T = this.w.trees;
    for (let t = 0; t < T.length; t += 6) {
      const p = this.cell(T[t], T[t + 2]).tree,
        r = T[t + 3] > 0.5 ? 2.4 : 1.5;
      p.moveTo(T[t] + r, T[t + 2]);
      p.arc(T[t], T[t + 2], r, 0, 6.3);
    }
    for (const a of j.areas ?? []) {
      if (a.k === 'cemetery') continue;
      const p = new Path2D();
      poly(p, a.p);
      p.closePath();
      this.areas.push({ k: a.k, p });
    }
    for (const q of [...(j.walls ?? []), ...(this.w.valley?.walls ?? [])]) poly(this.walls, q.p);
    if (this.w.core) {
      const [a, b, c, d] = RUNWAY,
        l = Math.hypot(c - a, d - b),
        u = (-(d - b) / l) * 15,
        v = ((c - a) / l) * 15;
      poly(this.runway, [a + u, b + v, c + u, d + v, c - u, d - v, a - u, b - v]);
      this.runway.closePath();
    }
    j.gholghola.forEach((_, i) => {
      if (!(i & 1)) this.ghol.lineTo(j.gholghola[i], j.gholghola[i + 1]);
    });
    this.ghol.closePath();
    const C = j.cliff.pts,
      n = j.cliff.normal;
    for (let i = 0; i < C.length; i += 2) {
      this.cliff.lineTo(C[i], C[i + 1]);
      if (i % 6 === 0) {
        this.teeth.moveTo(C[i], C[i + 1]);
        this.teeth.lineTo(C[i] + n[i] * 9, C[i + 1] + n[i + 1] * 9);
      }
    }
  }
  /** Contour lines every 10 m and field borders, by marching squares. Made when the map is first opened. */
  private contours() {
    this.lined = true;
    if (!this.w.core) return;
    /* a city of tiles alone: its lines come from the tiles (valleymap.ts) */ const w = this.w,
      st = 8,
      n = 512,
      H = w.half,
      h = new Float32Array((n + 1) * (n + 1));
    for (let k = 0; k <= n; k++)
      for (let i = 0; i <= n; i++)
        h[k * (n + 1) + i] =
          2490 +
          (w.heightAt(i * st - H - 2, k * st - H) +
            w.heightAt(i * st - H + 2, k * st - H) +
            w.heightAt(i * st - H, k * st - H - 2) +
            w.heightAt(i * st - H, k * st - H + 2)) /
            4;
    const e: number[] = [],
      seg = (a: number, b: number, c: number, d: number, X: number, Z: number, L: number, s: number) => {
        e.length = 0;
        if (a > L !== b > L) e.push(X + ((L - a) / (b - a)) * s, Z);
        if (b > L !== c > L) e.push(X + s, Z + ((L - b) / (c - b)) * s);
        if (d > L !== c > L) e.push(X + ((L - d) / (c - d)) * s, Z + s);
        if (a > L !== d > L) e.push(X, Z + ((L - a) / (d - a)) * s);
        return e;
      };
    const seen = new Set<string>();
    for (let k = 0; k < n; k++)
      for (let i = 0; i < n; i++) {
        const o = k * (n + 1) + i,
          a = h[o],
          b = h[o + 1],
          c = h[o + n + 2],
          d = h[o + n + 1],
          lo = Math.min(a, b, c, d),
          hi = Math.max(a, b, c, d),
          X = i * st - H,
          Z = k * st - H;
        for (let L = Math.ceil(lo / 10) * 10; L <= hi; L += 10) {
          const q = seg(a, b, c, d, X, Z, L, st);
          if (q.length < 4) continue;
          const p = this.cell(X, Z),
            t = L % 50 ? p.thin : p.thick;
          for (let m = 0; m + 3 < q.length; m += 4) {
            t.moveTo(q[m], q[m + 1]);
            t.lineTo(q[m + 2], q[m + 3]);
          }
          if (!(L % 50)) {
            const id = `${Math.floor(X / 420)},${Math.floor(Z / 420)},${L}`;
            if (!seen.has(id) && hi - lo < 9) {
              seen.add(id);
              let r = Math.atan2(q[3] - q[1], q[2] - q[0]);
              if (Math.abs(r) > Math.PI / 2) r += Math.PI;
              this.tags.push([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, r, String(L)]);
            }
          }
        }
      }
    const S = w.splatA,
      m = S.width,
      cs = (2 * H) / (m - 1),
      F = (i: number, k: number) => S.data[(k * m + i) * 4];
    for (let k = 0; k < m - 1; k++)
      for (let i = 0; i < m - 1; i++) {
        const a = F(i, k) > 127,
          b = F(i + 1, k) > 127,
          c = F(i + 1, k + 1) > 127,
          d = F(i, k + 1) > 127;
        if (a === b && b === c && c === d) continue;
        const X = i * cs - H,
          Z = k * cs - H,
          q = seg(F(i, k), F(i + 1, k), F(i + 1, k + 1), F(i, k + 1), X, Z, 127.5, cs),
          p = this.cell(X, Z).plot;
        for (let t = 0; t + 3 < q.length; t += 4) {
          p.moveTo(q[t], q[t + 1]);
          p.lineTo(q[t + 2], q[t + 3]);
        }
      }
  }
  /** Named roads near the view, longest piece first, with the point and angle for the name. */
  names(v: View, minPx: number) {
    const best = new Map<string, [number, number, number, number]>(),
      hw = v.w / 2 / v.s,
      hh = v.h / 2 / v.s;
    for (const r of this.roads) {
      if (!r.name || r.x1 < v.cx - hw || r.x0 > v.cx + hw || r.z1 < v.cz - hh || r.z0 > v.cz + hh) continue;
      const p = r.pts;
      let L = 0;
      for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const i = Math.max(2, 2 * Math.round(p.length / 4)),
        x = p[i] ?? p[0],
        z = p[i + 1] ?? p[1];
      if (Math.abs(x - v.cx) > hw || Math.abs(z - v.cz) > hh || L * v.s < minPx) continue;
      const g = Math.max(0, i - 6),
        e = Math.min(p.length - 2, i + 6);
      let a = Math.atan2(p[e + 1] - p[g + 1], p[e] - p[g]);
      if (Math.abs(a) > Math.PI / 2) a += Math.PI;
      const o = best.get(r.name);
      if (!o || o[3] < L) best.set(r.name, [x, z, a, L]);
    }
    return best;
  }
  /** Point and angle on the wide river near the middle of the view, between x0 and x1. */
  onRiver(x0: number, x1: number, v: View, from = Math.max(...this.rivers.map((r) => r.w)), to = from): [number, number, number] | null {
    let b = 1e18,
      bi = -1,
      r = this.rivers[0];
    for (const q of this.rivers)
      if (q.w >= from && q.w <= to)
        for (let i = 0; i < q.pts.length; i += 2) {
          if (q.pts[i] < x0 || q.pts[i] > x1) continue;
          const d = (q.pts[i] - v.cx) ** 2 + (q.pts[i + 1] - v.cz) ** 2;
          if (d < b) {
            b = d;
            bi = i;
            r = q;
          }
        }
    if (bi < 0) return null;
    const g = Math.max(0, bi - 8),
      e = Math.min(r.pts.length - 2, bi + 8);
    let a = Math.atan2(r.pts[e + 1] - r.pts[g + 1], r.pts[e] - r.pts[g]);
    if (Math.abs(a) > Math.PI / 2) a += Math.PI;
    return [r.pts[bi], r.pts[bi + 1], a];
  }
  heights(v: View) {
    return this.tags.filter((t) => Math.abs(t[0] - v.cx) < v.w / 2 / v.s && Math.abs(t[1] - v.cz) < v.h / 2 / v.s);
  }
  /** Draws the land. `full` adds contour lines and small things. Leaves the transform in world metres so callers can add lines; call x.restore() afterwards. */
  draw(x: CanvasRenderingContext2D, v: View, full = false) {
    if (full && !this.lined) this.contours();
    const L = this.layers,
      D = v.d ?? 1,
      z1x = v.s / D;
    x.save();
    x.fillStyle = '#d8c6a4';
    x.fillRect(0, 0, v.w, v.h);
    x.translate(v.w / 2, v.h / 2);
    if (v.rot) x.rotate(v.rot);
    x.scale(v.s, v.s);
    x.translate(-v.cx, -v.cz);
    x.lineCap = x.lineJoin = 'round';
    const H = this.w.half,
      px = D / v.s;
    const R = v.rot ? Math.hypot(v.w, v.h) / 2 / v.s : 0,
      hw = R || v.w / 2 / v.s,
      hh = R || v.h / 2 / v.s,
      x0 = v.cx - hw,
      x1 = v.cx + hw,
      z0 = v.cz - hh,
      z1 = v.cz + hh;
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    if (L.relief || !full) {
      if (full && z1x > 1.3) x.filter = `blur(${(0.95 * v.s).toFixed(1)}px)`;
      this.valley.ground(x, x0, z0, x1, z1);
      x.drawImage(this.base, -H, -H, 2 * H, 2 * H);
      x.filter = 'none';
    } else {
      x.fillStyle = '#efe4cd';
      if (this.valley.on) x.fillRect(x0, z0, x1 - x0, z1 - z0);
      else x.fillRect(-H, -H, 2 * H, 2 * H);
    }
    if (full && L.relief && z1x > 0.12)
      this.valley.lines(x0, z0, x1, z1, (l, a, b, c, d) => {
        const p = this.cell((a + c) / 2, (b + d) / 2),
          t = l % 50 ? p.thin : p.thick;
        t.moveTo(a, b);
        t.lineTo(c, d);
      });
    const near: Cell[] = [];
    if (z1x > 0.12)
      for (let i = cellAt(x0) - 1; i <= cellAt(x1); i++)
        for (let k = cellAt(z0) - 1; k <= cellAt(z1); k++) {
          const X = i * CELL - 16384,
            Z = k * CELL - 16384,
            c = this.cells.get(i * 1000 + k) ?? (this.valley.on && z1x > 0.3 && (X >= H || X < -H || Z >= H || Z < -H) ? this.cell(X, Z) : null);
          if (c) near.push(c);
        }
    for (const a of this.areas) {
      const q = AREA[a.k] ?? AREA.yard;
      x.fillStyle = q[0];
      x.fill(a.p);
      x.strokeStyle = q[1];
      x.lineWidth = (a.k === 'pitch' ? 1.6 : 1) * px;
      x.stroke(a.p);
    }
    x.fillStyle = '#8f8c90';
    x.fill(this.runway);
    x.strokeStyle = '#5f5a5c';
    x.lineWidth = px;
    x.stroke(this.runway);
    x.strokeStyle = '#fff';
    x.lineWidth = Math.max(1, 1.2 * px);
    x.setLineDash([30, 24]);
    x.beginPath();
    if (this.w.core) {
      x.moveTo(RUNWAY[0], RUNWAY[1]);
      x.lineTo(RUNWAY[2], RUNWAY[3]);
    }
    x.stroke();
    x.setLineDash([]);
    if (full && z1x > 0.3) {
      x.strokeStyle = 'rgba(104,112,62,.55)';
      x.lineWidth = 0.8 * px;
      for (const c of near) x.stroke(c.plot);
    }
    if (full && L.relief) {
      if (z1x > 0.26) {
        x.strokeStyle = 'rgba(150,92,48,.34)';
        x.lineWidth = 0.8 * px;
        for (const c of near) x.stroke(c.thin);
      }
      x.strokeStyle = 'rgba(142,82,40,.6)';
      x.lineWidth = 1.2 * px;
      for (const c of near) x.stroke(c.thick);
    }
    if (L.trees && z1x > 0.55) {
      x.fillStyle = 'rgba(74,122,62,.72)';
      for (const c of near) x.fill(c.tree);
    }
    const wet = this.rivers.filter((r) => r.x1 > x0 && r.x0 < x1 && r.z1 > z0 && r.z0 < z1);
    x.strokeStyle = '#2f6397';
    for (const r of wet) {
      x.lineWidth = Math.max(r.w, (r.w > 7 ? 3.2 : 1.7) * px) + 1.2 * px;
      x.stroke(r.p);
    }
    x.strokeStyle = '#7fb0dc';
    for (const r of wet) {
      x.lineWidth = Math.max(r.w, (r.w > 7 ? 3.2 : 1.7) * px);
      x.stroke(r.p);
    }
    x.strokeStyle = '#7a4a26';
    x.lineWidth = Math.max(1.6, 2 * px);
    x.stroke(this.cliff);
    x.lineWidth = Math.max(0.9, 1.1 * px);
    if (z1x > 0.2) x.stroke(this.teeth);
    x.setLineDash([4 * px, 3 * px]);
    x.lineWidth = 1.5 * px;
    x.stroke(this.ghol);
    x.setLineDash([]);
    if (L.houses && z1x > 0.3) {
      const line = z1x > 1.1;
      x.strokeStyle = 'rgba(70,40,22,.75)';
      x.lineWidth = 0.8 * px;
      for (const c of near)
        for (const [p, f] of [
          [c.house, M.house],
          [c.shop, '#a9543a'],
          [c.civic, M.civic],
          [c.care, '#c2453a'],
          [c.learn, '#b98a24'],
          [c.mosque, M.mosque],
        ] as [Path2D, string][]) {
          x.fillStyle = f;
          x.fill(p);
          if (line) x.stroke(p);
        }
    }
    if (z1x > 0.7) {
      x.strokeStyle = '#6d5640';
      x.lineWidth = Math.max(0.5, 1.2 * px);
      x.stroke(this.walls);
    }
    const vis = this.roads.filter((r) => (r.track?.seen ?? true) && r.x1 > x0 && r.x0 < x1 && r.z1 > z0 && r.z0 < z1 && (z1x > 0.3 || WAY[r.cls][2] > 2));
    const W = (r: Way) => Math.max(r.w * (WAY[r.cls][2] ? 1 : 0.6), WAY[r.cls][3] * px);
    for (const up of [false, true]) {
      for (const r of vis)
        if (WAY[r.cls][1] && r.dk === up) {
          x.strokeStyle = up ? '#3d2a1c' : WAY[r.cls][1];
          x.lineWidth = W(r) + (up ? 2.6 : 1.8) * px;
          x.stroke(r.p);
        }
      for (const r of vis) {
        if (r.dk !== up) continue;
        x.strokeStyle = WAY[r.cls][0];
        x.lineWidth = Math.min(W(r), WAY[r.cls][2] ? 1e9 : 2.2 * px);
        if (!WAY[r.cls][2]) x.setLineDash(FOOT.has(r.cls) ? [0.1 * px, 3.4 * px] : [6 * px, 4 * px]);
        x.stroke(r.p);
        if (!WAY[r.cls][2]) x.setLineDash([]);
      }
    }
    if (z1x > 0.24)
      for (const b of this.w.bridges) {
        if (b.x < x0 || b.x > x1 || b.z < z0 || b.z > z1) continue;
        const u = Math.sin(b.yaw),
          t = Math.cos(b.yaw),
          l = b.len / 2;
        x.strokeStyle = '#3d2a1c';
        x.lineWidth = Math.max(0.9, 1.5 * px);
        for (const o of [-1, 1]) {
          const a = o * Math.max(b.w / 2, 3.4 * px);
          x.beginPath();
          x.moveTo(b.x - u * l + t * a, b.z - t * l - u * a);
          x.lineTo(b.x + u * l + t * a, b.z + t * l - u * a);
          x.stroke();
        }
      }
  }
}
export function line(x: CanvasRenderingContext2D, pts: [number, number][], s: number, width: number) {
  if (pts.length < 2) return;
  x.beginPath();
  for (const p of pts) x.lineTo(p[0], p[1]);
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#fff8e8';
  x.lineWidth = (width + 2.5) / s;
  x.stroke();
  x.strokeStyle = M.route;
  x.lineWidth = width / s;
  x.stroke();
}
export const KIND: Record<string, string> = {
  objective: '#dc9a35',
  story: '#3fa396',
  enemy: '#a83427',
  vehicle: '#eadfc9',
  place: '#1f4480',
  waypoint: '#b8301f',
};
/** Marker glyph centred on 0,0: a stepped kilim diamond, or a hooked triangle for enemies. */
export function glyph(x: CanvasRenderingContext2D, kind: string, r: number) {
  const u = r / 3;
  x.fillStyle = M.ink;
  const step = (g: number) => {
    x.beginPath();
    for (let i = -3; i <= 3; i++) {
      const w = (3.5 - Math.abs(i)) * u + g;
      x.rect(-w, i * u - u / 2 - g, 2 * w, u + 2 * g);
    }
    x.fill();
  };
  if (kind === 'enemy') {
    const t = (g: number) => {
      x.beginPath();
      x.moveTo(0, -r - g * 1.5);
      x.lineTo(r + g * 1.4, r * 0.8 + g);
      x.lineTo(-r - g * 1.4, r * 0.8 + g);
      x.fill();
    };
    t(2);
    x.fillStyle = KIND.enemy;
    t(0);
    return;
  }
  if (kind === 'vehicle') {
    /* a car from the side on a round sign */ x.beginPath();
    x.arc(0, 0, r + 2, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.fillStyle = KIND.vehicle;
    x.fill();
    const k = r / 10;
    x.save();
    x.scale(k, k);
    x.fillStyle = M.ink;
    x.beginPath();
    for (const [a, b] of [
      [-7, 2.4],
      [-7, -0.6],
      [-4.6, -1.2],
      [-2.6, -4.4],
      [2.6, -4.4],
      [4.8, -1.2],
      [7, -0.4],
      [7, 2.4],
    ])
      x.lineTo(a, b);
    x.fill();
    for (const s of [-3.7, 3.7]) {
      x.fillStyle = KIND.vehicle;
      x.beginPath();
      x.arc(s, 2.6, 2.7, 0, 7);
      x.fill();
      x.fillStyle = M.ink;
      x.beginPath();
      x.arc(s, 2.6, 1.8, 0, 7);
      x.fill();
    }
    x.restore();
    return;
  }
  if (kind === 'place') {
    x.fillRect(-r * 0.8 - 2, -r * 0.8 - 2, r * 1.6 + 4, r * 1.6 + 4);
    x.fillStyle = KIND[kind];
    x.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    return;
  }
  step(1.6);
  x.fillStyle = KIND[kind] ?? KIND.objective;
  step(0);
  x.fillStyle = M.ink;
  x.fillRect(-u / 2, -u / 2, u, u);
}
/** Small round sign with a white picture, for things to do. */
export function badge(x: CanvasRenderingContext2D, kind: string, r: number, dim = false, B = '#24528f') {
  x.save();
  x.globalAlpha *= dim ? 0.55 : 1;
  x.beginPath();
  x.arc(0, 0, r, 0, 7);
  x.fillStyle = '#fff6e2';
  x.fill();
  x.beginPath();
  x.arc(0, 0, r * 0.88, 0, 7);
  x.fillStyle = B;
  x.fill();
  const u = r / 10;
  x.scale(u, u);
  x.fillStyle = x.strokeStyle = '#fff6e2';
  x.lineWidth = 1.5;
  x.lineCap = x.lineJoin = 'round';
  const L = (...p: number[]) => {
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
      x.stroke();
    },
    F = (...p: number[]) => {
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
      x.fill();
    },
    O = (a: number, b: number, c: number, d = c, q = 0) => {
      x.beginPath();
      x.ellipse(a, b, c, d, q, 0, 7);
      x.fill();
    },
    blue = () => {
      x.strokeStyle = B;
      x.lineWidth = 1;
    };
  switch (kind) {
    case 'naan':
      O(0, 0, 3.4, 6.2, 0.6);
      blue();
      L(-1.8, -3.6, 2.4, 3.9);
      L(0.2, -4, 3, 1.6);
      L(-3, -1.6, 0.2, 4);
      break;
    case 'bolani':
      x.beginPath();
      x.arc(0, 2, 6, Math.PI, 0);
      x.fill();
      L(-6, 3.4, 6, 3.4);
      break;
    case 'fruit':
      O(-2, 1.4, 3.6);
      O(3, 2.4, 2.8);
      L(-2, -2, -0.6, -5);
      break;
    case 'phone':
      x.strokeRect(-2.9, -5.4, 5.8, 10.8);
      L(-0.8, 3.6, 0.8, 3.6);
      break;
    case 'glass':
    case 'tea':
      F(-3.4, -5, 3.4, -5, 2.4, 5, -2.4, 5);
      if (kind === 'tea') {
        L(4.6, -3, 6, -3, 5.4, 2, 3.8, 2);
      }
      break;
    case 'water':
      F(-1.2, -6, 1.2, -6, 1.2, -3.6, 2.8, -2, 2.8, 6, -2.8, 6, -2.8, -2, -1.2, -3.6);
      break;
    case 'lake':
      for (const y of [-3.4, 0.2, 3.8]) {
        x.beginPath();
        x.moveTo(-5.6, y);
        x.quadraticCurveTo(-2.8, y - 2.8, 0, y);
        x.quadraticCurveTo(2.8, y + 2.8, 5.6, y);
        x.stroke();
      }
      break;
    case 'ball':
      O(0, 0, 5.4);
      x.fillStyle = B;
      F(0, -2.2, 2.1, -0.7, 1.3, 1.8, -1.3, 1.8, -2.1, -0.7);
      blue();
      L(0, -2.2, 0, -5);
      L(2.1, -0.7, 4.8, -1.6);
      L(1.3, 1.8, 3, 4.2);
      L(-1.3, 1.8, -3, 4.2);
      L(-2.1, -0.7, -4.8, -1.6);
      break;
    case 'oven':
      x.beginPath();
      x.arc(0, 1, 5.6, Math.PI, 0);
      x.lineTo(5.6, 5);
      x.lineTo(-5.6, 5);
      x.fill();
      x.fillStyle = B;
      x.beginPath();
      x.arc(0, 3, 2.6, Math.PI, 0);
      x.lineTo(2.6, 5);
      x.lineTo(-2.6, 5);
      x.fill();
      break;
    case 'hoe':
      L(-4.5, 5.5, 3, -4);
      L(3, -4, 5.6, -1);
      L(3, -4, 0.6, -5.4);
      break;
    case 'wheat':
      L(0, 6, 0, -5);
      for (const y of [-4, -1.4, 1.2]) {
        L(0, y + 1.6, -3.2, y - 0.6);
        L(0, y + 1.6, 3.2, y - 0.6);
      }
      break;
    case 'donkey':
      F(-5, -1, 2.6, -1, 3.8, -5.6, 4.8, -3.4, 6.2, -1.6, 4.4, -0.4, 3.4, 2, -4.4, 2);
      L(-4, 2, -4, 5.6);
      L(2.4, 2, 2.4, 5.6);
      L(3.6, -5, 3, -6.4);
      break;
    case 'kite':
      F(0.8, -6, 4.8, -1.6, 0.4, 3.2, -3.4, -2);
      L(0.4, 3.2, -1.4, 4.6, -0.4, 6.4);
      break;
    case 'ski':
      L(-4.6, 6, 3.4, -5, 3, -6.6);
      L(4.6, 6, -3.4, -5, -3, -6.6);
      break;
    case 'bag':
      F(-5.4, -4, 5.4, -4, 5.4, 4.8, -5.4, 4.8);
      blue();
      L(0, -4, 0, 4.8);
      L(-5.4, 0.2, 5.4, 0.2);
      x.strokeStyle = '#fff6e2';
      x.lineWidth = 1.3;
      L(0, -4, -2.4, -6.6);
      L(0, -4, 2.4, -6.6);
      break;
    case 'sack':
      x.beginPath();
      x.moveTo(-1.8, -4.4);
      x.bezierCurveTo(-7, 1, -5, 5.6, 0, 5.6);
      x.bezierCurveTo(5, 5.6, 7, 1, 1.8, -4.4);
      x.fill();
      L(-2.4, -5.8, 2.4, -5.8);
      break;
    case 'seat':
      O(-1, -4.4, 1.8);
      L(-1, -2, -1.4, 3, 3.6, 3, 3.6, 6);
      L(-4.6, 5.8, -4.6, -1);
      break;
    case 'dambura':
      O(-2.6, 3, 3, 2.4, -0.8);
      L(-1, 1.4, 5, -5.4);
      L(3.8, -5.8, 5.8, -4.2);
      break;
    case 'sheep':
      O(-0.6, 0, 4.4, 3.2);
      O(4.4, -1.6, 1.7);
      L(-2.6, 3, -2.6, 5.4);
      L(1.6, 3, 1.6, 5.4);
      break;
    case 'camera':
      F(-5.6, -2.8, -2, -2.8, -1.2, -4.6, 1.6, -4.6, 2.4, -2.8, 5.6, -2.8, 5.6, 4.4, -5.6, 4.4);
      x.fillStyle = B;
      O(0, 0.8, 2.4);
      break;
    case 'niche':
      x.beginPath();
      x.moveTo(-3.6, 6);
      x.lineTo(-3.6, -1.4);
      x.arc(0, -1.4, 3.6, Math.PI, 0);
      x.lineTo(3.6, 6);
      x.fill();
      x.fillStyle = B;
      O(0, -1.4, 1.5);
      F(-2, 0.8, 2, 0.8, 1.5, 6, -1.5, 6);
      break;
    case 'cave':
      x.beginPath();
      x.arc(0, 1.6, 5.4, Math.PI, 0);
      x.lineTo(5.4, 5);
      x.lineTo(2.4, 5);
      x.lineTo(2.4, 2.4);
      x.arc(0, 2.4, 2.4, 0, Math.PI, true);
      x.lineTo(-2.4, 5);
      x.lineTo(-5.4, 5);
      x.fill();
      break;
    case 'cliff':
      F(-6, 5, -4.4, -3, -1.4, -4.6, 0.4, -1, 2.6, -5, 6, 5);
      break;
    case 'museum':
      F(-5.6, -2, 0, -5.6, 5.6, -2);
      for (const a of [-3.8, 0, 3.8]) L(a, -0.6, a, 3.6);
      L(-5, 5, 5, 5);
      break;
    case 'fort':
      F(-5.4, 5, -5.4, -4, -3.4, -4, -3.4, -2.2, -1, -2.2, -1, -4, 1, -4, 1, -2.2, 3.4, -2.2, 3.4, -4, 5.4, -4, 5.4, 5);
      x.fillStyle = B;
      F(-1.3, 5, -1.3, 1.6, 1.3, 1.6, 1.3, 5);
      break;
    case 'view':
      x.beginPath();
      x.ellipse(0, 0, 6, 3.7, 0, 0, 7);
      x.fill();
      x.fillStyle = B;
      O(0, 0, 2.3);
      break;
    case 'talk':
      F(-5.6, -4.6, 5.6, -4.6, 5.6, 2.2, 0.4, 2.2, -3, 5.6, -3, 2.2, -5.6, 2.2);
      blue();
      L(-3, -2.4, 3, -2.4);
      L(-3, 0, 1.4, 0);
      break;
    case 'ticket':
      F(-5.6, -3, 5.6, -3, 5.6, 3, -5.6, 3);
      blue();
      L(1.6, -2, 1.6, 2);
      break;
    case 'valley':
      L(-6, -3.6, -1, 3.6, 1, 3.6, 6, -3.6);
      L(0, 5.4, 0, -1.4);
      break;
    case 'shop':
      F(-5.4, -4.4, 5.4, -4.4, 6, -0.6, -6, -0.6);
      F(-4.6, 0.6, 4.6, 0.6, 4.6, 5, -4.6, 5);
      x.fillStyle = B;
      F(-1.2, 2, 1.8, 2, 1.8, 5, -1.2, 5);
      break;
    case 'book':
      F(-5.8, -3.8, -0.6, -2.6, -0.6, 4.6, -5.8, 3.4);
      F(5.8, -3.8, 0.6, -2.6, 0.6, 4.6, 5.8, 3.4);
      break;
    case 'cloth':
      F(-2, -4.8, 2, -4.8, 6, -1.8, 4.2, 0.6, 3, -0.4, 3, 5, -3, 5, -3, -0.4, -4.2, 0.6, -6, -1.8);
      break;
    case 'sun':
      O(0, 0, 2.7);
      for (let a = 0; a < 8; a++) L(Math.cos(a * 0.785) * 4.3, Math.sin(a * 0.785) * 4.3, Math.cos(a * 0.785) * 6, Math.sin(a * 0.785) * 6);
      break;
    case 'wrench':
      x.lineWidth = 2.6;
      L(-4.4, 4.4, 1.6, -1.6);
      x.lineWidth = 1.9;
      x.beginPath();
      x.arc(3, -3, 2.6, -0.2, 4.9);
      x.stroke();
      break;
    case 'coin':
      O(0, 0, 5);
      x.fillStyle = B;
      O(0, 0, 3.6);
      x.fillStyle = '#fff6e2';
      F(-0.8, -2.2, 0.8, -2.2, 0.8, 2.2, -0.8, 2.2);
      break;
    case 'care':
      F(-1.7, -5.4, 1.7, -5.4, 1.7, -1.7, 5.4, -1.7, 5.4, 1.7, 1.7, 1.7, 1.7, 5.4, -1.7, 5.4, -1.7, 1.7, -5.4, 1.7, -5.4, -1.7, -1.7, -1.7);
      break;
    case 'school':
      F(-6, -1.4, 0, -4.6, 6, -1.4, 0, 1.8);
      F(-3.4, 1, 0, 2.8, 3.4, 1, 3.4, 3.4, 0, 5, -3.4, 3.4);
      L(5.2, -1, 5.2, 3);
      break;
    case 'plane':
      F(
        -0.9,
        -6,
        0.9,
        -6,
        1.1,
        -1.8,
        6,
        1.2,
        6,
        2.8,
        1.1,
        1.3,
        0.8,
        4,
        2.4,
        5.2,
        2.4,
        6,
        0,
        5.4,
        -2.4,
        6,
        -2.4,
        5.2,
        -0.8,
        4,
        -1.1,
        1.3,
        -6,
        2.8,
        -6,
        1.2,
        -1.1,
        -1.8,
      );
      break;
    case 'shrine':
      x.beginPath();
      x.arc(0, 0, 3.8, Math.PI, 0);
      x.lineTo(4.6, 5);
      x.lineTo(-4.6, 5);
      x.fill();
      L(0, -3.8, 0, -6);
      x.fillStyle = B;
      F(-1.1, 5, -1.1, 2, 1.1, 2, 1.1, 5);
      break;
    case 'bed':
      L(-5.6, -3.6, -5.6, 4.4);
      F(-5.4, 0.2, 5.8, 0.2, 5.8, 2.8, -5.4, 2.8);
      L(5.4, 2, 5.4, 4.4);
      O(-3, -1.4, 1.4);
      break;
    case 'bowl':
      x.beginPath();
      x.arc(0, 0, 5.4, 0, Math.PI);
      x.fill();
      L(-1.8, -2, -1.8, -4.4);
      L(1.4, -2, 1.4, -4.4);
      break;
    case 'house':
      F(-5, -2.6, 5, -2.6, 5, 5, -5, 5);
      L(-5.8, -3.4, 5.8, -3.4);
      x.fillStyle = B;
      F(-1.3, 5, -1.3, 1.2, 1.3, 1.2, 1.3, 5);
      break;
    case 'office':
      F(-4, -5.4, 4, -5.4, 4, 5.4, -4, 5.4);
      x.fillStyle = B;
      for (const a of [-2, 1]) for (const b of [-3.8, -0.8, 2.2]) x.fillRect(a, b, 1.3, 1.6);
      break;
    case 'bus':
      F(-5.8, -3.6, 5.8, -3.6, 5.8, 3, -5.8, 3);
      O(-3.2, 3.6, 1.5);
      O(3.2, 3.6, 1.5);
      x.fillStyle = B;
      for (const a of [-4.6, -1.2, 2.2]) x.fillRect(a, -2.2, 2.4, 2.2);
      break;
    case 'tree':
      O(0, -1.4, 3.2, 4.6);
      L(0, 2, 0, 6);
      break;
    case 'fuel':
      F(-4.4, -5.4, 1.6, -5.4, 1.6, 5.4, -4.4, 5.4);
      L(1.8, 1, 3.6, 1, 3.6, 3.4, 5.2, 3.4, 5.2, -2.6, 3.6, -4.4);
      x.fillStyle = B;
      F(-3.2, -4, 0.4, -4, 0.4, -1, -3.2, -1);
      break;
    case 'bricks':
      F(-5.6, 1.4, 5.6, 1.4, 5.6, 5, -5.6, 5);
      F(-4.6, -2.8, 4.6, -2.8, 4.6, 0.4, -4.6, 0.4);
      F(-3.4, -6, 3.4, -6, 3.4, -3.8, -3.4, -3.8);
      break;
    case 'tyre':
      O(0, 0, 5.8);
      x.fillStyle = B;
      O(0, 0, 3.4);
      x.fillStyle = '#fff6e2';
      O(0, 0, 1.3);
      break;
    case 'bike':
      x.lineWidth = 1.3;
      for (const a of [-3.6, 3.6]) {
        x.beginPath();
        x.arc(a, 2, 2.5, 0, 7);
        x.stroke();
      }
      L(-3.6, 2, -1, -2.4, 2.4, -2.4, 0, 2, -3.6, 2);
      L(0, 2, -1.6, -3.6);
      L(3.6, 2, 2, -4.2, 3.6, -4.6);
      break;
    case 'arch':
      F(-6.2, 6, -5.8, -5, -3, -5, -2.6, 6);
      F(2.6, 6, 3, -5, 5.8, -5, 6.2, 6);
      L(-6.8, -3.4, 6.8, -3.4);
      for (const a of [-1.8, 0, 1.8]) L(a, -3.4, a, a ? -0.8 : 0.4);
      break;
    case 'herb':
      L(0, 6, 0, -2);
      O(0, -4, 1.4, 2.2);
      O(-2.6, -0.8, 2.6, 1.2, 0.6);
      O(2.6, 0.8, 2.6, 1.2, -0.6);
      break;
    case 'sherd':
      F(-4.8, -3, -1, -5.4, 4.6, -3.4, 5.2, 1.6, 1.4, 5.2, -3.6, 3.2);
      blue();
      L(-4, -1, 0, -2.6, 4.6, -1);
      break;
    case 'marble':
      O(-2.6, 2, 2.9);
      O(3, 3.2, 1.9);
      O(2, -2.8, 2.3);
      break;
    case 'loom':
      x.strokeRect(-4.6, -5.2, 9.2, 10.4);
      for (const a of [-2.2, 0, 2.2]) L(a, -5, a, 0);
      F(-4, 0.6, 4, 0.6, 4, 4.6, -4, 4.6);
      break;
    default:
      O(0, 0, 3);
  }
  x.restore();
}
/** Badge colour by what a place is. */
export const TINT = (k: string) =>
  ['niche', 'cave', 'cliff', 'fort', 'museum', 'ticket', 'shrine', 'camera'].includes(k)
    ? '#8a3f22'
    : ['view', 'valley', 'water', 'hoe', 'tree'].includes(k)
      ? '#3f6d36'
      : k === 'lake'
        ? '#1f5f96'
        : k === 'care'
          ? '#b03a30'
          : ['shop', 'tea', 'naan', 'fruit', 'sack', 'book', 'cloth', 'bowl', 'sun', 'wrench', 'bed'].includes(k)
            ? '#a3552a'
            : k === 'house'
              ? '#7a5a38'
              : '#5a5560';
export function arrow(x: CanvasRenderingContext2D, r: number) {
  x.beginPath();
  x.moveTo(0, -r);
  x.lineTo(r * 0.72, r * 0.8);
  x.lineTo(0, r * 0.42);
  x.lineTo(-r * 0.72, r * 0.8);
  x.closePath();
  x.lineWidth = 4;
  x.strokeStyle = '#fffaf0';
  x.stroke();
  x.fillStyle = M.you;
  x.fill();
}
