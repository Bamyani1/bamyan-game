/** Heavy geometry, off the main thread. Each job returns plain buffers in world space. */
import { listed, type Faces } from '../pieces';
import { kakrak, type KakrakIn } from './kakrak.shape';
import { zohak, type ZohakIn } from './zohak.shape';
import {
  Buf,
  buffers,
  clamp,
  fb,
  Field,
  lerp,
  n3,
  pack,
  Path,
  smooth,
  toLocal,
  toWorld,
  type FieldData,
  type Frame,
  type MeshData,
  type PathData,
} from './lib';
import { openDist, radius, rough, type Cave } from './caves';
import { grad, nets, range, nicheBig, nicheSmall, relief, statue, voidBig, voidSmall, type Sdf } from './sdf';
import { BIG, cell, inZone, SMALL, smoke, T as DOOR, WALK, walkCell, zone, type Cell } from './cells';
import { DIG, GAL, HW, LAMPS, PLAT, pads, pieces } from './route';
import { citadel, type CitadelIn } from './citadel';
import { bazaar, type RuinJob } from './ruin';
export interface Init {
  path: PathData;
  field: FieldData;
  caves: Cave[];
  big: Frame;
  small: Frame;
}
export const CW = 40;
let S: Init, path: Path, F: Field;
/** Point on the face. */
const face = (u: number, h: number): [number, number, number] => {
  const [x, z] = path.at(u, F.at(u, h));
  return [x, path.a('foot', u) + h, z];
};
const near = (f: Frame, x: number, y: number, z: number) => toLocal(f, x, y, z);

interface FaceOpt {
  u0: number;
  u1: number;
  du: number;
  rows: (H: number) => number[];
  lod: number;
  col?: boolean;
}
function faceMesh(o: FaceOpt): MeshData {
  const n = Math.max(1, Math.round((o.u1 - o.u0) / o.du));
  let Hm = 0;
  for (let i = 0; i <= n; i++) Hm = Math.max(Hm, path.a('H', lerp(o.u0, o.u1, i / n)));
  const rows = o.rows(Hm),
    m = rows.length;
  const b = new Buf();
  const cut: number[] = [];
  const e = Math.max(0.25, o.du * 0.5);
  const caves = S.caves.filter((c) => c.u + c.w > o.u0 - 1 && c.u - c.w < o.u1 + 1 && (o.lod < 2 || c.seat) && (!o.col || c.room !== undefined));
  const nb = Math.abs((o.u0 + o.u1) / 2 - S.big.u) < 36 + (o.u1 - o.u0) / 2,
    ns = Math.abs((o.u0 + o.u1) / 2 - S.small.u) < 18 + (o.u1 - o.u0) / 2;
  const dist = (u: number, h: number, x: number, y: number, z: number) => {
    let d = 9;
    for (const c of caves) if (Math.abs(u - c.u) < c.w + 1.5 && h > c.h - 2 && h < c.h + c.H + 2) d = Math.min(d, openDist(c, u, h));
    if (nb && Math.abs(u - S.big.u) < 34 && h < 63) {
      const l = near(S.big, x, y, z);
      d = Math.min(d, (o.lod < 2 ? voidBig : nicheBig)(l[0], l[1], l[2]));
    }
    if (ns && Math.abs(u - S.small.u) < 16 && h < 44) {
      const l = near(S.small, x, y, z);
      d = Math.min(d, voidSmall(l[0], l[1], l[2]));
    }
    return d;
  };
  const D = (u: number, h: number) => (o.lod < 2 ? F.at(u, h) : (F.at(u - e, h) + F.at(u + e, h) + F.at(u, h - e) + F.at(u, h + e)) / 4);
  const put = (u: number, h: number, back = 0) => {
    const d = D(u, h) - back,
      [x, z] = path.at(u, d),
      y = path.a('foot', u) + h;
    const gu = (F.at(u + e, h) - F.at(u - e, h)) / (2 * e),
      gh = (F.at(u, h + e) - F.at(u, h - e)) / (2 * e),
      nx = path.a('nx', u),
      nz = path.a('nz', u);
    const l = 1 / Math.sqrt(1 + gu * gu + gh * gh);
    return b.v(x, y, z, (nx - nz * gu) * l, -gh * l, (nz + nx * gu) * l, u, h, 0, 1, 0, o.lod < 2 ? 0 : 1);
  };
  for (let i = 0; i <= n; i++) {
    const u = lerp(o.u0, o.u1, i / n),
      H = path.a('H', u);
    for (let j = 0; j < m; j++) {
      const h = Math.min(rows[j], H),
        q = put(u, h);
      cut.push(dist(u, h, b.p[q * 3], b.p[q * 3 + 1], b.p[q * 3 + 2]));
    }
  }
  const edge = (p: number, q: number) => {
    const t = cut[p] / (cut[p] - cut[q]);
    const v = put(lerp(b.t[p * 2], b.t[q * 2], t), lerp(b.t[p * 2 + 1], b.t[q * 2 + 1], t));
    cut[v] = 0;
    return v;
  };
  const tri = (p: number, q: number, r: number) => {
    const c = (cut[p] < 0 ? 1 : 0) + (cut[q] < 0 ? 1 : 0) + (cut[r] < 0 ? 1 : 0);
    if (c === 3) return;
    if (c === 0) return b.tri(p, q, r);
    while (!(c === 1 ? cut[p] < 0 : cut[p] >= 0)) [p, q, r] = [q, r, p];
    const x = edge(p, q),
      y = edge(p, r);
    if (c === 1) {
      b.tri(x, q, r);
      b.tri(x, r, y);
    } else b.tri(p, x, y);
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m - 1; j++) {
      const p = i * m + j,
        q = p + m;
      if (b.t[p * 2 + 1] === b.t[p * 2 + 3] && b.t[q * 2 + 1] === b.t[q * 2 + 3]) continue;
      if ((i + j) & 1) {
        tri(p, q, q + 1);
        tri(p, q + 1, p + 1);
      } else {
        tri(p, q, p + 1);
        tri(q, q + 1, p + 1);
      }
    }
  if (!o.col)
    for (const i of [0, n]) {
      const s = b.count;
      for (let j = 0; j < m; j++) put(b.t[(i * m + j) * 2], b.t[(i * m + j) * 2 + 1], o.du * 1.1 + 0.4);
      for (let j = 0; j < m - 1; j++) {
        const p = i * m + j;
        if (cut[p] < 0 || cut[p + 1] < 0) continue;
        if (i) b.quad(p, s + j, s + j + 1, p + 1);
        else b.quad(s + j, p, p + 1, s + j + 1);
      }
    }
  if (!o.col) for (const c of caves) if (c.room === undefined && c.u >= o.u0 && c.u < o.u1) loft(b, c, c.seat ? 44 : o.lod === 0 ? 26 : 16);
  return b.data();
}
/** The upright faces of the rock that somebody on the ground can walk against, see world/faces.ts: the solid of the cliff is coarser and up to half a metre away from them. */
function foot({ pos, uv, idx }: MeshData): Faces {
  const by = new Map<string, number[]>();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
      u = uv[idx[t] * 2],
      h = Math.min(pos[a + 1], pos[b + 1], pos[c + 1]) - path.a('foot', u);
    if (h < -1 || h > path.a('talus', u) + 2.2) continue;
    const ux = pos[b] - pos[a],
      uy = pos[b + 1] - pos[a + 1],
      uz = pos[b + 2] - pos[a + 2],
      vx = pos[c] - pos[a],
      vy = pos[c + 1] - pos[a + 1],
      vz = pos[c + 2] - pos[a + 2],
      ny = uz * vx - ux * vz;
    if (Math.abs(ny) > 0.7 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) continue;
    const k = `${Math.floor(pos[a] / 6)},${Math.floor(pos[a + 2] / 6)}`;
    let w = by.get(k);
    if (!w) by.set(k, (w = []));
    for (const i of [a, b, c]) w.push(pos[i], pos[i + 1], pos[i + 2]);
  }
  return listed([...by.values()].map((w) => [0, w]));
}
interface Ring {
  d: number;
  a: number;
  lo: number;
  hi: number;
  e: number;
}
/** Tunnel and chamber behind an opening: rings from the face inwards, closed at the back. */
function loft(b: Buf, c: Cave, n: number, rings?: Ring[], back = true) {
  const cy = c.H / 2,
    a = c.w / 2,
    k = c.big,
    foot = path.a('foot', c.u);
  const R: Ring[] =
    rings ??
    (c.seat
      ? [
          { d: 0, a, lo: cy, hi: cy, e: c.e },
          { d: c.dep * 0.4, a: a * 0.97, lo: cy, hi: cy * 0.98, e: c.e },
          { d: c.dep * 0.8, a: a * 0.9, lo: cy * 0.99, hi: cy * 0.93, e: c.e },
          { d: c.dep, a: a * 0.74, lo: cy * 0.9, hi: cy * 0.8, e: c.e },
          { d: c.dep * 1.02, a: a * 0.5, lo: cy * 0.62, hi: cy * 0.56, e: 2 },
          { d: c.dep * 0.98, a: a * 0.25, lo: cy * 0.32, hi: cy * 0.28, e: 2 },
        ]
      : c.rec
        ? [
            { d: 0, a, lo: cy, hi: cy, e: 7 },
            { d: c.dep * 0.6, a: a * 0.98, lo: cy, hi: cy * 0.98, e: 7 },
            { d: c.dep, a: a * 0.95, lo: cy, hi: cy * 0.94, e: 7 },
            { d: c.dep + 0.04, a: Math.min(0.75, a * 0.3), lo: cy, hi: cy * 0.42, e: 5 },
            { d: c.dep + 0.9, a: Math.min(0.75, a * 0.3), lo: cy, hi: cy * 0.42, e: 5 },
            { d: c.dep + 2.6, a: a * 0.6, lo: cy * 1.02, hi: cy, e: 3 },
          ]
        : [
            { d: 0, a, lo: cy, hi: cy, e: c.e },
            { d: c.dep * 0.5, a: a * 0.96, lo: cy, hi: cy * 0.97, e: c.e },
            { d: c.dep, a: a * 0.95, lo: cy, hi: cy * 0.96, e: c.e },
            { d: c.dep * 1.25, a: a * k, lo: cy * 1.05, hi: cy * 1.15, e: 3 },
            { d: c.dep + 1.6, a: a * k * 1.05, lo: cy * 1.05, hi: cy * 1.25, e: 3 },
            { d: c.dep + 1.6 + a, a: a * k * 0.9, lo: cy, hi: cy, e: 3 },
          ]);
  let Dc = 1e9;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.2831853,
      r = radius(Math.cos(t), Math.sin(t), a, cy, c.e, c.s, rough(c));
    Dc = Math.min(Dc, F.at(c.u + Math.cos(t) * r, c.h + cy + Math.sin(t) * r));
  }
  const s = b.count,
    st = b.i.length;
  const all = [{ ...R[0], d: -1 }, ...R]; // the first ring is a flange behind the face that seals small cracks
  all.forEach((g, j) => {
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * 6.2831853,
        co = Math.cos(t),
        si = Math.sin(t);
      let r = radius(co, si, g.a, si < 0 ? g.lo : g.hi, g.e, c.s, rough(c));
      if (j === 0) r += 0.22;
      const x = co * r,
        y = cy + si * r,
        u = c.u + x,
        h = c.h + y,
        dv = F.at(u, h);
      const w = smooth(0, 1.2, g.d);
      let o = j === 0 ? dv - 0.25 : lerp(dv + (j === 1 ? 0.03 : 0), Dc, w) - g.d;
      if (j > 1) o += fb(u * 0.9, h * 0.9, g.d, 2) * (c.room === undefined ? 0.3 : 0.12);
      if (c.seat && j >= 4) o += seat(x / a, y / c.H) * (0.6 + n3(u, h, 3) * 0.9);
      const [X, Z] = path.at(u, o);
      const sky = c.seat
        ? Math.max(0.2, 1 - 0.19 * j)
        : c.rec && j < 5
          ? [1, 1, 0.8, 0.55, 0.4][j]
          : c.room === undefined
            ? 0.07 + 0.93 * Math.exp(-g.d / 3.3)
            : Math.exp(-g.d / 3);
      const soot = (1 - c.soot * (c.room === undefined ? 0.7 : 0.5) * smooth(0.2, 1.4, g.d + (si > 0 ? 0.5 : 0)) * (si > -0.3 ? 1 : 0.35)) * 0.5;
      b.v(
        X,
        foot + lerp(path.a('foot', u) - foot, 0, w) + h,
        Z,
        0,
        0,
        0,
        u,
        h,
        1,
        Math.min(c.seat ? 0.97 : 1, sky * (0.55 + 0.45 * (1 - Math.max(0, si))) + 0.02),
        c.room !== undefined && WALK[c.room % WALK.length].use === 'home' ? 0.62 * smooth(1.8, 3.4, g.d) : 0,
        c.seat ? 0.5 - 0.06 * smooth(2, 4, j) : soot,
      );
    }
  });
  for (let j = 0; j < all.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const p = s + j * n + i,
        q = s + j * n + ((i + 1) % n);
      b.quad(p, q, q + n, p + n);
    }
  if (back) {
    const l = s + (all.length - 1) * n;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i < n; i++) {
      x += b.p[(l + i) * 3];
      y += b.p[(l + i) * 3 + 1];
      z += b.p[(l + i) * 3 + 2];
    }
    const q = b.v(x / n, y / n, z / n, 0, 0, 0, c.u, c.h + cy, 1, b.k[l * 4 + 1] / 255, 0, b.k[l * 4 + 3] / 255);
    for (let i = 0; i < n; i++) b.tri(l + i, l + ((i + 1) % n), q);
  }
  b.smooth(s, st);
}
/** Worn seated figure, as a bulge on the back wall. */
const seat = (x: number, y: number) =>
  Math.max(
    smooth(1.0, 0.55, Math.hypot(x / 0.8, (y - 0.2) / 0.16)),
    smooth(1, 0.6, Math.hypot(x / 0.42, (y - 0.42) / 0.24)),
    smooth(1, 0.6, Math.hypot(x / 0.2, (y - 0.73) / 0.11)),
  );

/** Walk-in caves at the foot: an arched recess with a door, then a room cut after one of the real plans. Floor is the ground itself. */
const mouths = (): MeshData => {
  const b = new Buf();
  for (const c of S.caves)
    if (c.room !== undefined) {
      const cy = c.H / 2,
        a = c.w / 2,
        da = 0.82,
        dh = 2.75 - cy;
      loft(
        b,
        c,
        48,
        [
          { d: 0, a, lo: cy, hi: cy, e: c.e },
          { d: 0.9, a: a * 0.93, lo: cy, hi: cy * 0.95, e: c.e },
          { d: 1.05, a: a * 0.9, lo: cy, hi: cy * 0.92, e: c.e },
          { d: 1.07, a: da + 0.16, lo: cy, hi: dh + 0.14, e: 5 },
          { d: 1.12, a: da, lo: cy, hi: dh, e: 6 },
          { d: 1.3, a: da + 0.07, lo: cy, hi: dh + 0.06, e: 6 },
          { d: DOOR - 0.42, a: da + 0.07, lo: cy, hi: dh + 0.06, e: 6 },
        ],
        false,
      );
    }
  return b.data();
};
/** Frame of a walk-in cave: its door is at x 0, z 0 is the face. */
const walkFrame = (c: Cave): Frame => {
  const n = 48;
  let Dc = 1e9;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.2831853,
      r = radius(Math.cos(t), Math.sin(t), c.w / 2, c.H / 2, c.e, c.s, rough(c));
    Dc = Math.min(Dc, F.at(c.u + Math.cos(t) * r, c.h + c.H / 2 + Math.sin(t) * r));
  }
  const [ox, oz] = path.at(c.u, Dc),
    nx = path.a('nx', c.u),
    nz = path.a('nz', c.u);
  return { ox, oz, tx: nz, tz: -nx, nx, nz, y0: path.a('foot', c.u) + c.h + 0.45, u: c.u };
};
interface CellJob {
  at: 'big' | 'small' | 'walk';
  i: number;
  h: number;
  col?: boolean;
}
/** One room at fine detail. uv holds the place on the plan, so the shader can paint the ceiling. */
function cellMesh(j: CellJob): MeshData {
  const cv = j.at === 'walk' ? S.caves.find((c) => c.room === j.i)! : null,
    fr = cv ? walkFrame(cv) : j.at === 'big' ? S.big : S.small,
    c: Cell = cv ? walkCell(j.i) : (j.at === 'big' ? BIG : SMALL)[j.i],
    sdf: Sdf = (x, y, z) => cell(c, x, y, z, j.col);
  const [lo, hi] = zone(c),
    h = j.h;
  const N = nets(
      sdf,
      h,
      lo.map((v) => Math.floor(v / h)),
      hi.map((v) => Math.floor(v / h)),
    ),
    P = N.pos,
    b = new Buf();
  const whole: Sdf = cv ? sdf : j.at === 'big' ? voidBig : voidSmall;
  const vis =
    cv || j.col
      ? null
      : light(
          whole,
          fr,
          lo.map((v, k) => (k === 1 ? -1 : v - 5)),
          hi.map((v, k) => (k === 1 ? 6 : v + 5)),
          [],
        );
  const lived = cv && WALK[j.i % WALK.length].use === 'home';
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i],
      y = P[i + 1],
      z = P[i + 2],
      w = toWorld(fr, x, y, z);
    if (j.col) {
      b.v(w[0], w[1], w[2], 0, 1, 0);
      continue;
    }
    const g = grad(sdf, x, y, z, 0.05),
      nx = -g[0],
      ny = -g[1],
      nz = -g[2];
    let ao = 0;
    for (const t of [0.12, 0.35, 0.8, 1.6]) ao += clamp(-sdf(x + nx * t, y + ny * t, z + nz * t) / t);
    ao /= 4;
    let s: number,
      l = 0;
    if (vis) s = look(vis, x + nx * 0.6, y + ny * 0.6, z + nz * 0.6)[0] * 1.9 + 0.15;
    else {
      const dx = -x,
        dy = 1.2 - y,
        dz = DOOR - z,
        q = Math.hypot(dx, dy, dz);
      s = 0.2 + (3.6 * (0.25 + 0.75 * clamp((nx * dx + ny * dy + nz * dz) / q))) / (1 + q * q * 0.55);
      if (lived) l = 0.62 * (0.4 + 0.6 * ao);
    }
    const black = smoke(c, x, y, z),
      plaster = smooth(0.02, 0.1, fb(x * 0.9 + 4, y * 0.9, z * 0.9 + j.i * 7, 3));
    const tone = clamp((0.56 + 0.12 * plaster) * (1 - black) + 0.1 * black);
    b.v(
      w[0],
      w[1],
      w[2],
      fr.tx * nx - fr.nx * nz,
      ny,
      fr.tz * nx - fr.nz * nz,
      (c.paint ? 6000 : 5000) + x - c.x,
      z - c.z,
      1,
      Math.min(0.97, s * (0.3 + 0.7 * ao)),
      l,
      tone,
    );
  }
  b.i = Array.from(N.idx);
  return b.data();
}
/* ---- light that reaches the hollow spaces ---- */
const VH = 0.9,
  DIRS: number[][] = [];
for (let i = 0; i < 28; i++) {
  const y = 1 - (2 * i + 1) / 28,
    r = Math.sqrt(1 - y * y),
    a = i * 2.39996;
  DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]);
}
interface Vis {
  lo: number[];
  n: number[];
  sky: Float32Array;
  lamp: Float32Array;
  air: Uint8Array;
}
function light(sdf: Sdf, fr: Frame, lo: number[], hi: number[], lamps: number[][]): Vis {
  const n = [0, 1, 2].map((c) => Math.ceil((hi[c] - lo[c]) / VH)),
    N = n[0] * n[1] * n[2],
    air = new Uint8Array(N),
    sky = new Float32Array(N),
    lamp = new Float32Array(N);
  const zf = new Float32Array(n[0] * n[1]);
  for (let j = 0; j < n[1]; j++)
    for (let i = 0; i < n[0]; i++) {
      const x = lo[0] + (i + 0.5) * VH,
        y = lo[1] + (j + 0.5) * VH;
      zf[j * n[0] + i] = -F.at(fr.u + x, y);
    }
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) air[(k * n[1] + j) * n[0] + i] = sdf(lo[0] + (i + 0.5) * VH, lo[1] + (j + 0.5) * VH, lo[2] + (k + 0.5) * VH) < 0.3 ? 1 : 0;
  const cells: number[] = [];
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) {
        const o = (k * n[1] + j) * n[0] + i;
        if (!air[o]) continue;
        if (lo[2] + (k + 0.5) * VH < zf[j * n[0] + i]) {
          sky[o] = 1;
          continue;
        }
        cells.push(o);
        let s = 0;
        for (const d of DIRS) {
          if (d[2] > 0.2) continue;
          let x = i + 0.5,
            y = j + 0.5,
            z = k + 0.5;
          for (let t = 0; t < 50; t++) {
            x += d[0];
            y += d[1];
            z += d[2];
            if (y < 0) break;
            if (z < 0) {
              s++;
              break;
            }
            const a = x | 0,
              q = y | 0;
            if (x < 0 || a >= n[0] || q >= n[1] || z >= n[2]) break;
            if (lo[2] + z * VH < zf[q * n[0] + a]) {
              s++;
              break;
            }
            if (!air[((z | 0) * n[1] + q) * n[0] + a]) break;
          }
        }
        sky[o] = Math.min(1, s / 10);
        let L = 0;
        for (const p of lamps) {
          const a = (p[0] - lo[0]) / VH - i - 0.5,
            q = (p[1] - lo[1]) / VH - j - 0.5,
            c = (p[2] - lo[2]) / VH - k - 0.5,
            r = Math.hypot(a, q, c);
          if (r > 15) continue;
          const m = Math.ceil(r);
          let ok = true;
          for (let t = 1; t < m - 1 && ok; t++)
            ok = !!air[(((k + 0.5 + (c * t) / m) | 0) * n[1] + ((j + 0.5 + (q * t) / m) | 0)) * n[0] + ((i + 0.5 + (a * t) / m) | 0)];
          if (ok) L += 1 / (1 + r * r * 0.16);
        }
        lamp[o] = Math.min(1, L);
      }
  const off = [1, -1, n[0], -n[0], n[0] * n[1], -n[0] * n[1]];
  for (const [f, keep, it] of [
    [sky, 0.86, 10],
    [lamp, 0.8, 5],
  ] as [Float32Array, number, number][])
    for (let q = 0; q < it; q++)
      for (const o of cells) {
        let s = 0,
          c = 0;
        for (const d of off) {
          const p = o + d;
          if (p >= 0 && p < N && air[p]) {
            s += f[p];
            c++;
          }
        }
        if (c) f[o] = Math.max(f[o], (s / c) * keep);
      }
  return { lo, n, sky, lamp, air };
}
function look(v: Vis, x: number, y: number, z: number): [number, number] {
  const a = (x - v.lo[0]) / VH - 0.5,
    b = (y - v.lo[1]) / VH - 0.5,
    c = (z - v.lo[2]) / VH - 0.5,
    i = Math.floor(a),
    j = Math.floor(b),
    k = Math.floor(c);
  let s = 0,
    l = 0,
    w = 1e-4;
  for (let q = 0; q < 8; q++) {
    const p = i + (q & 1),
      r = j + ((q >> 1) & 1),
      t = k + (q >> 2);
    if (p < 0 || r < 0 || t < 0 || p >= v.n[0] || r >= v.n[1] || t >= v.n[2]) continue;
    const o = (t * v.n[1] + r) * v.n[0] + p;
    if (!v.air[o]) continue;
    const e = (1 - Math.abs(a - p)) * (1 - Math.abs(b - r)) * (1 - Math.abs(c - t));
    s += v.sky[o] * e;
    l += v.lamp[o] * e;
    w += e;
  }
  return [s / w, l / w];
}

interface VoidJob {
  which: 'big' | 'small';
  h: number;
  lo: number[];
  hi: number[];
  col?: boolean;
  far?: boolean;
}
function voidMesh(j: VoidJob): MeshData {
  range(j.lo[1], j.hi[1]);
  const fr = j.which === 'big' ? S.big : S.small,
    sdf: Sdf = j.which === 'big' ? (j.far ? nicheBig : voidBig) : voidSmall;
  const h = j.h;
  const i0 = j.lo.map((v) => Math.floor(v / h)),
    i1 = j.hi.map((v) => Math.floor(v / h));
  const N = nets(sdf, h, i0, i1),
    P = N.pos,
    n = P.length / 3;
  const keep = new Float32Array(n);
  let U = fr.u;
  for (let i = 0; i < n; i++) {
    const [x, , z] = toWorld(fr, P[i * 3], 0, P[i * 3 + 2]);
    if (P[i * 3 + 2] > 6) {
      keep[i] = 1;
      continue;
    }
    const [u, o] = path.proj(x, z, clamp(fr.u + P[i * 3], 0, path.U));
    U = u;
    keep[i] = F.at(U, P[i * 3 + 1] + fr.y0 - path.a('foot', U)) - o + 0.05;
  }
  const idx: number[] = [],
    pos = Array.from(P);
  const cutE = (a: number, b: number) => {
    const t = keep[a] / (keep[a] - keep[b]);
    for (let c = 0; c < 3; c++) pos.push(lerp(P[a * 3 + c], P[b * 3 + c], t));
    return pos.length / 3 - 1;
  };
  const list = j.which === 'big' ? BIG : SMALL;
  for (let i = 0; i < N.idx.length; i += 3) {
    let a = N.idx[i],
      b = N.idx[i + 1],
      c = N.idx[i + 2];
    if (!j.col && !j.far && P[a * 3 + 1] < 8 && list.some((q) => [a, b, c].every((v) => inZone(q, P[v * 3], P[v * 3 + 1], P[v * 3 + 2], 0.12)))) continue;
    if (j.col) {
      const x = P[a * 3],
        y = P[a * 3 + 1],
        z = P[a * 3 + 2];
      if (y > 6.5 && y < PLAT.y - 0.5 && Math.abs(x) < 12.6 && z < 14.8) {
        if (!(y > GAL - 0.5 && y < GAL + 3.5 && (z > 12 || x < -8))) continue; /* the gallery keeps its walls, also towards the niche */
      }
    }
    const m = (keep[a] < 0 ? 1 : 0) + (keep[b] < 0 ? 1 : 0) + (keep[c] < 0 ? 1 : 0);
    if (m === 3) continue;
    if (m === 0) {
      idx.push(a, b, c);
      continue;
    }
    while (!(m === 1 ? keep[a] < 0 : keep[a] >= 0)) [a, b, c] = [b, c, a];
    const p = cutE(a, b),
      q = cutE(a, c);
    if (m === 1) idx.push(p, b, c, p, c, q);
    else idx.push(a, p, q);
  }
  const map = new Int32Array(pos.length / 3).fill(-1);
  const b = new Buf();
  const vis = j.col
    ? null
    : j.which === 'big'
      ? light(
          sdf,
          fr,
          j.lo.map((v, c) => (c === 1 ? Math.max(-1, v - 3) : c === 2 ? -4 : v - 3)),
          j.hi.map((v, c) => v + 3),
          LAMPS,
        )
      : light(sdf, fr, j.lo, j.hi, []);
  for (const q of idx)
    if (map[q] < 0) {
      const x = pos[q * 3],
        y = pos[q * 3 + 1],
        z = pos[q * 3 + 2],
        w = toWorld(fr, x, y, z);
      if (j.col) {
        map[q] = b.v(w[0], w[1], w[2], 0, 1, 0);
        continue;
      }
      const g = grad(sdf, x, y, z, j.far ? 0.4 : 0.16),
        nx = -g[0],
        ny = -g[1],
        nz = -g[2];
      let [s, l] = look(vis!, x + nx * 0.7, y + ny * 0.7, z + nz * 0.7);
      let ao = 0;
      for (const t of [0.35, 0.9, 1.9]) ao += clamp(-sdf(x + nx * t, y + ny * t, z + nz * t) / t);
      s *= 0.35 + 0.65 * (ao / 3);
      let tone = 0.5;
      const big = j.which === 'big',
        k = big ? 1 : 0.69,
        B = big ? 15 : 11;
      if (z > B - 6 && y < 56 * k && Math.abs(x) < 9 * k) {
        const r = relief(x, y, k);
        tone += 0.2 * smooth(0.2, 0.9, r) * smooth(0.6 * k, 1.6 * k, z - B + 5.4);
      }
      for (const c of j.which === 'big' ? BIG : SMALL) if (y < 7 && inZone(c, x, y, z, -0.4)) tone -= 0.36 * smoke(c, x, y, z);
      if (big && Math.hypot(x - DIG.x, z - DIG.z) < 4.5 && y > DIG.y - 1) tone = 0.5 + 0.35 * smooth(1.2, 0.1, y - DIG.y);
      if (big && y > 2 && (x > 13 || z > 15 || x < -11.5) && tone === 0.5) tone = 0.74 - 0.08 * smooth(0.2, 0.8, -ny);
      map[q] = b.v(
        w[0],
        w[1],
        w[2],
        g[0] === 0 && g[1] === 0 ? 0 : -(fr.tx * g[0] - fr.nx * g[2]),
        ny,
        -(fr.tz * g[0] - fr.nz * g[2]),
        fr.u + x,
        y,
        1,
        s,
        l,
        tone,
      );
    }
  b.i = idx.map((q) => map[q]);
  if (j.which === 'big' && !j.col && !j.far) treads(b, vis!, j.lo[1], j.hi[1]);
  return b.data();
}
/** Rock-cut steps and floors, worn in the middle. */
function treads(b: Buf, vis: Vis, y0: number, y1: number) {
  const f = S.big;
  const put = (x: number, y: number, z: number, n: number[], o = 0.9) => {
    const w = toWorld(f, x, y, z),
      [s, l] = look(vis, x, y + 0.75, z);
    return b.v(
      w[0],
      w[1],
      w[2],
      f.tx * n[0] - f.nx * n[2],
      n[1],
      f.tz * n[0] - f.nz * n[2],
      f.u + x,
      y,
      1,
      Math.max(s, 0.34) * o,
      Math.max(l, 0.3) * Math.min(1, o + 0.1),
      0.95,
    );
  }; // pale worn plaster, never quite dark: the climb must be readable
  const slab = (xa: number, xb: number, za: number, zb: number, y: number) => {
    const nx = Math.max(1, Math.round((xb - xa) / 0.4)),
      nz = Math.max(1, Math.round((zb - za) / 0.4)),
      s = b.count;
    for (let i = 0; i <= nx; i++)
      for (let k = 0; k <= nz; k++) {
        const x = lerp(xa, xb, i / nx),
          z = lerp(za, zb, k / nz);
        put(x, y + fb(x * 1.7, y, z * 1.7, 2) * 0.05, z, [0, 1, 0]);
      }
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const p = s + i * (nz + 1) + k,
          q = p + nz + 1;
        b.quad(p, q, q + 1, p + 1);
      }
  };
  const has = (y: number) => y >= y0 && y < y1;
  for (const p of pads) if (has(p.y) && p.y > 0.1) slab(p.x - 1.45, p.x + 1.45, p.z - 1.45, p.z + 1.45, p.y);
  for (const p of pieces) {
    const al = p.x0 !== p.x1,
      A = al ? p.x0 : p.z0,
      B = al ? p.x1 : p.z1,
      dir = Math.sign(B - A),
      o = al ? p.z0 : p.x0,
      w = HW + 0.25;
    if (!has(p.y0)) continue;
    if (p.y0 === p.y1) {
      if (al) slab(Math.min(A, B), Math.max(A, B), o - w, o + w, p.y0);
      else slab(o - w, o + w, Math.min(A, B), Math.max(A, B), p.y0);
      continue;
    }
    const n = Math.round((p.y1 - p.y0) / 0.175),
      r = (p.y1 - p.y0) / n,
      run = Math.abs(B - A) / n;
    let prev = p.y0;
    for (let i = 0; i <= n; i++) {
      const y = i === n ? p.y1 : p.y0 + (i + 0.5) * r,
        a = A + dir * run * i,
        e = i === n ? a : a + dir * run,
        M = 6,
        s = b.count;
      const at = (v: number, c: number, yy: number, nn: number[], o: number) => (al ? put(v, yy, c, nn, o) : put(c, yy, v, nn, o));
      const rn = al ? [-dir, 0.15, 0] : [0, 0.15, -dir];
      for (let k = 0; k <= M; k++) {
        const c = o + lerp(-w, w, k / M),
          g = Math.max(0, 1 - Math.abs(c - o) / w),
          wear = g * 0.035 + (n3(c * 3, i, y) - 0.5) * 0.03,
          no = a - dir * ((n3(c * 2.3, i * 3, 1) - 0.5) * 0.05 - g * 0.02);
        at(no, c, prev - 0.05, rn, 0.2);
        at(no, c, y - wear, rn, 0.55);
        at(no, c, y - wear, [0, 1, 0], 1);
        at(e + dir * 0.06, c, y - wear * 0.6, [0, 1, 0], 0.5);
      }
      const fl = al ? dir > 0 : dir < 0;
      /* x east, z into the rock is a left-handed frame: this order turns treads up and risers towards who climbs */ for (let k = 0; k < M; k++) {
        const q = s + k * 4;
        if (fl) {
          b.quad(q, q + 1, q + 5, q + 4);
          if (i < n) b.quad(q + 2, q + 3, q + 7, q + 6);
        } else {
          b.quad(q, q + 4, q + 5, q + 1);
          if (i < n) b.quad(q + 2, q + 6, q + 7, q + 3);
        }
      }
      prev = y;
    }
  }
  if (has(DIG.y)) slab(DIG.x - 3.4, DIG.x + 3.4, DIG.z - 3.4, DIG.z + 3.4, DIG.y);
  if (has(PLAT.y)) slab(-PLAT.hw - 0.4, PLAT.hw + 0.4, PLAT.z0 + 0.25, PLAT.z1 + 0.4, PLAT.y);
}
function figure(h: number, lo: number[], hi: number[]): MeshData {
  const f: Frame = { ...S.big };
  const N = nets(
    statue,
    h,
    lo.map((v) => Math.floor(v / h)),
    hi.map((v) => Math.floor(v / h)),
  );
  const b = new Buf();
  for (let i = 0; i < N.pos.length; i += 3) {
    const x = N.pos[i],
      y = N.pos[i + 1],
      z = N.pos[i + 2],
      g = grad(statue, x, y, z, h * 0.35),
      w = toWorld(f, x, y, 9.3 - z);
    b.v(w[0], w[1], w[2], f.tx * g[0] + f.nx * g[2], g[1], f.tz * g[0] + f.nz * g[2], x, y, 1, 1, 0, 0.5);
  }
  b.i = Array.from(N.idx);
  return b.data();
}

/** Top of the rock from the rim back to the plateau. `line` rows: u of the rim point, then x, y, z of the points behind it. */
const RL = [
  { du: 0.4, r: (h: number) => (h < 9 ? 0.32 : h < 24 ? 0.45 : 0.65) },
  { du: 1, r: (h: number) => (h < 12 ? 0.8 : 1.15) },
  { du: 2.2, r: () => 2.4 },
  { du: 5, r: () => 5 },
];
const rowsFor = (r: (h: number) => number, H: number) => {
  const o: number[] = [];
  for (let h = -5; h < H; h += r(h)) o.push(h);
  o.push(H + 1);
  return o;
};
const colRows = (H: number) => {
  const o: number[] = [];
  for (let h = -4; h < H; h += h < 10 ? 0.7 : 5) o.push(h);
  o.push(H + 1);
  return o;
};
export type Job =
  | { t: 'face'; c: number; lod: number }
  | ({ t: 'void' } & VoidJob)
  | { t: 'rooms' }
  | ({ t: 'cell' } & CellJob)
  | { t: 'col' }
  | { t: 'figure'; head: boolean }
  | ({ t: 'citadel' } & CitadelIn)
  | ({ t: 'bazaar'; step: number } & RuinJob)
  | ({ t: 'zohak' } & ZohakIn)
  | ({ t: 'kakrak' } & KakrakIn);
function run(j: Job): unknown {
  range(-9, 99);
  switch (j.t) {
    case 'face': {
      let l = j.lod;
      const u0 = j.c * CW,
        u1 = Math.min(path.U, u0 + CW);
      const special =
        (u0 < S.big.u + 34 && u1 > S.big.u - 34) || (u0 < S.small.u + 16 && u1 > S.small.u - 16) || S.caves.some((c) => c.seat && c.u + 6 > u0 && c.u - 6 < u1);
      const R = RL[l];
      const du = special ? [0.33, 0.5, 1.25, 1.25][l] : R.du;
      const rr = special && l ? (l === 1 ? (h: number) => (h < 62 ? 0.55 : 1.1) : () => 1.4) : R.r;
      const mesh = faceMesh({ u0, u1, du, rows: (H) => rowsFor(rr, H), lod: l });
      return l ? mesh : { ...mesh, faces: foot(mesh) };
    }
    case 'void':
      return voidMesh(j);
    case 'rooms':
      return mouths();
    case 'cell':
      return cellMesh(j);
    case 'figure':
      return j.head ? figure(0.17, [-5, 43.4, -5], [5, 56.5, 6]) : figure(0.34, [-12, -0.7, -5], [12, 43.9, 9]);
    case 'col': {
      const out: MeshData[] = [];
      for (let u = 0; u < path.U; u += 100) {
        const u1 = Math.min(path.U, u + 100);
        out.push(faceMesh({ u0: u, u1, du: 0.9, rows: colRows, lod: 0, col: true }));
      }
      return out;
    }
    case 'citadel':
      return citadel(j);
    case 'bazaar':
      return bazaar(j, j.step);
    case 'zohak':
      return zohak(j);
    case 'kakrak':
      return kakrak(j);
  }
}
self.onmessage = async (e: MessageEvent) => {
  const { id, init, job } = e.data as { id: number; init?: Init; job?: Job };
  if (init) {
    S = init;
    path = new Path(S.path);
    F = new Field(S.field);
    return;
  }
  try {
    const t = performance.now(),
      r = await run(job!);
    (self as unknown as Worker).postMessage({ id, r, ms: performance.now() - t, t: job!.t }, buffers(r));
  } catch (x) {
    (self as unknown as Worker).postMessage({ id, err: String((x as Error).stack ?? x) });
  }
};
export { pack };
