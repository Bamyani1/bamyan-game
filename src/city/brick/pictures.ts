/** Bricks, paving, stones, earth and grass drawn by rule in the colours of the photos of Herat and Kabul and of squared stone. Runs in a worker. */
export const S = 512,
  LAYERS = 16;
/** Metres one repeat covers. */
export const SIZE = [1.5, 1.5, 1.5, 1.6, 2.4, 1.8, 2.2, 1.2, 1.16, 3.2, 3.2, 3.6, 2.6, 2.8, 0.42, 3];
const N = S * S,
  hash = (a: number, b: number, c = 0) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
/** Noise that repeats after p cells. */
const val = (x: number, y: number, p: number, s: number) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const h = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p, s);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
};
const field = (p: number, oct: number, s: number, sy = 1) => {
  const o = new Float32Array(N);
  let a = 1,
    t = 0;
  for (let k = 0; k < oct; k++) {
    const q = p << k;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) o[i] += a * val((x / S) * q, (y / S) * q * sy, q, s + k);
    t += a;
    a *= 0.55;
  }
  for (let i = 0; i < N; i++) o[i] /= t;
  return o;
};
const step = (a: number, b: number, x: number) => {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
type Dot = (i: number, x: number, y: number, o: number[]) => void;
export interface Pictures {
  col: Uint8Array;
  nor: Uint8Array;
  /** mean colour of each layer, linear */ mean: number[];
}
export function draw(): Pictures {
  const col = new Uint8Array(N * 4 * LAYERS),
    nor = new Uint8Array(N * 4 * LAYERS),
    mean: number[] = [],
    H = new Float32Array(N),
    A = field(4, 6, 11),
    B = field(16, 4, 23),
    C = field(64, 3, 31),
    W = field(8, 4, 47);
  /** Takes the large light and dark patches out of a layer: they would show as a grid from far. The material puts patches of its own in. */
  const even = (b: number) => {
    const w = 48,
      low = new Float32Array(N),
      t = new Float32Array(N);
    let all = 0;
    for (let i = 0; i < N; i++) {
      low[i] = col[b + i * 4] + col[b + i * 4 + 1] + col[b + i * 4 + 2];
      all += low[i] / N;
    }
    for (let pass = 0; pass < 4; pass++) {
      const d = pass & 1 ? S : 1,
        e = pass & 1 ? 1 : S;
      for (let r = 0; r < S; r++) {
        let sum = 0;
        for (let k = -w; k < w; k++) sum += low[r * e + (k & (S - 1)) * d];
        for (let k = 0; k < S; k++) {
          t[r * e + k * d] = sum / (2 * w);
          sum += low[r * e + ((k + w) & (S - 1)) * d] - low[r * e + ((k - w) & (S - 1)) * d];
        }
      }
      low.set(t);
    }
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) col[b + i * 4 + c] = Math.min(255, (col[b + i * 4 + c] * all) / low[i]);
  };
  /** f fills o: red, green, blue 0..255, height in centimetres, roughness */
  const layer = (l: number, f: Dot) => {
    const o = [0, 0, 0, 0, 0.92],
      b = l * N * 4,
      m = [0, 0, 0],
      px = (SIZE[l] * 100) / S,
      R = new Float32Array(N);
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        o[4] = 0.92;
        f(i, x, y, o);
        for (let c = 0; c < 3; c++) {
          const v = Math.max(0, Math.min(255, o[c]));
          col[b + i * 4 + c] = v;
          m[c] += (v / 255) ** 2.2;
        }
        H[i] = o[3];
        R[i] = o[4];
      }
    mean.push(...m.map((v) => v / N));
    if ((l < 7 || l > 8) && l !== 14) even(b);
    for (let y = 0, i = 0; y < S; y++)
      for (let x = 0; x < S; x++, i++) {
        const X = (k: number) => y * S + ((x + k + S) & (S - 1)),
          Y = (k: number) => ((y + k + S) & (S - 1)) * S + x,
          dx = (H[X(1)] - H[X(-1)]) / (2 * px),
          dy = (H[Y(1)] - H[Y(-1)]) / (2 * px),
          q = 1 / Math.sqrt(dx * dx + dy * dy + 1),
          j = b + i * 4,
          hollow = Math.max(0, (H[X(4)] + H[X(-4)] + H[Y(4)] + H[Y(-4)]) / 4 - H[i]);
        nor[j] = 127.5 - dx * q * 127.5;
        nor[j + 1] = 127.5 - dy * q * 127.5;
        nor[j + 2] = R[i] * 255;
        nor[j + 3] = 255 * Math.max(0.35, 1 - hollow * 0.55);
        col[j + 3] = Math.max(0, Math.min(255, 128 + H[i] * 60));
      }
  };
  /** Courses of bricks of uneven length with wavy edges: distance to the joint in cm, a number for the brick. */
  const rows = 20,
    ends = Array.from({ length: rows }, (_, r) => {
      const e = [0];
      let s = 0;
      for (let k = 0; k < 6; k++) {
        const w = 0.7 + hash(r, k, 5) * 0.7;
        s += w;
        e.push(s);
      }
      return e.map((v) => (v / s) * S);
    }),
    shift = Array.from({ length: rows }, (_, r) => hash(r, 3, 9) * S);
  const bond = (i: number, x: number, y: number, wave: number): [number, number, number] => {
    const h = S / rows,
      wy = (y + (W[i] - 0.5) * wave + S) % S,
      r = Math.floor(wy / h) % rows,
      fy = wy - r * h,
      wx = (x + shift[r] + (B[i] - 0.5) * wave + S) % S,
      e = ends[r];
    let k = 0;
    while (k < 5 && wx > e[k + 1]) k++;
    const px = 150 / S;
    return [Math.min(fy, h - fy) * px, Math.min(wx - e[k], e[k + 1] - wx) * px, hash(r, k, 77)];
  };
  const tone = (id: number, o: number[]) => {
    const t =
      id < 0.12
        ? [206, 172, 118]
        : id < 0.2
          ? [180, 130, 92]
          : id < 0.27
            ? [164, 134, 98]
            : [194 + (id - 0.6) * 24, 157 + (id - 0.6) * 22, 112 + (id - 0.6) * 18];
    o[0] = t[0];
    o[1] = t[1];
    o[2] = t[2];
  };
  const lit = (o: number[], k: number) => {
    o[0] *= k;
    o[1] *= k;
    o[2] *= k;
  };
  layer(0, (i, x, y, o) => {
    const [dy, dx, id] = bond(i, x, y, 7),
      e = step(0.25, 0.75, dy + (C[i] - 0.5) * 0.5) * step(0.2, 0.7, dx + (C[i] - 0.5) * 0.5);
    tone(id, o);
    const m = [184, 156, 118];
    for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * (0.25 + 0.75 * e);
    lit(o, 0.8 + 0.26 * B[i] + 0.2 * (C[i] - 0.3) - (1 - e) * 0.16);
    o[3] = e * (0.75 + id * 0.5) + (C[i] - 0.5) * 0.45;
  });
  layer(1, (i, x, y, o) => {
    const [dy, dx, id] = bond(i, x, y, 10),
      worn = step(0.35, 0.7, A[i]),
      e = step(0.3, 1.5, dy + (B[i] - 0.5) * 1.4) * step(0.2, 1, dx + (C[i] - 0.5) * 1.2);
    tone(id, o);
    o[0] *= 0.98;
    o[1] *= 0.94;
    o[2] *= 0.86;
    const m = [172, 142, 104];
    for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * e * (1 - 0.55 * worn);
    lit(o, 0.76 + 0.3 * B[i] + 0.3 * (C[i] - 0.3) - (1 - e) * 0.13);
    o[3] = e * (0.8 + id * 1.2) * (1 - 0.55 * worn) + (C[i] - 0.5) * 0.9;
    o[4] = 0.97;
  });
  layer(2, (i, x, y, o) => {
    const h = 85.34 / 2,
      r = Math.floor(y / h),
      q = (x + (r & 1 ? 43 : 0)) % S,
      k = Math.floor(q / (S / 6)),
      fx = q - (k * S) / 6,
      fy = y - r * h,
      d = Math.min(fx, S / 6 - fx, fy, h - fy) * 0.29 + (C[i] - 0.5) * 0.35,
      e = step(0.15, 0.6, d),
      id = hash(r, k, 4);
    const t = [198 + id * 20, 176 + id * 18, 140 + id * 16];
    o[0] = t[0];
    o[1] = t[1];
    o[2] = t[2];
    lit(o, 0.78 + 0.3 * B[i] - (1 - e) * 0.24 + (C[i] - 0.5) * 0.12);
    o[3] = e * 0.45 + (C[i] - 0.5) * 0.25 + id * 0.12;
  });
  {
    const n = 11,
      pt = Array.from({ length: n * n }, (_, q) => [
        ((q % n) + 0.15 + 0.7 * hash(q, 1)) / n,
        (Math.floor(q / n) + 0.15 + 0.7 * hash(q, 2)) / n,
        hash(q, 3),
      ]);
    layer(3, (i, x, y, o) => {
      let a = 9,
        b = 9,
        id = 0;
      const u = x / S + (B[i] - 0.5) * 0.02,
        v = y / S,
        cx = Math.floor(u * n),
        cy = Math.floor(v * n);
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++) {
          const gx = cx + k,
            gy = cy + j,
            p = pt[(((gy % n) + n) % n) * n + (((gx % n) + n) % n)],
            X = p[0] + Math.floor(gx / n),
            Y = p[1] + Math.floor(gy / n),
            d = Math.hypot(u - X, v - Y);
          if (d < a) {
            b = a;
            a = d;
            id = p[2];
          } else if (d < b) b = d;
        }
      const e = step(0.004, 0.03, b - a);
      const g = 128 + id * 60;
      const u2 = hash(Math.round(id * 9999), 5);
      o[0] = g * (1.02 + u2 * 0.1);
      o[1] = g * (0.95 + u2 * 0.02);
      o[2] = g * (0.88 - u2 * 0.12);
      const m = [172, 148, 112];
      for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * e;
      lit(o, 0.8 + 0.3 * B[i]);
      o[3] = Math.min(1.9, Math.sqrt(Math.max(0, b - a)) * 11) + (C[i] - 0.5) * 0.3;
      o[4] = 0.85;
    });
  }
  layer(4, (i, _x, _y, o) => {
    const st = step(0.62, 0.72, C[i]);
    o[0] = 164;
    o[1] = 143;
    o[2] = 112;
    lit(o, 0.72 + 0.4 * A[i] + 0.2 * (B[i] - 0.5) + st * 0.12);
    o[3] = A[i] * 2 + B[i] * 1.2 + st * 0.7;
  });
  layer(5, (i, _x, y, o) => {
    const b = C[(((y >> 2) * S + ((i * 3) & (S - 1))) | 0) % N],
      dry = step(0.42, 0.66, A[i] + (b - 0.5) * 0.3);
    o[0] = 96 + 72 * dry;
    o[1] = 108 + 38 * dry;
    o[2] = 58 + 38 * dry;
    lit(o, 0.55 + 0.6 * b + 0.25 * B[i]);
    o[3] = b * 2.4 + B[i];
  });
  layer(6, (i, _x, _y, o) => {
    o[0] = 176;
    o[1] = 155;
    o[2] = 125;
    lit(o, 0.8 + 0.3 * A[i] + 0.16 * (C[i] - 0.5));
    o[3] = A[i] * 1.2 + C[i] * 0.4;
  });
  layer(7, (i, x, y, o) => {
    const p = Math.floor((x / S) * 7),
      f = ((x / S) * 7) % 1,
      e = step(0, 0.06, Math.min(f, 1 - f)),
      g = B[((y >> 3) * S + ((x * 5 + p * 91) & (S - 1))) % N];
    o[0] = 104;
    o[1] = 74;
    o[2] = 50;
    lit(o, 0.6 + 0.6 * g + 0.2 * hash(p, 8) - (1 - e) * 0.4);
    o[3] = e * 0.7 + g * 0.4;
    o[4] = 0.75;
  });
  layer(8, (i, x, y, o) => {
    const p = Math.floor((x / S) * 16),
      f = ((x + (C[i] - 0.5) * 6) / S) * 16 - p,
      g = ((y / S) * 4) % 1,
      id = hash(p, Math.floor((y / S) * 4), 12),
      e = step(0, 0.16, Math.min(f, 1 - f)) * step(0, 0.05, Math.min(g, 1 - g));
    tone(id, o);
    lit(o, 0.8 + 0.26 * B[i] - (1 - e) * 0.34);
    o[3] = e * (1 + id * 0.5) + (C[i] - 0.5) * 0.5;
  });
  /** Squared blocks in courses, rough faced, pale joints: the walls and the gate of the Arg. Then the same as smooth slabs. */
  for (const slab of [false, true]) {
    const n = slab ? 8 : 12,
      long = slab ? 0.75 : 0.5,
      cut = Array.from({ length: n }, (_, r) => {
        const e = [0];
        let s = 0;
        const m = Math.round(3.2 / long);
        for (let k = 0; k < m; k++) e.push((s += 0.65 + 0.7 * hash(r, k, slab ? 71 : 61)));
        return e.map((v) => (v / s) * S);
      });
    layer(slab ? 10 : 9, (i, x, y, o) => {
      const h = S / n,
        wy = (y + (B[i] - 0.5) * 2 + S) % S,
        r = Math.floor(wy / h) % n,
        fy = wy - r * h,
        wx = (x + hash(r, 1, 63) * S + (B[i] - 0.5) * 2 + S) % S,
        e = cut[r];
      let k = 0;
      while (k < e.length - 2 && wx > e[k + 1]) k++;
      const px = 320 / S,
        d = Math.min(Math.min(fy, h - fy), Math.min(wx - e[k], e[k + 1] - wx)) * px,
        id = hash(r, k, slab ? 67 : 65),
        u = hash(r, k, 69),
        f = step(slab ? 0.3 : 0.5, slab ? 0.9 : 1.6, d + (C[i] - 0.5) * 0.5);
      if (slab) {
        o[0] = 142 + id * 20;
        o[1] = 142 + id * 18;
        o[2] = 140 + id * 14;
      } else {
        /* no two blocks alike: blue-grey ones, dark and pale, and here and there a sandy one */ const g = 130 + id * 50,
          warm = u > 0.88 ? 0.8 : 0.1 + u * 0.35;
        o[0] = g * (0.975 + warm * 0.12);
        o[1] = g * (0.985 + warm * 0.02);
        o[2] = g * (0.98 - warm * 0.18);
      }
      const m = slab ? [122, 120, 114] : [160, 160, 156];
      for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * f;
      lit(o, 0.82 + 0.24 * B[i] + 0.2 * (C[i] - 0.4));
      o[3] = slab ? f * 0.35 + (C[i] - 0.5) * 0.2 : f * (0.8 + B[i] * 1.6 + id * 0.5) + (C[i] - 0.5) * 0.7;
      o[4] = slab ? 0.8 : 0.94;
    });
  }
  /** Field stones as they come, laid flat in rows in much mud: Bala Hissar. */
  {
    const nx = 13,
      ny = 24,
      at = (gx: number, gy: number) => {
        const q = (((gy % ny) + ny) % ny) * nx + (((gx % nx) + nx) % nx);
        return [(gx + (gy & 1) * 0.5 + 0.12 + 0.76 * hash(q, 21)) / nx, (gy + 0.3 + 0.4 * hash(q, 22)) / ny, hash(q, 23), hash(q, 24)];
      };
    layer(11, (i, x, y, o) => {
      const u = x / S + (B[i] - 0.5) * 0.022,
        v = y / S + (W[i] - 0.5) * 0.02,
        cx = Math.floor(u * nx),
        cy = Math.floor(v * ny);
      let a = 9,
        b = 9,
        id = 0,
        t = 0;
      for (let j = -1; j < 2; j++)
        for (let k = -2; k < 2; k++) {
          const p = at(cx + k, cy + j),
            d = Math.hypot((u - p[0]) * nx, (v - p[1]) * ny * 0.92);
          if (d < a) {
            b = a;
            a = d;
            id = p[2];
            t = p[3];
          } else if (d < b) b = d;
        }
      /* some stones lie deep in the mud, some are gone */
      const e = step(0.1, 0.34, b - a + (C[i] - 0.5) * 0.16) * step(0.12, 0.3, t + (A[i] - 0.5) * 0.5),
        g = 146 + id * 42,
        m = [181, 154, 118];
      o[0] = g * 1.05;
      o[1] = g * (0.925 + t * 0.035);
      o[2] = g * (0.78 + t * 0.11);
      for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * e;
      lit(o, 0.8 + 0.24 * B[i] + 0.22 * (C[i] - 0.4) - (1 - e) * 0.07);
      o[3] = e * (1.6 + id * 2.2) + B[i] * 1.4 + (C[i] - 0.5) * 0.9;
      o[4] = 0.97;
    });
  }
  /** Grey-white marble in large slabs with drifting veins: the mosque and the tomb of Babur's Gardens. */
  {
    const V = field(3, 5, 91);
    layer(12, (i, x, y, o) => {
      const h = S / 4,
        r = Math.floor(y / h),
        q = (x + hash(r, 1, 93) * S) % S,
        k = Math.floor(q / (S / 3)),
        d = Math.min(q - (k * S) / 3, ((k + 1) * S) / 3 - q, y - r * h, h - (y - r * h)) * (260 / S),
        id = hash(r, k, 94),
        w = Math.abs(Math.sin((V[i] * 9 + W[i] * 1.6 + id * 7 + (x + y) / S) * 3.1)),
        vein = step(0.22, 0, w) * (0.4 + 0.6 * A[i]),
        e = step(0.1, 0.5, d);
      o[0] = 210 + id * 16;
      o[1] = 209 + id * 14;
      o[2] = 202 + id * 14;
      lit(o, 0.88 + 0.16 * V[i] + 0.07 * (B[i] - 0.5) - vein * 0.07 - (1 - e) * 0.26);
      o[3] = e * 0.12;
      o[4] = 0.55 + 0.2 * B[i];
    });
  }
  /** Broken field stone laid close, grey, tan and brown: the terraces of Babur's Gardens. */
  {
    const nx = 6,
      ny = 17,
      at = (gx: number, gy: number) => {
        const q = (((gy % ny) + ny) % ny) * nx + (((gx % nx) + nx) % nx);
        return [(gx + (gy & 1) * 0.5 + 0.1 + 0.8 * hash(q, 41)) / nx, (gy + 0.25 + 0.5 * hash(q, 42)) / ny, hash(q, 43), hash(q, 44)];
      };
    layer(13, (i, x, y, o) => {
      const u = x / S + (B[i] - 0.5) * 0.016,
        v = y / S + (W[i] - 0.5) * 0.016,
        cx = Math.floor(u * nx),
        cy = Math.floor(v * ny);
      let a = 9,
        b = 9,
        id = 0,
        t = 0;
      for (let j = -1; j < 2; j++)
        for (let k = -2; k < 2; k++) {
          const p = at(cx + k, cy + j),
            d = Math.max(Math.abs(u - p[0]) * nx * 0.9, Math.abs(v - p[1]) * ny) * 0.6 + Math.hypot((u - p[0]) * nx * 0.9, (v - p[1]) * ny) * 0.4;
          if (d < a) {
            b = a;
            a = d;
            id = p[2];
            t = p[3];
          } else if (d < b) b = d;
        }
      const e = step(0.03, 0.15, b - a + (C[i] - 0.5) * 0.08),
        g = 122 + id * 58,
        warm = t > 0.6 ? (t - 0.6) * 2 : 0;
      o[0] = g * (1 + warm * 0.1);
      o[1] = g * (0.985 - warm * 0.03);
      o[2] = g * (0.945 - warm * 0.18);
      const m = [139, 131, 116];
      for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * e;
      lit(o, 0.78 + 0.3 * B[i] + 0.22 * (C[i] - 0.4) - (1 - e) * 0.16);
      o[3] = e * (1.4 + id * 1.6) + B[i] * 1.1 + (C[i] - 0.5) * 0.6;
      o[4] = 0.95;
    });
  }
  /** Paving of split stone in uneven courses, as on the paths of Babur's Gardens. */
  {
    const n = 13,
      edge = [0];
    for (let r = 0; r < n; r++) edge.push(edge[r] + 0.6 + 0.8 * hash(r, 5, 101));
    const cut = Array.from({ length: n }, (_, r) => {
      const e = [0];
      for (let k = 0; k < 5; k++) e.push(e[k] + 0.5 + hash(r, k, 103));
      return e.map((v) => (v / e[5]) * S);
    });
    layer(15, (i, x, y, o) => {
      const wy = (y + (W[i] - 0.5) * 14 + S) % S,
        q = (wy / S) * edge[n];
      let r = 0;
      while (r < n - 1 && q > edge[r + 1]) r++;
      const wx = (x + hash(r, 1, 107) * S + (B[i] - 0.5) * 12 + S) % S,
        e = cut[r];
      let k = 0;
      while (k < 4 && wx > e[k + 1]) k++;
      const px = 300 / S,
        d = Math.min((Math.min(q - edge[r], edge[r + 1] - q) * S) / edge[n], wx - e[k], e[k + 1] - wx) * px,
        id = hash(r, k, 109),
        f = step(0.3, 1.5, d + (C[i] - 0.5) * 1.2),
        g = 158 + id * 34,
        m = [126, 117, 101];
      o[0] = g * (1.01 + 0.04 * hash(r, k, 111));
      o[1] = g * 0.975;
      o[2] = g * (0.93 - 0.05 * hash(r, k, 113));
      for (let c = 0; c < 3; c++) o[c] = m[c] + (o[c] - m[c]) * f;
      lit(o, 0.82 + 0.22 * B[i] + 0.18 * (C[i] - 0.4));
      o[3] = f * (0.7 + id * 0.5) + (C[i] - 0.5) * 0.5;
      o[4] = 0.9;
    });
  }
  /** A marble screen, its openings painted dark. */
  layer(14, (_i, x, y, o) => {
    const n = 6,
      r = Math.floor((y / S) * n),
      u = (((x / S) * n + (r & 1) * 0.5) % 1) - 0.5,
      v = (((y / S) * n) % 1) - 0.5,
      d = Math.max(Math.abs(u) * 0.87 + Math.abs(v) * 0.5, Math.abs(v)),
      e = step(0.33, 0.38, d);
    o[0] = 74 + 122 * e;
    o[1] = 71 + 124 * e;
    o[2] = 64 + 124 * e;
    lit(o, 0.96 + 0.08 * (B[_i] - 0.5));
    o[3] = e;
    o[4] = 0.7;
  });
  return { col, nor, mean };
}
