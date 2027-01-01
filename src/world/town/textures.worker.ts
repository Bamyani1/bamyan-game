/** Paints every town surface into two texture arrays (colour + tint mask, normal + roughness + AO). Runs once in a worker. */
import { L, rng, hex } from './mb';
import { get as load } from '../../core/get';
import { isBoth, small, type Packed } from '../../core/blob';
const S = 512,
  N = S * S,
  NL = 51;
const lat = (P: number, seed: number) => {
  const r = rng(seed);
  return Float32Array.from({ length: P * P }, () => r());
};
/** Tileable fractal noise, 0..1, mean about 0.5. */
function fbm(P: number, oct: number, seed: number, gain = 0.5) {
  const o = new Float32Array(N);
  let a = 1,
    sum = 0;
  for (let k = 0; k < oct && P <= S; k++, P *= 2, a *= gain) {
    const g = lat(P, seed + k * 0.137),
      q = S / P;
    sum += a;
    for (let y = 0; y < S; y++) {
      const fy = y / q,
        j = fy | 0,
        v0 = fy - j,
        v = v0 * v0 * (3 - 2 * v0),
        r0 = j * P,
        r1 = ((j + 1) % P) * P;
      for (let x = 0; x < S; x++) {
        const fx = x / q,
          i = fx | 0,
          u0 = fx - i,
          u = u0 * u0 * (3 - 2 * u0),
          i1 = (i + 1) % P;
        o[y * S + x] += a * ((g[r0 + i] * (1 - u) + g[r0 + i1] * u) * (1 - v) + (g[r1 + i] * (1 - u) + g[r1 + i1] * u) * v);
      }
    }
  }
  for (let i = 0; i < N; i++) o[i] /= sum;
  return o;
}
const cv = new OffscreenCanvas(S, S),
  cx = cv.getContext('2d', { willReadFrequently: true })!,
  hv = new OffscreenCanvas(S, S),
  hx = hv.getContext('2d', { willReadFrequently: true })!;
const col = new Uint8Array(N * 4 * NL),
  nor = new Uint8Array(N * 4 * NL),
  H = new Float32Array(N),
  R = new Float32Array(N);
let A: Float32Array, B: Float32Array, C: Float32Array, W: Float32Array;
const ss = (a: number, b: number, x: number) => {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
/** Bakes height H and roughness R into the normal layer. */
function bake(l: number, k: number) {
  const o = l * N * 4;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x,
        dx = (H[y * S + ((x + 1) & (S - 1))] - H[y * S + ((x + S - 1) & (S - 1))]) * k,
        dy = (H[((y + 1) & (S - 1)) * S + x] - H[((y + S - 1) & (S - 1)) * S + x]) * k;
      const q = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const j = o + i * 4;
      nor[j] = 127.5 - dx * q * 127.5;
      nor[j + 1] = 127.5 - dy * q * 127.5;
      nor[j + 2] = Math.max(0, Math.min(255, R[i] * 255));
      const av =
        (H[((y + 5) & (S - 1)) * S + x] + H[((y + S - 5) & (S - 1)) * S + x] + H[y * S + ((x + 5) & (S - 1))] + H[y * S + ((x + S - 5) & (S - 1))]) / 4;
      nor[j + 3] = 255 * Math.max(0.35, Math.min(1, 1 - (av - H[i]) * k * 0.09));
    }
}
type Px = (i: number, x: number, y: number, o: number[]) => void;
/** o: r, g, b (0..255), mask 0..1, height, roughness */
function per(l: number, k: number, f: Px) {
  const o = [0, 0, 0, 1, 0, 0.95],
    b = l * N * 4;
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      o[3] = 1;
      o[5] = 0.95;
      f(i, x, y, o);
      const j = b + i * 4;
      col[j] = Math.max(0, Math.min(255, o[0]));
      col[j + 1] = Math.max(0, Math.min(255, o[1]));
      col[j + 2] = Math.max(0, Math.min(255, o[2]));
      col[j + 3] = o[3] * 255;
      H[i] = o[4];
      R[i] = o[5];
    }
  bake(l, k);
}
/** Canvas painting: colour on cx, height on hx (grey). `post` sees the painted pixel. */
function draw(l: number, k: number, paint: () => void, post?: Px) {
  for (const c of [cx, hx]) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, S, S);
  }
  paint();
  const a = cx.getImageData(0, 0, S, S).data,
    h = hx.getImageData(0, 0, S, S).data;
  per(l, k, (i, x, y, o) => {
    const j = i * 4;
    o[0] = a[j];
    o[1] = a[j + 1];
    o[2] = a[j + 2];
    o[4] = h[j] / 255;
    post?.(i, x, y, o);
  });
}
const rc = (x: number, y: number, w: number, h: number, c: string, z: number) => {
  cx.fillStyle = c;
  cx.fillRect(x, y, w, h);
  hx.fillStyle = `rgb(${z},${z},${z})`;
  hx.fillRect(x, y, w, h);
};
const css = (h: number, k = 1) => {
  const c = hex(h);
  return `rgb(${(c[0] * k) | 0},${(c[1] * k) | 0},${(c[2] * k) | 0})`;
};
function straw(r: () => number, n: number, l: number, dark = false) {
  cx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * S,
      y = r() * S,
      a = r() * 6.28,
      q = (0.4 + r()) * l;
    const v = r();
    cx.strokeStyle = dark && v < 0.35 ? 'rgba(80,60,40,.5)' : `rgba(${205 + v * 35},${178 + v * 35},${120 + v * 30},${0.35 + r() * 0.4})`;
    cx.lineWidth = 0.8 + r() * 1.3;
    for (const [ox, oy] of [
      [0, 0],
      [S, 0],
      [-S, 0],
      [0, S],
      [0, -S],
    ]) {
      cx.beginPath();
      cx.moveTo(x + ox, y + oy);
      cx.quadraticCurveTo(x + ox + Math.cos(a) * q * 0.5 + 2, y + oy + Math.sin(a) * q * 0.5, x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q);
      cx.stroke();
    }
  }
}
/** Bricks: rows, columns, mortar. Returns [inside 0..1, id noise]. */
const brick = (x: number, y: number, bw: number, bh: number, m: number, wob = 0): [number, number] => {
  const wy = y + (B[((y * 1) & 511) * S + x] - 0.5) * wob;
  const row = Math.floor(((wy + S) % S) / bh),
    wx = (x + (row & 1 ? bw / 2 : 0) + (C[y * S + x] - 0.5) * wob + S) % S,
    cxi = Math.floor(wx / bw);
  const fx = wx - cxi * bw,
    fy = ((wy + S) % S) - row * bh;
  const d = Math.min(fx, bw - fx, fy, bh - fy);
  const h = Math.sin(row * 91.7 + cxi * 37.3) * 43758.5;
  return [ss(m * 0.5, m * 1.6, d), h - Math.floor(h)];
};
const shelfRows = (rows: number, paint: (y0: number, y1: number, k: number) => void) => {
  rc(0, 0, S, S, '#241b14', 20);
  const h = S / rows;
  for (let k = 0; k < rows; k++) {
    paint(k * h + 6, (k + 1) * h - 12, k);
    rc(0, (k + 1) * h - 12, S, 12, '#8a6a48', 240);
    rc(0, (k + 1) * h - 2, S, 2, '#3a2a1c', 120);
  }
};
const BR = [0xb8322a, 0x1f5fa8, 0xe0a92e, 0x2f8a4a, 0xe8e2d0, 0x7a3a86, 0xd9662b, 0x2aa3a8, 0xf0c9c0, 0x384048, 0xc94f7c, 0xf2e27a];
function generate() {
  A = fbm(4, 7, 0.11);
  B = fbm(8, 6, 0.42);
  C = fbm(16, 5, 0.73, 0.6);
  W = fbm(128, 2, 0.9, 0.8);
  let r = rng(0.31);
  // straw plaster over earth
  cx.setTransform(1, 0, 0, 1, 0, 0);
  draw(
    L.MUD,
    4.2,
    () => {
      rc(0, 0, S, S, '#b7a184', 128);
      straw(r, 1100, 12, true);
    },
    (i, _x, _y, o) => {
      const n = (A[i] - 0.5) * 46 + (B[i] - 0.5) * 30 + (W[i] - 0.5) * 22;
      const cr = ss(0.016, 0.0, Math.abs(A[(i + 9000) % N] - 0.5)) * ss(0.6, 0.72, B[i]) * 0.6;
      o[0] += n * 0.7 - cr * 40;
      o[1] += n * 0.67 - cr * 37;
      o[2] += n * 0.62 - cr * 32;
      o[4] = A[i] * 0.55 + B[i] * 0.3 + W[i] * 0.06 + (o[0] - 170) * 0.0011 - cr * 0.11;
      o[5] = 0.97;
    },
  );
  per(L.BRICKMUD, 6, (i, x, y, o) => {
    const [q, id] = brick(x, y, 85.34, 42.67, 4, 9);
    const n = (A[i] - 0.5) * 40 + (W[i] - 0.5) * 34 + (id - 0.5) * 30;
    const e = q;
    o[0] = 172 + n - (1 - e) * 34;
    o[1] = 149 + n * 0.94 - (1 - e) * 31;
    o[2] = 119 + n * 0.85 - (1 - e) * 26;
    o[4] = e * 0.5 + B[i] * 0.35 + W[i] * 0.09;
  });
  per(L.PLASTER, 3, (i, _x, _y, o) => {
    const n = (A[i] - 0.5) * 26 + (W[i] - 0.5) * 8,
      chip = ss(0.76, 0.84, B[i] * 0.6 + A[i] * 0.42) * 0.7;
    o[0] = 226 + n;
    o[1] = 222 + n;
    o[2] = 212 + n;
    if (chip > 0) {
      const m = 1 - chip;
      o[0] = o[0] * m + 158 * chip;
      o[1] = o[1] * m + 134 * chip;
      o[2] = o[2] * m + 106 * chip;
      o[3] = 1 - chip * 0.8;
    }
    o[4] = B[i] * 0.3 + W[i] * 0.05 - chip * 0.16;
    o[5] = 0.88;
  });
  const plank = (l: number, n: number, base: number[], dark: number) =>
    per(l, 5, (i, x, y, o) => {
      const w = S / n,
        p = Math.floor(x / w),
        fx = x - p * w;
      const id = Math.abs(Math.sin(p * 71.3)) % 1,
        g = B[((y >> 3) * S + ((x * 4 + p * 77) & 511)) % N],
        g2 = A[(((y >> 2) + p * 60) % S) * S + ((x * 2) & 511)];
      const e = ss(0, 4, Math.min(fx, w - fx));
      const v = (g - 0.5) * 80 + (g2 - 0.5) * 40 + (id - 0.5) * 36;
      o[0] = base[0] + v - (1 - e) * dark;
      o[1] = base[1] + v * 0.95 - (1 - e) * dark;
      o[2] = base[2] + v * 0.86 - (1 - e) * dark;
      o[4] = e * 0.6 + g * 0.3;
      o[5] = 0.85;
    });
  plank(L.PLANKS, 6, [176, 152, 122], 90);
  per(L.SHUTTER, 6, (i, _x, y, o) => {
    const p = (y % 32) / 32,
      h = Math.sin(p * Math.PI);
    const rust = ss(0.6, 0.72, A[i] * 0.6 + B[i] * 0.45 + (p < 0.12 ? 0.08 : 0));
    const n = (W[i] - 0.5) * 14 + (A[i] - 0.5) * 30;
    const s = 0.72 + h * 0.28;
    o[0] = (214 + n) * s * (1 - rust) + 128 * rust;
    o[1] = (214 + n) * s * (1 - rust) + 82 * rust;
    o[2] = (212 + n) * s * (1 - rust) + 52 * rust;
    o[3] = 1 - rust * 0.9;
    o[4] = h * 1.2;
    o[5] = 0.5 + rust * 0.4 + A[i] * 0.15;
  });
  per(L.CORR, 7, (i, x, _y, o) => {
    const h = 0.5 + 0.5 * Math.cos(((x % 42.667) / 42.667) * Math.PI * 2);
    const rust = ss(0.52, 0.7, A[i] * 0.6 + B[(i * 3) % N] * 0.45);
    const n = (A[i] - 0.5) * 34;
    const s = 0.78 + h * 0.22;
    o[0] = ((200 + n) * (1 - rust) + 138 * rust) * s;
    o[1] = ((202 + n) * (1 - rust) + 88 * rust) * s;
    o[2] = ((202 + n) * (1 - rust) + 58 * rust) * s;
    o[3] = 1 - rust * 0.8;
    o[4] = h * 1.5;
    o[5] = 0.42 + rust * 0.5;
  });
  per(L.CONCRETE, 3, (i, x, y, o) => {
    const seam = ss(3, 0, Math.min(y % 128, 128 - (y % 128))) * 0.5 + (((x % 256) - 30) ** 2 + ((y % 128) - 64) ** 2 < 36 ? 1 : 0);
    const pit = ss(0.72, 0.8, W[i]) * 0.5,
      n = (A[i] - 0.5) * 44 + (C[i] - 0.5) * 20;
    o[0] = 158 + n - seam * 26 - pit * 26;
    o[1] = 154 + n - seam * 26 - pit * 26;
    o[2] = 146 + n - seam * 26 - pit * 25;
    o[4] = B[i] * 0.25 - seam * 0.2 - pit * 0.12;
    o[5] = 0.9;
  });
  per(L.BRICK, 5, (i, x, y, o) => {
    const [q, id] = brick(x, y, 85.34, 32, 2.6, 2);
    const n = (W[i] - 0.5) * 34 + (A[i] - 0.5) * 26,
      t = (id - 0.5) * 44;
    o[0] = (188 + n + t) * q + 156 * (1 - q);
    o[1] = (134 + n + t * 0.7) * q + 146 * (1 - q);
    o[2] = (98 + n * 0.9 + t * 0.5) * q + 130 * (1 - q);
    o[4] = q * 0.55 + W[i] * 0.12;
    o[5] = 0.92;
  });
  {
    // rubble: uneven round stones of two sizes sticking out of mud
    const sd = rng(0.55),
      sets = (
        [
          [8, 0.6, 1],
          [17, 0.54, 0.6],
        ] as const
      ).map(([P, R, up]) => ({
        P,
        up,
        c: S / P,
        q: Array.from({ length: P * P }, (_v, k) => {
          const a = (sd() - 0.5) * 1.3,
            rx = (S / P) * R * (0.72 + sd() * 0.42);
          return [
            ((k % P) + 0.5 + (sd() - 0.5) * 0.62) * (S / P),
            (Math.floor(k / P) + 0.5 + (sd() - 0.5) * 0.62) * (S / P),
            Math.cos(a),
            Math.sin(a),
            1 / rx,
            1 / (rx * (0.58 + sd() * 0.3)),
            sd(),
            sd(),
          ];
        }),
      }));
    const wrap = (d: number) => (d > S / 2 ? d - S : d < -S / 2 ? d + S : d);
    per(L.STONE, 7, (i, x, y, o) => {
      const wx = x + (B[i] - 0.5) * 34 + (C[i] - 0.5) * 12,
        wy = y + (B[(i + 7777) % N] - 0.5) * 30 + (C[(i + 9999) % N] - 0.5) * 12;
      let h = 0,
        id = 0,
        t = 0,
        near = 9;
      for (const { P, up, c, q } of sets) {
        const gx = Math.floor(wx / c),
          gy = Math.floor(wy / c);
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const k = q[((gy + b + P) % P) * P + ((gx + a + P) % P)],
              dx = wrap(k[0] - wx),
              dy = wrap(k[1] - wy),
              u = (dx * k[2] + dy * k[3]) * k[4],
              v = (dy * k[2] - dx * k[3]) * k[5],
              e = Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6);
            near = Math.min(near, e);
            if (e < 1) {
              const z = Math.pow(1 - e, 0.42) * up * (0.75 + k[6] * 0.25) + dx * 0.0016 * (k[7] - 0.5);
              if (z > h) {
                h = z;
                id = k[6];
                t = k[7];
              }
            }
          }
      }
      const f = ss(0.1, 0.34, h),
        n = (A[i] - 0.5) * 44 + (W[i] - 0.5) * 30,
        st = (id - 0.5) * 36,
        warm = t > 0.78 ? 9 : t < 0.3 ? 2 : 5,
        gap = 1 - ss(1, 1.7, near) * 0.7;
      const mud = (A[i] - 0.5) * 40 + (B[i] - 0.5) * 30 + (W[i] - 0.5) * 24 - gap * 60;
      o[0] = (146 + n + st + warm) * f + (170 + mud) * (1 - f);
      o[1] = (138 + n + st) * f + (150 + mud) * (1 - f);
      o[2] = (126 + n + st - warm * 0.7) * f + (123 + mud) * (1 - f);
      o[4] = h * 0.95 + (1 - f) * (B[i] * 0.3 - gap * 0.12) + W[i] * 0.05 + C[i] * 0.08;
      o[5] = 0.95;
    });
  }
  r = rng(0.77);
  draw(
    L.ROOF,
    5,
    () => {
      rc(0, 0, S, S, '#ab9880', 128);
      straw(r, 900, 10, true);
    },
    (i, _x, _y, o) => {
      const n = (A[i] - 0.5) * 14 + (B[i] - 0.5) * 18 + (W[i] - 0.5) * 26,
        cr = ss(0.012, 0, Math.abs(B[(i + 5000) % N] - 0.5)) * ss(0.4, 0.6, A[i]);
      o[0] += n - cr * 38;
      o[1] += n * 0.94 - cr * 34;
      o[2] += n * 0.84 - cr * 28;
      o[4] = A[i] * 0.4 + W[i] * 0.1 - cr * 0.12;
    },
  );
  const lots = Float32Array.from({ length: 32 }, () => r()),
    lotOf = (y: number) => {
      const q = y / 16,
        k = q | 0,
        t = q - k;
      return lots[k & 31] * (1 - t) + lots[(k + 1) & 31] * t;
    };
  // Afghan carpet: madder field with rows of quartered guls, small crosses between them, three borders
  draw(
    L.CARPET,
    1.6,
    () => {
      rc(0, 0, S, S, '#74241f', 128);
      const oct = (x: number, y: number, a: number, b: number, f: string) => {
          cx.fillStyle = f;
          cx.beginPath();
          for (const [u, v] of [
            [-0.45, -1],
            [0.45, -1],
            [1, -0.4],
            [1, 0.4],
            [0.45, 1],
            [-0.45, 1],
            [-1, 0.4],
            [-1, -0.4],
          ])
            cx.lineTo(x + u * a, y + v * b);
          cx.fill();
        },
        dia = (x: number, y: number, a: number, f: string) => {
          cx.fillStyle = f;
          cx.beginPath();
          cx.moveTo(x - a, y);
          cx.lineTo(x, y - a);
          cx.lineTo(x + a, y);
          cx.lineTo(x, y + a);
          cx.fill();
        };
      const nx = 5,
        ny = 7,
        X0 = 70,
        W0 = (S - 2 * X0) / nx,
        H0 = (S - 2 * X0) / ny;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const x = X0 + (i + 0.5) * W0,
            y = X0 + (j + 0.5) * H0,
            a = W0 * 0.42,
            b = H0 * 0.4;
          oct(x, y, a + 2, b + 2, '#1c1418');
          oct(x, y, a, b, '#86331f');
          /* two quarters light, two dark */ cx.save();
          cx.beginPath();
          cx.rect(x - a, y - b, a, b);
          cx.rect(x, y, a, b);
          cx.clip();
          oct(x, y, a - 3, b - 3, '#a9764a');
          cx.restore();
          cx.save();
          cx.beginPath();
          cx.rect(x, y - b, a, b);
          cx.rect(x - a, y, a, b);
          cx.clip();
          oct(x, y, a - 3, b - 3, '#5a1d1c');
          cx.restore();
          for (const u of [-1, 1])
            for (const v of [-1, 1]) {
              cx.fillStyle = u * v > 0 ? '#5f201c' : '#b98a58';
              for (let q = 0; q < 3; q++) cx.fillRect(x + u * a * (0.38 + q * 0.16) - 1.5, y + v * b * 0.45 - 3, 3, 6);
            }
          oct(x, y, a * 0.36, b * 0.42, '#1c1418');
          oct(x, y, a * 0.28, b * 0.32, '#c39c68');
          dia(x, y, 4, '#6f211d');
          if (i < nx - 1 && j < ny - 1) {
            const u = x + W0 / 2,
              v = y + H0 / 2;
            dia(u, v, 11, '#1c1418');
            dia(u, v, 8, '#93432a');
            cx.fillStyle = '#b98a58';
            cx.fillRect(u - 1, v - 15, 2, 30);
            cx.fillRect(u - 15, v - 1, 30, 2);
          }
        }
      for (const [o, w, c] of [
        [0, 5, '#8c7a5c'],
        [5, 7, '#1c1418'],
        [12, 12, '#7d2a21'],
        [24, 2, '#b99a68'],
        [26, 24, '#5c1c1b'],
        [50, 2, '#b99a68'],
        [52, 9, '#7d2a21'],
        [61, 4, '#1c1418'],
      ] as [number, number, string][]) {
        cx.strokeStyle = c;
        cx.lineWidth = w;
        cx.strokeRect(o + w / 2, o + w / 2, S - 2 * o - w, S - 2 * o - w);
      }
      for (let k = 0; k < 27; k++) {
        const t = 26 + 12 + k * ((S - 76) / 26);
        for (const [x, y] of [
          [t, 38],
          [t, S - 38],
          [38, t],
          [S - 38, t],
        ]) {
          dia(x, y, 8, k & 1 ? '#a9764a' : '#1c1418');
          dia(x, y, 4.5, k & 1 ? '#3a2630' : '#93432a');
        }
      }
      for (let k = 0; k < 62; k++) {
        const t = 18 + k * ((S - 36) / 61);
        for (const [x, y] of [
          [t, 18],
          [t, S - 18],
          [18, t],
          [S - 18, t],
        ])
          dia(x, y, 3.4, k & 1 ? '#b98a58' : '#2c1c20');
      }
    },
    (i, x, y, o) => {
      /* wool: dye lots that change from row to row, worn pile, knots */ const n =
          (W[i] - 0.5) * 30 + (A[i] - 0.5) * 34 + (lotOf(y) - 0.5) * 22 + (((x >> 1) + (y >> 1)) & 1 ? 3 : -5),
        g = 0.14;
      const l = (o[0] + o[1] + o[2]) / 3;
      o[0] = o[0] * (1 - g) + (l + 14) * g + n;
      o[1] = o[1] * (1 - g) + (l + 10) * g + n * 0.85;
      o[2] = o[2] * (1 - g) + l * g + n * 0.8;
      o[4] = ((x & 3) + (y & 3)) * 0.04 + W[i] * 0.22 + A[i] * 0.2;
      o[5] = 1;
    },
  );
  const glass = (x: number, y: number, w: number, h: number, t: string[], cur: number) => {
    const g = cx.createLinearGradient(x, y, x + w * 0.6, y + h);
    t.forEach((c, k) => g.addColorStop(k / (t.length - 1), c));
    cx.fillStyle = g;
    cx.fillRect(x, y, w, h);
    hx.fillStyle = '#000';
    hx.fillRect(x, y, w, h);
    if (cur) {
      cx.fillStyle = 'rgba(196,184,160,.5)';
      cx.fillRect(x, y, w * cur, h);
      cx.fillStyle = 'rgba(90,80,66,.35)';
      for (let k = 0; k < 5; k++) cx.fillRect(x + (w * cur * k) / 5, y, 4, h);
    }
  };
  const win = (l: number, f: number, panes: number[][], t: string[], cur: number) => {
    const inside = (x: number, y: number) => panes.some((p) => x >= p[0] && x < p[0] + p[2] && y >= p[1] && y < p[1] + p[3]);
    draw(
      l,
      4,
      () => {
        rc(0, 0, S, S, '#dcdcd6', 220);
        for (const p of panes) {
          rc(p[0] - f, p[1] - f, p[2] + 2 * f, p[3] + 2 * f, '#b9b9b2', 150);
          glass(p[0], p[1], p[2], p[3], t, cur);
        }
      },
      (i, x, y, o) => {
        if (inside(x, y)) {
          o[3] = 0;
          o[5] = 0.08 + A[i] * 0.12;
          const n = (B[i] - 0.5) * 14;
          o[0] += n;
          o[1] += n;
          o[2] += n;
        } else {
          const n = (A[i] - 0.5) * 40 + (B[((y >> 3) * S + x * 3) % N] - 0.5) * 34;
          o[0] += n;
          o[1] += n;
          o[2] += n;
          const wr = ss(0.62, 0.7, B[i]);
          o[0] = o[0] * (1 - wr) + 142 * wr;
          o[1] = o[1] * (1 - wr) + 122 * wr;
          o[2] = o[2] * (1 - wr) + 98 * wr;
          o[3] = 1 - wr * 0.85;
          o[5] = 0.7;
        }
      },
    );
  };
  win(
    L.WINWOOD,
    7,
    [
      [44, 44, 88, 96],
      [160, 44, 80, 96],
      [272, 44, 80, 96],
      [380, 44, 88, 96],
      [44, 178, 88, 130],
      [160, 178, 80, 130],
      [272, 178, 80, 130],
      [380, 178, 88, 130],
      [44, 336, 88, 132],
      [160, 336, 80, 132],
      [272, 336, 80, 132],
      [380, 336, 88, 132],
    ],
    ['#5a6a70', '#2a3236', '#1b2022'],
    0.35,
  );
  win(
    L.WINALU,
    4,
    [
      [24, 24, 222, 108],
      [266, 24, 222, 108],
      [24, 156, 222, 332],
      [266, 156, 222, 332],
    ],
    ['#6f8f98', '#35505a', '#1e3038'],
    0.18,
  );
  draw(
    L.DOORWOOD,
    5,
    () => {
      rc(0, 0, S, S, '#c9c4b8', 160);
      for (const x of [18, 266])
        for (const [y, h] of [
          [24, 120],
          [164, 150],
          [336, 152],
        ]) {
          rc(x + 14, y, 200, h, '#8e897e', 60);
          rc(x + 22, y + 8, 184, h - 16, '#c2bdb0', 190);
          rc(x + 48, y + 30, 132, h - 60, '#a8a396', 130);
        }
      rc(252, 0, 8, S, '#4c463c', 10);
    },
    (i, x, y, o) => {
      const g = (B[((y >> 3) * S + x * 4) % N] - 0.5) * 60 + (A[i] - 0.5) * 30;
      o[0] += g;
      o[1] += g;
      o[2] += g;
      const w = ss(0.6, 0.7, A[i] * 0.6 + B[i] * 0.42 + (y > 440 ? 0.05 : 0));
      o[0] = o[0] * (1 - w) + 130 * w;
      o[1] = o[1] * (1 - w) + 104 * w;
      o[2] = o[2] * (1 - w) + 78 * w;
      o[3] = 1 - w;
      o[5] = 0.75;
    },
  );
  draw(
    L.DOORMETAL,
    4,
    () => {
      rc(0, 0, S, S, '#cfcfca', 120);
      for (const x of [0, 256]) {
        for (const [a, b, w, h] of [
          [6, 6, 244, 12],
          [6, 494, 244, 12],
          [6, 6, 12, 500],
          [238, 6, 12, 500],
          [6, 180, 244, 12],
          [6, 330, 244, 12],
        ])
          rc(x + a, b, w, h, '#dededa', 230);
        cx.strokeStyle = '#e4e4de';
        cx.lineWidth = 9;
        hx.strokeStyle = '#eee';
        hx.lineWidth = 9;
        for (const c of [cx, hx]) {
          c.beginPath();
          c.moveTo(x + 128, 198);
          c.lineTo(x + 212, 260);
          c.lineTo(x + 128, 322);
          c.lineTo(x + 44, 260);
          c.closePath();
          c.stroke();
          for (let k = 0; k < 3; k++) {
            c.beginPath();
            c.moveTo(x + 60 + k * 68, 24);
            c.lineTo(x + 60 + k * 68, 180);
            c.moveTo(x + 60 + k * 68, 346);
            c.lineTo(x + 60 + k * 68, 490);
            c.stroke();
          }
        }
      }
      rc(252, 0, 8, S, '#33302c', 0);
    },
    (i, x, y, o) => {
      const n = (A[i] - 0.5) * 30 + (W[i] - 0.5) * 10;
      o[0] += n;
      o[1] += n;
      o[2] += n;
      const w = ss(0.62, 0.72, A[i] * 0.55 + B[i] * 0.45 + ss(400, 512, y) * 0.09);
      o[0] = o[0] * (1 - w) + 122 * w;
      o[1] = o[1] * (1 - w) + 76 * w;
      o[2] = o[2] * (1 - w) + 48 * w;
      o[3] = 1 - w;
      o[5] = 0.5 + w * 0.4;
    },
  );
  per(L.CLOTH, 2.5, (i, x, y, o) => {
    const t = ((x >> 1) + (y >> 1)) & 1,
      n = (A[i] - 0.5) * 36 + (W[i] - 0.5) * 22;
    o[0] = 214 + n - t * 14;
    o[1] = 212 + n - t * 14;
    o[2] = 206 + n - t * 14;
    o[4] = t * 0.15 + A[i] * 1.6;
    o[5] = 1;
  });
  r = rng(0.21);
  const packs = (l: number, rows: number, w0: number, w1: number, hh: number, round: boolean) =>
    draw(
      l,
      3,
      () =>
        shelfRows(rows, (y0, y1) => {
          let x = -4;
          let run = 0,
            c = 0xffffff,
            w = 40,
            h = 60;
          while (x < S) {
            if (run-- <= 0) {
              run = (1 + r() * 5) | 0;
              c = BR[(r() * BR.length) | 0];
              w = w0 + r() * (w1 - w0);
              h = (y1 - y0) * (hh + r() * (0.98 - hh));
            }
            const k = 0.72 + r() * 0.35,
              y = y1 - h;
            if (round) {
              rc(x + w * 0.3, y, w * 0.4, h * 0.25, css(c, k * 0.7), 170);
              rc(x + 1, y + h * 0.22, w - 2, h * 0.78, css(c, k), 200);
              rc(x + 1, y + h * 0.42, w - 2, h * 0.3, css(0xefe8d8, k), 205);
              cx.fillStyle = 'rgba(255,255,255,.25)';
              cx.fillRect(x + w * 0.2, y + h * 0.25, 3, h * 0.6);
            } else {
              rc(x + 1, y, w - 2, h, css(c, k), 150 + r() * 80);
              rc(x + w * 0.15, y + h * 0.15, w * 0.7, h * 0.22, css(BR[(r() * BR.length) | 0], k), 200);
              cx.fillStyle = 'rgba(255,255,255,.7)';
              cx.fillRect(x + w * 0.2, y + h * 0.5, w * 0.6, 3);
              cx.fillRect(x + w * 0.2, y + h * 0.6, w * 0.4, 3);
            }
            x += w;
          }
        }),
      (i, _x, _y, o) => {
        const n = (W[i] - 0.5) * 16;
        o[0] = o[0] * 0.92 + n + 6;
        o[1] = o[1] * 0.92 + n + 5;
        o[2] = o[2] * 0.92 + n + 4;
        o[3] = 0;
        o[5] = 0.6;
      },
    );
  packs(L.PACKS, 4, 26, 58, 0.6, false);
  packs(L.BOTTLES, 4, 18, 34, 0.62, true);
  packs(L.BOXES, 3, 60, 130, 0.55, false);
  draw(
    L.FABRIC,
    4,
    () =>
      shelfRows(4, (y0, y1) => {
        const n = 5;
        for (let k = 0; k < n; k++) {
          let x = -10 * r();
          const h = (y1 - y0) / n;
          while (x < S) {
            const w = 90 + r() * 70,
              c = BR[(r() * BR.length) | 0],
              q = 0.6 + r() * 0.4;
            rc(x, y0 + k * h, w, h - 2, css(c, q), 190);
            cx.fillStyle = 'rgba(0,0,0,.3)';
            cx.fillRect(x, y0 + k * h + h * 0.72, w, h * 0.2);
            if (r() < 0.4) {
              cx.fillStyle = css(BR[(r() * BR.length) | 0], q);
              for (let u = 6; u < w; u += 13) cx.fillRect(x + u, y0 + k * h + h * 0.25, 5, 5);
            }
            x += w + 1;
          }
        }
      }),
    (_i, _x, _y, o) => {
      o[3] = 0;
      o[5] = 1;
    },
  );
  draw(
    L.PHONES,
    2,
    () => {
      rc(0, 0, S, S, '#c9ced2', 100);
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 6; x++) {
          const c = BR[(r() * BR.length) | 0];
          rc(x * 85 + 8, y * 102 + 8, 70, 88, css(c, 0.8), 160);
          rc(x * 85 + 26, y * 102 + 16, 34, 66, '#15171b', 230);
          rc(x * 85 + 29, y * 102 + 22, 28, 48, css(BR[(r() * BR.length) | 0], 0.9), 235);
        }
    },
    (_i, _x, _y, o) => {
      o[3] = 0;
      o[5] = 0.4;
    },
  );
  /** Piles of round goods. */
  const pile = (l: number, rad: number, n: number, cols: number[], flat = 1, rough = 0.8) =>
    draw(
      l,
      5,
      () => {
        rc(0, 0, S, S, css(cols[0], 0.35), 20);
        for (let k = 0; k < n; k++) {
          const x = r() * S,
            y = r() * S,
            q = rad * (0.75 + r() * 0.5),
            a = r() * 3.14,
            c = cols[(r() * cols.length) | 0],
            v = 0.72 + r() * 0.38,
            z = 90 + (k / n) * 90;
          for (const ox of [-S, 0, S])
            for (const oy of [-S, 0, S]) {
              if (x + ox < -q * 2 || x + ox > S + q * 2 || y + oy < -q * 2 || y + oy > S + q * 2) continue;
              const g = cx.createRadialGradient(x + ox - q * 0.3, y + oy - q * 0.35, q * 0.1, x + ox, y + oy, q);
              g.addColorStop(0, css(c, v * 1.22));
              g.addColorStop(0.7, css(c, v));
              g.addColorStop(1, css(c, v * 0.45));
              cx.fillStyle = g;
              cx.beginPath();
              cx.ellipse(x + ox, y + oy, q, q * flat, a, 0, 6.29);
              cx.fill();
              const hg = hx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q);
              const s = (t: number) => {
                const u = Math.min(255, z + t * 70) | 0;
                return `rgb(${u},${u},${u})`;
              };
              hg.addColorStop(0, s(1));
              hg.addColorStop(0.7, s(0.7));
              hg.addColorStop(1, s(0));
              hx.fillStyle = hg;
              hx.beginPath();
              hx.ellipse(x + ox, y + oy, q, q * flat, a, 0, 6.29);
              hx.fill();
            }
        }
      },
      (i, _x, _y, o) => {
        const m = (W[i] - 0.5) * 20;
        o[0] += m;
        o[1] += m;
        o[2] += m;
        o[5] = rough;
      },
    );
  pile(L.APRICOT, 15, 1500, [0xd9872e, 0xc9701f, 0xe0a046, 0xb8601e], 0.8);
  pile(L.GREENS, 30, 520, [0x4f7a2c, 0x6a9438, 0x3d6426, 0x86a850], 0.7);
  pile(L.NUTS, 11, 2600, [0xa87a48, 0x8a5c32, 0xc49a62, 0x6e4526], 0.7);
  pile(L.POTATO, 30, 520, [0xb3925e, 0xa07e4c, 0xc4a472], 0.75, 0.95);
  pile(L.REDFRUIT, 30, 520, [0xb42a1e, 0xc9402a, 0xa81e1a, 0xd4683a], 0.95, 0.45);
  per(L.SACK, 3, (i, x, y, o) => {
    const t = Math.sin(x * 0.785) * Math.sin(y * 0.785),
      n = (A[i] - 0.5) * 34 + (W[i] - 0.5) * 24 + t * 14;
    const st = Math.abs(x - 256) < 26 ? 1 : 0;
    o[0] = 212 + n - st * 90;
    o[1] = 206 + n - st * 60;
    o[2] = 190 + n - st * 20;
    o[4] = t * 0.12 + A[i] * 1.2;
    o[5] = 0.95;
  });
  draw(L.STRAW, 5, () => {
    rc(0, 0, S, S, '#6b5d40', 30);
    for (let k = 0; k < 5200; k++) {
      const x = r() * S,
        y = r() * S,
        a = r() * 6.28,
        q = 14 + r() * 32,
        v = r();
      cx.strokeStyle = v < 0.25 ? css(0x97936a, 0.7 + r() * 0.5) : css(0xcab98e, 0.6 + r() * 0.5);
      cx.lineWidth = 1 + r() * 1.6;
      const z = (60 + (k / 5200) * 180) | 0;
      hx.strokeStyle = `rgb(${z},${z},${z})`;
      hx.lineWidth = cx.lineWidth;
      for (const [ox, oy] of [
        [0, 0],
        [S, 0],
        [-S, 0],
        [0, S],
        [0, -S],
      ])
        for (const c of [cx, hx]) {
          c.beginPath();
          c.moveTo(x + ox, y + oy);
          c.lineTo(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q);
          c.stroke();
        }
    }
  });
  per(L.BREAD, 3, (i, x, y, o) => {
    const row = Math.sin(((x + (A[i] - 0.5) * 20) / 512) * Math.PI * 14);
    const b = ss(0.5, 0.75, B[i]),
      n = (A[i] - 0.5) * 50;
    o[0] = 226 + n * 0.6 - b * 34 + row * 5;
    o[1] = 192 + n * 0.6 - b * 42 + row * 5;
    o[2] = 146 + n * 0.5 - b * 42 + row * 4;
    o[4] = row * 0.35 + B[i] * 0.4;
    o[5] = 0.85;
    void y;
  });
  per(L.METAL, 2, (i, _x, _y, o) => {
    const n = (A[i] - 0.5) * 34 + (W[i] - 0.5) * 8,
      w = ss(0.66, 0.74, B[i] * 0.55 + A[i] * 0.48);
    o[0] = (212 + n) * (1 - w) + 118 * w;
    o[1] = (212 + n) * (1 - w) + 74 * w;
    o[2] = (210 + n) * (1 - w) + 48 * w;
    o[3] = 1 - w;
    o[4] = A[i] * 0.3;
    o[5] = 0.42 + w * 0.45 + A[i] * 0.1;
  });
  draw(
    L.SOLAR,
    2,
    () => {
      rc(0, 0, S, S, '#c4c8ca', 200);
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 4; x++) {
          rc(16 + x * 121, 14 + y * 81.5, 117, 78, (x + y) % 3 ? '#142444' : '#1a2c50', 120);
          cx.fillStyle = 'rgba(190,200,215,.55)';
          for (let k = 1; k < 3; k++) cx.fillRect(16 + x * 121 + k * 39, 14 + y * 81.5, 2, 78);
        }
    },
    (i, _x, _y, o) => {
      o[3] = 0;
      o[5] = 0.12 + A[i] * 0.25;
      const n = A[i] * 22;
      o[0] += n;
      o[1] += n;
      o[2] += n * 0.8;
    },
  );
  per(L.WOOD, 5, (i, x, y, o) => {
    const g = B[((y >> 3) * S + ((x * 3) & 511)) % N],
      k = ss(0.7, 0.8, A[i]);
    const v = (g - 0.5) * 90 + (A[i] - 0.5) * 40 - k * 50;
    o[0] = 150 + v;
    o[1] = 128 + v * 0.95;
    o[2] = 100 + v * 0.85;
    o[4] = g * 0.6 - k * 0.2;
    o[5] = 0.9;
  });
  per(L.MEAT, 3, (i, x, _y, o) => {
    const f = ss(0.44, 0.66, A[i]) * 0.85,
      rb = Math.sin(x * 0.12) * 12,
      n = (B[i] - 0.5) * 40;
    o[0] = (150 + n + rb) * (1 - f) + 218 * f;
    o[1] = (66 + n * 0.6 + rb * 0.5) * (1 - f) + 196 * f;
    o[2] = (58 + n * 0.6 + rb * 0.5) * (1 - f) + 172 * f;
    o[4] = B[i] * 0.4;
    o[5] = 0.45;
  });
  per(L.EMIT, 0, (_i, _x, _y, o) => {
    o[0] = o[1] = o[2] = 245;
    o[5] = 0.4;
  });
  per(L.PLAIN, 1.2, (i, _x, _y, o) => {
    const n = (A[i] - 0.5) * 26 + (W[i] - 0.5) * 14;
    o[0] = o[1] = o[2] = 226 + n;
    o[4] = B[i] * 0.3;
    o[5] = 0.8;
  });
  // rammed mud laid in courses, each one dried and cracked before the next
  {
    const vc = Array.from({ length: 4 }, (_v, k) => {
      const q = rng(0.13 + k * 0.21);
      let x = q() * 60;
      const a: number[] = [];
      while (x < S - 30) {
        a.push(x);
        x += 70 + q() * 120;
      }
      return a;
    });
    per(L.PAKHSA, 6, (i, x, y, o) => {
      const wy = (y + (B[(i + 3000) % N] - 0.5) * 22 + (W[(i + 9000) % N] - 0.5) * 46 + S) % S,
        k = Math.floor(wy / 128) & 3,
        f = wy - k * 128,
        joint = 1 - ss(1.5, 9, Math.min(f, 128 - f));
      let cr = 0;
      for (const v of vc[k]) {
        const d = Math.abs(x - v - (C[(y * S + 91 * k) % N] - 0.5) * 46);
        cr = Math.max(cr, 1 - ss(0.6, 3.2, d));
      }
      cr *= ss(0.56, 0.74, B[(i + 7000) % N]);
      const worn = ss(0.42, 0.66, W[(i + 5000) % N]),
        jt = joint * (1 - worn * 0.85) * (0.45 + B[(i + 1500) % N] * 0.7),
        straw = C[(y * S + ((x * 5) % S)) % N] > 0.84 ? 13 : 0;
      const belly = Math.sin((f / 128) * Math.PI),
        lump = C[i] * 0.6 + B[i] * 0.4,
        n = (A[i] - 0.5) * 40 + (B[i] - 0.5) * 34 + (W[i] - 0.5) * 26 + (((k * 37) % 5) - 2) * 4;
      const dk = jt * 17 + cr * 30 - worn * 7 - straw;
      o[0] = 172 + n - dk;
      o[1] = 148 + n * 0.95 - dk * 0.94;
      o[2] = 118 + n * 0.86 - dk * 0.82;
      o[4] = belly * 0.34 + lump * 0.5 + W[i] * 0.06 - jt * 0.2 - cr * 0.18;
      o[5] = 0.97;
    });
  }
  // mud thrown on by hand: fist-sized lumps, straw, pits
  {
    const cell = (P: number, sd: number) => {
      const q = rng(sd),
        a = Array.from({ length: P * P * 3 }, () => q());
      const c = S / P;
      return (x: number, y: number) => {
        let b1 = 9,
          id = 0;
        const gx = Math.floor(x / c),
          gy = Math.floor(y / c);
        for (let u = -1; u <= 1; u++)
          for (let v = -1; v <= 1; v++) {
            const k = (((gy + v + P) % P) * P + ((gx + u + P) % P)) * 3,
              dx = gx + u + 0.5 + (a[k] - 0.5) * 0.9 - x / c,
              dy = gy + v + 0.5 + (a[k + 1] - 0.5) * 0.9 - y / c,
              d = dx * dx + dy * dy * 1.5;
            if (d < b1) {
              b1 = d;
              id = a[k + 2];
            }
          }
        return [Math.sqrt(b1), id];
      };
    };
    const big = cell(15, 0.37),
      sm = cell(36, 0.61);
    draw(
      L.DAUB,
      7,
      () => {
        rc(0, 0, S, S, '#b49c7e', 128);
        straw(r, 700, 14, true);
      },
      (i, x, y, o) => {
        const wx = x + (C[i] - 0.5) * 40 + (B[(i + 2222) % N] - 0.5) * 60,
          wy = y + (C[(i + 5555) % N] - 0.5) * 40 + (B[(i + 7777) % N] - 0.5) * 60,
          [a, ia] = big(wx, wy),
          [b] = sm(wx, wy);
        const h = Math.max(0, 1 - a * 1.25),
          g = Math.max(0, 1 - b * 1.3),
          pit = ss(0.62, 0.95, a);
        const n = (A[i] - 0.5) * 34 + (W[i] - 0.5) * 24 + (ia - 0.5) * 9 + g * 5 + (B[i] - 0.5) * 30 - pit * 9;
        o[0] += n;
        o[1] += n * 0.95;
        o[2] += n * 0.86;
        o[4] = h * 0.14 + g * 0.1 + B[i] * 0.45 + C[i] * 0.2 + W[i] * 0.05;
        o[5] = 0.98;
      },
    );
  }
  // brushwood: thorn and twigs, grey brown
  r = rng(0.44);
  draw(
    L.BRUSH,
    6,
    () => {
      rc(0, 0, S, S, '#2c2219', 10);
      cx.lineCap = 'round';
      hx.lineCap = 'round';
      for (let k = 0; k < 2100; k++) {
        const x = r() * S,
          y = r() * S,
          a = (r() - 0.5) * 1.5 + (r() < 0.12 ? 1.4 : 0),
          q = 30 + r() * 90,
          z = (40 + (k / 2100) * 200) | 0,
          v = 0.35 + (k / 2100) * 0.6 + r() * 0.2;
        cx.strokeStyle = css(r() < 0.2 ? 0x9a8f62 : r() < 0.5 ? 0x8f7758 : 0xa08c70, v);
        hx.strokeStyle = `rgb(${z},${z},${z})`;
        cx.lineWidth = hx.lineWidth = 1 + r() * r() * 5;
        const bx = Math.cos(a) * q,
          by = Math.sin(a) * q,
          w = (r() - 0.5) * 26;
        for (const [ox, oy] of [
          [0, 0],
          [S, 0],
          [-S, 0],
          [0, S],
          [0, -S],
        ])
          for (const c of [cx, hx]) {
            c.beginPath();
            c.moveTo(x + ox, y + oy);
            c.quadraticCurveTo(x + ox + bx * 0.5, y + oy + by * 0.5 + w, x + ox + bx, y + oy + by);
            c.stroke();
          }
      }
    },
    (_i, _x, _y, o) => {
      o[5] = 0.95;
    },
  );
  // dung cakes stacked flat, seen from the side
  r = rng(0.19);
  draw(
    L.DUNG,
    6,
    () => {
      rc(0, 0, S, S, '#1d150f', 5);
      for (let y = 0; y < 11; y++) {
        let x = -20 - r() * 40;
        while (x < S) {
          const w = 74 + r() * 30,
            h = 38 + r() * 8,
            yy = y * 46.5 + (r() - 0.5) * 7,
            v = 0.7 + r() * 0.42;
          const g = cx.createLinearGradient(0, yy, 0, yy + h);
          g.addColorStop(0, css(0x8a7658, v * 1.12));
          g.addColorStop(0.6, css(0x74603f, v));
          g.addColorStop(1, css(0x4a3b28, v));
          cx.fillStyle = g;
          const hg = hx.createLinearGradient(0, yy, 0, yy + h);
          hg.addColorStop(0, '#666');
          hg.addColorStop(0.45, '#eee');
          hg.addColorStop(1, '#333');
          hx.fillStyle = hg;
          for (const c of [cx, hx]) {
            c.beginPath();
            c.ellipse(x + w / 2, yy + h / 2, w / 2, h / 2, 0, 0, 6.29);
            c.fill();
          }
          x += w - 4;
        }
      }
      straw(r, 260, 9);
    },
    (i, _x, _y, o) => {
      const n = (W[i] - 0.5) * 34 + (C[i] - 0.5) * 26;
      o[0] += n;
      o[1] += n * 0.95;
      o[2] += n * 0.8;
      o[4] += C[i] * 0.14;
      o[5] = 1;
    },
  );
  // casement: two wings under a band of small panes, lace behind the glass
  const lace = (x: number, y: number, w: number, h: number) => {
    cx.fillStyle = 'rgba(206,200,188,.78)';
    cx.fillRect(x, y, w, h);
    for (let k = 0; k < 9; k++) {
      cx.fillStyle = `rgba(90,84,76,${0.1 + (k % 3) * 0.09})`;
      cx.fillRect(x + (k * w) / 9, y, w / 22, h);
    }
    cx.fillStyle = 'rgba(250,248,240,.55)';
    for (let u = 8; u < w; u += 22) for (let v = 10; v < h; v += 26) cx.fillRect(x + u, y + v, 7, 7);
  };
  const frame = (l: number, panes: number[][], fill: (p: number[], k: number) => void, rough: (i: number) => number) => {
    const inside = (x: number, y: number) => panes.some((p) => x >= p[0] && x < p[0] + p[2] && y >= p[1] && y < p[1] + p[3]);
    draw(
      l,
      4,
      () => {
        rc(0, 0, S, S, '#dad8d0', 220);
        panes.forEach((p, k) => {
          rc(p[0] - 9, p[1] - 9, p[2] + 18, p[3] + 18, '#b2b0a6', 150);
          hx.fillStyle = '#000';
          hx.fillRect(p[0], p[1], p[2], p[3]);
          fill(p, k);
        });
      },
      (i, x, y, o) => {
        if (inside(x, y)) {
          o[3] = 0;
          o[5] = rough(i);
          const n = (B[i] - 0.5) * 16;
          o[0] += n;
          o[1] += n;
          o[2] += n;
        } else {
          const n = (A[i] - 0.5) * 36 + (B[((y >> 3) * S + x * 3) % N] - 0.5) * 30,
            wr = ss(0.63, 0.72, B[i] * 0.7 + C[i] * 0.3);
          o[0] = (o[0] + n) * (1 - wr) + 140 * wr;
          o[1] = (o[1] + n) * (1 - wr) + 120 * wr;
          o[2] = (o[2] + n) * (1 - wr) + 96 * wr;
          o[3] = 1 - wr * 0.85;
          o[5] = 0.7;
        }
      },
    );
  };
  frame(
    L.WINCASE,
    [
      [44, 40, 188, 104],
      [280, 40, 188, 104],
      [44, 196, 188, 270],
      [280, 196, 188, 270],
    ],
    (p, k) => {
      glass(p[0], p[1], p[2], p[3], ['#54636a', '#262d31', '#15191b'], 0);
      if (k > 1) lace(p[0], p[1], p[2], p[3]);
    },
    (i) => 0.12 + A[i] * 0.2,
  );
  frame(
    L.WINPLAST,
    [[40, 40, 432, 432]],
    (p) => {
      const g = cx.createLinearGradient(p[0], p[1], p[0] + p[2], p[1] + p[3]);
      g.addColorStop(0, '#a9aca6');
      g.addColorStop(0.5, '#8b8f8b');
      g.addColorStop(1, '#73756f');
      cx.fillStyle = g;
      cx.fillRect(p[0], p[1], p[2], p[3]);
      for (let k = 0; k < 34; k++) {
        cx.strokeStyle = r() < 0.5 ? 'rgba(225,228,222,.35)' : 'rgba(50,52,50,.3)';
        cx.lineWidth = 1 + r() * 4;
        cx.beginPath();
        cx.moveTo(p[0] + r() * p[2], p[1]);
        cx.lineTo(p[0] + r() * p[2], p[1] + p[3]);
        cx.stroke();
      }
      cx.fillStyle = 'rgba(120,100,76,.9)';
      cx.fillRect(248, p[1], 14, p[3]);
      cx.fillRect(p[0], 248, p[2], 12);
    },
    () => 0.35,
  );
  // old plank door with cross battens and studs
  draw(
    L.DOORPLANK,
    5,
    () => {
      rc(0, 0, S, S, '#a89880', 150);
      for (let k = 0; k < 6; k++) {
        rc(k * 85.3 + 2, 0, 81, S, ['#a8987f', '#98876c', '#b0a189', '#9f8e74', '#93836a', '#aa9a80'][k], 170 + (k % 3) * 14);
      }
      rc(252, 0, 8, S, '#1c1510', 0);
      for (const y of [54, 236, 420]) {
        for (const x of [6, 264]) {
          rc(x, y, 242, 38, '#8d7b60', 235);
          for (let q = 0; q < 6; q++) {
            for (const [c, f] of [
              [cx, '#3a3631'],
              [hx, '#fff'],
            ] as const) {
              c.fillStyle = f;
              c.beginPath();
              c.arc(x + 20 + q * 40, y + 19, 7, 0, 6.29);
              c.fill();
            }
          }
        }
      }
      for (const x of [226, 286]) {
        cx.strokeStyle = '#2e2b27';
        cx.lineWidth = 6;
        cx.beginPath();
        cx.arc(x, 330, 15, 0, 6.29);
        cx.stroke();
      }
    },
    (i, x, y, o) => {
      const g = (B[(((x * 3) & 511) * 1 + (y >> 3) * S) % N] - 0.5) * 70 + (A[i] - 0.5) * 40 - ss(380, 512, y) * 26;
      o[0] += g;
      o[1] += g * 0.95;
      o[2] += g * 0.88;
      o[5] = 0.9;
    },
  );
  // sheet-steel gate with bars, rings and a wicket
  draw(
    L.GATE,
    4,
    () => {
      rc(0, 0, S, S, '#c8c8c2', 110);
      for (const x of [0, 256]) {
        for (const [a, b, w, h] of [
          [4, 4, 248, 16],
          [4, 492, 248, 16],
          [4, 4, 14, 504],
          [236, 4, 14, 504],
          [4, 150, 248, 12],
          [4, 300, 248, 12],
        ])
          rc(x + a, b, w, h, '#dedfd9', 235);
        for (let k = 0; k < 5; k++) rc(x + 34 + k * 40, 26, 8, 124, '#e2e2dc', 240);
        for (const c of [cx, hx]) {
          c.strokeStyle = c === cx ? '#e6e6e0' : '#fff';
          c.lineWidth = 8;
          for (const u of [68, 128, 188]) {
            c.beginPath();
            c.arc(x + u, 231, 26, 0, 6.29);
            c.stroke();
          }
          c.beginPath();
          c.moveTo(x + 20, 490);
          c.lineTo(x + 128, 318);
          c.lineTo(x + 236, 490);
          c.stroke();
        }
      }
      rc(252, 0, 8, S, '#2a2825', 0);
      rc(268, 250, 34, 14, '#6e6a62', 255);
    },
    (i, _x, y, o) => {
      const n = (A[i] - 0.5) * 34 + (W[i] - 0.5) * 12,
        w = ss(0.6, 0.7, A[i] * 0.5 + B[i] * 0.5 + ss(390, 512, y) * 0.1);
      o[0] = (o[0] + n) * (1 - w) + 122 * w;
      o[1] = (o[1] + n) * (1 - w) + 78 * w;
      o[2] = (o[2] + n) * (1 - w) + 50 * w;
      o[3] = 1 - w;
      o[5] = 0.5 + w * 0.4;
    },
  );
  // flat-woven kilim in bands
  r = rng(0.66);
  draw(
    L.KILIM,
    1.6,
    () => {
      const cs = ['#6e2621', '#241f28', '#8f5a30', '#b7a480', '#551c1d', '#33485a', '#7c3a28', '#5d6148'];
      let y = 0,
        was = -1;
      while (y < S) {
        const wide = r() < 0.42,
          h = Math.min(S - y, wide ? 26 + r() * 22 : 4 + r() * 9);
        let q = (r() * cs.length) | 0;
        if (q === was) q = (q + 1) % cs.length;
        was = q;
        rc(0, y, S, h + 1, cs[q], 128);
        if (wide && h > 24) {
          const st = 32,
            a = cs[(q + 3) % cs.length],
            b = cs[(q + 5) % cs.length];
          for (let x = 0; x < S; x += st) {
            for (let k = 0; k < 5; k++) {
              const w = (5 - k) * 2.6,
                v = (h / 2 - 3) * (k / 5);
              cx.fillStyle = k & 1 ? b : a;
              cx.fillRect(x + st / 2 - w, y + h / 2 - v - h / 11, w * 2, h / 9);
              cx.fillRect(x + st / 2 - w, y + h / 2 + v - h / 30, w * 2, h / 9);
            }
            cx.fillStyle = cs[q];
            cx.fillRect(x + st / 2 - 3, y + h / 2 - 2, 6, 5);
          }
          for (const v of [1, h - 3]) {
            cx.fillStyle = '#c0ad88';
            for (let x = 0; x < S; x += 8) cx.fillRect(x, y + v, 4, 2);
          }
        }
        y += h;
      }
    },
    (i, x, y, o) => {
      const n = (W[i] - 0.5) * 34 + (A[i] - 0.5) * 30 + (y & 3 ? 2 : -9) + (lotOf(x) - 0.5) * 10;
      const l = (o[0] + o[1] + o[2]) / 3;
      o[0] = o[0] * 0.88 + l * 0.12 + n;
      o[1] = o[1] * 0.88 + l * 0.12 + n * 0.88;
      o[2] = o[2] * 0.88 + l * 0.12 + n * 0.82;
      o[4] = ((y & 3) + (x & 1)) * 0.06 + W[i] * 0.2 + A[i] * 0.2;
      o[5] = 1;
    },
  );
  // leaves from above: bean, potato and vine
  r = rng(0.92);
  draw(
    L.LEAVES,
    6,
    () => {
      rc(0, 0, S, S, '#1b2410', 5);
      for (let k = 0; k < 1700; k++) {
        const x = r() * S,
          y = r() * S,
          q = 11 + r() * 17,
          a = r() * 6.28,
          z = (50 + (k / 1700) * 200) | 0,
          c = css([0x4f7030, 0x5f8238, 0x3f5c28, 0x759446][(r() * 4) | 0], 0.55 + (k / 1700) * 0.5 + r() * 0.15);
        for (const [ox, oy] of [
          [0, 0],
          [S, 0],
          [-S, 0],
          [0, S],
          [0, -S],
        ])
          for (const [g, f] of [
            [cx, c],
            [hx, `rgb(${z},${z},${z})`],
          ] as const) {
            g.fillStyle = f;
            g.beginPath();
            g.ellipse(x + ox, y + oy, q, q * 0.58, a, 0, 6.29);
            g.fill();
          }
        cx.strokeStyle = 'rgba(190,205,140,.4)';
        cx.lineWidth = 1.2;
        cx.beginPath();
        cx.moveTo(x - Math.cos(a) * q, y - Math.sin(a) * q);
        cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        cx.stroke();
      }
    },
    (_i, _x, _y, o) => {
      o[5] = 0.8;
    },
  );
  // printed quilt cotton; the tint gives the ground colour
  r = rng(0.27);
  draw(
    L.QUILT,
    3,
    () => {
      rc(0, 0, S, S, '#d8d4cc', 128);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const X = x * 64 + (y & 1 ? 48 : 16),
            Y = y * 64 + 32,
            k = (x * 3 + y) % 4,
            c = ['#b8362e', '#d98b2c', '#e8dcc0', '#7c2c58'][k];
          cx.fillStyle = c;
          for (let p = 0; p < 6; p++) {
            const a = p * 1.047;
            cx.beginPath();
            cx.ellipse(X + Math.cos(a) * 9, Y + Math.sin(a) * 9, 8, 5, a, 0, 6.29);
            cx.fill();
          }
          cx.fillStyle = '#f0d890';
          cx.beginPath();
          cx.arc(X, Y, 5, 0, 6.29);
          cx.fill();
          cx.fillStyle = '#4a6a3a';
          cx.beginPath();
          cx.ellipse(X + 22, Y + 14, 11, 4, 0.7, 0, 6.29);
          cx.fill();
        }
    },
    (i, x, y, o) => {
      const n = (W[i] - 0.5) * 16 + (A[i] - 0.5) * 24,
        sat = Math.max(o[0], o[1], o[2]) - Math.min(o[0], o[1], o[2]);
      o[0] += n;
      o[1] += n;
      o[2] += n;
      o[3] = sat > 40 ? 0 : 1;
      const q = Math.min(Math.abs(((x + y) % 128) - 64), Math.abs(((x - y + 512) % 128) - 64));
      o[4] = ss(0, 26, q) * 0.8 + A[i] * 0.8;
      o[5] = 1;
    },
  );
  // painted wooden chest front
  draw(
    L.CHEST,
    3,
    () => {
      rc(0, 0, S, S, '#6e2320', 120);
      for (const [a, w, c] of [
        [8, 14, '#c79a3e'],
        [30, 8, '#1f4a42'],
        [44, 6, '#d8c08a'],
      ] as [number, number, string][]) {
        cx.strokeStyle = c;
        cx.lineWidth = w;
        cx.strokeRect(a, a, S - 2 * a, S - 2 * a);
      }
      for (const X of [144, 368]) {
        cx.fillStyle = '#1f4a42';
        cx.fillRect(X - 76, 90, 152, 332);
        cx.strokeStyle = '#d8b25a';
        cx.lineWidth = 6;
        cx.strokeRect(X - 76, 90, 152, 332);
        for (const Y of [170, 256, 342])
          for (let p = 0; p < 8; p++) {
            const a = p * 0.785;
            cx.fillStyle = p & 1 ? '#d9772e' : '#e6cf96';
            cx.beginPath();
            cx.ellipse(X + Math.cos(a) * 22, Y + Math.sin(a) * 22, 16, 8, a, 0, 6.29);
            cx.fill();
          }
      }
      rc(236, 60, 40, 64, '#b8b2a4', 240);
    },
    (i, _x, _y, o) => {
      const n = (A[i] - 0.5) * 30 + (W[i] - 0.5) * 16;
      o[0] += n;
      o[1] += n;
      o[2] += n;
      o[3] = 0;
      o[5] = 0.5 + A[i] * 0.2;
    },
  );
  // cover of floor mattresses and bolsters: cut velvet, the tint gives its colour, the leaves are gold thread
  r = rng(0.415);
  draw(
    L.VELVET,
    2.2,
    () => {
      rc(0, 0, S, S, '#a8a8a8', 120);
      const leaf = (x: number, y: number, a: number, l: number, w: number, f: string, z: number) => {
        for (const [ox, oy] of [
          [0, 0],
          [S, 0],
          [-S, 0],
          [0, S],
          [0, -S],
        ])
          for (const [c, q] of [
            [cx, f],
            [hx, `rgb(${z},${z},${z})`],
          ] as const) {
            c.fillStyle = q;
            c.beginPath();
            c.ellipse(x + ox + Math.cos(a) * l * 0.5, y + oy + Math.sin(a) * l * 0.5, l * 0.5, w, a, 0, 6.29);
            c.fill();
          }
      };
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const x = i * 128 + (j & 1 ? 64 : 0) + 32,
            y = j * 128 + 64;
          for (let k = 0; k < 8; k++) leaf(x, y, k * 0.785, 54, 11, '#c2c2c2', 170);
          for (let k = 0; k < 8; k++) leaf(x, y, k * 0.785 + 0.39, 38, 6, '#909090', 100);
          for (let k = 0; k < 6; k++) leaf(x, y, k * 1.047, 17, 5, '#bd9450', 220);
          leaf(x - 4, y, 0, 8, 4, '#d9bd7c', 230);
          for (const s of [-1, 1])
            for (const v of [-1, 1]) {
              const a = v * 0.95;
              for (let q = 0; q < 4; q++)
                leaf(x + s * (30 + q * 9), y + v * (30 + q * 9), (s > 0 ? a : Math.PI - a) + (q & 1 ? 0.9 : -0.9), 15, 4, q & 1 ? '#a98448' : '#bababa', 170);
            }
        }
    },
    (i, _x, y, o) => {
      const gold = o[0] - o[2] > 30,
        n = (W[i] - 0.5) * 20 + (A[i] - 0.5) * 36 + (B[i] - 0.5) * 20;
      o[0] += n;
      o[1] += n;
      o[2] += n;
      o[3] = gold ? 0.15 : 1;
      o[4] += W[i] * 0.12 + B[i] * 0.25;
      o[5] = gold ? 0.72 : 0.94;
      void y;
    },
  );
  // striped woollen floor cloth of the valley: red, plum, black, with thin light lines
  r = rng(0.739);
  draw(
    L.STRIPE,
    1.6,
    () => {
      const cs = ['#7a2323', '#4a2036', '#211b22', '#8a3320', '#5d2430', '#2c2f45', '#74432a'];
      let x = 0,
        k = 0;
      while (x < S) {
        const thin = k & 1,
          w = Math.min(S - x, thin ? 3 + r() * 5 : 16 + r() * 34);
        rc(x, 0, w + 1, S, thin ? ['#b9a27a', '#a8683a', '#93424a', '#8b8c86'][(r() * 4) | 0] : cs[(r() * cs.length) | 0], 128);
        x += w;
        k++;
      }
    },
    (i, x, y, o) => {
      const n = (W[i] - 0.5) * 38 + (A[i] - 0.5) * 30 + ((x + (y >> 1)) & 3 ? 2 : -9) + (lotOf(y) - 0.5) * 12;
      o[0] += n;
      o[1] += n * 0.86;
      o[2] += n * 0.86;
      o[4] = ((x & 3) + (y & 1)) * 0.06 + W[i] * 0.24 + A[i] * 0.3;
      o[5] = 1;
    },
  );
  col.copyWithin(L.MUDFAC * N * 4, L.MUD * N * 4, (L.MUD + 1) * N * 4);
  nor.copyWithin(L.MUDFAC * N * 4, L.MUD * N * 4, (L.MUD + 1) * N * 4);
}
/** Photo textures replace the painted ones when the asset pack has them; brightness is matched so tints keep working. */
const USE: [number, string[], boolean][] = [
  [L.MUD, ['mud_plaster', 'mudplaster', 'straw_plaster', 'mud_wall'], false],
  [L.BRICKMUD, ['mudbrick', 'mud_brick'], false],
  [L.PLASTER, ['plaster', 'painted_plaster'], true],
  [L.PLANKS, ['planks', 'wood_planks'], false],
  [L.SHUTTER, ['painted_shutter'], true],
  [L.CORR, ['corrugated_metal'], true],
  [L.CONCRETE, ['concrete'], false],
  [L.BRICK, ['brick', 'bricks'], false],
  [L.STONE, ['stone_wall', 'rubble', 'stone'], false],
  [L.ROOF, ['roof_mud'], false],
  [L.SACK, ['burlap', 'sack'], true],
  [L.WOOD, ['bark', 'wood', 'old_wood'], false],
];
/** Blends the far edges of a layer into the near ones so it repeats without a break, and lifts black stains. */
function seamless(o: number) {
  const B = S >> 3;
  for (let i = 0; i < N * 4; i += 4) {
    const l = (col[o + i] + col[o + i + 1] + col[o + i + 2]) / 3;
    if (l < 92) {
      const k = (92 + l) / (2 * Math.max(l, 6));
      for (let c = 0; c < 3; c++) col[o + i + c] = Math.min(255, col[o + i + c] * k);
    }
  }
  for (const A of [col, nor]) {
    const mix = (a: number, b: number, t: number) => {
      for (let c = 0; c < 4; c++) A[a + c] = A[a + c] * (1 - t) + A[b + c] * t;
    };
    for (let q = 0; q < B; q++) {
      const t = (q + 1) / B;
      for (let x = 0; x < S; x++) mix(o + ((S - B + q) * S + x) * 4, o + ((B - 1 - q) * S + x) * 4, t);
    }
    for (let q = 0; q < B; q++) {
      const t = (q + 1) / B;
      for (let y = 0; y < S; y++) mix(o + (y * S + S - B + q) * 4, o + (y * S + B - 1 - q) * 4, t);
    }
  }
}
/** Sheet metal: the part of the photo that holds as many ridges as the painted layer, because material.ts shifts panels by whole ridges. `up`: the ridges run up the sheet; `n`: ridges in the whole photo. */
const SHEET: Record<number, { keep: number; n: number; up: boolean }> = {
  [L.SHUTTER]: { keep: 16, n: 31, up: false },
  [L.CORR]: { keep: 12, n: 16, up: true },
};
const F = S >> 3,
  SF = S + F,
  sc = new OffscreenCanvas(SF, SF).getContext('2d', { willReadFrequently: true })!;
/** Cuts `part` of the photo, first row at the bottom, and fades its far edges into what lies one tile earlier, so that ridge meets ridge. */
function cut(b: ImageBitmap) {
  sc.drawImage(b, 0, 0);
  const a = sc.getImageData(0, 0, SF, SF).data,
    o = new Uint8ClampedArray(N * 4),
    at = (x: number, y: number, c: number) => a[((SF - 1 - y) * SF + x) * 4 + c];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = Math.max(0, (x - S + F) / F),
        v = Math.max(0, (y - S + F) / F),
        X = x + F,
        Y = y + F;
      for (let c = 0; c < 4; c++) {
        let q = at(X, Y, c);
        if (u) q += (at(X - S, Y, c) - q) * u;
        if (v) {
          let w = at(X, Y - S, c);
          if (u) w += (at(X - S, Y - S, c) - w) * u;
          q += (w - q) * v;
        }
        o[(y * S + x) * 4 + c] = q;
      }
    }
  return o;
}
/** Evens the picture out along the slats: the grit in their joints looks like dots from two steps away. */
function along(d: Uint8ClampedArray, r = 9) {
  const o = new Uint8ClampedArray(d.length);
  for (let y = 0; y < S; y++)
    for (let c = 0; c < 4; c++) {
      const up = ((y + 1) & (S - 1)) * S,
        dn = ((y + S - 1) & (S - 1)) * S,
        at = (x: number) => {
          const X = (x + S) & (S - 1);
          return d[(y * S + X) * 4 + c] * 0.5 + (d[(up + X) * 4 + c] + d[(dn + X) * 4 + c]) * 0.25;
        };
      let q = 0;
      for (let x = -r; x <= r; x++) q += at(x);
      for (let x = 0; x < S; x++) {
        o[(y * S + x) * 4 + c] = q / (2 * r + 1);
        q += at(x + r + 1) - at(x - r);
      }
    }
  return o;
}
/** Bare or painted sheet from the photo: grey, so that the tint gives the colour. Rust runs along the fall of the water and starts where the paint has come off. */
function metal(l: number, c: Uint8ClampedArray, m: Uint8ClampedArray, a: Uint8ClampedArray) {
  const corr = l === L.CORR,
    o = l * N * 4,
    lum = new Float32Array(N);
  let sum = 0;
  for (let i = 0; i < N; i++) sum += lum[i] = (c[i * 4] + c[i * 4 + 1] + c[i * 4 + 2]) / 3;
  sum /= N;
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      const j = i * 4,
        d = lum[i] / sum,
        run = corr ? A[y * S + ((x * 2) & 511)] : A[((y * 4) & 511) * S + x],
        chip = ss(corr ? 0.62 : 0.55, 0.9, a[j + 1] / 255),
        rust = ss(corr ? 0.45 : 0.5, corr ? 0.62 : 0.68, run * 0.55 + B[i] * 0.4 + chip * 0.16 + (1 - d) * 0.2),
        g = (corr ? 188 : 205) * (1 + (d - 1) * (corr ? 1 : 1.15)) + (B[i] - 0.5) * 26,
        dust = corr ? 0.03 + A[(i + 4321) % N] * 0.09 : 0;
      const r = 0.62 + d * 0.38 + (W[i] - 0.5) * 0.3;
      col[o + j] = Math.min(255, g * (1 - rust) + 132 * r * rust);
      col[o + j + 1] = Math.min(255, g * (1 - dust * 0.45) * (1 - rust) + 84 * r * rust);
      col[o + j + 2] = Math.min(255, g * (1 - dust * 1.2) * (1 - rust) + 56 * r * rust);
      col[o + j + 3] = 255 * (1 - rust * 0.85);
      for (let k = 0; k < 2; k++) nor[o + j + k] = 127.5 + Math.max(-86, Math.min(86, (m[j + k] - 127.5) * (corr ? 1 : 1.4)));
      /* steeper than this the light on it breaks up into dots */ nor[o + j + 2] = Math.min(255, a[j + 1] * (corr ? 0.9 : 0.95) * (1 - rust) + 235 * rust);
      nor[o + j + 3] = a[j] * (corr ? 0.4 + 0.6 * Math.min(1, d) : Math.min(1, 0.3 + 0.7 * d));
    }
}
/** Plaster that has come off: the mud of the wall lies bare, a little deeper, with an edge that catches the light. The tint leaves it alone (alpha). */
function chips(o: number, c: Float32Array) {
  const M = L.MUD * N * 4;
  for (let y = 0, i = 0; y < S; y++)
    for (let x = 0; x < S; x++, i++) {
      const at = (a: number, b: number) => c[((y + b) & (S - 1)) * S + ((x + a) & (S - 1))],
        k = c[i],
        j = o + i * 4,
        m = M + i * 4,
        shade = 1 - 0.45 * k * (1 - at(0, 4));
      for (let q = 0; q < 3; q++) col[j + q] = (col[j + q] * (1 - k) + col[m + q] * 0.94 * k) * shade;
      col[j + 3] = 255 * (1 - k * 0.85);
      const gx = (at(1, 0) - at(-1, 0)) * 90,
        gy = (at(0, 1) - at(0, -1)) * 90;
      for (let q = 0; q < 2; q++) nor[j + q] = Math.max(24, Math.min(231, nor[j + q] * (1 - k) + nor[m + q] * k + (q ? gy : gx)));
      nor[j + 2] = nor[j + 2] * (1 - k) + 247 * k;
      nor[j + 3] *= shade;
    }
}
/** Rammed and thrown mud keep their painted courses and lumps, with the grain of the photographed mud on them. */
function grain(l: number) {
  const o = l * N * 4,
    M = L.MUD * N * 4;
  let sum = 0;
  for (let i = 0; i < N * 4; i += 4) sum += col[M + i] + col[M + i + 1] + col[M + i + 2];
  sum /= N;
  for (let i = 0; i < N * 4; i += 4) {
    const k = 1 + ((col[M + i] + col[M + i + 1] + col[M + i + 2]) / sum - 1) * 0.9;
    for (let q = 0; q < 3; q++) col[o + i + q] = Math.min(255, col[o + i + q] * k);
    for (let q = 0; q < 2; q++) nor[o + i + q] = Math.max(8, Math.min(247, nor[o + i + q] + (nor[M + i + q] - 127.5) * 0.6));
  }
}
/** The yellow-grey burnt brick of Herat: the photographed brick in another clay, the light and the joints as they are. */
function buff() {
  const o = L.BUFF * N * 4,
    b = L.BRICK * N * 4,
    mean = [0, 0, 0],
    to = [193, 170, 138];
  for (let i = 0; i < N * 4; i += 64) for (let k = 0; k < 3; k++) mean[k] += (col[b + i + k] * 64) / (N * 4);
  const all = (mean[0] + mean[1] + mean[2]) / 3;
  for (let i = 0; i < N * 4; i += 4) {
    const g = (col[b + i] + col[b + i + 1] + col[b + i + 2]) / 3 / all;
    for (let k = 0; k < 3; k++) {
      col[o + i + k] = Math.min(255, to[k] * (0.72 * g + (0.28 * col[b + i + k]) / mean[k]));
      nor[o + i + k] = nor[b + i + k];
    }
    col[o + i + 3] = 255;
    nor[o + i + 3] = nor[b + i + 3];
  }
}
let give!: (l: Record<string, Packed>) => void;
/** Walls that the cliff wears too: the page fetches them once for both. */ const had = new Promise<Record<string, Packed>>((f) => (give = f));
const pics = async (base: string, names: Record<string, string>) =>
  Promise.all(
    USE.map(async ([l, ns, grey]) => {
      const n = ns.find((q) => names[q]),
        h = SHEET[l];
      if (!n) return null;
      const get = async (k: string) => {
        const u = base + small(n, k, names[n], 512);
        const kept = isBoth(u) ? (await had)[u] : undefined;
        let b = kept && new Blob([kept.bytes], { type: kept.type });
        if (!b) {
          const f = await load(u);
          if (!f.ok) throw 0;
          b = await f.blob();
        }
        const as = { colorSpaceConversion: 'none', resizeQuality: 'high' } as const;
        if (!h) return createImageBitmap(b, { ...as, resizeWidth: S, resizeHeight: S });
        const w = await createImageBitmap(b, as),
          q = Math.round((w.width * h.keep * SF) / (h.n * S));
        try {
          return await createImageBitmap(w, 0, 0, q, q, { ...as, resizeWidth: SF, resizeHeight: SF });
        } finally {
          w.close();
        }
      };
      try {
        const [c, m, a] = await Promise.all([get('col'), h ? get('nor') : get('nor').catch(() => null), h ? get('arm') : get('arm').catch(() => null)]);
        return { l, n, grey, c, m, a };
      } catch {
        return null; /* keep the painted one */
      }
    }),
  );
function photos(list: Awaited<ReturnType<typeof pics>>) {
  /* first row at the bottom, as the walls count it, or the light would fall on every joint from below */ const read = (b: ImageBitmap) => {
    cx.setTransform(1, 0, 0, -1, 0, S);
    cx.globalAlpha = 1;
    cx.drawImage(b, 0, 0);
    return cx.getImageData(0, 0, S, S).data;
  };
  const got: string[] = [];
  for (const p of list) {
    if (!p) continue;
    const { l, grey } = p;
    if (SHEET[l]) {
      const soft = SHEET[l].up ? (d: Uint8ClampedArray) => d : along;
      metal(l, soft(cut(p.c)), soft(cut(p.m!)), soft(cut(p.a!)));
      got.push(p.n);
      continue;
    }
    const c = read(p.c),
      m = p.m && read(p.m),
      a = p.a && read(p.a);
    const o = l * N * 4;
    const mean = [0, 0, 0],
      tgt = [0, 0, 0];
    for (let i = 0; i < N * 4; i += 64)
      for (let k = 0; k < 3; k++) {
        mean[k] += c[i + k];
        tgt[k] += col[o + i + k];
      }
    const chip = l === L.PLASTER ? Float32Array.from({ length: N }, (_v, i) => ss(0.12, 0.42, 1 - col[o + i * 4 + 3] / 255)) : null,
      t = mean.map((q, k) => tgt[k] / Math.max(1, q));
    const gm = (tgt[0] + tgt[1] + tgt[2]) / (mean[0] + mean[1] + mean[2]);
    for (let i = 0; i < N * 4; i += 4) {
      if (grey) {
        const g = ((c[i] + c[i + 1] + c[i + 2]) / 3) * gm;
        for (let k = 0; k < 3; k++) col[o + i + k] = Math.min(255, (g * tgt[k] * 3) / (tgt[0] + tgt[1] + tgt[2]));
        col[o + i + 3] = 255;
      } else {
        for (let k = 0; k < 3; k++) col[o + i + k] = Math.min(255, c[i + k] * (t[k] * 0.75 + gm * 0.25));
        col[o + i + 3] = 255;
      }
      if (m) {
        nor[o + i] = m[i];
        nor[o + i + 1] = m[i + 1];
      }
      if (a) {
        nor[o + i + 3] = a[i];
        nor[o + i + 2] = a[i + 1];
      }
    }
    if (chip) chips(o, chip);
    got.push(p.n);
  }
  if (got.length) for (const l of [L.PAKHSA, L.DAUB]) grain(l);
  for (const p of list)
    if (p) {
      p.c.close();
      p.m?.close();
      p.a?.close();
    }
  return got;
}
self.onmessage = async (e: MessageEvent<{ base: string; names: Record<string, string>; had?: Record<string, Packed> }>) => {
  if (e.data.had) return give(e.data.had);
  const t = performance.now(),
    list = pics(e.data.base, e.data.names);
  /* they come in while the rest is painted */ generate();
  const t1 = performance.now();
  const got = photos(await list);
  buff();
  seamless(L.WOOD * N * 4);
  (self as unknown as Worker).postMessage({ col, nor, S, NL, ms: Math.round(t1 - t), got }, [col.buffer, nor.buffer]);
};
