/** The sides of a main street in a city of tiles: pavement from the kerb to the houses, the strip between the two carriageways, carts at the kerb. The tar with the row for parked cars is a road strip (valley/ground.worker.ts). */
import { Town } from '../layout';
import { L, pick, rng, type MB } from '../mb';
/** Four corners x, y, z: two along the kerb, then the two behind them, in the order of the street. mid: half of the strip between the carriageways. */
export interface Walk { p: number[]; mid: boolean; s: number }
interface Node { /** at the kerb */ x: number; z: number; /** away from the road */ ox: number; oz: number; /** how deep, 0: a side street opens here */ d: number }
/** Length of a piece, height over the tar, deepest pavement, widest strip. */ const STEP = 4, UP = 0.13, DEEP = 12, GAP = 9;
/** What stands at the kerb: fruit, sweets and small goods on carts most of all. */ const KERB = ['cart', 'stall', 'cart', 'stall', 'mat', 'crates', 'sacks', 'bicycle', 'barrels'];
export function avenues(T: Town) {
  const R = T.m.j.roads, mine = new Set(R.flatMap((r, i) => (r.row ? [i] : []))); T.paved = mine.size > 0; if (!mine.size) return;
  const cross = (x: number, z: number) => T.edge(x, z, T.segs, (i) => mine.has(i)).d;
  /** From the kerb to the first wall, or to a street that runs along behind. */
  const depth = (x: number, z: number, ox: number, oz: number) => { if (cross(x + ox * 0.5, z + oz * 0.5) < 0.5) return 0; for (let d = 0.3; d < DEEP; d += 0.4) { const a = x + ox * d, b = z + oz * d; if (T.houseAt(a, b) >= 0) return d; if (cross(a, b) < 0.5) return Math.max(0, d - 0.5); } return DEEP; };
  /** Half the way to the other carriageway. */
  const half = (x: number, z: number, ox: number, oz: number, me: number) => { for (let d = 0.5; d < GAP; d += 0.25) { const a = x + ox * d, b = z + oz * d; if (cross(a, b) < 0.5) return 0; if (T.edge(a, b, T.segs, (i) => i === me || !mine.has(i)).d <= 0) return d < 0.9 ? 0 : d / 2; } return 0; };
  for (const me of mine) {
    const r = R[me], p = r.p, n = p.length / 3, dir = (q: number) => { const a = Math.max(0, q - 1) * 3, b = Math.min(n - 1, q + 1) * 3, l = Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2]) || 1; return [(p[b] - p[a]) / l, (p[b + 2] - p[a + 2]) / l]; };
    for (const [s, mid] of (r.oneway ? [[1, false], [-1, true]] : [[1, false], [-1, false]]) as [number, boolean][]) {
      const off = r.w / 2 + (mid ? 0 : r.row!); let was: Node | null = null;
      for (let q = 0; q < n - 1; q++) {
        const [ax, az] = dir(q), [bx, bz] = dir(q + 1), l = Math.hypot(p[q * 3 + 3] - p[q * 3], p[q * 3 + 5] - p[q * 3 + 2]), m = Math.max(1, Math.round(l / STEP));
        for (let e = q ? 1 : 0; e <= m; e++) {
          const t = e / m, dx = ax + (bx - ax) * t, dz = az + (bz - az) * t, k = Math.hypot(dx, dz) || 1, ox = (-dz / k) * s, oz = (dx / k) * s, x = p[q * 3] + (p[q * 3 + 3] - p[q * 3]) * t + ox * off, z = p[q * 3 + 2] + (p[q * 3 + 5] - p[q * 3 + 2]) * t + oz * off;
          const at: Node = { x, z, ox, oz, d: mid ? half(x, z, ox, oz, me) : depth(x, z, ox, oz) }; if (was && was.d > 0.6 && at.d > 0.6) piece(T, was, at, mid, s); was = at;
        }
      }
    }
  }
}
function piece(T: Town, a: Node, b: Node, mid: boolean, s: number) {
  const up = mid ? UP + 0.06 : UP, c = (n: Node, d: number) => { const x = n.x + n.ox * d, z = n.z + n.oz * d; return [x, T.height(x, z) + up, z]; }, cx = (a.x + b.x) / 2 + a.ox * 0.4, cz = (a.z + b.z) / 2 + a.oz * 0.4, seed = Math.abs(Math.sin((cx + T.ox) * 12.9898 + (cz + T.oz) * 78.233) * 43758.5453) % 1;
  const [f, g] = s > 0 ? [a, b] : [b, a], cell = T.cellAt(cx, cz); /* the first one lies on the left as seen from the road */ (cell.walks ??= []).push({ p: [...c(f, 0), ...c(g, 0), ...c(g, g.d), ...c(f, f.d)], mid, s: seed });
  const w = Math.hypot(g.x - f.x, g.z - f.z), F = { x: f.x, z: f.z, ax: (g.x - f.x) / w, az: (g.z - f.z) / w, w }, d = Math.min(a.d, b.d), D = Math.max(a.d, b.d); for (let q = 0, k = Math.ceil(D / 4); q < k; q++) { const [x, z] = Town.pt(F, w / 2, (D * (q + 0.5)) / k); T.floor(x, z, F.ax, F.az, w / 2 + 0.05, D / k / 2, T.height(x, z) + up); }
  T.keep(F, mid ? 0 : -1.3 /* the poles stand along the kerb */, mid ? D : Math.max(1.4, d - 0.4)); if (mid || d < 5.5 || seed > 0.16) return;
  const r = rng(seed * 6.1), t = pick(r, KERB), [x, z] = Town.pt(F, w / 2, 1.9), m = T.add(t, x, z, Math.atan2(-F.az, F.ax) + (r() - 0.5) * 0.3, r(), T.height(x, z) + up); if (/cart|stall/.test(t)) T.box(x, m.y + 0.6, z, 0.9, 0.6, 0.55, m.yaw);
}
export function walk(m: MB, w: Walk, lod: number) {
  const p = w.p, C = (q: number, k: number, u = 0) => [0, 1, 2].map((e) => p[q * 3 + e] + (p[k * 3 + e] - p[q * 3 + e]) * u) as [number, number, number], lerp = (a: number[], b: number[], u: number) => a.map((v, e) => v + (b[e] - v) * u); m.world(); m.weather(); m.cast = 0;
  const [a, b, c, d] = [C(0, 0), C(1, 1), C(2, 2), C(3, 3)], deep = Math.max(Math.hypot(d[0] - a[0], d[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2])), n = lod ? 1 : Math.max(1, Math.round(deep / 3)), K = Math.min(0.4, 0.22 / deep);
  /* the kerb stone, then slabs or, in the middle strip, bare earth behind it */ const rows = [0, ...Array.from({ length: n + 1 }, (_, q) => K + ((1 - K) * q) / n)], quad = (u: number, v: number) => { const A = lerp(a, d, v), B = lerp(b, c, v), E = lerp(b, c, u), G = lerp(a, d, u); m.tq(A[0], A[1], A[2], B[0], B[1], B[2], E[0], E[1], E[2], G[0], G[1], G[2]); };
  for (let q = 1; q < rows.length; q++) { if (q === 1) m.mat(L.CONCRETE, [244, 238, 226], 1); else if (w.mid) m.mat(L.MUD, [214, 196, 168], 0.86); else m.mat(L.CONCRETE, [222, 211, 194], 0.84 + w.s * 0.1); quad(rows[q - 1], rows[q]); }
  m.mat(L.CONCRETE, [232, 224, 210], 0.9); const y = 0.36; m.tq(b[0], b[1] - y, b[2], a[0], a[1] - y, a[2], a[0], a[1], a[2], b[0], b[1], b[2]); m.cast = 2;
}
