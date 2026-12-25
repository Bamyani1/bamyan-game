/** Leaves out what stands behind houses: from a street in a dense city only a few houses in a hundred are seen. A horizon of house tops all round the camera, compared with each 64 m cell. Costs the graphics chip nothing. */
import { edgeOf, middleOf, tileAt } from './format';
import type { Light } from './light';
import { CELLS, WRAP, wrap } from './village.types';
const CS = 64, ROW = WRAP * CELLS, RAYS = 2048, PER = RAYS / (2 * Math.PI), /** houses this near can hide something */ NEAR = 260, /** cells this near are always drawn */ HOME = 24, FAR = 4900, /** outlines are not quite boxes */ SHRINK = 0.85, /** metres; houses are taken ring by ring */ RING = 8, MOST = 4096, TURNS = 4;
interface Cell { x: number; z: number; at: number; top: number; /** x, z, half sizes, cos, sin, top */ H: Float32Array; d: number }
export class Hide {
  on = true; /** cells of the mask (village.ts) that can be seen, and those whose shadow can */ /* a cell without houses stays seen: walls and poles stand there */ readonly seen = new Uint8Array(ROW * ROW).fill(1); readonly shade = new Uint8Array(ROW * ROW).fill(1); /** milliseconds of the last look */ ms = 0;
  private left = 0; private turn = 0; private many = 0; private cells = new Map<number, Cell>(); private near: Cell[] = []; private hor = new Float32Array(RAYS); private head = new Int32Array(Math.ceil((NEAR + 200) / RING)); private next = new Int32Array(MOST); private from = new Int32Array(MOST); private to = new Int32Array(MOST); private up = new Float32Array(MOST); private x = 1e9; private y = 0; private z = 0; private lx = 1e9; private lz = 1e9;
  constructor(L: Light) {
    const T = new Map<number, number[]>(); for (const t of L.tiles.values()) for (let q = 0; q < t.houses.length; q += 7) {
      const h = t.houses, x = middleOf(t.i) + h[q] / 16, z = middleOf(t.k) + h[q + 1] / 16, a = (h[q + 4] / 1e4) * Math.PI * 2, k = this.key(x, z); let l = T.get(k); if (!l) T.set(k, (l = [])); l.push(x, z, h[q + 2] / 16, h[q + 3] / 16, Math.cos(a), Math.sin(a), t.base + (h[q + 5] + h[q + 6]) / 16);
    }
    for (const [k, l] of T) { let top = -1e9; for (let q = 6; q < l.length; q += 7) top = Math.max(top, l[q]); const x = Math.floor(l[0] / CS) * CS, z = Math.floor(l[1] / CS) * CS, i = tileAt(x + 1), n = tileAt(z + 1); this.cells.set(k, { x, z, top: top + 2.5 /* tanks and rails on the roof */, H: Float32Array.from(l), d: 0, at: (wrap(n) + (z - edgeOf(n)) / CS) * ROW + wrap(i) + (x - edgeOf(i)) / CS }); }
  }
  private key(x: number, z: number) { return Math.floor(x / CS) * 65536 + Math.floor(z / CS); }
  /** One of 8 x 8 squares of a tile, 128 m wide. */ sees(i: number, k: number, a: number, b: number) { const o = (wrap(k) + b * 2) * ROW + wrap(i) + a * 2, S = this.seen; return S[o] + S[o + 1] + S[o + ROW] + S[o + ROW + 1] > 0; }
  look(x: number, y: number, z: number) {
    if (!this.on) { if (this.x < 1e8) { this.seen.fill(1); this.shade.fill(1); this.x = 1e9; } return; }
    const step = Math.abs(x - this.x) + Math.abs(y - this.y) + Math.abs(z - this.z); if (step >= 0.25) { this.left = TURNS; this.x = x; this.y = y; this.z = z; } else if (!this.left) return; const t0 = performance.now(), all = step > 4; this.left = all ? 0 : this.left - 1; this.turn = (this.turn + 1) % TURNS; /* far cells take turns, unless the camera jumped */
    if (Math.hypot(x - this.lx, z - this.lz) > 16) { this.lx = x; this.lz = z; this.near.length = 0; this.left = TURNS; for (const c of this.cells.values()) { c.d = Math.hypot(Math.max(0, c.x - x, x - c.x - CS), Math.max(0, c.z - z, z - c.z - CS)); if (c.d < 500) this.near.push(c); } this.near.sort((a, b) => a.d - b.d); /* the others in any order: nothing so far off hides them */ this.many = this.near.length; for (const c of this.cells.values()) if (c.d >= 500 && c.d < FAR) this.near.push(c); }
    const hor = this.hor.fill(-99), S = this.seen, D = this.shade.fill(0), head = this.head.fill(-1); let n = 0;
    for (const c of this.near) { if (c.d > NEAR + 16) break; const H = c.H; for (let q = 0; q < H.length && n < MOST; q += 7) {
      const dx = H[q] - x, dz = H[q + 1] - z, C = H[q + 4], s = H[q + 5]; if (Math.abs(dx * C + dz * s) < H[q + 2] + 0.6 && Math.abs(dz * C - dx * s) < H[q + 3] + 0.6) continue; /* the camera is in it or at its wall */
      const a = H[q + 2] * SHRINK, b = H[q + 3] * SHRINK, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, m = Math.atan2(dz, dx); let lo = 0, hi = 0, f = 0;
      for (let k = 0; k < 4; k++) { const p = k & 1 ? a : -a, w = k & 2 ? b : -b, X = dx + p * C - w * s, Z = dz + p * s + w * C, along = X * ux + Z * uz, e = Math.atan2(Z * ux - X * uz, along); if (e < lo) lo = e; if (e > hi) hi = e; f = Math.max(f, X * X + Z * Z); }
      f = Math.sqrt(f); const r = Math.min(head.length - 1, Math.ceil(f / RING)); this.from[n] = Math.ceil((lo + m) * PER); this.to[n] = Math.floor((hi + m) * PER); this.up[n] = (H[q + 6] - 0.4 - y) / f; this.next[n] = head[r]; head[r] = n++;
    } }
    let ring = 0; const N = this.near.length, M = this.many;
    for (let o = 0; o < N; o += o >= M && !all ? TURNS : 1) {
      if (o === M && !all) { o += this.turn; if (o >= N) break; } const c = this.near[o], cx = c.x + CS / 2 - x, cz = c.z + CS / 2 - z, d = Math.hypot(Math.max(0, Math.abs(cx) - CS / 2 - 8), Math.max(0, Math.abs(cz) - CS / 2 - 8)) /* houses reach a little over the edge of their cell */; let see = d < HOME;
      if (!see) {
        for (; ring < head.length && ring * RING <= d; ring++) for (let b = head[ring]; b >= 0; b = this.next[b]) { const u = this.up[b]; for (let r = this.from[b]; r <= this.to[b]; r++) { const q = r & (RAYS - 1); if (hor[q] < u) hor[q] = u; } }
        const t = c.top - y, e = t / (t > 0 ? d : d + 2 * CS), m = Math.atan2(cz, cx), w = Math.atan2(CS * 0.71 + 8, Math.max(1, Math.hypot(cx, cz))) + 0.004; for (let r = Math.floor((m - w) * PER), to = Math.ceil((m + w) * PER); r <= to; r++) if (hor[r & (RAYS - 1)] < e) { see = true; break; }
      }
      S[c.at] = see ? 1 : 0;
    }
    for (let k = 0, o = 0; k < ROW; k++) for (let i = 0; i < ROW; i++, o++) if (S[o]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) D[((k + a + ROW) % ROW) * ROW + ((i + b + ROW) % ROW)] = 1; /* a shadow falls less than a cell far */
    this.ms = performance.now() - t0;
  }
}
