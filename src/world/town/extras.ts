/** Street furniture, yard things, bridges and the story buildings. */
import { K, L, TILE, hex, mound, noise3, pick, rng, type Daylight, type MB, type RGB, type Rnd } from './mb';
import { METALS, PIPE, fill, item, openSack, sack, wallGrid, reveal, type Op } from './house';
import { barrel, bench, bulb, crate, cup, cylinder, samovar, signBoard, takht, teapot, tyre } from './shop';
import type { Misc, Pole } from './layout';
import { KERB, railing, SIGN_V, TRADES, Town } from './layout';
import { G } from './rooms/atlas';
import { CAL, FRUIT, LAND, openBag, pic } from './rooms/kit';
import { daylight, type Open } from './rooms/daylight';
import { chips, grime, wire } from './rooms/wear';
import { pole as beam, sheet, under } from './rooms/furn';
import { teaRoom } from './rooms/tearoom';
import { openWindow } from './yards/rooms';
import { parasol, street } from './street/draw';
import { layStreet } from './street/lay';
import { SITES } from './sites_build';
{
  // the street is laid out last, on top of the finished town
  const run = Town.prototype.run;
  Town.prototype.run = function (this: Town) {
    const o = run.call(this);
    try {
      layStreet(this);
    } catch (e) {
      console.error('street', e);
    }
    return o;
  };
}
export function pole(m: MB, p: Pole, lod: number) {
  m.cast = 2;
  const f: [number, number] = [Math.sin(p.yaw), Math.cos(p.yaw)];
  m.frame(p.x, p.y, p.z, -f[1], f[0]);
  m.seed = 40;
  const s = lod ? 4 : 8;
  if (p.k) {
    m.mat(L.CONCRETE, [235, 232, 225]).lathe(0, -0.6, 0, [0.17, 0, 0.1, p.h + 0.6], s);
  } else {
    m.mat(L.WOOD, [225, 215, 200]).rod(0, -0.6, 0, 0.03, p.h, 0.02, 0.13, s, 0.085, true);
  }
  if (lod > 1) return;
  if (lod) m.cast = 0;
  m.mat(L.WOOD, [190, 178, 160]).box(-0.85, p.h - 0.45, -0.05, 0.85, p.h - 0.37, 0.05);
  if (!lod) {
    for (const x of [-0.7, -0.25, 0.25, 0.7])
      m.mat(L.PLAIN, [232, 228, 220]).lathe(x, p.h - 0.37, 0, [0.03, 0, 0.05, 0.02, 0.025, 0.05, 0.045, 0.08, 0, 0.1], 7);
    m.mat(L.METAL, [140, 142, 145]).box(-0.17, 2.6, 0.12, 0.17, 3.05, 0.3);
    poleLoad(m, p);
  }
  if (p.lamp) {
    for (const q of [1]) {
      m.mat(L.METAL, [150, 150, 150]).rod(0, p.h - 1.35, 0, q * 1.05, p.h - 1.15, 0, 0.022, 5);
      m.lathe(q * 1.1, p.h - 1.28, 0, [0.17, 0, 0.07, 0.11, 0.03, 0.13], 9);
      m.mat(L.EMIT).glow = 255;
      m.lathe(q * 1.1, p.h - 1.36, 0, [0, 0, 0.06, 0.03, 0.06, 0.1], 7);
      m.glow = 0;
    }
  }
}
/** What hangs on a pole close by: coils, junction box, loose ends, a stay wire, stones at the foot. */
function poleLoad(m: MB, p: Pole) {
  const r = rng((((p.x * 0.7131 + p.z * 0.337) % 1) + 1) % 1),
    h = p.h,
    c = m.cast;
  m.cast = 1;
  const BLACK: RGB = [27, 26, 26];
  if (r() < 0.75) {
    const y = h - 1.15 - r() * 0.5;
    for (let k = 0; k < 2; k++) {
      const R = 0.17 + r() * 0.08,
        q = 0.13 + k * 0.03,
        x = (r() - 0.5) * 0.08;
      let a0 = 0;
      for (let i = 1; i <= 10; i++) {
        const a = (i / 10) * 6.283;
        m.mat(L.PLAIN, BLACK).rod(x + Math.cos(a0) * R, y + Math.sin(a0) * R * 1.25, q, x + Math.cos(a) * R, y + Math.sin(a) * R * 1.25, q, 0.011, 3);
        a0 = a;
      }
    }
  }
  if (r() < 0.6) {
    const y = h - 1.9;
    m.mat(L.PLAIN, [196, 194, 186]).box(-0.12, y, -0.24, 0.12, y + 0.34, -0.1);
    for (let i = 0; i < 4; i++) {
      const x = -0.09 + i * 0.06;
      m.mat(L.PLAIN, BLACK).rod(x, y, -0.18, x + (r() - 0.5) * 0.12, y - 0.25 - r() * 0.3, -0.16, 0.007, 3);
      m.rod(x, y + 0.34, -0.18, x * 0.6, h - 0.5, -0.09, 0.007, 3);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = (r() - 0.5) * 1.3,
      l = 0.3 + r() * 0.6;
    m.mat(L.PLAIN, BLACK).rod(x, h - 0.42, 0.04, x + (r() - 0.5) * 0.2, h - 0.42 - l, 0.06, 0.006, 3);
  }
  for (const q of [-1, 1]) m.mat(L.WOOD, [178, 166, 150]).rod(q * 0.62, h - 0.44, 0, 0, h - 1.05, 0.02, 0.022, 5);
  m.mat(L.METAL, [118, 116, 112]).lathe(0, 2.2, 0, [0.135, 0, 0.135, 0.05], 8);
  if (!p.k)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + r() * 0.5,
        s = 0.09 + r() * 0.07,
        d = 0.2 + r() * 0.05;
      m.mat(L.STONE, [244, 234, 218], 0.86 + r() * 0.2)
        .push()
        .move(Math.cos(a) * d, -0.05, Math.sin(a) * d)
        .ry(r() * 3)
        .box(-s, -0.1, -s * 0.8, s, s * 0.8, s * 0.8, 55);
      m.pop();
    }
  else m.mat(L.CONCRETE).lathe(0, -0.3, 0, [0.34, 0, 0.32, 0.36, 0.16, 0.42], 10);
  m.cast = c;
}
const wheel = (m: MB, x: number, y: number, z: number, R: number, spokes = 10, tyreR = 0.022) => {
  // axle along local x
  m.push().move(x, y, z).rz(1.5708);
  m.mat(L.PLAIN, [34, 33, 32]).lathe(0, -tyreR, 0, [R - 0.03, 0, R, 0, R, tyreR * 2, R - 0.03, tyreR * 2, R - 0.03, 0], 16);
  m.mat(L.METAL, [175, 175, 172]).lathe(0, -0.04, 0, [0.03, 0, 0.03, 0.08], 6);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * 6.283;
    m.rod(0, 0, 0, Math.cos(a) * (R - 0.02), 0, Math.sin(a) * (R - 0.02), 0.004, 3);
  }
  m.pop();
};
export function bicycle(m: MB, r: Rnd) {
  const c = pick(r, [
    [30, 32, 36],
    [36, 70, 50],
    [110, 30, 30],
    [30, 50, 90],
  ] as RGB[]);
  m.push().rz(0.13);
  wheel(m, 0, 0.35, 0.53, 0.35, 14);
  wheel(m, 0, 0.35, -0.53, 0.35, 14);
  m.mat(L.METAL, c);
  const b = (y0: number, z0: number, y1: number, z1: number, q = 0.016) => m.rod(0, y0, z0, 0, y1, z1, q, 6);
  b(0.35, -0.53, 0.28, -0.06, 0.01);
  b(0.35, -0.53, 0.78, -0.2, 0.01);
  b(0.28, -0.06, 0.92, -0.24);
  b(0.28, -0.06, 0.74, 0.36);
  b(0.8, -0.2, 0.84, 0.33);
  b(0.35, 0.53, 0.98, 0.32);
  m.rod(-0.28, 1.03, 0.22, 0.28, 1.03, 0.22, 0.012, 5);
  m.rod(0, 0.98, 0.32, 0, 1.03, 0.22, 0.012, 5);
  m.mat(L.PLAIN, [40, 26, 20]).heap(0, 0.92, -0.25, 0.09, 0.15, 0.07, 7);
  m.mat(L.METAL, [140, 142, 145]).box(-0.07, 0.74, -0.85, 0.07, 0.755, -0.4);
  m.rod(0.02, 0.74, -0.8, 0.02, 0.35, -0.53, 0.007, 4);
  m.mat(L.PLAIN, [30, 30, 30]).box(-0.1, 0.16, 0.0, -0.05, 0.19, 0.08);
  m.pop();
}
function cart(m: MB, r: Rnd, stall: boolean, potatoes = false) {
  // karachi: flat cart on four bicycle wheels
  const body = () => {
    m.mat(
      L.PLANKS,
      pick(r, [
        [120, 160, 190],
        [215, 195, 165],
        [140, 175, 140],
        [200, 120, 90],
      ] as RGB[]),
    );
    m.box(-0.95, 0.72, -0.55, 0.95, 0.78, 0.55);
    for (const z of [-0.55, 0.55]) m.box(-0.95, 0.78, z - 0.02, 0.95, 0.9, z + 0.02);
    for (const x of [-0.95, 0.95]) m.box(x - 0.02, 0.78, -0.55, x + 0.02, 0.9, 0.55);
    m.mat(L.WOOD).box(-0.9, 0.62, -0.45, 0.9, 0.72, -0.38);
    m.box(-0.9, 0.62, 0.38, 0.9, 0.72, 0.45);
    if (!stall)
      for (const x of [-0.6, 0.6])
        for (const z of [-0.6, 0.6]) {
          m.push().move(x, 0.32, z).ry(1.5708);
          wheel(m, 0, 0, 0, 0.32, 10);
          m.pop();
          m.mat(L.METAL, [90, 88, 86]).rod(x, 0.32, z * 0.75, x, 0.66, z * 0.7, 0.02, 5);
        }
    else for (const x of [-0.85, 0.85]) for (const z of [-0.45, 0.45]) m.mat(L.WOOD).rod(x, 0, z, x, 0.72, z, 0.035, 6);
  };
  if (stall) body();
  else m.swap([[K.CART, -0.27, 0, 0, 1.5708, 1.08, 1.03, 1.08]], body);
  if (potatoes) {
    for (let i = 0; i < 6; i++) FRUIT.potato(m, -0.6 + (i % 3) * 0.6, 0.79, i > 2 ? 0.25 : -0.25, 1.3 + r() * 0.12, r() * 6);
    for (const x of [-0.28, 0.02]) FRUIT.potato(m, x, 0.95, -0.04, 1.05, r() * 6);
    for (const x of [-0.42, 0.3]) openBag(m, x, 0, 0.4, 0.46, r, () => FRUIT.potato(m, x, 0.42, 0.4, 0.98, r() * 6));
    parasol(m, -0.2, 0.76, 0, 1.3, [196, 150, 70], [230, 226, 215], 0.05);
    return;
  }
  const g = pick(r, [L.REDFRUIT, L.APRICOT, L.GREENS, L.NUTS, L.POTATO, L.REDFRUIT]);
  if (r() < 0.55) {
    const G = [
      [L.REDFRUIT, [255, 255, 255]],
      [L.POTATO, [255, 255, 255]],
      [L.POTATO, [205, 120, 92]],
    ] as [number, RGB][];
    for (let i = 0; i < 6; i++) {
      const q = pick(r, G);
      crate(m, -0.6 + (i % 3) * 0.58, 0.785, i > 2 ? 0.25 : -0.25, 0.52, 0.42, 0.2, q[0], 0, q[1]);
    }
  } else {
    const ts: RGB[] = [
      [255, 255, 255],
      [255, 225, 120],
      [200, 235, 110],
    ];
    if (r() < 0.7)
      for (let i = 0; i < 6; i++) {
        m.mat(r() < 0.7 ? g : pick(r, [L.REDFRUIT, L.APRICOT, L.GREENS]), g === L.REDFRUIT ? pick(r, ts) : undefined);
        m.heap(-0.62 + (i % 3) * 0.62, 0.78, i > 2 ? 0.26 : -0.26, 0.29, 0.25, 0.2 + r() * 0.12, 10);
      }
    else for (let i = 0; i < 5; i++) openSack(m, -0.7 + i * 0.35, 0.74, (i % 2) * 0.4 - 0.2, r, pick(r, [L.NUTS, L.APRICOT]), undefined, 0.24);
  }
  m.mat(L.METAL, [170, 172, 175]).box(0.55, 0.9, 0.38, 0.8, 1.04, 0.52);
  if (r() < 0.6) {
    const c = pick(r, [
      [230, 226, 215],
      [190, 70, 60],
      [80, 130, 170],
      [230, 190, 90],
    ] as RGB[]);
    parasol(m, -0.2, 0.76, 0, 1.15 + r() * 0.2, c, r() < 0.6 ? [230, 226, 215] : c, (r() - 0.5) * 0.14);
  }
}
export function misc(m: MB, o: Misc, T: Town, lod: number, parked: number[]) {
  if (street(m, o, T, lod)) return;
  const hp = lod ? null : hearth(o);
  if (hp) item(m, 'pipe', hp[0], hp[1], hp[2], 0, rng(o.s));
  if (SITES[o.t]) {
    m.yawFrame(o.x, o.y, o.z, o.yaw);
    m.weather();
    m.seed = (o.s * 255) & 254;
    m.glow = 0;
    return SITES[o.t](m, o, T, lod);
  }
  const r = rng(o.s * 0.97 + 0.011);
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.weather();
  m.seed = (o.s * 255) & 254;
  m.glow = 0;
  const small = lod > 0;
  switch (o.t) {
    case 'bridge':
      return bridge(m, o, T, lod);
    case 'teahouse':
      return teahouse(m, o, T, lod);
    case 'depot':
      return depot(m, o, T, lod);
    case 'garage':
      return garage(m, o, T, lod);
    case 'police':
      return police(m, o, T, lod);
    case 'none':
      return;
    case 'hay': {
      const s = 0.8 + r() * 0.7,
        c = pick(r, [
          [255, 244, 222],
          [246, 230, 190],
          [250, 230, 190],
        ] as RGB[]),
        q = r() * 90;
      m.mat(L.STRAW, c);
      const P = mound(m, 0, -0.15, 0, 1.5 * s, 1.25 * s, 2 * s, 2.5, 0.2, q, lod ? 7 : 15, lod ? 3 : 6);
      if (small) return;
      m.mat(L.STRAW, c, 0.9);
      mound(m, 0.4 * s, -0.12, 0.3 * s, 1.9 * s, 1.7 * s, 0.42 * s, 1.2, 0.7, q + 5, 12, 3);
      m.cast = 1;
      for (let i = 0; i < 34; i++) {
        const a = r() * 6.28,
          p = P(a, 0.35 + r() * 0.62),
          l = 0.16 + r() * 0.26;
        m.mat(L.STRAW, c, 0.8 + r() * 0.3).rod(
          p[0],
          p[1] - 0.03,
          p[2],
          p[0] + Math.cos(a) * l,
          p[1] + (r() - 0.62) * l,
          p[2] + Math.sin(a) * l,
          0.008,
          3,
          0.003,
        );
      }
      if (r() < 0.6) {
        const a = r() * 6.28,
          p = P(a, 0.9);
        m.mat(L.WOOD).rod(p[0] + Math.cos(a) * 0.5, 0, p[2] + Math.sin(a) * 0.5, p[0] - Math.cos(a) * 0.3, 1.5, p[2] - Math.sin(a) * 0.3, 0.018, 5);
      }
      return;
    }
    case 'rubble': {
      m.mat(L.MUD, [240, 225, 205]);
      const P = mound(m, 0, -0.1, 0, 1.2 + r(), 0.9 + r() * 0.6, 0.5 + r() * 0.35, 1.2, 1, r() * 90, lod ? 7 : 22, lod ? 2 : 5);
      if (small) return;
      m.cast = 1;
      for (let i = 0; i < 20; i++) {
        const p = P(r() * 6.28, 0.25 + r() * 0.95),
          s = 0.05 + r() * r() * 0.17;
        m.push()
          .move(p[0], Math.max(p[1], 0) + s * 0.2, p[2])
          .ry(r() * 3)
          .rx(r() - 0.5);
        m.mat(r() < 0.6 ? L.BRICKMUD : L.STONE, [246, 232, 210]).box(-s * 1.2, -s * 0.5, -s * 0.8, s * 1.2, s * 0.5, s * 0.8, 55);
        m.pop();
      }
      return;
    }
    case 'sandpile':
      m.mat(L.MUD, [255, 240, 216]).heap(0, -0.1, 0, 1.5, 1.2, 0.95, lod ? 6 : 12);
      return;
    case 'bricks':
      m.mat(r() < 0.5 ? L.BRICK : L.BRICKMUD).box(-0.7, -0.1, -0.35, 0.7, 0.75, 0.35);
      m.box(0.7, -0.1, -0.3, 1.15, 0.35, 0.3);
      return;
  }
  if (small) {
    if (o.t === 'fodder') item(m, 'fodder', o.x, o.y, o.z, o.yaw, r, 1);
    if (o.t === 'cart' || o.t === 'stall' || o.t === 'potatoes') {
      m.mat(L.PLANKS, [170, 165, 150]).box(-0.95, 0.6, -0.55, 0.95, 0.85, 0.55);
    }
    if (o.t === 'zarang' || o.t === 'motorbike') return;
    return;
  }
  const low = (x: number, z: number) => {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    return T.height(o.x + c * x + s * z, o.z - s * x + c * z) - o.y;
  };
  switch (o.t) {
    case 'jerry':
      m.cast = 1;
      for (let i = 0, n = 2 + r() * 4; i < n; i++) {
        const x = i * 0.3 - 0.6,
          z = (r() - 0.5) * 0.18;
        m.push()
          .move(x, low(x, z), z)
          .ry((r() - 0.5) * 0.9);
        m.mat(
          L.PLAIN,
          pick(r, [
            [214, 176, 54],
            [214, 176, 54],
            [58, 96, 150],
            [206, 202, 188],
          ] as RGB[]),
          0.8 + r() * 0.2,
        ).box(-0.09, 0, -0.14, 0.09, 0.34, 0.14, 55);
        m.box(-0.06, 0.34, -0.1, 0.06, 0.375, 0.02, 55);
        m.rod(0, 0.34, 0.08, 0, 0.41, 0.1, 0.026, 5, 0.026, true);
        m.pop();
      }
      return;
    case 'tyres':
      m.cast = 1;
      {
        const n = 2 + ((r() * 4) | 0);
        for (let i = 0; i < n; i++) tyre(m, (r() - 0.5) * 0.08, i * 0.2 - 0.02, (r() - 0.5) * 0.08, 0.35, true);
        m.push().move(0.5, 0.33, 0).ry(1.4).rx(0.2);
        tyre(m, 0, 0, 0, 0.35, false);
        m.pop();
      }
      return;
    case 'sticks':
      m.cast = 1;
      for (let i = 0; i < 26; i++) {
        const x = (r() - 0.5) * 0.7,
          h = r() * 0.42;
        m.mat(L.WOOD, [205, 190, 168], 0.7 + r() * 0.35).rod(
          -0.95 + r() * 0.3,
          h,
          x * (1 - h),
          0.75 + r() * 0.5,
          h + (r() - 0.5) * 0.2,
          x * (1 - h) + (r() - 0.5) * 0.3,
          0.018 + r() * 0.018,
          4,
          0.008,
        );
      }
      return;
    case 'straw':
      m.cast = 0;
      m.mat(L.STRAW, [250, 232, 190]);
      mound(m, 0, low(0, 0) - 0.03, 0, 0.7 + r() * 0.6, 0.5 + r() * 0.4, 0.09, 1.1, 1.1, o.s * 60, 11, 2);
      for (let i = 0; i < 26; i++) {
        const a = r() * 6.28,
          d = 0.3 + r() * 1.3,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          b = r() * 6.28,
          y = low(x, z) + 0.02;
        m.mat(L.STRAW, [250, 232, 190], 0.8 + r() * 0.3).rod(x, y, z, x + Math.cos(b) * 0.24, y + 0.03 * r(), z + Math.sin(b) * 0.24, 0.004, 3);
      }
      return;
    case 'litter':
      m.cast = 0;
      for (let i = 0, n = 8 + r() * 9; i < n; i++) {
        /* crumpled bags and paper, faded by the sun; the flat bits lie bent on the ground */ const a = r() * 6.28,
          d = r() * r() * 1.8,
          x = Math.cos(a) * d * 1.4,
          z = Math.sin(a) * d * 0.6,
          k = r(),
          s = 0.035 + r() * r() * 0.08;
        m.push()
          .move(x, low(x, z), z)
          .ry(r() * 6);
        const c = pick(r, [
          [192, 188, 176],
          [176, 168, 150],
          [150, 166, 176],
          [196, 192, 184],
          [62, 60, 58],
          [142, 108, 92],
        ] as RGB[]);
        if (k < 0.55) {
          m.mat(L.PLAIN, c, 0.75 + r() * 0.2);
          mound(m, 0, -0.012, 0, s * 1.5, s * 1.05, s * 0.75, 1.6, 1.5, r() * 90, 6, 2);
        } else if (k < 0.8) {
          m.mat(L.PLAIN, c, 0.8);
          const e = s * 0.8,
            q = 0.01 + r() * 0.025;
          m.tq(-s, 0.008, e, 0, q, e * 0.8, 0, q + 0.01, -e * 0.7, -s * 0.8, 0.012, -e);
          m.tq(0, q, e * 0.8, s, 0.01, e * 1.1, s * 0.85, 0.02, -e * 0.8, 0, q + 0.01, -e * 0.7);
        } else if (k < 0.9)
          (m.mat(L.PLAIN, r() < 0.5 ? [158, 170, 166] : [106, 120, 108]).rod(-0.08, 0.025, 0, 0.05, 0.025, 0, 0.026, 6, 0.024, true),
            m.rod(0.05, 0.025, 0, 0.085, 0.024, 0, 0.012, 5, 0.01, true));
        else m.mat(L.STRAW, [196, 176, 134]).rod(-s * 2, 0.012, 0, s * 2, 0.02, s, 0.008, 3);
        m.pop();
      }
      return;
    case 'shade': {
      // cloth on four poles with a seat and some goods under it
      const c = pick(r, [
          [188, 176, 146],
          [86, 118, 146],
          [150, 88, 66],
          [120, 132, 104],
        ] as RGB[]),
        W = 1.5,
        Dz = 1.15,
        P: number[][] = [
          [-W, Dz],
          [W, Dz],
          [W, -Dz],
          [-W, -Dz],
        ],
        H = P.map((_, i) => 2.05 + (i > 1 ? 0.35 : 0) + r() * 0.12);
      P.forEach(([x, z], i) => m.mat(L.WOOD).rod(x, low(x, z) - 0.2, z, x * 0.98, H[i] + 0.05, z * 0.98, 0.04, 6, 0.032));
      const n = 6,
        y = (u: number, v: number) =>
          (H[0] * (1 - u) + H[1] * u) * v +
          (H[3] * (1 - u) + H[2] * u) * (1 - v) -
          0.26 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) -
          0.03 * Math.sin(u * 19);
      m.slack = (x, _y, z) => 0.8 * (1 - (1 - Math.cos((Math.PI * x) / (2 * (W + 0.12)))) * (1 - Math.cos((Math.PI * z) / (2 * (Dz + 0.12)))));
      for (const s of [1, -1]) {
        m.mat(L.CLOTH, c, s > 0 ? 1 : 0.6);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 3; j++) {
            const a = i / n,
              b = (i + 1) / n,
              p = j / 3,
              q = (j + 1) / 3,
              X = (u: number) => (u * 2 - 1) * (W + 0.12),
              Z = (v: number) => (v * 2 - 1) * (Dz + 0.12);
            s > 0
              ? m.tq(X(a), y(a, q), Z(q), X(b), y(b, q), Z(q), X(b), y(b, p), Z(p), X(a), y(a, p), Z(p), X(a))
              : m.tq(X(b), y(b, q) - 0.012, Z(q), X(a), y(a, q) - 0.012, Z(q), X(a), y(a, p) - 0.012, Z(p), X(b), y(b, p) - 0.012, Z(p), X(b));
          }
      }
      m.slack = null;
      m.cast = 1;
      if (r() < 0.6) bench(m, -1.2, -0.75, 1.5, r);
      for (let i = 0; i < 3; i++) {
        const x = -0.9 + i * 0.7,
          z = 0.35;
        if (r() < 0.5) crate(m, x, low(x, z), z, 0.55, 0.42, 0.28, pick(r, [L.POTATO, L.REDFRUIT, L.GREENS]));
        else openSack(m, x, low(x, z), z, r, pick(r, [L.NUTS, L.APRICOT, L.POTATO]), undefined, 0.42);
      }
      return;
    }
    case 'planks':
      m.cast = 1;
      for (let i = 0; i < 6; i++) {
        m.push()
          .move(-0.6 + i * 0.2 + r() * 0.06, -0.02, 0.32 + r() * 0.1)
          .rx(-0.2 - r() * 0.05);
        m.mat(L.PLANKS, [205, 182, 150], 0.75 + r() * 0.3).box(-0.08, 0, 0, 0.08, 1.7 + r() * 0.8, 0.025);
        m.pop();
      }
      return;
    case 'oil':
      m.cast = 0;
      for (let i = 0; i < 3; i++) {
        const x = (r() - 0.5) * 1.4,
          z = (r() - 0.5) * 1.2;
        m.mat(L.PLAIN, [58, 48, 40]);
        mound(m, x, low(x, z) - 0.004, z, 0.3 + r() * 0.35, 0.22 + r() * 0.25, 0.014, 6, 0.9, r() * 40, 11, 2);
      }
      return;
    case 'zarang':
    case 'motorbike':
      parked.push(o.t === 'zarang' ? 0 : 1, o.x, o.y, o.z, o.yaw, o.s);
      return;
    case 'cart':
      cart(m, r, false);
      return;
    case 'stall':
      cart(m, r, true);
      return;
    case 'potatoes':
      cart(m, r, false, true);
      return;
    case 'cartold':
      wheel(m, -0.62, 0.45, 0, 0.45, 8, 0.03);
      wheel(m, 0.62, 0.45, 0, 0.45, 8, 0.03);
      m.mat(L.PLANKS, [190, 175, 155]).push().move(0, 0.55, 0).rx(0.22).box(-0.55, 0, -0.9, 0.55, 0.06, 0.8);
      m.box(-0.55, 0.06, -0.9, -0.5, 0.35, 0.8);
      m.box(0.5, 0.06, -0.9, 0.55, 0.35, 0.8);
      m.mat(L.WOOD);
      m.rod(-0.4, 0, 0.7, -0.35, 0, 2, 0.03, 5);
      m.rod(0.4, 0, 0.7, 0.35, 0, 2, 0.03, 5);
      m.pop();
      return;
    case 'bicycle':
      bicycle(m, r);
      return;
    case 'mat': {
      // ground seller: a cloth with small goods
      const w = 0.85,
        d = 0.55,
        y = (x: number, z: number) => {
          const c = Math.cos(o.yaw),
            s = Math.sin(o.yaw);
          return T.height(o.x + c * x + s * z, o.z - s * x + c * z) - o.y + 0.03;
        };
      m.cast = 0;
      m.mat(L.CLOTH, pick(r, [0x3f6f9f, 0xb9b29e, 0x8f4a3a, 0x4f7f5a].map(hex))).quad(-w, y(-w, d), d, w, y(w, d), d, w, y(w, -d), -d, -w, y(-w, -d), -d);
      m.cast = 1;
      const k = r();
      const Y = y(0, 0) + 0.02;
      if (k < 0.35)
        for (let i = 0; i < 8; i++)
          m.mat(pick(r, [L.REDFRUIT, L.GREENS, L.APRICOT, L.POTATO])).heap(-0.6 + (i % 4) * 0.4, Y, i > 3 ? 0.24 : -0.24, 0.17, 0.17, 0.14, 8);
      else if (k < 0.6) for (let i = 0; i < 5; i++) openSack(m, -0.66 + i * 0.33, Y, (i % 2) * 0.3 - 0.15, r, pick(r, [L.NUTS, L.APRICOT]), undefined, 0.26);
      else if (k < 0.8)
        for (let i = 0; i < 12; i++) {
          const x = -0.66 + (i % 6) * 0.26,
            z = i > 5 ? 0.2 : -0.22;
          m.mat(L.PLAIN, pick(r, [0x2a2320, 0x5a3a24, 0x7a2f2a, 0x33475a].map(hex))).box(x - 0.05, Y, z - 0.13, x + 0.05, Y + 0.07, z + 0.13);
        }
      else
        for (let i = 0; i < 9; i++) {
          const x = -0.6 + (i % 5) * 0.3,
            z = i > 4 ? 0.25 : -0.2;
          m.mat(L.PLAIN, pick(r, [0x3a7fb0, 0xb03a34, 0xe0c040, 0x4a9a6a].map(hex))).lathe(
            x,
            Y,
            z,
            i % 2 ? [0.08, 0, 0.11, 0.2, 0.1, 0.2, 0.075, 0.02] : [0.06, 0, 0.14, 0.09, 0.13, 0.09, 0.05, 0.02],
            9,
          );
        }
      m.cast = 2;
      return;
    }
    case 'barrel':
      barrel(m, 0, 0, 0, r);
      return;
    case 'barrels':
      for (let i = 0; i < 3; i++) barrel(m, i * 0.62 - 0.6, 0, (r() - 0.5) * 0.2, r);
      if (r() < 0.6) cylinder(m, 0.05, 0, 0.55, [60, 110, 160]);
      return;
    case 'cylinders':
      for (let i = 0; i < 6; i++)
        cylinder(
          m,
          (i % 3) * 0.36 - 0.36,
          0,
          i > 2 ? 0.36 : 0,
          pick(r, [
            [190, 60, 45],
            [60, 110, 160],
            [200, 200, 195],
            [70, 130, 90],
          ] as RGB[]),
        );
      return;
    case 'sacks':
      for (let i = 0; i < 4; i++) sack(m, (i % 3) * 0.5 - 0.5, i > 2 ? 0.55 : 0, (r() - 0.5) * 0.2, r);
      return;
    case 'crates':
      for (let i = 0; i < 4; i++)
        crate(m, (i % 2) * 0.62 - 0.3, i > 1 ? 0.34 : 0, (r() - 0.5) * 0.1, 0.55, 0.42, 0.28, pick(r, [L.POTATO, L.REDFRUIT, L.APRICOT, L.GREENS]));
      return;
    case 'potheap':
      m.mat(L.POTATO).heap(0, -0.05, 0, 1.1, 0.8, 0.55, 14);
      for (let i = 0; i < 3; i++) sack(m, 1.4, 0, i * 0.6 - 0.6, r);
      return;
    case 'woodpile':
      m.mat(L.WOOD);
      for (let y = 0; y < 5; y++)
        for (let i = 0; i < 6 - y; i++) {
          const R = 0.07 + r() * 0.03;
          m.rod(-0.9 + r() * 0.1, 0.08 + y * 0.14, (i - (5 - y) / 2) * 0.17, 0.8 + r() * 0.3, 0.08 + y * 0.14, (i - (5 - y) / 2) * 0.17, R, 6, R * 0.9, true);
        }
      return;
    case 'dung':
      for (let i = 0; i < 22; i++) {
        const y = i < 12 ? 0 : i < 18 ? 1 : 2,
          k = i < 12 ? i : i < 18 ? i - 12 : i - 18;
        const x = ((k % (6 - y)) - (5 - y) / 2) * 0.3,
          z = (k >= 6 - y ? 1 : 0) * 0.3 - 0.15;
        m.mat(L.ROOF, [165, 140, 110]).lathe(x, y * 0.09, z, [0.14, 0, 0.15, 0.05, 0.1, 0.09, 0, 0.1], 7);
      }
      return;
    case 'fodder':
      item(m, 'fodder', o.x, o.y, o.z, o.yaw, r);
      return;
    case 'tandoor':
      m.mat(L.MUD, [245, 225, 200]).lathe(0, -0.1, 0, [0.75, 0, 0.7, 0.5, 0.55, 0.85, 0.42, 0.9, 0.34, 0.86, 0.36, 0.5], 14);
      m.mat(L.PLAIN, [24, 18, 15]).lathe(0, 0.45, 0, [0.37, 0, 0, 0.001], 12);
      item(m, 'none', 0, 0, 0, 0, r);
      m.yawFrame(o.x, o.y, o.z, o.yaw);
      m.mat(L.WOOD);
      for (let i = 0; i < 6; i++)
        m.rod(0.9 + r() * 0.2, 0.05 + (i % 2) * 0.08, -0.5 + i * 0.14, 1.7 + r() * 0.2, 0.05 + (i % 2) * 0.08, -0.45 + i * 0.13, 0.035, 5);
      return;
    case 'well':
      m.cast = 0;
      m.mat(L.ROOF, [120, 98, 76]);
      mound(m, 1.9, low(1.9, 0.1) - 0.02, 0.1, 1.5, 1.05, 0.034, 5, 0.9, o.s * 50, 16, 2);
      m.mat(L.WINALU, [96, 104, 104]);
      mound(m, 2, low(2, 0.1) + 0.012, 0.1, 0.85, 0.55, 0.006, 8, 1, o.s * 70, 15, 2);
      m.cast = 2;
      m.mat(L.CONCRETE).box(-0.75, -0.4, -0.75, 0.75, 0.14, 0.75, 63 - 8);
      m.box(0.75, -0.4, -0.2, 1.8, 0.06, 0.2, 63 - 8);
      m.mat(L.METAL, hex(0x4a86a8)).lathe(0, 0.14, 0, [0.12, 0, 0.12, 0.03, 0.055, 0.05, 0.055, 0.75, 0.085, 0.77, 0.085, 1.0, 0.02, 1.06], 10);
      m.rod(0, 0.82, 0, 0, 0.74, 0.32, 0.035, 7, 0.032, true);
      m.rod(0, 1.05, 0.16, 0, 1.22, -0.75, 0.018, 5, 0.015, true);
      m.rod(0, 1.0, 0, 0, 1.1, 0.1, 0.02, 5);
      m.mat(L.PLAIN, [225, 190, 60]).lathe(0, 0.14, 0.42, [0.11, 0, 0.14, 0.26, 0.15, 0.27, 0.13, 0.25], 10);
      return;
    case 'laundry': {
      const l = 4 + r() * 2;
      m.mat(L.WOOD);
      for (const x of [-l / 2, l / 2]) m.rod(x, -0.3, 0, x + (r() - 0.5) * 0.15, 1.95, 0, 0.04, 6);
      m.mat(L.PLAIN, [210, 205, 195]);
      const y = (x: number) => 1.9 - 0.16 * (1 - ((2 * x) / l) ** 2);
      for (let i = 0; i < 8; i++) {
        const a = -l / 2 + (l * i) / 8,
          b = a + l / 8;
        m.rod(a, y(a), 0, b, y(b), 0, 0.006, 3);
      }
      for (let x = -l / 2 + 0.35; x < l / 2 - 0.5;) {
        const w = 0.45 + r() * 0.6,
          h = 0.6 + r() * 0.6;
        if (x + w > l / 2 - 0.2) break;
        m.mat(L.CLOTH, pick(r, [0xe8e4d8, 0x8a2f34, 0x2f5f90, 0x3f7f62, 0xd9a23c, 0x7a5a90, 0xc9c0a8, 0xb85a3a].map(hex)));
        const b = (r() - 0.5) * 0.18;
        m.tq(x, y(x) - h, b + 0.01, x + w, y(x + w) - h, b * 0.4 + 0.01, x + w, y(x + w), 0.01, x, y(x), 0.01);
        m.tq(x + w, y(x + w) - h, b * 0.4 - 0.01, x, y(x) - h, b - 0.01, x, y(x), -0.01, x + w, y(x + w), -0.01);
        x += w + 0.08 + r() * 0.2;
      }
      return;
    }
    case 'takht':
      takht(m, -1.6, -0.9, 1.6, 0.9, 0.42, r, 1);
      teapot(m, 0.3, 0.45, 0.2, [90, 150, 160]);
      for (let i = 0; i < 3; i++) cup(m, 0.05 + i * 0.12, 0.45, 0.45);
      return;
  }
}
/** Worn, dusty road surface on concrete. */
const ASPHALT: RGB = [150, 147, 142],
  /** as grey as the tar of main streets */ GREY: RGB = [168, 173, 183],
  FILM: RGB = [212, 200, 180];
/** The earth heaped up at the ends of a bridge that carries a dirt road. */
const HEAPED: RGB = [255, 236, 204];
/** Colour of a bridge deck x metres from its middle and z along it: wheel paths, earth gathered along the kerbs and, towards the end of a ramp (end 0 to 1), more and more of it. film: how much earth there is. */
function worn(m: MB, x: number, z: number, hw: number, end: number, film = 1) {
  const S = (a: number, b: number, v: number) => {
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    },
    a = Math.abs(x),
    n = noise3(x * 0.7 + 40, z * 0.23, 3.3),
    f = noise3(x * 1.9, z * 0.9 + 60, 8.1),
    track = Math.exp(-(((a - 1) / 0.45) ** 2)) + (hw > 3 ? Math.exp(-(((a - 2.7) / 0.45) ** 2)) : 0);
  const k = film * Math.min(0.95, S(0.6, 1, a / hw + (n - 0.5) * 0.5) * 0.8 + (0.12 + 0.3 * n + 0.15 * f) * (1 - 0.6 * track) + end * 0.75),
    /* a deck that is swept shows neither tracks nor patches */ t = film < 1 ? 0.92 + 0.07 * f - 0.03 * track : 0.84 + 0.24 * f - 0.14 * track;
  const c = (i: 0 | 1 | 2) => (film < 1 ? GREY : ASPHALT)[i] * t * (1 - k) + FILM[i] * (0.88 + 0.2 * n) * k;
  m.mat(L.CONCRETE, [c(0), c(1), c(2)]);
}
function bridge(m: MB, o: Misc, T: Town, lod: number) {
  const w = o.a!,
    l = o.b!,
    h = l / 2,
    s = w / 2;
  m.mat(L.CONCRETE, [245, 240, 230]);
  m.box(-s, -0.45, -h, s, -0.06, h, 63 - 4);
  {
    const hw = s - 0.35,
      nx = Math.max(4, Math.round((hw * 2) / 0.75)),
      nz = Math.max(4, Math.round(l / 1.2)),
      k = 1 / TILE[L.CONCRETE],
      v0 = m.vn;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = -hw + (2 * hw * i) / nx,
          z = -h + (l * j) / nz;
        worn(m, x, z, hw, o.dirt ? 0.8 : 0, o.swept ? 0.2 : 1);
        /* cars carry the sand of a dirt road onto it */ const q = pt(m.f, x, 0, z);
        m.v(x, 0, z, 0, 1, 0, q[0] * k, q[2] * k);
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = v0 + j * (nx + 1) + i,
          d = a + nx + 1;
        m.t(a, d, a + 1);
        m.t(a + 1, d, d + 1);
      }
  }
  m.mat(L.CONCRETE, [245, 240, 230]);
  for (const [p, q] of o.mid ?? []) m.box(p, -0.06, -h + 0.5, q, KERB, h - 0.5);
  for (const x of [-1, 1]) {
    const a = x < 0 ? -s : s - 0.35,
      R = railing(l, o, x);
    for (const [z0, z1] of R) m.box(a, -0.06, z0, a + 0.35, 0.2, z1);
  }
  for (const x of [-s + 1, 0, s - 1]) m.box(x - 0.2, -1.1, -h, x + 0.2, -0.45, h, 63 - 4);
  for (const e of [-1, 1]) {
    m.mat(L.STONE).weather(o.y - 3, 1e9);
    m.box(-s - 0.3, -5, e > 0 ? h - 0.6 : -h - 0.6, s + 0.3, -0.46, e > 0 ? h + 0.6 : -h + 0.6);
    for (const x of [-1, 1]) {
      /* nothing stands at the corner where a road joins */ if (!railing(l, o, x).some(([a, b]) => (e > 0 ? b > h - 0.1 : a < 0.1 - h))) continue;
      /* nor on level ground beside one of today's wide bridges */ if (o.mid && T.height(o.x + Math.cos(o.yaw) * x * (s + 1) + Math.sin(o.yaw) * e * (h + 2), o.z - Math.sin(o.yaw) * x * (s + 1) + Math.cos(o.yaw) * e * (h + 2)) > o.y - 0.5) continue;
      m.push()
        .move(x * s, 0, e * h)
        .ry(x * e * 0.5);
      m.box(-0.22, -5, e > 0 ? 0 : -4, 0.22, 0.15, e > 0 ? 4 : 0);
      m.pop();
    }
    m.weather();
    const R = T.ramp(o.x, o.z, o.y, o.yaw, w, l, e),
      W = R.nu + 1,
      f = [...m.f] as typeof m.f,
      k = 1 / TILE[o.dirt ? L.ROOF : L.CONCRETE],
      rise = o.dirt ? 0.03 : 0.06;
    m.world();
    m.mat(o.dirt ? L.ROOF : L.CONCRETE, o.dirt ? HEAPED : ASPHALT);
    const v0 = m.vn; // the road is drawn 5.5 cm above the ground, so the ramp rises to stay just over it
    for (let q = 0; q < R.p.length; q += 3) {
      const row = Math.floor(q / 3 / W),
        up = Math.min(1, row / R.nv) * rise,
        n = (c: number, d: number) => {
          const a0 = Math.max(0, Math.min(R.p.length - 3, c)),
            b0 = Math.max(0, Math.min(R.p.length - 3, d));
          return (R.p[b0 + 2] - R.p[a0 + 2]) / (Math.hypot(R.p[b0] - R.p[a0], R.p[b0 + 1] - R.p[a0 + 1]) || 1);
        };
      const g = row > R.nv ? 0 : n(q, q + W * 3),
        dx = Math.sin(o.yaw) * e,
        dz = Math.cos(o.yaw) * e,
        nl = Math.hypot(g, 1),
        X = R.p[q] - o.x,
        Z = R.p[q + 1] - o.z;
      if (!o.dirt) worn(m, X * Math.cos(o.yaw) - Z * Math.sin(o.yaw), X * Math.sin(o.yaw) + Z * Math.cos(o.yaw), s - 0.35, o.swept ? 0 : Math.min(1, row / R.nv) ** 1.5, o.swept ? 0.2 : 1);
      m.v(R.p[q], R.p[q + 2] + up, R.p[q + 1], (-g * dx) / nl, 1 / nl, (-g * dz) / nl, R.p[q] * k, R.p[q + 1] * k);
    }
    for (let c = 0; c <= R.nv; c++)
      for (let i = 0; i < R.nu; i++) {
        const a = v0 + c * W + i,
          b = a + 1,
          d = a + W,
          g = d + 1;
        if (e > 0) {
          m.t(a, d, b);
          m.t(b, d, g);
        } else {
          m.t(a, b, d);
          m.t(b, g, d);
        }
      }
    m.mat(L.STONE);
    for (const i of [0, R.nu])
      for (let c = 0; c < R.nv; c++) {
        const A = (c * W + i) * 3,
          B = A + W * 3,
          ya = R.p[A + 2] + (c / R.nv) * rise,
          yb = R.p[B + 2] + ((c + 1) / R.nv) * rise;
        const fl = (i === 0) === e > 0;
        const [P, Q, yp, yq] = fl ? [A, B, ya, yb] : [B, A, yb, ya];
        m.tq(R.p[P], o.y - 4, R.p[P + 1], R.p[Q], o.y - 4, R.p[Q + 1], R.p[Q], yq, R.p[Q + 1], R.p[P], yp, R.p[P + 1]);
      }
    m.f = f;
  }
  if (l > 20) {
    m.mat(L.STONE).box(-s + 0.3, -7, -0.55, s - 0.3, -1.1, 0.55);
  }
  for (const v of [-1, 1]) {
    const x = v * (s - 0.17);
    for (const [z0, z1] of railing(l, o, v)) {
      if (o.rail) {
        seen(m, o.rail, x, z0, z1, lod);
        continue;
      }
      const n = Math.max(1, Math.round((z1 - z0) / 2.5));
      m.mat(L.CONCRETE, [250, 245, 235]);
      for (let i = 0; i <= n; i++) {
        const z = z0 + 0.15 + ((z1 - z0 - 0.3) * i) / n;
        m.mat(L.CONCRETE, i % 2 ? [250, 245, 235] : [190, 70, 55]).box(x - 0.09, 0.2, z - 0.09, x + 0.09, 1.1, z + 0.09);
      }
      m.mat(L.METAL, w > 12 ? [232, 230, 222] : [120, 150, 170]);
      if (lod) {
        m.box(x - 0.03, 0.55, z0, x + 0.03, 0.98, z1);
        continue;
      }
      for (const y of [0.5, 0.78, 1.02]) m.rod(x, y, z0, x, y, z1, 0.032, 7);
    }
  }
}
/** Railings as photos show them: see City.rails. */
function seen(m: MB, kind: 'pipes' | 'bars', x: number, z0: number, z1: number, lod: number) {
  const pipes = kind === 'pipes',
    l = z1 - z0,
    posts = Math.max(1, Math.round(l / (pipes ? 2.1 : 1.9))),
    paint: RGB = pipes ? [128, 146, 166] : [98, 66, 54];
  m.mat(L.METAL, pipes ? [188, 88, 50] : paint);
  for (let i = 0; i <= posts; i++) {
    const z = z0 + 0.06 + ((l - 0.12) * i) / posts;
    m.box(x - 0.045, 0.2, z - 0.045, x + 0.045, pipes ? 1.06 : 1.12, z + 0.045);
  }
  if (lod) {
    m.mat(L.METAL, paint).box(x - 0.025, pipes ? 0.9 : 0.35, z0, x + 0.025, 1.1, z1);
    return;
  }
  const [lo, hi, gap] = pipes ? [0.74, 1.08, 0.36] : [0.3, 1.08, 0.14],
    n = Math.max(1, Math.round(l / gap));
  for (let i = 1; i < n; i++) {
    const z = z0 + (l * i) / n;
    m.rod(x, lo, z, x, hi, z, pipes ? 0.02 : 0.011, 4);
  }
  m.mat(L.METAL, paint);
  for (const [y, r] of pipes ? [[1.1, 0.055], [0.74, 0.04], [0.34, 0.045]] : [[1.1, 0.03], [0.3, 0.02]]) m.rod(x, y, z0, x, y, z1, r, 7);
}
/** Building shell with an open front; returns with the frame at the front line, floor level. */
/** Rooms with a hearth or oven: where the pipe goes through the roof, in the place's own frame. */
const HEARTH: Record<string, [number, number, number]> = { bakery: [2.2, 3.2, -0.72], teahouse2: [2, 3.5, -0.75], teahouse: [2, 3.4, -0.75] };
const hearth = (o: Misc): [number, number, number] | null => {
  const h = HEARTH[o.t];
  if (!h) return null;
  const d = o.t === 'teahouse' ? 9 : o.b!,
    x = o.a! - h[0],
    z = d * h[2],
    c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [o.x + c * x + s * z, o.y + h[1], o.z - s * x + c * z];
};
/** Open fires and samovars: x, y, z and 0 for a bread oven in a yard, 1 for the steam of a samovar. */
const FIRE: Record<string, (w: number) => [number, number, number, number]> = {
  tandoor: () => [-0.1, 0.62, 0.62, 0],
  teahouse: (w) => [w - 1.1, 2.02, -3.8, 1],
  teahouse2: (w) => [w - 1, 2.02, -2.7, 1],
};
export function siteFires(L: Misc[], out: number[]) {
  for (const o of L) {
    const f = FIRE[o.t]?.(o.a ?? 0);
    if (!f) continue;
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    out.push(o.x + c * f[0] + s * f[2], o.y + f[1], o.z - s * f[0] + c * f[2], f[3]);
  }
}
export function siteFlues(L: Misc[], out: number[]) {
  for (const o of L) {
    const f = hearth(o);
    if (f) out.push(f[0], f[1] + PIPE, f[2]);
  }
}
/** How a room is painted: oil paint below the line, whitewash above. weak: part of the daylight a veranda leaves. */
export interface Paint {
  dado: RGB;
  up: RGB;
  line: number;
  weak?: number;
  /** smoke on the back wall: x of its middle, how wide */ soot?: [number, number];
}
/** Draws things that stand in a room with daylight from its openings, without the glow that lights shop fronts from afar. */
export function lit(m: MB, D: Daylight | null, f: () => void) {
  const g = m.glow;
  if (D) {
    m.glow = 0;
    m.indoor = true;
    m.day = D;
  }
  f();
  m.indoor = false;
  m.day = null;
  m.glow = g;
}
/** Walls, floor and pole ceiling of a room seen from inside; the frame lies at its front, 40 cm of wall all round. */
function lining(m: MB, w: number, d: number, h: number, ops: Op[], P: Paint, floor: number) {
  const a = 0.4,
    b = w - 0.4,
    D = d - 0.8,
    r = rng(0.63),
    hole = ops.map((q) => ({ ...q, x0: b - q.x1, x1: b - q.x0 }));
  const S: [number, () => void, Op[]][] = [
    [b - a, () => m.push().move(a, 0, -d + 0.4), []],
    [b - a, () => m.push().move(b, 0, -0.4).ry(Math.PI), hole],
    [
      D,
      () =>
        m
          .push()
          .move(a, 0, -0.4)
          .ry(Math.PI / 2),
      [],
    ],
    [
      D,
      () =>
        m
          .push()
          .move(b, 0, -d + 0.4)
          .ry(-Math.PI / 2),
      [],
    ],
  ];
  for (const [i, [l, at, op]] of S.entries()) {
    at();
    const f = (x: number, y: number) =>
      (P.soot && !i
        ? 1 - 0.8 * Math.exp(-(((x + a - P.soot[0]) / P.soot[1]) ** 2)) * Math.min(1, Math.max(0, (y - 0.9 - noise3(x * 1.6, 1, 1) * 0.7) / 1.5))
        : 1) *
      (0.88 + 0.17 * noise3(x * 0.8 + i * 5, y * 0.9, 4)) *
      (1 - 0.14 * Math.max(0, 1 - y / 0.35)) *
      (1 - 0.22 * Math.max(0, (y - h + 0.7) / 0.7) * (0.5 + noise3(x * 0.7, i, 1))) *
      grime(x, y, h, i + 11);
    m.mat(L.PLASTER, P.dado);
    wallGrid(m, l, 0, P.line, op, 0.4, 0.4, () => 0, 0, 0, 0, 0, 0, { x: [], y: [0.35], f });
    m.mat(L.PLASTER, P.up);
    wallGrid(m, l, P.line, h, op, 0.4, 0.4, () => 0, 0, 0, 0, 0, 0, { x: [], y: [], f });
    m.mat(L.PLAIN, P.dado, 0.6);
    if (!op.length) m.box(0, P.line - 0.012, 0, l, P.line + 0.012, 0.004, 28);
    chips(m, l, h, op, r, Math.floor(l * 1.1));
    if (!op.length && i === 2) wire(m, 0.5, h, l, r);
    m.pop();
  }
  m.mat(floor, floor === L.STRAW ? [172, 160, 138] : [225, 215, 200]);
  sheet(m, a, -d + 0.4, b, 0, 0.004, undefined, 0.7);
  m.mat(L.PLANKS, P.soot ? [96, 84, 70] : [176, 152, 122], 0.85);
  under(m, a, -d + 0.4, b, -0.4, h);
  m.mat(L.WOOD, P.soot ? [116, 100, 84] : [214, 190, 160]);
  for (let x = 0.75; x < b; x += 0.58) beam(m, x, h - 0.07, -d + 0.4, x + (r() - 0.5) * 0.06, h - 0.07, -0.4, 0.075, 0.068);
}
export function hall(
  m: MB,
  o: Misc,
  T: Town,
  d: number,
  h: number,
  mat: number,
  tint: RGB,
  ops: Op[],
  lod: number,
  inTint: RGB,
  floor: number,
  day?: Paint,
): Daylight | null {
  const w = o.a!,
    lo = -2.2;
  m.weather(o.y, o.y + h + 0.5);
  m.mat(mat, tint);
  const f = [...m.f] as typeof m.f;
  const gw = (l: number, op: Op[]) => wallGrid(m, l, lo, h + 0.45, op, 2, 1.5, () => 0);
  gw(w, ops);
  for (const q of ops) {
    m.mat(mat, tint, 0.92);
    if (q.t === 'o') reveal(m, q, 0.4, () => 0);
    else {
      reveal(m, q, 0.18, () => 0);
      m.weather();
      fill(m, q, { frame: hex(0x3f7fae), win: L.WINWOOD, door: L.DOORWOOD, dtint: hex(0x3f7fae), mud: true }, 0.18, lod);
      m.weather(o.y, o.y + h + 0.5);
    }
  }
  m.mat(mat, tint);
  m.push()
    .move(w, 0, 0)
    .ry(Math.PI / 2);
  gw(d, []);
  m.pop();
  m.push()
    .move(0, 0, -d)
    .ry(-Math.PI / 2);
  gw(d, []);
  m.pop();
  m.push().move(w, 0, -d).ry(Math.PI);
  gw(w, []);
  m.pop();
  m.weather();
  m.mat(L.ROOF).tq(0, h + 0.2, 0, w, h + 0.2, 0, w, h + 0.2, -d, 0, h + 0.2, -d);
  m.mat(L.ROOF, [245, 235, 220]);
  m.box(-0.12, h + 0.42, -0.3, w + 0.12, h + 0.56, 0.16);
  m.box(-0.12, h + 0.42, -d - 0.12, w + 0.12, h + 0.56, -d + 0.3);
  m.box(-0.12, h + 0.42, -d + 0.3, 0.3, h + 0.56, -0.3);
  m.box(w - 0.3, h + 0.42, -d + 0.3, w + 0.12, h + 0.56, -0.3);
  if (day && !lod) {
    const D = daylight(
      m,
      ops.map((q) => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, -0.2, q.x1 - q.x0, q.y1 - q.y0, 0, -1] as Open),
      2 * (w * d + (w + d) * h),
      day.weak ?? 1,
    );
    lit(m, D, () => lining(m, w, d, h, ops, day, floor));
    m.f = f;
    return D;
  }
  if (ops.some((q) => q.t === 'o')) {
    m.glow = 170;
    const a = 0.4,
      b = w - 0.4,
      D = -d + 0.4;
    m.mat(mat === L.MUD ? L.PLASTER : mat, inTint, 0.72);
    m.tq(a, 0, -0.4, a, 0, D, a, h, D, a, h, -0.4);
    m.tq(b, 0, D, b, 0, -0.4, b, h, -0.4, b, h, D);
    m.mat(mat === L.MUD ? L.PLASTER : mat, inTint, 0.55).tq(a, 0, D, b, 0, D, b, h, D, a, h, D);
    m.mat(mat === L.MUD ? L.PLASTER : mat, inTint, 0.6); // inner side of the front wall
    m.push().move(w, 0, -0.4).ry(Math.PI);
    wallGrid(
      m,
      w,
      0,
      h,
      ops.map((q) => ({ ...q, x0: w - q.x1, x1: w - q.x0 })),
      9,
      9,
      () => 0,
    );
    m.pop();
    m.mat(floor, [225, 215, 200], 0.75).tq(a, 0.004, 0, b, 0.004, 0, b, 0.004, D, a, 0.004, D);
    m.mat(L.PLANKS, [190, 165, 135], 0.4).tq(a, h, D, b, h, D, b, h, -0.4, a, h, -0.4);
    m.mat(L.WOOD, [230, 205, 175], 0.55);
    if (!lod) for (let x = 0.8; x < b; x += 0.62) m.rod(x, h - 0.07, D, x, h - 0.07, -0.4, 0.075, 6);
    m.glow = 0;
  }
  m.f = f;
  return null;
}
function teahouse(m: MB, o: Misc, T: Town, lod: number) {
  const w = o.a!,
    h = 3.2,
    r = rng(0.37);
  const f = [...m.f] as typeof m.f;
  const ops: Op[] = [
    { x0: 0.7, x1: 5.0, y0: 0.6, y1: 2.65, t: 'o', lit: 0 },
    { x0: w / 2 - 1.5, x1: w / 2 + 1.5, y0: 0, y1: 2.75, t: 'o', lit: 0 },
    { x0: w - 5, x1: w - 0.7, y0: 0.6, y1: 2.65, t: 'o', lit: 0 },
  ];
  const D = hall(m, o, T, 9, h, L.MUD, [255, 250, 240], ops, lod, [170, 205, 200], L.CONCRETE, {
    dado: [168, 144, 100],
    up: [222, 214, 194],
    line: 1.35,
    weak: 0.7,
  });
  m.f = f;
  // veranda
  m.mat(L.STONE)
    .weather(o.y - 0.9, 1e9)
    .box(0, -2.2, 0, w, -0.001, 4.2, 1 | 2 | 16);
  m.weather();
  m.glow = 110;
  m.mat(L.CONCRETE, [235, 222, 200]).tq(0, 0, 4.2, w, 0, 4.2, w, 0, 0, 0, 0, 0);
  m.glow = 0;
  m.mat(L.STONE).box(w / 2 - 1.4, -1.2, 4.2, w / 2 + 1.4, -0.18, 4.65);
  m.box(w / 2 - 1.6, -1.2, 4.65, w / 2 + 1.6, -0.36, 5.1);
  m.mat(L.WOOD, [255, 245, 230]);
  for (const x of [0.35, w / 3, (2 * w) / 3, w - 0.35]) {
    m.rod(x, 0.12, 3.65, x + 0.03, 2.85, 3.65, 0.095, 9, 0.08);
    m.mat(L.STONE).box(x - 0.17, 0, 3.48, x + 0.17, 0.14, 3.82);
    m.mat(L.PLANKS, [90, 145, 160]).box(x - 0.32, 2.75, 3.57, x + 0.32, 2.87, 3.73);
    m.mat(L.WOOD, [255, 245, 230]);
  }
  m.rod(-0.3, 2.95, 3.65, w + 0.3, 2.95, 3.65, 0.09, 8, 0.09, true);
  if (!lod) for (let x = 0.1; x < w + 0.1; x += 0.55) m.rod(x, 3.12, -0.1, x, 3.02, 4.15 + r() * 0.15, 0.055, 6, 0.05, true);
  m.mat(L.STRAW, [205, 185, 150]).box(-0.25, 3.09, 0, w + 0.25, 3.14, 4.05, 63 - 4);
  m.mat(L.ROOF, [250, 240, 225]).box(-0.3, 3.14, 0, w + 0.3, 3.3, 4.12);
  // platforms with carpets, a low table each
  m.glow = 150;
  for (const [a, b] of [
    [0.6, 5.6],
    [w - 5.4, w - 0.6],
  ]) {
    takht(m, a, 0.7, b, 3.5, 0.45, r, 0.95, true);
    m.mat(L.PLANKS, [90, 145, 160]);
    m.box(a, 0.45, 3.46, a + 1.3, 0.75, 3.5);
    m.box(b - 1.3, 0.45, 3.46, b, 0.75, 3.5);
    if (!lod) {
      const c = (a + b) / 2 - 0.2;
      m.mat(L.CLOTH, [200, 70, 60]).box(c - 0.75, 0.466, 1.75, c + 0.75, 0.474, 2.75);
      m.swap(
        [[K.TEASET, c - 0.05, 0.474, 2.2, 0.5, 1.05, 1.05, 1.05]],
        () => {
          m.mat(L.METAL, [205, 205, 200]).lathe(c, 0.474, 2.2, [0.2, 0, 0.24, 0.02, 0.23, 0.02, 0.19, 0.006, 0, 0.005], 16);
          for (const [x, z] of [
            [-0.4, 2.05],
            [0.3, 1.95],
          ])
            cup(m, c + x, 0.475, z);
          m.mat(L.METAL, [80, 150, 160]).lathe(c - 0.05, 0.48, 2.17, [0.05, 0, 0.085, 0.03, 0.09, 0.07, 0.05, 0.13, 0.012, 0.17, 0, 0.19], 10);
        },
        [80, 150, 160],
      );
      teapot(m, c + 0.38, 0.475, 2.35, [196, 150, 70]);
      for (const [x, z] of [
        [-0.42, 2.4],
        [0.1, 2.6],
      ])
        cup(m, c + x, 0.475, z);
      m.mat(L.PLAIN, [235, 235, 230]).lathe(c - 0.5, 0.475, 2.6, [0.05, 0, 0.09, 0.03, 0.085, 0.03, 0.04, 0.008, 0, 0.007], 10);
      m.mat(L.NUTS).heap(c - 0.5, 0.485, 2.6, 0.07, 0.07, 0.03, 7);
      m.mat(L.BREAD).box(c + 0.45, 0.475, 1.85, c + 0.7, 0.5, 2.3);
    }
  }
  if (lod) {
    m.glow = 0;
    return;
  }
  m.cast = 1;
  for (const q of ops) if (q.y0) openWindow(m, q, [90, 145, 160], -0.3);
  lit(m, D, () => {
    teaRoom(m, w, 9, h, r, { pipe: 3.2 });
    // pictures and a calendar on the walls, geraniums in oil tins on the sills
    for (const [x, a, b, g] of [
      [3.2, 0.62, 0.46, 1],
      [4.05, 0.4, 0.55, 0],
      [w / 2 + 0.05, 0.7, 0.5, 1],
      [w - 1.3, 0.4, 0.55, 0],
    ]) {
      m.mat(L.WOOD, [150, 120, 84], 0.7).box(x - 0.03, 1.77, -8.59, x + a + 0.03, 1.83 + b, -8.56, 63);
      pic(m, G.PAPERS, x, 1.8, x + a, 1.8 + b, -8.552, ...(g ? LAND : CAL), 0.75);
    }
    {
      const q = rng(0.291);
      for (const x of [0.95, 1.5, 4.6, w - 4.7, w - 1.6, w - 1.05]) {
        m.mat(
          L.METAL,
          pick(q, [
            [176, 140, 60],
            [150, 60, 48],
            [70, 110, 130],
          ] as RGB[]),
        ).lathe(x, 0.6, -0.16, [0.085, 0, 0.09, 0.17, 0.08, 0.17, 0, 0.16], 9);
        for (let i = 0; i < 9; i++) {
          const a = q() * 6.28,
            d = 0.05 + q() * 0.13,
            y = 0.84 + q() * 0.2;
          m.mat(L.LEAVES, [150, 190, 120], 0.8 + q() * 0.2).rod(x, 0.76, -0.16, x + Math.cos(a) * d, y, -0.16 + Math.sin(a) * d * 0.7, 0.008, 3);
          m.heap(x + Math.cos(a) * d, y - 0.02, -0.16 + Math.sin(a) * d * 0.7, 0.055, 0.05, 0.05, 6);
          if (q() < 0.4) m.mat(L.PLAIN, [190, 56, 48]).heap(x + Math.cos(a) * d, y + 0.03, -0.16 + Math.sin(a) * d * 0.7, 0.025, 0.025, 0.03, 5);
        }
      }
    }
    for (const [x, z] of [
      [4, -3],
      [w / 2 + 0.3, -3],
      [w - 3.5, -5.5],
    ])
      bulb(m, x, 2.45, z, 0.65);
  });
  m.glow = 170;
  for (const x of [3, w / 2, w - 3]) bulb(m, x, 2.55, 2, 0.4);
  m.glow = 0;
  signBoard(m, TRADES.indexOf('tea') * SIGN_V, w / 2 - 2.2, 3.36, w / 2 + 2.2, 4.3, 3.9, hex(0x3f7fae), 110);
  m.mat(L.METAL, [110, 110, 110]);
  for (const x of [-1.9, 1.9]) m.rod(w / 2 + x, 3.3, 3.2, w / 2 + x, 4.2, 3.86, 0.02, 5);
  bench(m, w / 2 + 2, 4.6, 1.4, r);
  item(m, 'pipe', ...pt(f, 3.2, h + 0.2, -8.2), 0, r);
  m.f = f;
  item(m, 'tank', ...pt(f, w - 2, h + 0.2, -7), 0, r);
  m.f = f;
  item(m, 'dish', ...pt(f, w - 5, h + 0.2, -7), 0.2, r);
}
export const pt = (f: number[], x: number, y: number, z: number): [number, number, number] => [
  f[0] + f[3] * x + f[9] * z,
  f[1] + y,
  f[2] + f[5] * x + f[11] * z,
];
function depot(m: MB, o: Misc, T: Town, lod: number) {
  const w = o.a!,
    h = 3.5,
    r = rng(0.61),
    f = [...m.f] as typeof m.f;
  hall(
    m,
    o,
    T,
    9,
    h + 0.3,
    L.BRICKMUD,
    [255, 248, 235],
    [
      { x0: 1, x1: w / 2 - 0.45, y0: 0, y1: 3.1, t: 'o', lit: 0 },
      { x0: w / 2 + 0.45, x1: w - 1, y0: 0, y1: 3.1, t: 'o', lit: 0 },
    ],
    lod,
    [235, 225, 205],
    L.CONCRETE,
  );
  m.f = f;
  m.mat(L.CONCRETE).box(0, -2, 0, w, 0, 0.4, 1 | 2 | 4 | 16);
  m.quad(1, 0.01, 0.4, w - 1, 0.01, 0.4, w - 1, 0.01, 0, 1, 0.01, 0);
  m.box(1.2, -2, 0.4, w - 1.2, -0.12, 1.1);
  m.mat(L.WOOD).box(0.8, 3.1, 0, w - 0.8, 3.3, 0.07);
  signBoard(m, TRADES.indexOf('flour') * SIGN_V + 1, w / 2 - 2.6, 3.42, w / 2 + 2.6, 4.1, 0.1, [120, 116, 110], 90);
  m.glow = 170;
  const n = lod ? 1 : 3;
  for (let i = 0; i < (lod ? 0 : 13); i++)
    for (let z = 0; z < n; z++)
      for (let y = 0; y < 6 - z; y++) sack(m, 0.9 + i * ((w - 1.8) / 12), y * 0.31, -8.1 + z * 0.75, r, true, r() < 0.7 ? [240, 214, 170] : [236, 230, 216]);
  if (lod) {
    m.mat(L.SACK, [220, 200, 165], 0.6).box(0.5, 0, -8.5, w - 0.5, 1.7, -5.8);
    m.glow = 0;
    return;
  }
  m.mat(L.POTATO, [255, 255, 255], 0.85).heap(3.4, 0, -3.2, 1.7, 1.3, 1, 16);
  crate(m, w - 2, 0, -2, 0.7, 0.5, 0.35, L.POTATO);
  crate(m, w - 2, 0.42, -2, 0.7, 0.5, 0.35, L.POTATO);
  m.mat(L.METAL, [90, 110, 130]).box(w / 2 + 1, 0, -1.7, w / 2 + 1.8, 0.14, -1);
  m.rod(w / 2 + 1.4, 0.1, -1.65, w / 2 + 1.4, 1.25, -1.65, 0.035, 6);
  m.lathe(w / 2 + 1.4, 1.2, -1.6, [0.2, 0, 0.2, 0.05, 0, 0.05], 12);
  for (const x of [w * 0.27, w * 0.73]) {
    bulb(m, x, 2.7, -2.5, 0.8);
    bulb(m, x, 3.0, 0.75, 0.3);
  }
  m.glow = 60;
  const c = hex(0x2f6f9c);
  m.mat(L.DOORMETAL, c);
  for (const [x, s] of [
    [1, 1],
    [w / 2 - 0.45, -1],
    [w / 2 + 0.45, 1],
    [w - 1, -1],
  ]) {
    m.push()
      .move(x, 0, 0.42)
      .ry(s * -1.9);
    s > 0 ? m.ubox(0, 0.03, -0.03, 2.6, 3.05, 0.03, 63) : m.ubox(-2.6, 0.03, -0.03, 0, 3.05, 0.03, 63);
    m.pop();
  }
  for (let i = 0; i < 7; i++) sack(m, 0.4 + (i % 3) * 0.5 - (i > 2 ? 0.1 : 0), i > 4 ? 0.55 : 0, 1.4 + (i > 2 && i < 5 ? 0.5 : 0), r, false, [240, 214, 170]);
  m.glow = 0;
}
function garage(m: MB, o: Misc, T: Town, lod: number) {
  const w = o.a!,
    h = 3.4,
    r = rng(0.83),
    f = [...m.f] as typeof m.f;
  hall(
    m,
    o,
    T,
    8.5,
    h,
    L.CONCRETE,
    [250, 245, 235],
    [
      { x0: 0.6, x1: w / 2 - 0.25, y0: 0, y1: 2.95, t: 'o', lit: 0 },
      { x0: w / 2 + 0.25, x1: w - 0.6, y0: 0, y1: 2.95, t: 'o', lit: 0 },
    ],
    lod,
    [205, 210, 205],
    L.CONCRETE,
  );
  m.f = f;
  m.mat(L.CONCRETE, [200, 195, 190]).box(0, -2, 0, w, 0, 0.5, 1 | 2 | 4 | 16);
  signBoard(m, TRADES.indexOf('moto') * SIGN_V + 1, w / 2 - 2.5, 3.04, w / 2 + 2.5, 3.72, 0.1, hex(0x8f2f28), 90);
  if (lod) return;
  m.glow = 160;
  for (let c = 0; c < 4; c++) for (let q = 0; q < 6 - c; q++) tyre(m, 0.95 + c * 0.75, q * 0.2, -7.6, 0.35, true);
  for (let i = 0; i < 5; i++) tyre(m, 1 + i * 0.8, 2.3, -8.0, 0.33, false);
  m.mat(L.PLANKS, [180, 160, 135], 0.8).box(w - 3.4, 0.8, -8.05, w - 0.5, 0.88, -7.2);
  for (const x of [w - 3.3, w - 0.6]) m.box(x - 0.05, 0, -8, x + 0.05, 0.8, -7.3);
  m.mat(L.BOXES, [255, 255, 255], 0.6).face(w - 3.4, 1.3, w - 0.5, 2.6, -8.07, 0, 1, 2, 0);
  m.mat(L.METAL, [96, 90, 84]).box(w - 2.6, 0.88, -7.9, w - 1.9, 1.3, -7.4);
  m.lathe(w - 1.4, 0.88, -7.6, [0.12, 0, 0.14, 0.2, 0.06, 0.3], 9);
  m.mat(L.METAL, [160, 50, 38]).box(0.7, 0, -4.6, 1.2, 0.9, -3.8);
  for (let i = 0; i < 4; i++) m.mat(L.METAL, [110, 30, 24]).box(0.72, 0.1 + i * 0.2, -3.8, 1.18, 0.27 + i * 0.2, -3.785);
  m.cast = 0;
  for (const [x, z, q] of [
    [w / 2 + 2, -2.5, 1],
    [w / 2 + 2.7, -3.1, 0.45],
    [3, -4, 0.85],
    [2.4, -3.2, 0.4],
  ])
    for (const [k, c, y] of [
      [1, 150, 0.004],
      [0.72, 112, 0.008],
      [0.4, 84, 0.012],
    ]) {
      m.mat(L.CONCRETE, [c, c * 0.95, c * 0.88]);
      mound(m, x, y, z, q * k, q * k * 0.75, 0.001, 6, 1, x * 9 + k, 17, 1);
    }
  m.cast = 2;
  /* old oil, soaked into the floor */ barrel(m, w - 0.9, 0, -5.5, r, hex(0x2f5f94));
  barrel(m, w - 0.9, 0, -4.8, r);
  m.mat(L.METAL, [190, 60, 40]).box(w / 2 + 1.2, 0, -5.2, w / 2 + 1.5, 0.14, -4.4);
  for (const x of [w * 0.27, w * 0.73]) {
    bulb(m, x, 2.6, -3.5, 0.75);
    bulb(m, x, 2.85, 0.6, 0.2);
  }
  {
    const q = pt(f, -0.1, 0, 1.3),
      g = T.height(q[0], q[2]) - f[1];
    for (let i = 0; i < 4; i++) tyre(m, -0.1 + i * 0.02, g + i * 0.165, 1.3, 0.35, true);
  }
  m.mat(L.PLAIN, [40, 38, 36]);
  tyre(m, w - 0.2, 0.33, 0.62, 0.33, false);
  m.glow = 0;
  m.f = f;
  item(m, 'tank', ...pt(f, 2, h + 0.2, -6), 0, r);
}
function police(m: MB, o: Misc, T: Town, lod: number) {
  // small booth with a drop bar; blue and white like the real posts
  const B: RGB = hex(0x3a6ea8),
    W: RGB = [236, 234, 226],
    r = rng(0.29);
  m.mat(L.CONCRETE).box(2.2, -0.8, -0.2, 5.6, 0.12, 3);
  m.push().move(2.5, 0.12, 2.7);
  const op: Op[] = [
    { x0: 0.35, x1: 1.5, y0: 1, y1: 2.05, t: 'w', lit: 200 },
    { x0: 1.75, x1: 2.55, y0: 0, y1: 2.1, t: 'd', lit: 0 },
  ];
  const P = { frame: B, win: L.WINALU as number, door: L.DOORMETAL as number, dtint: B, mud: false };
  for (let s = 0; s < 4; s++) {
    const l = s % 2 ? 2.5 : 2.8;
    m.weather(o.y, o.y + 2.7);
    m.mat(L.PLASTER, W);
    const q = s === 0 ? op : s === 2 ? [] : [{ x0: 0.7, x1: 1.8, y0: 1, y1: 2.05, t: 'w' as const, lit: 200 }];
    wallGrid(m, l, 0, 2.6, q, 9, 9, () => 0);
    for (const k of q) {
      m.mat(L.PLASTER, W, 0.9);
      reveal(m, k, 0.12, () => 0);
      m.weather();
      fill(m, k, P, 0.12, lod);
    }
    m.weather();
    m.mat(L.PLAIN, B);
    let x = 0;
    for (const k of [...q.filter((k) => k.t === 'd'), { x0: l, x1: l }]) {
      m.box(x, 0.02, 0, k.x0, 0.8, 0.012, 16);
      x = k.x1;
    }
    m.move(l, 0, 0).ry(Math.PI / 2);
  }
  m.pop();
  m.mat(L.CONCRETE).box(2.2, 2.7, -0.2, 5.6, 2.86, 3.2);
  signBoard(m, 126, 2.9, 2.9, 4.9, 3.4, 3.1, B, 120);
  if (!lod) bulb(m, 5, 2.5, 3.1, 0.2);
  for (let i = 0; i < 3; i++) {
    m.push().move(7.6 + i * 0.95, 0, 2.6);
    for (let y = 0; y < 3; y++)
      for (const z of [-0.2, 0.2]) {
        m.push()
          .move((y & 1) * 0.3 - 0.15, y * 0.27, z)
          .rz(0);
        m.mat(L.SACK, [205, 190, 150], 0.9 + r() * 0.1);
        m.lathe(0, 0, 0, [0.38, 0.02, 0.45, 0.13, 0.38, 0.27, 0, 0.29], lod ? 6 : 10, 1.05, 0.5);
        m.pop();
      }
    m.pop();
  }
  m.mat(L.METAL, [110, 112, 115]).box(11.2, 0, 4.6, 11.45, 1.05, 4.85);
  m.push().move(11.3, 0.95, 4.72).rz(0.95);
  for (let i = 0; i < 9; i++) m.mat(L.PLAIN, i % 2 ? W : [180, 50, 42]).rod(i * 0.5 - 0.5, 0, 0, i * 0.5, 0, 0, 0.04, 7);
  m.mat(L.CONCRETE).box(-0.9, -0.14, -0.14, -0.5, 0.14, 0.14);
  m.pop();
  for (const x of [0.8, 14.6]) {
    m.mat(L.CONCRETE).box(x - 0.6, -0.2, 3.6, x + 0.6, 0.45, 4);
    m.push().move(x, 0.45, 3.8);
    m.box(-0.6, 0, -0.1, 0.6, 0.4, 0.1);
    m.mat(L.PLAIN, B).box(-0.61, 0.12, -0.11, 0.61, 0.26, 0.11);
    m.pop();
  }
  void METALS;
  void TILE;
  void noise3;
}
