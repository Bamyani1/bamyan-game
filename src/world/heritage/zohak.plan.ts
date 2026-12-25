/** Shahr-e Zuhak: what stands where. Pure, runs in the worker.
 *  Known: the ten towers and the two walls between them marked `osm`, the path from the information board to the triangular plateau and the outline (OpenStreetMap, ODbL). The order of the works (lower works on the Kalu side, tunnel, row of round rooms, two more lines of wall, citadel) is that of Baker and Allchin 1991; the places of the unmarked towers are read off by eye, good to about 10 m.
 *  Guessed: heights, how far each piece has fallen, the way from the plateau up to the citadel. */
import { clamp, fb, lerp, rng, smooth } from './lib';
export type HF = (x: number, z: number) => number;
/** Heights every 2 m, row = z. road: metres to the nearest road or path of the map, 14 at most. */
export interface Ground {
  x0: number;
  z0: number;
  n: number;
  m: number;
  h: Float32Array;
  road?: Float32Array;
}
export const AREA = { x0: 13820, z0: -712, n: 271, m: 311 },
  MID = { x: 14060, z: -380 };
export const heights =
  (o: Ground): HF =>
  (x, z) => {
    const a = clamp((x - o.x0) / 2, 0, o.n - 1.001),
      b = clamp((z - o.z0) / 2, 0, o.m - 1.001),
      i = a | 0,
      k = b | 0,
      u = a - i,
      v = b - k,
      q = k * o.n + i;
    return (o.h[q] * (1 - u) + o.h[q + 1] * u) * (1 - v) + (o.h[q + o.n] * (1 - u) + o.h[q + o.n + 1] * u) * v;
  };
export const slopeOf = (H: HF, x: number, z: number, e = 3) => Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
/** Rim of the triangular plateau: x, z, height. The 30 m heights round this cliff off, so the plateau is carried out to its mapped edge (OpenStreetMap way 444689309) and falls steeply from there. Only ever adds ground: where the map has the cliff already, nothing changes. */
const RIM = [
  [13938, -441, -62],
  [13923, -468, -66],
  [13926, -494, -69.5],
  [13962, -527, -72],
  [14008, -565, -75.5],
  [14021, -537, -69],
  [14033, -511, -61.5],
  [14046, -480, -58],
  [14000, -455, -58],
];
/** The ground with the plateau in full, and how much was added at each sample. */
export function carve(g: Ground): {
  g: Ground;
  lift: Float32Array;
  /** 1 where loose red earth covers the plateau, 0 some metres beyond */ plate: Float32Array;
} {
  const h = g.h.slice(),
    lift = new Float32Array(h.length),
    n = RIM.length;
  let plate = new Float32Array(h.length);
  for (let k = 0, q = 0; k < g.m; k++)
    for (let i = 0; i < g.n; i++, q++) {
      const x = g.x0 + i * 2,
        z = g.z0 + k * 2;
      if (x < 13890 || x > 14070 || z < -600 || z > -425) continue;
      let inside = false,
        d = 1e9,
        e = 0,
        s = 0,
        w = 0;
      for (let a = 0, b = n - 1; a < n; b = a++) {
        const [ax, az, ay] = RIM[a],
          [bx, bz, by] = RIM[b];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
        const dx = bx - ax,
          dz = bz - az,
          t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
          l = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (l < d) {
          d = l;
          e = lerp(ay, by, t);
        }
        const v = 1 / (1 + (x - ax) ** 2 + (z - az) ** 2);
        s += v * ay;
        w += v;
      }
      const y = inside ? lerp(e, s / w, smooth(0, 25, d)) : e - Math.max(0, d - 1 - fb(x * 0.07, 2, z * 0.07, 2) * 6) * 5;
      if (y > h[q]) {
        lift[q] = y - h[q];
        h[q] = y;
      }
      if (inside || lift[q] > 0.02) plate[q] = 1;
    }
  for (const s of [1, g.n, 1, g.n]) {
    const b = new Float32Array(h.length);
    for (let q = 2 * s; q < b.length - 2 * s; q++) b[q] = (plate[q - 2 * s] + plate[q - s] + plate[q] + plate[q + s] + plate[q + 2 * s]) / 5;
    plate = b;
  }
  return { g: { ...g, h }, lift, plate: plate.map((v) => smooth(0.1, 0.8, v)) };
}
/** sides: 0 round, else a polygon. deco: brick patterns on it. open: angle of the broken side, gone: how much of it is broken. dome: a round room with (what is left of) a dome. */
export interface Tower {
  x: number;
  z: number;
  r: number;
  h: number;
  sides: number;
  deco: boolean;
  open: number;
  gone: number;
  dome: number;
  seed: number;
  osm?: boolean;
  door?: number;
}
/** cren: battlements left; hole: ragged windows. */
export interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  h: number;
  th: number;
  cren: boolean;
  hole: boolean;
  seed: number;
}
/** x, y, z, yaw every 1.5 m */
export interface Way {
  line: Float32Array;
  n: number;
}
export interface Plan {
  towers: Tower[];
  walls: Wall[];
  ways: Way[];
  tunnel: { x: number; z: number; y: number; yaw: number };
  /** metres to the nearest path */ off: HF;
  /** height of a path bed over the ground, q metres off its middle */ bed: (x: number, z: number) => number | null;
}
const DS = 1.5;
/** The mapped path (OpenStreetMap way 828102351). */
const UP = [
  [14173.8, -662.4],
  [14168, -656.3],
  [14155.5, -635.8],
  [14144.5, -625.6],
  [14146.2, -614.9],
  [14157.5, -600],
  [14157.2, -589.3],
  [14159.6, -580.9],
  [14158.5, -570.1],
  [14129.2, -564.8],
  [14129.2, -549.1],
  [14132.3, -541.4],
  [14131.4, -533.6],
  [14135.5, -519.9],
  [14097.8, -499.8],
  [14095.8, -492.8],
  [14104, -485.2],
  [14107.5, -466.1],
  [14111, -437.1],
  [14124.1, -424.3],
  [14136.8, -400.6],
  [14142.6, -364],
  [14126.1, -363.7],
  [14113, -396.5],
  [14092.2, -412.8],
  [14077.2, -421.7],
  [14070.9, -438.5],
  [14063.5, -456.2],
  [14035.2, -466.7],
];
export function plan(H: HF): Plan {
  const R = rng(1557),
    T: Tower[] = [],
    W: Wall[] = [];
  const t = (x: number, z: number, r: number, h: number, o: Partial<Tower> = {}) => {
    const q: Tower = { x, z, r, h, sides: 0, deco: false, open: R() * 6.28, gone: 0.35 + R() * 0.4, dome: 0, seed: R(), ...o };
    T.push(q);
    return q;
  };
  const join = (a: Tower, b: Tower, h: number, o: Partial<Wall> = {}) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.max(1, Math.round(l / 13));
    for (let i = 0; i < n; i++)
      W.push({
        ax: lerp(a.x, b.x, i / n),
        az: lerp(a.z, b.z, i / n),
        bx: lerp(a.x, b.x, (i + 1) / n),
        bz: lerp(a.z, b.z, (i + 1) / n),
        h: h * (0.72 + R() * 0.5),
        th: 1.15,
        cren: false,
        hole: false,
        seed: R() * 40,
        ...o,
      });
  };
  const chain = (l: Tower[], h: number, o?: Partial<Wall>) => l.forEach((q, i) => i && join(l[i - 1], q, h, o));
  // the lower works on the Kalu side: the best kept towers, with bands and lozenges of set-back bricks
  const a1 = t(14148, -411, 3.5, 8.6, { deco: true, gone: 0.12 }),
    a5 = t(14183, -398, 3.3, 6.4, { gone: 0.5 }),
    a6 = t(14186, -379, 3, 5.4),
    a7 = t(14171, -345, 3, 6.6, { sides: 8, deco: true, gone: 0.2 }),
    a9 = t(14133, -379, 2.9, 7.4, { sides: 8, deco: true, gone: 0.1 }),
    a10 = t(14119, -409, 3.1, 7.2, { deco: true, gone: 0.22 }),
    a11 = t(14102, -436, 3.3, 7.8, { sides: 8, deco: true, gone: 0.15 }),
    a3 = t(14165, -391, 2.6, 5, { gone: 0.6 });
  chain([a1, a3, a5, a6, a7], 2.6);
  join(a7, a9, 2.4);
  join(a1, a10, 3);
  join(a10, a11, 2.2);
  // gate works at the east corner of the plateau
  const k12 = t(14060, -467, 2.8, 5.4, { sides: 4, gone: 0.5 }),
    k13 = t(14073, -480, 3, 6.4, { sides: 8, deco: true, gone: 0.3 }),
    q = t(14049, -511, 4.4, 6.2, { gone: 0.55 });
  chain([k12, k13, q], 2.6);
  // the row of round rooms across the plateau, in pairs, with the high wall between them
  const row = (
    [
      [13942.8, -451, 2.9, 0],
      [13952.2, -449.6, 4.7, 0.75],
      [13966.2, -446.9, 4.7, 0.3],
      [13979.8, -444.9, 4.5, 0.15],
      [13996.1, -444.8, 4.7, 0.6],
      [14018.5, -444.4, 4.7, 0.95],
      [14027.1, -439.6, 4.4, 0.35],
      [14039.4, -432.1, 3.8, 0],
    ] as const
  ).map(([x, z, r, d], i) => t(x, z, r, 7.8 + (i % 3) * 0.7, { dome: d, gone: 0.12 + R() * 0.2, osm: true, door: d ? -Math.PI / 2 : undefined }));
  const t17 = t(14060.2, -424.2, 3.2, 8.4, { osm: true, deco: true, sides: 8, gone: 0.2 });
  chain([...row, t17], 7.4, { cren: true, hole: true, th: 1.35 });
  const e1 = { ...t17, x: 14064.6, z: -443 },
    e2 = { ...t17, x: 14057.7, z: -455.2 };
  join(t17, e1, 3.2);
  join(e1, e2, 2.4);
  // eastern edge above the cliff, second and third line, citadel, western edge
  const t18 = t(14069, -411, 2.8, 5.6),
    t19 = t(14086, -388, 2.6, 4.6),
    t20 = t(14100, -371, 3, 5.4, { sides: 4 }),
    t21 = t(14127, -345, 3, 5.8),
    t22 = t(14097, -326, 4.2, 7),
    t23 = t(14052, -303, 4.2, 7.2, { gone: 0.3 }),
    t24 = t(14035, -267, 3, 5);
  chain([t17, t18, t19, t20, t21], 2.7);
  chain([t21, t22, t23, t24], 3.6, { cren: true });
  const t25 = t(14141.5, -284.2, 3.4, 6.4, { osm: true }),
    t26 = t(14131, -272, 3, 5.6),
    t27 = t(14112, -261, 3.6, 6.4),
    t28 = t(14088, -246, 3, 5.8),
    t29 = t(14073, -232, 2.8, 5);
  join(t21, t25, 2.4);
  chain([t25, t26, t27, t28, t29], 3.8);
  const c30 = t(14142, -254, 3.1, 6.4, { gone: 0.3 }),
    c31 = t(14125.5, -249, 3.2, 6.6, { gone: 0.25 }),
    c33 = t(14104, -232, 3, 6),
    c37 = t(14100, -211, 3, 6.6, { gone: 0.3 }),
    c36 = t(14125.5, -218, 3.1, 7, { gone: 0.2 }),
    c34 = t(14150, -229, 3.2, 6.8, { gone: 0.3 });
  chain([c30, c31, c33, c37, c36, c34, c30], 5, { cren: true });
  t(14125.5, -237.7, 3.4, 8, { osm: true, gone: 0.3 });
  const s39 = t(14050, -223, 2.8, 5),
    s38 = t(14035.6, -228.3, 3, 6, { osm: true }),
    s40 = t(14008, -226, 2.8, 5),
    s42 = t(13997, -271, 2.8, 5),
    s45 = t(13981, -335, 2.7, 4.6),
    s46 = t(13934, -404, 3.2, 5.4);
  join(c37, s39, 2.6);
  chain([s39, s38, s40], 2.6);
  chain([s40, s42, s45, s46, row[0]], 2.2);
  join(s42, t24, 2.4);
  // low rooms: on the plateau and inside the citadel (only their outlines are known to be there)
  const rooms = (x: number, z: number, yaw: number, w: number, d: number, n: number, h: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      P = (u: number, v: number) => [x + c * u - s * v, z + s * u + c * v],
      w2 = (u0: number, v0: number, u1: number, v1: number) => {
        const [ax, az] = P(u0, v0),
          [bx, bz] = P(u1, v1);
        W.push({ ax, az, bx, bz, h: h * (0.35 + R() * 0.9), th: 0.8, cren: false, hole: false, seed: R() * 40 });
      };
    for (let i = 0; i < n; i++) {
      const u = (i / n - 0.5) * w,
        e = u + w / n;
      w2(u, -d / 2, e, -d / 2);
      if (R() > 0.25) w2(u, d / 2, e, d / 2);
      w2(u, -d / 2, u, d / 2);
    }
    w2(w / 2, -d / 2, w / 2, d / 2);
  };
  rooms(14022, -528, 0.52, 26, 9, 4, 1.9);
  rooms(13972, -478, -0.7, 26, 6, 4, 1.7);
  rooms(14136, -236, -0.45, 9, 6, 2, 2.6);

  /* ---- paths ---- */
  const seg = (x: number, z: number, w: Wall) => {
    const dx = w.bx - w.ax,
      dz = w.bz - w.az,
      k = clamp(((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz));
    return Math.hypot(w.ax + dx * k - x, w.az + dz * k - z);
  };
  const gates = [
      [14064.5, -417.5],
      [14075, -315],
      [14100, -253.5],
      [14114.5, -240.5],
    ],
    C = 3;
  const find = (a: number[], b: number[]) => {
    const X0 = 13880,
      Z0 = -520,
      w = 100,
      d = 110,
      key = (p: number[]) => Math.round((p[1] - Z0) / C) * w + Math.round((p[0] - X0) / C),
      cost = new Float32Array(w * d).fill(1e9),
      from = new Int32Array(w * d).fill(-1),
      done = new Uint8Array(w * d),
      s = key(a),
      e = key(b);
    cost[s] = 0;
    const open = [s];
    const bad = (x: number, z: number) =>
      gates.some((g) => Math.hypot(g[0] - x, g[1] - z) < 3.5)
        ? 0
        : (W.some((q) => seg(x, z, q) < 2.6) ? 60 : 0) + (T.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 2.6) ? 60 : 0);
    while (open.length) {
      let q = 0;
      for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[q]]) q = i;
      const p = open[q];
      open[q] = open[open.length - 1];
      open.pop();
      if (p === e) break;
      if (done[p]) continue;
      done[p] = 1;
      const i = p % w,
        k = (p / w) | 0,
        x = X0 + i * C,
        z = Z0 + k * C;
      for (const [dx, dz] of [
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
      ]) {
        const I = i + dx,
          K = k + dz;
        if (I < 0 || K < 0 || I >= w || K >= d) continue;
        const r = K * w + I,
          X = X0 + I * C,
          Z = Z0 + K * C,
          len = Math.hypot(dx, dz) * C,
          g = Math.abs(H(X, Z) - H(x, z)) / len,
          v = cost[p] + len * (1 + Math.pow(g / 0.27, 3) * 0.9 + slopeOf(H, X, Z) * 0.8) + bad(X, Z);
        if (v < cost[r]) {
          cost[r] = v;
          from[r] = p;
          open.push(r);
        }
      }
    }
    const o: number[][] = [];
    for (let p = e; p >= 0; p = from[p]) o.push([X0 + (p % w) * C, Z0 + ((p / w) | 0) * C]);
    o.reverse();
    o[0] = a;
    o[o.length - 1] = b;
    return o;
  };
  const lay = (pts: number[][], soft: number, slide = 0): Way => {
    for (let q = 0; q < 2; q++) {
      const r = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i],
          b = pts[i + 1];
        r.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      r.push(pts[pts.length - 1]);
      pts = r;
    }
    const even = (pts: number[][]) => {
      const L: number[] = [pts[0][0], 0, pts[0][1], 0];
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1],
          [bx, bz] = pts[i],
          l = Math.hypot(bx - ax, bz - az);
        let k = DS - acc;
        while (k <= l) {
          L.push(ax + ((bx - ax) * k) / l, 0, az + ((bz - az) * k) / l, 0);
          k += DS;
        }
        acc = l - (k - DS);
      }
      return L;
    };
    let L = even(pts),
      n = L.length / 4;
    for (let q = 0; q < soft; q++)
      for (const o of [0, 2]) {
        let p = L[o];
        for (let i = 1; i < n - 1; i++) {
          const c = L[i * 4 + o];
          L[i * 4 + o] = (p + 2 * c + L[i * 4 + 4 + o]) / 4;
          p = c;
        }
      }
    // map and heights disagree by some metres: slide each point along the slope (`slide` metres at most) to where the ground fits an even climb
    if (slide) {
      const X = new Float32Array(n),
        Z = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        X[i] = L[i * 4];
        Z[i] = L[i * 4 + 2];
      }
      const y = new Float32Array(n);
      for (let q = 0; q < 60; q++) {
        for (let i = 0; i < n; i++) y[i] = H(L[i * 4], L[i * 4 + 2]);
        for (let r = 0; r < 40; r++) {
          let p = y[0];
          for (let i = 1; i < n - 1; i++) {
            const c = y[i];
            y[i] = (p + 2 * c + y[i + 1]) / 4;
            p = c;
          }
        }
        for (let i = 2; i < n - 2; i++) {
          let x = L[i * 4],
            z = L[i * 4 + 2];
          const gx = (H(x + 2, z) - H(x - 2, z)) / 4,
            gz = (H(x, z + 2) - H(x, z - 2)) / 4,
            g2 = gx * gx + gz * gz;
          if (g2 > 0.02) {
            const m = clamp((y[i] - H(x, z)) / g2, -2, 2) * 0.35;
            x += gx * m;
            z += gz * m;
          }
          x = lerp(x, (L[i * 4 - 4] + L[i * 4 + 4]) / 2, 0.3);
          z = lerp(z, (L[i * 4 - 2] + L[i * 4 + 6]) / 2, 0.3);
          const d = Math.hypot(x - X[i], z - Z[i]),
            k = d > slide ? slide / d : 1;
          L[i * 4] = X[i] + (x - X[i]) * k;
          L[i * 4 + 2] = Z[i] + (z - Z[i]) * k;
        }
      }
    }
    L = even(Array.from({ length: n }, (_, i) => [L[i * 4], L[i * 4 + 2]]));
    n = L.length / 4;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2) * 4,
        b = Math.min(n - 1, i + 2) * 4,
        s = (L[i * 4 + 3] = Math.atan2(L[b] - L[a], L[b + 2] - L[a + 2]));
      let y = -1e9;
      for (let k = -2; k <= 2; k++) y = Math.max(y, H(L[i * 4] + Math.cos(s) * k * 0.5, L[i * 4 + 2] - Math.sin(s) * k * 0.5));
      L[i * 4 + 1] = y + 0.05;
    }
    /* at most 1 in 2, and gentler in a hairpin, where the inner side is much steeper than the middle */ const bend = Array.from({ length: n }, (_, i) => {
      const d = L[Math.min(n - 1, i + 2) * 4 + 3] - L[Math.max(0, i - 2) * 4 + 3];
      return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    });
    const fall = (i: number) =>
      Math.hypot(L[i * 4] - L[i * 4 - 4], L[i * 4 + 2] - L[i * 4 - 2]) * lerp(0.5, 0.22, smooth(0.5, 1.8, Math.max(bend[i], bend[i - 1])));
    for (let i = 1; i < n; i++) L[i * 4 + 1] = Math.max(L[i * 4 + 1], L[i * 4 - 3] - fall(i));
    for (let i = n - 2; i >= 0; i--) L[i * 4 + 1] = Math.max(L[i * 4 + 1], L[i * 4 + 5] - fall(i + 1));
    return { line: new Float32Array(L), n };
  };
  const main = lay(UP, 6, 9),
    legs = [[14068, -446], ...gates, [14115, -230]],
    rest: number[][] = [];
  for (let i = 1; i < legs.length; i++) rest.push(...find(legs[i - 1], legs[i]).slice(i > 1 ? 1 : 0));
  const ways = [main, lay(rest, 6)],
    cells = new Map<number, number[]>(),
    ck = (a: number, b: number) => a * 4096 + b;
  ways.forEach((w, q) => {
    for (let i = 0; i < w.n; i++) {
      const a = Math.floor(w.line[i * 4] / 8),
        b = Math.floor(w.line[i * 4 + 2] / 8);
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          const k = ck(a + u, b + v + 200),
            l = cells.get(k);
          if (l) l.push(q * 8192 + i);
          else cells.set(k, [q * 8192 + i]);
        }
    }
  });
  const near = (x: number, z: number) => cells.get(ck(Math.floor(x / 8), Math.floor(z / 8) + 200));
  const off: HF = (x, z) => {
    let d = 9;
    for (const c of near(x, z) ?? []) {
      const L = ways[c >> 13].line,
        i = (c & 8191) * 4;
      d = Math.min(d, Math.hypot(L[i] - x, L[i + 2] - z));
    }
    return d;
  };
  // one height for all paths, so strips that meet have no step: level for 1.1 m, then down to the ground. Where two legs of a hairpin lie side by side each keeps its own height, with a steep bank between them
  const bed = (x: number, z: number) => {
    const l = near(x, z);
    if (!l) return null;
    const g = H(x, z) + 0.02;
    let y = 0,
      s = 0,
      e = 9;
    for (const c of l) {
      const w = ways[c >> 13],
        L = w.line,
        i = c & 8191;
      if (i >= w.n - 1) continue;
      const o = i * 4,
        ux = L[o + 4] - L[o],
        uz = L[o + 6] - L[o + 2],
        k = clamp(((x - L[o]) * ux + (z - L[o + 2]) * uz) / (ux * ux + uz * uz || 1)),
        d = Math.hypot(L[o] + ux * k - x, L[o + 2] + uz * k - z);
      if (d >= 3.6) continue;
      const v = Math.pow(Math.max(0, d - 0.3) + 0.05, -4) * (1 - smooth(2.6, 3.6, d));
      y += lerp(L[o + 1], L[o + 5], k) * v;
      s += v;
      if (d < e) e = d;
    }
    return s > 0 ? Math.max(g, lerp(y / s, g, smooth(1.1, 3.6, e))) : g;
  };
  // nothing stands in the way of the mapped path
  for (const q of T)
    if (!q.osm)
      for (let k = 0; k < 12; k++) {
        const e = 0.6,
          d = off(q.x, q.z),
          want = q.r + 2.2;
        if (d >= want) break;
        const gx = off(q.x + e, q.z) - off(q.x - e, q.z),
          gz = off(q.x, q.z + e) - off(q.x, q.z - e),
          l = Math.hypot(gx, gz) || 1;
        q.x += (gx / l) * Math.min(0.8, want - d);
        q.z += (gz / l) * Math.min(0.8, want - d);
      }
  // where a path goes through a wall, no stump shorter than 5 m stays between its legs
  const W2 = W.flatMap((w) => {
    const l = Math.hypot(w.bx - w.ax, w.bz - w.az),
      m = Math.max(2, Math.ceil(l)),
      open = Array.from({ length: m + 1 }, (_, i) => off(lerp(w.ax, w.bx, i / m), lerp(w.az, w.bz, i / m)) < 2.4);
    if (!open.includes(true)) return [w];
    const out: Wall[] = [];
    for (let i = 0; i <= m; i++) {
      if (open[i]) continue;
      let j = i;
      while (j < m && !open[j + 1]) j++;
      if (((j - i) * l) / m >= 5)
        out.push({ ...w, ax: lerp(w.ax, w.bx, i / m), az: lerp(w.az, w.bz, i / m), bx: lerp(w.ax, w.bx, j / m), bz: lerp(w.az, w.bz, j / m) });
      i = j;
    }
    return out;
  });
  let ti = 0,
    tb = 1e9;
  for (let i = 0; i < main.n; i++) {
    const d = Math.hypot(main.line[i * 4] - 14108, main.line[i * 4 + 2] + 400.5);
    if (d < tb) {
      tb = d;
      ti = i;
    }
  }
  const L = main.line,
    o = ti * 4;
  return { towers: T, walls: W2, ways, tunnel: { x: L[o], y: L[o + 1], z: L[o + 2], yaw: L[o + 3] }, off, bed };
}
