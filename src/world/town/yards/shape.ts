/** What makes one mud house differ from the next: surface, roof edge, foot, height steps, upper rooms, towers. The same at every distance and for the colliders. */
import { L, hex, noise3, pick, rng, type MB, type RGB } from '../mb';
import { here } from '../../../city';
import { inPoly, type House } from '../layout';
/** A house of mud brick in Kabul: straight walls with framed windows, not the worn farmhouse of the valleys. */
export const trim = (H: { k: string; dome?: boolean }) => H.k === 'mud' && !H.dome && !!here?.commerce;
export const isMud = (H: { k: string; dome?: boolean }) => (H.k === 'mud' || H.k === 'home') && !trim(H);
/** eave: 0 poles under brushwood, 1 plain rounded edge, 2 ragged brushwood, 3 raised rim. base: top of the stone foot over the floor, null = mud down to the ground. */
export interface Look {
  eave: number;
  base: number | null;
  sag: number;
  soot: boolean;
  cakes: boolean;
  ladder: boolean;
}
export function look(H: House): Look {
  const r = rng(H.s * 0.67 + H.id * 3.1e-5 + 0.003),
    q = r(),
    b = r(),
    sag = 0.35 + r() * 0.75;
  if (H.k === 'home') return { eave: 0, base: 0.12, sag: 0.5, soot: true, cakes: false, ladder: true };
  if (H.t === 'T04') return { eave: q < 0.3 ? 0 : q < 0.55 ? 1 : 3, base: b < 0.2 ? null : -0.15, sag: sag * 0.5, soot: r() < 0.15, cakes: false, ladder: r() < 0.1 };
  if (H.dome) return { eave: q < 0.62 ? 1 : 3, base: b < 0.6 ? null : 0.2 + r() * 0.5, sag: sag * 0.6, soot: r() < 0.2, cakes: false, ladder: r() < 0.1 };
  return {
    eave: H.qala ? 1 : H.part && H.h < 1.5 ? (q < 0.6 ? 1 : 3) : q < 0.34 ? 0 : q < 0.6 ? 1 : q < 0.86 ? 2 : 3,
    base: H.part || b < 0.42 ? null : b < 0.75 ? -0.25 : 0.2 + r() * 0.3,
    sag,
    soot: r() < 0.38,
    cakes: r() < 0.1,
    ladder: r() < 0.16,
  };
}
/** Extent of the outline in the frame of the front: along it (u) and out of it (v), from the centre. */
export function extent(H: House) {
  const ax = H.fz,
    az = -H.fx;
  let u0 = 1e9,
    u1 = -1e9,
    v0 = 1e9,
    v1 = -1e9;
  for (let k = 0; k < H.p.length; k += 2) {
    const x = H.p[k] - H.cx,
      z = H.p[k + 1] - H.cz,
      u = x * ax + z * az,
      v = -x * az + z * ax;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  return { ax, az, u0, u1, v0, v1, at: (u: number, v: number): [number, number] => [H.cx + u * ax - v * az, H.cz + u * az + v * ax] };
}
/** Outline of a rectangle in that frame, in the turning direction the houses use. Edge 0 is the front. */
export const rectP = (at: (u: number, v: number) => [number, number], u0: number, u1: number, v0: number, v1: number) => [
  ...at(u0, v1),
  ...at(u1, v1),
  ...at(u1, v0),
  ...at(u0, v0),
];
const NONE: House[] = [];
export interface Corner {
  x: number;
  z: number;
  g: number;
  i: number;
}
/** Raised ends and upper rooms on the roof, as small houses of their own. */
export function parts(H: House): House[] {
  if (H.part || H.dome || H.k !== 'mud' || H.sign || H.gate || H.qala || H.walk !== undefined || H.shed || H.h > 5) return NONE;
  const r = rng(H.s * 0.37 + 0.19),
    E = extent(H),
    w = E.u1 - E.u0,
    d = E.v1 - E.v0,
    q = r();
  if (w * d < 26 || w < 5.4 || d < 3.2) return NONE;
  let pw: number,
    h: number,
    a0 = E.v0,
    a1 = E.v1;
  if (q < 0.17) {
    pw = Math.min(w * 0.7, 3.3 + r() * 2.2);
    h = 2.15 + r() * 0.35;
    if (d > 5 && r() < 0.6) {
      if (r() < 0.5) a0 = a1 - 3.6 - r();
      else a1 = a0 + 3.6 + r();
    }
  } else if (q < 0.6) {
    pw = w * (0.26 + r() * 0.32);
    h = 0.28 + r() * 0.62;
  } else return NONE;
  const left = r() < 0.5,
    u0 = left ? E.u0 : E.u1 - pw,
    u1 = left ? E.u0 + pw : E.u1;
  for (const [a, b] of [
    [0.05, 0.05],
    [0.95, 0.05],
    [0.95, 0.95],
    [0.05, 0.95],
    [0.5, 0.5],
  ])
    if (!inPoly(...E.at(u0 + (u1 - u0) * a, a0 + (a1 - a0) * b), H.p)) return NONE;
  const [cx, cz] = E.at((u0 + u1) / 2, (a0 + a1) / 2),
    y = H.y + H.h;
  return [{ ...H, p: rectP(E.at, u0, u1, a0, a1), h, y, lo: y - 0.45, hi: y, s: (H.s * 7.31 + 0.137) % 1, cx, cz, fe: 0, yard: false, blind: 0, part: true, floors: undefined }];
}
/** Lets a mud house sink and dry out of true: the roof line sags and tilts, the top of the stone foot wanders. Works on the vertices written since v0. */
export function settle(m: MB, v0: number, H: House, sag: number, base: number | null) {
  const p = m.p,
    top = H.y + H.h,
    a = H.s * 31,
    tx = Math.sin(a * 5) * 0.014,
    tz = Math.cos(a * 7) * 0.014,
    foot = base === null ? -1e9 : base;
  for (let i = v0 * 3, n = m.vn * 3; i < n; i += 3) {
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2];
    let t = (y - top + 1.25) / 1.15;
    if (t > 0) {
      t = t > 1 ? 1 : t * t * (3 - 2 * t);
      p[i + 1] += t * sag * ((noise3(x * 0.17, a, z * 0.17) - 0.5) * 0.62 + (noise3(x * 0.6, a, z * 0.6) - 0.5) * 0.16 + (x - H.cx) * tx + (z - H.cz) * tz);
    } else if (Math.abs(y - foot) < 0.004) p[i + 1] += (noise3(x * 0.8, 3, z * 0.8) - 0.5) * 0.6;
  }
}
export const DOORC = [0xffffff, 0xe9dcc8, 0xcdbba0, 0xb9c4c0, 0xa8b8c4, 0xd8c4a4].map(hex);
export const CURTAIN = [0x6e3034, 0x35506e, 0x7a6a4c, 0x3f5f4c, 0x8a7a62, 0x59405e].map(hex);
/** Corner towers of an old fortified house. */
/** Radius and height over the roof of one tower. */
export const towerSize = (H: House, i: number): [number, number] => [1.25 + ((H.s * 61.7 + i * 0.39) % 1) * 0.35, 0.7 + ((H.s * 23.1 + i * 0.57) % 1) * 0.8];
export function towers(m: MB, H: House, tint: RGB, lod: number, corners: Corner[]) {
  const top = H.y + H.h,
    r = rng(H.s * 0.43 + 0.09),
    seg = lod > 1 ? 6 : lod ? 9 : 18;
  m.world();
  for (const c of corners) {
    const [R, up] = towerSize(H, c.i),
      lo = Math.min(H.lo, c.g - 0.8),
      h = top + up - lo,
      q: number[] = [],
      n = lod ? 1 : 9;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      q.push(R * (1.2 - 0.26 * t) * (1 + (lod ? 0 : (r() - 0.5) * 0.035)), h * t);
    }
    if (lod < 2) q.push(R * 0.62, h + 0.02, R * 0.58, h - 0.5, 0, h - 0.5);
    else q.push(0, h);
    m.mat(L.PAKHSA, tint).weather(c.g, top + up);
    m.lathe(c.x, lo, c.z, q, seg);
    m.weather();
    if (lod) continue;
    for (let k = 0; k < 7; k++) {
      const a = r() * 6.28,
        y = top - 0.4 - r() * 1.6,
        rr = R * 0.98;
      m.push()
        .move(c.x + Math.cos(a) * rr, y, c.z + Math.sin(a) * rr)
        .ry(Math.PI / 2 - a);
      m.mat(L.PLAIN, [24, 19, 15]).box(-0.09, 0, -0.1, 0.09, 0.24, 0.05, 16);
      m.mat(L.WOOD).rod(-0.2, 0.26, 0.03, 0.2, 0.26, 0.03, 0.03, 5);
      m.pop();
    }
  }
}
/** Timber gallery along the upper floor of a two-storey house. */
export function gallery(m: MB, l: number, y: number, top: number, ground: (x: number) => number, lod: number, c: RGB, s: number) {
  const D = 1.5,
    n = Math.max(2, Math.round(l / 2.3)),
    r = rng(s * 0.9 + 0.05);
  m.mat(L.PLANKS, [205, 184, 152]).box(0.1, y - 0.1, 0, l - 0.1, y, D, 1 | 2 | 4 | 8 | 16);
  if (lod) {
    m.mat(L.ROOF).box(-0.1, top - 0.16, 0, l + 0.1, top + 0.02, D + 0.25, 31);
  } else {
    m.mat(L.BRUSH, [190, 170, 145]).box(-0.15, top - 0.12, 0, l + 0.15, top - 0.04, D + 0.3, 31);
    m.mat(L.ROOF).box(-0.12, top - 0.04, 0, l + 0.12, top + 0.08, D + 0.24, 31);
    for (let x = 0.2; x < l; x += 0.5) m.mat(L.WOOD).rod(x, top - 0.18, 0, x + (r() - 0.5) * 0.05, top - 0.18, D + 0.34, 0.045, 5, 0.04, true);
  }
  for (let i = 0; i <= n; i++) {
    const x = 0.16 + ((l - 0.32) * i) / n,
      g = ground(x);
    m.mat(L.WOOD, c);
    if (lod) {
      m.box(x - 0.06, g - 0.3, D - 0.12, x + 0.06, top - 0.15, D, 51);
      continue;
    }
    m.rod(x, g - 0.3, D - 0.08, x, y - 0.1, D - 0.08, 0.075, 7);
    m.box(x - 0.055, y, D - 0.13, x + 0.055, top - 0.2, D - 0.02);
    m.box(x - 0.24, top - 0.32, D - 0.12, x + 0.24, top - 0.2, D - 0.03);
  }
  m.mat(L.WOOD, c);
  if (lod) {
    m.box(0.1, y + 0.82, D - 0.1, l - 0.1, y + 0.9, D - 0.04, 28);
    return;
  }
  m.box(0.1, top - 0.24, D - 0.14, l - 0.1, top - 0.12, D);
  m.box(0.1, y + 0.84, D - 0.11, l - 0.1, y + 0.91, D - 0.03);
  m.box(0.1, y + 0.1, D - 0.1, l - 0.1, y + 0.15, D - 0.04);
  for (let x = 0.25; x < l - 0.15; x += 0.15) m.box(x - 0.014, y + 0.15, D - 0.084, x + 0.014, y + 0.84, D - 0.056, 51);
  m.rod(0.1, y - 0.16, D - 0.08, l - 0.1, y - 0.16, D - 0.08, 0.07, 6);
}
export { pick };
