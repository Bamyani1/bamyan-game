/** Walls, arches, domes and turned pieces for the shrine, in metres. Pure: the worker uses it. A frame at a wall: a runs along it to the right as seen from outside, y up, d out of the wall. */
import { PAT, SIZE, skin, type Skin } from './tiles';
export interface MeshData { pos: Float32Array; nor: Float32Array; uv: Float32Array; k: Uint8Array; idx: Uint32Array; box: number[] }
/** 0 seen from a few steps, 1 across the court, 2 from the streets, 3 from the plain. */
export type Lod = 0 | 1 | 2 | 3;
type V = [number, number, number];
export interface Fill { /** h: one row of the picture across the height, v: across the width */ fit?: 'h' | 'v'; /** open sky, 1 to 0 */ ao?: number; ao2?: number; /** one picture over the whole piece */ one?: boolean }
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const size = (s: Skin) => (s in PAT ? SIZE[s as keyof typeof PAT][0] : 1);

export class Mesh {
  p: number[] = []; n: number[] = []; t: number[] = []; k: number[] = []; i: number[] = []; /** how open to the sky the place is that is being drawn: 1 outside */ dim = 1; /** what one bumps into: fences are closed walls */ solid = false;
  constructor(public lod: Lod) {}
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, s: number, ao = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, w); this.k.push(s, clamp(ao * this.dim) * 255, 0, 255); return this.p.length / 3 - 1; }
  /** Corners against the clock as seen from outside. */
  quad(c: [V, V, V, V], uv: number[], s: Skin, ao: number | number[] = 1) {
    const [a, b, q2, d] = c, e = [q2[0] - a[0], q2[1] - a[1], q2[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; /* its diagonals: right for bent and three-cornered ones too */ let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-9) return; n = n.map((q) => q / l); const id = skin(s), o = c.map((q, i) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], uv[i * 2], uv[i * 2 + 1], id, Array.isArray(ao) ? ao[i] : ao)); this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  }
  /** A flat piece seen from above: x, z pairs, the clock turning either way. y: height by place. */
  flat(pts: number[], y: (x: number, z: number) => number, s: Skin, ao = 1, turn = 0) {
    const n = pts.length / 2, m = size(s), c = Math.cos(turn), q = Math.sin(turn), id = skin(s); let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; }
    const o = Array.from({ length: n }, (_, i) => { const x = pts[i * 2], z = pts[i * 2 + 1]; return this.v(x, y(x, z), z, 0, 1, 0, (x * c - z * q) / m, (x * q + z * c) / m, id, ao); }); for (const [a, b, d] of ears(pts)) if (area < 0) this.i.push(o[a], o[b], o[d]); else this.i.push(o[a], o[d], o[b]);
  }
  /** Turned round an upright axis. prof: radius, height pairs from below; ribs stand out by `rib` metres. */
  turned(cx: number, cz: number, prof: number[], seg: number, s: Skin, o: { ribs?: number; rib?: number; round?: number; ao?: number; a0?: number; sharp?: boolean } = {}) {
    const m = size(s), n = prof.length / 2, id = skin(s), R = Math.max(...prof.filter((_, i) => !(i & 1))), wrap = o.round ?? Math.max(1, Math.round((2 * Math.PI * R) / m)), at: number[] = []; let run = 0;
    for (let j = 0; j < n; j++) { const r = prof[j * 2], y = prof[j * 2 + 1], a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1), dr = prof[b * 2] - prof[a * 2], dy = prof[b * 2 + 1] - prof[a * 2 + 1], l = Math.hypot(dr, dy) || 1; if (j) run += Math.hypot(r - prof[j * 2 - 2], y - prof[j * 2 - 1]); for (let i = 0; i <= seg; i++) { const g = (i / seg) * Math.PI * 2 + (o.a0 ?? 0), ph = o.ribs ? ((i / seg) * o.ribs) % 1 : 0.5, up = o.ribs ? Math.max(0, 1 - Math.min(ph, 1 - ph) * (seg / o.ribs)) : 0, q = r + up * (o.rib ?? 0) * Math.min(1, r / R + 0.2), c = Math.sin(g), d = Math.cos(g); at.push(this.v(cx + c * q, y, cz + d * q, (c * dy) / l, -dr / l, (d * dy) / l, (i / seg) * wrap, -run / m, id, o.ao ?? 1)); } }
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i < seg; i++) { const a = at[j * (seg + 1) + i], b = a + 1, c = a + seg + 1, d = c + 1; if (prof[j * 2] > 1e-4) this.i.push(a, b, d); if (prof[j * 2 + 2] > 1e-4) this.i.push(a, d, c); }
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Skin, ao = 1) { for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) new Wall(this, ax, az, bx, bz).rect(0, Math.hypot(bx - ax, bz - az), y0, y1, 0, s, { ao }); this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [x0, z1, x1, z1, x1, z0, x0, z0].map((q) => q / size(s)), s, ao); }
  data(): MeshData { const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let q = 0; q < this.p.length; q++) { const c = q % 3; box[c] = Math.min(box[c], this.p[q]); box[c + 3] = Math.max(box[c + 3], this.p[q]); } return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), uv: new Float32Array(this.t), k: new Uint8Array(this.k), idx: new Uint32Array(this.i), box }; }
}
/** Ear cutting for simple outlines. */
export function ears(p: number[]) {
  const n = p.length / 2, l = Array.from({ length: n }, (_, i) => i), o: number[][] = [], X = (a: number, b: number, c: number) => (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[c * 2] - p[a * 2]) * (p[b * 2 + 1] - p[a * 2 + 1]); let S = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; S += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } const g = Math.sign(S);
  for (let guard = 0; l.length > 3 && guard < 999; guard++) { let cut = false; for (let i = 0; i < l.length; i++) { const a = l[(i + l.length - 1) % l.length], b = l[i], c = l[(i + 1) % l.length]; if (X(a, b, c) * g <= 1e-9) continue; if (l.some((q) => q !== a && q !== b && q !== c && X(a, b, q) * g >= 0 && X(b, c, q) * g >= 0 && X(c, a, q) * g >= 0)) continue; o.push([a, b, c]); l.splice(i, 1); cut = true; break; } if (!cut) break; }
  if (l.length === 3) o.push([l[0], l[1], l[2]]); return o;
}
/** Height of a pointed Persian arch over its spring, 0 to 1, for t from -1 to 1. */
export const bow = (t: number) => { const q = Math.min(1, Math.abs(t)); return 0.76 * Math.sqrt(1 - q * q) + 0.24 * (1 - q); };
export interface Arch { /** half the width of the opening */ w: number; /** where the bow begins, and how high it goes from there */ spring: number; rise: number; /** metres the field lies behind the wall */ deep?: number; back?: Skin; spandrel?: Skin; reveal?: Skin; /** dark, open behind */ open?: boolean; /** nothing behind: a room or a way through follows */ hollow?: boolean; rim?: Skin }
export class Wall {
  len: number; dx: number; dz: number; nx: number; nz: number;
  constructor(public m: Mesh, public x: number, public z: number, x1: number, z1: number, public out = 0) { this.len = Math.hypot(x1 - x, z1 - z); this.dx = (x1 - x) / this.len; this.dz = (z1 - z) / this.len; this.nx = -this.dz; this.nz = this.dx; }
  at(a: number, y: number, d: number): V { d += this.out; return [this.x + this.dx * a + this.nx * d, y, this.z + this.dz * a + this.nz * d]; }
  rect(a0: number, a1: number, y0: number, y1: number, d: number, s: Skin, f: Fill = {}) {
    if (a1 - a0 < 1e-3 || y1 - y0 < 1e-3) return; const w = a1 - a0, h = y1 - y0, m = size(s), c = f.ao ?? 1, e = f.ao2 ?? c; let uv: number[];
    if (f.one) uv = [0, 1, 1, 1, 1, 0, 0, 0]; else if (f.fit === 'h') { const k = Math.max(1, Math.round(w / h)); uv = [0, 1, k, 1, k, 0, 0, 0]; } else if (f.fit === 'v') { const k = Math.max(1, Math.round(h / w)); uv = [0, 0, 0, 1, k, 1, k, 0]; } else uv = [a0 / m, -y0 / m, a1 / m, -y0 / m, a1 / m, -y1 / m, a0 / m, -y1 / m];
    this.m.quad([this.at(a0, y0, d), this.at(a1, y0, d), this.at(a1, y1, d), this.at(a0, y1, d)], uv, s, [c, c, e, e]);
  }
  /** Four strips round a field; gives back the field inside. */
  frame(a0: number, a1: number, y0: number, y1: number, t: number, s: Skin, d: number, foot = true): [number, number, number, number] {
    const b = foot ? t : 0; if (this.m.lod < 3) { this.seal(a0, a1, y0, y1, d, s); this.rect(a0, a0 + t, y0, y1, d, s, { fit: 'v' }); this.rect(a1 - t, a1, y0, y1, d, s, { fit: 'v' }); this.rect(a0 + t, a1 - t, y1 - t, y1, d, s, { fit: 'h' }); if (foot) this.rect(a0 + t, a1 - t, y0, y0 + t, d, s, { fit: 'h' }); } return [a0 + t, a1 - t, y0 + b, y1 - t];
  }
  /** Strips right behind the edges of a field: without them the sky glints through where corners of one piece meet the side of another. */
  seal(a0: number, a1: number, y0: number, y1: number, d: number, s: Skin) { if (this.m.lod > 2) return; const e = 0.05, q = d - 0.03; this.rect(a0 - e, a0 + e, y0, y1, q, s); this.rect(a1 - e, a1 + e, y0, y1, q, s); this.rect(a0, a1, y1 - e, y1 + e, q, s); }
  /** Out of the wall from d0 to d1, with its sides. */
  slab(a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, s: Skin, f: Fill = {}, sides: Skin = s) {
    this.rect(a0, a1, y0, y1, d1, s, f); const w = Math.abs(d1 - d0), m = size(sides), uv = [0, -y0 / m, w / m, -y0 / m, w / m, -y1 / m, 0, -y1 / m]; if (this.m.lod > 1 && w < 0.3) return; const q = this.m;
    q.quad([this.at(a0, y0, d0), this.at(a0, y0, d1), this.at(a0, y1, d1), this.at(a0, y1, d0)], uv, sides, f.ao); q.quad([this.at(a1, y0, d1), this.at(a1, y0, d0), this.at(a1, y1, d0), this.at(a1, y1, d1)], uv, sides, f.ao);
    q.quad([this.at(a0, y1, d1), this.at(a1, y1, d1), this.at(a1, y1, d0), this.at(a0, y1, d0)], [a0 / m, 0, a1 / m, 0, a1 / m, w / m, a0 / m, w / m], sides, f.ao); q.quad([this.at(a0, y0, d0), this.at(a1, y0, d0), this.at(a1, y0, d1), this.at(a0, y0, d1)], [a0 / m, 0, a1 / m, 0, a1 / m, w / m, a0 / m, w / m], sides, (f.ao ?? 1) * 0.7);
  }
  /** A field with a pointed arch in it: spandrels, reveal and what lies behind. */
  arch(a0: number, a1: number, y0: number, y1: number, d: number, o: Arch) {
    const L = this.m.lod, mid = (a0 + a1) / 2, n = [22, 12, 8, 4][L], deep = o.deep ?? 0.14, S = o.spandrel ?? 'vine', B = o.back ?? 'lattice', R = o.reveal ?? 'bricks', ms = size(S), mb = size(B), mr = size(R), in0 = o.open ? 0.12 : deep > 0.5 ? 0.42 : 0.82;
    this.seal(a0, a1, y0, y1, d, S); this.rect(a0, mid - o.w, y0, y1, d, S); this.rect(mid + o.w, a1, y0, y1, d, S); const X = Array.from({ length: n + 1 }, (_, i) => -Math.cos((i / n) * Math.PI)), Y = X.map((t) => o.spring + o.rise * bow(t)); let run = 0;
    const field = (dd: number, id: Skin, sz: number, ao: number, top: number) => { for (let i = 0; i < n; i++) { const p = mid + X[i] * o.w, q = mid + X[i + 1] * o.w; this.m.quad([this.at(p, y0, dd), this.at(q, y0, dd), this.at(q, Y[i + 1], dd), this.at(p, Y[i], dd)], [p / sz, -y0 / sz, q / sz, -y0 / sz, q / sz, -Y[i + 1] / sz, p / sz, -Y[i] / sz], id, [ao, ao, top, top]); } };
    for (let i = 0; i < n; i++) { const p = mid + X[i] * o.w, q = mid + X[i + 1] * o.w; this.m.quad([this.at(p, Y[i], d), this.at(q, Y[i + 1], d), this.at(q, y1, d), this.at(p, y1, d)], [p / ms, -Y[i] / ms, q / ms, -Y[i + 1] / ms, q / ms, -y1 / ms, p / ms, -y1 / ms], S);
      if ((L < 3 || o.hollow) && (L < 2 || deep > 0.5)) { const l = Math.hypot(q - p, Y[i + 1] - Y[i]); this.m.quad([this.at(p, Y[i], d - deep), this.at(q, Y[i + 1], d - deep), this.at(q, Y[i + 1], d), this.at(p, Y[i], d)], [run / mr, deep / mr, (run + l) / mr, deep / mr, (run + l) / mr, 0, run / mr, 0], R, [in0 * 0.7, in0 * 0.7, 0.8, 0.8]); run += l;
        if (o.rim && L === 0) { const e = 0.09, up = (t: number, h: number): [number, number] => { const g = Math.hypot(t, (h - o.spring) / o.rise) || 1; return [mid + t * o.w + (t / g) * e, h + ((h - o.spring) / o.rise / g) * e]; }, [pa, py] = up(X[i], Y[i]), [qa, qy] = up(X[i + 1], Y[i + 1]); this.m.quad([this.at(p, Y[i], d + 0.05), this.at(q, Y[i + 1], d + 0.05), this.at(qa, qy, d + 0.02), this.at(pa, py, d + 0.02)], [run / 0.6, 1, (run + l) / 0.6, 1, (run + l) / 0.6, 0, run / 0.6, 0], o.rim); } } }
    if ((L < 3 || o.hollow) && (L < 2 || deep > 0.5)) for (const s of [-1, 1]) { const a = mid + s * o.w, c: V[] = [this.at(a, y0, d), this.at(a, y0, d - deep), this.at(a, o.spring, d - deep), this.at(a, o.spring, d)], uv = [0, -y0 / mr, deep / mr, -y0 / mr, deep / mr, -o.spring / mr, 0, -o.spring / mr], ao = [0.85, in0 * 0.8, in0 * 0.8, 0.85]; if (s < 0) this.m.quad([c[0], c[1], c[2], c[3]], uv, R, ao); else this.m.quad([c[1], c[0], c[3], c[2]], [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], R, [ao[1], ao[0], ao[3], ao[2]]); }
    if (!o.hollow) field(L > 2 ? d - 0.1 : d - deep, o.open && L > 0 ? 'dark' : B, mb, in0, in0 * 0.75);
  }
}
