/** The plan of a roofed market inside a house of the map (city.sarais): stalls along its lanes, bare walls between them, lamps, solid parts. Drawn by sarai.ts. Lanes are given in u, metres along the front, and d, metres into the house. */
import type { Sarai } from '../../../city/types';
import { Town, inPoly, type House, type Unit } from '../layout';
import { rng } from '../mb';
import { KINDS } from './kinds';
import { dariFor, LOOKS, type Look } from './sarai_goods';
type R = [number, number, number, number];
interface Frame {
  x: number;
  z: number;
  ax: number;
  az: number;
}
/** A stretch of a side of a lane, in the frame of a front that looks into the lane. */
export interface Side extends Frame {
  w: number;
}
/** u, d, metres over the floor; 0 warm bulb, 1 cool bulb, 2 white tube, 3 tube of a stall */
export type Lamp = [number, number, number, number];
export interface Inside {
  s: Sarai;
  f: Frame;
  y: number;
  stalls: Unit[];
  walls: Side[];
  lamps: Lamp[];
  /** stretches of lanes that are drawn together */ parts: R[];
  /** in which edges of the house the ways in are, from and to along the edge */ holes: { e: number; x0: number; x1: number }[];
  /** steps before the ways in: how many, and how deep the landing is */ steps: { u0: number; u1: number; d: number; out: 1 | -1; n: number; land: number; /** metres from the wall to the road, once the shops beside it are laid out */ walk?: number }[];
  /** at which d or u the beams cross: [lane, metres from its start] */ beams: [number, number][];
}
const EPS = 0.02,
  /** depth of a stall, its usual width */ DEEP = 2.1,
  WIDE = 2.9,
  /** height of a step */ RISE = 0.17;
const at = (s: Sarai, u: number, d: number): [number, number] => Town.pt({ x: s.at[0], z: s.at[1], ax: s.dir[0], az: s.dir[1] }, u, -d);
const cross = (a: R, b: R) => a[0] < b[2] - EPS && a[2] > b[0] + EPS && a[1] < b[3] - EPS && a[3] > b[1] + EPS;
/** The four sides of a lane: from where to where along it, the frame that looks in, and a rectangle behind it. */
function sides(f: Frame, [u0, d0, u1, d1]: R) {
  const fr = (u: number, d: number, ax: number, az: number, w: number): Side => {
    const [x, z] = Town.pt(f, u, -d);
    return { x, z, ax, az, w };
  };
  return [
    { along: 1, a: d0, b: d1, long: d1 - d0 > u1 - u0, face: (s: number, w: number) => fr(u0, s, f.az, -f.ax, w), back: (s: number, w: number, k: number): R => [u0 - k, s, u0, s + w] },
    { along: 1, a: d0, b: d1, long: d1 - d0 > u1 - u0, face: (s: number, w: number) => fr(u1, s + w, -f.az, f.ax, w), back: (s: number, w: number, k: number): R => [u1, s, u1 + k, s + w] },
    { along: 0, a: u0, b: u1, long: u1 - u0 > d1 - d0, face: (s: number, w: number) => fr(s + w, d0, -f.ax, -f.az, w), back: (s: number, w: number, k: number): R => [s, d0 - k, s + w, d0] },
    { along: 0, a: u0, b: u1, long: u1 - u0 > d1 - d0, face: (s: number, w: number) => fr(s, d1, f.ax, f.az, w), back: (s: number, w: number, k: number): R => [s, d1, s + w, d1 + k] },
  ];
}
/** The board of a stall: its trade in Dari and English where the Dari word is known. */
const named = (k: Look, name: string) => ({ kind: k.kind, name, line: '', dari: dariFor(k, name), real: false, step: 0.1 });
/** Lays out the market of a house if it has one. X, Z: the middle of the tile. */
export function saraiOf(T: Town, H: House, L: Sarai[], X: number, Z: number): Inside | null {
  const s = L.find((q) => inPoly(...((v) => [v[0] - X, v[1] - Z])(at(q, q.lanes[0][0] + 1, q.lanes[0][1] + 8)) as [number, number], H.p));
  if (!s) return null;
  const f: Frame = { x: s.at[0] - X, z: s.at[1] - Z, ax: s.dir[0], az: s.dir[1] },
    I: Inside = { s, f, y: s.y, stalls: [], walls: [], lamps: [], parts: [], holes: [], steps: [], beams: [] },
    r = rng((H.s * 5.37 + 0.31) % 1),
    lanes = [...s.lanes, ...(s.stair ? [s.stair] : [])],
    full: R[] = [],
    /* the fronts on each side of a lane */ fronts = new Map<string, [number, number][]>(),
    bag = Object.entries(s.goods).flatMap(([k, n]) => Array<string>(n).fill(k)),
    in_ = (u: number, d: number) => inPoly(...Town.pt(f, u, -d), H.p);
  let last = '';
  s.lanes.forEach((lane, li) => {
    sides(f, lane).forEach((q, qi) => {
      if (!q.long) return;
      const mine: [number, number][] = [];
      fronts.set(`${li},${qi}`, mine);
      for (let c = q.a + 0.12; c + 2.5 < q.b; ) {
        const w = Math.min(WIDE, q.b - 0.1 - c),
          b = q.back(c, w, DEEP);
        if (b[1] < s.from || lanes.some((o) => cross(b, o)) || full.some((o) => cross(b, o)) || !in_(b[0] + 0.1, b[1] + 0.1) || !in_(b[2] - 0.1, b[3] - 0.1)) {
          c += 0.1;
          continue;
        }
        full.push(b);
        mine.push([c, c + w]);
        /* neighbours often sell the same: whoever wants braid goes to the lane of the braid */ let g = last && r() < 0.45 ? last : bag[Math.floor(r() * bag.length)];
        if (!LOOKS[g]) g = 'cloth';
        last = g;
        const k = LOOKS[g],
          F = q.face(c, w),
          seed = r(),
          open = r() > 0.2;
        const u: Unit = {
          ...F,
          d: DEEP,
          fy: s.y,
          gy: s.y - 0.18,
          lo: H.lo,
          h1: s.h,
          top: s.y + s.h,
          two: false,
          trade: KINDS[k.kind].t,
          style: 1,
          tint: r(),
          accent: r(),
          sign: 0,
          open,
          lite: true,
          awn: 5,
          s: seed,
          first: false,
          last: false,
          near: true,
          upSign: -1,
          of: H,
          biz: named(k, k.say[Math.floor(r() * k.say.length)]),
          inside: { I, goods: g },
        };
        I.stalls.push(u);
        if (open) {
          const m = c + w / 2,
            e = 0.25;
          I.lamps.push(q.along ? [lane[0] === b[2] ? b[2] - e : b[0] + e, m, 2.05, 3] : [m, lane[1] === b[3] ? b[3] - e : b[1] + e, 2.05, 3]);
        }
        c += w;
      }
    });
    // beams on their columns, lamps between them
    const up = lane[3] - lane[1] > lane[2] - lane[0],
      l = up ? lane[3] - lane[1] : lane[2] - lane[0],
      n = Math.max(1, Math.round(l / WIDE)),
      mid = up ? (lane[0] + lane[2]) / 2 : (lane[1] + lane[3]) / 2;
    for (let i = 1; i < n; i++) I.beams.push([li, (l * i) / n]);
    for (let i = 0; i < n; i++) {
      if (r() < 0.22) continue;
      const a = (up ? lane[1] : lane[0]) + (l * (i + 0.35 + r() * 0.3)) / n,
        kind = r() < 0.45 ? 0 : r() < 0.4 ? 1 : 2,
        y = kind === 2 ? s.h - 0.1 : 2.2 + r() * 0.2,
        b = mid + (r() - 0.5) * 0.7;
      I.lamps.push(up ? [b, a, y, kind] : [a, b, y, kind]);
    }
    const cut = Math.max(1, Math.round(l / 8.7));
    for (let i = 0; i < cut; i++)
      I.parts.push(up ? [lane[0], lane[1] + (l * i) / cut, lane[2], lane[1] + (l * (i + 1)) / cut] : [lane[0] + (l * i) / cut, lane[1], lane[0] + (l * (i + 1)) / cut, lane[3]]);
  });
  // bare walls: what is left of the sides
  const D = Math.max(...s.lanes.map((q) => q[3]));
  lanes.forEach((lane, li) =>
    sides(f, lane).forEach((q, qi) => {
      const cuts = [...(fronts.get(`${li},${qi}`) ?? [])];
      for (const o of lanes.filter((o) => o !== lane)) {
        const b = q.back(q.a, q.b - q.a, 0.1);
        if (cross(b, o)) cuts.push(q.along ? [o[1], o[3]] : [o[0], o[2]]);
      }
      for (const [a, b, back] of s.ways) if ((qi === 2 && !back && lane[1] < EPS) || (qi === 3 && back && lane[3] > D - EPS)) cuts.push([a, b]);
      cuts.sort((a, b) => a[0] - b[0]);
      let c = q.a;
      for (const [a, b] of [...cuts, [q.b, q.b] as [number, number]]) {
        if (a - c > 0.03) I.walls.push(q.face(c, a - c));
        c = Math.max(c, b);
      }
    }),
  );
  // the ways in, seen from the walls of the house
  const n = H.p.length / 2;
  for (const [a, b, back] of s.ways) {
    const d = back ? D : 0,
      [x, z] = Town.pt(f, (a + b) / 2, -d);
    for (let e = 0; e < n; e++) {
      const k = (e + 1) % n,
        dx = H.p[k * 2] - H.p[e * 2],
        dz = H.p[k * 2 + 1] - H.p[e * 2 + 1],
        l = Math.hypot(dx, dz) || 1,
        px = x - H.p[e * 2],
        pz = z - H.p[e * 2 + 1],
        c = (px * dx + pz * dz) / l;
      if (Math.abs(px * dz - pz * dx) / l < 0.4 && c > 0 && c < l) I.holes.push({ e, x0: c - (b - a) / 2, x1: c + (b - a) / 2 });
    }
    const out = back ? -1 : 1,
      land = back ? 0.7 : 2.05,
      low = Math.min(...[0.1, 0.5, 0.9].map((q) => T.height(...Town.pt(f, a + (b - a) * q, -d + out * (land + 0.7)))));
    I.steps.push({ u0: a - 0.44, u1: b + 0.48, d, out, n: Math.max(0, Math.ceil((s.y - low) / RISE - 0.35) - 1), land });
  }
  return I;
}
/** Rectangles of the ground floor that nobody walks in: everything but the lanes. */
function rest(I: Inside, H: House) {
  const U = [...new Set([...H.p.filter((_, q) => !(q & 1)).map((x, q) => +((x - I.f.x) * I.f.ax + (H.p[q * 2 + 1] - I.f.z) * I.f.az).toFixed(1)), ...lanesOf(I).flatMap((l) => [l[0], l[2]])])].sort((a, b) => a - b),
    D = [...new Set([...H.p.filter((_, q) => !(q & 1)).map((x, q) => +((x - I.f.x) * I.f.az - (H.p[q * 2 + 1] - I.f.z) * I.f.ax).toFixed(1)), ...lanesOf(I).flatMap((l) => [l[1], l[3]])])].sort((a, b) => a - b),
    out: R[] = [];
  for (let i = 0; i < U.length - 1; i++) {
    let run: R | null = null;
    for (let k = 0; k < D.length - 1; k++) {
      const c: R = [U[i], D[k], U[i + 1], D[k + 1]],
        u = (c[0] + c[2]) / 2,
        d = (c[1] + c[3]) / 2,
        solid = c[2] - c[0] > 0.05 && inPoly(...Town.pt(I.f, u, -d), H.p) && !lanesOf(I).some((l) => u > l[0] && u < l[2] && d > l[1] && d < l[3]);
      if (!solid) run = null;
      else if (run) run[3] = c[3];
      else out.push((run = c));
    }
  }
  return out;
}
const lanesOf = (I: Inside): R[] => [...I.s.lanes, ...(I.s.stair ? [I.s.stair] : [])];
/** Steps of the stair up to the gate that shuts off the upper floor. */ export const STAIR = { n: 4, rise: 0.18, run: 0.3 };
/** What is solid in a house with a market, its floors and its rooms. */
export function saraiSolids(T: Town, H: House) {
  const I = H.sarai!,
    { f, y } = I,
    s = I.s,
    top = y + s.h,
    lo = H.lo - 0.3,
    mine = Math.abs(H.cx) < 512 && Math.abs(H.cz) < 512,
    floor = (u0: number, d0: number, u1: number, d1: number, h: number) => {
      const [x, z] = Town.pt(f, (u0 + u1) / 2, -(d0 + d1) / 2);
      if (mine) T.floor(x, z, f.ax, f.az, (u1 - u0) / 2, (d1 - d0) / 2, h);
    };
  T.out.hulls.push([top, H.y + H.h, ...H.p]);
  for (const [a, b, c, d] of rest(I, H)) T.fbox(f, a, lo, -d, c, top + 0.02, -b);
  for (const [a, b, c, d] of s.lanes) {
    T.fbox(f, a, lo, -d, c, y, -b);
    floor(a, b, c, d, y);
  }
  if (s.stair) {
    const [a, b, c, d] = s.stair;
    T.fbox(f, a, lo, -d, c, y, -b);
    for (let i = 0; i < STAIR.n; i++) T.fbox(f, a, y, -d, c, y + STAIR.rise * (i + 1), -(b + 0.25 + STAIR.run * i));
    T.fbox(f, a, y, -(b + 0.3 + STAIR.run * STAIR.n), c, top, -(b + 0.25 + STAIR.run * STAIR.n));
  }
  for (const q of I.steps)
    for (let i = 0; i <= q.n; i++) {
      const a = -q.d,
        b = -q.d + q.out * (q.land + 0.3 * i);
      T.fbox(f, q.u0, lo, Math.min(a, b), q.u1, y - RISE * i, Math.max(a, b));
      if (!i) floor(q.u0, Math.min(-a, -b), q.u1, Math.max(-a, -b), y);
    }
  if (!mine) return;
  /* pieces of at most 24 m: whoever asks which room he is in looks no farther (actors/indoors.ts) */ for (const [a, b, c, d] of s.lanes) {
    const up = d - b > c - a,
      l = up ? d - b : c - a,
      n = Math.ceil(l / 24);
    for (let i = 0; i < n; i++) {
      const q = up ? [a, b + (l * i) / n, c, b + (l * (i + 1)) / n] : [a + (l * i) / n, b, a + (l * (i + 1)) / n, d],
        [x, z] = Town.pt(f, (q[0] + q[2]) / 2, -(q[1] + q[3]) / 2),
        way = s.ways[0],
        [dx, dz] = Town.pt(f, (way[0] + way[1]) / 2, 0);
      T.out.halls.push({ kind: 'shop', group: 'sarai', x, y, z, ax: f.ax, az: f.az, w: q[2] - q[0], d: q[3] - q[1], h: s.h, door: [dx, y + 1.1, dz], fire: null, leaf: false });
    }
  }
}
export const stepRise = RISE;
