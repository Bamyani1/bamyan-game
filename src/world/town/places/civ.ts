/** Public buildings from a short description: walls, floors, roof, porch, sign and one room you can walk into. */
import { L, hex, rng, signBoard, type MB, type RGB } from '../mb';
import type { Misc, Town } from '../layout';
import { TH, THINGS, gnd, inside, roofOn, shell, STEEL, type Fn, type Hole, type Skin } from './kit';
/** Thing in a room: name, x, z (inside is negative), turn, number for the thing. */
export type Put = [string, number, number, number?, number?];
export interface Room {
  x0: number;
  x1: number;
  d: number;
  h: number;
  wall: RGB;
  dado?: RGB;
  floor: number;
  ft: RGB;
  stripe?: RGB;
  things: Put[];
  /** openings on front and back lead right through the building */ thru?: boolean;
}
export interface Civ {
  /** size, total height, storeys */ w: number;
  d: number;
  h: number;
  n: number;
  skin: Skin;
  roof: 'flat' | 'hip' | 'gable';
  rc: RGB;
  edge?: RGB;
  /** windows: width, height, sill, spacing */ win: [number, number, number, number];
  /** middle of the front door, width, height */ door: [number, number, number];
  back?: number;
  porch?: [number, number];
  sign?: [string, number, number?];
  room?: Room;
  /** round-topped or pointed frames, pilasters, bands */ pil?: RGB;
  band?: RGB;
  gallery?: boolean;
  top?: Put[];
  /** roller doors instead of windows on the ground floor */ bays?: number;
  /** second sign on the back */ sign2?: boolean;
  /** white veranda along the whole front with a round room on the roof: depth */ ver?: number;
  /** depth of the base under the floor, set by the layout */ deep?: number;
}
const T0 = 0.36;
/** Openings of one side, the same for drawing and for the solid parts. */
export function holes(c: Civ, s: number, l: number): Hole[] {
  const o: Hole[] = [],
    fh = c.h / c.n,
    [ww, wh, sill, step] = c.win,
    R = c.room,
    front = s === 0,
    back = s === 2,
    D = front ? [c.door[0], c.door[1], c.door[2]] : back && c.back !== undefined ? [l - c.back, c.door[1], c.door[2]] : null;
  if (c.bays && front) {
    const bw = (l * 0.74) / c.bays;
    for (let i = 0; i < c.bays; i++) o.push({ x0: 0.5 + i * bw, x1: 0.5 + i * bw + bw - 0.5, y0: 0, y1: Math.min(3.4, fh - 0.5), t: 'g', lit: 0 });
  }
  const m = Math.max(1, Math.floor((l - 0.8) / step)),
    off = (l - m * step) / 2;
  for (let f = 0; f < c.n; f++)
    for (let i = 0; i < m; i++) {
      const cx = off + (i + 0.5) * step,
        x0 = cx - ww / 2,
        x1 = cx + ww / 2;
      if (x0 < 0.35 || x1 > l - 0.35) continue;
      if (f === 0 && D && x1 > D[0] - D[1] / 2 - 0.25 && x0 < D[0] + D[1] / 2 + 0.25) continue;
      if (f === 0 && c.bays && front && x0 < l * 0.76) continue;
      if ((s % 2 || (back && !R?.thru)) && (i * 7 + f * 3 + s) % 5 === 0) continue;
      const a = back ? l - x1 : x0,
        b = back ? l - x0 : x1,
        inR = R && f === 0 && (front || (back && R.thru));
      let see = false;
      if (inR) {
        if (a > R!.x0 + 0.1 && b < R!.x1 - 0.1) see = true;
        else if (b > R!.x0 - 0.2 && a < R!.x1 + 0.2) continue;
      }
      o.push({ x0, x1, y0: f * fh + sill, y1: f * fh + sill + wh, t: see ? 'o' : 'w', see, lit: see ? 0 : (i * 13 + f * 5 + s * 3) % 7 < 3 ? 170 : 0 });
    }
  if (D) {
    const see = (!!R && D[0] > R.x0 && D[0] < R.x1) || (back && !!R?.thru);
    o.push({ x0: D[0] - D[1] / 2, x1: D[0] + D[1] / 2, y0: 0, y1: D[2], t: see ? 'o' : 'd', see, lit: 0 });
  }
  return o;
}
/** Bays of a gallery: always odd, so no post stands before the door in the middle. */
const bayCount = (w: number) => Math.max(1, Math.round(w / 3.6)) | 1;
export function drawCiv(m: MB, o: Misc, T: Town, lod: number, c: Civ, nameId: (n: string) => number) {
  const f = [...m.f] as MB['f'],
    { w, d, h } = c,
    r = rng((w * 0.137 + d * 0.31) % 1);
  m.seed = (w * 7 + d * 13) & 254;
  shell(m, o.y, w, d, -(c.deep ?? 2.6), h, c.skin, (s, l) => holes(c, s, l), lod);
  roofOn(m, w, d, h, c.roof, c.rc, lod, c.edge);
  if (c.band && lod < 2) {
    m.mat(L.PLAIN, c.band);
    for (let i = 1; i <= c.n; i++) {
      const y = (h / c.n) * i - (i === c.n ? 0.32 : 0.12);
      m.box(-0.05, y, -d - 0.05, w + 0.05, y + 0.2, 0.05, 1 | 2 | 4 | 8 | 16 | 32);
    }
  }
  if (c.pil && lod < 2) {
    m.mat(L.PLASTER, c.pil);
    const st = c.win[3],
      n = Math.floor((w - 0.8) / st),
      off = (w - n * st) / 2;
    for (const [z, s] of [
      [0, 1],
      [-d, -1],
    ])
      for (let i = 0; i <= n; i++) {
        const x = i === 0 ? 0.16 : i === n ? w - 0.16 : off + i * st;
        if (s > 0 && Math.abs(x - c.door[0]) < c.door[1] / 2 + 0.2) continue;
        m.box(x - 0.18, -(c.deep ?? 2.6), s > 0 ? z : z - 0.12, x + 0.18, h - 0.35, s > 0 ? z + 0.12 : z, 1 | 2 | 4 | 16 | 32);
      }
  }
  // step and porch
  if (c.ver) {
    const V = c.ver,
      W: RGB = [244, 243, 238],
      b = -(c.deep ?? 2.6),
      k = 7,
      H = 3.5;
    m.mat(L.PLASTER, W);
    m.box(0, b, 0, w, 0, V, 63 - 8);
    m.box(-0.2, H, 0, w + 0.2, H + 0.65, V + 0.25);
    for (let i = 0; i <= k; i++) {
      const x = 0.3 + ((w - 0.6) * i) / k;
      m.box(x - 0.3, 0, V - 0.55, x + 0.3, H, V + 0.05, 1 | 2 | 16 | 32);
    }
    if (lod < 2)
      for (let i = 0; i < k; i++) {
        const x0 = 0.6 + ((w - 0.6) * i) / k,
          x1 = 0.3 + ((w - 0.6) * (i + 1)) / k - 0.3;
        if (x1 > c.door[0] - 3.4 && x0 < c.door[0] + 3.4) continue;
        m.box(x0, 0, V - 0.4, x1, 0.42, V - 0.1, 4 | 16 | 32);
      }
    m.box(w * 0.32, H + 0.65, V - 0.6, w * 0.7, H + 2, V - 0.3);
    m.mat(L.STONE, c.skin.tint).lathe(w * 0.68, h, -d * 0.45, [4.1, 0, 4.1, 1.7], lod ? 12 : 28);
    m.mat(L.PLASTER, W).lathe(w * 0.68, h + 1.7, -d * 0.45, [4.1, 0, 5.2, 0, 5.2, 0.7, 0, 0.75], lod ? 12 : 28);
    if (lod < 2)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283;
        m.mat(L.PLASTER, W);
        m.push()
          .move(w * 0.68, h, -d * 0.45)
          .ry(a);
        m.box(-0.18, 0, 4, 0.18, 1.7, 4.22, 1 | 2 | 16);
        m.pop();
      }
    m.mat(L.METAL, STEEL).rod(w * 0.6, h, -d * 0.45, w * 0.6, h + 6, -d * 0.45, 0.04, 5);
    if (c.sign && lod < 2) signBoard(m, nameId(c.sign[0]), w * 0.51 - 2.6, H + 0.69, w * 0.51 + 2.6, H + 1.97, V - 0.24, W, 40);
  }
  const [dx, dw, dh] = c.door;
  if (lod < 2) {
    if (c.ver) m.move(0, 0, c.ver - 1.3);
    m.mat(L.CONCRETE, [232, 226, 214]).box(dx - dw / 2 - 0.5, -2.6, 0, dx + dw / 2 + 0.5, -0.015, 1.3, 63 - 8);
    m.box(dx - dw / 2 - 0.5, -2.6, 1.3, dx + dw / 2 + 0.5, -0.17, 1.65, 63 - 8);
    if (c.ver) m.move(0, 0, 1.3 - c.ver);
    if (c.back !== undefined) {
      m.box(c.back - dw / 2 - 0.5, -2.6, -d - 1.3, c.back + dw / 2 + 0.5, -0.015, -d, 63 - 8);
      m.box(c.back - dw / 2 - 0.5, -2.6, -d - 1.65, c.back + dw / 2 + 0.5, -0.17, -d - 1.3, 63 - 8);
    }
  }
  const porch = (z: number, s: number, x: number) => {
    const [pw, pd] = c.porch!,
      y = dh + 0.35;
    m.mat(L.CONCRETE, c.edge ?? [226, 220, 206]).box(x - pw / 2, y, Math.min(z, z + s * pd), x + pw / 2, y + 0.24, Math.max(z, z + s * pd));
    m.mat(c.skin.mat, c.skin.tint, 0.96);
    for (const q of [-1, 1])
      m.box(
        x + q * (pw / 2 - 0.28) - 0.17,
        -(c.deep ?? 2.6),
        z + s * (pd - 0.45) - 0.17,
        x + q * (pw / 2 - 0.28) + 0.17,
        y,
        z + s * (pd - 0.45) + 0.17,
        63 - 8 - 4,
      );
  };
  if (c.porch && lod < 2) {
    if (!c.ver) porch(0, 1, dx);
    if (c.back !== undefined) porch(-d, -1, c.back);
  }
  if (c.gallery && lod < 2) {
    const y = h / c.n;
    m.mat(L.CONCRETE, [226, 220, 206]).box(0, y - 0.14, 0, w, y + 0.04, 1.5);
    m.mat(L.METAL, c.skin.frame);
    m.rod(0, y + 1, 1.42, w, y + 1, 1.42, 0.03, 5);
    m.rod(0, y + 0.15, 1.42, w, y + 0.15, 1.42, 0.02, 4);
    for (let x = 0.05; x < w; x += lod ? 1.2 : 0.16) m.rod(x, y + 0.15, 1.42, x, y + 1, 1.42, 0.009, 3);
    for (let x = 0.15; x < w + 0.1; x += (w - 0.3) / bayCount(w)) {
      m.mat(L.PLASTER, c.skin.tint).box(x - 0.13, -(c.deep ?? 2.6), 1.22, x + 0.13, h - 0.05, 1.48, 1 | 2 | 16 | 32);
    }
    m.mat(L.CONCRETE, [226, 220, 206]).box(-0.05, h - 0.05, 0, w + 0.05, h + 0.14, 1.6);
  }
  // sign
  if (c.sign && lod < 2) {
    const [n, sw, sy] = c.sign,
      y = sy ?? h + 0.5,
      sg = (x: number) => {
        signBoard(m, nameId(n), x - sw / 2, y, x + sw / 2, y + sw / 4, c.gallery ? 1.72 : 0.12, STEEL, 60);
        m.mat(L.METAL, [150, 152, 150]).box(x - sw / 2, y, c.gallery ? 1.6 : 0.02, x + sw / 2, y + sw / 4, c.gallery ? 1.66 : 0.06);
        if (y > h - 0.2) for (const q of [-0.4, 0.4]) m.rod(x + q * sw, h - 0.3, -0.03, x + q * sw, y + sw / 4, -0.03, 0.035, 5);
      };
    if (!c.ver) sg(Math.max(sw / 2 + 0.2, Math.min(w - sw / 2 - 0.2, dx)));
    if (c.sign2) {
      m.push().move(w, 0, -d).ry(Math.PI);
      sg(w - (c.back ?? w / 2));
      m.pop();
    }
  }
  // open door leaves
  const R = c.room;
  if (R && !lod) {
    const F = holes(c, 0, w),
      B = R.thru ? holes(c, 2, w).map((q) => ({ ...q, x0: w - q.x1, x1: w - q.x0 })) : null;
    inside(
      m,
      R.x0,
      R.x1,
      R.d,
      R.h,
      F,
      B ? B.map((q) => ({ ...q, x0: q.x0 - R.x0, x1: q.x1 - R.x0 })).filter((q) => q.see && q.x0 > 0 && q.x1 < R.x1 - R.x0) : null,
      R.wall,
      R.floor,
      R.ft,
      R.dado,
      undefined,
      R.stripe,
    );
    m.glow = 70;
    const leaf = (x: number, z: number, yaw: number, l: number) => {
      m.push().move(x, 0, z).ry(yaw);
      if (dw > 1.5) {
        sash(m, l, dh, c.skin.frame);
      } else {
        m.mat(L.DOORMETAL, c.skin.dtint ?? c.skin.frame).ubox(0, 0.02, -0.025, l, dh - 0.03, 0.025, 63);
      }
      m.pop();
    };
    leaf(dx - dw / 2 + 0.03, -T0, Math.PI * 0.48, dw > 1.5 ? dw / 2 : dw - 0.08);
    if (dw > 1.5) {
      leaf(dx + dw / 2 - 0.03, -T0, Math.PI * 0.52, dw / 2);
    }
    for (const [k, x, z, t = 0, a = 0] of R.things) {
      m.push().move(x, 0, z).ry(t);
      m.glow = 130;
      m.cast = 0;
      THINGS[k].draw(m, rng((x * 0.317 + z * 0.71 + 9) % 1), 0, a, T, o);
      m.pop();
    }
    m.cast = 0;
    const n = Math.max(1, Math.round((R.x1 - R.x0) / 4.5));
    for (let i = 0; i < n; i++) {
      const x = R.x0 + ((R.x1 - R.x0) * (i + 0.5)) / n;
      m.mat(L.PLAIN, [240, 240, 236]).glow = 200;
      m.box(x - 0.62, R.h - 0.09, -R.d / 2 - 0.08, x + 0.62, R.h - 0.01, -R.d / 2 + 0.08);
    }
    m.glow = 0;
    m.cast = 2;
  }
  // things on a flat roof
  if (c.top)
    for (const [k, x, z, t = 0] of c.top) {
      m.push()
        .move(x, h + 0.02, z)
        .ry(t);
      if (k === 'solar') {
        if (lod < 2) {
          m.push().move(0, 0.42, 0).rx(0.55);
          m.mat(L.SOLAR).quad(-1, 0.02, 0.6, 1, 0.02, 0.6, 1, 0.02, -0.6, -1, 0.02, -0.6);
          m.mat(L.METAL, STEEL).box(-1.02, -0.03, -0.62, 1.02, 0.01, 0.62);
          m.solid([-1, 0.02, 0.6, 1, 0.02, 0.6, 1, 0.02, -0.6, -1, 0.02, -0.6]);
          m.pop();
          m.solid([-1, 0, 0.5, 1, 0, 0.5, 1, 0, -0.5, -1, 0, -0.5], true);
        }
      } else if (k === 'tank') {
        m.solidRound(0.62, 1.6);
        m.mat(L.PLAIN, hex([0x2c4f86, 0x20242a, 0xd6d8d4][(r() * 3) | 0])).lathe(
          0,
          0.3,
          0,
          lod
            ? [0.6, 0, 0.6, 1.1, 0, 1.3]
            : [
                0.58, 0, 0.62, 0.06, 0.62, 0.4, 0.6, 0.43, 0.62, 0.46, 0.62, 0.86, 0.6, 0.89, 0.62, 0.92, 0.62, 1.15, 0.45, 1.28, 0.17, 1.33, 0.17, 1.4, 0,
                1.41,
              ],
          lod ? 7 : 16,
        );
        m.mat(L.METAL, [130, 126, 120]).box(-0.55, 0, -0.55, 0.55, 0.3, 0.55);
      } else if (k === 'yurt') {
        const n = lod ? 9 : 20;
        m.mat(L.CLOTH, [226, 218, 200]).lathe(0, 0, 0, [2, 0, 2.05, 1.5, 1.2, 2.3, 0.35, 2.65, 0.3, 2.75, 0, 2.78], n);
        m.mat(L.CARPET, [240, 110, 96]).lathe(0, 1.2, 0, [2.06, 0, 2.08, 0.25], n);
        m.mat(L.DOORWOOD).face(-0.45, 0, 0.45, 1.55, 2.06);
      } else if (k === 'hut') {
        m.mat(L.MUD, [250, 240, 224]).box(-1.7, 0, -1.4, 1.7, 2.2, 1.4);
        m.mat(L.ROOF).box(-1.85, 2.2, -1.55, 1.85, 2.38, 1.55);
        m.mat(L.DOORWOOD).face(-0.45, 0, 0.4, 1.75, 1.41);
        m.mat(L.WINWOOD, [110, 150, 160]).face(0.7, 0.8, 1.35, 1.5, 1.41);
      } else if (k === 'dish' && lod < 2) {
        m.mat(L.METAL, [140, 140, 138]).rod(0, 0, 0, 0, 0.9, 0, 0.03, 5);
        m.push().move(0, 1, 0.05).rx(0.75);
        m.mat(L.METAL, [225, 224, 218]).lathe(0, 0, 0, [0.02, 0, 0.3, 0.04, 0.55, 0.14, 0.72, 0.26], 14);
        m.lathe(0, 0, 0, [0.72, 0.26, 0.55, 0.15, 0.3, 0.05, 0, 0.01], 14);
        m.pop();
      }
      m.pop();
    }
  m.f = f;
  void gnd;
}
/** Glass door leaf from its hinge along local x. */
function sash(m: MB, l: number, h: number, c: RGB) {
  m.mat(L.PLAIN, c);
  m.box(0, 0.03, -0.025, 0.06, h - 0.04, 0.025);
  m.box(l - 0.06, 0.03, -0.025, l, h - 0.04, 0.025);
  for (const y of [0.03, 0.85, h - 0.1]) m.box(0, y, -0.025, l, y + 0.06, 0.025);
  m.box(0.06, 0.09, -0.01, l - 0.06, 0.85, 0.01);
}
type F = { x: number; z: number; ax: number; az: number; w: number };
/** Solid parts, floor and lamps of a building. */
export function solidCiv(T: Town, f: F, y: number, c: Civ) {
  const { w, d, h } = c,
    yaw = Math.atan2(-f.az, f.ax),
    B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      if (x1 - x0 > 0.02 && y1 - y0 > 0.02 && z1 - z0 > 0.02) T.fbox(f, x0, y + y0, z0, x1, y + y1, z1);
    },
    at = (x: number, z: number): [number, number] => [f.x + f.ax * x - f.az * z, f.z + f.az * x + f.ax * z];
  const [dx, dw, dh] = c.door,
    R = c.room,
    top = h + (c.roof === 'flat' ? 0.4 : 0.1);
  B(0, -(c.deep ?? 2.6), -d, w, 0, 0);
  const step = (x: number, z0: number, s: number) => {
    B(x - dw / 2 - 0.5, -2.6, Math.min(z0, z0 + s * 1.3), x + dw / 2 + 0.5, -0.015, Math.max(z0, z0 + s * 1.3));
    B(x - dw / 2 - 0.5, -2.6, Math.min(z0 + s * 1.3, z0 + s * 1.65), x + dw / 2 + 0.5, -0.17, Math.max(z0 + s * 1.3, z0 + s * 1.65));
    const [a, b] = at(x, z0 + s * 0.7);
    T.floor(a, b, f.ax, f.az, dw / 2 + 0.5, 0.75, y);
    if (c.porch)
      for (const q of [-1, 1]) {
        const px = x + q * (c.porch[0] / 2 - 0.28),
          pz = z0 + s * (c.porch[1] - 0.45);
        B(px - 0.17, -2.6, pz - 0.17, px + 0.17, dh, pz + 0.17);
      }
    const [lx, lz] = at(x, z0 + s * 1.2);
    T.out.lamps.push(lx, y + dh, lz);
  };
  if (c.ver) {
    const V = c.ver;
    B(0, -(c.deep ?? 2.6), 0, w, 0, V);
    B(dx - dw / 2 - 0.5, -2.6, V, dx + dw / 2 + 0.5, -0.17, V + 0.35);
    const [a, b] = at(w / 2, V / 2);
    T.floor(a, b, f.ax, f.az, w / 2, V / 2 + 0.02, y);
    for (let i = 0; i <= 7; i++) {
      const x = 0.3 + ((w - 0.6) * i) / 7;
      B(x - 0.3, 0, V - 0.55, x + 0.3, 3.5, V + 0.05);
      if (i === 7) break;
      const x0 = x + 0.3,
        x1 = x + (w - 0.6) / 7 - 0.3;
      if (!(x1 > dx - 3.4 && x0 < dx + 3.4)) B(x0, 0, V - 0.4, x1, 0.42, V - 0.1);
    }
    B(-0.2, 3.5, 0, w + 0.2, 4.15, V + 0.25);
    for (const x of [w * 0.2, w * 0.5, w * 0.8]) {
      const [p, q] = at(x, V / 2);
      T.out.lamps.push(p, y + 3.2, q);
    }
  } else step(dx, 0, 1);
  if (c.back !== undefined) step(c.back, -d, -1);
  if (c.gallery) for (let x = 0.15; x < w + 0.1; x += (w - 0.3) / bayCount(w)) B(x - 0.13, -2.6, 1.22, x + 0.13, h, 1.48);
  if (!R) {
    B(0, 0, -d, w, top, 0);
    return;
  }
  B(0, 0, -d, R.x0, top, 0);
  B(R.x1, 0, -d, w, top, 0);
  B(R.x0, R.h, -d, R.x1, top, 0);
  if (!R.thru) B(R.x0, 0, -d, R.x1, R.h, -R.d + 0.2);
  const wall = (z0: number, z1: number, x: number) => {
    B(R.x0, 0, z0, x - dw / 2, R.h, z1);
    B(x + dw / 2, 0, z0, R.x1, R.h, z1);
    B(x - dw / 2, dh, z0, x + dw / 2, R.h, z1);
  };
  wall(-T0, 0, dx);
  if (R.thru) {
    if (c.back === undefined) B(R.x0, 0, -d, R.x1, R.h, -d + T0);
    else wall(-d, -d + T0, c.back);
  }
  const D = R.thru ? d : R.d,
    [fx, fz] = at((R.x0 + R.x1) / 2, -D / 2);
  T.floor(fx, fz, f.ax, f.az, (R.x1 - R.x0) / 2, D / 2 + 0.02, y);
  for (const [k, x, z, t = 0] of R.things) {
    const s = THINGS[k].s;
    if (!s) continue;
    const [a, b] = at(x, z);
    T.box(a, y + s[1] / 2, b, s[0], s[1] / 2, s[2], yaw + t);
  }
  const n = Math.max(1, Math.round((R.x1 - R.x0) / 6));
  for (let i = 0; i < n; i++) {
    const [a, b] = at(R.x0 + ((R.x1 - R.x0) * (i + 0.5)) / n, -D / 2);
    T.out.lamps.push(a, y + R.h - 0.4, b);
    T.out.rooms.push(a, y + R.h - 0.4, b);
  }
}
void TH;
export type { Fn };
