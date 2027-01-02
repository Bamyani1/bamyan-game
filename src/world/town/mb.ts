/** Mesh builder shared by every town generator. No three.js here: it runs in the worker. */
export const L = {
  MUD: 0,
  BRICKMUD: 1,
  PLASTER: 2,
  PLANKS: 3,
  SHUTTER: 4,
  CORR: 5,
  CONCRETE: 6,
  BRICK: 7,
  STONE: 8,
  ROOF: 9,
  CARPET: 10,
  WINWOOD: 11,
  WINALU: 12,
  DOORWOOD: 13,
  DOORMETAL: 14,
  CLOTH: 15,
  PACKS: 16,
  BOTTLES: 17,
  BOXES: 18,
  FABRIC: 19,
  PHONES: 20,
  APRICOT: 21,
  GREENS: 22,
  SACK: 23,
  STRAW: 24,
  BREAD: 25,
  METAL: 26,
  SOLAR: 27,
  WOOD: 28,
  MEAT: 29,
  EMIT: 30,
  PLAIN: 31,
  MUDFAC: 32,
  NUTS: 33,
  POTATO: 34,
  REDFRUIT: 35,
  PAKHSA: 36,
  DAUB: 37,
  BRUSH: 38,
  DUNG: 39,
  WINCASE: 40,
  WINPLAST: 41,
  DOORPLANK: 42,
  GATE: 43,
  KILIM: 44,
  LEAVES: 45,
  QUILT: 46,
  CHEST: 47,
  VELVET: 48,
  STRIPE: 49,
  BUFF: 50,
  /** plaster with its windows, for the far form of tall houses: no picture of its own, material.ts draws the windows. u counts bays, v floors. */ FACADE: 60,
  /** bottom of an open gutter: flat concrete that shows its tint as it is, like TOP */ GUTTER: 57,
  /** pavement of a street, like PAVE, but in stretches of slabs, small grey blocks and asphalt (material.ts) */ WALK: 58,
  /** pavement of square slabs, shows its tint as it is; u and v in metres / 2.4 along the street */ PAVE: 59,
  /** no pictures of their own either: panes of coated glass (one repeat is one pane), and two roofs that show their tint as it is, flat with the grain of concrete or of sheet metal */ GLASS: 61,
  TOP: 62,
  TIN: 63,
  SIGN: 100,
  /** letters of the same picture in any two colours (street/board.ts) */ BRAND: 101,
} as const;
/** Prop models that can stand in for generated goods close by. */
export const K = {
  TEASET: 0,
  TEAPOT: 1,
  BREAD: 2,
  POTATO: 3,
  TOMATO: 4,
  ONION: 5,
  CRATE: 6,
  GAS: 7,
  BUCKET: 8,
  TYRES: 9,
  RUG: 10,
  RUGHUNG: 11,
  RUGROLL: 12,
  CART: 13,
  KETTLE: 14,
  SAMOVAR: 15,
  THERMOS: 16,
  POT: 17,
  DAMBURA: 18,
  JUG: 19,
} as const;
/** kind, x, y, z, turn, scale x y z, tilt */
export type Prop = [number, number, number, number, number?, number?, number?, number?, number?];
/** Metres covered by one repeat of each layer. */
export const TILE: number[] = [
  2.4, 1.9, 2.4, 1.2, 1.2, 1.1, 2.4, 1.3, 1.7, 3.7, 2, 1, 1, 1, 1, 0.8, 1.4, 1.2, 1.4, 1.4, 1, 1, 1, 0.7, 1.1, 0.8, 1, 1, 0.6, 0.8, 1, 1, 3, 0.8, 0.8, 0.8, 2.4,
  1.7, 1, 0.9, 1, 1, 1, 1, 1.6, 0.9, 0.9, 1, 1, 1.5, 1.3,
];
TILE[L.TOP] = 3.1;
TILE[L.PAVE] = TILE[L.WALK] = 2.4;
TILE[L.GUTTER] = 3.1;
TILE[L.TIN] = 1.1;
export type RGB = readonly [number, number, number];
export const hex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export function rng(seed: number) {
  let a = (seed * 4294967296) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Rnd = () => number;
export const pick = <T>(r: Rnd, a: readonly T[]): T => a[Math.min(a.length - 1, (r() * a.length) | 0)];
const hs = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise3(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  return m(
    m(m(hs(i, j, k), hs(i + 1, j, k), u), m(hs(i, j + 1, k), hs(i + 1, j + 1, k), u), v),
    m(m(hs(i, j, k + 1), hs(i + 1, j, k + 1), u), m(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), u), v),
    w,
  );
}
/** Openings of a room in world space, eight numbers each: middle x y z, half its width along x and z, half its height, the way in along x and z. base: what floor and walls throw back. */
export interface Daylight {
  w: number[];
  base: number;
}
/** Daylight at a point that faces n, 0 to 1. The eye gets used to a dark room, so faint light counts for more than it measures. */
export function shine(D: Daylight, X: number, Y: number, Z: number, nx: number, ny: number, nz: number) {
  let e = D.base * (1 + 0.3 * ny);
  const W = D.w;
  for (let k = 0; k < W.length; k += 8) {
    const A = Math.hypot(W[k + 3], W[k + 4]) * W[k + 5];
    for (let i = -1; i <= 1; i += 2)
      for (let j = -1; j <= 1; j += 2) {
        const dx = W[k] + W[k + 3] * 0.5 * i - X,
          dy = W[k + 1] + W[k + 5] * 0.5 * j - Y,
          dz = W[k + 2] + W[k + 4] * 0.5 * i - Z,
          r2 = dx * dx + dy * dy + dz * dz + 0.03,
          il = 1 / Math.sqrt(r2),
          cw = -(dx * W[k + 6] + dz * W[k + 7]) * il;
        if (cw <= 0) continue;
        const cn = (dx * nx + dy * ny + dz * nz) * il;
        e += (A * (0.3 + 0.7 * cw) * cw * (Math.max(0, cn) * 0.92 + 0.08)) / (r2 * 3.1416);
      }
  }
  return Math.min(1, 1.32 * Math.pow(e, 0.7));
}
export interface Geo {
  p: Float32Array;
  n: Int8Array;
  uv: Float32Array;
  c: Uint8Array;
  d: Uint8Array;
  e: Uint8Array;
  i: Uint32Array;
  /** index counts: always in the shadow pass, then only close by */ cast: number;
  small: number;
  box: number[];
  /** props: kind, frame (12), rgb, glow, index group, start, count */ sw: Float32Array;
}
type F = [number, number, number, number, number, number, number, number, number, number, number, number];
export class MB {
  p = new Float32Array(3 << 15);
  n = new Int8Array(4 << 15);
  uvs = new Float32Array(2 << 15);
  c = new Uint8Array(4 << 15);
  d = new Uint8Array(4 << 15);
  e = new Uint8Array(4 << 15);
  ix = new Uint32Array(3 << 16);
  ix1 = new Uint32Array(3 << 15);
  ix2 = new Uint32Array(3 << 15);
  vn = 0;
  tn = 0;
  tn1 = 0;
  tn2 = 0;
  /** shadow: 2 always, 1 only near the camera, 0 never */ cast = 2;
  layer = 0;
  r = 255;
  g = 255;
  b = 255;
  glow = 0;
  /** inside a room: less light from the sky */ indoor = false;
  /** how far cloth gives way to the wind at a point of the local frame: 0 where it is tied, 1 where it hangs free. Only the CLOTH layer moves (see CLOTH in material.ts). */ slack:
    ((x: number, y: number, z: number) => number) | null = null;
  /** openings that let daylight into the room being built, see rooms/daylight.ts */ day: Daylight | null = null;
  /** weathering range in world y; hb < -1e8 turns it off */ hb = -1e9;
  ht = 1e9;
  cx = 0;
  cz = 0;
  seed = 0;
  private thin = -1;
  /** frame: origin, right, up, forward */ f: F = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
  private st: F[] = [];
  /** record prop swaps (full detail only) */ rec = false;
  private sw: number[] = [];
  lo = [1e9, 1e9, 1e9];
  hi = [-1e9, -1e9, -1e9];
  reset() {
    this.vn = this.tn = this.tn1 = this.tn2 = 0;
    this.cast = 2;
    this.st.length = 0;
    this.sw.length = 0;
    this.covers = [];
    this.slim = [];
    this.hulls = [];
    this.lo = [1e9, 1e9, 1e9];
    this.hi = [-1e9, -1e9, -1e9];
    this.world();
    this.weather();
    this.glow = 0;
    this.indoor = false;
    this.day = null;
    this.slack = null;
  }
  world() {
    this.f = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
    return this;
  }
  /** Local x along (ax, az), y up, z = outward. */
  frame(x: number, y: number, z: number, ax: number, az: number) {
    this.f = [x, y, z, ax, 0, az, 0, 1, 0, -az, 0, ax];
    return this;
  }
  yawFrame(x: number, y: number, z: number, yaw: number) {
    return this.frame(x, y, z, Math.cos(yaw), -Math.sin(yaw));
  }
  push() {
    this.st.push([...this.f] as F);
    return this;
  }
  pop() {
    this.f = this.st.pop()!;
    return this;
  }
  move(x: number, y: number, z: number) {
    const f = this.f;
    f[0] += f[3] * x + f[6] * y + f[9] * z;
    f[1] += f[4] * x + f[7] * y + f[10] * z;
    f[2] += f[5] * x + f[8] * y + f[11] * z;
    return this;
  }
  private rot(a: number, i: number, j: number) {
    const f = this.f,
      c = Math.cos(a),
      s = Math.sin(a);
    for (let k = 0; k < 3; k++) {
      const p = f[i + k],
        q = f[j + k];
      f[i + k] = p * c + q * s;
      f[j + k] = q * c - p * s;
    }
    return this;
  }
  rx(a: number) {
    return this.rot(a, 6, 9);
  }
  ry(a: number) {
    return this.rot(a, 9, 3);
  }
  rz(a: number) {
    return this.rot(a, 3, 6);
  }
  /** Draws the generated goods with fn and notes which models replace them near the camera. */
  swap(list: Prop[], fn: () => void, c: RGB = [255, 255, 255]) {
    const g = this.cast === 2 ? 0 : this.cast === 1 ? 1 : 2,
      at = () => (g === 0 ? this.tn : g === 1 ? this.tn1 : this.tn2),
      a = at();
    fn();
    if (!this.rec) return;
    const n = at() - a;
    list.forEach(([k, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0], i) => {
      this.push().move(x, y, z).ry(ry).rx(rx);
      const f = this.f;
      this.sw.push(
        k,
        f[0],
        f[1],
        f[2],
        f[3] * sx,
        f[4] * sx,
        f[5] * sx,
        f[6] * sy,
        f[7] * sy,
        f[8] * sy,
        f[9] * sz,
        f[10] * sz,
        f[11] * sz,
        c[0],
        c[1],
        c[2],
        this.glow + 256 * this.seed,
        g,
        a,
        i ? 0 : n,
      );
      this.pop();
    });
  }
  /** Where the next vertex and the next triangles will be, for takeIn. */
  /** what only the camera minds, see rooms/covers.ts */ covers: number[] = [];
  /** first and last vertex of what the hero brushes past (faces.ts) */ slim: number[] = [];
  /** solid things that stand on roofs: the corners of each in the world */ hulls: number[][] = [];
  /** A solid thing with these corners in the current frame; `more` adds them to the last one. Full detail only. */
  solid(v: number[], more = false) {
    if (!this.rec) return;
    if (!more) this.hulls.push([]);
    const f = this.f,
      o = this.hulls[this.hulls.length - 1];
    for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) o.push(f[k] + f[3 + k] * v[i] + f[6 + k] * v[i + 1] + f[9 + k] * v[i + 2]);
  }
  /** A solid thing with eight sides on the ground of the current frame. */
  solidRound(r: number, h: number) {
    for (let i = 0; i < 8; i++) {
      const x = r * Math.cos(i * 0.7854),
        z = r * Math.sin(i * 0.7854);
      this.solid([x, 0, z, x, h, z], i > 0);
    }
  }
  here() {
    return [this.vn, this.tn, this.tn1, this.tn2];
  }
  /** Things drawn since `a` that go into shop `id` when it closes (see fronts.ts): by(box of one connected thing in the shop's frame) says how many metres, 0 for what stays; `fold` pulls every point to the plane of the front instead. */
  takeIn(a: number[], id: number, at: [number, number, number, number, number], by: (lo: number[], hi: number[]) => number, fold = false) {
    const n = this.vn - a[0],
      v0 = a[0],
      up = new Int32Array(n).map((_, i) => i),
      root = (i: number) => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      },
      seen = new Map<string, number>(),
      [ox, oy, oz, ax, az] = at,
      q = new Float32Array(n * 3),
      p = this.p;
    for (let i = 0; i < n; i++) {
      const o = (v0 + i) * 3,
        dx = p[o] - ox,
        dz = p[o + 2] - oz;
      q[i * 3] = dx * ax + dz * az;
      q[i * 3 + 1] = p[o + 1] - oy;
      q[i * 3 + 2] = dz * ax - dx * az;
      const k = `${Math.round(p[o] * 200)},${Math.round(p[o + 1] * 200)},${Math.round(p[o + 2] * 200)}`,
        w = seen.get(k);
      if (w === undefined) seen.set(k, i);
      else up[root(i)] = root(w);
    }
    for (const [ix, s, e] of [
      [this.ix, a[1], this.tn],
      [this.ix1, a[2], this.tn1],
      [this.ix2, a[3], this.tn2],
    ] as [Uint32Array, number, number][])
      for (let t = s; t < e; t += 3) {
        const r = root(ix[t] - v0);
        up[root(ix[t + 1] - v0)] = r;
        up[root(ix[t + 2] - v0)] = r;
      }
    const box = new Map<number, [number[], number[]]>();
    for (let i = 0; i < n; i++) {
      const r = root(i);
      let b = box.get(r);
      if (!b)
        box.set(
          r,
          (b = [
            [1e9, 1e9, 1e9],
            [-1e9, -1e9, -1e9],
          ]),
        );
      for (let c = 0; c < 3; c++) {
        b[0][c] = Math.min(b[0][c], q[i * 3 + c]);
        b[1][c] = Math.max(b[1][c], q[i * 3 + c]);
      }
    }
    const far = new Map<number, number>();
    for (const [r, b] of box) far.set(r, by(b[0], b[1]));
    for (let i = 0; i < n; i++) {
      const m = far.get(root(i))!;
      if (m <= 0) continue;
      const w = Math.max(0, Math.min(63, Math.ceil((fold ? q[i * 3 + 2] + m : m) / 0.04))),
        o = (v0 + i) * 4;
      this.e[o + 2] = id & 255;
      this.e[o + 3] = (id >> 8) | (w << 2);
    }
  }
  /** Everything drawn since vertex `a` belongs to stall `no`, which is not there at night (see stalls.ts). */
  owned(a: number, no: number) {
    for (let i = a; i < this.vn; i++) {
      this.e[i * 4 + 2] = no & 255;
      this.e[i * 4 + 3] = no >> 8;
    }
  }
  mat(layer: number, c: RGB = [255, 255, 255], k = 1) {
    this.layer = layer;
    this.r = Math.min(255, c[0] * k);
    this.g = Math.min(255, c[1] * k);
    this.b = Math.min(255, c[2] * k);
    return this;
  }
  weather(hb = -1e9, ht = 1e9) {
    this.hb = hb;
    this.ht = ht;
    return this;
  }
  private grow() {
    const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => {
      const b = new (a.constructor as new (n: number) => T)(a.length * 2);
      b.set(a as never);
      return b;
    };
    this.p = g(this.p);
    this.n = g(this.n);
    this.uvs = g(this.uvs);
    this.c = g(this.c);
    this.d = g(this.d);
    this.e = g(this.e);
  }
  /** Vertex in the local frame. */
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number) {
    const f = this.f,
      i = this.vn++;
    if (i * 3 + 3 > this.p.length) this.grow();
    const X = f[0] + f[3] * x + f[6] * y + f[9] * z,
      Y = f[1] + f[4] * x + f[7] * y + f[10] * z,
      Z = f[2] + f[5] * x + f[8] * y + f[11] * z;
    const p = this.p,
      n = this.n,
      o = i * 4;
    if (this.slack && !this.indoor) {
      const k = this.slack(x, y, z);
      if (k > 0) {
        /* told to the shader by a normal shorter than one */ const q = (0.9 - 0.6 * Math.min(1, k)) / (Math.hypot(nx, ny, nz) || 1);
        nx *= q;
        ny *= q;
        nz *= q;
      }
    }
    p[i * 3] = X;
    p[i * 3 + 1] = Y;
    p[i * 3 + 2] = Z;
    n[o] = (f[3] * nx + f[6] * ny + f[9] * nz) * 127;
    n[o + 1] = (f[4] * nx + f[7] * ny + f[10] * nz) * 127;
    n[o + 2] = (f[5] * nx + f[8] * ny + f[11] * nz) * 127;
    this.uvs[i * 2] = u;
    this.uvs[i * 2 + 1] = w;
    const c = this.c,
      d = this.d,
      e = this.e;
    c[o] = this.r;
    c[o + 1] = this.g;
    c[o + 2] = this.b;
    c[o + 3] = this.glow;
    d[o] = this.layer;
    d[o + 1] =
      this.day && this.indoor
        ? shine(this.day, X, Y, Z, n[o] / 127, n[o + 1] / 127, n[o + 2] / 127) * 250
        : this.hb < -1e8
          ? 255
          : Math.max(0, Math.min(250, (Y - this.hb) * 40));
    d[o + 2] = this.thin >= 0 ? 254 : this.indoor ? 252 : this.ht > 1e8 ? 255 : Math.max(0, Math.min(250, (this.ht - Y) * 40));
    d[o + 3] = this.thin >= 0 ? this.thin : this.seed;
    e[o] = this.cx;
    e[o + 1] = this.cz;
    e[o + 2] = e[o + 3] = 0;
    const l = this.lo,
      h = this.hi;
    if (X < l[0]) l[0] = X;
    if (Y < l[1]) l[1] = Y;
    if (Z < l[2]) l[2] = Z;
    if (X > h[0]) h[0] = X;
    if (Y > h[1]) h[1] = Y;
    if (Z > h[2]) h[2] = Z;
    return i;
  }
  t(a: number, b: number, c: number) {
    if (this.cast === 1) {
      if (this.tn1 + 3 > this.ix1.length) {
        const q = new Uint32Array(this.ix1.length * 2);
        q.set(this.ix1);
        this.ix1 = q;
      }
      this.ix1[this.tn1++] = a;
      this.ix1[this.tn1++] = b;
      this.ix1[this.tn1++] = c;
      return;
    }
    if (!this.cast) {
      if (this.tn2 + 3 > this.ix2.length) {
        const q = new Uint32Array(this.ix2.length * 2);
        q.set(this.ix2);
        this.ix2 = q;
      }
      this.ix2[this.tn2++] = a;
      this.ix2[this.tn2++] = b;
      this.ix2[this.tn2++] = c;
      return;
    }
    if (this.tn + 3 > this.ix.length) {
      const q = new Uint32Array(this.ix.length * 2);
      q.set(this.ix);
      this.ix = q;
    }
    this.ix[this.tn++] = a;
    this.ix[this.tn++] = b;
    this.ix[this.tn++] = c;
  }
  /** a..d counter-clockwise from outside, a bottom left. uv spans u0,v0 (a) to u1,v1 (c). */
  quad(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    dx: number,
    dy: number,
    dz: number,
    u0 = 0,
    v0 = 0,
    u1 = 1,
    v1 = 1,
  ) {
    let nx = (by - ay) * (dz - az) - (bz - az) * (dy - ay),
      ny = (bz - az) * (dx - ax) - (bx - ax) * (dz - az),
      nz = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const a = this.v(ax, ay, az, nx, ny, nz, u0, v0),
      b = this.v(bx, by, bz, nx, ny, nz, u1, v0),
      c = this.v(cx, cy, cz, nx, ny, nz, u1, v1),
      d = this.v(dx, dy, dz, nx, ny, nz, u0, v1);
    this.t(a, b, c);
    this.t(a, c, d);
  }
  /** Same, uv in metres for the current layer. */
  tq(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    dx: number,
    dy: number,
    dz: number,
    ou = 0,
    ov = 0,
  ) {
    const k = 1 / (TILE[this.layer] ?? 1);
    this.quad(
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      cx,
      cy,
      cz,
      dx,
      dy,
      dz,
      ou * k,
      ov * k,
      ou * k + Math.hypot(bx - ax, by - ay, bz - az) * k,
      ov * k + Math.hypot(dx - ax, dy - ay, dz - az) * k,
    );
  }
  /** Wall quad facing +z, unit uv. */
  face(x0: number, y0: number, x1: number, y1: number, z: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    this.quad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, u0, v0, u1, v1);
  }
  /** Thin upright bar, w wide: one flat piece that turns to the viewer (THIN in material.ts). rank 0 is left out first when bars far away come too close together, 3 never. */
  bar(x: number, y0: number, y1: number, z: number, w: number, rank: number) {
    const h = w / 2;
    this.thin = rank;
    this.quad(x - h, y0, z, x + h, y0, z, x + h, y1, z, x - h, y1, z, -h, 0, h, (y1 - y0) / (TILE[this.layer] ?? 1));
    this.thin = -1;
  }
  /** mask bits: 1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mask = 63) {
    const o = (x0 + y0 * 1.7 + z0 * 2.3) % 7;
    if (mask & 16) this.tq(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, o);
    if (mask & 32) this.tq(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, o + 0.4);
    if (mask & 1) this.tq(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, o + 0.7);
    if (mask & 2) this.tq(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, o + 0.2);
    if (mask & 4) this.tq(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, o);
    if (mask & 8) this.tq(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, o);
  }
  /** Box with its image filling each visible face (cartons, doors). */
  ubox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mask = 21) {
    if (mask & 16) this.face(x0, y0, x1, y1, z1);
    if (mask & 32) this.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0);
    if (mask & 1) this.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1);
    if (mask & 2) this.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0);
    if (mask & 4) this.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0);
  }
  /** Surface of revolution around local y. profile: r,y pairs from bottom to top (outside faces out). */
  lathe(x: number, y: number, z: number, pr: number[], seg = 8, sx = 1, sz = 1, turns = 1) {
    const k = 1 / (TILE[this.layer] ?? 1),
      n = pr.length / 2;
    let vv = 0;
    const base = this.vn;
    for (let i = 0; i < n; i++) {
      const r = pr[i * 2],
        h = pr[i * 2 + 1],
        a = Math.max(0, i - 1),
        b = Math.min(n - 1, i + 1);
      const dr = pr[b * 2] - pr[a * 2],
        dh = pr[b * 2 + 1] - pr[a * 2 + 1],
        l = Math.hypot(dr, dh) || 1;
      if (i) vv += Math.hypot(r - pr[i * 2 - 2], h - pr[i * 2 - 1]) * k;
      for (let s = 0; s <= seg; s++) {
        const t = (s / seg) * Math.PI * 2 * turns,
          ct = Math.cos(t),
          sn = Math.sin(t);
        this.v(
          x + ct * r * sx,
          y + h,
          z + sn * r * sz,
          (ct * dh) / l,
          -dr / l,
          (sn * dh) / l,
          (s / seg) * Math.max(1, Math.round(Math.max(r, 0.12) * 6.28 * k)),
          vv,
        );
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let s = 0; s < seg; s++) {
        const a = base + i * (seg + 1) + s,
          b = a + 1,
          c = a + seg + 1,
          d = c + 1;
        if (pr[i * 2] > 1e-4) this.t(a, c, b);
        if (pr[i * 2 + 2] > 1e-4) this.t(b, c, d);
      }
  }
  cyl(x: number, y: number, z: number, r: number, h: number, seg = 8, r1 = r, cap = true) {
    this.lathe(x, y, z, cap ? [r, 0, r1, h, r1 * 0.98, h, 0, h] : [r, 0, r1, h], seg);
  }
  /** Pile of goods. */
  heap(x: number, y: number, z: number, rx: number, rz: number, h: number, seg = 9) {
    this.lathe(x, y, z, [1, 0, 0.82, h * 0.5, 0.45, h * 0.88, 0, h], seg, rx, rz);
  }
  /** Round bar between two local points. */
  rod(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, seg = 5, r1 = r, caps = false) {
    let dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0;
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    let ux = 0,
      uy = 1,
      uz = 0;
    if (Math.abs(dy) > 0.9) {
      ux = 1;
      uy = 0;
    }
    let ax = uy * dz - uz * dy,
      ay = uz * dx - ux * dz,
      az = ux * dy - uy * dx;
    const q = Math.hypot(ax, ay, az);
    ax /= q;
    ay /= q;
    az /= q;
    const bx = dy * az - dz * ay,
      by = dz * ax - dx * az,
      bz = dx * ay - dy * ax;
    const k = (this.layer === L.WOOD ? 0.4 : 1) / (TILE[this.layer] ?? 1),
      o = this.vn;
    for (let s = 0; s <= seg; s++) {
      const t = (s / seg) * Math.PI * 2,
        c = Math.cos(t),
        n = Math.sin(t),
        nx = ax * c + bx * n,
        ny = ay * c + by * n,
        nz = az * c + bz * n;
      this.v(x0 + nx * r, y0 + ny * r, z0 + nz * r, nx, ny, nz, s / seg, 0);
      this.v(x1 + nx * r1, y1 + ny * r1, z1 + nz * r1, nx, ny, nz, s / seg, l * k);
    }
    for (let s = 0; s < seg; s++) {
      const a = o + s * 2;
      this.t(a, a + 2, a + 1);
      this.t(a + 1, a + 2, a + 3);
    }
    if (caps)
      for (const [px, py, pz, rr, sg] of [
        [x1, y1, z1, r1, 1],
        [x0, y0, z0, r, -1],
      ]) {
        const m = this.v(px, py, pz, dx * sg, dy * sg, dz * sg, 0.5, 0.5);
        for (let s = 0; s <= seg; s++) {
          const t = (s / seg) * Math.PI * 2,
            c = Math.cos(t),
            n = Math.sin(t);
          this.v(
            px + (ax * c + bx * n) * rr,
            py + (ay * c + by * n) * rr,
            pz + (az * c + bz * n) * rr,
            dx * sg,
            dy * sg,
            dz * sg,
            0.5 + c * 0.2,
            0.5 + n * 0.2,
          );
        }
        for (let s = 0; s < seg; s++) sg > 0 ? this.t(m, m + 1 + s, m + 2 + s) : this.t(m, m + 2 + s, m + 1 + s);
      }
  }
  take(): Geo | null {
    if (!this.tn && !this.tn1 && !this.tn2) return null;
    const n = this.vn,
      sw = new Float32Array(this.sw),
      off = [0, this.tn, this.tn + this.tn1];
    for (let k = 0; k < sw.length; k += 20) sw[k + 18] += off[sw[k + 17]];
    const i = new Uint32Array(this.tn + this.tn1 + this.tn2);
    i.set(this.ix.subarray(0, this.tn));
    i.set(this.ix1.subarray(0, this.tn1), this.tn);
    i.set(this.ix2.subarray(0, this.tn2), this.tn + this.tn1);
    return {
      p: this.p.slice(0, n * 3),
      n: this.n.slice(0, n * 4),
      uv: this.uvs.slice(0, n * 2),
      c: this.c.slice(0, n * 4),
      d: this.d.slice(0, n * 4),
      e: this.e.slice(0, n * 4),
      i,
      cast: this.tn,
      small: this.tn1,
      box: [...this.lo, ...this.hi],
      sw,
    };
  }
}
/** Ear clipping for small simple polygons (x,z pairs). Returns index triples. */
export function clip(p: number[]) {
  const n = p.length / 2,
    id = Array.from({ length: n }, (_, i) => i),
    out: number[] = [];
  let A = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    A += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
  }
  const s = A > 0 ? 1 : -1;
  const cr = (a: number, b: number, c: number) =>
    ((p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2])) * s;
  let guard = 0;
  while (id.length > 3 && guard++ < 400) {
    let cut = false;
    for (let i = 0; i < id.length; i++) {
      const a = id[(i + id.length - 1) % id.length],
        b = id[i],
        c = id[(i + 1) % id.length];
      if (cr(a, b, c) <= 1e-6) continue;
      let ok = true;
      for (const q of id)
        if (q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) {
          ok = false;
          break;
        }
      if (!ok) continue;
      out.push(a, b, c);
      id.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) id.splice(0, 1);
  }
  if (id.length === 3) out.push(id[0], id[1], id[2]);
  return out;
}
/** Signs in the atlas: columns and rows. */
export const SIGN_COLS = 4,
  SIGN_ROWS = 64;
/** Sign board facing +z. */
export function signBoard(m: MB, id: number, x0: number, y0: number, x1: number, y1: number, z: number, frame: RGB, glow = 0) {
  const g = m.glow;
  const c = id % SIGN_COLS,
    r = (id / SIGN_COLS) | 0;
  m.mat(L.SIGN).glow = glow;
  m.face(x0, y0, x1, y1, z, c / SIGN_COLS + 0.002, (r + 1) / SIGN_ROWS - 0.0006, (c + 1) / SIGN_COLS - 0.002, r / SIGN_ROWS + 0.0006);
  m.glow = g;
  m.mat(L.METAL, frame);
  const t = 0.035;
  m.box(x0 - t, y0 - t, z - 0.06, x1 + t, y0, z + 0.015);
  m.box(x0 - t, y1, z - 0.06, x1 + t, y1 + t, z + 0.015);
  m.box(x0 - t, y0, z - 0.06, x0, y1, z + 0.015);
  m.box(x1, y0, z - 0.06, x1 + t, y1, z + 0.015);
}
/** Uneven heap. pow 1 is a cone, 3 a dome; rough bends its outline and top. Gives back a point on it for turn a and distance q (0 to 1). */
export function mound(
  m: MB,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  h: number,
  pow: number,
  rough: number,
  seed: number,
  seg: number,
  rings: number,
) {
  const P = (a: number, q: number): [number, number, number] => {
    const c = Math.cos(a),
      s = Math.sin(a),
      R = q * (1 + rough * (noise3(c * 1.6 + seed, s * 1.6, 3) - 0.5) + rough * 0.45 * (noise3(c * 4 + seed, s * 4, q * 3) - 0.5)),
      H = h * (1 - Math.pow(q, pow)) * (1 + rough * 1.3 * (noise3(c * q * 2.6 + seed, s * q * 2.6, 7) - 0.5));
    return [x + c * R * rx, y + H, z + s * R * rz];
  };
  const k = 1 / (TILE[m.layer] ?? 1),
    b = m.vn,
    n = seg + 1;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= seg; i++) {
      const q = 1 - j / rings,
        a = ((i % seg) / seg) * 6.2832,
        p = P(a, q),
        e = 0.12,
        A = P(a + 0.25, Math.max(q, 0.1)),
        B = P(a - 0.25, Math.max(q, 0.1)),
        C = P(a, q + e),
        F = P(a, Math.max(0, q - e));
      const ux = B[0] - A[0],
        uy = B[1] - A[1],
        uz = B[2] - A[2],
        vx = F[0] - C[0],
        vy = F[1] - C[1],
        vz = F[2] - C[2];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const l = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1);
      nx /= l;
      ny /= l;
      nz /= l;
      m.v(p[0], p[1], p[2], nx, ny, nz, (i / seg) * Math.max(1, Math.round((rx + rz) * 2.4 * k)), (1 - q) * Math.hypot((rx + rz) / 2, h) * k);
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = b + j * n + i;
      if (j < rings - 1) m.t(a, a + n, a + n + 1);
      /* the last ring closes at the top */ m.t(a, a + n + 1, a + 1);
    }
  return P;
}
/** Stuffed cushion or mattress: a box with full, rounded sides. */
export function cushion(m: MB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, e = 0.45, seg = 16, rings = 6) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    cz = (z0 + z1) / 2,
    a = (x1 - x0) / 2,
    b = (y1 - y0) / 2,
    c = (z1 - z0) / 2,
    k = 1 / (TILE[m.layer] ?? 1),
    S = (t: number, p: number) => Math.sign(t) * Math.pow(Math.abs(t), p),
    o = m.vn,
    n = seg + 1;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= seg; i++) {
      const v = (j / rings - 0.5) * Math.PI,
        u = (i / seg + 0.5 / seg) * 6.2832,
        cv = Math.cos(v),
        sv = Math.sin(v),
        x = S(cv, 0.6) * S(Math.cos(u), e),
        yy = S(sv, 0.8),
        z = S(cv, 0.6) * S(Math.sin(u), e);
      let nx = (S(cv, 1.4) * S(Math.cos(u), 2 - e)) / a,
        ny = S(sv, 1.2) / b,
        nz = (S(cv, 1.4) * S(Math.sin(u), 2 - e)) / c;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      m.v(cx + x * a, cy + yy * b, cz + z * c, nx, ny, nz, (cx + x * a) * k, (cz + z * c + yy * b) * k);
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const q = o + j * n + i;
      m.t(q, q + n, q + n + 1);
      m.t(q, q + n + 1, q + 1);
    }
}
/** Tyre lying flat or standing. */
export const tyre = (m: MB, x: number, y: number, z: number, R: number, flat: boolean) => {
  m.push().move(x, y, z);
  if (!flat) m.rx(1.5708);
  m.mat(L.PLAIN, [38, 36, 35]);
  const w = R * 0.32;
  m.lathe(0, flat ? 0 : -w / 2, 0, [R * 0.6, 0, R * 0.94, 0, R, w * 0.25, R, w * 0.75, R * 0.94, w, R * 0.6, w, R * 0.57, w * 0.5, R * 0.6, 0], 12);
  m.pop();
};
