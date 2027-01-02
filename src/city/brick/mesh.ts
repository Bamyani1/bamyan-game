/** Old brick buildings in metres: walls that lean, round towers, parapets, arches, roofs, stairs. Pure: runs in a worker.
 *  Every face is a sheet: (a, y, d) gives its place, a along it to the right as seen from outside, y up, d out of it. */
/** 0 finest to 3 far away */
export type Lod = 0 | 1 | 2 | 3;
/** Colours of the skins `glow` and `mirror` at night: put one into Mesh.seed before drawing. */
export const HUE = { warm: 0, white: 1, blue: 2, red: 3, violet: 4, gold: 5, green: 6, amber: 7, /** green light in a white cord */ mint: 8 } as const;
/** Height of a pointed Persian arch over its spring, 0 to 1, for t from -1 to 1. tip: how straight its shoulders run. */
export const bow = (t: number, tip = 0.24) => {
  const q = Math.min(1, Math.abs(t));
  return (1 - tip) * Math.sqrt(1 - q * q) + tip * (1 - q);
};
/** The same drawn in where two lobes meet. */
export const lobes = (t: number, n: number) => 1 - 0.17 * (1 - Math.abs(Math.sin(n * Math.acos(Math.max(-1, Math.min(1, t))))) ** 0.8);
/** Cuts an outline (x, z pairs) into triangles. */
export function ears(p: number[]) {
  const n = p.length / 2,
    l = Array.from({ length: n }, (_, i) => i),
    o: number[][] = [],
    X = (a: number, b: number, c: number) =>
      (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[c * 2] - p[a * 2]) * (p[b * 2 + 1] - p[a * 2 + 1]);
  let S = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    S += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
  }
  const g = Math.sign(S);
  for (let guard = 0; l.length > 3 && guard < 999; guard++) {
    let cut = false;
    for (let i = 0; i < l.length; i++) {
      const a = l[(i + l.length - 1) % l.length],
        b = l[i],
        c = l[(i + 1) % l.length];
      if (X(a, b, c) * g <= 1e-9) continue;
      if (l.some((q) => q !== a && q !== b && q !== c && X(a, b, q) * g >= 0 && X(b, c, q) * g >= 0 && X(c, a, q) * g >= 0)) continue;
      o.push([a, b, c]);
      l.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (l.length === 3) o.push([l[0], l[1], l[2]]);
  return o;
}
/** Pictures first (pictures.ts, same order), then plain colours. */
export const SKINS = [
  'brick',
  'old',
  'pave',
  'cobble',
  'earth',
  'grass',
  'mud',
  'wood',
  'coping',
  'stone',
  'slab',
  'rubble',
  'marble',
  'dry',
  'lattice',
  'flag',
  'dark',
  'iron',
  'glass',
  'white',
  'red',
  'tin',
  'cream',
  'rock',
  'cement',
  'orange',
  'blue',
  'hedge',
  'pink',
  'blush',
  'plaster',
  'zinc',
  'teak',
  'ochre',
  'teal',
  'bronze',
  'pool',
  'crag',
  'limed',
  'worn',
  'azure',
  'mint',
  'panel',
  'lime',
  'pane',
  'greenpane',
  'bluepane',
  'mirror',
  'glow',
  'leaf',
  'gold',
  'sand',
  'powder',
  'tan',
  'clad',
  'slate',
  'tealpane',
  'office',
  'home',
  'lawn',
  'block',
  'tile',
  'honey',
  'render',
  'maroon',
  'faded',
  'seatred',
  'seatpale',
  'seatgrey',
  'sheet',
  'yard',
  'turf',
  'track',
  'court',
  'link',
  'brown',
  'rose',
  'dun',
  'madder',
] as const;
export type Skin = (typeof SKINS)[number];
/** windows: one room for each whole number along them */ const PANES = new Set<Skin>(['pane', 'greenpane', 'bluepane', 'tealpane']);
export type P = [number, number];
export type V = [number, number, number];
export type Face = (a: number, y: number, d: number) => V;
export interface Built {
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  k: Uint8Array;
  w: Float32Array;
  idx: Uint32Array;
  box: number[];
}
/** An opening: middle, foot, half width, height of its straight sides, rise of its arch. */
export interface Hole {
  a: number;
  y: number;
  w: number;
  h: number;
  rise?: number;
  /** see bow() */ tip?: number;
  deep?: number;
  /** so many round lobes in its arch */ foil?: number;
  /** what lies behind; null: open right through */ back?: Skin | null;
  /** kept in every level: somebody walks through */ door?: boolean;
  /** how light its back is: 0.5, more for a blind arch a hand deep */ shade?: number;
}
export interface Sheet {
  skin?: Skin;
  holes?: Hole[];
  /** longest piece along a; for round faces */ step?: number;
  ao?: number;
  /** ground and top it weathers from */ foot?: number;
  lid?: number;
  crest?: (a: number) => number;
  base?: (a: number) => number;
  reveal?: Skin;
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  unit = (a: V): V => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

export class Mesh {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  k: number[] = [];
  w: number[] = [];
  i: number[] = [];
  /** changes from wall to wall, so that no two weather alike */ seed = 0;
  /** what lies on top of parapets */ cap: Skin = 'coping';
  constructor(
    public lod: Lod,
    public mid: P,
  ) {}
  v(q: V, n: V, u: number, v: number, s: Skin, ao = 1, foot = 9, lid = 9) {
    this.p.push(q[0] - this.mid[0], q[1], q[2] - this.mid[1]);
    this.n.push(...n);
    this.t.push(u, v);
    this.k.push(SKINS.indexOf(s), Math.max(0, Math.min(1, ao)) * 255, this.seed & 255, 255);
    this.w.push(foot, lid);
    return this.p.length / 3 - 1;
  }
  /** Corners against the clock as seen from outside. */
  quad(c: [V, V, V, V], uv: number[], s: Skin, ao = 1, w = [9, 9, 9, 9, 9, 9, 9, 9]) {
    const g = sub(c[2], c[0]),
      h = sub(c[3], c[1]),
      n = unit([g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]]),
      o = c.map((q, i) => this.v(q, n, uv[i * 2], uv[i * 2 + 1], s, ao, w[i * 2], w[i * 2 + 1]));
    this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  }
  /** Floor or roof over an outline. */
  /** down: seen from below, as the underside of a roof */
  flat(pts: P[], y: number | ((x: number, z: number) => number), s: Skin, ao = 1, turn = 0, down = false) {
    const f = typeof y === 'number' ? () => y : y,
      q = pts.flat(),
      c = Math.cos(turn),
      e = Math.sin(turn);
    let area = 0;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    });
    const o = pts.map(([x, z]) => this.v([x, f(x, z), z], [0, down ? -1 : 1, 0], x * c - z * e, x * e + z * c, s, ao));
    for (const [a, b, d] of ears(q))
      if (area < 0 !== down) this.i.push(o[a], o[b], o[d]);
      else this.i.push(o[a], o[d], o[b]);
  }
  sheet(f: Face, a0: number, a1: number, y0: number, y1: number, o: Sheet = {}) {
    const L = this.lod,
      s = o.skin ?? 'brick',
      foot = o.foot ?? y0,
      lid = o.lid ?? y1,
      ao = o.ao ?? 1,
      top = o.crest ?? (() => y1),
      low = o.base ?? (() => y0),
      least = [0, 0.07, 0.38, 0.85][L];
    const holes = (o.holes ?? []).filter((h) => (h.door || h.w >= least) && h.a - h.w > a0 + 0.01 && h.a + h.w < a1 - 0.01),
      cut = new Set([a0, a1]),
      arcs = (h: Hole) => (L ? [5, 3, 2][L - 1] : h.w > 2 ? 14 : 8);
    for (const h of holes) {
      const n = h.rise ? (h.foil && L < 2 ? h.foil * (L ? 2 : 4) : arcs(h)) : 1;
      for (let i = 0; i <= n; i++) cut.add(h.a - h.w * Math.cos((i / n) * Math.PI));
    }
    const xs = [...cut].sort((a, b) => a - b),
      at: number[] = [xs[0]];
    for (let i = 1; i < xs.length; i++) {
      const l = xs[i] - xs[i - 1];
      if (l < 1e-4) continue;
      const n = Math.max(1, Math.ceil(l / (o.step ?? 1e9) - 0.01));
      for (let j = 1; j <= n; j++) at.push(xs[i - 1] + (l * j) / n);
    }
    const nor = (a: number, y: number) => unit(sub(f(a, y, 1), f(a, y, 0))),
      put = (a: number, y: number) => this.v(f(a, y, 0), nor(a, y), a, y, s, ao, y - foot, lid - y),
      over = (h: Hole, a: number) => h.y + h.h + (h.rise ?? 0) * bow((a - h.a) / h.w, h.tip) * (h.foil && L < 2 ? lobes((a - h.a) / h.w, h.foil) : 1);
    for (let c = 0; c + 1 < at.length; c++) {
      const a = at[c],
        b = at[c + 1],
        m = (a + b) / 2,
        H = holes.filter((h) => Math.abs(m - h.a) < h.w).sort((p, q) => p.y - q.y);
      let ya = low(a),
        yb = low(b);
      const fill = (ta: number, tb: number) => {
        if (ta - ya < 1e-3 && tb - yb < 1e-3) return;
        const q = [put(a, ya), put(b, yb), put(b, tb), put(a, ta)];
        this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      };
      for (const h of H) {
        fill(h.y, h.y);
        ya = over(h, a);
        yb = over(h, b);
      }
      fill(top(a), top(b));
      for (const h of H) {
        const d = h.deep ?? 0.3,
          open = h.back === null,
          dark = open || h.back === undefined ? 'dark' : h.back!,
          ha = over(h, a),
          hb = over(h, b),
          r = o.reveal ?? s,
          side = L < 2 || (h.door && L < 3);
        if (side) {
          this.quad([f(a, ha, -d), f(b, hb, -d), f(b, hb, 0), f(a, ha, 0)], [a, d, b, d, b, 0, a, 0], r, 0.55);
          this.quad([f(a, h.y, 0), f(b, h.y, 0), f(b, h.y, -d), f(a, h.y, -d)], [a, 0, b, 0, b, d, a, d], r, 0.75);
          if (Math.abs(a - (h.a - h.w)) < 1e-3)
            this.quad([f(a, h.y, 0), f(a, h.y, -d), f(a, ha, -d), f(a, ha, 0)], [0, h.y, d, h.y, d, ha, 0, ha], r, 0.65);
          if (Math.abs(b - (h.a + h.w)) < 1e-3)
            this.quad([f(b, h.y, -d), f(b, h.y, 0), f(b, hb, 0), f(b, hb, -d)], [d, h.y, 0, h.y, 0, hb, d, hb], r, 0.65);
        }
        if (!open || (L > 1 && !h.door)) {
          const e = side ? -d : -0.02,
            /* each window has a number: the shader draws lots for its curtain and its light */ one =
              dark === 'office' || dark === 'home' ? 1 + (Math.floor(Math.abs(h.a * 7.3 + h.y * 31.7 + this.seed * 5)) % 997) : 0,
            u = (p: number, y: number) =>
              one
                ? [one + 0.001 + ((p - h.a + h.w) / (h.w * 2)) * 0.998, (y - h.y) / (h.h + (h.rise ?? 0))]
                : dark === 'glass' || PANES.has(dark) ? [(p - h.a + h.w) / (h.w * 2.002) + (PANES.has(dark) ? Math.round(h.a * 3) : 0), (y - h.y) / (h.h + (h.rise ?? 0)) + (PANES.has(dark) ? this.seed % 97 : 0)] : [p, y];
          this.quad(
            [f(a, h.y, e), f(b, h.y, e), f(b, hb, e), f(a, ha, e)],
            [...u(a, h.y), ...u(b, h.y), ...u(b, hb), ...u(a, ha)],
            dark,
            h.shade ?? (side ? 0.5 : 0.8),
          );
        }
      }
    }
  }
  data(): Built {
    const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let q = 0; q < this.p.length; q++) {
      const c = q % 3;
      box[c] = Math.min(box[c], this.p[q]);
      box[c + 3] = Math.max(box[c + 3], this.p[q]);
    }
    return {
      pos: new Float32Array(this.p),
      nor: new Float32Array(this.n),
      uv: new Float32Array(this.t),
      k: new Uint8Array(this.k),
      w: new Float32Array(this.w),
      idx: new Uint32Array(this.i),
      box,
    };
  }
}
/** A straight face from A to B; seen from outside A is on the left. lean: metres its foot stands out at y0. */
export function plane(A: P, B: P, out = 0, lean?: { by: number; y0: number; y1: number }): Face & { len: number } {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
    ux = (B[0] - A[0]) / len,
    uz = (B[1] - A[1]) / len,
    nx = -uz,
    nz = ux;
  return Object.assign(
    (a: number, y: number, d: number): V => {
      const e = d + out + (lean ? lean.by * Math.max(0, (lean.y1 - y) / (lean.y1 - lean.y0)) : 0);
      return [A[0] + ux * a + nx * e, y, A[1] + uz * a + nz * e];
    },
    { len },
  );
}
/** A round face; a runs against the clock seen from above, 0 in the south. inward: seen from inside. */
export function round(x: number, z: number, r: (y: number) => number, unitR: number, inward = false): Face {
  return (a, y, d) => {
    const g = (inward ? -a : a) / unitR,
      q = r(y) + (inward ? -d : d);
    return [x + Math.sin(g) * q, y, z + Math.cos(g) * q];
  };
}
const every = (len: number, gap: number, f: (a: number) => Hole, edge = gap / 2): Hole[] => {
  const n = Math.max(0, Math.floor((len - 2 * edge) / gap) + 1),
    o = (len - (n - 1) * gap) / 2;
  return Array.from({ length: n }, (_, i) => f(o + i * gap));
};
export { every };
export interface WallOpt {
  /** outer foot, walk, top of the parapet */ y0: number;
  walk: number;
  top: number;
  thick?: number;
  lean?: number;
  /** where the inner face begins; from `walk` up there is none */ inner?: number;
  skin?: Skin;
  inSkin?: Skin;
  holes?: Hole[];
  inHoles?: Hole[];
  /** gap between the slits of the parapet, 0 for none */ slits?: number;
  ends?: boolean;
  /** scaffold holes: rows */ pegs?: number[];
  /** half the turn to the wall before and after it, as a slope, so that corners close */ turn?: [number, number];
}
const peg = (a: number, y: number): Hole => ({ a, y, w: 0.06, h: 0.12, deep: 0.35 });
/** A defence wall; seen from outside A is on the left, so an outline goes against the clock. */
export function wall(m: Mesh, A: P, B: P, o: WallOpt) {
  const th = o.thick ?? 1.9,
    lean = o.lean ?? (o.top - o.y0) * 0.06,
    at = plane(A, B),
    len = at.len,
    tn = o.turn ?? [0, 0],
    S = (a: number, y: number, e: number): V => at(a + (e * (tn[1] * a - tn[0] * (len - a))) / len, y, e),
    F: Face = (a, y, d) => S(a, y, d + lean * Math.max(0, (o.top - y) / (o.top - o.y0))),
    s = o.skin ?? 'brick',
    pt = 0.5,
    L = m.lod,
    ph = o.top - o.walk;
  m.seed += 37;
  const slit =
      o.slits === 0 || ph < 0.8
        ? []
        : every(len, o.slits ?? 1.7, (a) => ({ a, y: o.walk + 0.45, w: 0.09, h: Math.min(0.7, ph - 0.7), deep: pt, back: null })),
    pegs = L ? [] : (o.pegs ?? []).flatMap((y) => every(len, 2.1, (a) => peg(a, y)));
  m.sheet(F, 0, len, o.y0, o.top, { skin: s, holes: [...slit, ...(o.holes ?? []), ...pegs], foot: o.y0 + 0.7 });
  const I: Face = (a, y, d) => S(len - a, y, -pt - d);
  if (ph > 0.05) m.sheet(I, 0, len, o.walk, o.top, { skin: o.inSkin ?? s, holes: slit.map((h) => ({ ...h, a: len - h.a })), ao: 0.9 });
  const T = (a: number, d: number, y: number): V => {
      const q = F(a, 1e3, -d);
      return [q[0], y, q[2]];
    },
    G = (a: number, d: number): P => {
      const q = T(a, d, 0);
      return [q[0], q[2]];
    };
  if (ph > 0.05)
    m.quad([T(0, -0.04, o.top), T(len, -0.04, o.top), T(len, pt + 0.04, o.top), T(0, pt + 0.04, o.top)], [0, 0, len, 0, len, 0.58, 0, 0.58], m.cap);
  m.quad([T(0, pt, o.walk), T(len, pt, o.walk), T(len, th, o.walk), T(0, th, o.walk)], [0, 0, len, 0, len, th, 0, th], 'pave', 0.9);
  if (o.inner !== undefined && o.inner < o.walk)
    m.sheet((a, y, d) => S(len - a, y, -th - d), 0, len, o.inner, o.walk, { skin: o.inSkin ?? s, holes: o.inHoles, ao: 0.92 });
  if (o.ends) {
    m.sheet(plane(G(0, th), G(0, 0)), 0, th, o.y0, o.walk, { skin: s });
    m.sheet(plane(G(len, 0), G(len, th)), 0, th, o.y0, o.walk, { skin: s });
  }
}
export interface TowerOpt {
  y0: number;
  walk: number;
  top: number;
  lean?: number;
  skin?: Skin;
  holes?: Hole[];
  slits?: number;
  /** a flat back into the yard: which way it looks, how deep, where it begins */ back?: { to: P; deep: number; y0: number; holes?: Hole[] };
  pegs?: number[];
  seg?: number;
  bands?: { y0: number; y1: number; skin: Skin }[];
  eyes?: number;
}
/** Walls one after the other along a line. */
export function run(m: Mesh, pts: P[], o: WallOpt) {
  const n = pts.length - 1,
    way = (i: number) => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]),
    bend = (i: number) => {
      if (i < 1 || i >= n) return 0;
      let q = way(i - 1) - way(i);
      q -= Math.round(q / (2 * Math.PI)) * 2 * Math.PI;
      return Math.tan(q / 2);
    };
  for (let i = 0; i < n; i++) wall(m, pts[i], pts[i + 1], { ...o, turn: [bend(i), bend(i + 1)] });
}
/** A round tower with a parapet; its radius is that at the top. */
export function tower(m: Mesh, x: number, z: number, r: number, o: TowerOpt) {
  const s = o.skin ?? 'brick',
    lean = o.lean ?? (o.top - o.y0) * 0.07,
    R = (y: number) => r + lean * Math.max(0, (o.top - y) / (o.top - o.y0)),
    len = Math.PI * 2 * r,
    seg = o.seg ?? [40, 26, 16, 9][m.lod],
    pt = 0.5,
    F = round(x, z, R, r),
    ph = o.top - o.walk,
    step = len / seg;
  m.seed += 53;
  const row = (gap: number, f: (a: number) => Hole) => {
      const n = Math.max(1, Math.round(len / gap));
      return Array.from({ length: n }, (_, i) => f(((i + 0.5) * len) / n));
    },
    clash = (h: Hole) =>
      !(o.holes ?? []).some(
        (q) => Math.abs(q.a - h.a) < q.w + h.w + 0.15 && h.y < q.y + q.h + (q.rise ?? 0) + 0.2 && h.y + h.h + (h.rise ?? 0) > q.y - 0.2,
      );
  const slit =
      o.slits === 0 || ph < 0.8
        ? []
        : row(o.slits ?? 1.7, (a) => ({ a, y: o.walk + 0.45, w: 0.09, h: Math.min(0.7, ph - 0.7), deep: pt, back: null })),
    pegs = m.lod ? [] : (o.pegs ?? []).flatMap((y) => row(1.7, (a) => peg(a, y))),
    eyes = o.eyes === undefined ? [] : row(1.9, (a) => ({ a, y: o.eyes!, w: 0.17, h: 0.42, rise: 0.2, deep: 0.5 })),
    B = o.bands ?? [];
  const all = [...slit, ...(o.holes ?? []), ...[...pegs, ...eyes].filter(clash)];
  let y = o.y0;
  const part = (a: number, b: number, k: Skin, g = F) =>
    m.sheet(g, 0, len, a, b, {
      skin: k,
      step,
      holes: all.filter((h) => h.y >= a - 0.01 && h.y + h.h + (h.rise ?? 0) <= b + 0.01),
      foot: o.y0 + 0.7,
      lid: o.top,
    });
  for (const b of B) {
    part(y, b.y0, s);
    part(b.y0, b.y1, b.skin, (a, q, d) => F(a, q, d + 0.05));
    y = b.y1;
  }
  part(y, o.top, s);
  if (ph > 0.05) {
    m.sheet(
      round(x, z, () => r - pt, r, true),
      0,
      len,
      o.walk,
      o.top,
      { skin: s, step, holes: slit.map((h) => ({ ...h, a: len - h.a })), ao: 0.85 },
    );
    for (let i = 0; i < seg; i++) {
      const q = (a: number, d: number): V => {
          const g = a / r;
          return [x + Math.sin(g) * (r + d), o.top, z + Math.cos(g) * (r + d)];
        },
        a = i * step,
        b = a + step;
      m.quad([q(a, 0.04), q(b, 0.04), q(b, -pt - 0.04), q(a, -pt - 0.04)], [a, 0, b, 0, b, 0.58, a, 0.58], m.cap);
    }
  }
  m.flat(
    Array.from({ length: seg }, (_, i) => {
      const g = (i / seg) * Math.PI * 2;
      return [x + Math.sin(g) * (r - pt + 0.02), z + Math.cos(g) * (r - pt + 0.02)] as P;
    }),
    o.walk,
    'pave',
    0.9,
  );
  if (o.back) {
    const [tx, tz] = [o.back.to[0] - x, o.back.to[1] - z],
      l = Math.hypot(tx, tz),
      ux = tx / l,
      uz = tz / l,
      h = r * 0.97,
      D = o.back.deep,
      at = (a: number, d: number): P => [x + ux * d - uz * a, z + uz * d + ux * a];
    prism(m, [at(-h, 0), at(-h, D), at(h, D), at(h, 0)], {
      y0: o.back.y0,
      roof: o.walk,
      top: o.top,
      skin: s,
      holes: (e, len2) => (Math.abs(len2 - 2 * h) < 0.01 && e.far ? (o.back!.holes ?? []) : []),
      skip: (e) => !e.far && Math.abs(e.len - 2 * h) < 0.01,
      ref: [x, z],
    });
  }
}
export interface Edge {
  i: number;
  A: P;
  B: P;
  len: number;
  /** looks away from ref */ far: boolean;
  nx: number;
  nz: number;
}
export interface PrismOpt {
  y0: number | ((x: number, z: number) => number);
  roof: number;
  top?: number;
  skin?: Skin;
  roofSkin?: Skin;
  holes?: (e: Edge, len: number) => Hole[];
  skip?: (e: Edge) => boolean;
  ref?: P;
  lean?: number;
  pt?: number;
  slits?: number;
  foot?: number;
  pegs?: number[];
}
/** A house over an outline: its walls look outwards whichever way it was drawn; a parapet from roof to top. */
export function prism(m: Mesh, pts: P[], o: PrismOpt) {
  let S = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    S += a[0] * b[1] - b[0] * a[1];
  });
  const r = S > 0 ? [...pts].reverse() : pts,
    s = o.skin ?? 'brick',
    top = o.top ?? o.roof,
    pt = o.pt ?? 0.36,
    low = typeof o.y0 === 'number' ? o.y0 : Math.min(...r.map((q) => (o.y0 as (x: number, z: number) => number)(q[0], q[1])));
  m.seed += 29;
  const inn = inset(r, pt),
    wide = o.lean ? inset(r, -o.lean) : r;
  r.forEach((A, i) => {
    const B = r[(i + 1) % r.length],
      len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 0.05) return;
    const nx = -(B[1] - A[1]) / len,
      nz = (B[0] - A[0]) / len,
      e: Edge = { i, A, B, len, nx, nz, far: o.ref ? ((A[0] + B[0]) / 2 - o.ref[0]) * nx + ((A[1] + B[1]) / 2 - o.ref[1]) * nz > 0.3 : true };
    if (o.skip?.(e)) return;
    const slit = o.slits && top - o.roof > 0.8 ? every(len, o.slits, (a) => ({ a, y: o.roof + 0.4, w: 0.09, h: 0.6, deep: pt, back: null })) : [],
      A1 = wide[i],
      B1 = wide[(i + 1) % r.length],
      F: Face = o.lean
        ? (a, y, d) => {
            const t = (top - y) / (top - low),
              u = a / len,
              q = mix(A[0], B[0], u),
              v = mix(A[1], B[1], u);
            return [mix(q, mix(A1[0], B1[0], u), t) + nx * d, y, mix(v, mix(A1[1], B1[1], u), t) + nz * d];
          }
        : plane(A, B);
    m.sheet(F, 0, len, low, top, {
      skin: s,
      holes: [...slit, ...(o.holes?.(e, len) ?? []), ...(m.lod ? [] : (o.pegs ?? []).flatMap((y) => every(len, 2.1, (a) => peg(a, y))))],
      foot: o.foot ?? low + 0.3,
      base:
        typeof o.y0 === 'number'
          ? undefined
          : (a) => {
              const q = F(a, top, 0);
              return (o.y0 as (x: number, z: number) => number)(q[0], q[2]);
            },
    });
    if (top - o.roof > 0.02) {
      const a = inn[i],
        b = inn[(i + 1) % r.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > 0.05) m.sheet(plane(b, a), 0, l, o.roof, top, { skin: s, ao: 0.85, holes: slit.map((h) => ({ ...h, a: l - h.a + (len - l) / 2 })) });
      m.quad(
        [
          [A[0], top, A[1]],
          [B[0], top, B[1]],
          [b[0], top, b[1]],
          [a[0], top, a[1]],
        ],
        [0, 0, len, 0, len - pt, 0.58, pt, 0.58],
        m.cap,
      );
    }
  });
  m.flat(top - o.roof > 0.02 ? inn : r, o.roof, o.roofSkin ?? 'pave', 0.92);
}
/** An outline drawn in by d; r goes against the clock seen from above. */
export function inset(r: P[], d: number): P[] {
  return r.map((b, i) => {
    const a = r[(i + r.length - 1) % r.length],
      c = r[(i + 1) % r.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      k = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1,
      n1: P = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
      n2: P = [-(c[1] - b[1]) / k, (c[0] - b[0]) / k],
      q = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const s = d / Math.max(0.45, q);
    return [b[0] - (n1[0] + n2[0]) * s, b[1] - (n1[1] + n2[1]) * s];
  });
}
/** Flat brick dome with a small lantern of four windows on top. */
export function dome(m: Mesh, x: number, z: number, y: number, r: number, h: number, lantern = true) {
  const seg = [18, 12, 8, 6][m.lod],
    n = [5, 3, 2, 1][m.lod];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < seg; i++) {
      const q = (u: number, v: number): V => {
          const a = (u / seg) * Math.PI * 2,
            t = ((v / n) * Math.PI) / 2;
          return [x + Math.sin(a) * r * Math.cos(t), y + h * Math.sin(t), z + Math.cos(a) * r * Math.cos(t)];
        },
        c = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)] as [V, V, V, V],
        w = r * 0.8;
      if (j === n - 1) {
        const o = [c[0], c[1], c[2]].map((p) =>
          m.v(p, unit([(p[0] - x) / (r * r), (p[1] - y) / (h * h) + 1e-3, (p[2] - z) / (r * r)]), p[0], p[2], 'pave'),
        );
        m.i.push(...o);
      } else {
        const o = c.map((p, e) =>
          m.v(
            p,
            unit([(p[0] - x) / (r * r), (p[1] - y) / (h * h) + 1e-3, (p[2] - z) / (r * r)]),
            ((i + (e % 3 ? 1 : 0)) / seg) * 6.28 * w,
            ((j + (e > 1 ? 1 : 0)) / n) * w * 1.4,
            'pave',
          ),
        );
        m.i.push(o[0], o[1], o[2], o[0], o[2], o[3]);
      }
    }
  if (!lantern) return;
  const b = 0.42,
    t = y + h + 0.75;
  prism(
    m,
    [
      [x - b, z - b],
      [x + b, z - b],
      [x + b, z + b],
      [x - b, z + b],
    ],
    { y0: y + h - 0.25, roof: t, holes: () => (m.lod < 2 ? [{ a: b, y: y + h + 0.12, w: 0.17, h: 0.24, rise: 0.16, deep: 0.2 }] : []) },
  );
  const e = 0.54,
    c: V = [x, t + 0.3, z],
    g: P[] = [
      [x - e, z + e],
      [x + e, z + e],
      [x + e, z - e],
      [x - e, z - e],
    ];
  g.forEach((p, i) => {
    const q = g[(i + 1) % 4];
    m.quad([[p[0], t, p[1]], [q[0], t, q[1]], c, c], [0, 0, 1, 0, 0.5, 0.6, 0.5, 0.6], 'pave');
  });
}
/** A stair from A up to B, w wide; from the third level on (and for feet) a slope. */
export function stair(m: Mesh, A: P, B: P, w: number, y0: number, y1: number, o: { foot?: number; skin?: Skin; side?: Skin; rise?: number } = {}) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
    ux = (B[0] - A[0]) / len,
    uz = (B[1] - A[1]) / len,
    n = m.lod < 2 ? Math.max(1, Math.round((y1 - y0) / (o.rise ?? 0.17))) : 1,
    h = w / 2,
    at = (a: number, d: number, y: number): V => [A[0] + ux * a - uz * d, y, A[1] + uz * a + ux * d],
    s = o.skin ?? 'pave',
    foot = o.foot ?? y0 - 0.3;
  if (n === 1) m.quad([at(0, -h, y0), at(0, h, y0), at(len, h, y1), at(len, -h, y1)], [0, 0, w, 0, w, len, 0, len], s);
  else
    for (let i = 0; i < n; i++) {
      const a = (i * len) / n,
        b = ((i + 1) * len) / n,
        p = mix(y0, y1, i / n),
        q = mix(y0, y1, (i + 1) / n);
      m.quad([at(a, -h, p), at(a, h, p), at(a, h, q), at(a, -h, q)], [0, 0, w, 0, w, q - p, 0, q - p], o.skin ?? 'coping', 0.8);
      m.quad([at(a, -h, q), at(a, h, q), at(b, h, q), at(b, -h, q)], [0, a, w, a, w, b, 0, b], s);
    }
  for (const d of [h, -h])
    m.quad(
      d > 0
        ? ([at(0, d, foot), at(len, d, foot), at(len, d, y1), at(0, d, y0)].map((q) => q) as [V, V, V, V])
        : [at(len, d, foot), at(0, d, foot), at(0, d, y0), at(len, d, y1)],
      d > 0 ? [0, foot, len, foot, len, y1, 0, y0] : [len, foot, 0, foot, 0, y0, len, y1],
      o.side ?? 'brick',
      0.9,
    );
}
/** Pale iron railing along a line that may climb; every: metres between its bars. */
export function rail(m: Mesh, A: V, B: V, h = 0.95, skin: Skin = 'iron', every = 0.16) {
  if (m.lod > 1) return;
  const len = Math.hypot(B[0] - A[0], B[2] - A[2]),
    at = (t: number, y: number): V => [mix(A[0], B[0], t), mix(A[1], B[1], t) + y, mix(A[2], B[2], t)],
    bar = (p: V, q: V, r: number) => {
      const d = unit(sub(q, p)),
        s: V = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : unit([-d[2], 0, d[0]]),
        u: V = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]],
        c = (e: V, a: number): V => [
          e[0] + (s[0] * Math.cos(a) + u[0] * Math.sin(a)) * r,
          e[1] + (s[1] * Math.cos(a) + u[1] * Math.sin(a)) * r,
          e[2] + (s[2] * Math.cos(a) + u[2] * Math.sin(a)) * r,
        ];
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3,
          b = ((i + 1) * Math.PI * 2) / 3;
        m.quad([c(p, b), c(p, a), c(q, a), c(q, b)], [0, 0, 0, 0, 0, 0, 0, 0], skin);
      }
    };
  bar(at(0, h), at(1, h), 0.025);
  bar(at(0, 0.12), at(1, 0.12), 0.018);
  const n = Math.max(1, Math.round(len / (m.lod ? 1.6 : every))),
    big = Math.max(1, Math.round(len / 1.6));
  if (!m.lod) for (let i = 1; i < n; i++) bar(at(i / n, 0.12), at(i / n, h), 0.009);
  for (let i = 0; i <= big; i++) bar(at(i / big, 0), at(i / big, h), 0.024);
}
