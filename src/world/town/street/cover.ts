/** Covered lanes of a city with domed houses: the dalan, a brick vault under a room that joins two houses, and in the bazaar mats and cloth on poles from wall to wall.
 * That there are many is known (Samimi, Ando, Kawish 2017 and 2018); the open map shows only one, so where they stand follows a rule: a narrow lane between two houses. */
import { here } from '../../../city';
import type { Misc, Town } from '../layout';
import { BURNT, EARTH } from '../yards/palette';
import { L, noise3, pick, rng, TILE, type MB, type RGB } from '../mb';
const hash = (x: number, z: number, k: number) => Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233 + k) * 43758.5453) % 1;
/** Metres from the middle of the lane to the wall beside it, and the house it belongs to. */
function side(T: Town, x: number, z: number, nx: number, nz: number, far: number): [number, number] | null {
  for (let d = 0.6; d < far; d += 0.12) {
    const h = T.houseAt(x + nx * d, z + nz * d);
    if (h >= 0) return [d, h];
  }
  return null;
}
export function covers(T: Town, X: number, Z: number) {
  if (!T.houses.some((H) => H.dome)) return;
  const shops: number[] = [];
  for (const s of here.streets ?? []) for (let q = 0; q < s.p.length - 1; q += 2) shops.push(s.p[q] - X, s.p[q + 1] - Z);
  const market = (x: number, z: number) => {
      for (let q = 0; q < shops.length; q += 2) if (Math.hypot(shops[q] - x, shops[q + 1] - z) < 90) return true;
      return false;
    },
    done: number[] = [];
  for (const r of T.m.j.roads) {
    if (r.w > 5.6 || !/residential|service|unclassified|path|footway|living/.test(r.cls)) continue;
    for (let q = 0; q + 5 < r.p.length; q += 3) {
      const x0 = r.p[q],
        z0 = r.p[q + 2],
        dx = r.p[q + 3] - x0,
        dz = r.p[q + 5] - z0,
        l = Math.hypot(dx, dz);
      if (l < 0.5) continue;
      const tx = dx / l,
        tz = dz / l,
        n = Math.max(1, Math.round(l / 4));
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) * l) / n,
          x = x0 + tx * s,
          z = z0 + tz * s,
          u = hash(x + X, z + Z, 1),
          v = hash(x + X, z + Z, 2),
          bazaar = market(x, z);
        if (u > (bazaar ? 0.6 : 0.55) * Math.min(1, l / n / 4)) continue;
        const a = 2.2 + v * 1.2,
          far = bazaar ? 5 : 3.4,
          S = [-a, 0, a].map((e) => [side(T, x + tx * e, z + tz * e, -tz, tx, far), side(T, x + tx * e, z + tz * e, tz, -tx, far)]);
        if (S.some(([p, o]) => !p || !o)) continue;
        const own = T.edge(x, z).id,
          R = S.map((p) => p[0]![0]),
          M = S.map((p) => p[1]![0]),
          A = T.houses[S[1][0]![1]],
          B = T.houses[S[1][1]![1]],
          roof = Math.min(A.y + A.h, B.y + B.h),
          hi = Math.max(...[-a, 0, a].map((e) => T.height(x + tx * e, z + tz * e))),
          lo = Math.min(...[-a, 0, a].map((e) => T.height(x + tx * e, z + tz * e))),
          wide = Math.min(...R) + Math.min(...M);
        if (
          roof < hi + 2.7 ||
          wide < 2.4 ||
          hi - lo > 0.8 ||
          done.some((_, i) => !(i & 1) && Math.hypot(done[i] - x, done[i + 1] - z) < (bazaar ? 6.4 : 26)) ||
          T.edge(x, z, undefined, (id) => id === own).d < 1.5
        )
          continue;
        const kind = !bazaar && (A.dome || B.dome) && Math.max(...R, ...M) - Math.min(...R, ...M) < 1.1 ? 'dalan' : bazaar ? 'mats' : '';
        if (!kind) continue;
        done.push(x, z);
        const mid = (Math.min(...R) - Math.min(...M)) / 2,
          half = wide / 2,
          cx = x - tz * mid,
          cz = z + tx * mid,
          yaw = Math.atan2(-tz, tx),
          out = Math.max(...R, ...M) - Math.min(Math.min(...R), Math.min(...M));
        if (kind === 'dalan') {
          const top = Math.max(hi + 3.75, A.h > 5 || B.h > 5 ? Math.min(hi + 6.2, Math.max(A.y + A.h, B.y + B.h)) : 0),
            m = T.add('dalan', cx, cz, yaw, v, hi, a, half, top - hi);
          m.cut = [out + 0.3, hi - lo + 0.3];
          T.box(cx, (hi + 2.75 + top) / 2, cz, a, (top - hi - 2.75) / 2, half + 0.2, yaw);
          const w = pier(half);
          for (const k of [-1, 1]) T.box(cx - tz * k * (half - w / 2 + out / 2), hi + 1.2, cz + tx * k * (half - w / 2 + out / 2), a, 1.6, (w + out) / 2, yaw);
        } else {
          const y = Math.min(roof - hi - 0.25, 3.1 + v * 0.7);
          T.add('mats', cx, cz, yaw, v, hi, a + 0.9, half, y).cut = [out + 0.2];
          T.box(cx, hi + y + 0.03, cz, a + 0.9, 0.05, half, yaw);
        }
      }
    }
  }
}
/** Thickness of the wall that carries the vault. */
const pier = (half: number) => Math.min(0.45, Math.max(0.15, half - 1.05));
/** x runs along the lane, z across it, y from the ground. */
export function cover(m: MB, o: Misc, lod: number) {
  const r = rng(o.s * 0.77 + 0.11),
    a = o.a!,
    w = o.b!,
    h = o.c!;
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.cast = 2;
  if (o.t === 'mats') return mats(m, a, w + o.cut![0], h, r, lod);
  const [out, down] = o.cut!,
    e = w + out,
    p = w - pier(w),
    n = lod ? 4 : 10,
    spring = 1.55 + r() * 0.25,
    rise = Math.min(1.45, 3.05 - spring),
    burnt = r() < 0.6,
    wall: [number, RGB] = burnt ? [L.BUFF, pick(r, BURNT)] : [L.BRICKMUD, pick(r, EARTH)],
    arc: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1;
    arc.push([p * t, spring + rise * (1 - Math.abs(t) ** 2.2) ** 0.62]);
  }
  for (const s of [-1, 1]) {
    /* the courses lie level, whatever the arch does */ const f = 1 / TILE[wall[0]],
      face = (z0: number, y0: number, z1: number, y1: number) => {
        const b = m.vn;
        for (const [z, y] of [
          [z0, y0],
          [z1, y1],
          [z1, h],
          [z0, h],
        ])
          m.v(s * a, y, z, s, 0, 0, z * f, y * f);
        if (s < 0) {
          m.t(b, b + 1, b + 2);
          m.t(b, b + 2, b + 3);
        } else {
          m.t(b, b + 2, b + 1);
          m.t(b, b + 3, b + 2);
        }
      };
    m.mat(...wall).weather(0, h);
    for (const [z0, z1] of [
      [-e, -p],
      [p, e],
    ])
      face(z0, -down, z1, -down);
    for (let i = 0; i < n; i++) face(...arc[i], ...arc[i + 1]);
    if (h > 4.8) {
      /* the window of the room over the lane */ m.cast = 0;
      const x = s * (a + 0.015);
      m.mat(L.WINCASE, [160, 176, 172]);
      if (s > 0) m.quad(x, h - 1.75, 0.45, x, h - 1.75, -0.45, x, h - 0.75, -0.45, x, h - 0.75, 0.45);
      else m.quad(x, h - 1.75, -0.45, x, h - 1.75, 0.45, x, h - 0.75, 0.45, x, h - 0.75, -0.45);
      m.cast = 2;
    }
  }
  m.weather();
  m.mat(wall[0], wall[1], 0.72);
  for (const s of [-1, 1]) {
    if (s < 0) m.tq(-a, -down, -p, a, -down, -p, a, spring, -p, -a, spring, -p);
    else m.tq(a, -down, p, -a, -down, p, -a, spring, p, a, spring, p);
  }
  /* a house beside it can end before the passage does */ m.mat(...wall);
  m.tq(a, -down, -e, -a, -down, -e, -a, h, -e, a, h, -e);
  m.tq(-a, -down, e, a, -down, e, a, h, e, -a, h, e);
  for (let i = 0; i < n; i++) {
    const [z0, y0] = arc[i],
      [z1, y1] = arc[i + 1];
    m.mat(wall[0], wall[1], 0.5 + 0.2 * Math.abs((z0 + z1) / 2 / p));
    m.tq(-a, y0, z0, a, y0, z0, a, y1, z1, -a, y1, z1);
  }
  m.mat(L.ROOF, pick(r, EARTH));
  const N = lod ? 4 : 8,
    k = 1 / 3.7,
    b = m.vn,
    W = w + 0.1;
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * 2 - 1,
        t = (j / N) * 2 - 1,
        q = (1 - s * s) * (1 - t * t),
        nx = (1.1 * s * (1 - t * t)) / a,
        nz = (1.1 * t * (1 - s * s)) / W,
        l = Math.hypot(nx, 1, nz);
      m.v(s * a, h + 0.55 * q + (lod ? 0 : (noise3(i, o.s * 50, j) - 0.5) * 0.06), t * W, nx / l, 1 / l, nz / l, s * a * k, t * W * k);
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = b + j * (N + 1) + i;
      m.t(c, c + N + 1, c + N + 2);
      m.t(c, c + N + 2, c + 1);
    }
  for (const s of [-1, 1]) m.box(s * a - 0.08, h - 0.1, -W, s * a + 0.08, h + 0.09, W);
}
const CLOTHS: RGB[] = [
  [156, 92, 66],
  [92, 104, 128],
  [194, 168, 116],
  [216, 206, 184],
  [140, 120, 92],
  [196, 188, 170],
];
function mats(m: MB, a: number, w: number, h: number, r: () => number, lod: number) {
  const n = Math.max(2, Math.round(a / 0.6)),
    sag = (z: number) => -0.12 * (1 - (z / w) ** 2);
  if (!lod)
    for (let i = 0; i <= n; i++) {
      const x = -a + (2 * a * i) / n + (r() - 0.5) * 0.2,
        y = h + (r() - 0.5) * 0.14;
      m.mat(L.WOOD, [212, 194, 166], 0.8 + r() * 0.2);
      m.rod(x, y, -w, x + (r() - 0.5) * 0.3, y + sag(0), 0, 0.055, 6, 0.05);
      m.rod(x, y + sag(0), 0, x + (r() - 0.5) * 0.2, y, w, 0.05, 6, 0.04);
    }
  for (let x = -a; x < a - 0.4;) {
    const l = 0.9 + r() * 1.3,
      x1 = Math.min(a, x + l),
      kind = r(),
      c: [number, RGB] = kind < 0.5 ? [L.STRAW, [216, 196, 154]] : kind < 0.62 ? [L.BRUSH, [206, 186, 152]] : [L.CLOTH, pick(r, CLOTHS)],
      z0 = -w + 0.1 + r() * 0.7,
      z1 = w - 0.1 - r() * 0.7,
      p = lod ? 1 : 5,
      over = 0.06 + r() * 0.05,
      loose = kind >= 0.62 ? 0.16 : 0.04;
    if (r() < 0.86)
      for (let i = 0; i < p; i++) {
        const A = z0 + ((z1 - z0) * i) / p,
          B = z0 + ((z1 - z0) * (i + 1)) / p,
          y = (z: number, q: number) => h + over + sag(z) - (lod ? 0 : loose * noise3(x + q, 1, z * 0.9));
        m.mat(...c).tq(x, y(B, 0), B, x1, y(B, 1), B, x1, y(A, 1), A, x, y(A, 0), A);
        m.mat(c[0], c[1], 0.55).tq(x1, y(B, 1) - 0.015, B, x, y(B, 0) - 0.015, B, x, y(A, 0) - 0.015, A, x1, y(A, 1) - 0.015, A);
      }
    x = x1 + r() * 0.35;
  }
}
