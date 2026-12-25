/** Shahr-e Gholghola: eroded mud-brick walls and towers on the real hill, and the cleared path to the top. Runs in a worker. */
import { boxRuin, crust, mast, piece, summit, terrace, tower as round, type Piece } from './ruin';
import { Buf, clamp, fb, lerp, n3, rng, smooth, type MeshData } from './lib';
export interface CitadelIn {
  x0: number;
  z0: number;
  n: number;
  m: number;
  h: Float32Array;
  start: [number, number];
  /** x, z, radius to keep free */ avoid: number[];
  top: [number, number];
}
export interface CitadelOut {
  near: MeshData[];
  far: MeshData[];
  /** from 260 m on */ farthest: MeshData[];
  /** colliders: the thin walls, the big pieces and the broken rock, which is drawn as it is */ thin: MeshData[];
  solid: MeshData[];
  /** six sectors near, six for the middle, six from afar */ rock: MeshData[];
  /** x, y, z, size, kind */ sherds: Float32Array;
  way: MeshData;
  /** x, y, z, yaw per 1.5 m */ line: Float32Array;
  stones: Float32Array;
  rubble: Float32Array;
  yard: [number, number, number];
  gate: number;
  yardI: number;
  guards: [number, number, number][];
  relic: [number, number, number];
  top: [number, number, number];
}
export function citadel(o: CitadelIn): CitadelOut {
  const H = (x: number, z: number) => {
    const a = clamp((x - o.x0) / 2, 0, o.n - 1.001),
      b = clamp((z - o.z0) / 2, 0, o.m - 1.001),
      i = a | 0,
      k = b | 0,
      u = a - i,
      v = b - k,
      q = k * o.n + i;
    return (o.h[q] * (1 - u) + o.h[q + 1] * u) * (1 - v) + (o.h[q + o.n] * (1 - u) + o.h[q + o.n + 1] * u) * v;
  };
  const slope = (x: number, z: number, e = 3) => Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
  const bad = (x: number, z: number, r: number) => {
    for (let i = 0; i < o.avoid.length; i += 3) if (Math.hypot(x - o.avoid[i], z - o.avoid[i + 1]) < o.avoid[i + 2] + r) return true;
    return false;
  };
  // the yard: flattest shelf on the way up, on the south-west side
  let yard: [number, number, number] = [800, 700, 0],
    bs = 1e9;
  for (let x = 765; x <= 850; x += 3)
    for (let z = 660; z <= 722; z += 3) {
      if (bad(x, z, 14)) continue;
      let s = 0;
      for (let a = 0; a < 8; a++) s = Math.max(s, slope(x + Math.cos(a * 0.785) * 8, z + Math.sin(a * 0.785) * 8, 4));
      s += slope(x, z, 6) + Math.abs(H(x, z) - 78) * 0.01;
      if (s < bs) {
        bs = s;
        yard = [x, z, H(x, z)];
      }
    }
  // path search on a 3 m grid; steep ground costs much more, so the way bends across the slope
  const C = 3,
    X0 = 690,
    Z0 = 520,
    W = 90,
    D = 90;
  const key = (x: number, z: number) => Math.round((z - Z0) / C) * W + Math.round((x - X0) / C);
  const N16 = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
    [2, 1],
    [1, 2],
    [-2, 1],
    [-1, 2],
    [2, -1],
    [1, -2],
    [-2, -1],
    [-1, -2],
  ];
  const find = (a: number[], b: number[]) => {
    const c = new Float32Array(W * D).fill(1e9),
      from = new Int32Array(W * D).fill(-1),
      done = new Uint8Array(W * D),
      s = key(a[0], a[1]),
      t = key(b[0], b[1]);
    c[s] = 0;
    const open = [s];
    const tx = t % W,
      tz = (t / W) | 0;
    while (open.length) {
      let q = 0,
        bf = 1e9;
      for (let i = 0; i < open.length; i++) {
        const p = open[i],
          f = c[p] + Math.hypot((p % W) - tx, ((p / W) | 0) - tz) * C;
        if (f < bf) {
          bf = f;
          q = i;
        }
      }
      const p = open[q];
      open[q] = open[open.length - 1];
      open.pop();
      if (p === t) break;
      if (done[p]) continue;
      done[p] = 1;
      const i = p % W,
        k = (p / W) | 0,
        x = X0 + i * C,
        z = Z0 + k * C;
      for (const [dx, dz] of N16) {
        const I = i + dx,
          K = k + dz;
        if (I < 0 || K < 0 || I >= W || K >= D) continue;
        const r = K * W + I,
          X = X0 + I * C,
          Z = Z0 + K * C,
          len = Math.hypot(dx, dz) * C,
          g = Math.abs(H(X, Z) - H(x, z)) / len,
          side = slope(X, Z);
        if (bad(X, Z, 2.5) && r !== t) continue;
        const e = c[p] + len * (1 + Math.pow(g / 0.2, 3) * 0.9 + side * 0.9);
        if (e < c[r]) {
          c[r] = e;
          from[r] = p;
          open.push(r);
        }
      }
    }
    const out: number[][] = [];
    for (let p = t; p >= 0; p = from[p]) out.push([X0 + (p % W) * C, Z0 + ((p / W) | 0) * C]);
    return out.reverse();
  };
  const p1 = find(o.start, yard),
    p2 = find(yard, o.top);
  let pts = [...p1, ...p2.slice(1)];
  for (let q = 0; q < 3; q++) {
    const r = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1];
      r.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    r.push(pts[pts.length - 1]);
    pts = r;
  }
  const L: number[] = [];
  const DS = 1.5;
  {
    let acc = 0;
    L.push(pts[0][0], 0, pts[0][1], 0);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        l = Math.hypot(bx - ax, bz - az);
      let t = DS - acc;
      while (t <= l) {
        L.push(ax + ((bx - ax) * t) / l, 0, az + ((bz - az) * t) / l, 0);
        t += DS;
      }
      acc = l - (t - DS);
    }
  }
  // no bend tighter than the path is wide, or the bed folds into a wall
  for (let q = 0; q < 14; q++)
    for (const o of [0, 2]) {
      let p = L[o];
      for (let i = 1; i < L.length / 4 - 1; i++) {
        const c = L[i * 4 + o];
        L[i * 4 + o] = (p + 2 * c + L[i * 4 + 4 + o]) / 4;
        p = c;
      }
    }
  const n = L.length / 4,
    PW = 1.45;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2) * 4,
      b = Math.min(n - 1, i + 2) * 4;
    L[i * 4 + 3] = Math.atan2(L[b] - L[a], L[b + 2] - L[a + 2]);
    const s = L[i * 4 + 3];
    let y = -1e9;
    for (let q = -2; q <= 2; q++) y = Math.max(y, H(L[i * 4] + Math.cos(s) * q * PW * 0.4, L[i * 4 + 2] - Math.sin(s) * q * PW * 0.4));
    L[i * 4 + 1] = y + 0.06;
  }
  for (let i = 1; i < n; i++) L[i * 4 + 1] = Math.max(L[i * 4 + 1], L[i * 4 - 3] - DS * 0.42);
  for (let i = n - 2; i >= 0; i--) L[i * 4 + 1] = Math.max(L[i * 4 + 1], L[i * 4 + 5] - DS * 0.42);
  const line = new Float32Array(L);
  const at = (i: number) => {
    i = clamp(Math.round(i), 0, n - 1) * 4;
    return [line[i], line[i + 1], line[i + 2], line[i + 3]];
  };
  const wayDist = (x: number, z: number) => {
    let d = 1e9;
    for (let i = 0; i < n; i++) d = Math.min(d, Math.hypot(line[i * 4] - x, line[i * 4 + 2] - z));
    return d;
  };
  let yardI = 0,
    gate = 0;
  {
    let b = 1e9;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(line[i * 4] - yard[0], line[i * 4 + 2] - yard[1]);
      if (d < b) {
        b = d;
        yardI = i;
      }
    }
    gate = Math.round(yardI * 0.52);
    yard = [yard[0], at(yardI)[1], yard[1]];
  }
  // path bed with sides that reach into the ground
  const way = new Buf();
  const Q = [-4.3, -3.3, -2.3, -1.4, -0.7, 0, 0.7, 1.4, 2.3, 3.3, 4.3],
    tex = (q: number) =>
      Math.sign(q) *
      (Math.abs(q) > 1.4 ? 1.4 + (Math.abs(q) - 1.4) * 0.414 : Math.abs(q)); /** Bed height q metres off the middle: level, then down to the ground. */
  /* one height for the whole path, so strips that overlap in a hairpin meet without a step */
  const bed = (_y: number, X: number, Z: number, q: number) => {
    const g = H(X, Z) + 0.02;
    let h = g;
    for (let i = 0; i < n - 1; i++) {
      const x = line[i * 4],
        z = line[i * 4 + 2];
      if (Math.abs(x - X) > 6 || Math.abs(z - Z) > 6) continue;
      const ux = line[i * 4 + 4] - x,
        uz = line[i * 4 + 6] - z,
        t = clamp(((X - x) * ux + (Z - z) * uz) / (ux * ux + uz * uz || 1), 0, 1),
        d = Math.hypot(x + ux * t - X, z + uz * t - Z);
      if (d < 4.3) h = Math.max(h, lerp(lerp(line[i * 4 + 1], line[i * 4 + 5], t), g, clamp((d - 1.1) / 3.2, 0, 1)));
    }
    return h - 0.03 * Math.min(1, Math.abs(q) / 4.3);
  };
  for (let i = 0; i < n; i++) {
    const [x, y, z, s] = at(i),
      c = Math.cos(s),
      k = Math.sin(s);
    Q.forEach((q, j) => {
      const w = q + fb(x * 0.3, 1, z * 0.3, 2) * 0.35,
        X = x + c * w,
        Z = z - k * w;
      way.v(X, bed(y, X, Z, q) + (Math.abs(q) < 1 ? fb(X * 0.8, 0, Z * 0.8, 2) * 0.06 : 0), Z, 0, 1, 0, tex(q), i * DS, 1, 1, 0, 0.62);
    });
    if (i)
      for (let j = 0; j < 10; j++) {
        const a = (i - 1) * 11 + j;
        way.quad(a, a + 11, a + 12, a + 1);
      }
  }
  way.smooth();

  /* ---- ruins ---- */
  const CX = o.top[0],
    CZ = o.top[1];
  const B6 = () => Array.from({ length: 6 }, () => new Buf());
  const sect = (x: number, z: number) => Math.floor(((Math.atan2(z - CZ, x - CX) / 6.2831853 + 1) % 1) * 6);
  /** The walls go in smaller groups than the rock, so that only those around the camera need their fine mesh. */ const group = (x: number, z: number) => {
    const r = Math.hypot(x - CX, z - CZ);
    return sect(x, z) + (r < 42 ? 0 : r < 82 ? 6 : 12);
  };
  // the big pieces: seen from the south-west the terrace lies left of the middle, towers stand on both shoulders
  const own = o.avoid.length,
    pieces: Piece[] = [];
  const spot = (a: number, lv: number) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    let r = 14;
    while (r < 180 && H(CX + c * r, CZ + s * r) > lv) r += 1;
    return [CX + c * r, CZ + s * r, r];
  };
  const range = (x: number, z: number, yaw: number, hx: number, hz: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    let lo = 1e9,
      hi = -1e9,
      w = 1e9,
      ok = true;
    for (let i = -6; i <= 6; i++)
      for (let k = -2; k <= 2; k++) {
        const u = (i / 6) * hx,
          v = (k / 2) * hz,
          X = x + c * u - s * v,
          Z = z + s * u + c * v,
          h = H(X, Z);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
        w = Math.min(w, wayDist(X, Z));
        if (bad(X, Z, 2) || Math.hypot(X - yard[0], Z - yard[2]) < 15) ok = false;
      }
    return { lo, hi, w, ok };
  };
  {
    let best = 1e9,
      q: Piece | null = null;
    for (let a = 1.5; a < 3.5; a += 0.04)
      for (let lv = 80; lv <= 108; lv += 2) {
        const [x, z, r] = spot(a, lv),
          yaw = a + Math.PI / 2;
        if (r > 110) continue;
        const g = range(x, z, yaw, 30, 8.5);
        if (!g.ok || g.w < 3) continue;
        const v = g.hi - g.lo + Math.abs(a - 2.55) * 3 + Math.max(0, r - 60) * 0.04;
        if (v < best) {
          best = v;
          const c = Math.cos(yaw),
            s = Math.sin(yaw),
            hi = (v0: number, v1: number, hx: number) => {
              let m = -1e9;
              for (let i = -8; i <= 8; i++)
                for (let k = 0; k <= 3; k++) {
                  const u = (i / 8) * hx,
                    w = lerp(v0, v1, k / 3);
                  m = Math.max(m, H(x + c * u - s * w, z + s * u + c * w));
                }
              return m;
            };
          const y0 = H(x, z),
            y1 = hi(-8, -0.5, 19) + 0.12 - y0,
            y2 = Math.max(y1 + 0.6, hi(0, 7, 16) + 0.12 - y0);
          q = { x, z, yaw: yaw + Math.PI * 0, hx: 30, hz: 9, y0, top: y2 + 4.6, f: terrace(y1, y2) };
        }
      }
    if (q) pieces.push(q);
  }
  const put = (a0: number, lvs: number[], hx: number, hz: number, top: number, f: Piece['f'], turn = 0) => {
    for (let k = 0; k < 16; k++) {
      const a = a0 + (k & 1 ? -1 : 1) * Math.ceil(k / 2) * 0.09;
      for (const lv of lvs) {
        const [x, z] = spot(a, lv),
          yaw = a + Math.PI / 2 + turn,
          g = range(x, z, yaw, hx, hz);
        if (!g.ok || g.w < 2.4 || pieces.some((p) => Math.hypot(p.x - x, p.z - z) < p.hx * 0.8 + hx)) continue;
        pieces.push({ x, z, yaw, hx, hz, y0: H(x, z), top, f });
        return;
      }
    }
  };
  put(1.05, [104, 100, 107, 96], 5.4, 5.4, 11, round(4, 9, 2.2, 1));
  put(3.6, [98, 102, 94], 5, 5, 7.5, round(3.6, 5.5, 4.4, 2));
  put(3.95, [94, 98, 90], 4.2, 4.2, 6.5, round(2.8, 4.8, 1, 3));
  put(1.75, [84, 81, 88], 7.4, 3, 5, boxRuin);
  {
    let b = -1e9,
      q: Piece | null = null;
    for (let a = 0; a < 6.28; a += 0.1)
      for (const r of [8.5, 11, 14]) {
        const x = CX + Math.cos(a) * r,
          z = CZ + Math.sin(a) * r,
          g = range(x, z, a + Math.PI / 2, 10.4, 3.2);
        if (g.w < 2.3 || !g.ok || Math.hypot(x - CX - 3.2, z - CZ + 2.2) < 8) continue;
        const v = -(g.hi - g.lo) + g.lo * 0.5 + 0.8 * Math.cos(a - 2.2);
        if (v > b) {
          b = v;
          q = { x, z, yaw: a - Math.PI / 2, hx: 10.8, hz: 3.4, y0: g.hi - 0.3, top: 5, f: summit };
        }
      }
    if (q) pieces.push(q);
  }
  {
    let done = false;
    for (const r of [7.5, 9, 6.5, 11])
      for (let i = 0; i < 26 && !done; i++) {
        const a = 3.5 + (i & 1 ? -1 : 1) * Math.ceil(i / 2) * 0.24,
          x = CX + Math.cos(a) * r,
          z = CZ + Math.sin(a) * r;
        if (
          wayDist(x, z) < 4.3 ||
          bad(x, z, 1.5) ||
          pieces.some((p) => {
            const c = Math.cos(p.yaw),
              s = Math.sin(p.yaw),
              u = Math.abs((x - p.x) * c + (z - p.z) * s) - p.hx,
              v = Math.abs(-(x - p.x) * s + (z - p.z) * c) - p.hz;
            return Math.max(u, v) < 2;
          })
        )
          continue;
        pieces.push({ x, z, yaw: a, hx: 5, hz: 5, y0: H(x, z), top: 16, f: mast });
        done = true;
      }
  }
  for (const p of pieces) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      k = Math.max(0, Math.ceil(p.hx / p.hz) - 1);
    for (let i = -k; i <= k; i++) {
      const u = k ? (i / k) * (p.hx - p.hz) : 0;
      o.avoid.push(p.x + c * u, p.z + s * u, p.hz + 0.6);
    }
  }
  const build = (det: number): { b: Buf[]; rub: number[]; placed: number[] } => {
    const R = rng(90210),
      B = Array.from({ length: 18 }, () => new Buf());
    const rub: number[] = [];
    const placed: number[] = [];
    /** Wall from a to b. arch: blind arches on the outer (left-hand) side. */
    const wall = (ax: number, az: number, bx: number, bz: number, hgt: number, th: number, arch: boolean, seed: number, brk = 0.55) => {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1.2) return;
      const b = B[group((ax + bx) / 2, (az + bz) / 2)],
        dx = (bx - ax) / len,
        dz = (bz - az) / len,
        nx = dz,
        nz = -dx;
      const cs = Math.max(2, Math.round(len / ((arch ? 0.42 : 0.55) * det))),
        rs = Math.max(2, Math.round(hgt / ((arch ? 0.42 : 0.7) * det)));
      const s0 = b.count,
        st = b.i.length;
      const M = rs * 2 + 4;
      const aw = 2.5,
        na = Math.floor(len / aw);
      for (let i = 0; i <= cs; i++) {
        const t = i / cs,
          d = t * len,
          x = ax + dx * d,
          z = az + dz * d;
        const lo = Math.min(H(x + nx * th, z + nz * th), H(x - nx * th, z - nz * th)) - 0.7,
          g = H(x, z);
        const end = smooth(0, 0.22, t) * smooth(1, 0.78, t);
        const slump = brk < 0.35 ? 1 : lerp(0.38, 1, Math.pow(smooth(0, 1.5, Math.min(d, len - d) + fb(d * 1.1, seed * 9, 8, 2) * 0.8), 0.7));
        /* the ends have melted into the slope */ const top =
          g +
          Math.round(
            (slump *
              Math.max(
                0.35,
                hgt * clamp(0.62 + fb(d * 0.16 + seed, seed * 3, 1, 3) * 1.5 * brk + 0.3 * end - 0.12, 0.12, 1.08) +
                  (n3(Math.floor(d / 1.1 + seed), Math.floor(seed * 13), 4) - 0.5) * 2.2 * brk,
              )) /
              0.32,
          ) *
            0.32 +
          fb(d * 1.4, seed * 5, 3, 3) * 0.55 * Math.min(1, hgt / 2) +
          fb(d * 4.3, seed * 7, 5, 2) * 0.3; /* broken off in steps, as brick courses do */
        for (let j = 0; j < M; j++) {
          let side = 1,
            v = 1;
          const lid = j === rs + 1 || j === rs + 2;
          if (j <= rs + 1) v = Math.min(1, j / rs);
          else {
            side = -1;
            v = Math.min(1, (M - 1 - j) / rs);
          }
          const y = lerp(lo, top, v);
          const worn = Math.pow(smooth(0.62, 1, v), 1.6) * (0.34 + 0.4 * n3(x * 1.3, seed, z * 1.3 + side));
          /* shoulders washed round by rain */ const w =
            th *
            0.5 *
            lerp(1.25, 0.72, clamp((y - lo) / (hgt + 0.7))) *
            (1 - worn) *
            (brk < 0.35 ? 1 : lerp(0.2, 1, Math.sqrt(smooth(0, 1.1, Math.min(d, len - d))))) /* thin out at the ends, never sawn off */ *
            side;
          let X = x + nx * w,
            Z = z + nz * w;
          const q =
            fb(X * 0.55, y * 0.55, Z * 0.55, 3) * 0.36 +
            fb(X * 2.1, y * 2.6, Z * 2.1, 2) * 0.2 -
            Math.max(0, n3(X * 1.1 + 7, y * 0.12, Z * 1.1) - 0.62) * 0.9 * smooth(0.15, 0.7, v);
          /* runnels down from the top */ X += nx * q * side;
          Z += nz * q * side;
          let tone = 0.5;
          if (arch && side === 1 && na > 0) {
            const c = (d / len) * na,
              f = (c - Math.floor(c) - 0.5) * aw,
              yy = y - g - 0.7;
            const r = Math.max(Math.abs(f) - 0.78, yy > 1.7 ? Math.hypot(f, (yy - 1.7) * 0.8) - 0.78 : -yy);
            const e = smooth(0.12, -0.12, r) * (n3(Math.floor(c) * 3.1, seed, 1) > 0.2 ? 1 : 0);
            X -= nx * 0.32 * e;
            Z -= nz * 0.32 * e;
            tone -= 0.12 * e;
          }
          b.v(X, y, Z, 0, 1, 0, d, y - g, 1, lid ? 1 : 0.62 + 0.38 * smooth(0, 1.6, y - g), 0, tone);
        }
      }
      for (let i = 0; i < cs; i++)
        for (let j = 0; j < M - 1; j++) {
          if (j === rs || j === rs + 2) continue;
          /* own corners for the top, rounded below */ const a = s0 + i * M + j;
          b.quad(a, a + 1, a + M + 1, a + M);
        }
      for (const e of [0, cs]) {
        const a = b.count;
        for (let j = 0; j < M; j++) {
          const o = s0 + e * M + j;
          b.v(
            b.p[o * 3],
            b.p[o * 3 + 1],
            b.p[o * 3 + 2],
            0,
            1,
            0,
            b.t[o * 2] + b.p[o * 3] * 0.3 + b.p[o * 3 + 2] * 0.3,
            b.t[o * 2 + 1],
            1,
            b.k[o * 4 + 1] / 255,
            0,
            0.5,
          );
        }
        for (let j = 0; j < rs; j++) {
          const p = a + j,
            q = a + M - 1 - j;
          if (e) b.quad(p, p + 1, q - 1, q);
          else b.quad(p, q, q - 1, p + 1);
        }
      }
      b.smooth(s0, st);
      for (let i = 0; i <= cs; i++)
        for (const j of [rs, rs + 2]) {
          /* both corners of the top take the same light, so no knife edge */ const p = (s0 + i * M + j) * 3,
            q = p + 3;
          let l = 0;
          for (let k = 0; k < 3; k++) {
            b.n[p + k] = b.n[q + k] = b.n[p + k] + b.n[q + k];
            l += b.n[p + k] ** 2;
          }
          l = Math.sqrt(l) || 1;
          for (let k = 0; k < 3; k++) {
            b.n[p + k] /= l;
            b.n[q + k] /= l;
          }
        }
      const c = Math.round(len * 1.1);
      for (let i = 0; i < c; i++) {
        const d = R() * len,
          s = (R() < 0.5 ? 1 : -1) * (th * 0.6 + R() * R() * 3);
        rub.push(ax + dx * d + nx * s, az + dz * d + nz * s, 0.1 + R() * R() * 0.42);
      }
      placed.push(ax, az, bx, bz);
    };
    const tower = (x: number, z: number, r: number, hgt: number, seed: number) => {
      const b = B[group(x, z)],
        cs = Math.max(12, Math.round((r * 6.3) / (0.48 * det))),
        rs = Math.max(4, Math.round(hgt / (0.5 * det))),
        M = rs * 2 + 2,
        s0 = b.count,
        st = b.i.length,
        g = H(x, z);
      let lo = 1e9;
      for (let i = 0; i < 8; i++) lo = Math.min(lo, H(x + Math.cos(i * 0.785) * r * 1.2, z + Math.sin(i * 0.785) * r * 1.2));
      lo -= 0.8;
      const br = seed * 6.28,
        na = Math.round((r * 6.3) / 2);
      for (let i = 0; i <= cs; i++) {
        const a = (i / cs) * 6.2831853,
          c = Math.cos(a),
          s = Math.sin(a);
        const col = smooth(-0.15, 0.8, Math.cos(a - br));
        const top = g + Math.max(0.5, hgt * (1 - col * 0.72) + fb(c * 1.4 + seed * 9, s * 1.4, 2, 3) * hgt * 0.32);
        for (let j = 0; j < M; j++) {
          const out = j <= rs,
            v = out ? j / rs : (M - 1 - j) / rs,
            y = out ? lerp(lo, top, v) : lerp(g + 0.2, top, v);
          const k = clamp((y - lo) / (hgt + 1));
          let q =
            (out ? r * lerp(1.18, 0.82, k) : r * lerp(0.62, 0.6, k)) +
            (out ? 1 : -1) * (fb(x + c * r * 0.5, y * 0.5, z + s * r * 0.5, 3) * 0.55 - (v > 0.88 ? (v - 0.88) * 1.6 : 0));
          let tone = 0.5;
          if (out) {
            const yy = y - g - hgt * 0.36,
              u = ((a / 6.2831853) * na) % 1,
              f = (u - 0.5) * 2;
            const e = smooth(0.1, -0.1, Math.max(Math.abs(f) - 0.62, yy > 1.3 ? Math.hypot(f, (yy - 1.3) * 0.7) - 0.62 : -yy));
            q -= e * 0.28;
            tone -= e * 0.12;
            if (Math.abs(y - g - hgt * 0.3) < 0.16) q += 0.1;
          }
          b.v(x + c * q, y, z + s * q, 0, 1, 0, a * r, y - g, 1, out ? 0.65 + 0.35 * smooth(0, 1.6, y - g) : 0.35 + 0.5 * v, 0, tone);
        }
      }
      for (let i = 0; i < cs; i++)
        for (let j = 0; j < M - 1; j++) {
          const a = s0 + i * M + j;
          b.quad(a, a + 1, a + M + 1, a + M);
        }
      b.smooth(s0, st);
      {
        /* close the seam */ const p = b.n;
        for (let j = 0; j < M; j++)
          for (let c = 0; c < 3; c++) {
            const a = (s0 + j) * 3 + c,
              e = (s0 + cs * M + j) * 3 + c;
            p[a] = p[e] = (p[a] + p[e]) / 2;
          }
      }
      for (let i = 0; i < r * 9; i++) {
        const a = br + (R() - 0.5) * 2.4,
          d = r * (1 + R() * 1.6);
        rub.push(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.12 + R() * R() * 0.6);
      }
      placed.push(x - r, z, x + r, z);
    };
    const free = (x: number, z: number, r: number) =>
      wayDist(x, z) > 2.4 + r && !bad(x, z, r + 1) && Math.hypot(x - yard[0], z - yard[2]) > 13.5 + r && Math.hypot(x - CX, z - CZ) > 9 + r;
    const clear = (ax: number, az: number, bx: number, bz: number) => {
      for (let i = 0; i <= 6; i++) if (!free(lerp(ax, bx, i / 6), lerp(az, bz, i / 6), 0.6)) return false;
      return true;
    };
    // terraces: runs of wall along the contours, with cross walls that make rooms, and towers
    for (const lv of [115, 109, 103, 97, 91, 85, 79, 73]) {
      const up = smooth(72, 118, lv);
      let a = R();
      const end = a + 6.2831853;
      const rad = (q: number) => {
        const c = Math.cos(q),
          s = Math.sin(q);
        let r = 10;
        while (r < 190 && H(CX + c * r, CZ + s * r) > lv) r += 1.5;
        return r;
      };
      while (a < end) {
        const r = rad(a);
        if (r > 185) {
          a += 0.1;
          continue;
        }
        const len = lerp(8, 6, up) + R() * 13,
          da = len / r,
          r2 = rad(a + da);
        const ax = CX + Math.cos(a) * r,
          az = CZ + Math.sin(a) * r,
          bx = CX + Math.cos(a + da) * r2,
          bz = CZ + Math.sin(a + da) * r2;
        const q1 = R(),
          q2 = R(),
          q3 = R(),
          q4 = R(),
          sd = R() * 50;
        const south = 0.55 + 0.45 * Math.sin(a + 0.3); // the south and west slopes hold most of what is left
        if (Math.hypot(bx - ax, bz - az) < len * 1.7 && q1 < lerp(0.66, 1, up) * (0.62 + 0.38 * south)) {
          const hg = 2.5 + q2 * Math.sqrt(q2) * lerp(3, 4.2, up);
          if (clear(ax, az, bx, bz)) {
            wall(bx, bz, ax, az, hg, 0.8 + q3 * 0.5, q3 > 0.4 && hg > 2.3, sd, 0.85);
            const m = q4 < 0.35 ? 1 : 2;
            for (let i = 0; i <= m; i++) {
              const t = clamp(i / m + (R() - 0.5) * 0.2),
                x = lerp(ax, bx, t),
                z = lerp(az, bz, t),
                l = Math.hypot(CX - x, CZ - z),
                e = 3.5 + R() * 4.5,
                h2 = hg * (0.45 + R() * 0.5);
              const X = x + ((CX - x) / l) * e,
                Z = z + ((CZ - z) / l) * e;
              if (clear(x, z, X, Z)) wall(x, z, X, Z, h2, 0.7, false, sd + i * 7 + 3);
            }
          }
          if (q4 > 0.86 && free(ax, az, 4)) tower(ax, az, 2 + q2 * 1.2, 2.4 + q3 * 2.6, q1);
        }
        a += da + (1 + R() * 6) / r;
      }
    }
    // slumped stubs of wall along the path
    for (let i = 12; i < n - 8; i += 5)
      for (const k of [-1, 1]) {
        const q1 = R(),
          q2 = R(),
          q3 = R(),
          [x, , z, s] = at(i),
          d = k * (3.9 + q1 * 2.2),
          l = 1.6 + q2 * 2.2,
          t = s + (q3 - 0.5) * 0.5,
          X = x + Math.cos(s) * d,
          Z = z - Math.sin(s) * d,
          ax = X - Math.sin(t) * l,
          az = Z - Math.cos(t) * l,
          bx = X + Math.sin(t) * l,
          bz = Z + Math.cos(t) * l;
        if (q1 + q2 > 0.75 && clear(ax, az, bx, bz)) wall(ax, az, bx, bz, 0.8 + q3 * 1.5, 0.95 + q1 * 0.4, false, q2 * 40, 0.35);
      }
    // blocks of fallen wall between the terraces
    for (let i = 0; i < 1600; i++) {
      const a = R() * 6.2831853,
        r = 14 + Math.sqrt(R()) * 150,
        x = CX + Math.cos(a) * r,
        z = CZ + Math.sin(a) * r,
        s = 0.3 + Math.pow(R(), 3) * 0.75;
      /* lumps of a fallen wall, no boulders */ if (i % 2 && H(x, z) > 72 && slope(x, z) > 0.1 && free(x, z, s)) rub.push(x, z, s);
    }
    // cover for the yard: broken walls at chest height, open enough to move and fight between them
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.35,
        r = 6.2 + (i % 3) * 2.1,
        x = yard[0] + Math.cos(a) * r,
        z = yard[2] + Math.sin(a) * r,
        t = a + 1.2 + R() * 0.7,
        l = 1.4 + R() * 0.9;
      const ax = x - Math.cos(t) * l,
        az = z - Math.sin(t) * l,
        bx = x + Math.cos(t) * l,
        bz = z + Math.sin(t) * l;
      const s = R() * 30,
        h = 1.35 + R() * 0.8;
      let ok = true;
      for (let q = 0; q <= 4; q++) ok &&= wayDist(lerp(ax, bx, q / 4), lerp(az, bz, q / 4)) > 2.1;
      if (ok) wall(ax, az, bx, bz, h, 0.75, false, s, 0.3);
    }
    // two gate stumps
    {
      const [x, , z, s] = at(gate);
      for (const k of [-1, 1]) {
        const c = Math.cos(s) * k,
          q = -Math.sin(s) * k;
        const h = 3.4 + R() * 1.4,
          sd = R() * 20;
        let e = 6.2;
        while (e > 3.8 && bad(x + c * e, z + q * e, 2.6)) e -= 0.2;
        /* room to pass between it and a house */ wall(x + c * 2.35, z + q * 2.35, x + c * e, z + q * e, h, 1.3, false, sd, 0.4);
      }
    }
    return { b: B, rub, placed };
  };
  const A = build(0.55),
    F = build(2.3),
    Z = build(5);
  const R = rng(5);
  const st: number[] = [];
  for (let i = 0; i < n; i++)
    for (const k of [-1, 1]) {
      if (R() < 0.12) continue;
      const [x, y, z, s] = at(i),
        d = (R() - 0.5) * 0.7,
        w = k * (1.62 + (R() - 0.5) * 0.3);
      const X = x + Math.cos(s) * w + Math.sin(s) * d,
        Z = z - Math.sin(s) * w + Math.cos(s) * d;
      st.push(X, bed(y, X, Z, w), Z, 0.2 + R() * R() * 0.26, R() * 6.28);
    }
  const G = (i: number, k: number): [number, number, number] => {
    const [x, y, z, s] = at(i);
    return [x + Math.cos(s) * k, y, z - Math.sin(s) * k];
  };
  const up = n - 1 - yardI;
  let skin = (_x: number, _z: number) => 0;
  const thin = F.b.map((b) => b.data()),
    solid: MeshData[] = [],
    rock: MeshData[] = [];
  for (const p of pieces) {
    const c = new Buf();
    piece(p, H, 0.3, c);
    solid.push(c.data());
    piece(p, H, 0.28, A.b[group(p.x, p.z)]);
    piece(p, H, 0.55, F.b[group(p.x, p.z)]);
    piece(p, H, 1.3, Z.b[group(p.x, p.z)]);
  }
  // the rock leaves the walls free, so the terraces show from below
  const wg = new Map<number, number[]>(),
    wk = (x: number, z: number) => Math.floor(x / 8) * 4096 + Math.floor(z / 8),
    view = pieces.find((p) => p.hx === 30);
  for (let i = 0; i < A.placed.length; i += 4) {
    const [ax, az, bx, bz] = A.placed.slice(i, i + 4),
      q = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let j = 0; j <= q; j++) {
      const x = lerp(ax, bx, j / q),
        z = lerp(az, bz, j / q),
        k = wk(x, z),
        a = wg.get(k);
      a ? a.push(x, z) : wg.set(k, [x, z]);
    }
  }
  const nearWall = (x: number, z: number) => {
    let d = 9;
    for (const i of [-8, 0, 8])
      for (const j of [-8, 0, 8]) {
        const a = wg.get(wk(x + i, z + j));
        if (a) for (let q = 0; q < a.length; q += 2) d = Math.min(d, Math.hypot(a[q] - x, a[q + 1] - z));
      }
    return d;
  };
  {
    const keep = (x: number, z: number) => {
      let k =
        smooth(4, 12, wayDist(x, z)) *
        smooth(15, 21, Math.hypot(x - yard[0], z - yard[2])) *
        smooth(9.5, 14, Math.hypot(x - CX, z - CZ)) *
        smooth(64, 69, H(x, z) + fb(x * 0.05, 11, z * 0.05, 3) * 26 + fb(x * 0.25, 5, z * 0.25, 2) * 7) *
        smooth(62, 64, H(x, z)) *
        smooth(0.1, 0.2, slope(x, z, 5));
      /* not on the fields at its foot */ if (k <= 0) return 0;
      for (let i = 0; i < o.avoid.length; i += 3) k *= smooth(0.8, i < own ? 4.5 : 8, Math.hypot(x - o.avoid[i], z - o.avoid[i + 1]) - o.avoid[i + 2]);
      if (k > 0) k *= smooth(0.8, 5.5, nearWall(x, z));
      if (view && k > 0) {
        const c = Math.cos(view.yaw),
          s = Math.sin(view.yaw),
          u = Math.abs((x - view.x) * c + (z - view.z) * s),
          v = (x - view.x) * s - (z - view.z) * c;
        /* low stones only before the domes */ k *= 1 - 0.75 * smooth(36, 26, u) * smooth(0, 6, v) * smooth(46, 30, v);
      }
      return k;
    };
    const c = B6(),
      d = B6(),
      e = B6();
    skin = crust(H, CX, CZ, keep, 1.6, sect, c, d, wayDist);
    crust(H, CX, CZ, keep, 3.2, sect, e);
    for (const b of c) solid.push(b.data());
    /* near, middle, far, six sectors each */ for (const b of [...d, ...c, ...e]) rock.push(b.data());
  }
  const rub: number[] = [];
  for (let i = 0; i < A.rub.length; i += 3) {
    const x = A.rub[i],
      z = A.rub[i + 1];
    if (wayDist(x, z) < 1.8) continue;
    rub.push(x, H(x, z) + Math.max(0, skin(x, z)) * 0.9, z, A.rub[i + 2], R() * 6.28);
  }
  const sherds: number[] = [];
  for (let i = 0; i < 420; i++) {
    const [x, , z, s] = at(yardI * 0.6 + R() * (n - yardI * 0.6)),
      w = (R() < 0.5 ? -1 : 1) * (0.9 + R() * R() * 3.4),
      X = x + Math.cos(s) * w,
      Z = z - Math.sin(s) * w;
    sherds.push(X, bed(0, X, Z, w), Z, 0.035 + R() * 0.055, R());
  }
  return {
    thin,
    solid,
    rock,
    sherds: new Float32Array(sherds),
    near: A.b.map((b) => b.data()),
    far: F.b.map((b) => b.data()),
    farthest: Z.b.map((b) => b.data()),
    way: way.data(),
    line,
    stones: new Float32Array(st),
    rubble: new Float32Array(rub),
    yard,
    gate,
    yardI,
    guards: [G(gate + 6, 0.8), G(yardI - 3, -1), G(yardI + 4, 1), G(yardI + up * 0.35, 0.7), G(yardI + up * 0.68, -0.7), G(n - 7, 0.8)],
    relic: [0, 0, 0],
    top: [CX, at(n - 1)[1], CZ],
  };
}
