/** A roofed market from inside: lanes under a low concrete ceiling on beams, and the stalls along them. The plan is sarai_plan.ts. No light of the sky gets in but at the doors, so the light of the lamps is laid into the colours of every wall. */
import type { Misc, Town, Unit } from '../layout';
import { hex, L, pick, rng, TILE, type Daylight, type MB, type RGB, type Rnd } from '../mb';
import { G } from '../rooms/atlas';
import { daylight } from '../rooms/daylight';
import { pic, rack, rackSide } from '../rooms/kit';
import { bulb, pavement } from '../shop';
import { METALS } from '../yards/palette';
import { board } from './board';
import { LOOKS, type Look } from './sarai_goods';
import { STAIR, stepRise, type Inside, type Lamp, type Side } from './sarai_plan';
/** Cloth and oilcloth before a counter. */
export const SHEETS = [0x8e3a34, 0x3d5788, 0xc9c5b8, 0x8a3230, 0x4c7480].map(hex);
const RAW: RGB = [176, 170, 160],
  LIME: RGB = [206, 200, 186],
  FLOOR: RGB = [178, 170, 158],
  THREAD = [0xd2ae58, 0xb04a42, 0x4a6ea0, 0xe8e2d2, 0x4f7d5e, 0xa2507a, 0xd9a850, 0x6e4f80, 0x34302f, 0xd9d3c6, 0xc9b48a].map(hex),
  STOOLS = [0x2f62b8, 0xb8302c, 0xd98aa4, 0xe8e6e0, 0xd9732c].map(hex),
  /** how bright surfaces are of themselves: over 148 they show by day too (material.ts) */ GLOW = 168,
  /** pictures that are no shelves with rows */ CARDS = new Set<number>([G.JEWEL, G.CASES, G.TOOLS, G.SMALL, G.PHONES]),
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
/** Black cables in loose bundles along both sides, a pale pipe, a small fan. */
function ceiling(m: MB, I: Inside, [u0, d0, u1, d1]: number[], r: Rnd, near: Lamp[]) {
  const up = d1 - d0 > u1 - u0,
    l = up ? d1 - d0 : u1 - u0,
    H = I.s.h - 0.37,
    pt = (s: number, side: number): [number, number] => (up ? [u0 + side * (u1 - u0), -(d0 + s)] : [u0 + s, -(d0 + side * (d1 - d0))]);
  m.mat(L.PLAIN, [26, 25, 26]);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 0.07 + r() * 0.05 : 0.9 + r() * 0.05;
    let p = pt(0, side),
      y = H - r() * 0.04;
    for (let s = 1; s <= 4; s++) {
      const q = pt((l * s) / 4, side + (r() - 0.5) * 0.03),
        h = H - r() * (s < 4 ? 0.16 : 0.04);
      m.rod(p[0], y, p[1], q[0], h, q[1], 0.008 + r() * 0.008, 3);
      p = q;
      y = h;
    }
  }
  const a = pt(0, 0.03),
    b = pt(l, 0.03);
  m.mat(L.PLAIN, [150, 148, 140]).rod(a[0], H - 0.05, a[1], b[0], H - 0.05, b[1], 0.03, 5);
  if (r() < 0.4) {
    const [x, z] = pt(l * (0.3 + r() * 0.4), 0.5);
    if (near.every((q) => q[3] === 3 || Math.hypot(q[0] - x, q[1] + z) > 0.8)) {
      m.mat(L.PLAIN, [206, 206, 200]).rod(x, I.s.h, z, x, 2.62, z, 0.012, 4);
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
    board(m, { kind: 'market', name: 'MARKET', line: '', real: false }, 0.12, 2.9, w - 0.12, 3.75, 0.2, Math.min(1, lod), 0.31, 170);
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
  if (u.tint < 0.62) {
    const l = Math.min(w - 0.5, 1.3 + u.tint * 1.6),
      x = 0.2 + (w - 0.4 - l) * u.accent;
    board(m, u.biz!, x, OPEN + 0.12, x + l, OPEN + 0.12 + (u.s < 0.4 ? 0.28 : 0.42), 0.035, lod, u.s, 165);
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
    m.mat(L.CLOTH, SHEETS[(u.s * 5) | 0], 0.8).face(0.16, 0, w - 0.16, 0.9, -0.1);
    return end(m);
  }
  open(m, u, k, w, D, r);
  end(m);
}
function open(m: MB, u: Unit, k: Look, w: number, D: number, r: Rnd) {
  const a = 0.16,
    b = w - 0.16;
  m.glow = 196;
  m.mat(L.PLASTER, [198, 192, 178], 0.7).tq(a, 0, 0, a, 0, D, a, OPEN, D, a, OPEN, 0);
  m.tq(b, 0, D, b, 0, 0, b, OPEN, 0, b, OPEN, D);
  m.mat(L.PLAIN, [170, 164, 152], 0.6).tq(a, OPEN, D, b, OPEN, D, b, OPEN, 0, a, OPEN, 0);
  m.mat(L.CONCRETE, FLOOR, 0.7).tq(a, 0.004, 0, b, 0.004, 0, b, 0.004, D, a, 0.004, D);
  // cubbies from the floor to the ceiling, behind and on both sides
  const wood: RGB = r() < 0.7 ? [196, 160, 118] : [212, 208, 198];
  if (CARDS.has(k.shelf)) {
    /* goods on cards, close beside each other on a white wall */ const n = Math.round((b - a) / 0.9);
    for (let i = 0; i < n * 2; i++) {
      const x = a + ((b - a) * (i >> 1)) / n,
        y = i & 1 ? 1.08 : 0.1,
        o = r() * 0.2;
      pic(m, k.shelf, x + 0.02, y, x + (b - a) / n - 0.02, y + 0.94, D + 0.06, o, 0, o + 0.8, 1, 0.95);
    }
    m.mat(L.PLANKS, wood).box(a, 1.04, D, b, 1.07, D + 0.26, 4 | 8 | 16);
  } else rack(m, a, b, 0.08, OPEN - 0.04, D + 0.01, k.shelf, 0.92, r, 0.26, wood);
  const side = CARDS.has(k.side) ? G.DRY : k.side;
  rackSide(m, a, D + 0.3, -0.75, 0.08, OPEN - 0.04, 1, side, 0.86, r, 0.2);
  if (r() < 0.75) rackSide(m, b, D + 0.3, -0.75, 0.08, OPEN - 0.04, -1, side, 0.86, r, 0.2);
  // the counter, with a gap for the man behind it
  const gap = r() < 0.5 ? 0.5 : 0,
    x0 = a + (r() < 0.5 ? gap : 0),
    x1 = b - (x0 > a ? 0 : gap),
    top = k.glass ? 0.98 : 0.82 + r() * 0.1;
  m.cast = 1;
  if (k.glass) {
    const f: RGB = pick(r, [[214, 216, 214], [168, 46, 40], [232, 232, 228]] as RGB[]);
    m.mat(L.PLANKS, [170, 150, 130], 0.7).box(x0, 0, -0.62, x1, 0.4, -0.1, 1 | 2 | 16);
    m.glow = 220;
    pic(m, k.side === G.SMALL ? G.SMALL : G.CASES, x0 + 0.03, 0.43, x1 - 0.03, top - 0.03, -0.12, 0, r() * 0.4, 1, 0.75 + r() * 0.2, 1);
    m.glow = 190;
    m.mat(L.METAL, f);
    for (const y of [0.4, top - 0.035]) m.box(x0, y, -0.62, x1, y + 0.035, -0.095, 1 | 2 | 4 | 16);
    for (let i = 0; i <= 2; i++) m.box(x0 + ((x1 - x0 - 0.03) * i) / 2, 0.4, -0.13, x0 + ((x1 - x0 - 0.03) * i) / 2 + 0.03, top, -0.095, 1 | 2 | 16);
    if (r() < 0.5) {
      /* a strip of light under the glass */ m.mat(L.EMIT, [206, 226, 255]).glow = 215;
      m.box(x0 + 0.05, top - 0.055, -0.13, x1 - 0.05, top - 0.04, -0.115);
      m.glow = 190;
    }
  } else {
    const c = pick(r, SHEETS);
    m.mat(L.PLANKS, wood, 0.8).box(x0, top - 0.03, -0.66, x1, top, -0.06, 1 | 2 | 4 | 16);
    m.mat(L.CLOTH, c, 0.92).tq(x0, 0.06, -0.075, x1, 0.06, -0.075, x1, top - 0.02, -0.055, x0, top - 0.02, -0.055);
    m.mat(L.CLOTH, c, 0.8).tq(x0, 0.06, -0.62, x0, 0.06, -0.075, x0, top - 0.02, -0.055, x0, top - 0.02, -0.62);
    m.tq(x1, 0.06, -0.075, x1, 0.06, -0.62, x1, top - 0.02, -0.62, x1, top - 0.02, -0.055);
  }
  goodsOn(m, k.top, x0 + 0.06, x1 - 0.06, top, r);
  if (k.hang) hang(m, k.hang, a + 0.1, b - 0.1, r);
  // light under the lintel, a stool in the lane
  m.cast = 0;
  if (r() < 0.6) {
    m.mat(L.EMIT, [238, 245, 255]).glow = 240;
    m.box(w / 2 - 0.55, OPEN - 0.05, -0.24, w / 2 + 0.55, OPEN - 0.015, -0.205, 63);
  } else bulb(m, w * (0.35 + r() * 0.3), OPEN - 0.3, -0.5, 0.3);
  if (r() < 0.3) {
    m.glow = GLOW;
    m.mat(L.PLAIN, pick(r, STOOLS), 0.6).lathe(r() < 0.5 ? 0.24 : w - 0.24, 0, 0.24, [0.17, 0, 0.155, 0.02, 0.12, 0.4, 0.135, 0.43, 0, 0.435], 10);
  }
}
/** Goods on a table from a to b along it, y high; its front edge lies at z 0. k: how deep it is, 1 as deep as a counter. */
export function goodsOn(m: MB, what: Look['top'], a: number, b: number, y: number, r: Rnd, k = 1) {
  const row = (d: number, f: (x: number, i: number) => void) => {
    let i = 0;
    for (let x = a + d / 2; x < b - d / 2 + 0.01; x += d) if (r() < 0.9) f(x, i++);
  };
  switch (what) {
    case 'rolls':
      /* reels of braid, on their sides and standing */ row(0.2, (x) => {
        for (const z of [-0.5, -0.28]) m.mat(L.FABRIC, pick(r, THREAD)).lathe(x, y, z, [0.085, 0, 0.09, 0.05 + r() * 0.06, 0.03, 0.12, 0, 0.12], 8);
      });
      break;
    case 'bolts':
      row(0.34, (x) => {
        for (let i = 0, n = 2 + r() * 4; i < n; i++) m.mat(L.CLOTH, pick(r, THREAD), 0.7).ubox(x - 0.15, y + i * 0.065, -0.6 * k + r() * 0.04, x + 0.15, y + i * 0.065 + 0.058, -0.12 * k - r() * 0.05, 1 | 2 | 4 | 16);
      });
      break;
    case 'hats':
      row(0.27, (x) => {
        const c = pick(r, THREAD);
        for (let i = 0, n = 2 + r() * 5; i < n; i++) m.mat(L.CLOTH, c, 0.8 + 0.1 * (i % 2)).lathe(x, y + i * 0.05, -0.34 * (k + 0.2), [0.105, 0, 0.1, 0.075, 0.07, 0.1, 0, 0.105], 9);
      });
      break;
    case 'bags':
      row(0.36, (x) => m.mat(L.VELVET, pick(r, THREAD)).heap(x, y, -0.36 * (k + 0.2), 0.19, 0.22 * (k + 0.2), 0.26 + r() * 0.12, 8));
      break;
    case 'packs':
      row(0.24, (x) => {
        for (const z of k < 1 ? [-0.2] : [-0.5, -0.22]) m.mat(L.PACKS, [255, 250, 240], 0.9).ubox(x - 0.1, y, z - 0.08, x + 0.1, y + 0.08 + r() * 0.16, z + 0.08, 1 | 2 | 4 | 16);
      });
      break;
    case 'pots':
      row(0.3, (x) => m.mat(r() < 0.6 ? L.METAL : L.PLAIN, r() < 0.6 ? [206, 208, 210] : pick(r, THREAD)).lathe(x, y, -0.36 * (k + 0.2), [0.1, 0, 0.13, 0.05, 0.12, 0.2, 0.05, 0.26, 0.05, 0.3, 0, 0.31], 10));
      break;
    case 'locks':
    case 'cards':
      row(0.3, (x) => {
        /* cards and trays laid out flat, tipped to the buyer */ m.push().move(x, y + 0.02, -0.34).rx(-1.25);
        pic(m, what === 'locks' ? G.TOOLS : G.JEWEL, -0.13, -0.2, 0.13, 0.2, 0.01, r() * 0.7, 0, 0.3 + 0.7 * r(), 0.5, 1);
        m.pop();
      });
  }
}
function hang(m: MB, what: NonNullable<Look['hang']>, a: number, b: number, r: Rnd) {
  const y = OPEN - 0.06,
    z = -0.03;
  m.mat(L.METAL, [120, 120, 118]).rod(a, y, z, b, y, z, 0.01, 4);
  const ends = [
    [a, a + (b - a) * 0.3],
    [b - (b - a) * 0.3, b],
  ];
  for (const [p, q] of what === 'braid' ? [[a, b]] : ends)
    for (let x = p; x < q - 0.05; ) {
      const l = what === 'cloth' ? 0.3 : what === 'packs' ? 0.17 : 0.05,
        /* the middle stays free for the buyer */ mid = Math.abs((x - a) / (b - a) - 0.5) < 0.3,
        h = what === 'cloth' ? 0.7 + r() * 0.5 : what === 'packs' ? 0.24 : mid ? 0.12 + r() * 0.16 : 0.4 + r() * 0.6;
      if (what === 'packs') for (let i = 0; i < 4; i++) m.mat(L.PACKS, [255, 250, 240]).box(x, y - 0.04 - (i + 1) * 0.27, z - 0.01, x + l, y - 0.04 - i * 0.27, z + 0.012, 16);
      else m.mat(what === 'beads' ? L.PLAIN : L.CLOTH, pick(r, THREAD), 0.66).box(x, y - h, z - 0.006, x + l * 0.82, y - 0.01, z + 0.006, 16 | 32);
      x += l * (1.05 + r() * 0.3);
    }
}
