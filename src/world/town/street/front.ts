/** The front of a shop in a city of today: glass and aluminium, a steel shutter in its box, a workshop, the entrance of a market. The wall and the roof belong to the house. Local frame as in shop.ts. */
import { L, hex, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import type { Town, Unit } from '../layout';
import { benched } from '../rooms/plan';
import { awning, kindOf, roofline } from '../rooms/awning';
import { goodsCover } from '../rooms/covers';
import { halfShutter } from '../rooms/front';
import { pic } from '../rooms/kit';
import { G } from '../rooms/atlas';
import { spill } from '../rooms/spill';
import { trade } from '../rooms/trades';
import { today } from '../rooms/today';
import { bench, bulb, hung, pavement, frameOf } from '../shop';
import { shopSeed } from '../lamps';
import { hoursOf } from '../hours';
import { METALS } from '../yards/palette';
import { FACES, LIT, aloft, board, footOf, goods, inkOf, letters, openOf, plain, topOf } from './board';
import { dressed, lookOf } from './facade';
import { KINDS } from './kinds';
import { outside } from './outside';
import { stall } from './sarai';
const ALU: RGB[] = [
    [196, 198, 196],
    [92, 80, 66],
    [226, 228, 226],
    [58, 62, 68],
  ],
  TILES: RGB[] = [0xd9d2c2, 0xc9b79c, 0xb9bdbc, 0x9c8f82, 0xe4e0d6, 0x8f3a34, 0x4d5b63].map(hex);
const q = (u: Unit, k: number) => (u.s * k) % 1;
/** Pillars of tiles or paint between two shops, and the box the shutter rolls into. */
function surround(m: MB, u: Unit, oh: number, ac: RGB, lod: number) {
  const w = u.w,
    c = TILES[(q(u, 61) * TILES.length) | 0];
  m.mat(q(u, 61) < 0.75 ? L.CONCRETE : L.PLAIN, c).weather(u.gy, 1e9);
  for (const x of [0.02, w - 0.2]) m.box(x, 0, 0, x + 0.18, oh + 0.06, 0.09, lod ? 16 : 1 | 2 | 16);
  m.weather();
  m.mat(L.METAL, q(u, 17) < 0.5 ? [168, 170, 168] : ac).box(0.05, oh, 0, w - 0.05, oh + 0.3, 0.26, lod ? 8 | 16 : 63 - 32);
}
/** Glass from the floor or over a low wall, a door on the right; pictures and writing stuck on it. */
function glass(m: MB, u: Unit, oh: number, r: Rnd) {
  const b = u.biz!,
    W = u.w - 0.2,
    X = W - 1.02,
    c = ALU[(q(u, 53) * ALU.length) | 0],
    z = -0.05,
    low = r() < 0.45 ? 0.45 : 0.08,
    bar = (x0: number, y0: number, x1: number, y1: number) => m.mat(L.METAL, c).box(x0, y0, z - 0.03, x1, y1, z + 0.03, 63 - 32);
  m.glow = 60;
  bar(0.2, 0, X, low);
  bar(0.2, oh - 0.07, W, oh);
  if (oh > 2.25) bar(0.2, oh - 0.5, W, oh - 0.45);
  const n = Math.max(1, Math.round((X - 0.2) / 1.15));
  for (let i = 0; i <= n; i++) bar(0.2 + ((X - 0.24) * i) / n, 0, 0.25 + ((X - 0.24) * i) / n, oh);
  bar(W - 0.05, 0, W, oh);
  const d = Math.min(oh - 0.5, 2.15),
    ajar = r() < 0.5 ? 0.35 + r() * 0.9 : 0;
  m.push()
    .move(W - 0.05, 0, z)
    .ry(ajar);
  for (const [a, e, f, g] of [
    [-0.94, 0.02, -0.86, d],
    [-0.08, 0.02, 0, d],
    [-0.94, 0.02, 0, 0.28],
    [-0.94, d - 0.08, 0, d],
  ])
    m.mat(L.METAL, c).box(a, e, -0.02, f, g, 0.02);
  m.mat(L.METAL, [210, 212, 210]).box(-0.84, 0.95, 0.02, -0.8, 1.35, 0.06);
  m.pop();
  // what is stuck on the panes: goods, the trade, papers
  const /* other words than the board's; a big company has its name on the glass */ more = b.brand ? [b.name] : KINDS[b.kind].say.filter((s) => s !== b.name && s !== b.line).slice(0, 5),
    word = more.length ? plain(pick(r, more)) : '',
    pane = word ? (r() * n * 2.5) | 0 : -1,
    cw = (X - 0.24) / n,
    gl = m.glow;
  m.cast = 0;
  m.glow = 90;
  for (let i = 0; i < n; i++) {
    const x = 0.25 + cw * i + 0.06,
      e = x + cw - 0.16,
      k = r();
    m.mat(L.SIGN, [255, 255, 255], 0.92);
    if (k < 0.34 && !/office|clinic/.test(u.trade)) goods(m, b.kind, x, low + 0.04, Math.min(e, x + 0.75), low + 0.04 + Math.min(0.75, e - x), z + 0.035);
    else if (i === pane) letters(m, word, (x + e) / 2, oh - 0.75 - r() * 0.1, 0.13, e - x, z + 0.036, inkOf(m, b, u.s, 0.92), b.brand ? 0 : (r() * FACES) | 0);
    else if (k < 0.74) pic(m, G.PAPERS, x + 0.1, 1.2, x + 0.38, 1.6, z + 0.034, 0.012, 0.016, 0.488, 0.984, 0.95);
  }
  if (word && pane >= n && r() < 0.5) letters(m, word, (0.2 + W) / 2, oh - 0.26, 0.17, W - 0.9, z + 0.036, inkOf(m, b, u.s, 0.95), 0);
  m.glow = gl;
  m.cast = 2;
  m.glow = 0;
}
/** Two steel leaves folded back to the wall. */
function leavesOf(m: MB, u: Unit, oh: number, ac: RGB) {
  const l = Math.min(1.1, u.w * 0.27);
  m.glow = 30;
  for (const s of [0, 1]) {
    m.push()
      .move(s ? u.w - 0.2 : 0.2, 0, 0.1)
      .ry(s ? 0.12 + q(u, 71) * 0.4 : -0.12 - q(u, 73) * 0.4);
    m.mat(L.DOORMETAL, ac);
    s ? m.ubox(0, 0.04, -0.02, l, oh - 0.05, 0.02, 63) : m.ubox(-l, 0.04, -0.02, 0, oh - 0.05, 0.02, 63);
    m.pop();
  }
  m.glow = 0;
}
/** The way into a market, a mall, a hotel or a hospital: a lit hall behind tall doors. */
function gate(m: MB, u: Unit, oh: number, D: number, r: Rnd, lod: number) {
  const b = u.biz!,
    w = u.w,
    a = 0.2,
    e = w - 0.2,
    open = b.gate === 'market',
    g = m.glow;
  m.cast = 0;
  m.glow = 215;
  m.mat(L.CONCRETE, [226, 220, 208], 0.95).tq(a, 0.004, 0, e, 0.004, 0, e, 0.004, D, a, 0.004, D);
  m.mat(L.PLAIN, [214, 214, 206], 0.8).tq(a, oh, D, e, oh, D, e, oh, 0, a, oh, 0);
  if (open) {
    /* small shops on both sides and at the end */ const T = [G.CLOTH, G.SHOES, G.CASES, G.TOYS, G.CHINA, G.JEWEL];
    for (const s of [0, 1])
      for (let i = 0; i < 2; i++) {
        const z0 = (D * (i + 1)) / 2,
          z1 = (D * i) / 2 - 0.06,
          x = s ? e : a;
        m.push();
        s ? m.move(x, 0, z0).ry(-1.5708) : m.move(x, 0, z1).ry(1.5708);
        const l = z1 - z0;
        pic(m, pick(r, T), 0, 0.08, l, oh - 0.5, 0.01, 0, 0, Math.min(1, l / 2), 1, 0.95);
        m.mat(L.SIGN);
        goods(m, pick(r, ['clothes', 'shoes', 'mobile', 'cosmetics', 'toys', 'jewel']), 0, oh - 0.46, 0.44, oh - 0.04, 0.03);
        letters(m, pick(r, ['SHOES', 'CLOTHES', 'PHONES', 'WATCHES', 'BAGS', 'PERFUME']), 0.5 + (l - 0.5) / 2, oh - 0.25, 0.2, l - 0.6, 0.03, (r() * 14) | 0, 1);
        m.pop();
      }
    pic(m, pick(r, T), a, 0, e, oh, D + 0.01, 0, 0, 1, 1, 0.75);
    m.mat(L.CONCRETE, [206, 200, 190], 0.9);
    for (let i = 0; i < 9; i++) m.box(w / 2 - 0.75, 0, D + 0.05 + (8 - i) * 0.14, w / 2 + 0.75, 0.17 * (i + 1), D + 0.19 + (8 - i) * 0.14, 4 | 16);
  } else {
    m.mat(L.PLAIN, [222, 216, 202], 0.9);
    m.tq(a, 0, 0, a, 0, D, a, oh, D, a, oh, 0);
    m.tq(e, 0, D, e, 0, 0, e, oh, 0, e, oh, D);
    m.face(a, 0, e, oh, D);
    today(m, b.kind === 'hospital' ? 'clinic' : b.kind === 'mall' ? 'wear' : 'office', r, a, e, D, oh);
  }
  m.mat(L.EMIT, [244, 246, 240]).glow = 235;
  for (let i = 0; i < 3; i++) m.box(w * 0.3, oh - 0.05, D * (0.2 + i * 0.3) - 0.05, w * 0.7, oh - 0.02, D * (0.2 + i * 0.3) + 0.05, 8);
  m.cast = 2;
  m.glow = 60;
  const c = ALU[(q(u, 53) * ALU.length) | 0];
  m.mat(L.METAL, c);
  m.box(a, oh - 0.08, -0.08, e, oh, -0.02);
  if (!open) {
    for (let x = a; x < e - 0.2; x += 0.95) if (Math.abs(x + 0.5 - w / 2) > 1) m.box(x, 0, -0.08, x + 0.05, oh, -0.02);
    m.box(a, 0.0, -0.08, w / 2 - 0.95, 0.12, -0.02);
    m.box(w / 2 + 0.95, 0.0, -0.08, e, 0.12, -0.02);
    for (const s of [-1, 1]) {
      m.push()
        .move(w / 2 + s * 0.95, 0, -0.05)
        .ry(s * 1.2);
      for (const [x0, y0, x1, y1] of [
        [0, 0.02, 0.07, oh - 0.1],
        [0.86, 0.02, 0.93, oh - 0.1],
        [0, 0.02, 0.93, 0.22],
        [0, oh - 0.18, 0.93, oh - 0.1],
        [0, 1, 0.93, 1.05],
      ])
        s > 0 ? m.box(-x1, y0, -0.02, -x0, y1, 0.02) : m.box(x0, y0, -0.02, x1, y1, 0.02);
      m.pop();
    }
  }
  m.glow = g;
  // the frame round it, clad in panels
  m.mat(L.METAL, pick(r, [0xb99a52, 0x9aa4ac, 0x7a2f2c, 0x2f5f7c, 0xc9c6bc].map(hex)));
  for (const x of [-0.05, w - 0.2]) m.box(x, 0, 0, x + 0.25, oh + 0.1, 0.24);
  m.box(-0.05, oh, 0, w + 0.05, oh + 0.95, 0.24);
  void lod;
}
/** Shop front, board and what stands before it. */
export function cityUnit(m: MB, u: Unit, T: Town, lod: number) {
  if (u.inside) return stall(m, u, lod);
  const b = u.biz!,
    K2 = KINDS[b.kind],
    w = u.w,
    oh = openOf(u),
    r = rng(u.s * 0.93 + 0.03),
    ac = METALS[(u.accent * METALS.length) | 0],
    top = u.of ? u.of.y + u.of.h - u.fy : u.h1,
    /* a low house carries its board on the edge of the roof */ low = top < 4.4,
    by = footOf(u),
    bh = topOf(u) - by,
    /* a big company's board is a lit box */ lamps = !low && !b.gate && !b.brand && b.trader !== 'rail' && q(u, 23) > (K2.f === 'g' ? 0.75 : 0.35) && q(u, 87) < 0.6,
    lit = lamps ? 60 : b.brand ? LIT : q(u, 23) < (b.gate ? 1 : K2.f === 'g' ? 0.75 : 0.35) ? 150 + q(u, 29) * 70 : 0,
    /* a low roof with an edge of sheet or stone: the board stands before it */ edge = low && u.of && dressed(u.of) ? lookOf(u.of).rim : '',
    bz = aloft(u) || (edge === 'sheet' ? 0.9 : edge === 'cornice' ? 0.46 : b.gate ? 0.27 : 0.33);
  m.frame(u.x, u.fy, u.z, u.ax, u.az);
  m.seed = shopSeed(hoursOf(u)[1], u.s);
  if (lod === 2) {
    m.weather();
    m.cast = 0;
    m.mat(L.PLAIN, u.open ? [58, 54, 50] : [120, 118, 112]).face(0.1, 0, w - 0.1, oh, 0.1);
    board(m, b, 0.05, by, w - 0.05, by + bh, bz, 2, u.s, lit);
    outside(m, u, oh, 2);
    m.cast = 2;
    return;
  }
  const lo = u.lo - u.fy,
    step = b.step,
    D = -Math.min(u.d - 0.3, b.gate ? 4 : 1.8);
  if (lod === 1) {
    m.weather();
    surround(m, u, oh, ac, 1);
    m.cast = 0;
    if (!u.open) m.mat(L.SHUTTER, ac).face(0.2, 0, w - 0.2, oh, 0.02);
    else {
      m.glow = 170;
      if (b.gate) m.mat(L.PLAIN, [196, 188, 168]).face(0.2, 0, w - 0.2, oh, 0.02);
      else {
        const t = K2.t;
        if (t === 'office') {
          /* a pale room with a desk in it */ m.mat(L.PLAIN, [206, 199, 180]).face(0.2, 0.15, w - 0.2, oh, 0.02);
          m.mat(L.PLAIN, [92, 52, 36]).face(w * 0.36, 0.3, w * 0.6, 1.02, 0.035);
        } else
          pic(m, /cloth|tailor|wear|carpet/.test(t) ? G.CLOTH : /shoes/.test(t) ? G.SHOES : /mobile|photo|electro/.test(t) ? G.CASES : /pharmacy|clinic/.test(t) ? G.MEDS : /office|books/.test(t) ? G.BOOKS : /moto|tyres|garage|hardware|stoves/.test(t) ? G.PARTS : /pots|cafe|tea|plastic/.test(t) ? G.CHINA : G.DRY, 0.2, 0.15, w - 0.2, oh, 0.02, 0, 0, Math.min(1, w / 4), 0.75, 0.62);
        m.mat(L.PLAIN, K2.f === 'g' ? ALU[(q(u, 53) * ALU.length) | 0] : [70, 62, 54]).face(0.2, 0, w - 0.2, 0.3, 0.05);
      }
      m.glow = 0;
    }
    m.cast = 2;
    m.mat(L.CONCRETE).box(0, lo, 0, w, 0, step, 1 | 2 | 4 | 16);
    pavement(m, u, T, 1, step);
    board(m, b, 0.05, by, w - 0.05, by + bh, bz, 1, u.s, lit);
    if (!b.gate) awning(m, u, oh, 1);
    outside(m, u, oh, 1);
    m.glow = 0;
    m.cast = 2;
    return;
  }
  // full detail
  m.weather();
  m.cast = 2;
  surround(m, u, oh, ac, 0);
  m.mat(q(u, 19) < 0.6 ? L.CONCRETE : L.STONE, [236, 226, 208], 0.95).weather(u.gy - 0.5, 1e9);
  m.box(0, lo, 0, w, 0, step, 1 | 2 | 16);
  m.glow = u.open ? 70 : 0;
  m.quad(0, 0, step, w, 0, step, w, 0, -0.3, 0, 0, -0.3, 0, 0, w / 2, (step + 0.3) / 2);
  m.glow = 0;
  const g = u.fy - Math.min(T.height(...at(u, w * 0.3, step + 0.4)), T.height(...at(u, w * 0.7, step + 0.4)));
  for (let i = 1; i < Math.min(5, Math.ceil(g / 0.19)); i++) m.box(w * 0.12, lo, step + (i - 1) * 0.28, w * 0.88, -i * 0.18, step + i * 0.28, 1 | 2 | 4 | 16);
  m.weather();
  pavement(m, u, T, 0, step);
  if (u.open && b.gate) gate(m, u, oh, D, r, 0);
  else if (u.open) {
    m.cast = 0;
    m.glow = 210;
    m.mat(L.PLASTER, [214, 212, 202], 0.78).tq(0.2, 0, 0, 0.2, 0, D, 0.2, oh, D, 0.2, oh, 0);
    m.tq(w - 0.2, 0, D, w - 0.2, 0, 0, w - 0.2, oh, 0, w - 0.2, oh, D);
    m.mat(L.PLAIN, [196, 194, 184], 0.6).tq(0.2, oh, D, w - 0.2, oh, D, w - 0.2, oh, 0, 0.2, oh, 0);
    m.mat(L.CONCRETE, [176, 168, 156], 0.85).tq(0.2, 0.004, 0, w - 0.2, 0.004, 0, w - 0.2, 0.004, D, 0.2, 0.004, D);
    m.mat(L.PLASTER, [200, 196, 184], 0.55).face(0.2, 0, w - 0.2, oh, D, 0, 0, 2, 1);
    m.mat(L.EMIT, [240, 246, 250]).box(w * 0.25, oh - 0.07, D * 0.45, w * 0.75, oh - 0.03, D * 0.45 + 0.05, 63 - 4);
    m.glow = 185;
    const a = m.here();
    if (!today(m, u.trade, r, 0.2, w - 0.2, D, oh)) trade(m, u, r, w, -D, true);
    if (K2.f !== 'g') {
      if (u.no !== undefined) {
        hung(m, u, a, oh);
        goodsCover(m, u, a, 0.9, u.no);
      }
    } else goodsCover(m, u, a);
    m.cast = 1;
    if (K2.f === 'g') glass(m, u, oh, r);
    else if (K2.f === 'w') leavesOf(m, u, oh, ac);
    else if (q(u, 133) < 0.12) halfShutter(m, w, oh - 0.35 - r() * 0.6, oh, ac);
    else m.mat(L.SHUTTER, ac).tq(0.2, oh - 0.16, -0.04, w - 0.2, oh - 0.16, -0.04, w - 0.2, oh, -0.04, 0.2, oh, -0.04);
    m.glow = 0;
    m.cast = 2;
  } else {
    m.mat(L.SHUTTER, ac).tq(0.2, 0, -0.08, w - 0.2, 0, -0.08, w - 0.2, oh, -0.08, 0.2, oh, -0.08);
    m.mat(L.METAL, [150, 150, 148]).box(0.2, 0, -0.08, w - 0.2, 0.08, -0.04);
    m.box(w / 2 - 0.05, 0.05, -0.06, w / 2 + 0.05, 0.16, 0);
  }
  board(m, b, 0.05, by, w - 0.05, by + bh, bz, 0, u.s, lit);
  if (low) {
    m.mat(L.METAL, [120, 122, 120]);
    for (const x of [0.3, w - 0.3]) m.rod(x, by + bh * 0.9, bz - 0.12, x, Math.max(by + 0.2, top), -0.5, 0.018, 4);
  } else if (lamps)
    for (let x = 0.6; x < w - 0.3; x += 1.3) {
      /* lamps on arms that shine back at the board */ m.mat(L.METAL, [70, 72, 74]).rod(x, by + bh + 0.04, bz, x, by + bh + 0.14, bz + 0.42, 0.013, 4);
      m.box(x - 0.09, by + bh + 0.09, bz + 0.36, x + 0.09, by + bh + 0.15, bz + 0.5);
      m.mat(L.EMIT, [246, 244, 230]).glow = 200;
      m.box(x - 0.07, by + bh + 0.075, bz + 0.38, x + 0.07, by + bh + 0.09, bz + 0.48, 8);
      m.glow = 0;
    }
  if (q(u, 211) < 0.16 && b.trader !== 'rail' && !b.gate && !b.bare && !low && !aloft(u)) {
    /* a second board across the pavement */ m.push()
      .move(q(u, 7) < 0.5 ? 0.15 : w - 0.15, by + bh + 0.12, 0.3)
      .ry(1.5708);
    const o = { ...b, line: '' };
    board(m, o, -1.15, 0, -0.1, 0.42, 0.03, 0, u.s, lit);
    m.push().ry(Math.PI);
    board(m, o, 0.1, 0, 1.15, 0.42, 0.03, 0, u.s, lit);
    m.pop();
    m.pop();
  }
  if (b.gate) return;
  awning(m, u, oh, 0);
  const own = outside(m, u, oh, 0),
    a = own ?? m.here();
  m.glow = 0;
  m.cast = 2;
  if (step < 2 && !own) return;
  if (!own) spill(m, u, oh);
  if (u.open) {
    goodsCover(m, u, a, 2.2, u.no);
    if (u.no !== undefined) m.takeIn(a, u.no, frameOf(u), (_lo, hi) => hi[2] + 0.25);
    const c = m.here(),
      x = w * (0.35 + r() * 0.3),
      roof = kindOf(u) !== 5;
    bulb(m, x, (roof ? roofline(u, oh).at(x, 0.9) - 0.1 : oh) - 0.2, roof ? 0.9 : 0.14, 0.2);
    if (u.no !== undefined) m.takeIn(c, u.no, frameOf(u), () => 1.2);
  }
  if (benched(u) && !own) {
    m.glow = 60;
    m.frame(u.x, u.fy, u.z, u.ax, u.az);
    bench(m, 0.3, 1.75, 1.2, r);
    m.glow = 0;
  }
}
const at = (u: Unit, x: number, z: number): [number, number] => [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z];
