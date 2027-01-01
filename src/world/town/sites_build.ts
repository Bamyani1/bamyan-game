/** Shapes of the named places, yards, ruins and walk-in shops. Places come from sites.ts. */
import { cushion, mound, K, L, TILE, hex, noise3, pick, rng, type MB, type RGB } from './mb';
import { fill, item, openSack, reveal, sack, thick, wallGrid, type Op } from './house';
import { barrel, bench, bulb, crate, cup, cylinder, garment, samovar, signBoard, takht, teapot, tyre } from './shop';
import type { Misc, Town } from './layout';
import { hall, lit, pt, type Paint } from './extras';
import { G } from './rooms/atlas';
import { CAL, LAND, pic, rack, rackSide, scale } from './rooms/kit';
import { WINE, bag, clock, curtains, dambura, naan as loaf, pad, pegs, rug, sheet, stove, tea, thermos, toshak } from './rooms/furn';
import { teaRoom } from './rooms/tearoom';
import { openWindow } from './yards/rooms';
import { ironSign, roundRoom } from './hut';
import { STANDS, nameId, stepsOf } from './sites';
import { deck, pier } from './street/deck';
import { foot } from './street/footbridge';
import { station } from './street/station';
import { PLACE_FAR, PLACE_FNS } from './places';
type Fn = (m: MB, o: Misc, T: Town, lod: number) => void;
type Fr = MB['f'];
/** Ground height under a local point, relative to the site. */
const gnd = (f: Fr, T: Town, x: number, z: number) => {
  const q = pt(f, x, 0, z);
  return T.height(q[0], q[2]) - f[1];
};
const keep = (m: MB) => [...m.f] as Fr;
const STEEL: RGB = [176, 180, 182];
/** Four walls, flat roof and openings on the front; used by closed buildings. */
function block(m: MB, o: Misc, w: number, d: number, h: number, layer: number, tint: RGB, ops: Op[], frame: RGB, lod: number, ov = 0.3) {
  const P = { frame, win: L.WINALU as number, door: L.DOORMETAL as number, dtint: frame, mud: false };
  m.push();
  for (let s = 0; s < 4; s++) {
    const l = s % 2 ? d : w,
      q = s === 0 && lod < 2 ? ops : [];
    m.mat(layer, tint).weather(o.y - 0.3, o.y + h);
    wallGrid(m, l, -2, h, q, 9, 9, () => 0);
    for (const k of q) {
      m.mat(layer, tint, 0.9);
      if (!lod) reveal(m, k, 0.12, () => 0);
      m.weather();
      fill(m, k, P, lod ? 0.02 : 0.12, lod);
    }
    m.move(l, 0, 0).ry(Math.PI / 2);
  }
  m.pop();
  m.weather();
  m.mat(L.CONCRETE).box(-ov, h, -d - ov, w + ov, h + 0.25, ov);
}
const shopIn = (m: MB, o: Misc, T: Town, lod: number, layer: number, tint: RGB, inn: RGB, floor: number, sign: string, paint: RGB, P: Paint) => {
  const w = o.a!,
    d = o.b!,
    f = keep(m),
    D = hall(m, o, T, d, 3, layer, tint, [{ x0: 0.5, x1: w - 0.5, y0: 0, y1: 2.6, t: 'o', lit: 0 }], lod, inn, floor, P);
  m.f = [...f] as Fr;
  m.mat(L.STONE)
    .weather(o.y - 0.9, 1e9)
    .box(0, -2, 0, w, 0, 2.05, 1 | 2 | 16);
  for (const [z, y] of stepsOf(-gnd(f, T, w / 2, 2.5))) m.box(w * 0.25, -2, z, w * 0.75, y, z + 0.36, 1 | 2 | 4 | 16);
  m.weather();
  m.glow = 70;
  m.mat(L.CONCRETE, [240, 225, 200]).tq(0, 0, 2.05, w, 0, 2.05, w, 0, -0.4, 0, 0, -0.4);
  m.glow = 0;
  m.mat(L.PLANKS, paint).box(0.35, 2.58, 0, w - 0.35, 2.74, 0.09);
  for (const x of [0.36, w - 0.5]) m.box(x, 0, 0, x + 0.14, 2.58, 0.06);
  signBoard(m, nameId(sign), w / 2 - 1.75, 2.8, w / 2 + 1.75, 3.6, 0.16, paint, 90);
  m.mat(L.CORR, [226, 222, 214]).tq(-0.1, 2.32, 2, w + 0.1, 2.32, 2, w + 0.1, 2.72, 0.1, -0.1, 2.72, 0.1);
  m.mat(L.CORR, [130, 126, 120]).tq(-0.1, 2.7, 0.1, w + 0.1, 2.7, 0.1, w + 0.1, 2.3, 2, -0.1, 2.3, 2);
  m.mat(L.WOOD);
  for (const x of [0.12, w - 0.12]) m.rod(x, 0, 1.9, x, 2.3, 1.9, 0.055, 6);
  m.rod(-0.1, 2.27, 1.9, w + 0.1, 2.27, 1.9, 0.05, 6);
  return D;
};
/** Back half of the bakery: bread rack, flour store, soot, wood and tools. */
function bakeryBack(m: MB, w: number, d: number, r: () => number) {
  const B = -d + 0.4,
    W: RGB = [195, 168, 130];
  m.cast = 1;
  for (const x of [1.95, 3.95]) for (const z of [B + 0.05, B + 0.5]) m.mat(L.WOOD, W).rod(x, 0, z, x, 1.95, z, 0.03, 6);
  for (const [i, y] of [0.35, 0.8, 1.25, 1.7].entries()) {
    m.mat(L.PLANKS, W, 0.9).box(1.9, y, B + 0.02, 4, y + 0.03, B + 0.54);
    m.mat(L.WOOD, W).rod(1.9, y + 0.1, B + 0.54, 4, y + 0.1, B + 0.54, 0.014, 5);
    for (let q = 0; q < 4; q++) {
      const n = i === 2 && q > 1 ? 1 : 2 + ((r() * 4) | 0),
        z = B + 0.26 + (r() - 0.5) * 0.06;
      for (let k = 0; k < n; k++)
        loaf(
          m,
          2.2 + q * 0.5 + (r() - 0.5) * 0.07,
          y + 0.035 + k * 0.026,
          z + (r() - 0.5) * 0.07,
          1.57 + (r() - 0.5) * 0.55,
          0.9 + r() * 0.2,
          (r() - 0.5) * 0.08,
        ); /* laid flat in heaps, no two alike */
    }
  }
  // flour: sacks laid flat, crosswise, not all of them straight
  for (const [k, X] of [4.75, 5.75, 6.75].entries())
    if (X < w - 0.5)
      for (let j = 0; j < [6, 4, 7][k]; j++)
        bag(
          m,
          X + (r() - 0.5) * 0.07,
          j * 0.185,
          B + 0.36 + (r() - 0.5) * 0.06,
          (r() - 0.5) * 0.12,
          r() < 0.3 ? [226, 214, 186] : [240, 235, 222],
          j % 3 !== 1,
        );
  bag(m, 5.3, 0, B + 1.0, 0.5, [236, 230, 214]);
  m.mat(L.METAL, [168, 170, 170]).lathe(1.0, 0.93, -4.1, [0.17, 0, 0.27, 0.14, 0.28, 0.15, 0.25, 0.14, 0.15, 0.02], 14);
  m.mat(L.CLOTH, [232, 226, 210]);
  mound(m, 1.0, 1.0, -4.1, 0.25, 0.25, 0.12, 2.4, 0.3, 6, 12, 3);
  m.mat(L.PLAIN, [90, 130, 170]).lathe(0.85, 0, -2.45, [0.2, 0, 0.27, 0.12, 0.27, 0.62, 0.23, 0.72, 0.2, 0.72, 0.2, 0.6, 0, 0.6], 14);
  for (let i = 0; i < 15; i++)
    m.mat(L.WOOD, [215, 195, 170], 0.75 + r() * 0.3).rod(
      0.6 + (i % 5) * 0.17,
      0.07 + ((i / 5) | 0) * 0.12,
      -5.3 + r() * 0.1,
      0.62 + (i % 5) * 0.17,
      0.08 + ((i / 5) | 0) * 0.12,
      -4.1 + r() * 0.2,
      0.055,
      6,
      0.045,
      true,
    );
  // left wall: a rail with peels, hooks, a sieve and a rolling pin
  const X = 0.44;
  m.mat(L.PLANKS, W, 0.8).box(X - 0.03, 1.92, -4.9, X + 0.02, 2, -1.4);
  for (const [i, z] of [-4.7, -4.35].entries()) {
    m.mat(L.WOOD, W).rod(X + 0.06, 0.95 + i * 0.1, z, X + 0.05, 2.1, z, 0.014, 5);
    m.push().move(X + 0.05, 2.1, z);
    m.box(-0.012, 0, -0.11, 0.012, 0.36, 0.11);
    m.pop();
  }
  for (const z of [-3.95, -3.75]) {
    m.mat(L.METAL, [96, 92, 88]).rod(X + 0.05, 1.05, z, X + 0.05, 1.95, z, 0.008, 4);
    m.rod(X + 0.05, 1.05, z, X + 0.05, 1.09, z + 0.07, 0.008, 4);
  }
  m.push()
    .move(X + 0.02, 1.62, -3.25)
    .rz(-1.5708);
  m.mat(L.WOOD, [220, 190, 150]).lathe(0, 0, 0, [0.21, 0, 0.21, 0.09, 0.195, 0.09, 0.195, 0.02, 0, 0.02], 18);
  m.pop();
  m.mat(L.WOOD, [215, 180, 135]).rod(X + 0.07, 1.4, -2.72, X + 0.07, 1.82, -2.72, 0.03, 7, 0.03, true);
  m.mat(L.CLOTH, [214, 206, 188]).box(X + 0.01, 1.2, -2.45, X + 0.05, 1.92, -2.05);
  m.mat(L.CLOTH, [120, 140, 156]).box(X + 0.01, 1.32, -1.95, X + 0.05, 1.92, -1.68);
  m.cast = 1;
}
const bakery: Fn = (m, o, T, lod) => {
  // the oven itself belongs to the activity, its place stays empty
  const w = o.a!,
    d = o.b!,
    r = rng(0.44);
  const D = shopIn(m, o, T, lod, L.MUD, [255, 246, 230], [214, 196, 168], L.MUD, 'BAKERY', hex(0x4f8a9a), {
    dado: [206, 188, 156],
    up: [222, 212, 190],
    line: 1.1,
    weak: 0.8,
    soot: [w / 2, 1.7],
  });
  if (lod) return;
  lit(m, D, () => {
    m.cast = 1;
    m.mat(L.PLANKS, [205, 180, 145], 0.9).box(0.45, 0.84, -d + 0.45, 1.45, 0.92, -3);
    for (const z of [-d + 0.6, -3.2]) for (const x of [0.55, 1.35]) m.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.84, z + 0.04);
    m.mat(L.SACK, [240, 236, 224]).box(0.5, 0.92, -5.4, 1.4, 0.935, -3.1);
    for (let i = 0; i < 12; i++) m.mat(L.PLAIN, [236, 220, 188]).heap(0.7 + (i % 3) * 0.25, 0.93, -5.1 + ((i / 3) | 0) * 0.27, 0.09, 0.09, 0.08, 8);
    for (let i = 0; i < 6; i++) sack(m, w - 0.75 - (i > 3 ? 0.05 : 0), i > 3 ? 0.62 : 0, -4.4 - (i % 4) * 0.52, r, false, [244, 240, 228]);
    for (const y of [1.25, 1.65, 2.05]) {
      m.mat(L.PLANKS, [190, 165, 130], 0.8).box(w - 0.75, y, -3.9, w - 0.41, y + 0.03, -1);
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2 + ((i * 7) % 4); k++) loaf(m, w - 0.58, y + 0.032 + k * 0.022, -3.65 + i * 0.47, 0.1 + r() * 0.2, 0.86);
    }
    m.mat(L.PLANKS, [215, 190, 150]).box(0.5, 0.95, -0.75, 1.9, 1, -0.1);
    for (const x of [0.6, 1.8]) m.box(x - 0.03, 0, -0.7, x + 0.03, 0.95, -0.15);
    m.swap([[K.BREAD, 1.2, 1, -0.42, 0, 1, 1, 1]], () => {
      for (let i = 0; i < 5; i++)
        m.mat(L.BREAD).box(0.75 + (i % 2) * 0.45, 1 + ((i / 2) | 0) * 0.05, -0.68, 1.15 + (i % 2) * 0.45, 1.05 + ((i / 2) | 0) * 0.05, -0.16);
    });
    // lattice at the front where the long loaves are shown to the street, clock and calendar, sieve and scales, flour trodden into the floor
    m.push().move(0.52, 0, -1.55).ry(0.0);
    m.mat(L.WOOD, [160, 134, 104]);
    for (const x of [0, 1.35]) {
      m.rod(x, 0, 0.1, x, 1.72, -0.5, 0.024, 6);
      m.rod(x, 0, -0.62, x, 1.7, -0.5, 0.024, 6);
    }
    m.mat(L.METAL, [120, 116, 110]);
    for (let y = 0.5; y < 1.7; y += 0.1) m.rod(0, y, 0.1 - y * 0.349, 1.35, y, 0.1 - y * 0.349, 0.006, 4);
    for (let x = 0.09; x < 1.35; x += 0.13) m.rod(x, 0.5, -0.075, x, 1.68, -0.486, 0.004, 4);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const y = 0.72 + j * 0.38;
        if ((i + j * 3) % 7 !== 5) loaf(m, 0.2 + i * 0.32, y, 0.125 - y * 0.349, (r() - 0.5) * 0.14, 0.9, 1.22);
      }
    m.pop();
    m.push()
      .move(0.42, 0, -0.6)
      .ry(Math.PI / 2);
    clock(m, 0.25, 2.25);
    pic(m, G.PAPERS, 0.65, 1.95, 1.02, 2.45, 0.012, ...CAL);
    m.pop();
    m.mat(L.METAL, [186, 188, 186]).lathe(1.0, 0.93, -3.45, [0.13, 0, 0.21, 0.1, 0.22, 0.105, 0.2, 0.1, 0.12, 0.015, 0, 0.015], 18);
    scale(m, 1.55, 1.0, -0.42);
    bakeryBack(m, w, d, r);
    bulb(m, 2.2, 2.35, -2.2, 0.5);
    bulb(m, w - 2.2, 2.35, -4, 0.5);
  });
  m.cast = 2;
};
const grocer: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    r = rng(0.61);
  const D = shopIn(m, o, T, lod, L.PLASTER, hex(0xdfe0d0), [214, 220, 205], L.CONCRETE, 'GENERAL STORE', hex(0x2f7a58), {
    dado: [150, 176, 160],
    up: [218, 220, 206],
    line: 1.2,
    weak: 0.8,
  });
  if (lod) return;
  lit(m, D, () => {
    m.cast = 0;
    rack(m, 0.45, w / 2 - 0.05, 0.12, 2.24, -d + 0.42, G.DRY, 0.95, r, 0.3);
    rack(m, w / 2 + 0.05, w - 0.45, 0.12, 2.24, -d + 0.42, G.TINS, 0.95, r, 0.3);
    rackSide(m, 0.42, -d + 0.8, -1.3, 0.62, 2.24, 1, G.BOTTLES, 0.95, r, 0.28);
    rackSide(m, w - 0.42, -d + 0.8, -1.3, 0.62, 2.24, -1, G.CHINA, 0.95, r, 0.28);
    for (let z = -d + 1.2; z < -1.6; z += 0.62) {
      sack(m, 0.74, 0, z, r, false, z % 1 < -0.5 ? [240, 214, 170] : [236, 230, 216]);
      openSack(m, w - 0.76, 0, z, r, [L.NUTS, L.POTATO, L.APRICOT][Math.abs((z * 3) | 0) % 3], undefined, 0.55);
    }
    // his counter with scales, sweets in jars and a ledger; tins of oil and cartons before it
    {
      const c = w / 2;
      m.cast = 1;
      m.mat(L.PLANKS, [120, 146, 138]).box(c - 1.5, 0, -3.75, c + 0.6, 0.92, -3.25, 63);
      m.mat(L.PLANKS, [196, 170, 134]).box(c - 1.55, 0.92, -3.8, c + 0.65, 0.96, -3.18, 63);
      scale(m, c - 0.05, 0.96, -3.5);
      for (let i = 0; i < 4; i++) {
        const x = c - 1.4 + i * 0.2,
          q = (
            [
              [190, 90, 60],
              [206, 176, 90],
              [110, 150, 90],
              [220, 214, 200],
            ] as RGB[]
          )[i];
        m.mat(L.PLAIN, q).lathe(x, 0.96, -3.4, [0.07, 0, 0.078, 0.02, 0.078, 0.17, 0.06, 0.2], 14);
        m.mat(L.PLAIN, [150, 52, 44]).lathe(x, 1.155, -3.4, [0.064, 0, 0.064, 0.03, 0, 0.032], 14);
      }
      m.mat(L.PLAIN, [60, 66, 96]).box(c - 0.55, 0.96, -3.55, c - 0.33, 0.975, -3.27, 63);
      for (let i = 0; i < 5; i++) {
        m.mat(L.METAL, i % 2 ? [206, 166, 60] : [190, 150, 50]).box(
          c + 0.85 + (i % 3) * 0.27,
          i > 2 ? 0.36 : 0,
          -3.7,
          c + 1.09 + (i % 3) * 0.27,
          (i > 2 ? 0.36 : 0) + 0.35,
          -3.46,
          63,
        );
      }
      m.mat(L.BOXES).ubox(c - 1.5, 0, -3.1, c - 1.0, 0.36, -2.75, 63);
      m.ubox(c - 0.95, 0, -3.12, c - 0.5, 0.3, -2.8, 63);
      m.cast = 0;
    }
    // strings of small bags, brooms and a lamp hang from the poles; clock on the back wall
    for (const [x, z] of [
      [1.6, -1.1],
      [2.1, -0.95],
      [w - 2, -1.0],
      [w - 1.5, -1.15],
    ]) {
      m.mat(L.PLAIN, [60, 56, 52]).rod(x, 2.93, z, x, 1.75, z, 0.003, 3);
      for (let i = 0; i < 6; i++)
        (pic(
          m
            .push()
            .move(x, 0, z)
            .ry((i % 2) * 0.5 - 0.2),
          G.SMALL,
          -0.09,
          1.78 + i * 0.17,
          0.09,
          1.94 + i * 0.17,
          0.004,
          0.1 + i * 0.12,
          0.1,
          0.22 + i * 0.12,
          0.3,
        ),
          m.pop());
    }
    m.push().move(0, 0, -d + 0.4);
    clock(m, w / 2, 2.55);
    m.pop();
    m.cast = 1;
    const Q = [L.NUTS, L.APRICOT, L.NUTS, L.POTATO];
    for (let i = 0; i < 4; i++) openSack(m, 0.55 + i * 0.6, 0, 1, r, Q[i], undefined, 0.55);
    for (let i = 0; i < 3; i++) crate(m, w - 2 + i * 0.62, 0, 1.1, 0.56, 0.42, 0.3, [L.REDFRUIT, L.POTATO, L.APRICOT][i]);
    for (let i = 0; i < 4; i++) sack(m, w - 0.9 - (i % 2) * 0.55, 0, -0.8 + ((i / 2) | 0) * 0.5 - 0.4, r);
    bulb(m, w / 2, 2.35, -1.6, 0.5);
    bulb(m, w / 2, 2.35, -4.4, 0.5);
  });
  m.cast = 2;
};
/** Tin chest for clothes and bedding, painted, with bright bands, a hasp and two handles. x is its middle, z its back edge towards the wall. */
const trunk = (m: MB, w: number, h: number, d: number, c: RGB) => {
  const B: RGB = [186, 184, 172];
  m.mat(L.METAL, c).box(-w / 2, 0, -d / 2, w / 2, h * 0.76, d / 2, 63);
  m.box(-w / 2 - 0.008, h * 0.77, -d / 2 - 0.008, w / 2 + 0.008, h, d / 2 + 0.008, 63);
  m.mat(L.METAL, B);
  for (const x of [-w / 2 + 0.02, -w / 6, w / 6 - 0.03, w / 2 - 0.05]) {
    m.box(x, 0.002, d / 2, x + 0.03, h * 0.98, d / 2 + 0.012, 63);
    m.box(x, h, -d / 2, x + 0.03, h + 0.004, d / 2 + 0.01, 63);
  }
  m.box(-0.035, h * 0.6, d / 2 + 0.008, 0.035, h * 0.86, d / 2 + 0.022, 63);
  for (const s of [-1, 1]) m.rod((s * w) / 2 + s * 0.02, h * 0.48, -0.07, (s * w) / 2 + s * 0.02, h * 0.48, 0.07, 0.008, 5);
  m.mat(L.PLAIN, [206, 168, 66]);
  for (const s of [-1, 1]) {
    const x = s * w * 0.33,
      y = h * 0.4;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.0472;
      m.push()
        .move(x + Math.cos(a) * 0.034, y + Math.sin(a) * 0.034, d / 2 + 0.002)
        .rx(Math.PI / 2);
      m.lathe(0, 0, 0, [0.017, 0, 0, 0.002], 6);
      m.pop();
    }
  }
};
const tinsmith: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    r = rng(0.27),
    TIN: RGB = [150, 156, 160];
  const D = shopIn(m, o, T, lod, L.BRICKMUD, [255, 246, 232], [180, 164, 142], L.ROOF, 'TINSMITH', hex(0x7c4a2e), {
    dado: [176, 158, 132],
    up: [190, 176, 152],
    line: 1.1,
    weak: 0.8,
  });
  if (lod) return;
  lit(m, D, () => {
    m.cast = 1;
    const c = w / 2;
    // cushion, two stakes in a log, mallets and a box of tools
    m.mat(L.KILIM, [255, 235, 220]);
    pad(m, c - 0.38, 0, -2.3, c + 0.38, 0.22, -1.65, 0.07, 0.03);
    m.mat(L.WOOD, [170, 140, 110]).lathe(c, 0, -1.35, [0.25, 0, 0.225, 0.05, 0.215, 0.33, 0.2, 0.36], 16);
    m.mat(L.PLANKS, [196, 166, 128]).lathe(c, 0.355, -1.35, [0.205, 0, 0, 0.006], 16);
    m.mat(L.METAL, [92, 92, 96]).rod(c, 0.3, -1.35, c, 0.72, -1.35, 0.03, 6);
    m.box(c - 0.14, 0.7, -1.4, c + 0.12, 0.77, -1.3, 63);
    /* horn and heel of the anvil */ m.push()
      .move(c + 0.12, 0.735, -1.35)
      .rz(-Math.PI / 2);
    m.lathe(0, 0, 0, [0.036, 0, 0.03, 0.08, 0.008, 0.19, 0, 0.195], 12);
    m.pop();
    m.box(c - 0.2, 0.73, -1.385, c - 0.14, 0.77, -1.315, 63);
    m.rod(c + 0.42, 0, -1.55, c + 0.42, 0.55, -1.55, 0.035, 6);
    m.heap(c + 0.42, 0.54, -1.55, 0.09, 0.09, 0.07, 8);
    m.mat(L.PLANKS, [170, 145, 110]).box(c - 1.15, 0, -1.75, c - 0.6, 0.04, -1.35, 63);
    for (const [a, b, e, g] of [
      [c - 1.15, -1.75, c - 0.6, -1.73],
      [c - 1.15, -1.37, c - 0.6, -1.35],
      [c - 1.15, -1.75, c - 1.13, -1.35],
      [c - 0.62, -1.75, c - 0.6, -1.35],
    ])
      m.box(a, 0, b, e, 0.2, g, 63);
    for (let i = 0; i < 7; i++)
      m.mat(i % 2 ? L.WOOD : L.METAL, i % 2 ? undefined : [120, 120, 124]).rod(
        c - 1.08 + i * 0.07,
        0.06 + (i % 2) * 0.03,
        -1.7 + (i % 3) * 0.03,
        c - 1.04 + i * 0.066,
        0.21 + (i % 3) * 0.02,
        -1.4,
        0.013,
        7,
      );
    for (const [x, z, a] of [
      [0.7, -1.2, 0.4],
      [-0.45, -1.1, 1.2],
    ]) {
      m.push()
        .move(c + x, 0.06, z)
        .ry(a);
      m.mat(L.WOOD).rod(0, 0, 0, 0.3, 0, 0, 0.016, 5);
      m.rod(-0.04, 0, -0.09, -0.04, 0, 0.09, 0.05, 8, 0.05, true);
      m.pop();
    }
    // stovepipes, heaters, boxes and buckets
    for (let i = 0; i < 9; i++) {
      const y = 0.1 + (i > 4 ? 0.19 : 0);
      m.mat(L.METAL, TIN, 0.85 + r() * 0.15)
        .push()
        .move(0.55 + (i % 5) * 0.16, y, -d + 0.5)
        .rx(1.5708);
      m.lathe(0, 0, 0, [0.085, 0, 0.085, 3.4, 0.075, 3.4, 0.07, 3.1], 9);
      m.mat(L.PLAIN, [30, 28, 26]).lathe(0, 3.2, 0, [0.08, 0, 0, 0.001], 9);
      m.pop();
    }
    for (let i = 0; i < 4; i++) {
      const z = -2.9 - i * 0.92,
        x = w - 0.8;
      m.mat(L.METAL, TIN, 0.8 + r() * 0.2).lathe(x, 0, z, [0.27, 0, 0.29, 0.05, 0.29, 0.62, 0.25, 0.7, 0.1, 0.72, 0.09, 0.95], 13);
      m.mat(L.METAL, [110, 108, 106]).box(x - 0.4, 0.14, z - 0.1, x - 0.28, 0.36, z + 0.1);
      m.mat(L.METAL, TIN, 0.9).lathe(x, 0.96, z, [0.2, 0, 0.25, 0.4, 0.23, 0.4, 0.2, 0.05], 11);
    }
    m.mat(L.PLANKS, [175, 150, 120], 0.8).box(1.4, 1.55, -d + 0.42, w - 1.3, 1.6, -d + 0.85);
    for (let i = 0; i < 6; i++)
      (m
        .mat(L.METAL, TIN, 0.75 + r() * 0.25)
        .push()
        .move(1.7 + i * 0.52, 1.6, -d + 0.63)
        .ry(i * 2.3)
        .lathe(0, 0, 0, i % 2 ? [0.14, 0, 0.19, 0.3, 0.17, 0.3, 0.13, 0.03] : [0.17, 0, 0.17, 0.24, 0.05, 0.34, 0.05, 0.4], 16),
        m.pop());
    for (let i = 0; i < 7; i++)
      m.mat(L.METAL, [92 + (i % 3) * 12, 97 + (i % 3) * 12, 102 + (i % 3) * 12]).box(
        1.65 + r() * 0.1,
        0.1 + i * 0.014,
        -d + 0.55 + r() * 0.06,
        3.5 + r() * 0.12,
        0.11 + i * 0.014,
        -d + 1.4 + r() * 0.08,
      );
    m.mat(L.WOOD);
    for (const x of [1.95, 3.1]) m.box(x, 0, -d + 0.55, x + 0.09, 0.1, -d + 1.4);
    for (let i = 0; i < 3; i++) {
      m.push()
        .move(w - 1.55 + i * 0.13, 0.01, -d + 0.62 + i * 0.07)
        .rx(-0.2)
        .rz(0.05 * (i - 1));
      m.mat(L.METAL, [88 + i * 12, 93 + i * 12, 98 + i * 12]).box(-0.32, 0, 0, 0.32, 1.25 - i * 0.18, 0.006);
      m.pop();
    }
    for (const [x, z, h] of [
      [2, 0.85, 0.72],
      [2.42, 0.95, 0.55],
    ]) {
      m.push().move(x, 0.21, -d + z);
      m.mat(L.METAL, TIN, 0.9).lathe(0, 0, 0, [0.13, 0, 0.13, h, 0.115, h, 0.115, 0.05], 12);
      m.lathe(0, h - 0.02, 0, [0.075, 0, 0.075, 0.03, 0.06, 0.03, 0.06, -0.3], 10);
      m.mat(L.WOOD).rod(-0.135, h * 0.5, 0, 0.135, h * 0.5, 0, 0.008, 4);
      m.pop();
    }
    // painted chests with tin bands, stacked by size; elbows and lids on nails; tools over a bench; offcuts on the floor
    for (const [i, C] of (
      [
        [46, 92, 72],
        [120, 40, 38],
        [44, 70, 112],
      ] as RGB[]
    ).entries()) {
      const s = 1 - i * 0.14,
        y = [0, 0.43, 0.8][i];
      m.push()
        .move(3.95 + i * 0.03, y, -d + 0.86)
        .ry(0.05 * (i - 1));
      trunk(m, 0.98 * s, 0.42 * s, 0.56 * s, C);
      m.pop();
    }
    m.push()
      .move(5.0, 0, -d + 0.8)
      .ry(-0.12);
    trunk(m, 0.72, 0.36, 0.5, [122, 90, 40]);
    m.pop();
    m.push()
      .move(0.42, 0, -1.2)
      .ry(Math.PI / 2);
    m.mat(L.PLANKS, [150, 126, 98]).box(0.05, 1.3, 0, 2.3, 1.42, 0.03, 63);
    for (let i = 0; i < 9; i++) {
      const x = 0.18 + i * 0.24,
        h = 0.24 + r() * 0.14;
      m.mat(L.METAL, [96, 96, 98]);
      if (i % 3 === 0) {
        m.rod(x, 1.36, 0.05, x - 0.03, 1.36 - h, 0.05, 0.008, 5);
        m.rod(x + 0.02, 1.36, 0.05, x + 0.05, 1.36 - h, 0.05, 0.008, 5);
        m.mat(L.WOOD, [150, 60, 40]).rod(x - 0.03, 1.36 - h, 0.05, x - 0.045, 1.26 - h, 0.05, 0.013, 6);
        m.rod(x + 0.05, 1.36 - h, 0.05, x + 0.065, 1.26 - h, 0.05, 0.013, 6);
      } else if (i % 3 === 1) {
        m.rod(x - 0.06, 1.38, 0.06, x + 0.06, 1.38, 0.06, 0.022, 8, 0.018, true);
        m.mat(L.WOOD, [190, 150, 100]).rod(x, 1.37, 0.06, x, 1.37 - h, 0.06, 0.013, 6);
      } else m.box(x - 0.02, 1.38 - h, 0.045, x + 0.02, 1.4, 0.05, 63);
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.35 + i * 0.44,
        y = 1.95 + (i % 2) * 0.18;
      m.mat(L.METAL, TIN, 0.9);
      m.rod(x, y, 0.09, x, y + 0.2, 0.09, 0.075, 12);
      m.rod(x, y + 0.02, 0.09, x + 0.17, y - 0.12, 0.09, 0.075, 12);
    }
    m.pop();
    for (let i = 0; i < 14; i++) {
      m.mat(L.METAL, TIN, 0.7 + r() * 0.4)
        .push()
        .move(c - 1.3 + r() * 2.6, 0.006, -3.2 + r() * 2.4)
        .ry(r() * 6);
      const a = 0.05 + r() * 0.09;
      m.t(m.v(-a, 0, 0, 0, 1, 0, 0, 0), m.v(a * 0.3, 0.01, a * 0.6, 0, 1, 0, 0.1, 0.1), m.v(a, 0, 0, 0, 1, 0, 0.1, 0));
      m.pop();
    }
    m.cast = 0;
    for (let i = 0; i < 6; i++) {
      const x = 0.8 + i * ((w - 1.6) / 5),
        y = 1.75 + (i % 2) * 0.15;
      m.mat(L.WOOD).rod(x, 2.6, 0.5, x, y + 0.42, 0.5, 0.006, 3);
      m.mat(L.METAL, TIN, 0.85 + r() * 0.15).lathe(
        x,
        y,
        0.5,
        i % 3 ? [0.1, 0, 0.15, 0.24, 0.135, 0.24, 0.095, 0.02] : [0.09, 0, 0.13, 0.06, 0.13, 0.28, 0.04, 0.38],
        10,
      );
    }
    bulb(m, c, 2.3, -2.6, 0.5);
    bulb(m, c + 1, 2.3, -4.6, 0.5);
  });
  m.cast = 2;
};
const bolani: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    d = o.b!;
  m.mat(L.STONE).box(0, -2, -d, w, 0, 1.6, 1 | 2 | 4 | 16);
  m.mat(L.BRICKMUD, [255, 248, 236])
    .weather(o.y, o.y + 2.9)
    .box(0, 0, -d, w, 2.9, -d + 0.3);
  m.weather();
  if (lod > 1) return;
  m.mat(L.WOOD);
  for (const x of [0.12, w - 0.12]) {
    m.rod(x, 0, 1.38, x, 2.5, 1.38, 0.06, 6);
  }
  m.rod(-0.2, 2.5, 1.38, w + 0.2, 2.5, 1.38, 0.05, 6);
  for (let x = 0.3; x < w; x += 0.8) m.rod(x, 2.9, -d + 0.2, x, 2.5, 1.6, 0.03, 5);
  const n = lod ? 1 : 7;
  for (let i = 0; i < n; i++) {
    const a = (w * i) / n,
      b = (w * (i + 1)) / n;
    for (const s of [1, -1]) {
      m.mat(L.CLOTH, i % 2 || lod ? [196, 70, 52] : [232, 224, 204], s > 0 ? 1 : 0.62);
      s > 0 ? m.tq(a, 2.5, 1.7, b, 2.5, 1.7, b, 2.94, -d + 0.1, a, 2.94, -d + 0.1) : m.tq(a, 2.92, -d + 0.1, b, 2.92, -d + 0.1, b, 2.48, 1.7, a, 2.48, 1.7);
    }
    m.slack = (_x, y) => (y < 2.4 ? 0.45 : 0);
    m.mat(L.CLOTH, i % 2 ? [196, 70, 52] : [232, 224, 204]).tq(a, 2.28, 1.71, b, 2.28, 1.71, b, 2.5, 1.7, a, 2.5, 1.7);
    m.slack = null;
  }
  signBoard(m, nameId('BOLANI'), w / 2 - 1.4, 1.75, w / 2 + 1.4, 2.4, -d + 0.36, hex(0x8f2f28), 90);
  if (lod) return;
  m.glow = 90;
  m.cast = 1;
  bench(m, 0.2, 0.9, 1.3, rng(0.2));
  cylinder(m, w - 0.4, 0, -d + 0.6, [60, 110, 160]);
  sack(m, 0.5, 0, -d + 0.7, rng(0.5), false, [244, 240, 228]);
  crate(m, 0.6, 0, -d + 1.4, 0.52, 0.42, 0.3, L.POTATO);
  m.glow = 0;
  bulb(m, w / 2, 2.2, -0.6, 0.35);
  m.cast = 2;
};
const teahouse2: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    h = 3.1,
    r = rng(0.73),
    f = keep(m),
    B: RGB = [96, 142, 104];
  const D = hall(
    m,
    o,
    T,
    d,
    h,
    L.MUD,
    [255, 246, 228],
    [
      { x0: 0.8, x1: 4.6, y0: 0.6, y1: 2.5, t: 'o', lit: 0 },
      { x0: w / 2 - 1.2, x1: w / 2 + 1.2, y0: 0, y1: 2.6, t: 'o', lit: 0 },
      { x0: w - 4.6, x1: w - 0.8, y0: 0.6, y1: 2.5, t: 'o', lit: 0 },
    ],
    lod,
    [206, 214, 190],
    L.CONCRETE,
    { dado: [120, 158, 150], up: [222, 216, 196], line: 1.35, weak: 0.75 },
  );
  m.f = [...f] as Fr;
  m.mat(L.STONE).box(0, -2, 0, w, -0.001, 3, 1 | 2 | 16);
  m.glow = 90;
  m.mat(L.CONCRETE, [235, 222, 200]).tq(0, 0, 3, w, 0, 3, w, 0, -0.4, 0, 0, -0.4);
  m.glow = 0;
  m.mat(L.STONE).box(w / 2 - 1.4, -1.2, 3, w / 2 + 1.4, -0.18, 3.5);
  if (lod > 1) return;
  m.mat(L.PLANKS, B);
  for (const x of [0.3, w / 4 + 0.7, (3 * w) / 4 - 0.7, w - 0.3]) {
    m.box(x - 0.08, 0, 2.6, x + 0.08, 2.6, 2.76);
    m.box(x - 0.35, 2.45, 2.64, x + 0.35, 2.6, 2.72);
  }
  m.box(-0.1, 2.6, 2.58, w + 0.1, 2.75, 2.78);
  m.mat(L.STRAW, [205, 185, 150]).box(-0.2, 2.75, 0, w + 0.2, 2.82, 3, 59);
  m.mat(L.ROOF).box(-0.25, 2.82, 0, w + 0.25, 2.98, 3.08);
  signBoard(m, nameId('TEA HOUSE'), w / 2 - 2, 3, w / 2 + 2, 3.92, 2.9, B, 100);
  if (lod) return;
  m.cast = 1;
  bench(m, 0.8, 1.1, 2.4, r);
  bench(m, w - 3.2, 1.1, 2.4, r);
  for (const x of [0.8, w - 4.6]) openWindow(m, { x0: x, x1: x + 3.8, y0: 0.6, y1: 2.5, t: 'o', lit: 0 }, B, -0.3);
  lit(m, D, () => {
    teaRoom(m, w, d, h, r, { pipe: 3.2, deep: 2.8, high: 0.42, hz: [-2, -3.4] });
    {
      const q = rng(0.37);
      for (const x of [2.2, w / 2 - 0.4, w - 5.2]) {
        m.mat(L.WOOD, [150, 120, 84]).box(x - 0.03, 1.77, -d + 0.4, x + 0.65, 2.29, -d + 0.42, 63);
        pic(m, G.PAPERS, x, 1.8, x + 0.62, 2.26, -d + 0.424, ...(q() < 0.6 ? LAND : CAL));
      }
    }
    for (const [x, z] of [
      [3, -3],
      [w / 2, -4],
      [w - 3, -5],
    ])
      bulb(m, x, 2.4, z, 0.5);
  });
  m.f = [...f] as Fr;
  item(m, 'pipe', ...pt(f, 2.4, h + 0.2, -d + 1), 0, r);
  m.f = [...f] as Fr;
  item(m, 'tank', ...pt(f, w - 2, h + 0.2, -d + 2), 0, r);
  m.cast = 2;
};
const guest: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    h = 2.75,
    r = rng(0.52),
    f = keep(m),
    B = hex(0x3f7fae);
  const W: Op = { x0: 1, x1: 2.7, y0: 0.7, y1: 2, t: 'w', lit: 0 },
    W2: Op = { x0: 6.3, x1: 8, y0: 0.7, y1: 2, t: 'w', lit: 0 };
  const D = hall(
    m,
    o,
    T,
    d,
    h,
    L.MUD,
    [255, 243, 224],
    [
      { ...W, t: 'o' },
      { x0: 4, x1: 5.2, y0: 0, y1: 2.05, t: 'o', lit: 0 },
      { ...W2, t: 'o' },
    ],
    lod,
    [226, 228, 214],
    L.CARPET,
    { dado: [134, 170, 184], up: [228, 222, 206], line: 1.05 },
  );
  m.f = [...f] as Fr;
  if (lod > 1) return;
  for (const q of [W, W2]) {
    m.mat(L.PLAIN, B, 0.95);
    const c = (q.x0 + q.x1) / 2;
    for (const x of [q.x0, c - 0.03, q.x1 - 0.06]) m.box(x, q.y0, -0.24, x + 0.06, q.y1, -0.18);
    for (const y of [q.y0, 1.55, q.y1 - 0.06]) m.box(q.x0, y, -0.24, q.x1, y + 0.06, -0.18);
    m.mat(L.PLANKS, [190, 165, 130]).box(q.x0 - 0.2, q.y1, -0.1, q.x1 + 0.2, q.y1 + 0.13, 0.04);
  }
  m.mat(L.DOORWOOD, B).push().move(4, 0, -0.05).ry(1.75).ubox(0, 0.02, -0.03, 1.15, 2, 0.03, 63);
  m.pop();
  m.mat(L.STONE).box(3.7, -1, 0, 5.5, -0.02, 0.9);
  m.mat(L.PLANKS, [190, 165, 130]).box(3.8, 2.05, -0.1, 5.4, 2.18, 0.05);
  if (lod) return;
  m.cast = 1;
  lit(m, D, () => {
    // mattresses at the back and on the left, rugs over mats, tea on its cloth, a stove
    m.mat(L.STRAW, [188, 172, 142]);
    sheet(m, 0.42, -d + 0.42, w - 0.42, -0.42, 0.009);
    m.mat(L.STRIPE, [214, 196, 188]);
    sheet(m, 1.2, -d + 1.25, w - 1.4, -0.6, 0.014);
    rug(m, L.CARPET, [255, 246, 240], 3.4, 0.02, -d + 2.25, 3, 2, 0.02);
    m.push().move(0.42, 0, -d + 0.41);
    toshak(m, 0.03, w - 0.87, WINE[0], r);
    m.pop();
    m.push()
      .move(0.41, 0, -1.2)
      .ry(Math.PI / 2);
    toshak(m, 0, d - 1.2 - 1.32, WINE[1], r);
    m.pop();
    tea(m, 3.4, -d + 2.25, r, 0.032, 0.05);
    thermos(m, 2.25, 0.024, -d + 2.7, 1);
    stove(m, 6.2, -2.6, h, -d + 0.4, r);
    for (const q of [W, W2]) {
      m.push().move(0, 0, -0.4).ry(Math.PI);
      curtains(m, -q.x1, -q.x0, q.y0 - 0.2, q.y1 + 0.13, [190, 158, 100], L.QUILT, r);
      m.pop();
    }
    m.push()
      .move(w - 0.4, 0, -4.4)
      .ry(-Math.PI / 2);
    pegs(m, -0.95, 3, r);
    m.pop();
    m.push().move(0, 0, -d + 0.4);
    clock(m, 7.2, 1.9);
    m.pop();
    m.mat(L.PLANKS, [70, 110, 130]).box(w - 1.3, 0, -3.6, w - 0.45, 0.6, -2.3);
    m.mat(L.METAL, [200, 170, 80]).box(w - 1.31, 0.25, -3, w - 1.295, 0.35, -2.85);
    for (let i = 0; i < 5; i++)
      m.mat(L.CLOTH, [0x8a2f34, 0x2f5f90, 0xd9a23c, 0x3f7f62, 0xc9c0a8].map(hex)[i]).box(w - 1.25, 0.6 + i * 0.13, -3.5, w - 0.5, 0.72 + i * 0.13, -2.4);
    m.mat(L.CARPET, [240, 235, 255], 0.8).face(3.4, 1, 5.8, 2.3, -d + 0.42);
    dambura(m, w - 0.75, 0.02, -d + 0.5, 0.3);
    bulb(m, w / 2, 2.15, -3, 0.5);
  });
  m.f = [...f] as Fr;
  for (const [k, x, z] of [
    ['apricot', 6.5, -2],
    ['fodder', 2.2, -4.2],
    ['dish', 7.6, -5],
    ['pipe', 6.2, -2.8],
  ] as [string, number, number][]) {
    item(m, k, ...pt(f, x, h + 0.2, z), 0, r);
    m.f = [...f] as Fr;
  }
  m.cast = 2;
};
// ---- trading yards ----
/** Roof of the covered market: posts and trusses down the aisle, iron sheets with some clear ones, stepped with the ground. */
const market: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    f = keep(m),
    n = Math.floor((w - 2) / 6.2),
    sw = (w - 2) / n,
    zc = -d / 2,
    za = -2.9,
    zb = -d + 2.9;
  for (let i = 0; i < n; i++) {
    const x0 = 1 + i * sw - 0.12,
      x1 = 1 + (i + 1) * sw + 0.12,
      g0 = Math.max(gnd(f, T, x0, zc), gnd(f, T, x1, zc), gnd(f, T, x0, -3), gnd(f, T, x1, -d + 3)),
      e = g0 + 3.75 + (i % 2) * 0.1,
      p = e + 0.95,
      c: RGB = i % 3 === 1 ? [205, 200, 192] : [226, 224, 218];
    for (const [z, s] of [
      [za, 1],
      [zb, -1],
    ] as number[][]) {
      const k = lod ? 1 : 6;
      for (let q = 0; q < k; q++) {
        const a = x0 + ((x1 - x0) * q) / k,
          b = x0 + ((x1 - x0) * (q + 1)) / k,
          clearS = !lod && (q + i) % 6 === 2;
        m.mat(clearS ? L.PLAIN : L.CORR, clearS ? [226, 232, 214] : c);
        s > 0 ? m.tq(a, e, z, b, e, z, b, p, zc, a, p, zc) : m.tq(b, e, z, a, e, z, a, p, zc, b, p, zc);
        m.glow = clearS ? 170 : 45;
        m.mat(clearS ? L.PLAIN : L.CORR, clearS ? [236, 240, 222] : [150, 146, 140]);
        s > 0 ? m.tq(a, p - 0.02, zc, b, p - 0.02, zc, b, e - 0.02, z, a, e - 0.02, z) : m.tq(b, p - 0.02, zc, a, p - 0.02, zc, a, e - 0.02, z, b, e - 0.02, z);
        m.glow = 0;
      }
    }
    if (lod > 1) continue;
    m.mat(L.WOOD, [235, 215, 185]);
    m.glow = 40;
    for (const x of i === n - 1 ? [x0 + 0.12, x1 - 0.12] : [x0 + 0.12]) {
      for (const z of [-5.5, -d + 5.5]) m.rod(x, gnd(f, T, x, z) - 0.2, z, x, e + 0.3, z, 0.085, lod ? 4 : 7);
      if (!lod) {
        m.rod(x, e + 0.02, za, x, e + 0.02, zb, 0.06, 5);
        m.rod(x, e, za, x, p - 0.06, zc, 0.05, 5);
        m.rod(x, e, zb, x, p - 0.06, zc, 0.05, 5);
        m.rod(x, e, zc, x, p - 0.06, zc, 0.045, 5);
      }
    }
    if (!lod)
      for (const z of [za + 0.1, -5.5, -d + 5.5, zb - 0.1]) {
        const y = e + 0.95 * (1 - Math.abs(z - zc) / (za - zc)) - 0.07;
        m.rod(x0, y, z, x1, y, z, 0.04, 4);
      }
    m.glow = 0;
    if (!lod && i % 2) {
      m.cast = 0;
      m.glow = 200;
      bulb(m, (x0 + x1) / 2, g0 + 3, zc, 0.9);
      m.glow = 0;
      m.cast = 2;
    }
  }
  // swept earth down the aisle, lit by the bulbs
  if (!lod) {
    m.cast = 0;
    m.glow = 34;
    m.mat(L.ROOF, [176, 152, 124]);
    const K = Math.round(w / 1.5),
      V = 4,
      q = (i: number, j: number): [number, number, number] => {
        const x = (w * i) / K,
          z = -4.2 + (-d + 8.4) * (j / V);
        return [x, gnd(f, T, x, z) + 0.035, z];
      };
    for (let i = 0; i < K; i++) for (let j = 0; j < V; j++) m.tq(...q(i, j), ...q(i + 1, j), ...q(i + 1, j + 1), ...q(i, j + 1));
    m.glow = 0;
    m.cast = 2;
  }
  if (lod > 1) return;
  for (const [x, a] of [
    [0.75, -Math.PI / 2],
    [w - 0.75, Math.PI / 2],
  ]) {
    const y = gnd(f, T, x, zc) + 3.1;
    m.push().move(x, y, zc).ry(a);
    signBoard(m, nameId('COVERED MARKET'), -2.2, 0, 2.2, 1.05, 0.05, hex(0x2f6fa8), 90);
    m.mat(L.METAL, [150, 152, 152]).box(-2.2, 0, -0.03, 2.2, 1.05, 0.02);
    m.mat(L.WOOD);
    for (const q of [-2.1, 2.1]) m.rod(q, -y + gnd(f, T, x, zc) - 0.2, 0, q, 1.1, 0, 0.07, 6);
    m.pop();
  }
};
const shed: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    s = (o.s * 7) % 1,
    r = rng(s * 0.9 + 0.05);
  m.mat(L.CONCRETE, [235, 220, 195]).box(0, -2.5, -d, w, 0, 0.3, 1 | 2 | 4 | 16);
  m.mat(s < 0.5 ? L.BRICKMUD : L.MUD, [255, 246, 232]).weather(o.y - 0.3, o.y + 3.2);
  m.box(0, -2.5, -d, w, 3, -d + 0.35, 63 - 4);
  for (const x of [0, w]) m.box(x - 0.12, 0, -d, x + 0.12, 3.1, -0.05, 51);
  m.weather();
  const R: RGB = pick(r, [
    [214, 208, 198],
    [176, 130, 100],
    [196, 190, 184],
    [150, 170, 180],
  ] as RGB[]);
  m.mat(L.CORR, R).tq(-0.02, 3, 0.9, w + 0.02, 3, 0.9, w + 0.02, 3.5, -d - 0.15, -0.02, 3.5, -d - 0.15);
  m.mat(L.CORR, R, 0.5).tq(-0.02, 3.47, -d - 0.15, w + 0.02, 3.47, -d - 0.15, w + 0.02, 2.97, 0.9, -0.02, 2.97, 0.9);
  if (lod > 1) return;
  m.mat(L.WOOD);
  for (const x of [0.1, w / 2]) m.rod(x, 0, 0.1, x, 2.98, 0.1, 0.075, 6);
  m.rod(0, 2.93, 0.1, w, 2.93, 0.1, 0.06, 6);
  if (!lod) for (let x = 0.6; x < w; x += 1.1) m.rod(x, 3.42, -d, x, 2.95, 0.85, 0.045, 5);
  const back = s < 0.55,
    k = (s * 13) % 1,
    G = k < 0.4 ? L.SACK : k < 0.7 ? L.BOXES : L.PLANKS;
  if (back) {
    if (lod) {
      m.mat(G, G === L.SACK ? [226, 212, 180] : [220, 205, 180], 0.75).box(0.8, 0, -d + 0.4, w - 0.8, 1.3, -d + 2.6);
      return;
    }
    m.cast = 1;
    if (G === L.SACK) {
      for (let z = 0; z < 3; z++)
        for (let y = z > 1 ? 0 : 2 - z; y < 4 - z; y++)
          for (let i = 0; i < 6; i++) sack(m, 1.2 + i * 0.86, y * 0.31, -d + 0.8 + z * 0.75, r, true, r() < 0.6 ? [240, 214, 170] : [236, 232, 222]);
    } else if (G === L.BOXES)
      for (let i = 0; i < 11; i++) {
        const x = 0.9 + (i % 5) * 1,
          y = i > 4 ? 0.62 : 0,
          z = -d + 1.1 + (r() - 0.5) * 0.3;
        m.mat(L.BOXES).ubox(x, y, z - 0.35, x + 0.85, y + 0.6, z + 0.35, 63);
      }
    else
      for (let i = 0; i < 16; i++)
        m.mat(L.WOOD, [240, 215, 175]).rod(
          0.6,
          0.12 + ((i / 5) | 0) * 0.2,
          -d + 0.7 + (i % 5) * 0.3,
          w - 0.6 - r() * 0.8,
          0.12 + ((i / 5) | 0) * 0.2,
          -d + 0.7 + (i % 5) * 0.3,
          0.09,
          7,
          0.07,
          true,
        );
    m.cast = 2;
  } else if (!lod) {
    m.cast = 1;
    if (k < 0.5) {
      barrel(m, 1, 0, -d + 1, r);
      barrel(m, 1.7, 0, -d + 0.9, r);
      for (let i = 0; i < 4; i++) tyre(m, w - 1.2, i * 0.18, -d + 1, 0.34, true);
    } else {
      crate(m, 1.4, 0, -d + 1, 0.6, 0.45, 0.3, L.POTATO);
      crate(m, 1.4, 0.36, -d + 1, 0.6, 0.45, 0.3, L.POTATO);
      m.mat(L.POTATO).heap(w - 2, 0, -d + 1.6, 1.3, 1, 0.7, 12);
    }
    m.cast = 2;
  }
};
const CONT: RGB[] = [0x8f3a28, 0x2f5f8c, 0x4a7a58, 0x9a9c98, 0xb06a30, 0xc8c4b4].map(hex);
const container: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    d = o.b!,
    c = CONT[(o.c ?? 0) % 6];
  m.mat(L.CORR, c).weather(o.y - 0.2, 1e9);
  m.push().move(0, 1.3, 0);
  m.box(0, -1.25, -d, w, 1.25, 0, 1 | 2 | 16 | 32);
  m.pop();
  m.mat(L.METAL, c, 0.92).box(0, 2.55, -d, w, 2.6, 0, 4);
  m.weather();
  if (lod > 1) return;
  m.mat(L.METAL, c, 0.72);
  for (const x of [0, w - 0.13]) for (const z of [-d, -0.13]) m.box(x - 0.01, 0.02, z - 0.01, x + 0.14, 2.61, z + 0.14);
  for (const z of [-d, -0.1]) {
    m.box(0, 2.46, z - 0.012, w, 2.61, z + 0.112);
    m.box(0, 0.02, z - 0.012, w, 0.18, z + 0.112);
  }
  if (lod) return;
  m.cast = 0;
  m.mat(L.METAL, [170, 168, 160]);
  for (const q of [0.5, 0.95, 1.5, 1.95]) m.rod(w + 0.04, 0.15, -q, w + 0.04, 2.45, -q, 0.018, 5);
  m.mat(L.METAL, c, 0.5).box(w, 0.1, -d / 2 - 0.015, w + 0.012, 2.5, -d / 2 + 0.015);
  m.cast = 2;
};
const sackpile: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    r = rng(o.s * 0.7 + 0.1),
    f = keep(m);
  if (lod) {
    m.mat(L.SACK, [228, 210, 176]).box(0, -0.4, -d, w, 1.2, 0);
    return;
  }
  m.mat(L.PLANKS, [170, 150, 120]).box(-0.1, -0.4, -d - 0.1, w + 0.1, Math.max(0.12, gnd(f, T, w / 2, -d / 2) + 0.05), 0.1);
  const C: RGB = r() < 0.5 ? [240, 214, 170] : [236, 232, 222],
    rows = Math.round(d / 0.75),
    n = Math.floor(w / 0.88),
    tops: number[][] = Array.from({ length: rows }, () => Array(n).fill(0)),
    y0 = Math.max(0.12, gnd(f, T, w / 2, -d / 2) + 0.05);
  for (let y = 0; y < 5; y++) {
    /* each layer lies across the one below; the top two are taken away from one end */ const along = y & 1,
      end = w * [1, 1, 1, 0.82, 0.56][y],
      nx = Math.floor((end - 0.04) / (along ? 0.86 : 0.5)),
      nz = Math.max(1, Math.floor((d + 0.1) / (along ? 0.5 : 0.84))),
      sx = w / Math.floor((w - 0.04) / (along ? 0.86 : 0.5)),
      sz = d / nz;
    for (let z = 0; z < rows; z++) for (let i = 0; i < n; i++) if (0.45 + i * 0.88 < nx * sx) tops[z][i] = y0 + y * 0.29 + 0.39;
    for (let z = 0; z < nz; z++)
      for (let i = 0; i < nx; i++) {
        if (z && z < nz - 1 && i && i < nx - 1 && y < 3) continue;
        sack(
          m,
          (i + 0.5) * sx + (r() - 0.5) * 0.05,
          y0 + y * 0.29,
          -d + (z + 0.5) * sz + (r() - 0.5) * 0.05,
          r,
          true,
          r() < 0.85 ? C : [214, 190, 140],
          (along ? 0 : 1.571) + (r() < 0.5 ? 0 : 3.142) + (r() - 0.5) * 0.16,
        );
      }
  } // a sheet lies over one end and sags between the sacks
  {
    const U = 12,
      V = 9,
      x1 = w * 0.52,
      H = (u: number, v: number) => {
        const e = Math.min(u, v, 1 - v) * 9,
          i = Math.min(n - 1, Math.max(0, (u * x1 - 0.45) / 0.88)),
          z = Math.min(rows - 1, Math.max(0, (v * d) / 0.75 - 0.5)),
          i0 = i | 0,
          z0 = z | 0,
          i1 = Math.min(n - 1, i0 + 1),
          z1 = Math.min(rows - 1, z0 + 1),
          a = i - i0,
          b = z - z0,
          t = (tops[z0][i0] * (1 - a) + tops[z0][i1] * a) * (1 - b) + (tops[z1][i0] * (1 - a) + tops[z1][i1] * a) * b;
        return Math.max(tops[z0][i0] * 0.98, t) + 0.035 - Math.max(0, 1 - e) * 0.62 + (noise3(u * 7, v * 7, o.s * 40) - 0.5) * 0.07;
      },
      X = (u: number) => -0.14 + u * (x1 + 0.14),
      Z = (v: number) => -d - 0.14 + v * (d + 0.28);
    for (const s of [1, -1]) {
      m.mat(L.CLOTH, [70, 110, 150], s > 0 ? 1 : 0.6);
      for (let i = 0; i < U; i++)
        for (let j = 0; j < V; j++) {
          const a = i / U,
            b = (i + 1) / U,
            p = j / V,
            q = (j + 1) / V,
            k = s > 0 ? 0 : 0.012;
          s > 0
            ? m.tq(X(a), H(a, q), Z(q), X(b), H(b, q), Z(q), X(b), H(b, p), Z(p), X(a), H(a, p), Z(p), X(a))
            : j === 0 || j === V - 1 || !i || i === U - 1
              ? m.tq(X(b), H(b, q) - k, Z(q), X(a), H(a, q) - k, Z(q), X(a), H(a, p) - k, Z(p), X(b), H(b, p) - k, Z(p), X(b))
              : 0;
        }
    }
  }
};
const timber: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    d = o.b!,
    r = rng(o.s * 0.7 + 0.2);
  if (lod) {
    m.mat(L.WOOD, [240, 214, 170]).box(0, -0.4, -d, w, 1.1, 0);
    return;
  }
  m.mat(L.WOOD, [200, 180, 150]);
  for (const x of [0.8, w - 0.8]) m.box(x - 0.09, -0.4, -d, x + 0.09, 0.28, 0);
  const thin = o.s > 0.4;
  const R = thin ? 0.055 : 0.1,
    n = Math.floor(d / (R * 2.1));
  for (let y = 0; y < (thin ? 9 : 6); y++)
    for (let i = 0; i < n - (y >> 1); i++) {
      const z = -d + R + (i + (y & 1) * 0.5 + (y >> 2)) * R * 2.1;
      if (z > -R) continue;
      const e = r() * 0.5;
      m.mat(L.WOOD, [255, 232 - r() * 30, 196 - r() * 40]).rod(e, 0.28 + R + y * R * 1.75, z, w - r() * 0.6, 0.28 + R + y * R * 1.75, z, R, 6, R * 0.82, true);
    }
  for (const x of [1, w - 1]) for (const z of [-d - 0.02, 0.02]) m.mat(L.WOOD, [190, 170, 140]).rod(x, -0.4, z, x, 1.7, z, 0.05, 5);
};
const bricks2: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    d = o.b!;
  m.mat(L.BRICK).box(0, -0.4, -d, w * 0.6, 1.25, 0);
  m.box(w * 0.6, -0.4, -d, w * 0.8, 0.7, -0.2);
  m.mat(L.CONCRETE).box(w * 0.84, -0.4, -d, w, 0.8, -d * 0.4);
  if (!lod)
    for (let i = 0; i < 9; i++) {
      m.push()
        .move(w * 0.85 + (i % 3) * 0.3, 0.03, -d * 0.3 + ((i / 3) | 0) * 0.3)
        .ry(i);
      m.mat(L.BRICK).box(-0.11, -0.05, -0.05, 0.11, 0.03, 0.05);
      m.pop();
    }
};
// ---- places ----
/** Height of the drawn turf, which is flat between its grid points, so that the lines neither sink nor float. */
const grass = (f: ReturnType<typeof keep>, T: Town, w: number, d: number, nx: number, nz: number) => {
  const H = new Map<number, number>(),
    at = (i: number, j: number) => {
      const k = i * 1000 + j;
      let y = H.get(k);
      if (y === undefined) H.set(k, (y = gnd(f, T, (w * i) / nx, (-d * j) / nz) + (i && j && i < nx && j < nz ? 0.06 : 0.03)));
      return y;
    };
  return (x: number, z: number) => {
    const a = Math.max(0, Math.min(nx - 1e-6, (x / w) * nx)),
      b = Math.max(0, Math.min(nz - 1e-6, (-z / d) * nz)),
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j,
      y = at(i, j),
      q = at(i + 1, j + 1);
    return u > v ? y + (at(i + 1, j) - y) * u + (q - at(i + 1, j)) * v : y + (at(i, j + 1) - y) * v + (q - at(i, j + 1)) * u;
  };
};
const football: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    f = keep(m),
    W = w / 2,
    D = -d / 2;
  const goal = (x: number, z: number, out: [number, number], c: RGB) => {
    const [sx, sz] = out,
      P = [-3.66, 3.66].map((q) => [x + q * Math.abs(sz), z + q * Math.abs(sx)]),
      y = P.map((q) => gnd(f, T, q[0], q[1]));
    m.mat(L.METAL, c);
    for (const q of [0, 1]) m.rod(P[q][0], y[q] - 0.4, P[q][1], P[q][0], y[q] + 2.44, P[q][1], 0.06, 8);
    m.rod(P[0][0], y[0] + 2.44, P[0][1], P[1][0], y[1] + 2.44, P[1][1], 0.06, 8);
    if (!lod) for (const q of [0, 1]) m.rod(P[q][0], y[q] + 2.44, P[q][1], P[q][0] + sx * 1.5, y[q] - 0.1, P[q][1] + sz * 1.5, 0.03, 5);
  };
  goal(W - 27, D, [-1, 0], [222, 214, 196]);
  goal(W + 27, D, [1, 0], [222, 214, 196]);
  goal(W, -1.5, [0, 1], [236, 236, 232]);
  goal(W, 1.5 - d, [0, -1], [236, 236, 232]);
  // the turf: worn thin in front of the goals and in the middle
  m.cast = 0;
  {
    const nx = lod ? 20 : 48,
      nz = lod ? 30 : 72,
      b = m.vn,
      k = 1 / TILE[L.STRAW];
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const x = (w * i) / nx,
          z = (-d * j) / nz,
          n = noise3(x * 0.11, 5, z * 0.11),
          q = noise3(x * 0.45, 9, z * 0.45),
          bare = (X: number, Z: number, r: number) => Math.max(0, 1 - Math.hypot(x - X, z - Z) / r),
          t = Math.min(
            1,
            Math.max(0, (n - 0.72) * 0.9) +
              Math.max(bare(W, -3, 8), bare(W, 3 - d, 8), bare(W - 25, D, 6), bare(W + 25, D, 6), bare(W, D, 6) * 0.6) * (0.5 + q),
          ),
          g = 0.86 + q * 0.3;
        m.mat(L.STRAW, [(84 + t * 136) * g, (134 + t * 62) * g, (70 + t * 100) * g]).v(
          x,
          gnd(f, T, x, z) + (i && j && i < nx && j < nz ? 0.06 : 0.03),
          z,
          0,
          1,
          0,
          x * k,
          z * k,
        );
      }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const a = b + i * (nz + 1) + j;
        m.t(a, a + nz + 1, a + nz + 2);
        m.t(a, a + nz + 2, a + 1);
      }
  }
  m.cast = 2;
  for (const s of STANDS)
    for (let i = 0; i < 3; i++) {
      const l = s.x < 0,
        x0 = l ? s.x : w + s.x - 1.8 + i * 0.6,
        x1 = l ? s.x + 1.8 - i * 0.6 : w + s.x,
        y = gnd(f, T, l ? 0 : w, s.z);
      m.mat(L.CONCRETE, [232, 222, 204]).box(x0, y - 0.6, s.z - s.l / 2, x1, y + 0.42 * (i + 1), s.z + s.l / 2, 55);
    }
  m.cast = 0;
  const G = grass(f, T, w, d, lod ? 20 : 48, lod ? 30 : 72),
    wide = lod ? 0.13 : 0.075,
    line = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0),
        n = Math.ceil(l / 1.6),
        nx = (-(z1 - z0) / l) * wide,
        nz = ((x1 - x0) / l) * wide;
      m.mat(L.PLAIN, [214, 216, 200]);
      for (let i = 0; i < n; i++) {
        const a = i / n,
          b = (i + 1) / n;
        if (noise3(x0 + (x1 - x0) * a, 3, z0 + (z1 - z0) * a) < (lod ? 0.2 : 0.27)) continue;
        const p = [
          [a, 1],
          [b, 1],
          [b, -1],
          [a, -1],
        ].map(([t, s]) => {
          const x = x0 + (x1 - x0) * t + nx * s,
            z = z0 + (z1 - z0) * t + nz * s;
          return [x, G(x, z) + (lod ? 0.09 : 0.025), z];
        });
        m.quad(p[0][0], p[0][1], p[0][2], p[1][0], p[1][1], p[1][2], p[2][0], p[2][1], p[2][2], p[3][0], p[3][1], p[3][2]);
      }
    };
  const box = (x0: number, z0: number, x1: number, z1: number) => {
    line(x0, z0, x1, z0);
    line(x1, z1, x0, z1);
    line(x0, z1, x0, z0);
    line(x1, z0, x1, z1);
  };
  box(1.5, -1.5, w - 1.5, 1.5 - d);
  line(1.5, D, w - 1.5, D);
  for (const [z, s] of [
    [-1.5, -1],
    [1.5 - d, 1],
  ]) {
    box(W - 20.1, z, W + 20.1, z + s * 16.5);
    box(W - 9.1, z, W + 9.1, z + s * 5.5);
  }
  for (let i = 0; i < 28; i++) {
    const p = (i / 28) * 6.283,
      q = ((i + 1) / 28) * 6.283;
    line(W + Math.cos(p) * 9.15, D + Math.sin(p) * 9.15, W + Math.cos(q) * 9.15, D + Math.sin(q) * 9.15);
  }
  m.cast = 2;
};
const fuel: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    c: RGB = (
      [
        [60, 110, 160],
        [170, 56, 44],
        [54, 128, 92],
      ] as RGB[]
    )[(Math.abs(o.x) | 0) % 3];
  m.mat(L.CONCRETE, [215, 208, 196]).box(0, -2, -9, w, 0, 3, 1 | 2 | 4 | 16);
  {
    const q = T.apron({ x: o.x, z: o.z, ax: Math.cos(o.yaw), az: -Math.sin(o.yaw) }, w, o.y),
      l = q.l,
      y = -q.p * l,
      v = (a: number, b: number, h: number): [number, number, number] => [q.x + q.ex * a + q.nx * b, h, q.z + q.ez * a + q.nz * b];
    m.mat(L.CONCRETE, [205, 197, 184]);
    m.tq(...v(0, l, y), ...v(q.w, l, y), ...v(q.w, 0, 0), ...v(0, 0, 0));
    m.tq(...v(0, 0, y - 2), ...v(0, l, y - 2), ...v(0, l, y), ...v(0, 0, 0));
    m.tq(...v(q.w, l, y - 2), ...v(q.w, 0, y - 2), ...v(q.w, 0, 0), ...v(q.w, l, y));
  }
  m.mat(L.METAL, [232, 232, 228]).box(-0.5, 4.4, -3.6, w + 0.5, 5, 3.6, 63);
  m.mat(L.PLAIN, c);
  for (const z of [3.61, -3.61]) z > 0 ? m.face(-0.5, 4.5, w + 0.5, 4.82, z) : m.quad(w + 0.5, 4.5, z, -0.5, 4.5, z, -0.5, 4.82, z, w + 0.5, 4.82, z);
  m.mat(L.METAL, STEEL);
  for (const x of [3.2, w - 3.2]) m.box(x - 0.17, 0, -0.97, x + 0.17, 4.4, -0.63, 51);
  m.push().move(2, 0, -8);
  block(
    m,
    o,
    w - 4,
    d - 8,
    3,
    L.PLASTER,
    [236, 230, 214],
    [
      { x0: 0.6, x1: 2.4, y0: 0.9, y1: 2.2, t: 'w', lit: 160 },
      { x0: 3, x1: 4, y0: 0, y1: 2.1, t: 'd', lit: 0 },
      { x0: 5, x1: w - 5, y0: 0.9, y1: 2.2, t: 'w', lit: 160 },
    ],
    c,
    lod,
  );
  m.pop();
  if (lod > 1) return;
  signBoard(m, nameId('FUEL'), w / 2 - 1.7, 4.42, w / 2 + 1.7, 5.25, 3.7, c, 140);
  for (const x of [3.2, w - 3.2]) {
    m.mat(L.CONCRETE).box(x - 0.6, 0, -0.4, x + 0.6, 0.16, 1);
    m.mat(L.METAL, c).box(x - 0.36, 0.16, 0.05, x + 0.36, 1.6, 0.55);
    m.mat(L.PLAIN, [30, 34, 38]).face(x - 0.26, 1.12, x + 0.26, 1.45, 0.56);
    m.mat(L.METAL, [235, 235, 230]).box(x - 0.36, 0.7, 0.545, x + 0.36, 1.05, 0.556);
    if (!lod) {
      m.mat(L.PLAIN, [28, 28, 28]);
      m.rod(x + 0.38, 1.3, 0.3, x + 0.52, 0.5, 0.36, 0.022, 5);
      m.rod(x + 0.52, 0.5, 0.36, x + 0.42, 0.95, 0.42, 0.022, 5);
    }
  }
  if (!lod) {
    const r = rng(0.4);
    barrel(m, 0.6, 0, -7.4, r);
    barrel(m, 1.2, 0, -7.7, r);
    m.cast = 1;
    for (let i = 0; i < 3; i++) tyre(m, w - 0.8, i * 0.18, -7.4, 0.34, true);
    m.cast = 2;
  }
};
const shrine: Fn = (m, o, _T, lod) => {
  // small domed mud room, kept plain
  const w = o.a!,
    d = o.b!,
    c = w / 2,
    h = 3,
    R = w * 0.42,
    seg = lod > 1 ? 8 : lod ? 12 : 24,
    plain = o.s === 1;
  m.mat(L.STONE).box(-0.5, -2, -d - 0.5, w + 0.5, -0.02, 0.5, 63 - 8);
  m.push();
  for (let s = 0; s < 4; s++) {
    const l = s % 2 ? d : w;
    m.mat(plain ? L.BRICKMUD : L.MUD, [255, 246, 230]).weather(o.y - 0.2, o.y + h);
    const q: Op[] = s ? [] : [{ x0: l / 2 - 0.65, x1: l / 2 + 0.65, y0: 0, y1: 2, t: 'o', lit: 0 }];
    wallGrid(m, l, -0.4, h, lod > 1 ? [] : q, 1.4, 1, (x, y) => (lod ? 0 : (h - y) * 0.05 + (noise3(o.x + x * 0.6 + s * 9, y * 0.7, o.z) - 0.5) * 0.12));
    m.weather();
    if (!s && lod < 2) {
      m.mat(L.MUD, [200, 180, 150]);
      reveal(m, q[0], 0.35, () => 0.05);
      m.mat(L.DOORWOOD, hex(0x5a7a62)).face(q[0].x0, 0, q[0].x1, 2, -0.35);
    }
    m.move(l, 0, 0).ry(Math.PI / 2);
  }
  m.pop();
  m.mat(L.ROOF, [250, 238, 220]).box(-0.08, h, -d - 0.08, w + 0.08, h + 0.2, 0.08, 63 - 8);
  const pr = [R * 1.08, 0, R * 1.06, 0.7];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * 1.5708;
    pr.push(R * Math.cos(a), 0.75 + R * Math.sin(a) * 1.05);
  }
  m.mat(L.MUD, [252, 240, 220]).lathe(c, h + 0.18, -d / 2, pr, seg);
  if (lod) return;
  if (!plain) signBoard(m, nameId('SHRINE'), c - 1.1, 2.25, c + 1.1, 2.75, 0.24, [110, 100, 86], 0);
  const f = keep(m);
  m.mat(L.STONE);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283,
      q = 6.2 + noise3(i, 2, 3),
      x = c + Math.cos(a) * q,
      z = -d / 2 + Math.sin(a) * q;
    if (z > 3) continue;
    m.push()
      .move(x, gnd(f, _T, x, z), z)
      .ry(a);
    m.heap(0, -0.15, 0, 0.4, 0.5, 0.25 + noise3(i, 7, 1) * 0.2, 7);
    m.pop();
  }
};
const gate2: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    c = hex(0x3a6ea8);
  m.mat(L.BRICK, [255, 246, 236]).weather(o.y, o.y + 4.2);
  for (const x of [0, w]) m.box(x - 0.55, -1, -1, x + 0.55, 4.2, 0, 63 - 8);
  m.weather();
  m.mat(L.CONCRETE).box(-0.7, 4.2, -1.1, w + 0.7, 4.7, 0.1);
  signBoard(m, o.c!, w / 2 - 3, 4.1, w / 2 + 3, 5.5, 0.16, c, 90);
  m.mat(L.METAL, [150, 152, 152]).box(w / 2 - 3, 4.1, 0.06, w / 2 + 3, 5.5, 0.1);
  if (lod > 1) return;
  for (const [x, s] of [
    [0.55, 1],
    [w - 0.55, -1],
  ]) {
    m.push()
      .move(x, 0, -0.5)
      .ry(s * 1.35);
    m.mat(L.METAL, c);
    const n = 14,
      l = 3.6;
    for (let i = 0; i <= n; i++) m.rod((s * l * i) / n, 0.1, 0, (s * l * i) / n, 2.3, 0, 0.018, 4);
    for (const y of [0.2, 1.2, 2.2]) m.rod(0, y, 0, s * l, y, 0, 0.03, 5);
    m.pop();
  }
};
const gatesign: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    G: RGB = [58, 122, 84];
  m.mat(L.STONE, [255, 248, 236]).weather(o.y, 1e9);
  for (const x of [0.35, w - 0.35]) m.box(x - 0.36, -1, -0.36, x + 0.36, 3, 0.36, 63 - 8);
  m.weather();
  m.mat(L.CONCRETE).box(-0.1, 3, -0.45, 0.8, 3.12, 0.45);
  m.box(w - 0.8, 3, -0.45, w + 0.1, 3.12, 0.45);
  if (lod > 1) return;
  m.mat(L.DOORMETAL, G);
  for (const [x, s] of [
    [0.75, 1],
    [w - 0.75, -1],
  ]) {
    m.push()
      .move(x, 0.06, 0)
      .ry(s * 1.2);
    s > 0 ? m.ubox(0, 0, -0.03, 1.5, 2.6, 0.03, 63) : m.ubox(-1.5, 0, -0.03, 0, 2.6, 0.03, 63);
    m.pop();
  }
  if (o.b) signBoard(m, o.b, w / 2 - 2, 3.1, w / 2 + 2, 4.1, 0.1, hex(0x3a6ea8), 40);
  m.push()
    .ry(Math.PI)
    .mat(L.METAL, [140, 140, 138])
    .face(-w / 2 - 2, 3.1, -w / 2 + 2, 4.1, -0.05);
  m.pop();
};
const terminal: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    d = o.b!,
    c = hex(0x3a6ea8),
    ops: Op[] = [];
  for (let i = 0; i < 8; i++) {
    const x = 1.2 + i * 3.55;
    if (i === 3 || i === 4) ops.push({ x0: x, x1: x + 2, y0: 0, y1: 2.5, t: 'd', lit: 0 });
    else ops.push({ x0: x, x1: x + 2.4, y0: 0.9, y1: 2.8, t: 'w', lit: 170 });
  }
  block(m, o, w, d, 4, L.PLASTER, [236, 232, 220], ops, c, lod, 0.7);
  if (lod > 1) return;
  m.mat(L.CONCRETE).box(w / 2 - 5, 2.9, 0, w / 2 + 5, 3.1, 2.6);
  for (const x of [w / 2 - 4.7, w / 2 + 4.7]) m.mat(L.METAL, STEEL).box(x - 0.1, -1, 2.3, x + 0.1, 2.9, 2.5);
  signBoard(m, nameId('BAMYAN AIRPORT'), w / 2 - 3.4, 4.25, w / 2 + 3.4, 5.85, 0.3, c, 90);
};
/** Sheet laid over the ground: x0..x1, z0..z1 in the frame. */
function drape(m: MB, T: Town, x0: number, z0: number, x1: number, z1: number, lift: number, step: number) {
  const f = keep(m),
    nx = Math.max(1, Math.round((x1 - x0) / step)),
    nz = Math.max(1, Math.round((z1 - z0) / step)),
    b = m.vn,
    k = 1 / 2;
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const x = x0 + ((x1 - x0) * i) / nx,
        z = z0 + ((z1 - z0) * j) / nz,
        e = j === 0 || j === nz ? 0.35 : 1;
      m.v(x, gnd(f, T, x, z) + lift * e, z, 0, 1, 0, x * k, z * k);
    }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = b + i * (nz + 1) + j;
      m.t(a, a + 1, a + nz + 2);
      m.t(a, a + nz + 2, a + nz + 1);
    }
}
/** Rose bush: a loose dome of small leaves with flowers on the outside. */
function rose(m: MB, x: number, y: number, z: number, rad: number, h: number, seed: number) {
  const r = rng((Math.abs(seed) * 0.137) % 1),
    fl: RGB = seed % 3 < 1 ? [255, 120, 120] : seed % 3 < 2 ? [255, 190, 205] : [255, 235, 190];
  m.mat(L.WOOD, [120, 130, 90]);
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.28;
    m.rod(x, y - 0.05, z, x + Math.cos(a) * rad * 0.6, y + h * 0.6, z + Math.sin(a) * rad * 0.6, 0.009, 3);
  }
  for (let i = 0; i < 206; i++) {
    const f = i > 193,
      a = r() * 6.28,
      e = Math.acos(1 - r() * 1.15),
      k = f ? 1 : 0.45 + 0.55 * Math.sqrt(r()),
      nx = Math.cos(a) * Math.sin(e),
      ny = Math.cos(e),
      nz = Math.sin(a) * Math.sin(e),
      px = x + nx * rad * k,
      py = y + h * 0.42 + ny * h * 0.55 * k,
      pz = z + nz * rad * k;
    const s = f ? 0.034 : 0.03 + r() * 0.024,
      t = r() * 6.28,
      up = 0.5 + r() * 0.5;
    let ax = Math.cos(t),
      ay = (r() - 0.5) * 0.7,
      az = Math.sin(t),
      cx = nx,
      cy = ny + up,
      cz = nz;
    const q = Math.hypot(cx, cy, cz);
    cx /= q;
    cy /= q;
    cz /= q;
    const d = ax * cx + ay * cy + az * cz;
    ax -= d * cx;
    ay -= d * cy;
    az -= d * cz;
    const l = Math.hypot(ax, ay, az) || 1;
    ax /= l;
    ay /= l;
    az /= l;
    const bx = cy * az - cz * ay,
      by = cz * ax - cx * az,
      bz = cx * ay - cy * ax,
      w = f ? s : s * 0.62;
    m.mat(L.PLAIN, f ? fl : [70 + r() * 34, 104 + r() * 36, 46 + r() * 20], 0.55 + 0.45 * k);
    m.tq(
      px - ax * s,
      py - ay * s,
      pz - az * s,
      px - bx * w,
      py - by * w,
      pz - bz * w,
      px + ax * s,
      py + ay * s,
      pz + az * s,
      px + bx * w,
      py + by * w,
      pz + bz * w,
    );
    if (f)
      for (let k = 1; k < 3; k++) {
        const u = s * (1 - k * 0.27),
          c = Math.cos(k * 0.8) * u,
          d = Math.sin(k * 0.8) * u,
          o = k * 0.011,
          X = px + cx * o,
          Y = py + cy * o,
          Z = pz + cz * o;
        m.mat(L.PLAIN, fl, 0.55 + 0.45 - k * 0.14);
        m.tq(
          X - ax * c - bx * d,
          Y - ay * c - by * d,
          Z - az * c - bz * d,
          X + ax * d - bx * c,
          Y + ay * d - by * c,
          Z + az * d - bz * c,
          X + ax * c + bx * d,
          Y + ay * c + by * d,
          Z + az * c + bz * d,
          X - ax * d + bx * c,
          Y - ay * d + by * c,
          Z - az * d + bz * c,
        );
      }
  }
}
const park: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    f = keep(m),
    P: RGB = [66, 126, 92];
  m.mat(L.METAL, P);
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0),
      n = Math.round(l / (lod ? 5 : 2.4));
    for (let i = 0; i < n; i++) {
      const a = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n],
        b = [x0 + ((x1 - x0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n],
        ga = gnd(f, T, a[0], a[1]),
        gb = gnd(f, T, b[0], b[1]);
      m.rod(a[0], ga - 0.3, a[1], a[0], ga + 1.1, a[1], 0.03, 4);
      for (const y of [0.4, 1.05]) m.rod(a[0], ga + y, a[1], b[0], gb + y, b[1], 0.02, 4);
    }
  };
  rail(0, 0, w / 2 - 2, 0);
  rail(w / 2 + 2, 0, w, 0);
  rail(w, 0, w, -d);
  rail(w, -d, 0, -d);
  rail(0, -d, 0, 0);
  if (lod) return;
  m.cast = 0;
  m.mat(L.CONCRETE, [235, 225, 205]);
  drape(m, T, w / 2 - 1.2, -d + 1, w / 2 + 1.2, 1, 0.06, 1.6);
  drape(m, T, 1, -d / 2 - 1, w - 1, -d / 2 + 1, 0.05, 1.6);
  m.cast = 1;
  for (const [x, z, a] of [
    [w / 2 - 3, -6, 1.57],
    [w / 2 + 3, -6, -1.57],
    [w / 2 - 3, -d + 6, 1.57],
    [w / 2 + 3, -d + 6, -1.57],
  ]) {
    m.push()
      .move(x, gnd(f, T, x, z), z)
      .ry(a);
    m.mat(L.PLANKS, P).box(-0.8, 0.42, -0.2, 0.8, 0.47, 0.2);
    m.box(-0.8, 0.55, -0.28, 0.8, 0.9, -0.24);
    for (const q of [-0.7, 0.64]) m.box(q, 0, -0.2, q + 0.06, 0.42, 0.2);
    m.pop();
  }
  for (const [bx, bz] of [
    [w * 0.24, -7],
    [w * 0.76, -7],
    [w * 0.24, -d + 7],
    [w * 0.76, -d + 7],
  ]) {
    const by = gnd(f, T, bx, bz);
    m.mat(L.STONE);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.2832,
        px = bx + Math.cos(a) * 3.1,
        pz = bz + Math.sin(a) * 2.6;
      m.push()
        .move(px, gnd(f, T, px, pz), pz)
        .ry(-a);
      m.box(-0.12, -0.1, -0.5, 0.12, 0.16, 0.5, 63 - 8);
      m.pop();
    }
    m.mat(L.ROOF, [150, 122, 96]);
    mound(m, bx, by - 0.02, bz, 3, 2.5, 0.16, 3, 0.2, bx, 16, 3);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4 + bx,
        q = 0.35 + 0.6 * Math.sqrt(i / 15),
        px = bx + Math.cos(a) * q * 2.5,
        pz = bz + Math.sin(a) * q * 2;
      rose(m, px, gnd(f, T, px, pz) + 0.1, pz, 0.34 + (i % 4) * 0.05, 0.55 + (i % 3) * 0.12, i + bx * 7);
    }
  }
  {
    const cx = w / 2,
      cz = -d / 2,
      cy = gnd(f, T, cx, cz),
      P6 = Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i / 6) * 6.2832) * 2.6, cz + Math.sin((i / 6) * 6.2832) * 2.6]);
    m.cast = 2;
    m.mat(L.CONCRETE, [236, 226, 206]).lathe(cx, cy - 0.5, cz, [3.1, 0, 3.1, 0.62, 0, 0.62], 12);
    m.mat(L.PLANKS, P);
    for (const [px, pz] of P6) m.rod(px, cy, pz, px, cy + 2.7, pz, 0.07, 6);
    m.mat(L.CORR, [150, 176, 160]).lathe(cx, cy + 2.6, cz, [3.4, 0, 1.6, 0.75, 0, 1.25], 6);
    m.mat(L.PLANKS, P, 0.6).lathe(cx, cy + 2.55, cz, [0, 1.2, 1.6, 0.72, 3.4, 0], 6);
    m.cast = 1;
  }
  const y = gnd(f, T, w / 2, 0);
  m.mat(L.METAL, P);
  for (const x of [w / 2 - 2, w / 2 + 2]) m.rod(x, y - 0.3, 0, x, y + 3, 0, 0.06, 6);
  m.cast = 2;
  signBoard(m, nameId('PARK'), w / 2 - 2, y + 2.4, w / 2 + 2, y + 3.4, 0.06, P, 60);
};
const round: Fn = (m, o, T, lod) => {
  const w = o.a!,
    f = keep(m),
    c = w / 2,
    R = 8.6,
    n = lod ? 14 : 40;
  const ring = (r0: number, r1: number, u0: number, u1: number, up: number) => {
    const b = m.vn;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832,
        C = Math.cos(a),
        S = Math.sin(a);
      for (const [r, u] of [
        [r0, u0],
        [r1, u1],
      ]) {
        const x = c + C * r,
          z = -c + S * r;
        m.v(x, gnd(f, T, x, z) + u, z, C * (1 - up), up, S * (1 - up), a * r, r);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = b + i * 2;
      m.t(a, a + 3, a + 1);
      m.t(a, a + 2, a + 3);
    }
  };
  m.mat(L.CONCRETE, [240, 236, 226]);
  ring(R, R, 0.42, -0.4, 0);
  ring(R - 0.35, R, 0.42, 0.42, 1);
  m.mat(L.ROOF, [210, 190, 150]);
  ring(0.01, R - 0.35, 0.5, 0.34, 1);
  if (lod) return;
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * 6.2832;
    m.push()
      .move(c + Math.cos(a) * R, gnd(f, T, c + Math.cos(a) * R, -c + Math.sin(a) * R) + 0.02, -c + Math.sin(a) * R)
      .ry(-a + Math.PI / 2);
    m.mat(L.PLAIN, [44, 44, 46]).face(-0.6, 0, 0.6, 0.38, 0.015);
    m.pop();
  }
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4,
      q = Math.sqrt(i / 46) * (R - 1),
      x = c + Math.cos(a) * q,
      z = -c + Math.sin(a) * q;
    m.mat(L.GREENS, i % 3 ? [170, 200, 130] : [205, 215, 150]).heap(
      x,
      gnd(f, T, x, z) + 0.36,
      z,
      0.35 + noise3(i, 1, 1) * 0.3,
      0.35,
      0.3 + noise3(i, 4, 1) * 0.35,
      6,
    );
  }
};
// ---- old farmsteads and ruins ----
/** Loophole in a tower wall. The four vertices of the wall piece it sits in: right, left, top left, top right. */
function loop(m: MB, br: number, bl: number, tl: number, tr: number, x: number, z: number) {
  const fr0 = keep(m),
    W = (i: number) => [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]],
    A = W(bl),
    B = W(br),
    C = W(tr),
    D = W(tl),
    c = pt(fr0, x, 0, z),
    at3 = (u: number, v: number, e = 0) => {
      const q = [0, 1, 2].map((i) => (A[i] * (1 - u) + B[i] * u) * (1 - v) + (D[i] * (1 - u) + C[i] * u) * v);
      const l = Math.hypot(c[0] - q[0], c[2] - q[2]) || 1;
      q[0] += ((c[0] - q[0]) / l) * e;
      q[2] += ((c[2] - q[2]) / l) * e;
      return q;
    };
  const lay = m.layer,
    tint: RGB = [m.r, m.g, m.b],
    Q = (a: number[], b: number[], g: number[], h: number[]) => m.tq(a[0], a[1], a[2], b[0], b[1], b[2], g[0], g[1], g[2], h[0], h[1], h[2]);
  m.world();
  const u0 = 0.27,
    u1 = 0.73,
    v0 = 0.14,
    v1 = 0.8,
    E = 0.5;
  Q(at3(0, 0), at3(1, 0), at3(1, v0), at3(0, v0));
  Q(at3(0, v1), at3(1, v1), at3(1, 1), at3(0, 1));
  Q(at3(0, v0), at3(u0, v0), at3(u0, v1), at3(0, v1));
  Q(at3(u1, v0), at3(1, v0), at3(1, v1), at3(u1, v1));
  m.mat(lay, tint, 0.8);
  Q(at3(u0, v0), at3(u0, v0, E), at3(u0, v1, E), at3(u0, v1));
  Q(at3(u1, v0, E), at3(u1, v0), at3(u1, v1), at3(u1, v1, E));
  Q(at3(u0, v0), at3(u1, v0), at3(u1, v0 + 0.12, E), at3(u0, v0 + 0.12, E));
  Q(at3(u0, v1, E), at3(u1, v1, E), at3(u1, v1), at3(u0, v1));
  m.mat(L.PLAIN, [26, 21, 17]);
  Q(at3(u0, v0, E), at3(u1, v0, E), at3(u1, v1, E), at3(u0, v1, E));
  const p = at3(u0 - 0.13, v1 + 0.03, -0.02),
    q = at3(u1 + 0.13, v1 + 0.03, -0.02);
  m.mat(L.WOOD, [185, 160, 128]).rod(p[0], p[1], p[2], q[0], q[1], q[2], 0.055, 5, 0.05, true);
  m.mat(lay, tint);
  m.f = [...fr0] as Fr;
}
const qala: Fn = (m, o, T, lod) => {
  const w = o.a!,
    d = o.b!,
    s = o.s,
    f = keep(m),
    H = 5;
  const top = (k: number) => (u: number) =>
    H + (noise3(u * 6 + k * 9, s * 40, k) - 0.5) * 0.7 - Math.max(0, noise3(u * 3 + k * 5, s * 70, 2) - 0.62) * (k === 2 ? 9 : 4);
  const t0 = 0.55,
    t1 = 0.32;
  thick(m, T, 0, 0, w * 0.4, 0, top(1), t0, t1, lod);
  thick(m, T, w * 0.55, 0, w, 0, top(4), t0, t1, lod);
  thick(m, T, w, 0, w, -d, top(2), t0, t1, lod);
  thick(m, T, w, -d, 0, -d, top(3), t0, t1, lod);
  thick(m, T, 0, -d, 0, 0, top(5), t0, t1, lod);
  for (const [i, [x, z]] of [
    [0, 0],
    [w, 0],
    [w, -d],
    [0, -d],
  ].entries()) {
    const y = gnd(f, T, x, z),
      h = i === 2 ? 3.6 : 6.6 + s,
      seg = lod > 1 ? 6 : lod ? 9 : 16,
      b = m.vn,
      lv = lod > 1 ? 2 : 6;
    m.mat(i === 1 ? L.BRICKMUD : L.MUD, [250, 238, 220]).weather(f[1] + y, f[1] + y + h);
    for (let j = 0; j <= lv; j++)
      for (let k = 0; k <= seg; k++) {
        const q = j / lv,
          a = (k / seg) * 6.2832,
          R = (2.35 - 0.8 * q) * (1 + (lod ? 0 : (noise3(Math.cos(a) * 2 + x, q * 4, Math.sin(a) * 2 + z) - 0.5) * 0.2)),
          yy = q === 0 ? y - 1.5 : y + h * q + (j === lv ? (noise3(Math.cos(a) * 2.2 + i * 5, s * 9, Math.sin(a) * 2.2) - 0.5) * (i === 2 ? 3 : 1.7) : 0);
        m.v(x + Math.cos(a) * R, yy, z + Math.sin(a) * R, Math.cos(a), 0.15, Math.sin(a), (a * 2) / 2.4, yy / 2.4);
      }
    for (let j = 0; j < lv; j++)
      for (let k = 0; k < seg; k++) {
        const a = b + j * (seg + 1) + k;
        if (!lod && i !== 2 && j === 4 && k % 4 === 1) {
          loop(m, a, a + 1, a + seg + 2, a + seg + 1, x, z);
          continue;
        }
        m.t(a, a + seg + 1, a + seg + 2);
        m.t(a, a + seg + 2, a + 1);
      }
    m.weather();
    m.mat(L.ROOF);
    m.lathe(x, y + h - 1.1, z, [1.6, 0, 0, 0.12], seg);
  }
  {
    const y = gnd(f, T, w * 0.475, 0),
      xa = w * 0.4,
      xb = w * 0.55,
      c = (xa + xb) / 2,
      hw = (xb - xa) / 2 - 0.35,
      tp = (x: number) => y + 5.5 + (noise3(x * 1.3, s * 20, 4) - 0.5) * 0.5,
      ar = (x: number) => y + 2.35 + 1.35 * Math.pow(Math.max(0, 1 - Math.abs(x - c) / hw), 0.6),
      n = lod > 1 ? 2 : lod ? 6 : 16,
      zf = 0.62,
      zb = -0.62;
    m.weather(f[1] + y, f[1] + y + 5.6); // pointed arch in a thicker piece of wall, between brick piers
    for (const [a, b] of [
      [xa - 0.75, c - hw],
      [c + hw, xb + 0.75],
    ]) {
      m.mat(L.BRICKMUD, [250, 238, 220]).box(a, y - 1.2, zb - 0.12, b, y + 5.35, zf + 0.12);
      m.mat(L.MUD, [250, 238, 220]);
      mound(m, (a + b) / 2, y + 5.3, 0, (b - a) * 0.62, 0.8, 0.45, 2.4, 0.5, a, lod ? 6 : 10, 2);
    }
    m.mat(L.MUD, [250, 238, 220]);
    for (let i = 0; i < n; i++) {
      const a = c - hw + (2 * hw * i) / n,
        b = c - hw + (2 * hw * (i + 1)) / n,
        ya = ar(a),
        yb = ar(b),
        ta = tp(a),
        tb = tp(b),
        k = 1 / 2.4;
      m.quad(a, ya, zf, b, yb, zf, b, tb, zf, a, ta, zf, a * k, ya * k, b * k, ta * k);
      m.quad(b, yb, zb, a, ya, zb, a, ta, zb, b, tb, zb, b * k, yb * k, a * k, tb * k);
      m.quad(a, ta, zf, b, tb, zf, b, tb, zb, a, ta, zb, a * k, 0, b * k, 0.5);
      m.quad(a, ya, zb, b, yb, zb, b, yb, zf, a, ya, zf, a * k, 0, b * k, 0.5);
    }
    m.weather();
    if (lod < 2) {
      m.mat(L.WOOD, [190, 165, 130]);
      for (const z of [-0.45, -0.28, -0.1]) m.rod(c - hw - 0.1, y + 2.36, z, c + hw + 0.1, y + 2.38, z, 0.075, lod ? 4 : 7);
      for (const q of [-1, 1]) {
        m.push()
          .move(c + q * hw, y, -0.3)
          .ry(q < 0 ? 1.15 : Math.PI - 0.75);
        m.mat(L.DOORWOOD, [190, 165, 130]).ubox(0, 0.03, -0.045, hw * 0.98, 2.28, 0.045, 63);
        if (!lod) {
          m.mat(L.METAL, [92, 86, 80]);
          for (const yy of [0.4, 1.15, 1.9]) for (const zz of [-0.055, 0.055]) m.box(0.03, yy, zz - 0.008, hw * 0.9, yy + 0.06, zz + 0.008);
        }
        m.pop();
      }
    }
  }
  {
    const y = gnd(f, T, w * 0.35, -d + 3);
    m.push().move(1, y, -d + 6);
    block(
      m,
      o,
      w * 0.62,
      5,
      2.9,
      L.MUD,
      [252, 240, 222],
      [
        { x0: 1.4, x1: 2.3, y0: 0.9, y1: 1.9, t: 'w', lit: 0 },
        { x0: 4, x1: 5, y0: 0, y1: 1.9, t: 'd', lit: 0 },
        { x0: 7, x1: 7.9, y0: 0.9, y1: 1.9, t: 'w', lit: 0 },
        { x0: 10.6, x1: 11.6, y0: 0, y1: 1.9, t: 'd', lit: 0 },
      ],
      [150, 120, 84],
      lod,
      0.15,
    );
    m.pop();
  }
};
/** Long wall with a row of pointed blind arches, its top worn away. */
const ruin: Fn = (m, o, T, lod) => {
  const w = o.a!,
    s = o.s,
    f = keep(m),
    bay = 3.4,
    n = Math.floor(w / bay),
    dp = 0.38,
    Z = -1;
  const H = (x: number) => {
    const e = Math.min(1, Math.min(x, w - x) / 3 + 0.35),
      a = noise3(x * 0.25, s * 50, 1),
      b = noise3(x * 0.95, s * 50, 5),
      c = noise3(x * 2.7, s * 50, 9),
      d = noise3(x * 0.42, s * 31, 14);
    /* a slumped crest with a few deep gaps */ return Math.max(
      0.7,
      (3 + a * 2.6 - (a < 0.38 ? 1.6 : 0) + (b - 0.5) * 0.75 + (c - 0.5) * 0.4 - Math.max(0, d - 0.63) * 11) * e,
    );
  };
  /* in some bays the thin filling has fallen out down to a sill */ const gap = (x: number) => lod < 2 && (s * 57.1 + Math.floor(x / bay) * 0.381) % 1 < 0.34,
    sill = (x: number) => 1.05 + (noise3(x * 1.7, s * 40, 7) - 0.5) * 1.1,
    bare = (x: number) => Math.max(0, noise3(x * 0.34, s * 23, 3) - 0.4) * 5.2 + (noise3(x * 1.9, s * 23, 6) - 0.5) * 0.5;
  const st = lod > 1 ? 1.7 : lod ? 0.49 : 0.34,
    N = Math.round((n * bay) / st),
    g0 = gnd(f, T, w / 2, 0);
  m.weather(f[1] + g0, f[1] + g0 + 4.6);
  const k = 1 / 2.4,
    k2 = 1 / 1.9;
  const arch = (x: number) => {
    const u = Math.abs(((x / bay) % 1) - 0.5) * bay,
      hw = 1.22;
    if (u >= hw - 0.001) return 0;
    return 1.9 + 1.25 * Math.pow(1 - u / hw, 0.62);
  };
  for (let i = 0; i < N; i++) {
    const x0 = (i * n * bay) / N,
      x1 = ((i + 1) * n * bay) / N,
      a0 = gnd(f, T, x0, 0),
      a1 = gnd(f, T, x1, 0),
      h0 = a0 + H(x0),
      h1 = a1 + H(x1),
      xm = (x0 + x1) / 2;
    let c0 = lod > 1 ? 0 : arch(xm - (x1 - x0) * 0.49),
      c1 = lod > 1 ? 0 : arch(xm + (x1 - x0) * 0.49);
    if (!arch(xm)) c0 = c1 = 0;
    const y0 = c0 ? Math.min(h0 - 0.03, a0 + c0) : a0 - 0.9,
      y1 = c1 ? Math.min(h1 - 0.03, a1 + c1) : a1 - 0.9;
    /* never quite closed: a side without height has no direction and turns black */ const z = (x: number, y: number) =>
      lod ? 0 : (noise3((f[0] + x) * 0.8, 2, 4) - 0.5) * 0.09;
    const open = !!(c0 || c1) && gap(xm),
      p0 = !lod && !c0 && !c1 ? Math.min(h0 - 0.05, a0 + Math.max(0, bare(x0))) : y0,
      p1 = !lod && !c0 && !c1 ? Math.min(h1 - 0.05, a1 + Math.max(0, bare(x1))) : y1;
    if (p0 > y0 + 0.01) {
      /* below, the coat has come off the bricks */ m.mat(L.BRICKMUD, [244, 228, 206]).quad(
        x0,
        y0,
        z(x0, y0) - 0.05,
        x1,
        y1,
        z(x1, y1) - 0.05,
        x1,
        p1,
        z(x1, p1) - 0.05,
        x0,
        p0,
        z(x0, p0) - 0.05,
        x0 * k2,
        y0 * k2,
        x1 * k2,
        p0 * k2,
      );
      m.mat(L.MUD, [214, 200, 180]).quad(x0, p0, z(x0, p0) - 0.05, x1, p1, z(x1, p1) - 0.05, x1, p1, z(x1, p1), x0, p0, z(x0, p0), 0, 0, st * k, 0.03);
    }
    m.mat(L.MUD, [252, 240, 222]);
    if (h0 > y0 + 0.035 || h1 > y1 + 0.035) m.quad(x0, p0, z(x0, p0), x1, p1, z(x1, p1), x1, h1, z(x1, h1), x0, h0, z(x0, h0), x0 * k, p0 * k, x1 * k, h0 * k);
    if (open) {
      const b0 = Math.min(h0, a0 + c0),
        b1 = Math.min(h1, a1 + c1),
        s0 = Math.min(b0, a0 + sill(x0)),
        s1 = Math.min(b1, a1 + sill(x1));
      m.mat(L.BRICKMUD, [242, 226, 204]).quad(x0, a0 - 0.9, -dp, x1, a1 - 0.9, -dp, x1, s1, -dp, x0, s0, -dp, x0 * k2, (a0 - 0.9) * k2, x1 * k2, s0 * k2);
      m.quad(x0, s0, -dp, x1, s1, -dp, x1, s1, Z, x0, s0, Z, x0 * k2, 0, x1 * k2, 0.3);
      m.mat(L.MUD, [232, 216, 194]);
      if (b0 < h0 - 0.02) m.quad(x0, b0, Z, x1, b1, Z, x1, b1, z(x1, b1), x0, b0, z(x0, b0), 0, 0, st * k, -Z * k);
      if (!arch(x0 - 0.01) || !c0) m.quad(x0, a0 - 0.9, 0, x0, a0 - 0.9, Z, x0, b0, Z, x0, b0, 0, 0, 0, 0.45, 1.2);
      if (!arch(x1 + 0.01) || !c1) m.quad(x1, a1 - 0.9, Z, x1, a1 - 0.9, 0, x1, b1, 0, x1, b1, Z, 0, 0, 0.45, 1.2);
      m.mat(L.MUD, [244, 230, 210]);
      m.quad(x1, a1 - 0.9, Z, x0, a0 - 0.9, Z, x0, s0, Z, x1, s1, Z, x1 * k, 0, x0 * k, s0 * k);
      m.quad(x1, Math.min(b1, h1 - 0.13), Z, x0, Math.min(b0, h0 - 0.13), Z, x0, h0 - 0.12, Z + 0.15, x1, h1 - 0.12, Z + 0.15, x1 * k, b0 * k, x0 * k, h0 * k);
    } else if (c0 || c1) {
      const b0 = Math.min(h0, a0 + c0),
        b1 = Math.min(h1, a1 + c1);
      m.mat(L.BRICKMUD, [242, 226, 204]).quad(x0, a0 - 0.9, -dp, x1, a1 - 0.9, -dp, x1, b1, -dp, x0, b0, -dp, x0 * k2, (a0 - 0.9) * k2, x1 * k2, b0 * k2);
      m.mat(L.MUD, [232, 216, 194]);
      if (b0 < h0 - 0.02) m.quad(x0, b0, -dp, x1, b1, -dp, x1, b1, z(x1, b1), x0, b0, z(x0, b0), 0, 0, st * k, dp * k);
      if (!arch(x0 - 0.01) || !c0) m.quad(x0, a0 - 0.9, 0, x0, a0 - 0.9, -dp, x0, b0, -dp, x0, b0, 0, 0, 0, 0.2, 1.2);
      if (!arch(x1 + 0.01) || !c1) m.quad(x1, a1 - 0.9, -dp, x1, a1 - 0.9, 0, x1, b1, 0, x1, b1, -dp, 0, 0, 0.2, 1.2);
    }
    m.mat(L.MUD, [244, 230, 210]);
    if (!open) m.quad(x1, a1 - 0.9, Z, x0, a0 - 0.9, Z, x0, h0 - 0.12, Z + 0.15, x1, h1 - 0.12, Z + 0.15, x1 * k, 0, x0 * k, h0 * k);
    m.quad(x0, h0, 0, x1, h1, 0, x1, h1 - 0.12, Z + 0.15, x0, h0 - 0.12, Z + 0.15, x0 * k, 0, x1 * k, 0.4);
    if (!i) m.quad(x0, a0 - 0.9, Z, x0, a0 - 0.9, 0, x0, h0, 0, x0, h0 - 0.12, Z + 0.15, 0, 0, 0.4, 1);
    if (i === N - 1) m.quad(x1, a1 - 0.9, 0, x1, a1 - 0.9, Z, x1, h1 - 0.12, Z + 0.15, x1, h1, 0, 0, 0, 0.4, 1);
  }
  m.weather();
  thick(m, T, w * 0.12, -1, w * 0.12, -7.5, (u) => 3 * (1 - u) + 0.5 + noise3(u * 7, s * 9, 3) * 0.8, 0.5, 0.3, lod);
  thick(m, T, w * 0.8, -1, w * 0.8, -5.5, (u) => 2 * (1 - u) + 0.4 + noise3(u * 7, s * 5, 8) * 0.7, 0.5, 0.3, lod);
  if (lod > 1) return;
  for (const x of [-0.5, n * bay + 0.4]) {
    m.mat(L.MUD, [240, 222, 196]);
    mound(m, x, gnd(f, T, x, -0.5) - 0.2, -0.5, 1.6, 1.3, 1, 1.1, 0.8, s * 70 + x, lod ? 9 : 16, lod ? 3 : 6);
  }
  /* fallen ends lie in their own earth */ const r = rng(s * 0.7 + 0.1);
  for (let i = 0; i < 10; i++) {
    const x = 1 + r() * (w - 2),
      fr1 = r() < 0.5,
      z = fr1 ? 0.25 + r() * 0.4 : -1.4 - r() * 4.5;
    m.mat(r() < 0.7 ? L.MUD : L.BRICKMUD, [240, 222, 196]);
    const y = gnd(f, T, x, z) - 0.15,
      P = mound(m, x, y, z, 1.1 + r() * 1.5, 0.7 + r() * 0.8, 0.4 + r() * 0.6, 1.15, 0.85, r() * 90, lod ? 7 : 14, lod ? 2 : 5);
    if (lod) continue;
    m.cast = 1;
    for (let i = 0; i < 11; i++) {
      const p = P(r() * 6.28, 0.25 + r() * 0.95),
        s = 0.05 + r() * r() * 0.17;
      m.push()
        .move(p[0], Math.max(p[1], y + 0.13) + s * 0.2, p[2])
        .ry(r() * 3)
        .rx(r() - 0.5);
      m.mat(r() < 0.6 ? L.BRICKMUD : L.STONE, [246, 232, 210]).box(-s * 1.2, -s * 0.5, -s * 0.8, s * 1.2, s * 0.5, s * 0.8, 55);
      m.pop();
    }
    m.cast = 2;
  }
  if (!lod) {
    m.cast = 2;
  }
};
const yurts: Fn = (m, _o, T, lod) => {
  const f = keep(m);
  for (const x of [3.5, 11, 18.5]) roundRoom(m, x, Math.max(gnd(f, T, x, -4.5), gnd(f, T, x, -2)) + 0.1, -4.5, 2.5, lod);
  /* the sign stands beside the hotel and is read from there, with the cliff behind it; the letters are those on the real one */ m.push().move(
    26,
    gnd(f, T, 26, -21),
    -21,
  );
  ironSign(m, ['ROOF OF', 'BAMIYAN', 'HOTEL'], lod);
  m.pop();
};
export const SITES: Record<string, Fn> = {
  bakery,
  grocer,
  tinsmith,
  bolani,
  teahouse2,
  guest,
  market,
  shed,
  container,
  sackpile,
  timber,
  bricks2,
  football,
  fuel,
  station,
  shrine,
  gate2,
  gatesign,
  terminal,
  park,
  round,
  qala,
  ruin,
  yurts,
  deck,
  pier,
  foot,
  ...PLACE_FNS,
};
/** Also drawn in the far town. */
export const FAR = new Set([
  'teahouse2',
  'guest',
  'bakery',
  'grocer',
  'tinsmith',
  'shed',
  'market',
  'container',
  'fuel',
  'station',
  'shrine',
  'gate2',
  'terminal',
  'qala',
  'ruin',
  'yurts',
  'garden',
  'tunnel',
  'deck',
  'pier',
  'foot',
  ...PLACE_FAR,
]);
