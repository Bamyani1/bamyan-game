/** Fills a yard: fuel, oven, washing, beds, pen, sheds along the walls, the way to the door and the gate kept free. */
import { rng } from '../mb';
import { here } from '../../../city';
import { plan } from '../house';
import type { House, Town } from '../layout';
import { TH } from '../places/kit';
import { rectP } from './shape';
/** what only those who keep beasts have, see City.farmless */ export const FARM = new Set(['dung', 'hay', 'pen', 's_donkey']);
interface Yard {
  x: number;
  z: number;
  ax: number;
  az: number;
  hw: number;
  hd: number;
}
type Box = [number, number, number, number];
/** gate: middle of the gate in yard coordinates (along, out), or null. */
export function furnish(T: Town, H: House, R: Yard, gate: [number, number] | null, wallH: number) {
  const r = rng((H.s * 3.71 + 0.217) % 1),
    at = (u: number, v: number): [number, number] => [R.x + u * R.ax - v * R.az, R.z + u * R.az + v * R.ax],
    taken: Box[] = [];
  const area = R.hw * R.hd * 4;
  const e = plan(H, T).edges[H.fe],
    o = e?.ops.find((q) => q.t === 'd');
  let du = 0;
  if (o) {
    const c = (o.x0 + o.x1) / 2,
      x = e.x + e.ax * c - R.x,
      z = e.z + e.az * c - R.z;
    du = x * R.ax + z * R.az;
    taken.push([du - 1, -R.hd - 1, du + 1, -R.hd + 2.6]);
  }
  if (gate) {
    const [u, v] = gate,
      iu = Math.max(-R.hw, Math.min(R.hw, u)),
      iv = Math.max(-R.hd, Math.min(R.hd, v));
    taken.push([iu - 1.9, iv - 1.9, iu + 1.9, iv + 1.9]);
    for (const t of [0.33, 0.66]) {
      const a = iu + (du - iu) * t,
        b = iv + (-R.hd - iv) * t;
      taken.push([a - 0.6, b - 0.6, a + 0.6, b + 0.6]);
    }
  }
  /** Finds a place along a wall for a thing l long and d deep. sides: 0 left, 1 right, 2 outer wall, 3 house. */
  const spot = (l: number, d: number, sides: number[], off = 0.32): { x: number; z: number; yaw: number; u: number; v: number; b: Box; s: number } | null => {
    for (let t = 0; t < 7; t++) {
      const s = sides[(r() * sides.length) | 0],
        long = s < 2 ? R.hd : R.hw,
        w = 2 * long - 0.8;
      if (l > w || d + 1 > 2 * (s < 2 ? R.hw : R.hd)) continue;
      const q = -w / 2 + l / 2 + r() * (w - l);
      const [u, v, iu, iv] = s === 0 ? [-R.hw + off, q, 1, 0] : s === 1 ? [R.hw - off, q, -1, 0] : s === 2 ? [q, R.hd - off, 0, -1] : [q, -R.hd + 0.35, 0, 1];
      const b: Box =
        s < 2
          ? [Math.min(u, u + iu * d), v - l / 2, Math.max(u, u + iu * d), v + l / 2]
          : [u - l / 2, Math.min(v, v + iv * d), u + l / 2, Math.max(v, v + iv * d)];
      if (taken.some((c) => c[0] < b[2] + 0.1 && c[2] > b[0] - 0.1 && c[1] < b[3] + 0.1 && c[3] > b[1] - 0.1)) continue;
      const [x, z] = at(u, v),
        [mx, mz] = at((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
      if (T.houseAt(x, z) >= 0 || T.houseAt(mx, mz) >= 0) continue;
      const ox = iu * R.ax - iv * R.az,
        oz = iu * R.az + iv * R.ax;
      return { x, z, yaw: Math.atan2(ox, oz), u, v, b, s };
    }
    return null;
  };
  const ground = (b: Box) => {
    let lo = 1e9,
      hi = -1e9;
    for (const [u, v] of [
      [b[0], b[1]],
      [b[2], b[1]],
      [b[2], b[3]],
      [b[0], b[3]],
    ]) {
      const y = T.height(...at(u, v));
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    return [lo, hi];
  };
  const put = (t: string, l: number, d: number, sides: number[], solid = 0, a?: number, b?: number, off?: number) => {
    const p = here.farmless && FARM.has(t) ? null : spot(l, d, sides, off);
    if (!p) return false;
    taken.push(p.b);
    const [lo, hi] = ground(p.b),
      y = Math.min(hi, lo + 0.12);
    T.add(t, p.x, p.z, p.yaw, r(), y, a, b);
    if (t === 'laundry') T.box(p.x, lo + 1.3, p.z, l / 2, 0.65, 0.05, p.yaw);
    /* the washing itself, not the wind ropes */ if (solid) {
      const [x, z] = at((p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2);
      T.box(x, lo + solid / 2, z, l / 2 - 0.05, solid / 2 + 0.1, d / 2 - 0.05, p.yaw);
    }
    return true;
  };
  if (area > 46 && r() < 0.42) {
    const l = 2.8 + r() * 1.7,
      d = 2.3 + r() * 0.8,
      p = spot(l, d + 0.3, [0, 1, 2], 0.22);
    if (p) {
      taken.push(p.b);
      const [lo, hi] = ground(p.b),
        h = 1.95 + r() * 0.35;
      const fx = Math.sin(p.yaw),
        fz = Math.cos(p.yaw),
        ax = fz,
        az = -fx,
        cx = p.x + (fx * d) / 2,
        cz = p.z + (fz * d) / 2,
        f = (u: number, v: number): [number, number] => [cx + u * ax - v * az, cz + u * az + v * ax];
      const S: House = {
        p: rectP(f, -l / 2, l / 2, -d / 2, d / 2),
        k: 'mud',
        h: Math.max(h, wallH + 0.1 - (hi - lo) * 0.5),
        y: Math.max((lo + hi) / 2, hi - 0.7) + 0.06,
        lo: lo - 0.7,
        hi,
        s: (H.s * 11.3 + 0.41) % 1,
        id: H.id,
        cx,
        cz,
        fx,
        fz,
        fe: 0,
        yard: true,
        n: '',
        blind: 14,
        shed: true,
      };
      T.addHouse(S, { x: cx, z: cz, ax, az, hw: l / 2, hd: d / 2 });
    }
  }
  const deck: [number, () => void][] = [
    [
      0.5,
      () => {
        const l = 1.3 + r() * 2.2,
          h = 0.6 + r() * 0.6;
        put('dung', l, 0.7, [0, 1, 2, 3], h, l, h);
      },
    ],
    [
      0.52,
      () => {
        const l = 1.5 + r() * 2.4,
          h = 0.7 + r() * 0.6;
        put('woodpile', l, 1.1, [0, 1, 2], h * 0.8, l, h);
      },
    ],
    [
      0.42,
      () => {
        put('tandoor', 2.2, 1.4, [0, 1, 3], 0.6);
      },
    ],
    [
      0.44,
      () => {
        const l = Math.min(5.5, 3 + r() * 3);
        put('laundry', l, 0.7, [0, 1, 2, 3], 0, l, undefined, 1.1);
      },
    ],
    [
      area > 40 ? 0.42 : 0,
      () => {
        const l = 2.2 + r() * Math.min(4, R.hw),
          d = Math.min(R.hd, 1.2 + r() * 1.8);
        put('beds', l, d, [0, 1, 2], 0, l, d);
      },
    ],
    [
      area > 60 ? 0.3 : 0,
      () => {
        put('pen', 2.9, 2, [0, 1, 2], 0, 2.9, 2);
      },
    ],
    [
      0.5,
      () => {
        put('drums', 1.7, 0.9, [0, 1, 3], 0.7);
      },
    ],
    [
      area > 40 ? 0.26 : 0,
      () => {
        const l = 2.4 + r() * 1.4;
        put('lean', l, 2.2, [0, 1, 2], 0, l);
      },
    ],
    [
      0.12,
      () => {
        put('well', 2, 1.6, [0, 1, 2], 0, undefined, undefined, 1);
      },
    ],
    [
      area > 50 ? 0.2 : 0,
      () => {
        put('trellis', 3.2, 2.5, [0, 1, 3], 0, 3.2);
      },
    ],
    [
      0.24,
      () => {
        put('hay', 2.4, 2.4, [0, 1, 2], 1, 1);
      },
    ],
    [
      0.1,
      () => {
        put('rugline', 3.3, 1.2, [0, 1, 2]);
      },
    ],
    [
      0.22,
      () => {
        put('bicycle', 0.6, 1.8, [0, 1, 3], 0, undefined, undefined, 0.5);
      },
    ],
    [
      0.24,
      () => {
        put('toys', 2, 1.3, [0, 1, 2, 3]);
      },
    ],
    [
      area > 60 ? 0.1 : 0,
      () => {
        put('swing', 2.4, 2, [0, 1, 2]);
      },
    ],
    [
      0.34,
      () => {
        put('pots', 1.6, 1.1, [3, 0, 1]);
      },
    ],
    [
      0.1,
      () => {
        put('takht', 3.4, 1.9, [0, 1, 3], 0.4, undefined, undefined, 1.15);
      },
    ],
  ];
  let n = 2 + Math.min(6, area / 24);
  for (const [c] of deck) void c;
  const order = deck.map((d) => ({ d, k: r() / (d[0] + 1e-3) })).sort((a, b) => a.k - b.k);
  for (const { d } of order) {
    if (n < 1) break;
    if (d[0] === 0 || r() > d[0] + 0.25) continue;
    d[1]();
    n--;
  }
  if (area > 60) plot();
  /** Nearly every large yard here has a planted plot in the middle, some a plastic tunnel beside it (satellite pictures). Own dice, so the rest of the yard stays as it was. */
  function plot() {
    const q = rng((H.s * 5.13 + 0.391) % 1);
    if (q() > 0.94) return;
    const free = (l: number, d: number, gap: number): [number, number] | null => {
      let best: [number, number] | null = null,
        m = 1e9;
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) {
          const u = ((R.hw - l / 2 - 0.9) * i) / 4,
            v = ((R.hd - d / 2 - 0.9) * j) / 4;
          if (R.hw < l / 2 + 0.9 || R.hd < d / 2 + 0.9) return null;
          const b: Box = [u - l / 2, v - d / 2, u + l / 2, v + d / 2],
            k = Math.hypot(u, v);
          if (k >= m || taken.some((c) => c[0] < b[2] + gap && c[2] > b[0] - gap && c[1] < b[3] + gap && c[3] > b[1] - gap)) continue;
          let ok = true;
          for (let e = 0; e <= 4 && ok; e++)
            for (let f = 0; f <= 4 && ok; f++) ok = T.houseAt(...at(u + (l / 2 + 0.7) * (e / 2 - 1), v + (d / 2 + 0.7) * (f / 2 - 1))) < 0;
          const [lo, hi] = ground(b);
          if (ok && hi - lo < 1.8) {
            m = k;
            best = [u, v];
          }
        }
      return best;
    };
    const lay = (t: string, l: number, d: number): [number, number] | null => {
      const p = free(l, d, 0.45);
      if (!p) return null;
      taken.push([p[0] - l / 2, p[1] - d / 2, p[0] + l / 2, p[1] + d / 2]);
      const [x, z] = at(...p);
      T.add(t, x, z, Math.atan2(-R.az, R.ax), q(), T.height(x, z), l, d);
      return p;
    };
    for (const k of [0.66, 0.54, 0.44, 0.35, 0.27]) {
      const l = Math.min(13, R.hw * 2 * k),
        d = Math.min(10, R.hd * 2 * k * 0.95);
      if (l < 2.4 || d < 2) break;
      const p = lay('garden', l, d);
      if (!p) continue;
      const n = Math.min(6, Math.round((l * d) / 13));
      for (let i = 0; i < n; i++) {
        const [x, z] = at(p[0] + (q() - 0.5) * (l - 1), p[1] + (q() - 0.5) * (d - 1));
        T.add(TH + 'sapling', x, z, q() * 6, q());
      }
      break;
    }
    if (area > 150 && q() < 0.4) {
      const p = lay('tunnel', 6.5, 3.2) ?? lay('tunnel', 4.6, 2.8);
      if (p) {
        const c = taken[taken.length - 1],
          [x, z] = at(...p);
        T.box(x, T.height(x, z) + 0.8, z, (c[2] - c[0]) / 2, 0.95, (c[3] - c[1]) / 2, Math.atan2(-R.az, R.ax));
      }
    }
  }
}
