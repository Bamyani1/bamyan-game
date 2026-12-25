/** Building blocks of the named places: walls with openings, rooms you can walk into, and single things (furniture, yard gear). */
import { L, hex, rng, signBoard, type MB, type RGB } from '../mb';
import { fill, reveal, wallGrid, type Op } from '../house';
import type { Misc, Town } from '../layout';
export type Fn = (m: MB, o: Misc, T: Town, lod: number) => void;
export type Fr = MB['f'];
export const STEEL: RGB = [176, 180, 182],
  WHITE: RGB = [238, 236, 228],
  DARK: RGB = [48, 50, 52];
/** Ground height under a local point, relative to the frame. */
export const gnd = (f: Fr, T: Town, x: number, z: number) => T.height(f[0] + f[3] * x + f[9] * z, f[2] + f[5] * x + f[11] * z) - f[1];
export const keep = (m: MB) => [...m.f] as Fr;
/** Opening of an outer wall: side 0 front, 1 right, 2 back, 3 left; see = you look through it into a room. */
export interface Hole extends Op {
  see?: boolean;
  arch?: boolean;
}
export interface Skin {
  mat: number;
  tint: RGB;
  frame: RGB;
  win?: number;
  dtint?: RGB;
  base?: number;
  baseMat?: number;
  baseTint?: RGB;
}
/** Thin frame of a window or glass door you can look through. */
export function sash(m: MB, x0: number, y0: number, x1: number, y1: number, z: number, c: RGB, nx = 2, ny = 1) {
  const t = 0.05,
    a = z - 0.03,
    b = z + 0.03;
  m.mat(L.PLAIN, c);
  m.box(x0, y0, a, x0 + t, y1, b);
  m.box(x1 - t, y0, a, x1, y1, b);
  m.box(x0, y0, a, x1, y0 + t, b);
  m.box(x0, y1 - t, a, x1, y1, b);
  for (let i = 1; i < nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    m.box(x - 0.02, y0, a, x + 0.02, y1, b);
  }
  for (let i = 1; i < ny; i++) {
    const y = y0 + ((y1 - y0) * i) / ny;
    m.box(x0, y - 0.02, a, x1, y + 0.02, b);
  }
}
const CURT: RGB[] = [
  [226, 218, 200],
  [196, 176, 150],
  [150, 170, 176],
  [206, 196, 186],
  [176, 120, 104],
];
/** Four outer walls of a box w x d (front at z = 0, back at z = -d) from y0 to y1. */
export function shell(m: MB, oy: number, w: number, d: number, y0: number, y1: number, S: Skin, holes: (s: number, l: number) => Hole[], lod: number) {
  m.push();
  for (let s = 0; s < 4; s++) {
    const l = s % 2 ? d : w,
      H = lod < 2 ? holes(s, l) : [];
    m.mat(S.mat, S.tint).weather(oy, oy + y1);
    wallGrid(m, l, y0, y1, H, 6, 4, () => 0);
    if (S.base) {
      m.mat(S.baseMat ?? L.STONE, S.baseTint ?? [255, 250, 240]);
      let x = -0.06;
      const put = (a: number, b: number) => {
        if (b - a > 0.05) m.box(a, y0, 0, b, S.base!, 0.06, 1 | 2 | 4 | 16);
      };
      for (const h of H.filter((q) => q.y0 < S.base! - 0.01).sort((a, b) => a.x0 - b.x0)) {
        put(x, h.x0);
        x = h.x1;
      }
      put(x, l + 0.06);
    }
    for (const h0 of H) {
      const h: Hole = lod && h0.see ? { ...h0, see: false, t: h0.y0 < 0.2 ? 'd' : 'w' } : h0;
      m.weather();
      if (h.see) {
        m.mat(S.mat, S.tint, 0.92);
        if (lod < 2) reveal(m, h, 0.36, () => 0);
        if (!lod && h.y0 > 0.2) sash(m, h.x0, h.y0, h.x1, h.y1, -0.2, S.frame, h.x1 - h.x0 > 1.7 ? 3 : 2, 2);
        continue;
      }
      const dp = lod ? 0.03 : 0.16;
      m.mat(S.mat, S.tint, 0.85);
      if (!lod) reveal(m, h, dp, () => 0);
      fill(m, h, { frame: S.frame, win: S.win ?? L.WINALU, door: L.DOORMETAL, dtint: S.dtint ?? S.frame, mud: false }, dp, lod);
      if (h.t === 'w') {
        const q = ((h.x0 * 7.3 + h.y0 * 3.1 + s) * 0.618) % 1,
          W = h.x1 - h.x0,
          C = CURT[((q * 97) | 0) % CURT.length],
          c = q < 0.2 ? 0.98 : q < 0.75 ? 0.24 : 0.36,
          z = -dp + 0.012,
          g = m.glow;
        m.mat(L.CLOTH, C, 0.72).glow = h.lit * 0.5;
        if (c > 0.9) m.face(h.x0 + 0.05, h.y0 + 0.05, h.x1 - 0.05, h.y1 - 0.05, z, 0, 0, W * 2, 2);
        else {
          m.face(h.x0 + 0.05, h.y0 + 0.05, h.x0 + W * c, h.y1 - 0.05, z, 0, 0, W * c * 2, 2);
          if (q < 0.62) m.face(h.x1 - W * c, h.y0 + 0.05, h.x1 - 0.05, h.y1 - 0.05, z, 0, 0, W * c * 2, 2);
        }
        m.glow = g;
      }
    }
    m.weather();
    m.move(l, 0, 0).ry(Math.PI / 2);
  }
  m.pop();
}
/** Inside of a room x0..x1, z1 (back) .. -t (front): floor, ceiling, walls with the same openings as the shell. */
export function inside(
  m: MB,
  x0: number,
  x1: number,
  d: number,
  h: number,
  front: Hole[],
  back: Hole[] | null,
  wall: RGB,
  floor: number,
  ftint: RGB,
  dado?: RGB,
  wallMat: number = L.PLASTER,
  stripe?: RGB,
) {
  const g = m.glow,
    c = m.cast,
    t = 0.36;
  m.glow = 150;
  m.cast = 0;
  const z1 = -d + (back ? t : 0.2),
    z0 = -t;
  m.mat(floor, ftint, 0.8).tq(x0, 0.006, z0, x1, 0.006, z0, x1, 0.006, z1, x0, 0.006, z1);
  m.mat(L.PLASTER, [246, 245, 240], 0.7).tq(x0, h, z1, x1, h, z1, x1, h, z0, x0, h, z0);
  const flip = (H: Hole[], w: number) => H.map((q) => ({ ...q, x0: w - q.x1, x1: w - q.x0 })),
    W = x1 - x0;
  const face = (x: number, z: number, yaw: number, l: number, H: Hole[], k: number) => {
    m.push().move(x, 0, z).ry(yaw);
    m.mat(wallMat, wall, k);
    wallGrid(m, l, 0, h, H, 3, 3, () => 0);
    if (dado) {
      m.mat(L.PLAIN, dado, k);
      let a = 0;
      const put = (p: number, q: number) => {
        if (q - p > 0.05) m.face(p, 0, q, 1.15, 0.012);
      };
      for (const q of H.filter((e) => e.y0 < 0.4).sort((p, q) => p.x0 - q.x0)) {
        put(a, q.x0);
        a = q.x1;
      }
      let low = 9;
      for (const e of H) low = Math.min(low, e.y0 < 0.4 ? 9 : e.y0);
      if (low > 1.1) put(a, l);
      else {
        m.face(a, 0, l, low - 0.02, 0.012);
      }
    }
    if (stripe) m.mat(L.PLAIN, stripe, k).face(0, 2.78, l, 3.02, 0.012);
    m.mat(L.PLANKS, [120, 96, 74], k);
    let a = 0;
    for (const q of [...H.filter((e) => e.y0 < 0.05).sort((p, r) => p.x0 - r.x0), { x0: l, x1: l }]) {
      if (q.x0 - a > 0.05) m.box(a, 0, 0, q.x0, 0.09, 0.025, 4 | 16);
      a = q.x1;
    }
    m.pop();
  };
  const F = front.filter((q) => q.see && q.x0 > x0 - 0.01 && q.x1 < x1 + 0.01).map((q) => ({ ...q, x0: q.x0 - x0, x1: q.x1 - x0 }));
  face(x1, z0, Math.PI, W, flip(F, W), 0.62);
  face(x0, z0, Math.PI / 2, z0 - z1, [], 0.74);
  face(x1, z1, -Math.PI / 2, z0 - z1, [], 0.74);
  const B = (back ?? []).filter((q) => q.see).map((q) => ({ ...q })),
    wb = W;
  face(x0, z1, 0, W, back ? B : [], 0.8);
  void wb;
  m.glow = g;
  m.cast = c;
}
/** Flat roof with a parapet, or a hipped / gabled steel roof. */
export function roofOn(m: MB, w: number, d: number, h: number, kind: 'flat' | 'hip' | 'gable', c: RGB, lod: number, edge: RGB = [222, 214, 198], up = 0.45) {
  if (kind === 'flat') {
    m.mat(L.ROOF, [235, 225, 210]).tq(0, h, 0, w, h, 0, w, h, -d, 0, h, -d);
    m.mat(L.CONCRETE, edge);
    const t = 0.24,
      o = 0.08;
    m.box(-o, h - 0.05, -t, w + o, h + up, o);
    m.box(-o, h - 0.05, -d - o, w + o, h + up, -d + t);
    m.box(-o, h - 0.05, -d + t, t, h + up, -t);
    m.box(w - t, h - 0.05, -d + t, w + o, h + up, -t);
    return;
  }
  const o = 0.6,
    a = -o,
    b = w + o,
    z0 = o,
    z1 = -d - o,
    r = Math.min(3.2, d * 0.24),
    M = -d / 2,
    i = kind === 'hip' ? Math.min(w * 0.45, d / 2 + o) : 0,
    y = h - 0.05;
  m.mat(L.CORR, c);
  const q = (p: number[][]) => {
    const n = p.map((v) => v);
    if (n.length === 4) m.tq(n[0][0], n[0][1], n[0][2], n[1][0], n[1][1], n[1][2], n[2][0], n[2][1], n[2][2], n[3][0], n[3][1], n[3][2]);
  };
  q([
    [a, y, z0],
    [b, y, z0],
    [b - i, y + r, M],
    [a + i, y + r, M],
  ]);
  q([
    [b, y, z1],
    [a, y, z1],
    [a + i, y + r, M],
    [b - i, y + r, M],
  ]);
  if (kind === 'hip') {
    q([
      [b, y, z0],
      [b, y, z1],
      [b - i, y + r, M],
      [b - i, y + r, M],
    ]);
    q([
      [a, y, z1],
      [a, y, z0],
      [a + i, y + r, M],
      [a + i, y + r, M],
    ]);
  } else {
    m.mat(L.PLASTER, edge);
    q([
      [w, y, 0],
      [w, y, -d],
      [w, y + r, M],
      [w, y + r, M],
    ]);
    q([
      [0, y, -d],
      [0, y, 0],
      [0, y + r, M],
      [0, y + r, M],
    ]);
  }
  m.mat(L.PLANKS, [190, 184, 172]);
  m.tq(a, y - 0.02, z1, b, y - 0.02, z1, b, y - 0.02, z0, a, y - 0.02, z0);
  if (lod < 2) {
    m.mat(L.METAL, c, 0.8);
    m.box(a, y - 0.16, z0 - 0.02, b, y + 0.03, z0 + 0.03);
    m.box(a, y - 0.16, z1 - 0.03, b, y + 0.03, z1 + 0.02);
    if (kind === 'gable') return;
    m.box(a - 0.02, y - 0.16, z1, a + 0.03, y + 0.03, z0);
    m.box(b - 0.03, y - 0.16, z1, b + 0.02, y + 0.03, z0);
  }
}
/** Pointed arch in the wall z = 0: outline from the left foot over the top to the right foot. */
export const pointed = (x0: number, x1: number, h: number, n = 9): [number, number][] => {
  const o: [number, number][] = [],
    c = (x0 + x1) / 2,
    hw = (x1 - x0) / 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    o.push([c - hw * Math.cos((t * Math.PI) / 2) ** 0.92, h * Math.sin((t * Math.PI) / 2) ** 0.86]);
  }
  for (let i = n - 1; i >= 0; i--) o.push([2 * c - o[i][0], o[i][1]]);
  return o;
};

// ---- single things: half width, height, half depth of the solid part (0 = nothing solid) ----
type Draw = (m: MB, r: () => number, lod: number, a: number, T: Town, o: Misc) => void;
export interface Thing {
  s: [number, number, number] | null;
  far?: boolean;
  draw: Draw;
}
const wood: RGB = [178, 142, 104],
  legs = (m: MB, hx: number, hz: number, h: number, t = 0.025) => {
    for (const x of [-hx, hx]) for (const z of [-hz, hz]) m.box(x - t, 0, z - t, x + t, h, z + t);
  };
const paper = (m: MB, x: number, y: number, z: number, w: number, d: number, c: RGB = [240, 238, 230]) =>
  m.mat(L.PLAIN, c).box(x, y, z, x + w, y + 0.012, z + d, 21);
const book = (m: MB, r: () => number, x: number, y: number, z: number, h: number) => {
  const C = [0x7a2a26, 0x24507a, 0x2f6a48, 0xb08a3a, 0x54402e, 0xd8d0bc, 0x3a3a44, 0x8c5a2c];
  const w = 0.022 + r() * 0.03,
    q = h * (0.72 + r() * 0.26);
  m.mat(L.PLAIN, hex(C[(r() * 8) | 0]), 0.8 + r() * 0.2).box(x, y, z, x + w, y + q, z + 0.19, 1 | 2 | 4 | 16);
  return w + 0.003;
};
export const THINGS: Record<string, Thing> = {
  chair: {
    s: [0.23, 0.45, 0.23],
    draw: (m, _r, _l, a) => {
      m.mat(L.METAL, a ? [60, 62, 66] : [120, 120, 118]);
      legs(m, 0.2, 0.2, 0.44, 0.012);
      m.rod(-0.2, 0.44, -0.2, -0.2, 0.86, -0.24, 0.012, 4);
      m.rod(0.2, 0.44, -0.2, 0.2, 0.86, -0.24, 0.012, 4);
      m.mat(L.PLAIN, a ? [40, 74, 120] : [150, 58, 46]).box(-0.22, 0.43, -0.21, 0.22, 0.48, 0.22);
      m.box(-0.21, 0.58, -0.25, 0.21, 0.86, -0.21);
    },
  },
  seats: {
    s: [1.05, 0.45, 0.28],
    draw: (m, _r, _l, a) => {
      const C: RGB = a ? [58, 92, 140] : [150, 156, 160];
      m.mat(L.METAL, DARK).box(-1, 0.33, -0.03, 1, 0.38, 0.03);
      for (const x of [-0.8, 0.8]) {
        m.box(x - 0.03, 0.03, -0.03, x + 0.03, 0.34, 0.03);
        m.box(x - 0.025, 0, -0.27, x + 0.025, 0.035, 0.27);
      }
      for (let i = 0; i < 4; i++) {
        const x = -0.78 + i * 0.52;
        m.mat(L.METAL, C).box(x - 0.23, 0.41, -0.2, x + 0.23, 0.44, 0.24);
        m.push().move(x, 0.46, -0.21).rx(-0.16).box(-0.23, 0, -0.012, 0.23, 0.42, 0.012);
        m.pop();
      }
    },
  },
  desk: {
    s: [0.75, 0.78, 0.38],
    draw: (m, _r, _l, a) => {
      m.mat(L.PLANKS, wood).box(-0.75, 0.73, -0.38, 0.75, 0.77, 0.38);
      m.box(-0.72, 0, 0.3, 0.72, 0.73, 0.33);
      m.box(-0.74, 0, -0.35, -0.7, 0.73, 0.33);
      m.box(0.7, 0, -0.35, 0.74, 0.73, 0.33);
      m.box(0.3, 0.3, -0.35, 0.7, 0.73, 0.3);
      paper(m, -0.4, 0.77, -0.15, 0.3, 0.21);
      paper(m, -0.05, 0.77, -0.2, 0.21, 0.3, [214, 220, 226]);
      if (a) {
        m.mat(L.PLAIN, DARK).box(0.2, 0.86, -0.05, 0.66, 1.16, 0);
        m.box(0.38, 0.77, -0.1, 0.48, 0.88, 0.05);
        m.mat(L.PLAIN, [60, 62, 66]).box(0.22, 0.77, -0.32, 0.62, 0.79, -0.17);
      } else m.mat(L.PLAIN, [150, 40, 36]).lathe(0.5, 0.77, 0, [0.04, 0, 0.045, 0.1, 0.04, 0.1, 0.035, 0.02], 8);
    },
  },
  counter: {
    s: [1.5, 1.08, 0.35],
    draw: (m, _r, _l, a) => {
      const C: RGB = a ? [226, 224, 216] : [170, 128, 90],
        K = a === 2;
      m.mat(a ? L.PLASTER : L.PLANKS, C).box(-1.5, 0, -0.3, 1.5, 1.02, 0.3);
      m.mat(K ? L.PLAIN : L.PLANKS, K ? [30, 30, 33] : [120, 84, 58]).box(-1.55, 1.02, -0.36, 1.55, 1.08, 0.36);
      if (K) {
        m.box(-1.55, 0.44, 0.28, 1.55, 0.5, 0.62);
        m.mat(L.PLAIN, [168, 166, 158]).box(-1.5, 0, 0.3, 1.5, 0.44, 0.58);
      } else m.box(-1.5, 0, 0.3, 1.5, 0.12, 0.325);
      paper(m, -1.1, 1.08, -0.12, 0.42, 0.3, [226, 214, 180]);
      m.mat(L.PLAIN, [40, 60, 100]).box(-0.5, 1.08, -0.1, -0.3, 1.13, 0.06);
      m.mat(L.PLAIN, DARK).box(0.55, 1.18, -0.1, 1.05, 1.5, -0.06);
      m.box(0.76, 1.08, -0.16, 0.84, 1.2, 0);
      m.mat(L.METAL, [200, 170, 80]).heap(0.2, 1.08, 0.1, 0.05, 0.05, 0.05, 8);
    },
  },
  shelf: {
    s: [0.6, 2, 0.17],
    draw: (m, r, _l, a) => {
      m.mat(L.PLANKS, [160, 124, 88]);
      m.box(-0.6, 0, -0.17, -0.57, 2, 0.17);
      m.box(0.57, 0, -0.17, 0.6, 2, 0.17);
      m.box(-0.57, 0, -0.17, 0.57, 2, -0.15, 16);
      for (let i = 0; i < 6; i++) m.mat(L.PLANKS, [160, 124, 88]).box(-0.57, 0.06 + i * 0.385, -0.15, 0.57, 0.085 + i * 0.385, 0.16);
      for (let i = 0; i < 5; i++) {
        let x = -0.55;
        const y = 0.085 + i * 0.385;
        if (a) {
          for (; x < 0.3; x += 0.36)
            m.mat(r() < 0.5 ? L.BOXES : L.PLAIN, [170 + r() * 60, 160 + r() * 40, 140]).box(x, y, -0.12, x + 0.3, y + 0.2 + r() * 0.1, 0.12);
          continue;
        }
        const e = 0.55 - (r() < 0.4 ? r() * 0.4 : 0);
        while (x < e) x += book(m, r, x, y, -0.1, 0.31);
      }
    },
  },
  bookrow: {
    s: [0.95, 1.5, 0.3],
    draw: (m, r) => {
      m.mat(L.PLANKS, [150, 114, 82]);
      m.box(-0.95, 0, -0.28, -0.92, 1.5, 0.28);
      m.box(0.92, 0, -0.28, 0.95, 1.5, 0.28);
      m.box(-0.95, 1.47, -0.3, 0.95, 1.5, 0.3);
      m.box(-0.92, 0, -0.01, 0.92, 1.47, 0.01);
      for (let i = 0; i < 4; i++) {
        const y = 0.08 + i * 0.35;
        m.mat(L.PLANKS, [150, 114, 82]).box(-0.92, y - 0.025, -0.27, 0.92, y, 0.27);
        for (const s of [0, Math.PI]) {
          m.push().ry(s);
          let x = -0.9;
          while (x < 0.86) x += r() < 0.05 ? 0.1 : book(m, r, x, y, 0.05, 0.3);
          m.pop();
        }
      }
    },
  },
  table: {
    s: [0.9, 0.76, 0.5],
    draw: (m, r, _l, a) => {
      m.mat(L.PLANKS, wood).box(-0.9, 0.72, -0.5, 0.9, 0.76, 0.5);
      legs(m, 0.82, 0.42, 0.72, 0.03);
      if (a === 1)
        for (let i = 0; i < 4; i++) {
          m.push()
            .move(-0.6 + i * 0.4, 0.77, (r() - 0.5) * 0.5)
            .ry(r() - 0.5);
          m.mat(L.PLAIN, [236, 232, 220]).box(-0.15, 0, -0.1, 0.15, 0.015, 0.1);
          m.mat(L.PLAIN, [90, 60, 50]).box(-0.004, 0, -0.1, 0.004, 0.018, 0.1);
          m.pop();
        }
      if (a === 2) {
        m.mat(L.CLOTH, [170, 60, 50]).box(-0.5, 0.76, -0.51, 0.5, 0.768, 0.51);
        m.mat(L.PLAIN, [230, 236, 232]).lathe(0, 0.77, 0, [0.06, 0, 0.09, 0.05, 0.08, 0.1, 0.03, 0.14, 0.012, 0.17, 0, 0.18], 10);
        for (let i = 0; i < 4; i++)
          m.lathe(Math.cos(i * 1.7) * 0.32, 0.77, Math.sin(i * 1.7) * 0.26, [0.025, 0, 0.036, 0.04, 0.034, 0.06, 0.028, 0.06, 0.02, 0.01], 8);
      }
    },
  },
  pupil: {
    s: [0.58, 0.72, 0.4],
    draw: (m, r) => {
      m.mat(L.METAL, [70, 74, 78]);
      for (const x of [-0.5, 0.5]) {
        m.rod(x, 0, 0.3, x, 0.66, 0.3, 0.014, 4);
        m.rod(x, 0, -0.32, x, 0.42, -0.32, 0.014, 4);
        m.rod(x, 0.03, -0.32, x, 0.03, 0.3, 0.014, 4);
        m.rod(x, 0.42, -0.4, x, 0.76, -0.46, 0.014, 4);
      }
      m.mat(L.PLANKS, [214, 178, 130]);
      m.push().move(0, 0.68, 0.22).rx(0.08).box(-0.57, 0, -0.2, 0.57, 0.03, 0.2);
      m.pop();
      m.box(-0.55, 0.41, -0.46, 0.55, 0.44, -0.2);
      m.box(-0.55, 0.58, -0.47, 0.55, 0.74, -0.45);
      if (r() < 0.75) paper(m, -0.4 + r() * 0.2, 0.72, 0.1, 0.17, 0.23, r() < 0.5 ? [80, 120, 170] : [236, 234, 226]);
      if (r() < 0.45) paper(m, 0.12 + r() * 0.1, 0.72, 0.08, 0.2, 0.26, [226, 200, 90]);
    },
  },
  board: {
    s: null,
    draw: (m) => {
      m.mat(L.PLANKS, [170, 130, 92]).box(-1.68, 0.85, 0, 1.68, 2.22, 0.03);
      m.mat(L.PLAIN, [34, 58, 48]).box(-1.6, 0.93, 0.03, 1.6, 2.14, 0.035);
      m.mat(L.PLANKS, [170, 130, 92]).box(-1.6, 0.82, 0.03, 1.6, 0.86, 0.12);
      m.mat(L.PLAIN, [214, 220, 212]);
      const q = (x0: number, y0: number, x1: number, y1: number) => m.rod(x0, y0, 0.037, x1, y1, 0.037, 0.006, 3);
      /* a triangle and its height, some sums */ q(-1.3, 1.1, -0.5, 1.1);
      q(-0.5, 1.1, -0.8, 1.8);
      q(-0.8, 1.8, -1.3, 1.1);
      q(-0.8, 1.8, -0.8, 1.1);
      for (let i = 0; i < 4; i++) {
        const y = 1.92 - i * 0.24;
        for (let k = 0; k < 6; k++) {
          const x = 1.35 - k * 0.2;
          if ((i * 5 + k * 3) % 7 < 5) q(x, y, x - 0.05 - ((i + k) % 3) * 0.03, y - 0.06 + ((k * 2 + i) % 3) * 0.04);
          if ((i + k) % 3 === 0) q(x - 0.02, y + 0.06, x - 0.02, y - 0.05);
        }
      }
    },
  },
  poster: {
    s: null,
    draw: (m, r, _l, a) => {
      const w = 0.42,
        h = 0.58;
      if (a >= 128) {
        signBoard(m, a, -0.9, 1.75, 0.9, 2.2, 0.03, [160, 158, 150]);
        return;
      }
      m.mat(L.PLAIN, [238, 236, 226]).box(-w, 1.2, 0, w, 1.2 + h * 2, 0.012);
      const C: RGB[] = [
        [90, 150, 190],
        [110, 160, 90],
        [214, 150, 70],
        [180, 80, 70],
      ];
      if (a === 1) {
        /* relief map of the valley */ for (let i = 0; i < 9; i++)
          for (let k = 0; k < 7; k++) {
            const v = Math.sin(i * 0.9 + 1) + Math.cos(k * 1.1 + i * 0.4);
            m.mat(L.PLAIN, v > 0.8 ? [214, 196, 160] : v > 0 ? [190, 178, 120] : v > -0.8 ? [140, 170, 110] : [120, 160, 180]).box(
              -0.38 + i * 0.084,
              1.28 + k * 0.13,
              0.012,
              -0.296 + i * 0.084,
              1.41 + k * 0.13,
              0.014,
              16,
            );
          }
        return;
      }
      for (let i = 0; i < 6; i++)
        m.mat(L.PLAIN, C[(r() * 4) | 0]).box(
          -0.34 + (i % 2) * 0.36,
          1.3 + ((i / 2) | 0) * 0.32,
          0.012,
          -0.04 + (i % 2) * 0.36,
          1.5 + ((i / 2) | 0) * 0.32,
          0.015,
          16,
        );
      m.mat(L.PLAIN, [70, 70, 70]);
      for (let i = 0; i < 3; i++) m.box(-0.34, 1.24 + i * 0.32, 0.012, 0.3, 1.255 + i * 0.32, 0.015, 16);
    },
  },
  clock: {
    s: null,
    draw: (m) => {
      m.push().move(0, 2.45, 0).rx(1.5708);
      m.mat(L.PLAIN, DARK).lathe(0, 0, 0, [0.17, 0, 0.17, 0.04, 0.15, 0.045], 18);
      m.mat(L.PLAIN, [244, 243, 236]).lathe(0, 0.036, 0, [0.155, 0, 0, 0.001], 18);
      m.pop();
      m.mat(L.PLAIN, [20, 20, 20]);
      m.rod(0, 2.45, 0.05, 0.06, 2.51, 0.05, 0.007, 3);
      m.rod(0, 2.45, 0.05, -0.02, 2.57, 0.05, 0.005, 3);
    },
  },
  stove: {
    s: [0.28, 0.9, 0.28],
    draw: (m, _r, _l, a) => {
      m.mat(L.METAL, [150, 148, 140]).box(-0.4, 0, -0.4, 0.4, 0.015, 0.4);
      m.mat(L.METAL, [96, 90, 84]).lathe(0, 0.1, 0, [0.2, 0, 0.22, 0.03, 0.22, 0.6, 0.2, 0.64, 0.07, 0.68], 14);
      for (let i = 0; i < 3; i++)
        m.rod(Math.cos(i * 2.1) * 0.16, 0, Math.sin(i * 2.1) * 0.16, Math.cos(i * 2.1) * 0.16, 0.12, Math.sin(i * 2.1) * 0.16, 0.014, 4);
      m.rod(0, 0.76, 0, 0, a || 2.6, 0, 0.055, 8);
      m.mat(L.METAL, [60, 56, 54]).box(-0.09, 0.28, 0.2, 0.09, 0.46, 0.235);
    },
  },
  plant: {
    s: [0.2, 0.4, 0.2],
    draw: (m, r) => {
      m.mat(L.PLAIN, [150, 84, 58]).lathe(0, 0, 0, [0.13, 0, 0.19, 0.3, 0.2, 0.34, 0.17, 0.34, 0.15, 0.28, 0, 0.28], 12);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          l = 0.3 + r() * 0.35,
          x = Math.cos(a),
          z = Math.sin(a);
        m.mat(L.PLAIN, [62 + r() * 30, 108 + r() * 36, 54]);
        const p: [number, number, number] = [x * l * 0.5, 0.35 + l, z * l * 0.5],
          q: [number, number, number] = [x * l, 0.3 + l * 0.9, z * l];
        for (const s of [1, -1])
          m.quad(0, 0.28, 0, p[0] - z * 0.07 * s, p[1], p[2] + x * 0.07 * s, q[0], q[1], q[2], p[0] + z * 0.07 * s, p[1], p[2] - x * 0.07 * s);
      }
    },
  },
  cooler: {
    s: [0.17, 1.2, 0.17],
    draw: (m) => {
      m.mat(L.PLAIN, [230, 230, 226]).box(-0.17, 0, -0.17, 0.17, 0.95, 0.17);
      m.mat(L.PLAIN, [90, 140, 180]).lathe(0, 0.95, 0, [0.06, 0, 0.13, 0.06, 0.135, 0.32, 0.1, 0.36, 0, 0.36], 12);
      m.mat(L.PLAIN, [60, 90, 150]).box(-0.06, 0.72, 0.17, -0.02, 0.76, 0.21);
      m.mat(L.PLAIN, [180, 50, 44]).box(0.02, 0.72, 0.17, 0.06, 0.76, 0.21);
    },
  },
  cabinet: {
    s: [0.45, 1.8, 0.22],
    draw: (m, _r, _l, a) => {
      const C: RGB = a ? [226, 228, 226] : [120, 130, 128];
      m.mat(L.METAL, C).box(-0.45, 0.05, -0.22, 0.45, 1.8, 0.22);
      m.mat(L.PLAIN, DARK).box(-0.004, 0.08, 0.22, 0.004, 1.77, 0.224, 16);
      for (const x of [-0.06, 0.06]) m.box(x - 0.008, 0.9, 0.22, x + 0.008, 1.05, 0.245);
      if (a) {
        m.mat(L.PLAIN, [186, 44, 40]).box(-0.27, 1.38, 0.22, -0.17, 1.42, 0.226);
        m.box(-0.24, 1.35, 0.22, -0.2, 1.45, 0.226);
      }
    },
  },
  mattress: {
    s: null,
    draw: (m, r, _l, a) => {
      m.mat(L.CARPET, [240, 96, 84]).box(-1, 0, -0.38, 1, 0.13, 0.38);
      for (const x of [-0.62, 0, 0.62]) {
        m.push().move(x, 0.12, -0.3).rx(-0.22);
        m.mat(L.CARPET, r() < 0.5 ? [255, 190, 140] : [170, 190, 255]).box(-0.29, 0, -0.08, 0.29, 0.42, 0.06);
        m.pop();
      }
      void a;
    },
  },
  rug: {
    s: null,
    draw: (m, _r, _l, a) => {
      m.mat(L.CARPET, [240, 110, 96]).quad(-1.5, 0.014, 1, 1.5, 0.014, 1, 1.5, 0.014, -1, -1.5, 0.014, -1, 0, 0, a || 1, (a || 1) * 0.67);
    },
  },
  dastar: {
    s: null,
    draw: (m) => {
      m.mat(L.CLOTH, [206, 190, 150]).box(-0.9, 0.012, -0.45, 0.9, 0.02, 0.45);
      m.mat(L.PLAIN, [90, 134, 120]).lathe(0, 0.02, 0, [0.06, 0, 0.09, 0.05, 0.08, 0.1, 0.03, 0.14, 0.012, 0.17, 0, 0.18], 10);
      m.rod(0.08, 0.07, 0, 0.17, 0.13, 0, 0.012, 5);
      for (let i = 0; i < 5; i++)
        m.mat(L.PLAIN, [230, 234, 228]).lathe(
          Math.cos(i * 1.4) * 0.45,
          0.02,
          Math.sin(i * 1.4) * 0.26,
          [0.025, 0, 0.036, 0.04, 0.034, 0.06, 0.028, 0.06, 0.02, 0.01],
          8,
        );
      m.mat(L.BREAD, [255, 240, 215]).lathe(-0.6, 0.02, 0.1, [0, 0, 0.17, 0.004, 0.18, 0.018, 0, 0.03], 12);
    },
  },
  scale: {
    s: [0.4, 0.3, 0.4],
    draw: (m) => {
      m.mat(L.METAL, [120, 124, 126]).box(-0.4, 0, -0.4, 0.4, 0.14, 0.4);
      m.mat(L.METAL, STEEL).box(-0.38, 0.14, -0.38, 0.38, 0.16, 0.38);
      m.rod(-0.3, 0.14, -0.42, -0.3, 1.15, -0.42, 0.025, 5);
      m.mat(L.PLAIN, DARK).box(-0.48, 1.1, -0.46, -0.12, 1.36, -0.4);
    },
  },
  bags: {
    s: [0.6, 0.6, 0.35],
    draw: (m, r) => {
      const C: RGB[] = [
        [46, 50, 60],
        [126, 44, 40],
        [44, 78, 112],
        [96, 88, 70],
      ];
      for (let i = 0; i < 3; i++) {
        m.push()
          .move(-0.45 + i * 0.42, 0, (r() - 0.5) * 0.2)
          .ry((r() - 0.5) * 0.6);
        m.mat(i === 1 ? L.SACK : L.PLAIN, i === 1 ? [220, 200, 160] : C[(r() * 4) | 0]).box(-0.18, 0.03, -0.13, 0.18, 0.4 + r() * 0.25, 0.13);
        m.pop();
      }
    },
  },
  trolley: {
    s: [0.35, 0.9, 0.95],
    draw: (m) => {
      m.mat(L.METAL, STEEL);
      for (const x of [-0.3, 0.3]) {
        m.rod(x, 0.62, -0.95, x, 0.62, 0.95, 0.018, 5);
        for (const z of [-0.7, 0.7]) {
          m.rod(x, 0.1, z, x, 0.62, z, 0.014, 4);
          m.mat(L.PLAIN, DARK).box(x - 0.02, 0, z - 0.06, x + 0.02, 0.12, z + 0.06);
          m.mat(L.METAL, STEEL);
        }
      }
      m.mat(L.PLAIN, [70, 110, 120]).box(-0.29, 0.62, -0.92, 0.29, 0.72, 0.92);
      m.mat(L.PLAIN, [236, 236, 232]).box(-0.25, 0.72, 0.5, 0.25, 0.79, 0.85);
    },
  },
  case: {
    s: [0.7, 1.1, 0.35],
    draw: (m, r) => {
      m.mat(L.PLANKS, [120, 88, 62]).box(-0.7, 0, -0.35, 0.7, 0.75, 0.35);
      m.mat(L.PLAIN, [226, 220, 204]).box(-0.66, 0.75, -0.31, 0.66, 0.765, 0.31);
      m.mat(L.METAL, [90, 84, 76]);
      for (const x of [-0.69, 0.69]) for (const z of [-0.34, 0.34]) m.box(x - 0.012, 0.75, z - 0.012, x + 0.012, 1.15, z + 0.012);
      m.box(-0.7, 1.14, -0.35, 0.7, 1.16, -0.33);
      m.box(-0.7, 1.14, 0.33, 0.7, 1.16, 0.35);
      m.box(-0.7, 1.14, -0.33, -0.68, 1.16, 0.33);
      m.box(0.68, 1.14, -0.33, 0.7, 1.16, 0.33);
      for (let i = 0; i < 4; i++) {
        const h = 0.12 + r() * 0.12;
        m.mat(L.PLAIN, i % 2 ? [160, 104, 72] : [84, 140, 140]).lathe(
          -0.48 + i * 0.32,
          0.765,
          (r() - 0.5) * 0.2,
          [0.03, 0, 0.07, h * 0.4, 0.06, h * 0.7, 0.03, h * 0.85, 0.045, h],
          10,
        );
      }
    },
  },
  bed: {
    s: [0.45, 0.6, 1],
    draw: (m) => {
      m.mat(L.METAL, [214, 216, 214]);
      for (const z of [-1, 1]) {
        for (const x of [-0.44, 0.44]) m.rod(x, 0, z, x, z < 0 ? 1.05 : 0.8, z, 0.018, 5);
        m.rod(-0.44, z < 0 ? 1.05 : 0.8, z, 0.44, z < 0 ? 1.05 : 0.8, z, 0.018, 5);
      }
      m.box(-0.44, 0.4, -1, 0.44, 0.45, 1);
      m.mat(L.CLOTH, [226, 230, 230]).box(-0.43, 0.45, -0.98, 0.43, 0.58, 0.98);
      m.mat(L.CLOTH, [110, 146, 170]).box(-0.45, 0.42, -0.2, 0.45, 0.6, 0.97);
      m.mat(L.CLOTH, [244, 244, 240]).box(-0.28, 0.58, -0.92, 0.28, 0.68, -0.6);
    },
  },
  curtain: {
    s: null,
    draw: (m, _r, _l, a) => {
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const x = s * ((a || 1) + 0.04 - i * 0.07);
          m.mat(L.CLOTH, [150, 70, 60], i % 2 ? 0.8 : 1).box(x - 0.035, 0.75, 0.02 + (i % 2) * 0.03, x + 0.035, 2.45, 0.05 + (i % 2) * 0.03);
        }
      m.mat(L.METAL, [120, 100, 60]).rod(-(a || 1) - 0.15, 2.46, 0.05, (a || 1) + 0.15, 2.46, 0.05, 0.012, 5);
    },
  },
  xray: {
    s: [0.75, 1.5, 1.7],
    draw: (m) => {
      const C: RGB = [150, 152, 150];
      m.mat(L.METAL, C).box(-0.7, 0.1, -0.75, 0.7, 1.55, 0.75);
      m.mat(L.PLAIN, [40, 42, 46]).box(-0.4, 1.55, -0.6, 0.4, 1.7, 0.5);
      for (const s of [0, Math.PI]) {
        m.push().ry(s);
        m.mat(L.PLAIN, [26, 26, 28]).face(-0.42, 0.62, 0.42, 1.3, 0.76);
        m.mat(L.METAL, C).box(-0.5, 0.45, 0.75, 0.5, 0.52, 1.7);
        m.mat(L.PLAIN, [34, 34, 36]).box(-0.42, 0.52, 0.75, 0.42, 0.55, 1.68);
        for (const x of [-0.45, 0.45]) m.mat(L.METAL, C).box(x - 0.03, 0, 1.55, x + 0.03, 0.45, 1.61);
        m.pop();
      }
    },
  },
  // ---- building site ----
  brickpile: {
    s: [0.9, 0.9, 0.45],
    draw: (m, r) => {
      for (let y = 0; y < 8; y++)
        for (let z = 0; z < 3; z++) {
          const n = y > 5 ? 3 + ((r() * 4) | 0) : 7;
          for (let i = 0; i < n; i++)
            m.mat(L.PLASTER, [214, 200, 174], 0.84 + r() * 0.16).box(
              -0.88 + i * 0.25 + (r() - 0.5) * 0.02,
              y * 0.11,
              -0.42 + z * 0.28,
              -0.65 + i * 0.25,
              y * 0.11 + 0.1,
              -0.17 + z * 0.28,
              1 | 2 | 4 | 16 | 32,
            );
        }
    },
  },
  cement: {
    s: [0.75, 0.6, 0.5],
    draw: (m, r) => {
      for (let y = 0; y < 4; y++)
        for (let i = 0; i < 2; i++) {
          if (y === 3 && i) continue;
          m.push()
            .move(-0.36 + i * 0.72, y * 0.15, (r() - 0.5) * 0.1)
            .ry((r() - 0.5) * 0.15);
          m.mat(L.SACK, [226, 222, 212]).box(-0.34, 0.01, -0.24, 0.34, 0.15, 0.24);
          m.pop();
        }
      m.mat(L.PLAIN, [196, 190, 180]).heap(0.2, 0, 0.55, 0.5, 0.3, 0.05, 9);
    },
  },
  scaff: {
    s: [1.05, 3.4, 0.6],
    draw: (m) => {
      m.mat(L.METAL, [150, 140, 124]);
      for (const x of [-1, 1]) {
        for (const z of [-0.55, 0.55]) m.rod(x, 0, z, x, 4.4, z, 0.024, 6);
        for (let y = 0.4; y < 4.3; y += 0.5) m.rod(x, y, -0.55, x, y, 0.55, 0.018, 5);
      }
      for (const z of [-0.55, 0.55])
        for (const y of [0.3, 2.1]) {
          m.rod(-1, y, z, 1, y + 1.7, z, 0.015, 4);
          m.rod(1, y, z, -1, y + 1.7, z, 0.015, 4);
        }
      m.mat(L.PLANKS, [190, 160, 120]);
      for (let i = 0; i < 4; i++) m.box(-1.15, 3.42, -0.52 + i * 0.27, 1.15 + (i % 2) * 0.2, 3.46, -0.28 + i * 0.27);
    },
  },
  timber2: {
    s: [1.5, 0.35, 0.4],
    draw: (m, r) => {
      for (let i = 0; i < 9; i++) {
        m.push()
          .move((r() - 0.5) * 0.3, ((i / 4) | 0) * 0.09, -0.34 + (i % 4) * 0.22)
          .ry((r() - 0.5) * 0.06);
        m.mat(L.PLANKS, [214, 178, 130], 0.8 + r() * 0.2).box(-1.5, 0.01, -0.09, 1.5, 0.07, 0.09);
        m.pop();
      }
    },
  },
  // ---- outside ----
  /** Young tree with a ring of stones. */
  sapling: {
    s: [0.12, 2, 0.12],
    far: true,
    draw: (m, r, lod) => {
      const h = 3.2 + r() * 1.5,
        nb = 9,
        B: number[][] = [];
      if (lod > 1) {
        /* from 640 m on it is six pixels high, and there are thousands: one lump of leaves */ m.mat(L.LEAVES, [255, 236, 238], 0.8 + r() * 0.12).lathe(
          0,
          h * 0.4,
          0,
          [0, 0, 1, h * 0.32, 0, h * 0.58],
          4,
          0.62,
          0.62,
        );
        return;
      }
      m.mat(L.WOOD, [214, 204, 180]).rod(0, -0.3, 0, 0.05, h * 0.62, 0.02, 0.045, lod ? 4 : 7, 0.024);
      m.rod(0.05, h * 0.62, 0.02, 0.02, h * 0.98, 0, 0.024, 4, 0.006);
      for (let i = 0; i < nb; i++) {
        const t = i / nb,
          a = i * 2.4 + r() * 0.6,
          y = h * (0.34 + t * 0.5),
          l = (0.95 - t * 0.5) * (0.8 + r() * 0.35),
          e = [Math.cos(a) * l, y + l * (0.75 + r() * 0.4), Math.sin(a) * l];
        if (!lod) m.mat(L.WOOD, [200, 186, 160]).rod(0.03, y, 0.01, e[0], e[1], e[2], 0.016, 4, 0.005);
        B.push([y, ...e]);
      }
      B.push([h * 0.6, 0.02, h, 0]);
      /* leaves sit along the outer part of each branch, turned at random, seen from both sides; on the layer of the leaves, so they fall in autumn */
      const n = lod ? 90 : 330,
        S = lod ? 0.21 : 0.095;
      for (let i = 0; i < n; i++) {
        const b = B[i % B.length],
          t = 0.3 + 0.75 * Math.sqrt(r()),
          q = 0.24 * (1.2 - t * 0.6),
          x = b[1] * t + (r() - 0.5) * 2 * q,
          y = b[0] + (b[2] - b[0]) * t + (r() - 0.5) * 2 * q,
          z = b[3] * t + (r() - 0.5) * 2 * q,
          s = S * (0.75 + r() * 0.5),
          k = 0.62 + 0.38 * Math.min(1, Math.hypot(x, z) / 0.7) + (r() - 0.5) * 0.2;
        if (lod) m.cast = i % 3 ? 0 : 2; /* every third leaf is shade enough from 32 m on */
        m.push()
          .move(x, y, z)
          .ry(lod ? Math.atan2(x, z) + (r() - 0.5) * 2 : r() * 6.283)
          .rx(-0.9 + r() * 1.5);
        const u = r() * 9,
          w = r() * 9;
        m.mat(L.LEAVES, [232 + r() * 34, 222 + r() * 26, 222 + r() * 30], k).tq(0, -s, 0, s * 0.62, 0, 0.02, 0, s, 0, -s * 0.62, 0, 0.02, u, w);
        if (!lod) /* further away every leaf looks outwards: one side is enough */ m.tq(0, -s, 0, -s * 0.62, 0, 0.02, 0, s, 0, s * 0.62, 0, 0.02, u, w);
        m.pop();
      }
      if (lod) return;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        m.push()
          .move(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)
          .ry(r() * 3)
          .mat(L.STONE)
          .box(-0.12, -0.1, -0.09, 0.12, 0.1, 0.09);
        m.pop();
      }
    },
  },
  pool: {
    s: [5.4, 0.35, 2.9],
    draw: (m, _r, lod) => {
      m.mat(L.CONCRETE, [240, 236, 226]);
      for (const [a, b, c, d] of [
        [-5.4, -2.9, 5.4, -2.5],
        [-5.4, 2.5, 5.4, 2.9],
        [-5.4, -2.5, -5, 2.5],
        [5, -2.5, 5.4, 2.5],
      ])
        m.box(a, -1.6, b, c, 0.35, d);
      m.mat(L.PLAIN, [70, 150, 164]).tq(-5, 0.16, 2.5, 5, 0.16, 2.5, 5, 0.16, -2.5, -5, 0.16, -2.5);
      if (!lod) {
        m.mat(L.METAL, STEEL);
        for (const z of [-0.25, 0.25]) {
          m.rod(4.9, 0.2, z, 4.9, 1, z, 0.02, 5);
          m.rod(4.9, 1, z, 5.3, 1, z, 0.02, 5);
          m.rod(5.3, 1, z, 5.3, 0.3, z, 0.02, 5);
        }
      }
    },
  },
  /** Stone with a niche, as before the front of the airport. */
  niche: {
    s: [0.95, 3.3, 0.6],
    draw: (m, _r, lod) => {
      m.mat(L.STONE, [255, 236, 204]).box(-0.95, -0.6, -0.6, 0.95, 0.75, 0.6);
      m.box(-0.8, 0.75, -0.5, -0.45, 2.5, 0.5);
      m.box(0.45, 0.75, -0.5, 0.8, 2.5, 0.5);
      m.box(-0.45, 0.75, -0.5, 0.45, 2.9, 0.05);
      m.box(-0.8, 2.5, -0.5, 0.8, 2.95, 0.5);
      m.lathe(0, 2.95, 0, [0.8, 0, 0.62, 0.3, 0.3, 0.5, 0, 0.55], lod ? 6 : 12, 1, 0.6);
      m.mat(L.PLASTER, [150, 116, 84]).face(-0.45, 0.75, 0.45, 2.5, 0.06);
      if (!lod) {
        m.mat(L.PLASTER, [206, 178, 140]);
        m.lathe(0, 0.75, 0.16, [0.2, 0, 0.17, 0.8, 0.22, 1.1, 0.08, 1.25, 0.11, 1.42, 0, 1.55], 9, 1, 0.5);
      }
    },
  },
  cabin: {
    s: [3, 2.6, 1.25],
    far: true,
    draw: (m, _r, lod, a) => {
      m.mat(a ? L.CORR : L.PLASTER, a ? [226, 228, 226] : [218, 192, 146]).box(-3, -0.4, -1.25, 3, 2.55, 1.25);
      m.mat(L.METAL, [236, 236, 230]).box(-3.08, 2.55, -1.33, 3.08, 2.66, 1.33);
      if (lod || a) return;
      m.mat(L.DOORMETAL, [236, 236, 230]).face(-0.4, 0.05, 0.45, 2.1, 1.26);
      m.mat(L.WINALU, [230, 230, 226]).face(-2.3, 0.95, -1.1, 1.95, 1.26);
      m.face(1.1, 0.95, 2.3, 1.95, 1.26);
    },
  },
  /** The big storm lantern of the town square; its place in town is documented, size and colour are a guess. */
  lantern: {
    s: [1.2, 6, 1.2],
    far: true,
    draw: (m, _r, lod) => {
      const n = lod ? 8 : 22,
        G: RGB = [58, 104, 78],
        q = lod ? 4 : 7;
      m.mat(L.CONCRETE, [240, 236, 226]).lathe(0, -0.4, 0, [1.7, 0, 1.7, 0.7, 1.25, 0.7, 1.25, 1.9, 1.4, 1.95, 1.4, 2.1, 0, 2.1], 8);
      m.push().move(0, 1.7, 0);
      m.mat(L.METAL, G).lathe(0, 0, 0, [1, 0, 1.02, 0.08, 1.02, 0.65, 0.85, 0.85, 0.42, 0.92, 0.42, 1.12, 0.58, 1.16, 0.58, 1.26, 0, 1.26], n);
      m.mat(L.PLAIN, [255, 226, 160]).glow = 200;
      m.lathe(0, 1.26, 0, [0.44, 0, 0.72, 0.5, 0.74, 0.8, 0.5, 1.35, 0.4, 1.5], n);
      m.glow = 0;
      m.mat(L.METAL, G).lathe(0, 2.76, 0, [0.5, 0, 0.55, 0.08, 0.36, 0.3, 0.42, 0.34, 0.42, 0.62, 0.6, 0.68, 0.2, 0.92, 0, 0.94], n);
      for (const s of [-1, 1]) {
        m.rod(s * 0.95, 0.5, 0, s * 1.02, 2.6, 0, 0.075, q);
        m.rod(s * 1.02, 2.6, 0, s * 0.72, 3.15, 0, 0.075, q);
        m.rod(s * 0.72, 3.15, 0, s * 0.36, 3.2, 0, 0.075, q);
      }
      if (!lod) {
        m.mat(L.METAL, [160, 162, 158]);
        for (let i = 0; i < 4; i++) {
          const a = 0.785 + i * 1.5708,
            c = Math.cos(a),
            z = Math.sin(a);
          m.rod(c * 0.55, 1.3, z * 0.55, c * 0.8, 1.95, z * 0.8, 0.02, 4);
          m.rod(c * 0.8, 1.95, z * 0.8, c * 0.5, 2.8, z * 0.5, 0.02, 4);
        }
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI,
            b = ((i + 1) / 12) * Math.PI;
          m.rod(Math.cos(a) * 1.02, 2.7 + Math.sin(a) * 1.7, 0, Math.cos(b) * 1.02, 2.7 + Math.sin(b) * 1.7, 0, 0.022, 4);
        }
      }
      m.pop();
    },
  },
  benchout: {
    s: [0.9, 0.5, 0.25],
    draw: (m) => {
      m.mat(L.CONCRETE, [230, 224, 212]);
      m.box(-0.75, 0, -0.2, -0.6, 0.42, 0.2);
      m.box(0.6, 0, -0.2, 0.75, 0.42, 0.2);
      m.mat(L.PLANKS, [150, 104, 70]);
      for (const z of [-0.14, 0, 0.14]) m.box(-0.9, 0.42, z - 0.055, 0.9, 0.46, z + 0.055);
    },
  },
  bed2: {
    s: null,
    draw: (m, r, lod, a, T, o) => {
      /* flower bed with whitewashed stones, a = half length */ const L0 = a || 2,
        f = keep(m);
      void o;
      m.mat(L.ROOF, [140, 112, 86]);
      for (let i = 0; i < L0 * 2; i++) {
        const x = -L0 + i,
          g0 = gnd(f, T, x, 0),
          g1 = gnd(f, T, x + 1, 0);
        m.tq(x, g0 + 0.09, 0.55, x + 1, g1 + 0.09, 0.55, x + 1, g1 + 0.09, -0.55, x, g0 + 0.09, -0.55);
      }
      if (lod) return;
      for (let x = -L0; x <= L0; x += 0.42)
        for (const z of [-0.6, 0.6]) {
          m.push()
            .move(x, gnd(f, T, x, z) + 0.02, z)
            .ry(r());
          m.mat(L.STONE, [255, 253, 246]).box(-0.15, -0.1, -0.09, 0.15, 0.12 + r() * 0.06, 0.09);
          m.pop();
        }
      const C: RGB[] = [
        [206, 60, 70],
        [230, 170, 50],
        [232, 226, 214],
        [196, 90, 150],
      ];
      for (let i = 0; i < L0 * 9; i++) {
        const x = (r() - 0.5) * 2 * (L0 - 0.2),
          z = (r() - 0.5) * 0.9,
          y = gnd(f, T, x, z) + 0.08,
          h = 0.2 + r() * 0.35;
        m.mat(L.GREENS, [150, 190, 110]).heap(x, y, z, 0.13 + r() * 0.08, 0.13, h, 6);
        const c = C[(r() * 4) | 0];
        for (let k = 0; k < 4; k++) m.mat(L.PLAIN, c).heap(x + (r() - 0.5) * 0.2, y + h * (0.7 + r() * 0.3), z + (r() - 0.5) * 0.2, 0.035, 0.035, 0.045, 5);
      }
    },
  },
  solarr: {
    s: [2.6, 1.5, 1],
    far: true,
    draw: (m, _r, lod, a) => {
      m.mat(L.METAL, STEEL);
      if (!lod)
        for (const x of [-2.2, 0, 2.2]) {
          m.rod(x, -0.3, -0.7, x, 1.45, -0.7, 0.035, 5);
          m.rod(x, -0.3, 0.8, x, 0.55, 0.8, 0.035, 5);
        }
      m.push().move(0, 1, 0).rx(0.56);
      for (let i = 0; i < 5; i++)
        for (let k = 0; k < 2; k++) {
          const x = -2.55 + i * 1.02,
            z = -0.98 + k * 0.99;
          m.mat(L.SOLAR).quad(x, 0.02, z + 0.95, x + 0.98, 0.02, z + 0.95, x + 0.98, 0.02, z, x, 0.02, z);
        }
      m.mat(L.METAL, [190, 192, 194]).box(-2.58, -0.03, -1, 2.58, 0.012, 1);
      m.pop();
      void a;
    },
  },
  genset: {
    s: [1.1, 1.4, 0.55],
    draw: (m, _r, lod) => {
      m.mat(L.METAL, [200, 156, 60]).box(-1.1, 0.12, -0.5, 1.1, 1.4, 0.5);
      m.mat(L.METAL, DARK).box(-1.15, 0, -0.52, 1.15, 0.13, 0.52);
      if (lod) return;
      for (let i = 0; i < 7; i++) m.box(0.3 + i * 0.1, 0.4, 0.5, 0.35 + i * 0.1, 1.15, 0.515, 16 | 4);
      m.box(-0.8, 0.8, 0.5, -0.4, 1.1, 0.52);
      m.rod(-0.7, 1.4, -0.2, -0.7, 1.9, -0.2, 0.04, 6);
    },
  },
  tankhi: {
    s: [1.1, 3, 1.1],
    far: true,
    draw: (m, _r, lod) => {
      m.mat(L.METAL, [112, 116, 118]);
      const h = 4.2;
      for (const x of [-1, 1]) for (const z of [-1, 1]) m.rod(x, -0.5, z, x * 0.8, h, z * 0.8, 0.05, 5);
      if (lod < 2)
        for (const y of [1.2, 2.7])
          for (const s of [-1, 1]) {
            m.rod(-0.95, y, s * 0.95, 0.9, y + 1.2, s * 0.88, 0.025, 4);
            m.rod(s * 0.95, y, -0.95, s * 0.88, y + 1.2, 0.9, 0.025, 4);
          }
      m.box(-0.95, h, -0.95, 0.95, h + 0.08, 0.95);
      m.mat(L.METAL, [206, 208, 206]).lathe(0, h + 0.08, 0, [0.9, 0, 0.93, 0.05, 0.93, 1.5, 0.88, 1.56, 0.2, 1.75, 0, 1.76], lod ? 8 : 18);
    },
  },
  tent: {
    s: [2.6, 2, 3.5],
    far: true,
    draw: (m, _r, lod, a) => {
      const C: RGB = a ? [206, 200, 180] : [232, 230, 220],
        w = 2.6,
        l = 3.5,
        e = 1.5,
        t = 2.7;
      for (const s of [-1, 1]) {
        m.mat(L.CLOTH, C);
        if (s > 0) {
          m.tq(w, 0, l, w, 0, -l, w, e, -l, w, e, l);
          m.tq(w, e, l, w, e, -l, 0, t, -l, 0, t, l);
        } else {
          m.tq(-w, 0, -l, -w, 0, l, -w, e, l, -w, e, -l);
          m.tq(-w, e, -l, -w, e, l, 0, t, l, 0, t, -l);
        }
      }
      for (const s of [0, Math.PI]) {
        m.push().ry(s);
        m.mat(L.CLOTH, C, 0.92);
        m.tq(-w, 0, l, -0.6, 0, l, -0.6, 2.35, l, -w, e, l);
        m.tq(0.6, 0, l, w, 0, l, w, e, l, 0.6, 2.35, l);
        m.tq(-0.6, 2.05, l, 0.6, 2.05, l, 0, t, l, 0, t, l);
        m.mat(L.PLAIN, [44, 40, 36]).tq(-0.6, 0, l - 0.02, 0.6, 0, l - 0.02, 0.6, 2.1, l - 0.02, -0.6, 2.1, l - 0.02);
        m.pop();
      }
      if (lod) return;
      m.mat(L.WOOD);
      for (const x of [-w, w]) for (const z of [-l, 0, l]) m.rod(x, e, z, x * 1.4, 0, z * 1.12, 0.01, 3);
    },
  },
  lampost: {
    s: [0.1, 4, 0.1],
    draw: (m, _r, lod) => {
      m.mat(L.METAL, [70, 74, 78]).rod(0, -0.4, 0, 0, 4.6, 0, 0.055, lod ? 4 : 7, 0.04);
      m.rod(0, 4.55, 0, 0, 4.75, 0.7, 0.03, 5);
      m.box(-0.12, 4.68, 0.55, 0.12, 4.76, 1);
      m.mat(L.EMIT).glow = 255;
      m.box(-0.1, 4.66, 0.58, 0.1, 4.68, 0.97, 8);
      m.glow = 0;
    },
  },
  nameplate: {
    s: [1.6, 2, 0.12],
    draw: (m, _r, _l, a) => {
      m.mat(L.METAL, [96, 100, 104]);
      for (const x of [-1.3, 1.3]) m.rod(x, -0.5, -0.05, x, 2.15, -0.05, 0.04, 6);
      m.mat(L.METAL, [150, 152, 150]).box(-1.62, 1.28, -0.05, 1.62, 2.12, -0.01);
      signBoard(m, a, -1.6, 1.3, 1.6, 2.1, 0.01, [150, 150, 146]);
    },
  },
  mast: {
    s: [0.9, 6, 0.9],
    far: true,
    draw: (m, _r, lod, a) => {
      const H = a || 30,
        n = lod > 1 ? 6 : Math.round(H / 1.6),
        R = (y: number) => 0.85 * (1 - (y / H) * 0.72),
        P = [0, 2.094, 4.189];
      m.mat(L.CONCRETE).box(-1.2, -1, -1.2, 1.2, 0.25, 1.2);
      for (let i = 0; i < n; i++) {
        const y0 = (H * i) / n,
          y1 = (H * (i + 1)) / n;
        m.mat(L.METAL, (((i * 7) / n) | 0) % 2 ? [226, 224, 216] : [190, 62, 48]);
        for (let k = 0; k < 3; k++) {
          const p = P[k],
            q = P[(k + 1) % 3];
          m.rod(Math.cos(p) * R(y0), y0, Math.sin(p) * R(y0), Math.cos(p) * R(y1), y1, Math.sin(p) * R(y1), lod > 1 ? 0.09 : 0.04, 4);
          if (lod < 2) {
            m.rod(Math.cos(p) * R(y0), y0, Math.sin(p) * R(y0), Math.cos(q) * R(y1), y1, Math.sin(q) * R(y1), 0.018, 3);
            m.rod(Math.cos(p) * R(y0), y0, Math.sin(p) * R(y0), Math.cos(q) * R(y0), y0, Math.sin(q) * R(y0), 0.018, 3);
          }
        }
      }
      m.mat(L.METAL, [214, 214, 208]);
      m.rod(0, H, 0, 0, H + 3, 0, 0.03, 5);
      for (const [y, t] of [
        [H - 2, 0.4],
        [H - 4.5, 2.6],
        [H - 8, 4.4],
      ]) {
        m.push()
          .move(Math.cos(t) * 0.5, y, Math.sin(t) * 0.5)
          .ry(1.57 - t)
          .rx(1.5708);
        m.lathe(0, 0, 0, [0.6, 0, 0.62, 0.02, 0.62, 0.3, 0, 0.34], lod ? 8 : 16);
        m.pop();
      }
      m.mat(L.EMIT, [255, 90, 70]).glow = 255;
      m.lathe(0, H + 3, 0, [0.08, 0, 0.09, 0.1, 0, 0.18], 7);
      m.glow = 0;
    },
  },
  grave: {
    s: null,
    draw: (m, r, lod, a, T) => {
      const f = keep(m),
        g = gnd(f, T, 0, 0);
      if (lod) m.cast = 1;
      m.mat(L.MUD, [238, 224, 200], 0.86 + r() * 0.14);
      m.lathe(0, g - 0.08, 0, lod ? [1, 0, 0.6, 0.29, 0, 0.37] : [1, 0, 0.86, 0.16, 0.5, 0.32, 0, 0.37], lod ? 6 : 12, 0.5, 1.05);
      m.mat(L.STONE, [246, 238, 224]);
      const h = 0.35 + r() * 0.4;
      m.push()
        .move(0, g, -1.05)
        .rx((r() - 0.5) * 0.25)
        .rz((r() - 0.5) * 0.2);
      m.box(-0.14 - r() * 0.08, -0.2, -0.05, 0.14 + r() * 0.08, h, 0.05);
      m.pop();
      if (lod) return;
      m.push()
        .move(0, g, 1.02)
        .rz((r() - 0.5) * 0.3)
        .box(-0.11, -0.2, -0.05, 0.11, h * 0.6, 0.05);
      m.pop();
      if (a)
        for (let i = 0; i < 12; i++) {
          const t = (i / 12) * 6.283;
          m.push()
            .move(Math.cos(t) * 0.58, g, Math.sin(t) * 1.15)
            .ry(r() * 3)
            .box(-0.12, -0.08, -0.09, 0.12, 0.1 + r() * 0.08, 0.09);
          m.pop();
        }
    },
  },
};
/** Name of a thing as a map object. */
export const TH = 'pl_';
export const thingFns: Record<string, Fn> = Object.fromEntries(
  Object.entries(THINGS).map(([k, t]) => [TH + k, ((m, o, T, lod) => t.draw(m, rng((o.s * 0.97 + 0.011) % 1), lod, o.a ?? 0, T, o)) as Fn]),
);
/** Puts a thing on the ground of the world, with its collider. */
export function place(T: Town, k: string, x: number, z: number, yaw: number, a = 0, y?: number) {
  const o = T.add(TH + k, x, z, yaw, (Math.abs(x) * 0.37 + Math.abs(z) * 0.73) % 1, y, a),
    s = THINGS[k].s;
  if (s) T.box(x, o.y + s[1] / 2, z, s[0], s[1] / 2, s[2], yaw);
  return o;
}
