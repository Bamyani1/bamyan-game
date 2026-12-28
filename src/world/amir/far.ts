/** The hills around the lakes out to 25 km, from far.bin and far.webp (tools/geo/amir.py). Loaded on the first trip. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { divide } from '../../core/parts';
import { inflate, TILE, tileAt, tileKey, edgeOf } from '../valley/format';
import { lightHeight } from '../valley/light';
import { ROW } from './data';
import { get } from '../../core/get';
/** Middle, knots per side and metres between them, as the tool writes them. */
const X0 = 2560,
  Z0 = 17408,
  N = 1025,
  GAP = 50,
  HALF = ((N - 1) * GAP) / 2;
/** heights: two f32 for lowest and highest, then low and high bytes of the differences to the knots beside and above */
function heights(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset),
    lo = v.getFloat32(0, true),
    k = (v.getFloat32(4, true) - lo) / 65535,
    S = N * N,
    q = new Uint16Array(S),
    h = new Float32Array(S);
  for (let o = 0; o < S; o++) {
    const up = o >= N ? q[o - N] : 0,
      left = o % N ? q[o - 1] : 0,
      corner = o >= N && o % N ? q[o - N - 1] : 0;
    q[o] = b[8 + o] + (b[8 + S + o] << 8) + up + left - corner;
    h[o] = lo + q[o] * k;
  }
  return h;
}
/** Lines of the grid along one axis: every 128 m beside the tiles, on their edges and corners, wider out to the end. a, b: the tiles' first and last edge. */
function lines(a: number, b: number, mid: number) {
  const out: number[] = [],
    A = a - 2 * TILE,
    B = b + 2 * TILE;
  for (let x = A; x <= B; x += 128) out.push(x);
  for (const s of [-1, 1]) {
    let x = s < 0 ? A : B,
      d = 140;
    const end = mid + s * HALF;
    while (Math.abs(end - x) > d * 1.6) {
      x += s * d;
      d = Math.min(420, d * 1.06);
      out.push(x);
    }
    out.push(end);
  }
  return out.sort((p, q) => p - q);
}
export async function farHills(g: Game) {
  const base = `${import.meta.env.BASE_URL}data/amir/`,
    L = g.world.light!,
    [h, ct] = await Promise.all([
      get(base + 'far.bin')
        .then((r) => {
          if (!r.ok) throw new Error('far.bin ' + r.status);
          return inflate(r);
        })
        .then(heights),
      new THREE.TextureLoader().loadAsync(base + 'far.webp'),
    ]);
  const at = (x: number, z: number) => {
    const a = Math.min(N - 1.001, Math.max(0, (x - X0 + HALF) / GAP)),
      b = Math.min(N - 1.001, Math.max(0, (z - Z0 + HALF) / GAP)),
      i = a | 0,
      k = b | 0,
      u = a - i,
      w = b - k,
      o = k * N + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - w) + (h[o + N] * (1 - u) + h[o + N + 1] * u) * w;
  };
  const mine = g.world.valley!.tiles.filter((t) => t[1] >= ROW),
    tiles = new Set(mine.map(([i, k]) => tileKey(i, k))),
    has = (x: number, z: number) => tiles.has(tileKey(tileAt(x), tileAt(z)));
  const I = mine.map((t) => t[0]),
    K = mine.map((t) => t[1]),
    xs = lines(edgeOf(Math.min(...I)), edgeOf(Math.max(...I) + 1), X0),
    zs = lines(edgeOf(Math.min(...K)), edgeOf(Math.max(...K) + 1), Z0),
    W = xs.length,
    H = zs.length,
    p = new Float32Array(W * H * 3);
  /** Height of the tiles at a corner or edge, null away from them: the light layer has every 128 m knot exactly. */
  const rim = (x: number, z: number) => {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      if (has(x + a, z + b)) return lightHeight(L, x + a * 1e-3, z + b * 1e-3);
    return null;
  };
  // the hills meet the tiles exactly; the small difference fades out over the next few knots
  const off = new Float32Array(W * H),
    seen = new Uint8Array(W * H);
  for (let k = 0; k < H; k++)
    for (let i = 0; i < W; i++) {
      const y = rim(xs[i], zs[k]);
      if (y !== null) {
        off[k * W + i] = y - at(xs[i], zs[k]);
        seen[k * W + i] = 1;
      }
    }
  for (let n = 0; n < 6; n++) {
    const was = seen.slice();
    for (let k = 1; k < H - 1; k++)
      for (let i = 1; i < W - 1; i++) {
        const o = k * W + i;
        if (was[o]) continue;
        let s = 0,
          c = 0;
        for (const d of [-1, 1, -W, W])
          if (was[o + d]) {
            s += off[o + d];
            c++;
          }
        if (c) {
          off[o] = (s / c) * 0.72;
          seen[o] = 1;
        }
      }
  }
  for (let k = 0; k < H; k++)
    for (let i = 0; i < W; i++) {
      const o = k * W + i;
      p[o * 3] = xs[i];
      p[o * 3 + 1] = at(xs[i], zs[k]) + off[o];
      p[o * 3 + 2] = zs[k];
    }
  const ix: number[] = [],
    key: number[] = [];
  for (let k = 0; k < H - 1; k++)
    for (let i = 0; i < W - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2,
        z = (zs[k] + zs[k + 1]) / 2;
      if (has(x, z)) continue;
      const a = k * W + i,
        q = Math.min(7, Math.floor((z - Z0 + HALF) / (HALF / 4))) * 8 + Math.min(7, Math.floor((x - X0 + HALF) / (HALF / 4)));
      ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
      key.push(q, q);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  {
    const r = divide(p, ix, [ix.length], Uint16Array.from(key), 64);
    geo.setIndex(new THREE.BufferAttribute(r.i, 1));
    geo.userData.parts = r.parts;
  }
  /* where a slope comes near the top of its hill: there the photos show a wall of rock, which 50 m knots smooth away */
  const cap = new Uint8Array(N * N);
  {
    const R = 7,
      pass = (a: Float32Array, step: number, s: number) => {
        const o = new Float32Array(N * N);
        for (let k = 0; k < N; k++)
          for (let i = 0; i < N; i++) {
            const p = step === 1 ? i : k,
              q = k * N + i;
            let b = a[q];
            for (let e = Math.max(-R, -p); e <= Math.min(R, N - 1 - p); e++) {
              const v = a[q + e * step];
              if (s * v > s * b) b = v;
            }
            o[q] = b;
          }
        return o;
      };
    const hi = pass(pass(h, 1, 1), N, 1),
      lo = pass(pass(h, 1, -1), N, -1);
    for (let o = 0; o < N * N; o++) {
      const r = hi[o] - lo[o],
        t = (h[o] - lo[o]) / (r || 1),
        s = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
      cap[o] = 255 * s(70, 150, r) * s(0.55, 0.68, t) * (1 - s(0.86, 0.97, t));
    }
  }
  const nd = new Uint8Array(N * N * 4);
  for (let k = 0, o = 0; k < N; k++)
    for (let i = 0; i < N; i++, o++) {
      const x = (h[i ? o - 1 : o] - h[i < N - 1 ? o + 1 : o]) / (2 * GAP),
        z = (h[k ? o - N : o] - h[k < N - 1 ? o + N : o]) / (2 * GAP),
        q = 1 / Math.hypot(x, 1, z);
      nd[o * 4] = x * q * 127.5 + 127.5;
      nd[o * 4 + 1] = q * 255;
      nd[o * 4 + 2] = z * q * 127.5 + 127.5;
      nd[o * 4 + 3] = cap[o];
    }
  const nt = new THREE.DataTexture(nd, N, N);
  nt.minFilter = nt.magFilter = THREE.LinearFilter;
  nt.needsUpdate = true;
  ct.colorSpace = THREE.SRGBColorSpace;
  ct.flipY = false;
  ct.anisotropy = 8;
  ct.needsUpdate = true;
  /* the card that works out the gullies does one picture at a time */ while (g.terrain.gullies.busy) await new Promise((r) => setTimeout(r, 30));
  const mat = g.terrain.farLook(nt, ct, HALF, [X0, Z0], 0.25),
    m = new THREE.Mesh(geo, mat);
  m.name = 'far';
  m.frustumCulled = false;
  g.engine.view.divide(m);
  return { mesh: m, mat, own: [nt, ct] };
}
