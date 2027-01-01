/** A river of a city between walls, nearly dry: its ground is dug from wall to wall, with a narrow stream in it. The walls are built by hand (city/kabul/landmarks/river). Lines: tools/geo/city/riverbed.py. Pure: workers use it too. */
import { edgeOf, N, PAD, STEP, TILE, type TileData, type ValleyJson } from './format';
/** Left wall x, z, top, free ground behind it; right wall the same; stream x, z, height of its water; 1 under a bridge. Seen downstream. */
export type Station = [number, number, number, number, number, number, number, number, number, number, number, number];
export interface Banks {
  /** the pieces of the mapped river that it stands for */ first: number;
  last: number;
  at: Station[];
}
/** The slope that the 2 m grid makes of a wall begins so far behind the wall's face and is over at LID, up to where a slab hides it. */
const HIDE = 2.1,
  FADE = 9;
export const LID = 4.9;
const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, z: number) => {
  const [i, k] = [Math.floor(x), Math.floor(z)],
    s = (t: number) => t * t * (3 - 2 * t),
    [u, v] = [s(x - i), s(z - k)];
  return (hash(i, k) * (1 - u) + hash(i + 1, k) * u) * (1 - v) + (hash(i, k + 1) * (1 - u) + hash(i + 1, k + 1) * u) * v;
};
const ease = (t: number) => {
  const q = Math.min(1, Math.max(0, t));
  return q * q * (3 - 2 * q);
};
/** Half the width of the stream at station i: it fills the whole bed where the walls begin and end. */
const half = (b: Banks, i: number) => {
  const s = b.at[Math.min(b.at.length - 1, Math.max(0, i))],
    e = Math.min(i, b.at.length - 1 - i) / 14;
  return 2.6 + 1.6 * noise(i * 0.13, 7) + (1 - ease(e)) * Math.hypot(s[0] - s[4], s[1] - s[5]) * 0.42;
};
/** Height of the bed: d metres from the middle of the stream, half as wide, y its water, s metres to the nearer wall. */
export const bed = (x: number, z: number, d: number, wide: number, y: number, s: number) => {
  const low = y - 0.12 - 0.34 * (1 - ease(d / wide)),
    out = Math.max(0, d - wide);
  return low + ease(out / 1.6) * 0.3 + Math.min(0.55, out * 0.05) * (0.4 + 1.2 * noise(x * 0.09, z * 0.09)) + ease(out / 3) * 0.22 * noise(x * 0.31, z * 0.31) + 0.3 * ease(1 - s / 3) * noise(x * 0.12 + 9, z * 0.12);
};
interface Near {
  /** metres outside a wall, under 0 inside */ s: number;
  top: number;
  room: number;
  /** to the middle of the stream */ d: number;
  wide: number;
  y: number;
}
/** Every grid point near the river of a tile, with what lies next to it. */
function around(b: Banks, x0: number, z0: number, n: number, step: number, reach: number) {
  const out = new Map<number, Near>(),
    L = b.at;
  /* line 0 left wall, 4 right wall, 8 stream */ for (const c of [0, 4, 8])
    for (let i = 0; i + 1 < L.length; i++) {
      const p = L[i],
        q = L[i + 1],
        R = c === 8 ? 60 : reach,
        [ax, az, dx, dz] = [p[c], p[c + 1], q[c] - p[c], q[c + 1] - p[c + 1]],
        l = dx * dx + dz * dz || 1,
        lo = (v: number, w: number, o: number) => Math.max(0, Math.ceil((Math.min(v, v + w) - R - o) / step)),
        hi = (v: number, w: number, o: number) => Math.min(n - 1, Math.floor((Math.max(v, v + w) + R - o) / step));
      for (let k = lo(az, dz, z0); k <= hi(az, dz, z0); k++)
        for (let j = lo(ax, dx, x0); j <= hi(ax, dx, x0); j++) {
          const x = x0 + j * step,
            z = z0 + k * step,
            raw = ((x - ax) * dx + (z - az) * dz) / l;
          /* nothing before the first station and after the last */ if ((!i && raw < 0) || (i + 2 === L.length && raw > 1)) continue;
          const t = Math.min(1, Math.max(0, raw)),
            d = Math.hypot(x - ax - dx * t, z - az - dz * t),
            key = k * n + j;
          let e = out.get(key);
          if (c === 8) {
            if (e && d < e.d) [e.d, e.wide, e.y] = [d, half(b, i) * (1 - t) + half(b, i + 1) * t, p[10] + (q[10] - p[10]) * t];
            continue;
          }
          /* inside points of a wide bed are found too: reach goes over its middle */ const right = dx * (z - az) - dz * (x - ax) > 0,
            s = right === (c === 4) ? d : -d;
          if (!e) out.set(key, (e = { s: -1e9, top: 0, room: 0, d: 1e9, wide: 1, y: 0 }));
          const w = e as Near & { near?: [number, number] };
          w.near ??= [1e9, 1e9];
          const m = c / 4;
          if (d < w.near[m] - 1e-6) {
            w.near[m] = d;
            const other = m ? w.near[0] : w.near[1];
            if (d <= other) {
              e.s = s;
              e.top = p[c + 2] + (q[c + 2] - p[c + 2]) * t;
              e.room = p[11] || q[11] ? 0 : Math.min(p[c + 3], q[c + 3]);
            }
          }
        }
    }
  return out;
}
/** Digs the bed into a tile as it was read. */
export function carve(d: TileData, b: Banks | undefined) {
  if (!b) return;
  const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD,
    far = (v: number, o: number) => v < o - 60 || v > o + TILE + 2 * PAD + 60;
  if (b.at.every((s) => far(s[8], x0) || far(s[9], z0))) return;
  const wet = (q: number, v: number) => {
    d.A[q * 4] = d.E[q * 4 + 2] = d.P[q * 4] = 0;
    d.A[q * 4 + 2] = v;
  };
  for (const [q, e] of around(b, x0, z0, N, STEP, 34)) {
    if (e.d > 1e8) continue;
    const x = x0 + (q % N) * STEP,
      z = z0 + Math.floor(q / N) * STEP,
      edge = e.room > 0 ? Math.min(HIDE, e.room - 0.4) : 0;
    if (e.s <= edge) {
      const y = bed(x, z, e.d, e.wide, e.y, Math.max(0, -e.s));
      /* the banks of the first and last stations run out into the mapped river */ d.h[q] = y;
      wet(q, e.d < e.wide + 1 ? 190 : 118);
    } else if (e.s < FADE && e.room > 0) {
      /* a little under the slab, and one step of the grid further, or the ground cuts into its edge */
      if (e.s < e.room - 0.3) d.h[q] += (e.top - 0.1 - d.h[q]) * (1 - ease((e.s - LID - STEP) / (FADE - LID - STEP)));
      d.A[q * 4 + 2] = 0;
    }
  }
}
/** The list of the city: the mapped pieces stay, so that nothing is put into the bed, but dry; the stream takes their place. */
export function narrow(v: ValleyJson) {
  const b = v.banks;
  if (!b) return;
  for (let i = b.first; i <= b.last; i++) v.rivers[i].dry = 1;
  const n = 6,
    m = b.at.length - 1;
  /* pieces, as each has one width */ for (let i = 0; i < m; i += n) {
    const s = b.at.slice(i, Math.min(m, i + n) + 1),
      a = v.rivers[b.first - 1],
      z = v.rivers[b.last + 1],
      r = { w: +(2 * half(b, i + n / 2)).toFixed(1), p: s.flatMap((q) => [q[8], q[9]]), y: s.map((q) => q[10]) };
    /* on to the water of the map at both ends */
    if (!i && a) {
      r.p.unshift(...a.p.slice(-2));
      r.y.unshift(a.y[a.y.length - 1]);
    }
    if (i + n >= m && z) {
      r.p.push(z.p[0], z.p[1]);
      r.y.push(z.y[0]);
    }
    v.rivers.push(r);
  }
  /* nothing of the map stands between the walls or on the slab behind them; what goes over it stays */
  const out: NonNullable<ValleyJson['byhand']> = [];
  for (let i = 0; i < m; i += 25) {
    const s = b.at.slice(i, i + 26),
      side = (c: number) =>
        s.map((q) => {
          const o = c ? 0 : 4,
            l = Math.hypot(q[c] - q[o], q[c + 1] - q[o + 1]);
          return [q[c] + ((q[c] - q[o]) / l) * 0.6, q[c + 1] + ((q[c + 1] - q[o + 1]) / l) * 0.6];
        });
    out.push({ id: `river ${i}`, p: [...side(0), ...side(4).reverse()].flat(), walk: true, deck: true, over: true, trees: 1.2 });
  }
  v.byhand = [...(v.byhand ?? []), ...out];
}
