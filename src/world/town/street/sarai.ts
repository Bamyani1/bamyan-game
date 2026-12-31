/** A roofed market from inside: lanes under a low concrete ceiling on beams, and the stalls along them. The plan is sarai_plan.ts. No light of the sky gets in but at the doors, so the light of the lamps is laid into the colours of every wall. */
import type { Misc, Town, Unit } from '../layout';
import { hex, L, pick, rng, TILE, type Daylight, type MB, type RGB, type Rnd } from '../mb';
import { daylight } from '../rooms/daylight';
import { pic } from '../rooms/kit';
import { bulb, pavement } from '../shop';
import { METALS } from '../yards/palette';
import { board } from './board';
import { dariOf } from './dari';
import { LOOKS, type Look } from './sarai_goods';
import { STAIR, stepRise, type Inside, type Lamp, type Side } from './sarai_plan';
import { dress, THINGS } from './sarai_walls';
import { CELLS, counterful, cubbies, cubbiesSide, onHooks } from './sarai_ware';
/** Cloth and oilcloth before a counter. */
export const SHEETS = [0x8e3a34, 0x3d5788, 0xc9c5b8, 0x8a3230, 0x4c7480, 0x6f6a5c, 0x9aa79e, 0x5c3b52].map(hex);
const RAW: RGB = [176, 170, 160],
  LIME: RGB = [206, 200, 186],
  FLOOR: RGB = [178, 170, 158],
  LIMES: RGB[] = [[198, 192, 178], [186, 200, 194], [208, 196, 164], [196, 198, 204]],
  WOODS: RGB[] = [[196, 160, 118], [196, 160, 118], [212, 208, 198], [150, 112, 78], [166, 186, 184]],
  STOOLS = [0x2f62b8, 0xb8302c, 0xd98aa4, 0xe8e6e0, 0xd9732c].map(hex),
  /** how bright surfaces are of themselves: over 148 they show by day too (material.ts) */ GLOW = 168,
  /** height of a stall's opening */ OPEN = 2.12;
/** Light of the lamps at a point (u, d, metres over the floor) that faces n: red, green, blue. */
function lit(near: Lamp[], u: number, d: number, y: number, nu: number, nd: number, ny: number, o: number[]) {
  let r = 0.13,
    g = 0.13,
    b = 0.14;
  for (const [lu, ld, ly, kind] of near) {
    const x = lu - u,
      z = ld - d,
      h = ly - y,
      q = x * x + z * z + h * h,
      c = Math.max(0, (x * nu + z * nd + h * ny) / Math.sqrt(q + 0.01)) * 0.8 + 0.2,
      e = ((kind === 3 ? 0.55 : kind === 2 ? 1 : 0.85) * c) / (0.7 + q * 0.46);
    r += e * (kind ? 0.92 : 1.05);
    g += e * (kind ? 0.98 : 0.9);
    b += e * (kind ? 1.02 : 0.66);
  }
  o[0] = Math.min(1.25, r);
  o[1] = Math.min(1.25, g);
  o[2] = Math.min(1.25, b);
}
const _c = [0, 0, 0];
/** Daylight through the doors, as every corner of the market gets it. */
const days = new WeakMap<Inside, Daylight>();
function day(m: MB, I: Inside) {
  let D = days.get(I);
  if (!D) {
    m.push().frame(I.f.x, I.y, I.f.z, I.f.ax, I.f.az);
    D = daylight(m, I.steps.map((q) => [(q.u0 + q.u1) / 2, 1.3, -q.d, 2.8, 2.6, 0, -q.out]), 700);
    m.pop();
    days.set(I, D);
  }
  return D;
}
/** A flat piece from o along a and b, in the frame of the market (u, height, -d), lit by its lamps. */
function sheet(m: MB, near: Lamp[], layer: number, c: RGB, o: number[], a: number[], b: number[], step: number) {
  const la = Math.hypot(...a),
    lb = Math.hypot(...b),
    na = Math.max(1, Math.round(la / step)),
    nb = Math.max(1, Math.round(lb / step)),
    n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((v) => v / (la * lb)),
    k = 1 / (TILE[layer] ?? 1),
    s = m.vn;
  m.mat(layer, c);
  for (let j = 0; j <= nb; j++)
    for (let i = 0; i <= na; i++) {
      const p = [0, 1, 2].map((q) => o[q] + (a[q] * i) / na + (b[q] * j) / nb);
      lit(near, p[0], -p[2], p[1], n[0], -n[2], n[1], _c);
      m.r = Math.min(255, c[0] * _c[0]);
      m.g = Math.min(255, c[1] * _c[1]);
      m.b = Math.min(255, c[2] * _c[2]);
      /* the grain runs on from piece to piece */ const up = Math.abs(n[1]) > 0.5;
      m.v(p[0], p[1], p[2], n[0], n[1], n[2], (up ? p[0] : p[0] + p[2]) * k, (up ? p[2] : p[1]) * k);
    }
  for (let j = 0; j < nb; j++)
    for (let i = 0; i < na; i++) {
      const q = s + j * (na + 1) + i;
      m.t(q, q + 1, q + na + 2);
      m.t(q, q + na + 2, q + na + 1);
    }
}
/** A block with its corner at o, seen from below and from its four sides. */
function block(m: MB, near: Lamp[], layer: number, c: RGB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, step: number, under = true) {
  const X = x1 - x0,
    Y = y1 - y0,
    Z = z1 - z0;
  sheet(m, near, layer, c, [x0, y0, z1], [X, 0, 0], [0, Y, 0], step);
  sheet(m, near, layer, c, [x1, y0, z0], [-X, 0, 0], [0, Y, 0], step);
  sheet(m, near, layer, c, [x1, y0, z1], [0, 0, -Z], [0, Y, 0], step);
  sheet(m, near, layer, c, [x0, y0, z0], [0, 0, Z], [0, Y, 0], step);
  if (under) sheet(m, near, layer, c, [x0, y0, z0], [X, 0, 0], [0, 0, Z], step);
}
const start = (m: MB, I: Inside, glow: number) => {
  m.weather();
  m.indoor = true;
  m.day = day(m, I);
  m.cast = 0;
  m.glow = glow;
};
const end = (m: MB) => {
  m.indoor = false;
  m.day = null;
  m.glow = 0;
  m.cast = 2;
};
/** One stretch of a lane: floor, ceiling, beams, bare walls, lamps, wires; at the doors also what one sees of it from the street. */
export function lane(m: MB, o: Misc, T: Town, lod: number) {
  const I = o.of!,
    P = I.parts[o.a!],
    [u0, d0, u1, d1] = P,
    H = I.s.h,
    step = lod ? 4.4 : 1.1,
    r = rng((o.s * 3.3 + o.a! * 0.137) % 1),
    mid = [(u0 + u1) / 2, (d0 + d1) / 2],
    near = I.lamps.filter((q) => Math.abs(q[0] - mid[0]) < 9 && Math.abs(q[1] - mid[1]) < 9),
    has = (u: number, d: number, e = 0.001) => u > u0 - e && u < u1 + e && d >= d0 - e && d < d1 + (e > 0.01 ? e : 0);
  m.seed = 1;
  m.frame(I.f.x, I.y, I.f.z, I.f.ax, I.f.az);
  start(m, I, GLOW);
  sheet(m, near, L.CONCRETE, FLOOR, [u0, 0, -d0], [u1 - u0, 0, 0], [0, 0, d0 - d1], step);
  sheet(m, near, L.CONCRETE, LIME, [u0, H, -d1], [u1 - u0, 0, 0], [0, 0, d1 - d0], step);
  I.beams.forEach(([li, s], bi) => {
    const q = I.s.lanes[li],
      up = q[3] - q[1] > q[2] - q[0],
      c = up ? [(q[0] + q[2]) / 2, q[1] + s] : [q[0] + s, (q[1] + q[3]) / 2];
    if (!has(c[0], c[1])) return;
    const k = 0.9 + ((bi * 0.37) % 1) * 0.12,
      col: RGB = [RAW[0] * k, RAW[1] * k, RAW[2] * k];
    if (up) block(m, near, L.CONCRETE, col, q[0], H - 0.34, -c[1] - 0.15, q[2], H, -c[1] + 0.15, step);
    else block(m, near, L.CONCRETE, col, c[0] - 0.15, H - 0.34, -q[3], c[0] + 0.15, H, -q[1], step);
  });
  for (const w of I.walls) {
    const x = (w.x + (w.ax * w.w) / 2 - I.f.x) * I.f.ax + (w.z + (w.az * w.w) / 2 - I.f.z) * I.f.az,
      d = (w.x + (w.ax * w.w) / 2 - I.f.x) * I.f.az - (w.z + (w.az * w.w) / 2 - I.f.z) * I.f.ax;
    if (has(x, d, 0.05)) bare(m, I, near, w, x, d, step, r, lod);
  }
  if (I.s.stair) {
    const q = I.s.stair;
    if (has((q[0] + q[2]) / 2, q[1] - 0.5)) stair(m, near, q, H, step, lod);
  }
  if (!lod) {
    lamps(m, I, near, has);
    ceiling(m, I, P, r, near);
  }
  end(m);
  I.steps.forEach((q) => {
    if (has((q.u0 + q.u1) / 2, q.d - q.out * -0.5) || has((q.u0 + q.u1) / 2, q.d + q.out * -0.5)) porch(m, I, q, T, lod);
  });
}
/** Limewash that has come off in patches, a painted band along the foot, papers. */
function bare(m: MB, I: Inside, near: Lamp[], w: Side, u: number, d: number, step: number, r: Rnd, lod: number) {
  const a = [w.ax * I.f.ax + w.az * I.f.az, 0, -(w.ax * I.f.az - w.az * I.f.ax)],
    o = [u - (a[0] * w.w) / 2, 0, -d - (a[2] * w.w) / 2],
    n = [-a[2], 0, a[0]],
    on = (x: number, y: number, z: number) => [o[0] + a[0] * x + n[0] * z, y, o[2] + a[2] * x + n[2] * z];
  sheet(m, near, L.PLASTER, LIME, o, a.map((v) => v * w.w), [0, I.s.h, 0], step);
  if (lod || w.w < 0.4) return;
  sheet(m, near, L.PLASTER, [122, 134, 130], on(0, 0, 0.004), a.map((v) => v * w.w), [0, 0.95, 0], step);
  for (let x = 0.3 + r(); x < w.w - 0.8; x += 1.2 + r() * 2.4) {
    const q = 0.3 + r() * 0.6,
      y = 0.9 + r() * 1.2;
    sheet(m, near, L.CONCRETE, [150, 142, 130], on(x, y, 0.008), a.map((v) => v * Math.min(q, w.w - x)), [0, 0.25 + r() * 0.5, 0], step);
  }
  m.push()
    .move(...(on(0, 0, 0.012) as [number, number, number]))
    .ry(Math.atan2(n[0], n[2]));
  dress(m, w.w, r, I.s.h, (x) => {
    const p = on(x, 0, 0);
    lit(near, p[0], -p[2], 1.6, n[0], -n[2], 0, _c);
    return Math.max(0.45, Math.min(1, (_c[0] + _c[1] + _c[2]) * 0.6));
  });
  m.pop();
}
function stair(m: MB, near: Lamp[], [a, b, c, d]: number[], H: number, step: number, lod: number) {
  sheet(m, near, L.CONCRETE, [92, 88, 84], [a, 0, -d], [c - a, 0, 0], [0, H, 0], step);
  sheet(m, near, L.CONCRETE, [120, 114, 108], [a, H, -d], [c - a, 0, 0], [0, 0, d - b], step);
  sheet(m, near, L.CONCRETE, FLOOR, [a, 0, -b], [c - a, 0, 0], [0, 0, -0.25], step);
  sheet(m, near, L.PLASTER, LIME, [a, 0, -b], [0, 0, b - d], [0, H, 0], step);
  sheet(m, near, L.PLASTER, LIME, [c, 0, -d], [0, 0, d - b], [0, H, 0], step);
  for (let i = 0; i < 9; i++) block(m, near, L.CONCRETE, [158, 152, 144], a, STAIR.rise * i, -d, c, STAIR.rise * (i + 1), -(b + 0.25 + STAIR.run * i), 2, false), sheet(m, near, L.CONCRETE, [158, 152, 144], [a, STAIR.rise * (i + 1), -(b + 0.25 + STAIR.run * i)], [c - a, 0, 0], [0, 0, -STAIR.run], 2);
  if (lod) return;
  // the folding grille that shuts off the floor above, and cartons that wait to be carried up
  const z = -(b + 0.25 + STAIR.run * STAIR.n),
    y = STAIR.rise * STAIR.n;
  m.mat(L.METAL, [96, 104, 108]);
  for (let i = 0; i <= 9; i++) m.box(a + ((c - a - 0.02) * i) / 9, y, z - 0.02, a + ((c - a - 0.02) * i) / 9 + 0.02, H, z);
  for (const h of [0.1, 0.9, 1.7]) m.box(a, y + h, z - 0.02, c, y + h + 0.04, z + 0.01);
  m.mat(L.BOXES, [210, 190, 160], 0.75);
  m.ubox(a + 0.03, STAIR.rise, -(b + 0.62), a + 0.36, STAIR.rise + 0.34, -(b + 0.28), 63);
  m.ubox(a + 0.03, STAIR.rise * 3, -(b + 1.2), a + 0.4, STAIR.rise * 3 + 0.42, -(b + 0.86), 63);
}
function lamps(m: MB, I: Inside, near: Lamp[], has: (u: number, d: number) => boolean) {
  const g = m.glow;
  for (const [u, d, y, k] of near) {
    if (!has(u, d) || k === 3) continue;
    if (k < 2) {
      bulb(m, u, y, -d, I.s.h - y);
      continue;
    }
    m.mat(L.PLAIN, [222, 222, 216]).box(u - 0.62, y + 0.02, -d - 0.03, u + 0.62, I.s.h, -d + 0.03, 63);
    m.mat(L.EMIT, [236, 244, 255]).glow = 238;
    m.box(u - 0.6, y - 0.02, -d - 0.018, u + 0.6, y + 0.018, -d + 0.018, 63);
    m.glow = g;
  }
}
/** Black cables in loose bundles, up in the corners between wall and ceiling so that they clear the boards of the stalls; a pale pipe, a small fan. */
function ceiling(m: MB, I: Inside, [u0, d0, u1, d1]: number[], r: Rnd, near: Lamp[]) {
  const up = d1 - d0 > u1 - u0,
    l = up ? d1 - d0 : u1 - u0,
    W = up ? u1 - u0 : d1 - d0,
    H = I.s.h,
    pt = (s: number, side: number): [number, number] => (up ? [u0 + side * (u1 - u0), -(d0 + s)] : [u0 + s, -(d0 + side * (d1 - d0))]);
  m.mat(L.PLAIN, [26, 25, 26]);
  for (let i = 0; i < 5; i++) {
    const at = (0.035 + r() * 0.06) / W,
      side = i % 2 ? at : 1 - at,
      top = H - 0.03 - r() * 0.05;
    let p = pt(0, side),
      y = top;
    for (let s = 1; s <= 4; s++) {
      const q = pt((l * s) / 4, side),
        h = s < 4 ? top - r() * 0.035 : top;
      m.rod(p[0], y, p[1], q[0], h, q[1], 0.007 + r() * 0.007, 3);
      p = q;
      y = h;
    }
  }
  const a = pt(0, 0.16 / W),
    b = pt(l, 0.16 / W);
  m.mat(L.PLAIN, [150, 148, 140]).rod(a[0], H - 0.035, a[1], b[0], H - 0.035, b[1], 0.028, 5);
  if (r() < 0.4) {
    const [x, z] = pt(l * (0.3 + r() * 0.4), 0.5);
    if (near.every((q) => q[3] === 3 || Math.hypot(q[0] - x, q[1] + z) > 0.8)) {
      m.mat(L.PLAIN, [206, 206, 200]).rod(x, H, z, x, 2.62, z, 0.012, 4);
      m.lathe(x, 2.56, z, [0, 0, 0.07, 0.02, 0.07, 0.07, 0, 0.09], 8);
      for (let i = 0; i < 3; i++) {
        m.push().move(x, 2.6, z).ry(i * 2.094 + r());
        m.box(0.06, 0, -0.045, 0.42, 0.008, 0.045, 63);
        m.pop();
      }
    }
  }
}
/** The step before a door, the concrete frame round it, and over the front one a board. */
function porch(m: MB, I: Inside, q: Inside['steps'][number], T: Town, lod: number) {
  const s = q.out,
    lo = -1.6;
  m.push();
  if (s > 0) m.move(q.u0, 0, -q.d);
  else m.move(q.u1, 0, -q.d).ry(Math.PI);
  const w = q.u1 - q.u0;
  m.mat(L.CONCRETE, [196, 190, 180]);
  m.box(0, lo, 0, w, 0, q.land, 1 | 2 | 4 | 16);
  for (let i = 1; i <= q.n; i++) m.box(0, lo, q.land + 0.3 * (i - 1), w, -stepRise * i, q.land + 0.3 * i, 1 | 2 | 4 | 16);
  m.mat(L.CONCRETE, [172, 166, 156]);
  for (const x of [0, w - 0.45]) m.box(x + 0.02, 0, -0.1, x + 0.43, 2.6, 0.1, 63);
  m.box(0.02, 2.6, -0.1, w - 0.02, 2.85, 0.14, 63);
  if (s > 0) {
    const [x, , z] = m.f;
    pavement(m, { x, z, ax: I.f.ax, az: I.f.az, w, fy: I.y, walk: q.walk ?? 0, s: 0.4 } as Unit, T, lod, q.land + 0.3 * q.n);
    board(m, { kind: 'market', name: 'MARKET', line: '', dari: dariOf('MARKET', ''), real: false }, 0.12, 2.9, w - 0.12, 3.75, 0.2, Math.min(1, lod), 0.31, 170);
    if (!lod) {
      /* leaves of the gate, folded back to the walls of the passage */ m.mat(L.DOORMETAL, [96, 116, 124]);
      for (const x of [0.46, w - 0.5]) m.ubox(x, 0.03, -1.35, x + 0.035, 2.5, -0.12, 63);
    }
  }
  m.pop();
}
/** A stall, in the frame of its front: x along it, z into the lane. */
export function stall(m: MB, u: Unit, lod: number) {
  if (lod > 1) return;
  const { I, goods } = u.inside!,
    k = LOOKS[goods],
    w = u.w,
    H = I.s.h,
    D = -u.d,
    r = rng(u.s * 0.91 + 0.05),
    ac = METALS[(u.accent * METALS.length) | 0];
  m.seed = 1;
  m.frame(u.x, u.fy, u.z, u.ax, u.az);
  start(m, I, GLOW);
  // columns, the lintel with its board: as bright as the lane before them
  const mu = u.x + (u.ax * w) / 2 - u.az * 0.7 - I.f.x,
    mz = u.z + (u.az * w) / 2 + u.ax * 0.7 - I.f.z,
    U = mu * I.f.ax + mz * I.f.az,
    V = mu * I.f.az - mz * I.f.ax;
  lit(I.lamps.filter((q) => q[3] < 3 && Math.abs(q[0] - U) < 5 && Math.abs(q[1] - V) < 5), U, V, 1.9, 0, 0, 0, _c);
  const t = Math.max(0.42, Math.min(1, (_c[0] + _c[1] + _c[2]) * 0.8)),
    c: RGB = [RAW[0] * t, RAW[1] * t, RAW[2] * t];
  m.mat(L.CONCRETE, c);
  for (const x of [0, w - 0.16]) m.box(x, 0, -0.16, x + 0.16, H, 0.05, lod ? 16 : 1 | 2 | 16);
  m.mat(L.PLASTER, LIME, 0.92 * t).box(0.16, OPEN, -0.16, w - 0.16, H, 0, lod ? 16 : 8 | 16);
  if (!lod && u.accent > 0.45) {
    /* a wire comes down the column to a switch */ m.mat(L.PLAIN, [44, 42, 42], t).rod(0.06, 1.42, 0.058, 0.06, H, 0.058, 0.008, 3);
    m.mat(L.PLAIN, [222, 220, 210], t).box(0.02, 1.32, 0.05, 0.1, 1.43, 0.08, 1 | 2 | 4 | 8 | 16);
  }
  if (u.tint < 0.62) {
    const l = Math.min(w - 0.5, 1.3 + u.tint * 1.6),
      x = 0.2 + (w - 0.4 - l) * u.accent;
    board(m, u.biz!, x, OPEN + 0.12, x + l, OPEN + 0.12 + (u.s < 0.4 && !u.biz!.dari ? 0.28 : 0.42), 0.035, lod, u.s, 165);
    m.glow = GLOW;
  }
  m.mat(L.CONCRETE, FLOOR, 0.62 * t).tq(0, 0.002, 0.03, w, 0.002, 0.03, w, 0.002, -0.2, 0, 0.002, -0.2);
  if (!u.open) {
    if (u.tint > 0.4 || lod) m.mat(L.SHUTTER, ac, 0.8 * t).face(0.16, 0, w - 0.16, OPEN, -0.06);
    else {
      m.mat(L.PLAIN, [22, 20, 18]).face(0.16, 0, w - 0.16, OPEN, -0.1);
      m.mat(L.DOORMETAL, [142, 146, 148], 0.85 * t);
      m.face(0.16, 0, w / 2 - 0.01, OPEN, -0.06);
      m.face(w / 2 + 0.01, 0, w - 0.16, OPEN, -0.06);
    }
    if (!lod) m.mat(L.METAL, [176, 150, 80]).box(w / 2 - 0.04, 0.98, -0.06, w / 2 + 0.04, 1.08, -0.02);
    return end(m);
  }
  if (lod) {
    pic(m, k.shelf, 0.16, 0, w - 0.16, OPEN, -0.5, 0, 0, 1, 0.8, 0.8);
    m.mat(L.CLOTH, SHEETS[(u.s * SHEETS.length) | 0], 0.8).face(0.16, 0, w - 0.16, 0.9, -0.1);
    return end(m);
  }
  open(m, u, k, w, D, r);
  end(m);
}
function open(m: MB, u: Unit, k: Look, w: number, D: number, r: Rnd) {
  const a = 0.16,
    b = w - 0.16,
    kind = u.inside!.goods;
  m.glow = 196;
  m.mat(L.PLASTER, pick(r, LIMES), 0.7).tq(a, 0, -0.16, a, 0, D, a, OPEN, D, a, OPEN, -0.16);
  m.tq(b, 0, D, b, 0, -0.16, b, OPEN, -0.16, b, OPEN, D);
  m.tq(a, 0, D, b, 0, D, b, OPEN, D, a, OPEN, D);
  m.mat(L.PLAIN, [170, 164, 152], 0.6).tq(a, OPEN, D, b, OPEN, D, b, OPEN, 0, a, OPEN, 0);
  m.mat(L.CONCRETE, FLOOR, 0.7).tq(a, 0.004, 0, b, 0.004, 0, b, 0.004, D, a, 0.004, D);
  // cubbies from the floor to the ceiling, behind and on both sides; often a piece of the wall is left for a calendar, a clock, a mirror
  const wood: RGB = pick(r, WOODS),
    x2 = a + (b - a) * (r() < 0.55 ? 0.62 + r() * 0.1 : 1),
    flip = r() < 0.5,
    [p, q] = flip ? [a + b - x2, b] : [a, x2];
  cubbies(m, kind, p, q, 0.08, OPEN - 0.04, D + 0.004, 0.3, r, wood);
  if (x2 < b) {
    const [c, d] = flip ? [a, p] : [q, b],
      mid = (c + d) / 2;
    m.push().move(0, 0, D + 0.004);
    m.glow = 178;
    if (r() < 0.5) onHooks(m, kind, c + 0.08, d - 0.08, 1.5, 0, r);
    else cubbies(m, kind, c + 0.03, d - 0.03, 0.08, 1.28, 0, 0.28, r, wood);
    pick(r, THINGS)(m, mid, 1.8, r, 0.95);
    m.pop();
    m.glow = 196;
  }
  cubbiesSide(m, kind, a, D + 0.32, -0.78, 0.08, OPEN - 0.04, 1, 0.24, r, wood);
  if (r() < 0.75) cubbiesSide(m, kind, b, D + 0.32, -0.78, 0.08, OPEN - 0.04, -1, 0.24, r, wood);
  // the front ends of the side walls, over the counter
  for (const s of [1, -1]) {
    m.push();
    if (s > 0) m.move(a, 0, -0.1).ry(Math.PI / 2);
    else m.move(b, 0, -0.76).ry(-Math.PI / 2);
    if (r() < 0.55) onHooks(m, kind, 0.04, 0.62, 1.96, 0.004, r);
    else pick(r, THINGS)(m, 0.33, 1.62, r, 0.9);
    m.pop();
  }
  // the counter, with a gap for the man behind it
  const gap = r() < 0.5 ? 0.5 : 0,
    x0 = a + (r() < 0.5 ? gap : 0),
    x1 = b - (x0 > a ? 0 : gap),
    top = k.glass ? 0.98 : 0.82 + r() * 0.1;
  m.cast = 1;
  if (k.glass) glassCase(m, kind, x0, x1, top, r);
  else {
    const c = pick(r, SHEETS);
    m.mat(L.PLANKS, wood, 0.8).box(x0, top - 0.03, -0.66, x1, top, -0.06, 1 | 2 | 4 | 16);
    m.mat(L.CLOTH, c, 0.92).tq(x0, 0.06, -0.075, x1, 0.06, -0.075, x1, top - 0.02, -0.055, x0, top - 0.02, -0.055);
    m.mat(L.CLOTH, c, 0.8).tq(x0, 0.06, -0.62, x0, 0.06, -0.075, x0, top - 0.02, -0.055, x0, top - 0.02, -0.62);
    m.tq(x1, 0.06, -0.075, x1, 0.06, -0.62, x1, top - 0.02, -0.62, x1, top - 0.02, -0.055);
  }
  m.cast = 0;
  m.push().move(0, 0, -0.08);
  counterful(m, kind, x0 + 0.06, x1 - 0.04, top + 0.002, 0.52, r);
  m.pop();
  if (k.hang)
    /* the middle stays free for the buyer */ for (const [c, d] of [[a + 0.06, a + (b - a) * 0.27], [b - (b - a) * 0.27, b - 0.06]]) if (r() < 0.8) onHooks(m, kind, c, d, OPEN - 0.05, -0.08, r);
  // light under the lintel, a stool in the lane
  if (r() < 0.6) {
    m.mat(L.EMIT, [238, 245, 255]).glow = 240;
    m.box(w / 2 - 0.55, OPEN - 0.05, -0.24, w / 2 + 0.55, OPEN - 0.015, -0.205, 63);
  } else bulb(m, w * (0.35 + r() * 0.3), OPEN - 0.3, -0.5, 0.3);
  if (r() < 0.3) {
    m.glow = GLOW;
    m.mat(L.PLAIN, pick(r, STOOLS), 0.6).lathe(r() < 0.5 ? 0.24 : w - 0.24, 0, 0.24, [0.17, 0, 0.155, 0.02, 0.12, 0.4, 0.135, 0.43, 0, 0.435], 10);
  }
}
/** A counter one looks into: two boards of goods behind a metal frame. The pane itself is not drawn. */
function glassCase(m: MB, kind: string, x0: number, x1: number, top: number, r: Rnd) {
  const f: RGB = pick(r, [[214, 216, 214], [168, 46, 40], [232, 232, 228]] as RGB[]),
    back: RGB = pick(r, [[226, 222, 212], [74, 34, 44], [40, 48, 70]] as RGB[]);
  m.mat(L.PLANKS, [170, 150, 130], 0.7).box(x0, 0, -0.62, x1, 0.4, -0.1, 1 | 2 | 16);
  m.glow = 190;
  m.mat(L.METAL, f);
  for (const y of [0.4, top - 0.035]) m.box(x0, y, -0.62, x1, y + 0.035, -0.095, 1 | 2 | 4 | 16);
  m.mat(L.PLAIN, back, 0.8).tq(x0, 0.43, -0.6, x1, 0.43, -0.6, x1, top, -0.6, x0, top, -0.6);
  m.tq(x0 + 0.004, 0.43, -0.1, x0 + 0.004, 0.43, -0.6, x0 + 0.004, top, -0.6, x0 + 0.004, top, -0.1);
  m.tq(x1 - 0.004, 0.43, -0.6, x1 - 0.004, 0.43, -0.1, x1 - 0.004, top, -0.1, x1 - 0.004, top, -0.6);
  m.mat(L.PLAIN, [206, 220, 222]).box(x0, 0.69, -0.6, x1, 0.698, -0.18, 4 | 8 | 16);
  m.mat(L.METAL, f);
  for (let i = 0; i <= 2; i++) m.box(x0 + ((x1 - x0 - 0.03) * i) / 2, 0.4, -0.13, x0 + ((x1 - x0 - 0.03) * i) / 2 + 0.03, top, -0.095, 1 | 2 | 16);
  if (r() < 0.7) {
    /* a strip of light under the top */ m.mat(L.EMIT, [206, 226, 255]).glow = 215;
    m.box(x0 + 0.05, top - 0.055, -0.13, x1 - 0.05, top - 0.04, -0.115);
  }
  m.glow = 206;
  m.cast = 0;
  const C = CELLS[kind],
    n = Math.max(1, Math.round((x1 - x0) / 0.42)),
    q = (x1 - x0 - 0.06) / n;
  for (const y of [0.437, 0.7])
    for (let i = 0; i < n; i++) {
      m.push().move(x0 + 0.03 + i * q + 0.02, y, -0.58);
      C[(r() * C.length) | 0](m, r, q - 0.04, 0.23, y < 0.6 ? 0.43 : 0.37);
      m.pop();
    }
  m.glow = 190;
}
