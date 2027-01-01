/** Bala Hissar in field stone and mud: walls that follow the hill, worn from the top, and round towers. No flag, no guard. Pure: runs in the worker. */
import { every, Mesh, mix, type Built, type Face, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { corners, DRUMS, LINES, ROCKS, THICK, WALK, type Block, type Drum, type Line } from './plan';
export const BLOCKS = ['west', 'south', 'low', 'north', 'east'] as const;
export const MID: P = [5430, 2040];
/** The parapet is so thick, and all foundations go so far below the ground outside, which is coarser far away. */
const PARAPET = 0.55,
  DEEP = 3.5;
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const wave = (x: number, seed: number) => {
  const i = Math.floor(x),
    t = x - i,
    u = t * t * (3 - 2 * t);
  return mix(hash(i + seed * 57), hash(i + 1 + seed * 57), u);
};
/** Old walls belly and sink: metres in or out at a point. */
const belly = (x: number, y: number, z: number, lod: Lod) =>
  lod > 1 ? 0 : (wave((x + z * 0.6) * 0.21 + y * 0.13, 3) + wave((z - x * 0.7) * 0.34 + y * 0.4, 5) + 0.5 * wave(x * 0.9 + z * 0.8 + y * 1.1, 7) - 1.25) * 0.17;
/** What has fallen from the top at s metres along: 0 none, in metres. */
function fallen(s: number, worn: number, seed: number, lod: Lod) {
  const big = Math.max(0, wave(s / 7.5, seed) - 0.75 + worn * 0.5) * 5 * worn,
    small = lod > 2 ? 0 : wave(s / 1.9, seed + 1) * 1.1 * worn,
    crumb = lod > 1 ? 0 : wave(s / 0.6, seed + 2) * (0.12 + 0.3 * worn);
  return big + small + crumb;
}
/** Round-headed merlons, those that still stand; metres over the parapet. */
function tooth(s: number, share: number, seed: number, lod: Lod) {
  if (!share || lod > 1) return 0;
  const n = Math.floor(s / 1.9),
    t = Math.abs(((s / 1.9) % 1) - 0.5) * 2;
  return hash(n * 3.7 + seed) < share && t < 0.72 ? (t < 0.4 ? 1.15 : 0.95) * (0.75 + 0.25 * hash(n + seed)) : 0;
}
/** The new merlons stand close like the teeth of a comb with round backs. */
const scallop = (s: number, lod: Lod) => {
  if (lod > 1) return 0.7;
  const t = ((s / 1.5) % 1) * 2 - 1;
  return Math.sqrt(Math.max(0, 1 - t * t));
};
/** Metres of brick on top of a rebuilt wall. */
const BRICK = 2.3;
/** A surface through a grid of points, soft-edged; rows from below to above, columns to the right as seen from outside. */
export function skin(m: Mesh, nu: number, nv: number, at: (i: number, j: number) => V, uv: (i: number, j: number, q: V) => P, s: Skin, ao: number, w?: (i: number, q: V) => P) {
  const g: V[][] = [];
  for (let i = 0; i <= nu; i++) g.push(Array.from({ length: nv + 1 }, (_, j) => at(i, j)));
  const o = g.map((col, i) =>
    col.map((q, j) => {
      const a = g[Math.max(0, i - 1)][j],
        b = g[Math.min(nu, i + 1)][j],
        c = col[Math.max(0, j - 1)],
        d = col[Math.min(nv, j + 1)],
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
        n: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...n) || 1,
        [e, f] = uv(i, j, q),
        [foot, lid] = w?.(i, q) ?? [9, 9];
      return m.v(q, [n[0] / l, n[1] / l, n[2] / l], e, f, s, ao, foot, lid);
    }),
  );
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const flat = Math.hypot(...[0, 1, 2].map((k) => g[i][j][k] - g[i][j + 1][k])) + Math.hypot(...[0, 1, 2].map((k) => g[i + 1][j][k] - g[i + 1][j + 1][k]));
      if (flat < 2e-3) continue;
      m.i.push(o[i][j], o[i + 1][j], o[i + 1][j + 1], o[i][j], o[i + 1][j + 1], o[i][j + 1]);
    }
}
/** One cut through a wall: outer foot, tops of parapet and walk, inner foot. */
interface Cut {
  s: number;
  at(d: number, y: number): V;
  g: number;
  /** what it leans from */ top: number;
  crest: number;
  walk: number;
}
interface Look {
  /** rebuilt: brick above, a metal cap */ made?: boolean;
  /** its inner side is built by somebody else */ open?: boolean;
}
/** Cuts one after the other become a wall. ends: closed left and right. */
function body(m: Mesh, c: Cut[], thick: number, ends: [boolean, boolean], { made, open }: Look = {}, batter = 0.055) {
  const L = m.lod,
    n = c.length - 1,
    /* the same heights in every piece, so that they meet; only the last row knows its top */ rows = [5, 3, 1, 1][L],
    lean = (k: Cut, y: number) => batter * Math.max(0, k.top - y),
    face = (k: Cut, y: number): V => {
      const p = k.at(lean(k, y), y),
        q = belly(p[0], y, p[2], L);
      return k.at(lean(k, y) + q, y);
    },
    weather = (i: number, q: V): P => [q[1] - c[i].g, c[i].crest - q[1]];
  const stone = (i: number) => (made ? c[i].walk + WALK - BRICK : c[i].crest);
  skin(
    m,
    n,
    rows,
    (i, j) => face(c[i], j < rows ? mix(c[i].g - DEEP, c[i].top - 4, j / Math.max(1, rows - 1)) : stone(i)),
    (i, _, q) => [c[i].s, q[1]],
    'rubble',
    1,
    weather,
  );
  if (made) skin(m, n, 1, (i, j) => face(c[i], j ? c[i].crest : stone(i)), (i, _, q) => [c[i].s, q[1]], 'brown', 0.8);
  const top = (d: number, y: (k: Cut) => number, k: Cut) => k.at(d, y(k)),
    in0 = L > 2 ? thick : PARAPET;
  skin(m, n, 1, (i, j) => (j ? top(-in0, (k) => k.crest, c[i]) : face(c[i], c[i].crest)), (i, j) => [c[i].s, j * in0], made ? 'tin' : 'earth', 1);
  if (L < 3) {
    skin(m, n, 1, (i, j) => c[n - i].at(-PARAPET, j ? c[n - i].crest : c[n - i].walk), (i, _, q) => [-c[n - i].s, q[1]], made ? 'brown' : 'rubble', made ? 0.72 : 0.85);
    skin(m, n, 1, (i, j) => c[i].at(j ? -thick : -PARAPET, c[i].walk), (i, j) => [c[i].s, j * (thick - PARAPET)], made ? 'pave' : 'earth', 0.92);
  }
  if (!open) skin(m, n, 1, (i, j) => c[n - i].at(-thick, j ? (L > 2 ? c[n - i].crest : c[n - i].walk) : c[n - i].g - DEEP), (i, _, q) => [-c[n - i].s, q[1]], 'rubble', 0.92);
  for (const e of [0, 1]) {
    if (!ends[e]) continue;
    const k = c[e * n],
      /* low part up to the walk, then the parapet */ part = (d0: number, d1: number, y0: number, y1: number, s: Skin = 'rubble') => {
        const a = d0 > -0.01 ? face(k, y0) : k.at(d0, y0),
          b = k.at(d1, y0),
          t = d0 > -0.01 ? face(k, y1) : k.at(d0, y1),
          u = k.at(d1, y1);
        m.quad(e ? [a, b, u, t] : [b, a, t, u], [0, y0, d0 - d1, y0, d0 - d1, y1, 0, y1], s, 0.9);
      };
    part(0, -thick, k.g - DEEP, L > 2 ? k.crest : k.walk);
    if (L < 3 && k.crest - k.walk > 0.05) part(0, -PARAPET, k.walk, k.crest, made ? 'brown' : 'rubble');
  }
}
/** Dark holes of old scaffold beams. */
function pegs(m: Mesh, at: (a: number, y: number) => V, a0: number, a1: number, y0: (a: number) => number, y1: (a: number) => number) {
  if (m.lod) return;
  for (let a = a0 + 1.4, i = 0; a < a1 - 1; a += 2.6 + hash(a), i++)
    for (let y = y0(a) + 2.6; y < y1(a) - 2.2; y += 2.7) {
      if (hash(a * 7 + y) < 0.35) continue;
      const w = 0.075,
        h = 0.17;
      m.quad([at(a - w, y), at(a + w, y), at(a + w, y + h), at(a - w, y + h)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
    }
}
/** thick: metres; the old city wall uses it too. */
export function wall(m: Mesh, l: Omit<Line, 'id'>, seed: number, thick = THICK) {
  const L = m.lod,
    p = l.p,
    k = corners(p),
    len = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1])),
    from = len.reduce((o, v) => [...o, o[o.length - 1] + v], [0]),
    all = from[from.length - 1],
    part = (s: number) => {
      let i = 0;
      while (i < len.length - 1 && s > from[i + 1]) i++;
      return [i, Math.max(0, Math.min(1, (s - from[i]) / len[i]))];
    },
    /** a value of the stops at s */ of = (s: number, q: 2 | 3) => {
      const [i, t] = part(s);
      return mix(p[i][q], p[i + 1][q], t);
    },
    pieces = l.step ? Math.max(1, Math.round(all / l.step)) : 1,
    fine = l.teeth || l.made === 'merlons' ? [0.32, 0.48, 3.8, 12][L] : [0.6, 1.2, 3.8, 12][L];
  m.seed += 37;
  const place = (s: number, d: number, y: number): V => {
    const [i, t] = part(s);
    return [mix(p[i][0], p[i + 1][0], t) + mix(k[i][0], k[i + 1][0], t) * d, y, mix(p[i][1], p[i + 1][1], t) + mix(k[i][1], k[i + 1][1], t) * d];
  };
  for (let q = 0; q < pieces; q++) {
    const s0 = (all * q) / pieces,
      s1 = (all * (q + 1)) / pieces,
      marks = [s0, ...from.filter((v) => v > s0 + 0.05 && v < s1 - 0.05), s1],
      S = marks.slice(1).flatMap((b, i) => {
        const n = Math.max(1, Math.ceil((b - marks[i]) / fine));
        return Array.from({ length: n }, (_, j) => mix(marks[i], b, j / n));
      });
    S.push(s1);
    const level = l.step ? of((s0 + s1) / 2, 2) + (l.made ? 0 : (hash(q + seed) - 0.5) * 0.5) : 0;
    const cut = S.map((s): Cut => {
      const top = l.step ? level : of(s, 2),
        gone = fallen(s, l.worn, seed, L),
        walk = top - WALK - (l.bays ? 0 : Math.max(0, gone - WALK) * 0.8);
      return {
        s,
        at: (d, y) => place(s, d, y),
        g: of(s, 3),
        top: of(s, 2),
        crest: l.made === 'merlons' ? top - 0.15 + 0.85 * scallop(s, L) : Math.max(walk + 0.04, top - gone + (gone < 1 ? tooth(s, l.teeth ?? 0, seed, L) : 0)),
        walk,
      };
    });
    body(m, cut, thick, [q === 0 || !!l.step, q === pieces - 1 || !!l.step], { made: !!l.made, open: l.bays });
    if (l.made && L < 2)
      for (let a = s0 + 0.4; a < s1 - 0.2; a += 0.75) {
        const y = (l.step ? level : of(a, 2)) - 0.95,
          e = (o: number, h: number) => place(a + o, 0.055 * (of(a, 2) - y) + 0.13, y + h);
        m.quad([e(-0.045, 0), e(0.045, 0), e(0.045, 0.42), e(-0.045, 0.42)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
      }
    if (l.bays)
      /* the inner side with its deep arches, straight piece by straight piece */
      for (let i = 1; i < marks.length; i++) {
        const b = marks[i],
          long = b - marks[i - 1],
          F: Face = (a, y, d) => place(b - a, -THICK - d, y),
          on = (a: number) => of(b - a, 2) - WALK;
        m.sheet(F, 0, long, 0, 1, {
          skin: 'rubble',
          step: fine,
          ao: 0.92,
          base: (a) => of(b - a, 3) - DEEP,
          crest: on,
          holes: every(long, 4.4, (a) => ({ a, y: on(a) - 3.6, w: 1.45, h: 1.9, rise: 1.2, deep: 1.3, back: 'rubble' })),
        });
      }
    pegs(
      m,
      (a, y) => place(a, 0.055 * (of(a, 2) - y) + 0.1, y),
      s0,
      s1,
      (a) => of(a, 3),
      (a) => Math.min(l.step ? level : 1e9, of(a, 2)) - l.worn * 4,
    );
  }
}
function drum(m: Mesh, t: Drum, seed: number) {
  const L = m.lod,
    { c, r } = t,
    round = Math.PI * 2 * r,
    n = Math.max([24, 16, 10, 8][L], Math.ceil(round / (t.teeth || t.made ? [0.32, 0.48, 2.6, 6] : [0.6, 1, 2.6, 6])[L])),
    floor = t.top - WALK,
    /* the body stands a hand wider up to a ledge */ ledge = t.top - 2.9,
    at = (g: number, d: number, y: number): V => [c[0] + Math.sin(g) * (r + d), y, c[1] + Math.cos(g) * (r + d)],
    lean = (y: number) => 0.045 * (t.top - y) + (y < ledge ? 0.14 : 0),
    out = (g: number, y: number, e = 0): V => {
      const q = at(g, lean(y), y);
      return at(g, lean(y) + e + belly(q[0], y, q[2], L), y);
    },
    ang = (i: number) => (i / n) * Math.PI * 2,
    crest = Array.from({ length: n + 1 }, (_, i) => {
      const g = ang(i % n),
        s = g * r,
        gone = Math.min(WALK - 0.05, fallen(s, t.worn, seed, L) * Math.min(1, Math.min(i, n - i) / 2 + 0.3));
      let y = t.top - gone + (gone < 0.8 ? tooth(s, t.teeth ?? 0, seed, L) : 0);
      if (t.made) y = t.top - (L < 2 && (s / 1.35) % 1 < 0.3 ? 0.6 : 0);
      return y;
    }),
    foot = t.g - DEEP,
    rows = [6, 3, 1, 1][L],
    weather = (_: number, q: V): P => [q[1] - t.g, t.top - q[1]];
  m.seed += 53;
  if (L > 2) {
    skin(m, n, 1, (i, j) => out(ang(i), j ? crest[i] : foot), (i, _, q) => [ang(i) * r, q[1]], 'rubble', 1, weather);
    m.flat(Array.from({ length: n }, (_, i) => [at(ang(i), 0.1, 0)[0], at(ang(i), 0.1, 0)[2]] as P), t.top - 0.3, 'earth');
    return;
  }
  skin(m, n, rows, (i, j) => out(ang(i), mix(foot, ledge - 0.001, j / rows)), (i, _, q) => [ang(i) * r, q[1]], 'rubble', 1, weather);
  skin(m, n, 1, (i, j) => out(ang(i), j ? ledge : ledge - 0.001), (i, j) => [ang(i) * r, j * 0.14], 'rubble', 1);
  skin(m, n, L ? 1 : 2, (i, j) => out(ang(i), mix(ledge, crest[i], j / (L ? 1 : 2))), (i, _, q) => [ang(i) * r, q[1]], t.made ? 'brown' : 'rubble', t.made ? 0.8 : 1, t.made ? undefined : weather);
  skin(m, n, 1, (i, j) => (j ? at(ang(i), -PARAPET, crest[i]) : out(ang(i), crest[i])), (i, j) => [ang(i) * r, j * PARAPET], t.made ? 'tin' : 'earth', 1);
  skin(m, n, 1, (i, j) => at(-ang(i), -PARAPET, j ? crest[n - i] : floor), (i, _, q) => [ang(i) * r, q[1]], 'rubble', 0.82);
  m.flat(Array.from({ length: n }, (_, i) => [at(ang(i), 0.02 - PARAPET, 0)[0], at(ang(i), 0.02 - PARAPET, 0)[2]] as P), floor, 'earth', 0.88);
  pegs(m, (a, y) => out(a / r, y, 0.03), 0, round, () => t.g, () => ledge);
  if (t.crack === undefined || L > 1) return;
  /* the split, wide above and lost in the stones below */
  const N = 60,
    y0 = mix(t.g, t.top, 0.2),
    mid = (j: number) => t.crack! + ((wave(j * 0.17, 91) - 0.5) * 2 + (wave(j * 0.8, 92) - 0.5) * 0.7) / r,
    half = (j: number) => (0.02 + 0.09 * (j / N) + 0.13 * wave(j * 0.45, 93) * wave(j * 1.7, 94)) / r,
    y = (j: number) => mix(y0, t.top - 0.9, j / N);
  for (let j = 0; j < N; j++)
    m.quad(
      [out(mid(j) - half(j), y(j), 0.07), out(mid(j) + half(j), y(j), 0.07), out(mid(j + 1) + half(j + 1), y(j + 1), 0.07), out(mid(j + 1) - half(j + 1), y(j + 1), 0.07)],
      [0, 0, 1, 0, 1, 1, 0, 1],
      'dark',
    );
  /* bands of steel hold it together since the works of the 2020s */
  for (const f of [0.35, 0.52, 0.69])
    skin(m, n, 1, (i, j) => out(ang(i), mix(t.g, t.top, f) + j * 0.1, 0.09), (i, j) => [ang(i) * r, j * 0.1], 'dark', 0.8);
}
/** A boulder: a ball pushed out of shape, flat faces, half in the ground. */
export function boulder(m: Mesh, x: number, z: number, y: number, size: number, seed: number, pale = false, skin: Skin = 'rock') {
  const less = Math.min(3, m.lod + (size < 1.5 ? 1 : 0)),
    nu = [13, 8, 5, 4][less],
    nv = [7, 5, 3, 2][less],
    turn = hash(seed) * 6.28,
    [a, b, c] = [0.75 + 0.5 * hash(seed + 1), 0.5 + 0.35 * hash(seed + 2), 0.55 + 0.35 * hash(seed + 3)],
    at = (i: number, j: number): V => {
      const g = ((i % nu) / nu) * Math.PI * 2,
        e = (j / nv) * Math.PI - Math.PI / 2,
        /* cut flat on a few sides */ k = Math.min(1, 0.62 + 0.55 * wave(j % nv ? (i % nu) * 0.7 + j * 1.3 : j, seed)) * size * (j % nv ? 0.84 + 0.32 * hash(seed + (i % nu) * 7.3 + j * 3.1) : 1),
        u = Math.cos(e) * Math.sin(g) * a * k,
        w = Math.cos(e) * Math.cos(g) * c * k;
      return [x + u * Math.cos(turn) + w * Math.sin(turn), y + Math.sin(e) * b * k, z - u * Math.sin(turn) + w * Math.cos(turn)];
    };
  m.seed += 17;
  for (let i = 0; i < nu; i++)
    for (let j = 1; j < nv; j++) {
      const q: [V, V, V, V] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      m.quad(q, q.flatMap((v) => [v[0] + v[1] * 0.6, v[2] + v[1] * 0.6]), skin, pale ? 0.58 : 0.95);
    }
}
export function build(b: Block, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  LINES.forEach((l, i) => l.id === b && wall(m, l, i * 11 + 3));
  DRUMS.forEach((t, i) => t.id === b && drum(m, t, i * 13 + 200));
  for (let i = 0; i < ROCKS.length; i += 4) {
    const [x, z, y, s] = ROCKS.slice(i, i + 4),
      size = Math.abs(s);
    if ((x < 5290 ? 'west' : 'south') === b && (lod < 3 || size > 1.2)) boulder(m, x, z, y, size, i, s < 0);
  }
  return m.data();
}
