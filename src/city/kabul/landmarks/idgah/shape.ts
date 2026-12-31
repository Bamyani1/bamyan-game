/** Id Gah mosque, its terrace and the park before it, as triangles. No writing and no flags on it. */
import { bow, Mesh, Wall, type Hole, type Lod, type Look, type V } from '../khishti/mesh';
import { ART, METRES } from './art';
import { ACROSS, ALONG, BACK, BAY, BAYS, DOME, DRIVE, EAVE, END, FROM, FRONT, GATE, HALL, LAWN, NARROW, NOTCH, PARK, SQUARE, SQUARES, STEPS, TERRACE, WING } from './plan';
const { PLASTER, FRIEZE, RELIEF, SIGN, SHEET, SLABS, RUBBLE, TIN, PATH, STONE, WINDOW, LANTERN } = ART;
const GOLD = { tint: 0xf2d9a4 },
  DEEP = { tint: 0xeccb8c },
  PALE = { tint: 0xf0eadc },
  EDGE = { tint: 0xf4d898 },
  WHITE = { tint: 0xf0f1f2 },
  /** render of the towers behind, never painted again */ WORN = { tint: 0xb09d7e },
  RED = { tint: 0x683533 },
  IRON = { tint: 0x4a4644 };
const seg = (m: Mesh, ...n: [number, number, number]) => n[m.lod];
const curve = (w: Wall, h: Hole) => w.curve(h, seg(w.m, 14, 8, 4));
/** The wall over the arches from their feet up; below its foot the caller sets the piers. */
export function over(w: Wall, a0: number, a1: number, y0: number, y1: number, holes: Hole[], art: number, o: Look = {}) {
  const e = w.m.metres[art],
    put = (q: [number, number][]) =>
      w.m.poly(
        q.map((p) => w.at(p[0], p[1])),
        q.flatMap((p) => [p[0] / e, p[1] / e]),
        art,
        o,
      );
  let from = a0;
  for (const h of holes) {
    w.rect(from, h.c - h.w, y0, y1, 0, art, o);
    const c = curve(w, h);
    for (let i = 0; i + 1 < c.length; i++) put([[c[i][0], c[i][1]], [c[i + 1][0], c[i + 1][1]], [c[i + 1][0], y1], [c[i][0], y1]]);
    from = h.c + h.w;
  }
  w.rect(from, a1, y0, y1, 0, art, o);
}
/** Jambs and vault of an opening from depth d0 back to d1. */
export function reveal(w: Wall, h: Hole, d0: number, d1: number, o: Look) {
  const c = curve(w, h),
    ring = [[h.c + h.w, h.y], [h.c - h.w, h.y], ...c, [h.c + h.w, h.y]].slice(1),
    t = (d0 - d1) / 2;
  for (let i = 0; i + 1 < ring.length; i++) {
    const [p, q] = [ring[i], ring[i + 1]],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2;
    if (l > 1e-3) w.m.poly([w.at(p[0], p[1], d0), w.at(p[0], p[1], d1), w.at(q[0], q[1], d1), w.at(q[0], q[1], d0)], [0, 0, t, 0, t, l, 0, l], STONE, { ao: 0.75, ...o });
  }
}
/** A raised band round an arch, down to its foot. */
export function hoop(w: Wall, h: Hole, wide: number, d: number, o: Look) {
  const c = curve(w, h),
    out = curve(w, { ...h, w: h.w + wide, top: h.top + wide * 1.25 }),
    I = [[h.c - h.w, h.y], ...c, [h.c + h.w, h.y]],
    O = [[h.c - h.w - wide, h.y], ...out, [h.c + h.w + wide, h.y]];
  for (let i = 0; i + 1 < I.length; i++) {
    const [a, b, p, q] = [I[i], I[i + 1], O[i], O[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    if (l < 1e-3) continue;
    w.m.poly([w.at(p[0], p[1], d), w.at(a[0], a[1], d), w.at(b[0], b[1], d), w.at(q[0], q[1], d)], [0, 0, wide / 2, 0, wide / 2, l, 0, l], STONE, o);
    if (w.m.lod) continue;
    w.m.poly([w.at(p[0], p[1]), w.at(p[0], p[1], d), w.at(q[0], q[1], d), w.at(q[0], q[1])], [0, 0, 0.05, 0, 0.05, l, 0, l], STONE, o);
    w.m.poly([w.at(a[0], a[1], d), w.at(a[0], a[1], -0.02), w.at(b[0], b[1], -0.02), w.at(b[0], b[1], d)], [0, 0, 0.05, 0, 0.05, l, 0, l], STONE, { ...o, ao: 0.8 });
  }
}
/** Four raised bars round a field. */
export function frame(w: Wall, a0: number, a1: number, y0: number, y1: number, t: number, d: number, o: Look) {
  if (w.m.lod > 1) return;
  w.slab(a0, a0 + t, y0, y1, 0, d, STONE, o);
  w.slab(a1 - t, a1, y0, y1, 0, d, STONE, o);
  w.slab(a0 + t, a1 - t, y0, y0 + t, 0, d, STONE, o);
  w.slab(a0 + t, a1 - t, y1 - t, y1, 0, d, STONE, o);
}
/** Under and over the row of arches. */
const ARCH = { w: 1.77, spring: 3.5, top: 5.36, sharp: 0.2 };
function row(m: Mesh, z0: number, z1: number, x = 0) {
  const w = new Wall(m, x, z1, x, z0),
    L = w.len,
    n = Math.round(L / BAY),
    holes = Array.from({ length: n }, (_, i): Hole => ({ c: BAY * (i + 0.5), y: 0, ...ARCH }));
  over(w, 0, L, ARCH.spring, 5.72, holes, RELIEF, PALE);
  for (let i = 0; i <= n; i++) {
    const c = BAY * i,
      a = Math.max(0, c - (BAY / 2 - ARCH.w)),
      b = Math.min(L, c + (BAY / 2 - ARCH.w));
    w.rect(a, b, 0, ARCH.spring, 0, PLASTER, PALE);
    if (i && i < n && m.lod < 2) {
      w.rect(c - 0.43, c + 0.43, 0.75, 3.75, 0.05, PLASTER, DEEP);
      frame(w, c - 0.5, c + 0.5, 0.68, 3.82, 0.07, 0.08, PALE);
    }
  }
  for (const h of holes) {
    if (m.lod === 2) {
      w.fill(h, -0.06, WINDOW, { ao: 0.9 }, 4);
      continue;
    }
    hoop(w, h, 0.16, 0.07, PALE);
    reveal(w, h, 0, -0.34, PALE);
    w.fill(h, -0.34, WINDOW, { ao: 0.85 }, seg(m, 14, 8, 4));
  }
  cornice(w, 0, L);
}
function cornice(w: Wall, a0: number, a1: number) {
  const n = Math.round((a1 - a0) / 0.9);
  w.rect(a0, a1, 5.72, 5.99, 0.05, STONE, PALE);
  w.rect(a0, a1, 5.99, 6.88, 0.09, FRIEZE, { ...PALE, uv: [0, 0, n, 1] });
  if (w.m.lod < 2) {
    w.slab(a0, a1, 5.68, 5.76, 0, 0.1, STONE, PALE);
    w.slab(a0, a1, 5.93, 6.01, 0, 0.14, STONE, PALE);
  }
  w.slab(a0, a1, 6.88, EAVE, -0.3, 0.2, STONE, EDGE);
}
/** A slim eight-sided tower: shaft, a storey of blind arches, neck, bulb with pointed leaves, a spike. */
interface Tower {
  x: number;
  z: number;
  r: number;
  foot: number;
  /** storey of arches from, to; middle of the bulb; its tip */ low: number;
  high: number;
  bulb: number;
  tip: number;
  /** a stepped red cap instead of the tip */ cap?: boolean;
}
function tower(m: Mesh, t: Tower) {
  const { x, z, r, low, high, bulb } = t,
    n = seg(m, 8, 8, 6),
    round = seg(m, 20, 10, 6),
    a0 = Math.PI / n,
    R = r * 1.18,
    N = r * 0.9,
    B = r * 1.26,
    V = 0.54;
  m.turned(x, z, [r, t.foot, r, low - 0.4, R * 1.04, low - 0.1, R * 1.04, low, R, low], n, PLASTER, { ...GOLD, a0, flat: true });
  m.turned(x, z, [R * 0.9, low, R * 0.9, high - 0.05], n, STONE, { ...DEEP, a0, ao: 0.8 });
  if (m.lod < 2) {
    const p = (i: number): [number, number] => [x + Math.sin(a0 - (i * Math.PI) / 4) * R, z + Math.cos(a0 - (i * Math.PI) / 4) * R];
    for (let i = 0; i < 8; i++) {
      const [q, s] = [p(i), p(i + 1)],
        w = new Wall(m, s[0], s[1], q[0], q[1]),
        L = w.len,
        h: Hole = { c: L / 2, w: L * 0.32, y: low, spring: high - 0.62, top: high - 0.18 };
      w.rect(0, L * 0.18, low, h.spring, 0, STONE, GOLD);
      w.rect(L * 0.82, L, low, h.spring, 0, STONE, GOLD);
      over(w, 0, L, h.spring, high, [h], STONE, GOLD);
      if (m.lod) continue;
      reveal(w, h, 0, -0.1, GOLD);
      /* a round leaf over each arch */ w.fill({ c: L / 2, w: L * 0.5, y: high - 0.16, spring: high - 0.04, top: high + 0.15, sharp: 0 }, 0.05, STONE, EDGE, 8);
    }
  } else m.turned(x, z, [R, low, R, high], n, STONE, { ...GOLD, a0 });
  m.turned(x, z, [R, high - 0.01, R * 1.03, high + 0.05, N, high + 0.1, N, bulb - V * 0.68], round, STONE, GOLD);
  const prof: number[] = [],
    k = seg(m, 9, 6, 3);
  for (let i = 0; i <= k; i++) {
    const a = -0.76 + (i / k) * 1.72;
    prof.push(B * Math.cos(a), bulb + V * Math.sin(a));
  }
  const top = prof[prof.length - 1],
    lip = prof[prof.length - 2];
  if (t.cap) {
    /* straight up to the red block, no second curve */ prof.splice(0, prof.length, N, bulb - V * 0.69, B, bulb - 0.08, B * 0.95, bulb + 0.06, r * 0.62, bulb + 0.5, r * 0.5, bulb + 0.66);
    m.turned(x, z, prof, round, STONE, WORN);
    m.turned(x, z, [r * 0.46, bulb + 0.6, r * 0.46, bulb + 1.3, 0.04, bulb + 1.32, 0.03, t.tip, 0, t.tip], 8, STONE, RED);
    return;
  }
  m.turned(x, z, prof, round, STONE, GOLD);
  /* leaves over the bulb */ if (!m.lod)
    for (let i = 0; i < 8; i++) {
      const at = (j: number, rr: number, y: number): V => {
        const a = ((i + j) / 8) * Math.PI * 2;
        return [x + Math.sin(a) * rr, y, z + Math.cos(a) * rr];
      };
      m.poly([at(0, lip * 1.05, top + 0.02), at(0.5, lip * 1.3, top - 0.16), at(1, lip * 1.05, top + 0.02)], [0, 0, 0.1, 0, 0.1, 0.1], STONE, EDGE);
    }
  m.turned(x, z, [lip * 1.1, top - 0.01, lip * 0.6, top + 0.16, 0.1, top + 0.42, 0.045, top + 0.56, 0.03, t.tip, 0, t.tip], seg(m, 12, 8, 4), STONE, EDGE);
}
/** The lower screen beside the gate. s: -1 to the north, 1 to the south. */
function wing(m: Mesh, s: number) {
  const lo = GATE.z,
    hi = WING.z,
    w = s > 0 ? new Wall(m, WING.x, hi, WING.x, lo) : new Wall(m, WING.x, -lo, WING.x, -hi),
    L = hi - lo,
    /* metres from the middle of the gate to metres along the wall */ a = (z: number) => (s > 0 ? hi - z : z - lo),
    span = (p: number, q: number): [number, number] => [Math.min(a(p), a(q)), Math.max(a(p), a(q))],
    h: Hole = { c: a(10.28), w: 1.9, y: 0, spring: 3.6, top: 5.53, sharp: 0.2 },
    [f0, f1] = span(8.05, 12.51);
  w.rect(0, h.c - h.w, 0, h.spring, 0, PLASTER, GOLD);
  w.rect(h.c + h.w, L, 0, h.spring, 0, PLASTER, GOLD);
  over(w, f0, f1, h.spring, 6.14, [h], RELIEF, GOLD);
  w.rect(0, f0, h.spring, 6.14, 0, PLASTER, GOLD);
  w.rect(f1, L, h.spring, 6.14, 0, PLASTER, GOLD);
  w.rect(0, L, 6.14, WING.top, 0, PLASTER, GOLD);
  frame(w, f0 - 0.1, f1 + 0.1, 0, 6.26, 0.12, 0.07, EDGE);
  hoop(w, h, 0.16, 0.06, EDGE);
  reveal(w, h, 0, -0.5, GOLD);
  w.fill(h, -0.5, WINDOW, { ao: 0.8 }, seg(m, 14, 8, 4));
  w.slab(0, L, 6.5, 6.78, 0, 0.12, STONE, EDGE);
  const [b0, b1] = span(7.7, 13.21);
  w.rect(b0, b1, 6.9, 8.4, 0.04, SIGN, { uv: [0, 0, 2, 1] });
  frame(w, b0 - 0.08, b1 + 0.08, 6.82, 8.48, 0.08, 0.1, EDGE);
  w.slab(0, L, 8.6, WING.top, -0.6, 0.18, STONE, EDGE);
  const back = s > 0 ? new Wall(m, WING.back, lo, WING.back, hi) : new Wall(m, WING.back, -hi, WING.back, -lo);
  back.rect(0, L, EAVE - 0.1, WING.top, 0, PLASTER, GOLD);
  const end = s > 0 ? new Wall(m, WING.back - 0.7, hi, WING.x, hi) : new Wall(m, WING.x, -hi, WING.back - 0.7, -hi);
  end.rect(0, end.len, 0, EAVE + 0.1, 0, PLASTER, GOLD);
  const up = s > 0 ? new Wall(m, WING.back, hi, WING.x, hi) : new Wall(m, WING.x, -hi, WING.back, -hi);
  up.rect(0, up.len, EAVE, WING.top, 0.01, PLASTER, GOLD);
}
/** The high gate with its shallow vaulted niche. */
function gate(m: Mesh) {
  const { x, z: Z, top, back } = GATE,
    w = new Wall(m, x, Z, x, -Z),
    L = 2 * Z,
    c = Z,
    h: Hole = { c, w: 3.73, y: 0, spring: 6.2, top: 9.69, sharp: 0.5 },
    I = 4.03;
  w.rect(0, c - I, 0, top, 0, PLASTER, GOLD);
  w.rect(c + I, L, 0, top, 0, PLASTER, GOLD);
  w.rect(c - I, c - h.w, 0, h.spring, 0, PLASTER, GOLD);
  w.rect(c + h.w, c + I, 0, h.spring, 0, PLASTER, GOLD);
  over(w, c - I, c + I, h.spring, 10.42, [h], RELIEF, GOLD);
  w.rect(c - I, c + I, 10.42, top, 0, PLASTER, GOLD);
  hoop(w, h, 0.24, 0.1, EDGE);
  frame(w, c - I - 0.14, c + I + 0.14, 0, 10.58, 0.16, 0.12, EDGE);
  for (const s of [-1, 1]) {
    const p = c + s * 5.42,
      e = c + s * 5.52;
    for (const [y0, y1, arch] of [[0.7, 4.36, true], [4.72, 6.2, false], [7.75, 10.75, true]] as const) {
      frame(w, p - 0.85, p + 0.85, y0, y1, 0.09, 0.07, EDGE);
      if (m.lod > 1) continue;
      if (!arch) w.rect(p - 0.7, p + 0.7, y0 + 0.14, y1 - 0.14, 0.012, PLASTER, DEEP);
      else {
        const n: Hole = { c: p, w: 0.6, y: y0 + 0.14, spring: y1 - 0.95, top: y1 - 0.3, sharp: 0.3 };
        w.fill(n, 0.012, STONE, DEEP, seg(m, 12, 6, 2));
        if (!m.lod) hoop(w, n, 0.06, 0.05, EDGE);
      }
    }
    if (m.lod < 2)
      for (const [y0, y1, d] of [[6.72, 6.86, 0.2], [6.86, 7.24, 0.12], [7.24, 7.4, 0.22]] as const) w.slab(e - 1.42, e + 1.42, y0, y1, 0, d, STONE, y1 - y0 < 0.2 ? EDGE : GOLD);
  }
  w.rect(0.3, L - 0.3, 11.1, 12.52, 0.04, SIGN, { uv: [0, 0, 4, 1] });
  frame(w, 0.2, L - 0.2, 11, 12.62, 0.1, 0.1, EDGE);
  w.slab(-0.1, L + 0.1, 10.78, 10.96, 0, 0.14, STONE, EDGE);
  w.slab(-0.12, L + 0.12, 12.68, top, back - x, 0.24, STONE, EDGE);
  for (const s of [-1, 1]) {
    const q = s > 0 ? new Wall(m, back, Z, x, Z) : new Wall(m, x, -Z, back, -Z);
    q.rect(0, q.len, 0, 12.75, 0, PLASTER, GOLD);
    /* between the gate and the screen beside it */ const r = s > 0 ? new Wall(m, WING.back, Z, back, Z) : new Wall(m, back, -Z, WING.back, -Z);
    r.rect(0, r.len, 0, WING.top, 0, PLASTER, GOLD);
  }
  new Wall(m, back, -Z, back, Z).rect(0, L, HALL.top - 0.2, 12.75, 0, PLASTER, GOLD);
  /* the niche: three sides under a vault of three sails that meet at the point of the arch */ reveal(w, h, 0, -0.35, WHITE);
  const X = x - 0.35,
    K = x - 1.1,
    n = seg(m, 10, 6, 3),
    ledge = 6.28,
    side = 1.95,
    corners: V[] = [[X, 0, h.w], [K, 0, side], [K, 0, -side], [X, 0, -h.w]],
    tip: V = [X, h.top, 0];
  for (let i = 0; i < 3; i++) {
    const f = new Wall(m, corners[i][0], corners[i][2], corners[i + 1][0], corners[i + 1][2]),
      l = f.len;
    f.rect(0, l, 0, ledge, 0, PLASTER, WHITE);
    if (m.lod > 1) continue;
    const g: Hole = { c: l / 2, w: l * 0.36, y: 0.02, spring: 3.7, top: 5.1 };
    f.slab(0, l, ledge - 0.12, ledge, 0, 0.07, STONE, WHITE);
    if (i === 1) {
      /* the closed door, two white leaves */ f.fill(g, 0.015, STONE, { tint: 0xe2e5e7 }, seg(m, 14, 8, 2));
      f.slab(l / 2 - 0.05, l / 2 + 0.05, 0.02, 5, 0, 0.05, STONE, WHITE);
      f.slab(l / 2 - g.w, l / 2 + g.w, 2.13, 2.22, 0, 0.05, STONE, WHITE);
    } else f.slab(0.1, l - 0.1, 2.13, 2.22, 0, 0.05, STONE, WHITE);
    hoop(f, g, 0.07, 0.05, WHITE);
  }
  /** along a rib: from a corner of the ledge up to the tip, with a belly */ const rib = (z: number, t: number): V => {
      const s = 1 - t;
      return [K + (X - K) * t ** 1.6, ledge + (tip[1] - ledge) * bow(s, 0.45), z * s];
    },
    rim = (s: number, t: number): V => [X, h.spring + (h.top - h.spring) * bow(1 - t, h.sharp), s * h.w * (1 - t)],
    sail = (p: V, q: V, r: V, u: V, o: Look) => w.m.poly([p, q, r, u], [0, 0, 0.6, 0, 0.6, 0.4, 0, 0.4], STONE, o);
  for (let i = 0; i < n; i++) {
    const [t, u] = [i / n, (i + 1) / n],
      o = { ...WHITE, ao: 0.8 };
    sail(rib(side, t), rib(-side, t), rib(-side, u), rib(side, u), o);
    sail(rim(1, t), rib(side, t), rib(side, u), rim(1, u), o);
    sail(rib(-side, t), rim(-1, t), rim(-1, u), rib(-side, u), o);
  }
  w.m.lie([[K, 0.02, -side], [K, 0.02, side], [x, 0.02, h.w], [x, 0.02, -h.w]], SLABS, { tint: 0xe4e2dc });
}
/** The domed hall behind the gate. */
function hall(m: Mesh) {
  const { x, back, z, top } = HALL,
    y0 = -1.8;
  for (const s of [-1, 1]) {
    const w = s > 0 ? new Wall(m, back, z, x, z) : new Wall(m, x, -z, back, -z),
      a = (X: number) => (s > 0 ? X - back : x - X);
    w.rect(0, w.len, y0, top - 0.3, 0, PLASTER, DEEP);
    w.slab(0, w.len, top - 0.3, top, -0.4, 0.14, STONE, EDGE);
    if (m.lod > 1) continue;
    const h: Hole = { c: a(-0.68), w: 0.56, y: 8.96, spring: 9.1, top: 9.55 };
    w.fill(h, 0.015, STONE, { tint: 0x5b4a36 }, seg(m, 10, 6, 2));
    for (const X of [-3.2, -6.95, -10.75]) {
      w.slab(a(X) - 0.17, a(X) + 0.17, 9.35, 9.5, 0, 0.3, STONE, IRON);
      w.slab(a(X) - 0.05, a(X) + 0.05, EAVE + 0.2, 9.4, 0, 0.1, STONE, { tint: 0x94733f });
    }
  }
  const b = new Wall(m, back, -z, back, z);
  b.rect(0, b.len, y0, top - 0.3, 0, PLASTER, DEEP);
  b.slab(-0.14, b.len + 0.14, top - 0.3, top, -0.4, 0.14, STONE, EDGE);
  m.lie([[back, top - 0.05, -z], [back, top - 0.05, z], [x, top - 0.05, z], [x, top - 0.05, -z]], SHEET, { tint: 0xe4e7e6 });
  const D = DOME,
    prof = m.lod === 2 ? [D.r, D.y, 3.6, 11.8, 0.95, D.top] : [D.r + 0.1, D.y - 0.1, 5.9, 10.3, 5.1, 10.95, 3.9, 11.8, 2.7, 12.6, 1.7, 13.14, 0.95, D.top];
  m.turned(D.x, 0, prof, seg(m, 48, 28, 12), TIN, { round: 14 });
  const o = { a0: Math.PI / 8 };
  if (m.lod < 2) {
    m.turned(D.x, 0, [0.95, D.top - 0.02, 0.7, D.top + 0.16, 0.5, D.top + 0.2], 8, STONE, { tint: 0xc6d2da, ...o });
    m.turned(D.x, 0, [0.5, D.top + 0.2, 0.5, 14.95], 8, LANTERN, { round: 8, ...o });
    m.turned(D.x, 0, [0.5, 14.9, 0.6, 15.02, 0.6, 15.1, 0.46, 15.14], 8, STONE, { ...RED, ...o });
    m.turned(D.x, 0, [0.45, 15.12, 0.46, 15.3, 0.36, 15.54, 0.18, 15.7, 0.03, 15.76, 0.02, 16.5, 0, 16.5], seg(m, 14, 8, 6), STONE, RED);
  } else {
    m.turned(D.x, 0, [0.52, D.top, 0.52, 14.95], 5, STONE, { tint: 0x9fb2c1 });
    m.turned(D.x, 0, [0.58, 14.95, 0.45, 15.4, 0, 15.8], 5, STONE, RED);
  }
  /* the back of the niche's old vault under a sloping roof */ const p: [number, number][] = [[GATE.back, 11.55], [-1.2, 11.55], [-3.8, 12.42]],
    Z = 5.3;
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const [q, r] = [p[i], p[i + 1]],
        f: V[] = [[r[0], top - 0.1, s * Z], [q[0], top - 0.1, s * Z], [q[0], q[1], s * Z], [r[0], r[1], s * Z]],
        u = (q[0] - r[0]) / 3;
      m.poly(s > 0 ? f : [f[1], f[0], f[3], f[2]], [0, 0, u, 0, u, 0.6, 0, 0.6], PLASTER, DEEP);
    }
  for (let i = 0; i < 2; i++) m.lie([[p[i + 1][0] - (i ? 0.2 : 0), p[i + 1][1] + (i ? 0.07 : 0), -Z - 0.15], [p[i + 1][0] - (i ? 0.2 : 0), p[i + 1][1] + (i ? 0.07 : 0), Z + 0.15], [p[i][0], p[i][1], Z + 0.15], [p[i][0], p[i][1], -Z - 0.15]], SHEET, { tint: 0xe8e2d2 });
  new Wall(m, -3.8, -Z, -3.8, Z).rect(0, 2 * Z, top - 0.1, 12.42, 0, PLASTER, DEEP);
}
/** Roof of one half with its two rows of low domes, the back and the end. s: -1 to the north, 1 to the south. */
function half(m: Mesh, s: number) {
  const z0 = s > 0 ? HALL.z : -END,
    z1 = s > 0 ? END : -HALL.z,
    top = EAVE + 0.16,
    o = { tint: 0xdfe3e3 };
  row(m, s > 0 ? FROM : -FRONT, s > 0 ? FRONT : -FROM);
  row(m, s > 0 ? FRONT : -END, s > 0 ? END : -FRONT, NOTCH);
  const side = s > 0 ? new Wall(m, NOTCH, FRONT, 0, FRONT) : new Wall(m, 0, -FRONT, NOTCH, -FRONT);
  side.rect(0, side.len, 0, 5.72, 0, PLASTER, PALE);
  cornice(side, 0, side.len);
  const f0 = s > 0 ? z0 : -FRONT,
    f1 = s > 0 ? FRONT : z1;
  for (const [a, b, p, q, c, d] of [[-0.3, EAVE - 0.02, -1.4, top, f0, f1], [-1.4, top, NOTCH, top, f0, f1], [NOTCH, top, -11.4, top, z0, z1], [-11.4, top, BACK, EAVE - 0.05, z0, z1]]) m.lie([[p, q, c], [p, q, d], [a, b, d], [a, b, c]], SHEET, o);
  /* the edge of the raised roof at the step */ for (const w of s > 0 ? [new Wall(m, NOTCH, FRONT, -0.8, FRONT), new Wall(m, NOTCH, END, NOTCH, FRONT)] : [new Wall(m, -0.8, -FRONT, NOTCH, -FRONT), new Wall(m, NOTCH, -FRONT, NOTCH, -END)]) w.rect(0, w.len, EAVE, top, -0.02, STONE, o);
  const at = [10.3, ...Array.from({ length: BAYS }, (_, i) => FROM + BAY * (i + 0.5))],
    n = seg(m, 14, 8, 5);
  for (const z of at)
    for (const x of [-2.9, -8.05]) {
      if (x > NOTCH && z > FRONT) continue;
      m.turned(x, s * z, m.lod === 2 ? [1.45, top - 0.03, 0.6, top + 0.15, 0, top + 0.44] : [1.52, top - 0.03, 1.36, top + 0.04, 0.95, top + 0.1, 0.6, top + 0.16, 0.5, top + 0.24, 0.28, top + 0.37, 0.1, top + 0.45], n, STONE, { tint: 0xf4f6f6 });
      if (m.lod < 2) m.turned(x, s * z, [0.1, top + 0.44, 0.1, top + 0.52, 0.03, top + 0.6, 0.02, top + 0.8, 0, top + 0.8], seg(m, 6, 4, 3), STONE, { tint: 0xd8dcdc });
    }
  const back = new Wall(m, BACK, z0, BACK, z1);
  back.rect(0, back.len, -1.8, EAVE - 0.25, 0, PLASTER, PALE);
  back.slab(0, back.len, EAVE - 0.25, EAVE, -0.3, 0.14, STONE, EDGE);
  if (m.lod < 2)
    for (let i = 0; i <= BAYS; i++) {
      const z = s * (FROM + BAY * i),
        a = Math.min(back.len - 0.35, Math.max(0.35, z - z0));
      back.slab(a - 0.35, a + 0.35, -1.8, EAVE - 0.25, 0, 0.16, PLASTER, PALE);
      if (i < BAYS) back.fill({ c: s * (FROM + BAY * (i + 0.5)) - z0, w: 0.55, y: 4.1, spring: 5.1, top: 5.6 }, 0.015, STONE, { tint: 0x56605c }, seg(m, 8, 5, 2));
    }
  const e = s > 0 ? new Wall(m, BACK, END, NOTCH, END) : new Wall(m, NOTCH, -END, BACK, -END);
  e.rect(0, e.len, -1.8, EAVE - 0.25, 0, PLASTER, PALE);
  e.slab(-0.14, e.len + 0.14, EAVE - 0.25, EAVE + 0.02, -0.3, 0.2, STONE, EDGE);
  /* over the slope of the roof */ e.rect(0.8, e.len, EAVE, top, -0.02, STONE, o);
}
export function mosque(lod: Lod) {
  const m = new Mesh(lod, METRES);
  for (const s of [-1, 1]) {
    half(m, s);
    wing(m, s);
    tower(m, { x: 2.57, z: s * 7.5, r: 0.58, foot: 0, low: 14.4, high: 16.08, bulb: 17.02, tip: 18.75 });
    tower(m, { x: 1.05, z: s * 14.12, r: 0.58, foot: 0, low: 10.56, high: 12.06, bulb: 12.86, tip: 14.1 });
    tower(m, { x: -14.7, z: s * 7.1, r: 0.52, foot: 10, low: 12.65, high: 13.78, bulb: 14.55, tip: 16.6, cap: true });
    tower(m, { x: -13.4, z: s * 14.2, r: 0.52, foot: 7, low: 10.35, high: 11.35, bulb: 12.12, tip: 13.2 });
    for (const [x, z] of [[0.25, FRONT + 0.1], [BACK + 0.1, END + 0.1]]) tower(m, { x, z: s * z, r: 0.54, foot: -1.8, low: 8.7, high: 9.9, bulb: 10.68, tip: 11.8 });
  }
  gate(m);
  hall(m);
  return m;
}
/** The terrace with its steps, the paths and the basin of the park. */
export function park(lod: Lod) {
  const m = new Mesh(lod, METRES),
    T = TERRACE,
    cap = { tint: 0xf1efe9 };
  m.lie([[BACK + 1, 0, -T.z], [BACK + 1, 0, T.z], [T.x, 0, T.z], [T.x, 0, -T.z]], SLABS, { tint: 0xf4f2ec });
  const foot = LAWN - 0.7,
    walls: [number, number, number, number, number][] = [
      [T.x, T.z, T.x, STEPS.z, 1],
      [T.x, -STEPS.z, T.x, -T.z, 1],
      [NOTCH, T.z, T.x, T.z, 0],
      [T.x, -T.z, NOTCH, -T.z, 0],
    ];
  for (const [a, b, c, d] of walls) {
    const w = new Wall(m, a, b, c, d);
    w.rect(0, w.len, foot, -0.13, 0, RUBBLE);
    w.slab(0, w.len, -0.13, 0.004, -0.02, 0.1, STONE, cap);
  }
  const s = new Wall(m, T.x, STEPS.z, T.x, -STEPS.z);
  if (lod < 2)
    for (let i = 1; i <= STEPS.n; i++) {
      const y = (LAWN / STEPS.n) * i;
      s.slab(0, s.len, i === STEPS.n ? LAWN - 0.3 : y - 0.4, y - LAWN / STEPS.n - 0.001, -0.1, STEPS.deep * i - STEPS.deep + 0.02, SLABS, { tint: 0xe6e3db });
    }
  else {
    const y = STEPS.deep * STEPS.n;
    m.poly([s.at(0, LAWN, y), s.at(s.len, LAWN, y), s.at(s.len, 0), s.at(0, 0)], [0, 0, 4, 0, 4, 0.7, 0, 0.7], SLABS, { tint: 0xe6e3db });
    for (const z of [1, -1]) {
      const p: V[] = [[T.x, LAWN, z * STEPS.z], [T.x + y, LAWN, z * STEPS.z], [T.x, 0, z * STEPS.z]];
      m.poly(z > 0 ? p : [p[1], p[0], p[2]], [0, 0, 1, 0, 0, 0.5], SLABS);
    }
  }
  /* paths: all in one plane with one picture laid by the metre, so that crossings show no seam */ const Y = LAWN + 0.045,
    lay = (x0: number, x1: number, z0: number, z1: number) => m.lie([[x0, Y, z0], [x0, Y, z1], [x1, Y, z1], [x1, Y, z0]], PATH),
    { far } = PARK,
    D = DRIVE,
    B = D.basin;
  lay(PARK.x - 1, 14, PARK.z0, PARK.z1);
  lay(T.x, 21, -13.5, 13.5);
  m.lie([[21, Y, -D.z], [21, Y, D.z], [far(D.z) + 1, Y, D.z], [far(-D.z) + 1, Y, -D.z]], PATH);
  for (const [z, x] of [[PARK.z0 + 0.8, 0.8], [PARK.z1 - 0.8, 0.8]]) lay(13, far(z), z - x, z + x);
  m.lie([[far(PARK.z0) - 1.7, Y, PARK.z0], [far(PARK.z1) - 1.7, Y, PARK.z1], [far(PARK.z1), Y, PARK.z1], [far(PARK.z0), Y, PARK.z0]], PATH);
  const G = SQUARE,
    /* from a to b, but not through the squares on its way */ gaps = (a: number, b: number, at: number[], r: number, put: (a: number, b: number) => void) => {
      for (const c of at.sort((p, q) => p - q)) {
        if (c - r > a) put(a, c - r);
        a = Math.max(a, c + r);
      }
      if (b > a) put(a, b);
    };
  for (const q of [-1, 1]) {
    for (const [z, t] of ACROSS)
      gaps(13, far(q * z) - 0.5, SQUARES.filter((e) => e[1] === q * z).map((e) => e[0]), G.x, (a, b) => lay(a, b, q * z - t, q * z + t));
    for (const [x, a, b] of ALONG)
      gaps(a, b > 130 && q > 0 ? 139 : b, SQUARES.filter((e) => e[0] === x && e[1] * q > 0).map((e) => e[1] * q), G.z, (c, d) => lay(x - NARROW, x + NARROW, q > 0 ? c : -d, q > 0 ? d : -c));
  }
  for (const [x, z] of SQUARES) {
    lay(x - G.x, x - G.in[0], z - G.z, z + G.z);
    lay(x + G.in[0], x + G.x, z - G.z, z + G.z);
    lay(x - G.in[0], x + G.in[0], z - G.z, z - G.in[1]);
    lay(x - G.in[0], x + G.in[0], z + G.in[1], z + G.z);
  }
  const rim = 0.35,
    high = 0.42,
    sides: [number, number, number, number][] = [[B.x1, B.z, B.x1, -B.z], [B.x0, -B.z, B.x0, B.z], [B.x0, B.z, B.x1, B.z], [B.x1, -B.z, B.x0, -B.z]];
  for (const [a, b, c, d] of sides) {
    const w = new Wall(m, a, b, c, d);
    w.slab(0, w.len, LAWN - 0.1, LAWN + high, -rim, 0, SLABS, { tint: 0xe2dfd6 });
    new Wall(m, w.at(w.len, 0, -rim)[0], w.at(w.len, 0, -rim)[2], w.at(0, 0, -rim)[0], w.at(0, 0, -rim)[2]).rect(0, w.len, LAWN, LAWN + high, 0, STONE, { tint: 0x9cc4cf, ao: 0.8 });
  }
  m.lie([[B.x0 + rim, Y + 0.05, -B.z + rim], [B.x0 + rim, Y + 0.05, B.z - rim], [B.x1 - rim, Y + 0.05, B.z - rim], [B.x1 - rim, Y + 0.05, -B.z + rim]], SLABS, { tint: 0x9cc4cf });
  if (lod < 2) for (let i = 0; i < 7; i++) m.turned(B.x0 + 4 + i * 7, 0, [0.16, LAWN, 0.14, LAWN + 0.3, 0.06, LAWN + 0.34, 0.05, LAWN + 0.62, 0, LAWN + 0.62], 8, STONE, IRON);
  return m;
}
