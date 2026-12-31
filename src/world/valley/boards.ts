/** Name boards beside the roads into the villages, and street signs at the crossings of a city, in Dari and English. Only real names: each one in valley.json and city/<id>/streets.json has its source. */
import * as THREE from 'three';
import { here } from '../../city';
import type { Game } from '../../core/types';
import { divide } from '../../core/parts';
import { middleOf, tileAt, tileKey } from './format';
const W = 384,
  H = 192,
  COLS = 4,
  /** board, metres */ BW = 1.9,
  BH = 0.95,
  FOOT = 1.55;
interface Board {
  x: number;
  y: number;
  z: number;
  yaw: number;
  n: number;
}
/** A street sign: width, height of its plate, metres over the ground, and between two of the same street. */
const SW = 1.3,
  SH = 0.65,
  SY = 2.3,
  APART = 230;
/** Where the boards stand: on the right of the road, a little before the first houses, seen by those who drive in. */
function spots(g: Game, names: { x: number; z: number }[]): Board[] {
  const w = g.world,
    out: Board[] = [];
  /** in or right beside a river */ const wet = (x: number, z: number) =>
    w.valley!.rivers.some(({ w: wide, p }) => {
      for (let e = 0; e < p.length - 3; e += 2) {
        const ax = p[e],
          az = p[e + 1],
          ux = p[e + 2] - ax,
          uz = p[e + 3] - az,
          t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
        if (Math.hypot(ax + ux * t - x, az + uz * t - z) < wide / 2 + 3) return true;
      }
      return false;
    });
  /** a trunk in it, or right before it */ const trunk = (x: number, z: number, fx: number, fz: number) => {
    const L = w.light!,
      t = L.tiles.get(tileKey(tileAt(x), tileAt(z)));
    if (t)
      for (let e = t.from * 6; e < (t.from + t.n) * 6; e += 6) {
        const a = L.trees[e] - x,
          b = L.trees[e + 2] - z,
          f = a * fx + b * fz;
        if (f > -1.5 && f < 12 && Math.abs(a * fz - b * fx) < 1.6) return true;
      }
    return false;
  };
  const free = (x: number, z: number) => {
    const t = w.light?.tiles.get(tileKey(tileAt(x), tileAt(z)));
    if (!t) return false;
    const X = x - middleOf(t.i),
      Z = z - middleOf(t.k),
      h = t.houses;
    for (let e = 0; e < h.length; e += 7) if (Math.hypot(h[e] / 16 - X, h[e + 1] / 16 - Z) < Math.hypot(h[e + 2], h[e + 3]) / 16 + 2.5) return false;
    const r = w.nearestRoad(x, z, 14);
    return (!r || r.dist > r.road.w / 2 + 0.7) && !out.some((b) => Math.hypot(b.x - x, b.z - z) < 60);
  };
  names.forEach((v, n) => {
    const r = w.nearestRoad(v.x, v.z, 520, 5) ?? w.nearestRoad(v.x, v.z, 360, 3);
    if (!r) return;
    const p = r.road.p,
      m = p.length / 3,
      at = r.k / 3;
    for (const s of [-1, 1])
      for (let i = at + s, L = 0; i > 0 && i < m - 1; i += s) {
        const x = p[i * 3],
          z = p[i * 3 + 2];
        L += Math.hypot(x - p[(i - s) * 3], z - p[(i - s) * 3 + 2]);
        if (L > 520) break;
        if (L < 130 || Math.hypot(x - v.x, z - v.z) < 150) continue;
        let dx = p[(i - s) * 3] - x,
          dz = p[(i - s) * 3 + 2] - z;
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        const o = r.road.w / 2 + 1.5,
          X = x - dz * o,
          Z = z + dx * o;
        if (!free(X, Z) || trunk(X, Z, -dx, -dz) || wet(X, Z)) continue;
        out.push({ x: X, y: p[i * 3 + 1], z: Z, yaw: Math.atan2(-dx, -dz), n });
        break;
      }
  });
  return out;
}
/** Street signs: on the right of a named street, a few steps in from a crossing, turned to those who come from there. */
function corners(g: Game, names: string[]): Board[] {
  const w = g.world,
    J = w.valley!,
    out: Board[] = [],
    meet = new Map<number, Set<string>>(),
    big = new Map<number, number>();
  for (const r of J.roads)
    for (const e of [r.a, r.b]) {
      const l = meet.get(e);
      l ? l.add(r.en ?? '') : meet.set(e, new Set([r.en ?? '']));
      big.set(e, Math.max(big.get(e) ?? 0, r.w));
    }
  const clear = (x: number, z: number) => {
    const t = w.light?.tiles.get(tileKey(tileAt(x), tileAt(z)));
    if (!t) return false;
    const h = t.houses;
    for (let e = 0; e < h.length; e += 7) {
      const a = x - middleOf(t.i) - h[e] / 16,
        b = z - middleOf(t.k) - h[e + 1] / 16,
        q = (h[e + 4] / 10000) * Math.PI * 2,
        c = Math.cos(q),
        s = Math.sin(q);
      if (Math.min(Math.max(Math.abs(a * c + b * s) - h[e + 2] / 16, Math.abs(b * c - a * s) - h[e + 3] / 16), Math.max(Math.abs(a * c - b * s) - h[e + 2] / 16, Math.abs(b * c + a * s) - h[e + 3] / 16)) < 0.9) return false;
    }
    const r = w.nearestRoad(x, z, 24);
    return (!r || r.dist > r.road.w / 2 + 0.5) && w.tarAt(x, z) < 0 && !w.wetAt(x, z);
  };
  for (const r of J.roads) {
    const n = names.indexOf(r.en ?? '');
    if (n < 0) continue;
    const p = r.p,
      m = p.length / 3;
    for (const end of [0, 1]) {
      if ((meet.get(end ? r.b : r.a)?.size ?? 0) < 2) continue;
      const at = (i: number) => (end ? m - 1 - i : i) * 3,
        from = Math.max(6, big.get(end ? r.b : r.a)! / 2 + 4);
      let l = 0,
        i = 1;
      for (; i < m; i++) {
        l += Math.hypot(p[at(i)] - p[at(i - 1)], p[at(i) + 2] - p[at(i - 1) + 2]);
        if (l >= from) break;
      }
      if (i >= m || l > from + 14) continue;
      const k = at(i),
        o = at(i - 1),
        dx = (p[k] - p[o]) / (Math.hypot(p[k] - p[o], p[k + 2] - p[o + 2]) || 1),
        dz = (p[k + 2] - p[o + 2]) / (Math.hypot(p[k] - p[o], p[k + 2] - p[o + 2]) || 1);
      if (out.some((b) => Math.hypot(b.x - p[k], b.z - p[k + 2]) < (b.n === n ? APART : 14))) continue;
      for (const s of [1, -1]) {
        const e = r.w / 2 + 1,
          x = p[k] - dz * e * s,
          z = p[k + 2] + dx * e * s;
        if (!clear(x, z)) continue;
        out.push({ x, y: w.heightAt(x, z), z, yaw: Math.atan2(-dx, -dz), n });
        break;
      }
    }
  }
  return out;
}
function picture(names: { n: string; d: string }[]) {
  const rows = Math.ceil((names.length + 1) / COLS),
    c = document.createElement('canvas'),
    x = c.getContext('2d')!;
  c.width = W * COLS;
  c.height = H * rows;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = false;
  const draw = () => {
    x.fillStyle = '#8d8a82';
    x.fillRect(0, 0, c.width, c.height);
    names.forEach(({ n, d }, i) => {
      const X = ((i + 1) % COLS) * W,
        Y = Math.floor((i + 1) / COLS) * H,
        fit = (s: string, f: (px: number) => string, px: number) => {
          do x.font = f(px);
          while (x.measureText(s).width > W - 56 && (px -= 2) > 14);
        };
      x.save();
      x.beginPath();
      x.rect(X, Y, W, H);
      x.clip();
      x.translate(X, Y);
      x.fillStyle = here?.signs ? '#1d5f43' : '#2a5a94';
      x.fillRect(0, 0, W, H);
      x.strokeStyle = '#e9e6da';
      x.lineWidth = 5;
      x.strokeRect(9, 9, W - 18, H - 18);
      x.fillStyle = '#f0ede2';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.direction = 'rtl';
      fit(d, (q) => `700 ${q}px Vazirmatn, Tahoma, sans-serif`, 66);
      x.fillText(d, W / 2, 78);
      x.direction = 'ltr';
      fit(n, (q) => `700 ${q}px "Alegreya Sans", Verdana, sans-serif`, d ? 38 : 56);
      x.fillText(n, W / 2, d ? 147 : H / 2 + 3);
      // sun, dust and a few dents
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(226,214,190,.2)');
      g.addColorStop(0.5, 'rgba(200,180,150,.06)');
      g.addColorStop(1, 'rgba(150,124,90,.4)');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      for (let k = 0; k < 60; k++) {
        const a = (k * 7919 + i * 311) % W,
          b = (k * 5381 + i * 97) % H;
        x.fillStyle = k % 9 ? 'rgba(214,200,172,.16)' : 'rgba(110,64,36,.5)';
        x.fillRect(a, b, 1 + (k % 4), 2 + ((k * 13) % 9));
      }
      x.restore();
    });
    t.needsUpdate = true;
  };
  draw();
  void Promise.all([document.fonts.load('700 62px Vazirmatn', 'بامیان'), document.fonts.load('700 38px "Alegreya Sans"', 'Bamyan')]).then(draw, () => {});
  return { t, rows };
}
/** All boards as one mesh; far ones are left out. */
export function nameBoards(g: Game): THREE.Mesh | null {
  const w = g.world,
    J = w.valley;
  if (!J) return null;
  const town = here?.signs,
    a0 = town ? SW : BW,
    b0 = town ? SH : BH,
    foot = town ? SY : FOOT;
  const names = town
    ? Object.entries(town).map(([n, d]) => ({ n, d, x: 0, z: 0 }))
    : J.places
      .filter((p) => p.t.place === 'village' && p.d && w.light?.tiles.has(tileKey(tileAt(p.x), tileAt(p.z))))
      .map((p) => ({ n: p.n, d: p.d!, x: p.x, z: p.z })),
    L = town ? corners(g, Object.keys(town)) : spots(g, names);
  if (!L.length) return null;
  const { t, rows } = picture(names),
    p: number[] = [],
    nm: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    key: number[] = [];
  L.forEach((b, q) => {
    const c = Math.cos(b.yaw),
      s = Math.sin(b.yaw),
      quad = (P: number[][], n: number[], U: number[][]) => {
        const o = p.length / 3;
        P.forEach(([x, y, z], i) => {
          p.push(b.x + x * c + z * s, b.y + y, b.z - x * s + z * c);
          nm.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
          uv.push(U[i][0], U[i][1]);
        });
        ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
        key.push(q, q);
      };
    const u = ((b.n + 1) % COLS) / COLS,
      v = Math.floor((b.n + 1) / COLS) / rows,
      e = 1.5 / (W * COLS),
      f = 1.5 / (H * rows),
      g4 = Array.from({ length: 4 }, () => [0.1 / COLS, 0.5 / rows]),
      a = a0 / 2,
      y0 = foot,
      y1 = foot + b0;
    quad(
      [
        [-a, y0, 0],
        [a, y0, 0],
        [a, y1, 0],
        [-a, y1, 0],
      ],
      [0, 0, 1],
      [
        [u + e, v + 1 / rows - f],
        [u + 1 / COLS - e, v + 1 / rows - f],
        [u + 1 / COLS - e, v + f],
        [u + e, v + f],
      ],
    );
    quad(
      [
        [a, y0, -0.02],
        [-a, y0, -0.02],
        [-a, y1, -0.02],
        [a, y1, -0.02],
      ],
      [0, 0, -1],
      /* a street sign has its name on both sides */ town
        ? [
            [u + e, v + 1 / rows - f],
            [u + 1 / COLS - e, v + 1 / rows - f],
            [u + 1 / COLS - e, v + f],
            [u + e, v + f],
          ]
        : g4,
    );
    for (const x of town ? [0] : [-0.62, 0.62]) {
      const r = 0.032,
        z = town ? -0.01 : -0.055;
      for (const [nx, nz] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ])
        quad(
          [
            [-1, -1.2],
            [1, -1.2],
            [1, town ? y0 + 0.02 : y1 - 0.06],
            [-1, town ? y0 + 0.02 : y1 - 0.06],
          ].map(([m, y]) => [x + nx * r + nz * r * m, y, z + nz * r - nx * r * m]),
          [nx, 0, nz],
          g4,
        );
    }
    g.physics.stream(b.x, b.z, 1.2, () => g.physics.boxDesc(b.x, b.y + 1.2, b.z, town ? 0.05 : 0.75, 1.3, 0.06, b.yaw));
  });
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const r = divide(p, ix, [ix.length], Uint16Array.from(key), L.length);
  G.setIndex(new THREE.BufferAttribute(r.i, 1));
  G.userData.parts = r.parts;
  G.computeBoundingSphere();
  const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ name: 'name_boards', map: t, roughness: 0.62, metalness: 0.08 })),
    cam = g.camera.position;
  m.name = 'name_boards';
  m.userData.boards = L.map((b) => ({ ...b, name: names[b.n].n }));
  m.castShadow = m.receiveShadow = true;
  g.engine.view.divide(m, (k, _g, pass) => Math.hypot(L[k].x - cam.x, L[k].z - cam.z) < (pass < 0 ? (town ? 160 : 420) : 60));
  return m;
}
