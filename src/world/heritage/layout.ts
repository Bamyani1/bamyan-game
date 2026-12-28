/** The cliff line wrapped round both ends, its height, scree and quiet zones, the niche frames, and the cap that joins the plateau. */
import type { World } from '../world';
import { clamp, type Field, lerp, n3, Path, rng, smooth, toWorld, type Frame, type PathData } from './lib';
import type { RoomSpot } from './caves';
/** BACK: how deep the end walls run into the rock. EXT: reach past the surveyed ends. CR: corner radius. */
const BACK = 50,
  EXT = 7,
  CR = 12,
  SIDE = BACK - 4;
export interface Layout {
  data: PathData;
  rooms: RoomSpot[];
  L: number;
  /** Point at s metres along the surveyed line, d metres into the rock. */ E: (s: number, d: number) => [number, number];
}
export const SEATED = [0.5, 0.72, 0.86];
/** Fans of fallen earth against the wall: metres from the big (0) or small (1) niche, half width, height. The first is the large one east of the big niche. */
const FANS: [number, number, number, number][] = [
  [0, 92, 50, 27],
  [0, 215, 34, 14],
  [0, 335, 60, 19],
  [1, -86, 34, 10],
  [1, 74, 44, 13],
  [0, -104, 30, 9],
];

/** Side ravines that open in the wall, after satellite pictures: x and z of the mouth, half width, how far it runs back, share of the wall height left in the middle. The first is the large one between the niches, the others break up both ends. */
const RAVINES: [number, number, number, number, number][] = [
  [-532, -925, 36, 27, 0.25],
  [-1107, -657, 27, 18, 0.35],
  [-42, -947, 12, 13, 0.6],
  [2, -952, 26, 20, 0.35],
];
export function layout(w: World): Layout {
  const c = w.j.cliff,
    n = c.foot.length,
    s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(c.pts[i * 2] - c.pts[i * 2 - 2], c.pts[i * 2 + 1] - c.pts[i * 2 - 1]));
  const L = s[n - 1];
  const E = (q: number, d: number): [number, number] => {
    const e = clamp(q, 0, L);
    let i = 0,
      hi = n - 1;
    while (hi - i > 1) {
      const m = (i + hi) >> 1;
      if (s[m] <= e) i = m;
      else hi = m;
    }
    const t = (e - s[i]) / (s[i + 1] - s[i]),
      A = (a: number[], k: number) => lerp(a[i * 2 + k], a[i * 2 + 2 + k], t);
    let nx = A(c.normal, 0),
      nz = A(c.normal, 1);
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    return [A(c.pts, 0) - nx * d + nz * (q - e), A(c.pts, 1) - nz * d - nx * (q - e)];
  };
  const pts: [number, number][] = [];
  for (let d = BACK; d > CR; d--) pts.push(E(-EXT, d));
  const arc = (f: (sn: number, cs: number) => [number, number]) => {
    for (let a = 0; a <= 12; a++) pts.push(f(Math.sin((a / 24) * Math.PI), Math.cos((a / 24) * Math.PI)));
  };
  arc((sn, cs) => E(-EXT + CR - CR * cs, CR - CR * sn));
  for (let q = -EXT + CR + 1; q < L + EXT - CR; q++) pts.push(E(q, 0));
  arc((sn, cs) => E(L + EXT - CR + CR * sn, CR - CR * cs));
  for (let d = CR + 1; d <= BACK; d++) pts.push(E(L + EXT, d));
  const P: number[] = [...pts[0]];
  {
    let left = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        l = Math.hypot(bx - ax, bz - az);
      let t = 1 - left;
      while (t <= l) {
        P.push(ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l);
        t++;
      }
      left = l - (t - 1);
    }
  }
  const N = P.length / 2,
    A = () => new Float32Array(N),
    d: PathData = {
      n: N,
      px: A(),
      pz: A(),
      nx: A(),
      nz: A(),
      foot: A(),
      H: A(),
      talus: A(),
      calm: A(),
      gully: A(),
      wild: A(),
      keep: A(),
      notch: A(),
      u0: BACK - EXT,
      L,
      ub: 0,
      us: 0,
    };
  for (let i = 0; i < N; i++) {
    d.px[i] = P[i * 2];
    d.pz[i] = P[i * 2 + 1];
  }
  for (let i = 0; i < N; i++) {
    let x = 0,
      z = 0;
    for (let k = 1; k <= 5; k++) {
      const a = Math.max(0, i - k),
        b = Math.min(N - 1, i + k);
      x += d.px[b] - d.px[a];
      z += d.pz[b] - d.pz[a];
    }
    const l = Math.hypot(x, z);
    d.nx[i] = -z / l;
    d.nz[i] = x / l;
  }
  const find = (x: number, z: number) => {
    let b = 0,
      m = 1e9;
    for (let i = 0; i < N; i++) {
      const q = Math.hypot(d.px[i] - x, d.pz[i] - z);
      if (q < m) {
        m = q;
        b = i;
      }
    }
    return b;
  };
  d.ub = find(c.big.x, c.big.z);
  d.us = find(c.small.x, c.small.z);
  const p = new Path(d),
    raw = A();
  for (let i = 0; i < N; i++) {
    raw[i] = 1e9;
    for (const o of [0, 1.5, 4]) raw[i] = Math.min(raw[i], w.heightAt(...p.at(i, o)));
  }
  for (let i = 0; i < N; i++) {
    let a = 0,
      k = 0;
    for (let j = Math.max(0, i - 4); j <= Math.min(N - 1, i + 4); j++) {
      a += raw[j];
      k++;
    }
    d.foot[i] = a / k;
  }
  // The wall is torn in some stretches and plain in others. Gullies come at uneven distances, none where people walk or climb.
  const seats = SEATED.map((f) => lerp(d.ub, d.us, f)),
    cuts: { u: number; w: number; n: number; fan: number }[] = [],
    R = rng(902);
  for (let i = 0; i < N; i++) {
    d.keep[i] = smooth(18, 28, i - d.us) * smooth(104, 94, i - d.us);
    d.wild[i] = smooth(0.38, 0.72, n3(i / 63, 4, 9)) * smooth(48, 90, Math.abs(i - d.ub)) * smooth(26, 60, Math.abs(i - d.us)) * (1 - d.keep[i]);
  }
  for (let u = SIDE + 18; u < N - SIDE - 18; u += 13 + R() * R() * 62 * (1.25 - d.wild[Math.min(N - 1, Math.round(u))])) {
    const big = R() * (0.45 + 0.55 * p.a('wild', u)),
      k = R();
    if (Math.abs(u - d.ub) < 46 || Math.abs(u - d.us) < 28 || p.a('keep', u) > 0 || seats.some((s) => Math.abs(u - s) < 15)) continue;
    cuts.push({ u, w: 1.6 + big * 6.5, n: 0.25 + big * 0.95, fan: k < 0.45 ? 5 + big * 13 : 0 });
  }
  for (const c of cuts)
    for (let i = Math.floor(c.u - c.w - 1); i <= c.u + c.w + 1; i++) d.gully[i] = Math.max(d.gully[i], c.n * Math.pow(clamp(1 - Math.abs(i - c.u) / c.w), 0.8));
  const low = A();
  for (const [x, z, hw, dp, lo] of RAVINES) {
    const c = find(x, z);
    for (let i = Math.max(0, Math.floor(c - hw)); i <= Math.min(N - 1, c + hw); i++) {
      const k = clamp(1 - Math.abs(i - c) / hw);
      d.notch[i] = Math.max(d.notch[i], dp * Math.pow(k, 0.85));
      d.gully[i] = Math.max(d.gully[i], 0.5 * smooth(0, 0.2, k));
      low[i] = Math.max(low[i], (1 - lo) * smooth(0, 1, k));
    }
  }
  /** Where the wall runs out into the slope, stumps and small crags still stand up out of it. */
  const crag = (i: number, end: number, worn: number) => {
    const z = smooth(SIDE - 16, SIDE + 4, end) * smooth(SIDE + 74, SIDE + 34, end),
      q = i / 8.5 + n3(i / 19, 6, 2) * 1.8,
      k = Math.floor(q),
      a = n3(k + 0.5, 21, 3.5),
      b = n3(k + 1.5, 21, 3.5);
    return z * (Math.max(0, lerp(a, b, smooth(0.72, 1, q - k)) - 0.3) * 13 * (0.35 + 0.65 * worn) + n3(i / 2.3, 8, 4) * 1.3);
  };
  for (let i = 0; i < N; i++) {
    const we = i < SIDE,
      ea = i > N - 1 - SIDE,
      end = Math.min(i, N - 1 - i);
    let y = w.heightAt(...p.at(i, -BACK));
    if (we || ea) y = lerp(w.heightAt(...p.at(we ? 0 : N - 1)) + 0.1, w.heightAt(...p.at(we ? SIDE : N - 1 - SIDE, -BACK)), smooth(0, 1, end / SIDE));
    const gully = (smooth(0.35, 0.9, n3(i / 11, 2, 1)) * 4.2 + n3(i / 4.5, 5, 1) * 1.3) * Math.min(1, (end / SIDE) * 0.9);
    const run = i < N / 2 ? 50 : 30,
      worn =
        end < SIDE - 6 ? 1 : smooth(SIDE - 6, SIDE + run, end + (n3(i / 5, 9, 3) - 0.5) * 9 * smooth(0, 12, end - SIDE + 6) * smooth(0, 10, SIDE + run - end)); // both ends wear down into the slope
    // skyline: broken blocks and notches where gullies reach the rim, not one even row of teeth
    const block = (o: number) => {
        const q = i / o + n3(i / 23, o, 5) * 2.2,
          k = Math.floor(q);
        return lerp(n3(k + 0.5, o, 3.5), n3(k + 1.5, o, 3.5), smooth(0.8, 1, q - k));
      },
      torn =
        (d.gully[i] * (4 + 6 * d.wild[i]) + (block(17) - 0.35) * (4.5 + 8 * d.wild[i]) + (block(5.3) - 0.5) * 3 + (n3(i / 2.6, 5, 1) - 0.5) * 1.1) *
        Math.min(1, (end / SIDE) * 0.9);
    d.H[i] = Math.max(0.3, (y - lerp(torn, gully, d.keep[i]) - d.foot[i]) * worn * (1 - low[i])) + crag(i, end, worn);
  }
  // walk-in rooms: where the ground in front is level with the floor behind the face
  const cand: { u: number; y: number; s: number }[] = [];
  for (let u = SIDE + 16; u < N - SIDE - 16; u += 2) {
    const b = Math.abs(u - d.ub),
      q = Math.abs(u - d.us);
    if (
      b < 38 ||
      q < 22 ||
      p.a('notch', u - 8) + p.a('notch', u) + p.a('notch', u + 8) > 0 ||
      FANS.some((f) => f[3] > 12 && Math.abs(u - (f[0] ? d.us : d.ub) - f[1]) < f[2] * 0.8) ||
      p.a('H', u) < 24
    )
      continue;
    const y = w.heightAt(...p.at(u, -3));
    let sc = 0.006 * Math.min(b, q);
    for (const o of [2, 5, 8, 12, 18]) for (const k of [-2, 0, 2]) sc += Math.max(0, Math.abs(w.heightAt(...p.at(u + k, o)) - y) - 0.25) * (o < 9 ? 1.5 : 0.7);
    for (const o of [-1.5, -5]) sc += Math.abs(w.heightAt(...p.at(u, o)) - y) * 4;
    cand.push({ u, y, s: sc });
  }
  cand.sort((a, b) => a.s - b.s);
  const rooms: RoomSpot[] = [];
  for (const k of cand) if (rooms.length < 10 && rooms.every((r) => Math.abs(r.u - k.u) > 13)) rooms.push(k);
  for (let i = 0; i < N; i++) {
    const b = Math.abs(i - d.ub),
      q = Math.abs(i - d.us);
    let k = 1,
      cm = Math.max(1 - smooth(34, 62, b), 1 - smooth(20, 42, q));
    for (const r of rooms) {
      const e = Math.abs(i - r.u);
      k = Math.min(k, smooth(3.5, 9, e));
      cm = Math.max(cm, (1 - smooth(4, 12, e)) * 0.8);
    }
    for (const f of SEATED) cm = Math.max(cm, 1 - smooth(8, 22, Math.abs(i - lerp(d.ub, d.us, f))));
    d.talus[i] = (2.2 + 6.5 * n3(i / 38, 7, 7)) * k * smooth(23, 40, b) * smooth(13, 24, q) * smooth(0, 30, Math.min(i, N - 1 - i));
    d.calm[i] = cm;
  }
  // the great fans, only as high as the ground in front can carry them
  const fan = A();
  for (let i = 0; i < N; i++) {
    for (const f of FANS) {
      const e = Math.abs(i + (n3(i / 9, 4, 6) - 0.5) * 9 - (f[0] ? d.us : d.ub) - f[1]) / f[2];
      if (e < 1) fan[i] = Math.max(fan[i], f[3] * Math.pow(1 - e, 0.8) * (0.9 + 0.2 * n3(i / 14, 2, 8)));
    }
    for (const c of cuts)
      if (c.fan) {
        const e = Math.abs(i + (n3(i / 5, 6, 6) - 0.5) * 6 - c.u) / (c.fan * 1.25);
        if (e < 1) fan[i] = Math.max(fan[i], c.fan * Math.pow(1 - e, 0.9));
      }
    for (const r of rooms) fan[i] *= smooth(8, 26, Math.abs(i - r.u));
    for (const f of SEATED) fan[i] *= smooth(7, 20, Math.abs(i - lerp(d.ub, d.us, f)));
    while (fan[i] > 0.5 && w.heightAt(...p.at(i, (fan[i] + 4.2) * 1.35)) < d.foot[i] - 3.4) fan[i] -= 0.5;
  }
  for (let q = 0; q < 40; q++) {
    let a = fan[0];
    for (let i = 1; i < N - 1; i++) {
      const b = fan[i];
      fan[i] = Math.min(b + 0.3, (a + b * 2 + fan[i + 1]) / 4);
      a = b;
    }
  }
  for (let i = 0; i < N; i++) d.talus[i] = Math.max(d.talus[i], fan[i]);
  for (let i = 0; i < N; i++) d.talus[i] *= 1 - smooth(2, 9, d.notch[i]); // the mouth of a ravine is washed clean
  return { data: d, rooms, L, E };
}
/** Frame of a niche. Floor level clears the ground inside. */
export function frame(p: Path, u: number, w: World, xs: [number, number], zs: [number, number]): Frame {
  const [ox, oz] = p.at(u),
    nx = p.a('nx', u),
    nz = p.a('nz', u),
    f: Frame = { ox, oz, tx: nz, tz: -nx, nx, nz, y0: 0, u };
  let y = -1e9;
  for (let x = xs[0]; x <= xs[1]; x++)
    for (let z = zs[0]; z <= zs[1]; z++) {
      const q = toWorld(f, x, 0, z);
      y = Math.max(y, w.heightAt(q[0], q[2]));
    }
  f.y0 = y + 0.05;
  return f;
}
/** Top of the rock, from the rim back to the plateau, as one grid; `parts` are index lists for eight draws. */
export function cap(l: Layout, p: Path, F: Field, w: World) {
  const { E, L } = l,
    U = p.U,
    NT = 26,
    S: number[] = [],
    T: number[] = [],
    ARC = CR * Math.PI * 0.5,
    A0 = BACK - CR;
  for (let i = 0; i <= 26; i++) S.push(-EXT + CR - CR * Math.cos((i / 26) * Math.PI * 0.5));
  for (let q = -EXT + CR + 1.5; q < L + EXT - CR - 1; q += 1.8) S.push(q);
  for (let i = 26; i >= 0; i--) S.push(L + EXT - CR + CR * Math.cos((i / 26) * Math.PI * 0.5));
  for (let j = 0; j <= 19; j++) T.push(Math.pow(j / 19, 1.2) * 0.79);
  for (const d of [41, 42.5, 44, 45.5, 47, 48.5, 50]) T.push(d / BACK);
  const rim = (u: number): [number, number, number] => {
    const H = p.a('H', u),
      [x, z] = p.at(u, F.at(u, H));
    return [x, p.a('foot', u) + H, z];
  };
  const lo = -EXT + CR,
    hi = L + EXT - CR,
    uOf = (q: number) =>
      q < lo
        ? A0 + CR * Math.acos(clamp((lo - q) / CR))
        : q > hi
          ? U - A0 - CR * Math.acos(clamp((q - hi) / CR))
          : A0 + ARC + ((q - lo) * (U - 2 * (A0 + ARC))) / (hi - lo);
  const d0 = (q: number) => {
    const e = Math.min(q + EXT, L + EXT - q);
    return e >= CR ? 0 : CR - Math.sqrt(Math.max(0, CR * CR - (CR - e) ** 2));
  };
  const M = NT + 3,
    pos = new Float32Array(S.length * M * 3),
    k = new Uint8Array(S.length * M * 4),
    uv = new Float32Array(S.length * M * 2),
    parts: number[][] = Array.from({ length: 8 }, () => []);
  S.forEach((q, i) => {
    const a = uOf(q),
      R = rim(a),
      tilt =
        smooth(0.25, 0.9, Math.abs(p.a('foot', a + 4) + p.a('H', a + 4) - p.a('foot', a - 4) - p.a('H', a - 4)) / 8) *
        smooth(3, 12, Math.min(q + EXT, L + EXT - q)),
      B0 = E(q, d0(q)),
      dx = R[0] - B0[0],
      dz = R[2] - B0[1],
      ds = Math.min(q + EXT, L + EXT - q),
      we = q < L / 2,
      low = Math.min(...[-9, -6, -3, 0, 3, 6, 9].map((v) => p.a('foot', a + v) + p.a('H', a + v))),
      back = E(q, BACK),
      yb = w.heightAt(...back),
      sl = clamp((yb - w.heightAt(...E(q, BACK + 5))) / 5, -0.8, 0.8);
    for (let j = 0; j < M; j++) {
      const t = j === 0 ? 0 : T[Math.min(j - 1, NT)],
        d = lerp(d0(q), BACK, t) + (j === M - 1 ? 3 : 0),
        B = E(q, d),
        f = Math.max(0, 1 - (t * BACK) / Math.max(9, 3 * Math.hypot(dx, dz))) ** 2 * smooth(50, 40, d);
      let x = B[0] + dx * f,
        z = B[1] + dz * f;
      const gt = d > 47 ? w.heightAt(...B) : yb + sl * Math.min(BACK - d, 10);
      let y =
        lerp(R[1], gt, smooth(0, 0.85, Math.pow(t, 0.7))) +
        (n3(x * 0.12, 1, z * 0.12) - 0.5) * 3 * Math.sin(Math.PI * t) +
        (n3(x * 0.5, 4, z * 0.5) - 0.5) * 0.5 * Math.sin(Math.PI * t);
      {
        /* badland ribs where the slope behind the rim is steep: sharp crests, water runs between them */ const st =
          smooth(0.12, 0.45, Math.abs(gt - R[1]) / 40) * smooth(0, 0.14, t) * smooth(46, 38, d) * smooth(3, 12, ds);
        if (st > 0) {
          const m = q + (n3(q / 23, d / 17, 3) - 0.5) * 14,
            rib = (s: number, o: number) => Math.abs(n3(m / s, o, d / (s * 5)) * 2 - 1);
          /* only cut in: what stands up behind the rim shows as pale spikes over the cliff */ y += st * ((rib(11, 5) - 1) * 6 + (rib(4.6, 8) - 1) * 1.6);
        }
      }
      /* no hump beside a notch in the rim: seen from the foot its smooth back would look out of it */ y = lerp(Math.min(y, Math.max(low, R[1] - d) + d * 0.3), y, smooth(34, 47, d));
      if (tilt > 0) {
        /* the side of a ravine is torn as well */ const st = tilt * smooth(0, 0.1, t) * smooth(47, 40, d),
          r2 = (s: number, o: number) => Math.abs(n3(q / s + n3(d / 9, q / 9, o) * 0.8, d / (s * 0.8), o) * 2 - 1);
        y += st * ((Math.abs(n3(d / 8.5 + n3(q / 14, 2, 41) * 1.1, 5, 21) * 2 - 1) - 1) * 8 + (r2(6, 33) - 1) * 2.5);
      }
      const e = Math.max(0, 1 - ds / 8);
      if (e > 0 && d > CR - 0.01) {
        const Q = rim(clamp(we ? BACK - d : U - (BACK - d), 0, U)),
          e0 = E(we ? -EXT : L + EXT, Math.min(d, BACK));
        if (ds < 0.01) [x, y, z] = Q;
        else {
          x += (Q[0] - e0[0]) * e * e;
          z += (Q[2] - e0[1]) * e * e;
          y = lerp(y, Q[1], smooth(0, 1, e));
        }
      }
      if (d > 40 && d < 49.9) {
        let m = y;
        for (const k of [-2, -1, 0, 1, 2]) for (const o of [0, 0.8]) m = Math.max(m, w.heightAt(...E(q + k, d + o)));
        y = Math.max(y, Math.min(m, y + 4 + p.a('notch', a))) + 0.25 * smooth(50, 48, d);
      }
      if (j === 0) {
        y -= 0.9 + 3 * tilt;
        x += (back[0] - x) * 0.02;
        z += (back[1] - z) * 0.02;
      }
      if (j === M - 1) y = Math.min(y, gt) - 1;
      else if (d >= 49.9) y = gt + 0.03;
      const o = i * M + j;
      pos.set([x, y, z], o * 3);
      uv.set([a, d], o * 2);
      k.set([255, 255, 0, 128], o * 4);
    }
    if (i)
      for (let j = 0; j < M - 1; j++) {
        const o = (i - 1) * M + j;
        parts[Math.min(7, Math.floor(((i - 1) / S.length) * 8))].push(o, o + M, o + M + 1, o, o + M + 1, o + 1);
      }
  });
  return { pos, k, uv, parts };
}
