/** Shared by the page and the workers: noise, the cliff path, the displacement field, mesh buffers. No Three.js here. */
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const T = new Float32Array(4096);
{
  const r = rng(7);
  for (let i = 0; i < 4096; i++) T[i] = r();
}
const hs = (x: number, y: number, z: number) => T[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095];
/** Value noise, 0..1. */
export function n3(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const a = hs(i, j, k),
    b = hs(i + 1, j, k),
    c = hs(i, j + 1, k),
    d = hs(i + 1, j + 1, k),
    e = hs(i, j, k + 1),
    f = hs(i + 1, j, k + 1),
    g = hs(i, j + 1, k + 1),
    h = hs(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u,
    q = c + (d - c) * u,
    r = e + (f - e) * u,
    s = g + (h - g) * u,
    m = p + (q - p) * v,
    n = r + (s - r) * v;
  return m + (n - m) * w;
}
/** Signed fractal noise, about -0.5..0.5. */
export const fb = (x: number, y: number, z: number, o = 3) => {
  let a = 0.5,
    s = 0,
    t = 0;
  for (let i = 0; i < o; i++) {
    s += a * n3(x, y, z);
    t += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 5.7;
    z = z * 2.03 + 9.2;
  }
  return s / t - 0.5;
};

export const HLO = -6,
  HHI = 126,
  DU = 0.25;
export interface PathData {
  n: number;
  px: Float32Array;
  pz: Float32Array;
  nx: Float32Array;
  nz: Float32Array;
  foot: Float32Array;
  H: Float32Array;
  talus: Float32Array;
  calm: Float32Array;
  /** gully cut into the wall 0..1, how torn the wall is, and where the older relief stays */ gully: Float32Array;
  wild: Float32Array;
  keep: Float32Array;
  /** side ravines: metres cut back behind the line */ notch: Float32Array;
  u0: number;
  L: number;
  ub: number;
  us: number;
}
/** The cliff line, 1 m apart, wrapped round both ends. Normal points out of the rock. */
export class Path {
  constructor(public d: PathData) {}
  get U() {
    return this.d.n - 1;
  }
  a(k: 'px' | 'pz' | 'nx' | 'nz' | 'foot' | 'H' | 'talus' | 'calm' | 'gully' | 'wild' | 'keep' | 'notch', u: number) {
    const q = this.d[k];
    u = clamp(u, 0, this.d.n - 1.001);
    const i = u | 0;
    return q[i] + (q[i + 1] - q[i]) * (u - i);
  }
  /** World x, z of a point `out` metres in front of the line. */
  at(u: number, out = 0): [number, number] {
    return [this.a('px', u) + this.a('nx', u) * out, this.a('pz', u) + this.a('nz', u) * out];
  }
  /** Line position and signed distance (out of the rock) of a world point, starting from a guess. */
  proj(x: number, z: number, u: number): [number, number] {
    let o = 0;
    for (let i = 0; i < 4; i++) {
      const [px, pz] = this.at(u),
        nx = this.a('nx', u),
        nz = this.a('nz', u);
      u = clamp(u + ((x - px) * nz - (z - pz) * nx), 0, this.U);
      o = (x - px) * nx + (z - pz) * nz;
    }
    return [u, o];
  }
}
export interface FieldData {
  w: number;
  h: number;
  d: Float32Array;
}
/** Displacement of the face in metres along the normal, by path position and height over the foot. */
export class Field {
  constructor(public f: FieldData) {}
  at(u: number, h: number) {
    const { w, h: H, d } = this.f;
    const x = clamp(u / DU - 0.5, 0, w - 1.001),
      y = clamp((h - HLO) / DU - 0.5, 0, H - 1.001),
      i = x | 0,
      j = y | 0,
      a = x - i,
      b = y - j,
      o = j * w + i;
    return (d[o] * (1 - a) + d[o + 1] * a) * (1 - b) + (d[o + w] * (1 - a) + d[o + w + 1] * a) * b;
  }
}
/** Straight local frame at a niche: x along the cliff (east), y up from the floor, z into the rock. */
export interface Frame {
  ox: number;
  oz: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  y0: number;
  u: number;
}
export const toWorld = (f: Frame, x: number, y: number, z: number): [number, number, number] => [
  f.ox + f.tx * x - f.nx * z,
  f.y0 + y,
  f.oz + f.tz * x - f.nz * z,
];
export const toLocal = (f: Frame, x: number, y: number, z: number): [number, number, number] => {
  const a = x - f.ox,
    b = z - f.oz;
  return [a * f.tx + b * f.tz, y - f.y0, -(a * f.nx + b * f.nz)];
};

/** Plain vertex buffers. k = kind (1 rock interior), sky light, lamp light, tone (0.5 neutral, lower soot, higher fresh pale rock). */
export interface MeshData {
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  k: Uint8Array;
  idx: Uint32Array;
  box: number[];
}
export class Buf {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  k: number[] = [];
  i: number[] = [];
  get count() {
    return this.p.length / 3;
  }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, h = 0, a = 1, b = 1, c = 0, d = 0.5) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.t.push(u, h);
    this.k.push(clamp(a) * 255, clamp(b) * 255, clamp(c) * 255, clamp(d) * 255);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.i.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.i.push(a, b, c, a, c, d);
  }
  /** Smooth normals from the faces, for vertices from `from` on. */
  smooth(from = 0, start = 0) {
    const { p, n, i } = this;
    for (let q = from * 3; q < n.length; q++) n[q] = 0;
    for (let q = start; q < i.length; q += 3) {
      const a = i[q] * 3,
        b = i[q + 1] * 3,
        c = i[q + 2] * 3;
      const ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      for (const o of [a, b, c]) {
        n[o] += x;
        n[o + 1] += y;
        n[o + 2] += z;
      }
    }
    for (let q = from * 3; q < n.length; q += 3) {
      const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1;
      n[q] /= l;
      n[q + 1] /= l;
      n[q + 2] /= l;
    }
  }
  data(): MeshData {
    return pack(new Float32Array(this.p), new Float32Array(this.n), new Float32Array(this.t), new Uint8Array(this.k), new Uint32Array(this.i));
  }
}
export function pack(pos: Float32Array, nor: Float32Array, uv: Float32Array, k: Uint8Array, idx: Uint32Array): MeshData {
  const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i += 3)
    for (let c = 0; c < 3; c++) {
      const v = pos[i + c];
      if (v < box[c]) box[c] = v;
      if (v > box[c + 3]) box[c + 3] = v;
    }
  return { pos, nor, uv, k, idx, box };
}
export const buffers = (o: unknown): ArrayBuffer[] => {
  const s = new Set<ArrayBuffer>();
  const w = (v: unknown) => {
    if (!v || typeof v !== 'object') return;
    if (ArrayBuffer.isView(v)) s.add(v.buffer as ArrayBuffer);
    else for (const c of Object.values(v)) w(c);
  };
  w(o);
  return [...s];
};
