/** Shapes of the roads and rivers, draped over the ground. Pure: the workers of the valley tiles use it too. */
import type { Road, WorldJson } from './world';
type Bridge = WorldJson['bridges'][0];
type River = WorldJson['rivers'][0];
type Ground = { heightAt(x: number, z: number): number };
/** Only pieces that start here are built: the rest belongs to the neighbour. */ type Own = (x: number, z: number) => boolean;
export class Strip {
  p: number[] = [];
  uv: number[] = [];
  a: number[] = [];
  ix: number[] = [];
}
/** How far the ramp at one end of a bridge reaches (s: -1 or 1). `short`: no further than to where the ground lies level with the deck over its whole width, as at most bridges of the valleys, so it stays out of the road that passes there. */
export function rampLength(
  height: (x: number, z: number) => number,
  b: { x: number; z: number; y: number; yaw: number; w: number; len: number },
  s: number,
  short: boolean,
): number {
  const n = Math.ceil(b.w / 1.2),
    sn = Math.sin(b.yaw),
    c = Math.cos(b.yaw),
    under = (i: number, d: number) => {
      const u = -b.w / 2 + (b.w * i) / n,
        l = s * (b.len / 2 + d);
      return b.y - height(b.x + c * u + sn * l, b.z - sn * u + c * l);
    };
  if (short)
    for (let l = 1.5; l <= 4.5; l += 0.5) {
      let level = true;
      for (let i = 0; i <= n && level; i++)
        for (const d of [l, l + 0.7, l + 1.4]) {
          const v = under(i, d);
          if (v > 0.13 || v < -0.03) level = false;
        }
      if (level) return l;
    }
  let drop = 0;
  for (let i = 0; i <= n; i++) drop = Math.max(drop, Math.abs(under(i, 6)));
  return Math.min(9, Math.max(5, drop * 12));
}
/** Metres in which a road takes its new width, see Road.wa. */
export const TAPER = 10;
/** from: metres of this road that lie before its first point; joined: another main street goes on at its start (1), at its end (2). */
export type Way = Road & { from?: number; joined?: number };
/** A road as rows of seven points across it, `off` metres from its middle, at height Y + up. */
export interface Laid {
  r: Way;
  P: [number, number][];
  off: number[];
  /** how wide each row is, 1 = as `off` says */ wide: number[];
  side: number[][];
  Y: number[][];
  up: number[][];
  /** how solid it is at each row; 1 = nothing shows through between its second and its sixth point */ a: number[];
}
/** short: see rampLength(), for the valleys. */
export function layRoads(w: Ground, roads: Way[], bridges: Bridge[], short = false) {
  const all: Laid[] = [];
  const near = (x: number, z: number) => {
    for (const b of bridges) {
      const d = Math.hypot(x - b.x, z - b.z);
      if (d < Math.max(b.len, b.w) / 2 + 14) {
        const s = Math.sin(b.yaw),
          c = Math.cos(b.yaw),
          u = (x - b.x) * c - (z - b.z) * s,
          v = (x - b.x) * s + (z - b.z) * c;
        if (Math.abs(u) < b.w / 2 && Math.abs(v) < b.len / 2 + ramp(b, v > 0 ? 1 : -1) - 0.3) return true;
      }
    }
    return false;
  };
  // The road stops under the outer end of the ramp (ramp() in town/layout.ts), so the two never cut through each other.
  const reach = new Map<Bridge, number[]>(),
    ramp = (b: Bridge, s: number) => {
      let r = reach.get(b);
      if (!r) reach.set(b, (r = [-1, 1].map((e) => rampLength((x, z) => w.heightAt(x, z), b, e, short))));
      return r[s < 0 ? 0 : 1];
    };
  for (const r of roads) {
    if (r.w < 3) continue;
    const n = r.p.length / 3,
      hw = r.w / 2,
      P: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      P.push([r.p[i * 3], r.p[i * 3 + 2]]);
      if (i < n - 1) P.push([(r.p[i * 3] + r.p[i * 3 + 3]) / 2, (r.p[i * 3 + 2] + r.p[i * 3 + 5]) / 2]);
    }
    // Extra points where the road goes under a ramp, so it ends there and not half a piece further on.
    for (let i = P.length - 1; i > 0; i--) {
      const a = P[i - 1],
        b = P[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(l / 0.25);
      if (n < 2 || !bridges.some((q) => Math.hypot(q.x - a[0], q.z - a[1]) < Math.max(q.len, q.w) / 2 + 14 + l)) continue;
      const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        add: [number, number][] = [];
      let was = near(...a);
      for (let k = 1; k <= n; k++) {
        const now = near(...at(k / n));
        if (now !== was) {
          const o = now ? -1 : 1;
          for (const e of o < 0 ? [k - 9, k - 1, k] : [k - 1, k, k + 8]) if (e > 0 && e < n) add.push(at(e / n));
        }
        was = now;
      }
      P.splice(i, 0, ...add);
    }
    const on = (r.lanes && r.joined) || 0,
      wide = P.map(() => 1);
    if (r.wa && (r.from ?? 0) < TAPER) {
      let L = r.from ?? 0;
      for (let i = 0; i < P.length && L < TAPER; i++) {
        const b = P[i + 1];
        wide[i] = 1 + (r.wa / r.w - 1) * (1 - L / TAPER);
        if (b) L += Math.hypot(b[0] - P[i][0], b[1] - P[i][1]);
      }
    }
    // Paved pieces overlap where they meet, so no gap shows, also at an angle.
    if (r.paved && P.length > 1) {
      const past = (a: [number, number], b: [number, number]): [number, number] => {
        const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        return [a[0] + ((a[0] - b[0]) / l) * o, a[1] + ((a[1] - b[1]) / l) * o];
      };
      /* the corners between main streets are filled (valley/walk.ts) */ let o = on & 1 ? 0.2 : hw * 0.7;
      P.unshift(past(P[0], P[1]));
      o = on & 2 ? 0.2 : hw * 0.7;
      P.push(past(P[P.length - 1], P[P.length - 2]));
      wide.unshift(wide[0]);
      wide.push(1);
    }
    const rim = r.lanes ? 0.35 : 0.9 /* under the kerb, or into the dust */,
      off = [-hw - rim, -hw + 0.15, -hw * 0.45, 0, hw * 0.45, hw - 0.15, hw + rim];
    // Raise the road over bumps that lie between its points, by at most 30 cm.
    const side = P.map((_, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const at = (i: number, d: number) => [P[i][0] + side[i][0] * d * wide[i], P[i][1] + side[i][1] * d * wide[i]];
    const Y = P.map((_, i) =>
        off.map((d) => {
          const q = at(i, d);
          return w.heightAt(q[0], q[1]);
        }),
      ),
      up = P.map(() => off.map(() => 0));
    for (let i = 0; i + 1 < P.length; i++)
      for (let c = 0; c < 7; c++)
        for (const f of [0, 0.5]) {
          if (f && c === 6) continue;
          const d = f ? (off[c] + off[c + 1]) / 2 : off[c],
            e = f ? c + 1 : c,
            A = at(i, d),
            B = at(i + 1, d),
            y0 = (Y[i][c] + Y[i][e]) / 2,
            y1 = (Y[i + 1][c] + Y[i + 1][e]) / 2;
          for (let t = 0; t < 1; t += 0.1) {
            const over = Math.min(0.3, 0.012 + w.heightAt(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t) - y0 - (y1 - y0) * t);
            if (over > 0.014) for (const j of [i, i + 1]) for (const k of [c, e]) up[j][k] = Math.max(up[j][k], over);
          }
        }
    const ends = P.map((p, i) => !near(...p) && [i - 1, i + 1].some((k) => P[k] && near(...P[k])));
    ends.forEach((e, i) => {
      if (e) up[i] = up[i].map((v) => Math.min(v, 0.04));
    }); // stay under the edge of the ramp
    /* 0.73: still whole, but the road shader lays earth over the tar there, so it does not stop with a hard line */
    all.push({
      r,
      P,
      off,
      wide,
      side,
      Y,
      up,
      a: P.map(
        (p, i) => (near(...p) ? 0 : ends[i] && r.paved ? 0.73 : 1) * Math.min(1, Math.min(on & 1 ? 9 : i, on & 2 ? 9 : P.length - 1 - i) / (r.paved ? 1 : 1.5) + (r.paved ? 0 : 0.4)),
      ),
    });
  }
  return all;
}
/** One strip for each 256 m square and kind of surface; the key ends with 1 for asphalt. from: metres of this road that lie before its first point. */
/** tar: whether the tar goes on there beside a main street, so that no line of dust crosses a junction. */
export function roadStrips(all: Laid[], own?: Own, tar?: (x: number, z: number, not: Way) => boolean) {
  const cells = new Map<string, Strip>();
  for (const { r, P, off, wide, side, Y, up, a } of all) {
    const hw = r.w / 2 + (r.lanes ? 0.9 : 0) /* a kerb holds the tar: no broken edge */;
    let L = (r.from ?? 0) + (r.src ? ((r.a ?? 0) * 37) % 997 : 0) /* or every street would begin with the same cracks */,
      key = '',
      s!: Strip,
      prev = -1;
    for (let i = 0; i < P.length; i++) {
      const [nx, nz] = side[i];
      if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const ring = (q: Strip) => {
        const o = q.p.length / 3;
        off.forEach((d, k) => {
          const e = d * wide[i],
            x = P[i][0] + nx * e,
            z = P[i][1] + nz * e,
            past = Math.abs(d) > r.w / 4 ? Math.sign(d) * (r.w / 2 + 0.9) * wide[i] : 0,
            open = !!past && !!r.lanes && !!tar?.(P[i][0] + nx * past, P[i][1] + nz * past, r);
          q.p.push(x, Y[i][k] + up[i][k] + (r.paved ? 0.01 : 0.006), z);
          q.uv.push(e, L);
          q.a.push(((k === 0 || k === 6) && !open ? 0 : 1) * a[i], (open ? 0.4 : Math.abs(d) / hw) + (r.s === 'concrete' ? 4 : r.s === 'new' ? 8 : 0) /* the road shader lays slabs there, or fresh tar with white lines */);
        });
        return o;
      };
      const k = `${Math.floor(P[i][0] / 256)},${Math.floor(P[i][1] / 256)},${r.paved ? 1 : 0}`;
      const link = (q: Strip, u: number, v: number) => {
        for (let c = 0; c < 6; c++) q.ix.push(u + c, u + c + 1, v + c, u + c + 1, v + c + 1, v + c);
      };
      if (prev >= 0) {
        const o = ring(s);
        link(s, prev, o);
        prev = o;
      }
      if (own && !own(P[i][0], P[i][1])) {
        prev = -1;
        continue;
      }
      if (k !== key || prev < 0) {
        key = k;
        if (!cells.has(k)) cells.set(k, new Strip());
        s = cells.get(k)!;
        prev = ring(s);
      }
    }
  }
  return cells;
}
/** Calls `put` for each square metre that lies whole under the solid part of a road, with its lower corner. The ground there is never seen, so its shader stops at once. */
export function hidden(all: Laid[], put: (x: number, z: number) => void) {
  for (const { r, P, wide, side, a } of all)
    for (let i = 0; i + 1 < P.length; i++) {
      if (a[i] < 1 || a[i + 1] < 1) continue;
      const [ax, az] = P[i],
        dx = P[i + 1][0] - ax,
        dz = P[i + 1][1] - az,
        l = Math.hypot(dx, dz);
      if (l < 0.01) continue;
      const ux = dx / l,
        uz = dz / l;
      // half a square and a little more stays free at the edges and where the road ends; in a bend the road is narrower
      const bend = Math.min(Math.abs(side[i][1] * ux - side[i][0] * uz), Math.abs(side[i + 1][1] * ux - side[i + 1][0] * uz)),
        hw = (r.w / 2 - 0.15) * Math.min(wide[i], wide[i + 1]) * bend - 0.85,
        t0 = (a[i - 1] ?? 0) < 1 ? 0.85 : 0,
        t1 = l - ((a[i + 2] ?? 0) < 1 ? 0.85 : 0);
      if (hw <= 0) continue;
      const x0 = Math.floor(Math.min(ax, ax + dx) - hw),
        x1 = Math.ceil(Math.max(ax, ax + dx) + hw),
        z0 = Math.floor(Math.min(az, az + dz) - hw),
        z1 = Math.ceil(Math.max(az, az + dz) + hw);
      for (let z = z0; z < z1; z++)
        for (let x = x0; x < x1; x++) {
          const px = x + 0.5 - ax,
            pz = z + 0.5 - az,
            t = px * ux + pz * uz;
          if (t >= t0 && t <= t1 && Math.abs(px * uz - pz * ux) <= hw) put(x, z);
        }
    }
}
/** Calls `put` with place and height for each point of a grid (st apart, shifted by off, seen from -half) under the solid part of the strips. */
function raster(strips: StripGeo[], n: number, st: number, half: number, off: number, put: (q: number, y: number) => void) {
  for (const { kind, deck, p, a: A, ix } of strips) {
    if (deck || (kind !== 'asphalt' && kind !== 'dirt')) continue;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
      if (A[a * 2] < 0.5 || A[b * 2] < 0.5 || A[c * 2] < 0.5) continue;
      const g = (v: number) => (p[v] + half - off) / st,
        [ax, az, bx, bz, cx, cz] = [g(a * 3), g(a * 3 + 2), g(b * 3), g(b * 3 + 2), g(c * 3), g(c * 3 + 2)],
        D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(D) < 1e-7) continue;
      const x1 = Math.min(n - 1, Math.max(ax, bx, cx)),
        z1 = Math.min(n - 1, Math.max(az, bz, cz));
      for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz))); z <= z1; z++)
        for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= x1; x++) {
          const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D,
            v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D;
          if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) put(z * n + x, u * p[a * 3 + 1] + v * p[b * 3 + 1] + (1 - u - v) * p[c * 3 + 1]);
        }
    }
  }
}
/** On a slope the ground can stand out of a road between the road's points, and its shader leaves it dark there. Draws it lower, by at most 35 cm; where that isn't enough the mark of `hidden` goes, and it looks like ground. h, draw: n x n heights, st apart from -half. E: the picture with the marks. */
export function sink(strips: StripGeo[], n: number, st: number, half: number, h: Float32Array, draw: Float32Array, E: Uint8Array) {
  raster(strips, n, st, half, 0, (q, y) => (draw[q] = Math.max(h[q] - 0.35, Math.min(draw[q], y - 0.05))));
  const m = (n - 1) * st,
    top = new Float32Array(m * m).fill(-1e9);
  raster(strips, m, 1, half, 0.5, (q, y) => (top[q] = Math.max(top[q], y)));
  for (let z = 0; z < m; z++)
    for (let x = 0; x < m; x++) {
      const y = top[z * m + x];
      if (y < -1e8) continue;
      const u = (x + 0.5) / st,
        v = (z + 0.5) / st,
        q = (v | 0) * n + (u | 0),
        a = u % 1,
        b = v % 1,
        lie = a + b <= 1 ? draw[q] + (draw[q + 1] - draw[q]) * a + (draw[q + n] - draw[q]) * b : draw[q + n + 1] + (draw[q + n] - draw[q + n + 1]) * (1 - a) + (draw[q + 1] - draw[q + n + 1]) * (1 - b);
      if (lie < y - 0.04) continue;
      /* with the squares round it: only its middle was looked at */ const r = lie > y - 0.01 ? 1 : 0;
      for (let i = Math.max(0, z - r); i <= Math.min(m - 1, z + r); i++) for (let k = Math.max(0, x - r); k <= Math.min(m - 1, x + r); k++) E[((i >> 1) * n + (k >> 1)) * 4 + 3] |= 1 << ((k & 1) + 2 * (i & 1));
    }
}
/** One bit for each such square metre, 32 to a texel of 512 x 1024 (8 across, 4 down), for the 4096 m around the middle of the map. */
export function covered(all: Laid[]) {
  const bits = new Uint8Array(512 * 1024 * 4);
  hidden(all, (x, z) => {
    const X = x + 2048,
      Z = z + 2048;
    if (X >= 0 && Z >= 0 && X < 4096 && Z < 4096) bits[((Z >> 2) * 512 + (X >> 3)) * 4 + (Z & 3)] |= 1 << (X & 7);
  });
  return bits;
}
/** A finished strip of road or water, ready for the graphics card. */
export interface StripGeo {
  kind: 'asphalt' | 'dirt' | 'river' | 'calm';
  p: Float32Array;
  n: Float32Array;
  uv: Float32Array;
  a: Float32Array;
  ix: Uint16Array | Uint32Array;
  /** middle and radius */ ball: [number, number, number, number];
  /** it lies on a deck (world/decks.ts) */ deck?: boolean;
}
export function pack(s: Strip, kind: StripGeo['kind']): StripGeo {
  const p = new Float32Array(s.p),
    n = new Float32Array(p.length),
    I = s.ix;
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      c = I[t + 2] * 3,
      ux = p[c] - p[b],
      uy = p[c + 1] - p[b + 1],
      uz = p[c + 2] - p[b + 2],
      vx = p[a] - p[b],
      vy = p[a + 1] - p[b + 1],
      vz = p[a + 2] - p[b + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (const q of [a, b, c]) {
      n[q] += x;
      n[q + 1] += y;
      n[q + 2] += z;
    }
  }
  for (let i = 0; i < p.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
    x0 = Math.min(x0, p[i]);
    x1 = Math.max(x1, p[i]);
    y0 = Math.min(y0, p[i + 1]);
    y1 = Math.max(y1, p[i + 1]);
    z0 = Math.min(z0, p[i + 2]);
    z1 = Math.max(z1, p[i + 2]);
  }
  return {
    kind,
    p,
    n,
    uv: new Float32Array(s.uv),
    a: new Float32Array(s.a),
    ix: p.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I),
    ball: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2],
  };
}
/** Writes the tarred roads into the fourth channel of a cover picture (255 none, 0 tar), so that they still show from the cliff, where the road pieces themselves are no longer drawn. n: samples per side, st: metres between them, x0, z0: its corner. */
export function pave(d: Uint8Array | Uint8ClampedArray, n: number, st: number, x0: number, z0: number, roads: Road[]) {
  const a = (v: number) => Math.max(0, Math.min(n - 1, Math.round(v / st)));
  for (const r of roads) {
    if (!r.paved) continue;
    const h = r.w / 2;
    for (let i = 0; i + 5 < r.p.length; i += 3) {
      const ax = r.p[i] - x0,
        az = r.p[i + 2] - z0,
        dx = r.p[i + 3] - r.p[i],
        dz = r.p[i + 5] - r.p[i + 2],
        L = dx * dx + dz * dz || 1;
      for (let k = a(Math.min(az, az + dz) - h - 2); k <= a(Math.max(az, az + dz) + h + 2); k++)
        for (let q = a(Math.min(ax, ax + dx) - h - 2); q <= a(Math.max(ax, ax + dx) + h + 2); q++) {
          const x = q * st - ax,
            z = k * st - az,
            t = Math.max(0, Math.min(1, (x * dx + z * dz) / L)),
            e = Math.hypot(x - dx * t, z - dz * t) - h,
            o = (k * n + q) * 4 + 3;
          d[o] = Math.min(d[o], Math.max(0, Math.min(1, e / st + 0.5)) * 255);
        }
    }
  }
}
/** Mapped rivers stop a few metres short of the river they run into: carries each one on to it, at its water level and width. Wider gaps are culverts under a road. */
export function joinRivers(rivers: River[]) {
  return rivers.map((r) => {
    const p = r.p.slice(),
      y = r.y.slice(),
      n = y.length,
      ex = p[n * 2 - 2],
      ez = p[n * 2 - 1];
    let d = 8,
      to: typeof r | null = null,
      at = 0;
    for (const q of rivers)
      if (q !== r && !q.dry)
        for (let k = 0; k < q.y.length; k++) {
          const l = Math.hypot(q.p[k * 2] - ex, q.p[k * 2 + 1] - ez);
          if (l < d) {
            d = l;
            to = q;
            at = k;
          }
        }
    const wide = y.map(() => r.w);
    if (to) {
      p.push(to.p[at * 2], to.p[at * 2 + 1]);
      y.push(to.y[at]);
      wide.push(at < 3 ? to.w : r.w);
      for (let i = 0; i < n; i++) {
        y[i] = Math.max(y[i], to.y[at]);
        if (at < 3) wide[i] = Math.max(r.w, to.w + ((r.w - to.w) * (n - i)) / 8);
      }
    }
    return { p, y, wide, jui: r.jui, dry: r.dry };
  });
}
/** own: only the pieces that start there; the strip stays whole where it is cut. */
export function riverStrip(w: Ground, r: { p: number[]; y: number[]; wide: number[] }, own?: Own) {
  const n = r.y.length,
    s = new Strip(),
    off = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1],
    down = r.y[0] >= r.y[n - 1] ? 1 : -1;
  let L = 0,
    on = false;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2,
      b = Math.min(n - 1, i + 1) * 2,
      l = Math.hypot(r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1]) || 1,
      nx = -(r.p[b + 1] - r.p[a + 1]) / l,
      nz = (r.p[b] - r.p[a]) / l;
    if (i) L += Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]);
    const next = !own || own(r.p[i * 2], r.p[i * 2 + 1]);
    if (!on && !next) continue;
    for (const f of off) {
      const d = f * (r.wide[i] / 2 + 4),
        x = r.p[i * 2] + nx * d,
        z = r.p[i * 2 + 1] + nz * d;
      s.p.push(x, r.y[i], z);
      s.uv.push(d * down, L * down); /* across to the same side of the current everywhere */
      s.a.push(r.y[i] - w.heightAt(x, z), Math.abs(f));
    }
    if (on) {
      const o = s.p.length / 3 - 7,
        q = o - 7;
      for (let c = 0; c < 6; c++) s.ix.push(q + c, q + c + 1, o + c, q + c + 1, o + c + 1, o + c);
    }
    on = next;
  }
  return s;
}
