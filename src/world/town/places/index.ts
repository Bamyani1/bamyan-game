/** Puts the named places into the town: sites to keep free, solid parts, and the draw functions. */
import { L, rng, signBoard, type MB, type RGB } from '../mb';
import { at, fr, nameId, type Site, type Town } from './types2';
import { drawCiv, solidCiv } from './civ';
import { S as CS, drawCulture, solidCulture } from './culture';
import { STEEL, TH, THINGS, gnd, keep, place, thingFns, type Fn } from './kit';
import { PLINTH, TIERS } from './square';
import { CEMETERY, GRAVEWALL, KEEP, LAWNS, LOOSE, PATHS, PLACES, YARDS, type Place } from './list';
let all: Place[] | null = null;
const places = () => (all ??= PLACES(nameId));
const inside = (x: number, z: number, p: number[]) => {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
};
/** Distance to a line of points. */
const near = (x: number, z: number, p: number[]) => {
  let o = 1e9;
  for (let i = 0; i < p.length - 2; i += 2) {
    const a = p[i + 2] - p[i],
      b = p[i + 3] - p[i + 1],
      t = Math.max(0, Math.min(1, ((x - p[i]) * a + (z - p[i + 1]) * b) / (a * a + b * b)));
    o = Math.min(o, Math.hypot(x - p[i] - a * t, z - p[i + 1] - b * t));
  }
  return o;
};
/** Where each part of the culture centre is hooked to the ground, so that it is drawn in full when you stand at it. */
const HOOK: [number, number][] = [
  [16, 14 - CS],
  [57, 45 - CS],
  [20, 58 - CS],
  [44, 14 - CS],
];
export function placeSites(): Site[] {
  const o: Site[] = places().map((p, i) => {
    const { w, d } = p.c;
    return {
      n: p.n,
      t: 'pl_civ',
      f: fr(p.x + (Math.sin(p.yaw) * d) / 2, p.z + (Math.cos(p.yaw) * d) / 2, p.yaw, w),
      d: d + (p.c.back !== undefined ? 4 : 0),
      front: p.front,
      b: i,
    };
  });
  o.push({ n: 'culture', t: 'pl_culture', f: fr(-317.5, 168.8, 0.5456, CS), d: CS, front: 1 });
  for (const [x, z, w, d] of KEEP) o.push({ n: 'keep', t: 'none', f: fr(x, z + d / 2, 0, w), d, front: 0 });
  return o;
}
export function buildPlace(T: Town, s: Site) {
  const { f } = s,
    yaw = Math.atan2(-f.az, f.ax);
  if (s.t === 'pl_culture') {
    const y = (s.y = solidCulture(T, s));
    HOOK.forEach(([x, z], i) => {
      const [a, b] = at(f, x, z);
      T.add('pl_culture', a, b, yaw, 0.5, y, CS, CS, i);
    });
    return;
  }
  const p = places()[s.b!],
    c = p.c;
  let hi = -1e9,
    lo = 1e9,
    y = -1e9;
  for (let a = 0; a <= 8; a++)
    for (let b = 0; b <= 6; b++) {
      const x = (c.w * a) / 8,
        z = 1.5 + (c.ver ?? 0) - ((c.d + 3 + (c.ver ?? 0)) * b) / 6,
        h = T.height(...at(f, x, z));
      hi = Math.max(hi, h);
      lo = Math.min(lo, h);
      if (c.room && x > c.room.x0 - 3 && x < c.room.x1 + 3) y = Math.max(y, h);
    }
  for (const x of [-0.8, 0, 0.8]) {
    y = Math.max(y, T.height(...at(f, c.door[0] + x, (c.ver ?? 0) + 1.7)));
    if (c.back !== undefined) y = Math.max(y, T.height(...at(f, c.back + x, -c.d - 1.7)));
  }
  y = Math.max(y, hi - 1.5) + 0.12;
  c.deep = y - lo + 0.8;
  s.y = y;
  T.add('pl_civ', f.x, f.z, yaw, 0.5, y, c.w, c.d, s.b);
  solidCiv(T, f, y, c);
  steps(T, f, y, c.door[0], c.door[1], (c.ver ? c.ver - 1.3 : 0) + 1.65, 1);
  if (c.back !== undefined) steps(T, f, y, c.back, c.door[1], -c.d - 1.65, -1);
  if (p.beds) {
    const n = c.w * 0.32,
      m = c.door[0];
    for (const q of [-1, 1]) {
      const L0 = Math.min(5, n / 2 - 0.4),
        [x, z] = at(f, m + q * (c.w * 0.27 + 0.6), 2.2);
      if (L0 > 1) T.add(TH + 'bed2', x, z, yaw, 0.3 + q * 0.2, undefined, Math.round(L0));
    }
  }
  if (c.room) T.anchor('in_' + p.n.toLowerCase().replace(/[^a-z]+/g, '_'), ...at(f, c.door[0], -2.2), yaw + Math.PI, y);
}
/** More steps where the ground falls away from the door. */
function steps(T: Town, f: Site['f'], y: number, x: number, w: number, z0: number, s: number) {
  let h = y - 0.17,
    z = z0;
  for (let i = 0; i < 14; i++) {
    const [a, b] = at(f, x, z + s * 0.17);
    if (h - T.height(a, b) < 0.26) break;
    h -= 0.17;
    T.fbox(f, x - w / 2 - 0.5, h - 2.5, Math.min(z, z + s * 0.34), x + w / 2 + 0.5, h, Math.max(z, z + s * 0.34));
    T.add('pl_step', a, b, Math.atan2(-f.az, f.ax), 0.5, h, w + 1);
    z += s * 0.34;
  }
}
/** Walls, gates, fences, masts, graves and the rest, after all buildings stand. */
/** Nobody leaves goods, ovens or stacks before a named place: 15 m, or up to the road. */
export function keepFronts(T: Town) {
  const res = (T as unknown as { res: ReturnType<Town['rectOf']>[] }).res;
  for (const q of T.sites)
    if (q.t === 'pl_civ' || q.t === 'pl_culture') {
      let d = 1;
      while (
        d < 15 &&
        [0, 0.25, 0.5, 0.75, 1].every((k) => {
          const [x, z] = at(q.f, q.f.w * k, d + 1);
          return T.edge(x, z).d > 1.6;
        })
      )
        d++;
      if (d > 1) res.push(T.rectOf(q.f, 0, d));
    }
}
export function buildGrounds(T: Town) {
  const ok = (x: number, z: number, r = 0.3) => !T.solidAt(x, z, r) && T.edge(x, z).d > 0.7 && T.river(x, z) > 1.5 && Math.abs(x) < 2040 && Math.abs(z) < 2040;
  const run = (
    p: number[],
    close: boolean,
    gates: [number, number, number, string?][],
    put: (a: number, b: number, c: number, d: number, i: number) => void,
    step: number,
  ) => {
    const n = p.length / 2;
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const k = (i + 1) % n,
        x0 = p[i * 2],
        z0 = p[i * 2 + 1],
        dx = p[k * 2] - x0,
        dz = p[k * 2 + 1] - z0,
        l = Math.hypot(dx, dz);
      if (l < 0.5) continue;
      const cuts: [number, number][] = [];
      for (const g of gates) {
        const t = ((g[0] - x0) * dx + (g[1] - z0) * dz) / l;
        if (t > 0 && t < l && Math.abs((g[0] - x0) * dz - (g[1] - z0) * dx) / l < 3) cuts.push([t - g[2] / 2 - 0.5, t + g[2] / 2 + 0.5]);
      }
      const m = Math.max(1, Math.round(l / step));
      let a = 0,
        was = false;
      const end = (b: number) => {
        if (was && b - a > 0.6) put(x0 + (dx * a) / l, z0 + (dz * a) / l, x0 + (dx * b) / l, z0 + (dz * b) / l, i);
        was = false;
      };
      const stop = [...cuts.flat(), ...Array.from({ length: m + 1 }, (_, q) => (l * q) / m)].filter((v) => v >= 0 && v <= l).sort((q, r) => q - r);
      for (let q = 0; q < stop.length - 1; q++) {
        const u = stop[q],
          v = stop[q + 1],
          c = (u + v) / 2;
        if (v - u < 0.01) continue;
        const good = !cuts.some((g) => c > g[0] && c < g[1]) && ok(x0 + (dx * c) / l, z0 + (dz * c) / l) && ok(x0 + (dx * u) / l, z0 + (dz * u) / l, 0.1);
        if (good && !was) {
          a = u;
          was = true;
        }
        if (!good) end(u);
      }
      end(l);
    }
  };
  for (const Y of YARDS) {
    run(Y.p, true, Y.gates, (a, b, c, d) => T.wall(a, b, c, d, Y.h, 0.36, Y.k, 0.4), 2);
    for (const [gx, gz, w, name] of Y.gates) {
      let best = 1e9,
        yw = 0;
      const n = Y.p.length / 2;
      let cx = 0,
        cz = 0;
      for (let i = 0; i < n; i++) {
        cx += Y.p[i * 2] / n;
        cz += Y.p[i * 2 + 1] / n;
      }
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n,
          x0 = Y.p[i * 2],
          z0 = Y.p[i * 2 + 1],
          dx = Y.p[k * 2] - x0,
          dz = Y.p[k * 2 + 1] - z0,
          l = Math.hypot(dx, dz),
          e = Math.abs((gx - x0) * dz - (gz - z0) * dx) / l,
          t = ((gx - x0) * dx + (gz - z0) * dz) / l;
        if (t > 0 && t < l && e < best) {
          best = e;
          yw = Math.atan2(-dz, dx);
          if (Math.sin(yw) * (gx - cx) + Math.cos(yw) * (gz - cz) < 0) yw += Math.PI;
        }
      }
      const g = fr(gx, gz, yw, w),
        y = T.height(gx, gz);
      T.add('pl_gate', g.x, g.z, yw, 0.5, y, w, name ? nameId(name) : 0);
      for (const x of [-0.45, w + 0.45]) T.fbox(g, x - 0.45, y - 1, -0.45, x + 0.45, y + 2.9, 0.45);
    }
  }
  // wire fence on both sides of the terminal
  const f = T.sites.find((s) => s.n === 'BAMYAN AIRPORT')!.f;
  for (const [a, b] of [
    [-46, -3],
    [54, 78],
  ]) {
    const [x0, z0] = at(f, a, -4),
      [x1, z1] = at(f, b, -4);
    run([x0, z0, x1, z1], false, [], (p, q, r, s) => fence(T, p, q, r, s), 4);
  }
  // mud and brick walls of the plots round the apron, after satellite pictures
  for (const w of [
    [-186, 1030, -176, 1100],
    [-297, 1126, -253, 1116, -279, 1034],
    [-27, 1067, 23, 1064, 24, 1095, -24, 1098],
  ])
    run(w, false, [], (p, q, r, s) => T.wall(p, q, r, s, 2.2, 0.36, 0, 0.4), 3);
  for (const [k, x, z, yaw, a] of LOOSE) {
    if (k !== 'watch' && k !== 'tent' && k !== 'lawn' && k !== 'mast' && T.houseAt(x, z) >= 0) continue;
    if (k === 'nameplate' && T.edge(x, z).d < 0.4) continue;
    const n = typeof a === 'string' ? nameId(a) : (a ?? 0);
    if (THINGS[k]) {
      place(T, k, x, z, yaw, n);
      if (k === 'lantern') {
        T.out.lamps.push(x, T.height(x, z) + 3.3, z);
        round(T, x, z, [...TIERS, [PLINTH[0] * 1.1, 5]]);
      }
      if (k === 'booth')
        round(T, x, z, [
          [3.85, 0.26],
          [1.35, 4],
        ]);
      if (k === 'busshelter') {
        const y = T.height(x, z),
          part = (a: number, u: number, b: number, hx: number, hy: number, hz: number) =>
            T.box(x + Math.cos(yaw) * a + Math.sin(yaw) * b, y + u, z - Math.sin(yaw) * a + Math.cos(yaw) * b, hx, hy, hz, yaw);
        part(0, -0.13, 0, 3.6, 0.27, 1.35);
        part(0, 0.65, -1.18, 3.5, 0.52, 0.13);
        for (const a of [-2.3, 0, 2.3]) part(a, 0.35, -0.78, 1, 0.25, 0.22);
        for (const a of [-3.4, -1.13, 1.13, 3.4]) part(a, 1.4, 1.2, 0.06, 1.4, 0.06);
      }
      if (k === 'lampost') T.out.lamps.push(x + Math.sin(yaw) * 0.8, T.height(x, z) + 4.4, z + Math.cos(yaw) * 0.8);
    } else if (k === 'lawn') T.add('pl_lawn', x, z, 0, 0.5, undefined, n);
    else {
      const y = T.height(x, z);
      T.add('pl_' + k, x, z, yaw, 0.5, y);
      T.box(x, y + 2.3, z, 1.5, 4.3, 1.5, yaw);
    }
  }
  for (const [x, z, a] of [
    [-201, 925, 0.3],
    [-70, -181, 0.6],
    [-322, 291, -0.3],
    [-196, 788, 0.7],
    [-420, 1030, 0.3],
    [312, 214, -0.3],
  ])
    if (ok(x, z, 1)) {
      const q = T.add('laundry', x, z, a, 0.4);
      T.box(x, q.y + 1.3, z, 2.05, 0.65, 0.05, a);
    }
  for (const [n, gx, gz] of PATHS) {
    const s = T.sites.find((q) => q.n === n)!,
      c = places()[s.b!].c,
      [dx, dz] = at(s.f, c.door[0], 1.8),
      L0 = Math.hypot(dx - gx, dz - gz),
      k = Math.ceil(L0 / 14),
      yw = Math.atan2(dx - gx, dz - gz);
    for (let i = 0; i < k; i++) T.add('pl_path', gx + ((dx - gx) * i) / k, gz + ((dz - gz) * i) / k, yw, (i * 0.37 + 0.1) % 1, undefined, L0 / k);
    const r2 = rng(0.21 + L0 * 0.01);
    for (let i = 0; i < 6; i++) {
      const [x, z] = at(s.f, c.door[0] + (i < 3 ? -1 : 1) * (5.5 + (i % 3) * 1.1), 4.2);
      if (ok(x, z, 0.1) || T.houseAt(x, z) < 0) T.add(r2() < 0.5 ? 'motorbike' : 'bicycle', x, z, Math.atan2(-s.f.az, s.f.ax) + 0.2 + r2() * 0.2, r2());
    }
  }
  // the other doors: a trodden way out to the road or 16 m on, then a bench, a flower bed and a young tree beside it where there is room
  const far = new Set(PATHS.map((p) => p[0]));
  for (const s of T.sites)
    if (s.t === 'pl_civ' && !far.has(s.n!) && s.n !== 'BAMYAN AIRPORT' && s.n !== 'airport fire station') {
      const c = places()[s.b!].c,
        q = rng(0.17 + ((s.b! * 0.137) % 0.8)),
        dx = c.door[0],
        w = s.f.w,
        yaw = Math.atan2(-s.f.az, s.f.ax),
        clear = (x: number, z: number, e = 0.3) => {
          const [u, v] = at(s.f, x, z);
          return T.houseAt(u, v) < 0 && T.edge(u, v).d > e && T.river(u, v) > 2;
        };
      let l = 1.8;
      while (l < 16 && clear(dx, l + 0.5) && clear(dx - 1, l + 0.5) && clear(dx + 1, l + 0.5)) l += 0.5;
      if (l > 3.5) {
        const [x, z] = at(s.f, dx, 1.6);
        T.add('pl_path', x, z, yaw, q(), undefined, l - 1.6);
      }
      if (c.bays) continue;
      const sd = dx > w / 2 ? -1 : 1,
        put = (k: string, x: number, z: number, y: number, a = 0) => {
          const [u, v] = at(s.f, x, z);
          if (x > 0.8 && x < w - 0.8 && !(s.n === 'POLICE' && k === 'sapling') && [-1.2, 0, 1.2].every((i) => clear(x + i, z + 0.6, 1.2)))
            place(T, k, u, v, y, a);
        };
      put('benchout', dx + sd * 3.6, 0.75, yaw);
      put('bed2', dx - sd * 4.4, 1.1, yaw, 1.6);
      put('sapling', dx + sd * 5.4, 4.6 + q(), q() * 6);
      put('sapling', dx - sd * 5.2, 5.2 + q(), q() * 6);
      for (let i = 0; i < 3; i++) {
        const [u, v] = at(s.f, dx + sd * (2.4 + i * 0.75), 3.2);
        if (q() < 0.6 && clear(dx + sd * (2.4 + i * 0.75), 3.6, 1)) T.add(q() < 0.5 ? 'motorbike' : 'bicycle', u, v, yaw + 0.2 + q() * 0.2, q());
      }
    }
  // a wire fence round the building site of the culture centre, open at the top of the steps
  {
    const q = T.sites.find((s) => s.n === 'culture')!.f,
      P = [
        [-3, 3],
        [CS + 3, 3],
        [CS + 3, -CS - 3],
        [-3, -CS - 3],
      ].map(([x, z]) => at(q, x, z)),
      g = at(q, 44.85, 3);
    run(P.flat(), true, [[g[0], g[1], 6]], (a, b, c, d) => fence(T, a, b, c, d), 4);
  }
  // graves: heads to the north, a little uneven, in loose rows
  const r = rng(0.613);
  let n = 0;
  for (let x = -848; x < -606; x += 5.2)
    for (let z = -772; z < -594; z += 6) {
      const a = x + (r() - 0.5) * 3,
        b = z + (r() - 0.5) * 3.4;
      if (r() < 0.38 || !inside(a, b, CEMETERY) || !ok(a, b, 1.4) || Math.hypot(a + 569, b + 591) < 12) continue;
      const g = 1 + ((r() * 3) | 0);
      for (let i = 0; i < g; i++) {
        const u = a + i * 1.9 * 0.94,
          v = b - i * 1.9 * 0.34;
        if (!ok(u, v, 0.9)) continue;
        const yaw = 0.35 + (r() - 0.5) * 0.2,
          sd = r(),
          ring = r() < 0.3 ? 1 : 0;
        if (GRAVEWALL.some((w) => near(u, v, w) < 1.7)) continue;
        const q = T.add('pl_grave', u, v, yaw, sd, undefined, ring);
        T.box(u - Math.sin(q.yaw) * 1.05, q.y + 0.22, v - Math.cos(q.yaw) * 1.05, 0.19, 0.34, 0.08, q.yaw);
        n++;
      }
    }
  T.out.stats.graves = n;
  // a low stone wall towards the road, with ways in for people
  for (const w of GRAVEWALL) for (let i = 0; i < w.length - 2; i += 2) T.wall(w[i], w[i + 1], w[i + 2], w[i + 3], 0.62, 0.42, 3, 0.4);
}
/** Solid round steps: three crossed boxes for each. */
const round = (T: Town, x: number, z: number, L: (readonly [number, number])[]) => {
  const y = T.height(x, z);
  for (const [R, h] of L) for (let i = 0; i < 3; i++) T.box(x, y + h / 2 - 0.25, z, R * 0.97, h / 2 + 0.25, R * 0.52, (i * Math.PI) / 3);
};
function fence(T: Town, a: number, b: number, c: number, d: number) {
  const l = Math.hypot(c - a, d - b),
    n = Math.max(1, Math.round(l / 9)),
    yaw = Math.atan2(-(d - b), c - a);
  for (let i = 0; i < n; i++) {
    const t = i / n,
      x = a + (c - a) * t,
      z = b + (d - b) * t,
      e = l / n;
    T.add('pl_fence', x, z, yaw, 0.5, undefined, e);
    const mx = x + ((c - a) / l) * e * 0.5,
      mz = z + ((d - b) / l) * e * 0.5,
      y = T.height(mx, mz);
    T.box(mx, y + 0.8, mz, e / 2, 1.2, 0.05, yaw);
  }
}
const fence1: Fn = (m, o, T, lod) => {
  const l = o.a!,
    f = keep(m),
    n = Math.max(1, Math.round(l / 3));
  m.mat(L.METAL, [150, 156, 154]);
  for (let i = 0; i < n; i++) {
    const x0 = (l * i) / n,
      x1 = (l * (i + 1)) / n,
      a = gnd(f, T, x0, 0),
      b = gnd(f, T, x1, 0);
    m.rod(x0, a - 0.3, 0, x0, a + 1.95, 0, 0.03, 5);
    if (lod) {
      for (const y of [0.1, 0.9, 1.8]) m.rod(x0, a + y, 0, x1, b + y, 0, 0.012, 3);
      continue;
    }
    m.rod(x0, a + 1.8, 0, x1, b + 1.8, 0, 0.018, 4);
    m.cast = 0;
    for (let y = 0.1; y < 1.8; y += 0.21) m.rod(x0, a + y, 0, x1, b + y, 0, 0.004, 3);
    for (let k = 1; k < 9; k++) {
      const t = k / 9;
      m.rod(x0 + (x1 - x0) * t, a + (b - a) * t + 0.08, 0, x0 + (x1 - x0) * t, a + (b - a) * t + 1.8, 0, 0.004, 3);
    }
    m.cast = 1;
  }
};
/** Yard gate as in a photo of a school in Bamyan: thick piers of field stone, green iron leaves, blue name board. */
const gate: Fn = (m, o, _T, lod) => {
  const w = o.a!,
    G: RGB = [65, 125, 90],
    B: RGB = [66, 108, 164];
  for (const x of [-0.45, w + 0.45]) {
    m.mat(L.STONE, [255, 250, 236]).box(x - 0.45, -1, -0.45, x + 0.45, 2.85, 0.45);
    m.mat(L.CONCRETE, [226, 220, 206]).box(x - 0.52, 2.85, -0.52, x + 0.52, 2.97, 0.52);
  }
  if (o.b) {
    signBoard(m, o.b, w / 2 - 2.1, 3, w / 2 + 2.1, 4.05, 0.08, STEEL, 50);
    m.mat(L.METAL, [150, 152, 150]).box(w / 2 - 2.1, 3, -0.02, w / 2 + 2.1, 4.05, 0.02);
    m.mat(L.METAL, B);
    for (const y of [2.98, 4.08]) m.rod(-0.4, 2.98, 0, w + 0.4, y, 0, 0.03, 5);
    m.rod(-0.4, 2.98, 0, w + 0.4, 2.98, 0, 0.045, 6);
  }
  if (lod > 1) return;
  for (const s of [0, 1]) {
    m.push()
      .move(s ? w : 0, 0, 0)
      .ry(s ? Math.PI * 0.55 : Math.PI * 0.45);
    const l = w / 2 - 0.05;
    m.mat(L.METAL, G).box(0, 0.12, -0.02, l, 1.95, 0.02);
    m.mat(L.METAL, B).box(0, 1.95, -0.02, l, 2.25, 0.02);
    if (!lod) {
      m.mat(L.METAL, [150, 180, 160]);
      for (let x = 0.25; x < l; x += 0.32) m.box(x - 0.015, 0.14, -0.035, x + 0.015, 1.93, 0.035, 1 | 2 | 16 | 32);
      m.mat(L.METAL, B);
      for (let x = 0.12; x < l; x += 0.17) m.rod(x, 2.2, 0, x, 2.62, 0, 0.012, 4, 0.002);
      m.mat(L.METAL, [160, 96, 54]).box(l - 0.2, 1, -0.05, l, 1.16, 0.05);
    }
    m.pop();
  }
};
/** Trodden way: soft edges come from tufts and stones along it. */
const path: Fn = (m, o, T, lod) => {
  const l = o.a!,
    f = keep(m),
    r = rng(o.s),
    n = Math.max(1, Math.round(l / 1.4)),
    g = (x: number, z: number) => gnd(f, T, x, z);
  m.cast = 0;
  m.mat(L.ROOF, [226, 222, 204], 0.96);
  for (let i = 0; i < n; i++) {
    const a = (l * i) / n,
      b = (l * (i + 1)) / n,
      w = (z: number) => 1.15 + Math.sin(z * 0.9 + f[0]) * 0.12;
    for (const [u, v] of [
      [-1, 0],
      [0, 1],
    ])
      m.tq(
        u * w(b),
        g(u * w(b), b) + (u ? 0.012 : 0.04),
        b,
        v * w(b),
        g(v * w(b), b) + (v ? 0.012 : 0.04),
        b,
        v * w(a),
        g(v * w(a), a) + (v ? 0.012 : 0.04),
        a,
        u * w(a),
        g(u * w(a), a) + (u ? 0.012 : 0.04),
        a,
        u,
        a,
      );
  }
  if (lod) return;
  m.cast = 1;
  for (let i = 0; i < l * 2.2; i++) {
    const z = r() * l,
      x = (r() < 0.5 ? -1 : 1) * (1.2 + r() * 0.25);
    m.push()
      .move(x, g(x, z), z)
      .ry(r() * 3);
    m.mat(L.STONE, [255, 250, 240]).box(-0.1 - r() * 0.05, -0.08, -0.08, 0.1 + r() * 0.05, 0.07 + r() * 0.07, 0.08);
    m.pop();
  }
};
const step: Fn = (m, o) => {
  const w = o.a!;
  m.mat(L.CONCRETE, [232, 226, 214]).box(-w / 2, -2.5, -0.17, w / 2, 0, 0.17, 63 - 8);
};
/** Plain lookout post at a corner of a wall. */
const watch: Fn = (m, _o, _T, lod) => {
  m.mat(L.PLASTER, [214, 198, 168]).box(-1.5, -1, -1.5, 1.5, 4, 1.5);
  m.mat(L.CONCRETE).box(-1.75, 4, -1.75, 1.75, 4.15, 1.75);
  m.mat(L.PLASTER, [214, 198, 168]);
  m.box(-1.6, 4.15, -1.6, 1.6, 4.95, 1.6);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) m.box(x - 0.1, 4.9, z - 0.1, x + 0.1, 6.1, z + 0.1);
  m.mat(L.CORR, [150, 158, 160]).box(-1.9, 6.1, -1.9, 1.9, 6.2, 1.9);
  if (!lod) {
    m.mat(L.DOORMETAL, [92, 98, 102]).face(-0.45, 0, 0.45, 2, 1.51);
  }
};
const lawn: Fn = (m, o, T, lod) => {
  const p = LAWNS[o.a!],
    n = p.length / 2,
    h = (x: number, z: number) => T.height(x, z);
  m.world();
  let cx = 0,
    cz = 0;
  for (let i = 0; i < n; i++) {
    cx += p[i * 2] / n;
    cz += p[i * 2 + 1] / n;
  }
  const r = rng(0.4 + o.a! * 0.3);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      x0 = p[i * 2],
      z0 = p[i * 2 + 1],
      x1 = p[k * 2],
      z1 = p[k * 2 + 1],
      l = Math.hypot(x1 - x0, z1 - z0),
      q = Math.max(1, Math.round(l / (lod ? 4 : 1.2)));
    for (let j = 0; j < q; j++) {
      const a = j / q,
        b = (j + 1) / q,
        xa = x0 + (x1 - x0) * a,
        za = z0 + (z1 - z0) * a,
        xb = x0 + (x1 - x0) * b,
        zb = z0 + (z1 - z0) * b;
      m.mat(L.CONCRETE, j % 2 ? [250, 248, 240] : [206, 200, 186]);
      m.push()
        .move(xa, Math.min(h(xa, za), h(xb, zb)), za)
        .ry(Math.atan2(-(zb - za), xb - xa));
      m.box(0, -0.2, -0.09, Math.hypot(xb - xa, zb - za) - 0.01, 0.2, 0.09);
      m.pop();
    }
  }
  // green soil inside the kerb, then leafy plants with flowers
  if (lod < 2) {
    m.cast = 0;
    m.mat(L.ROOF, [112, 138, 66]);
    const N = lod ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        b = m.vn;
      for (let a = 0; a <= N; a++)
        for (let c = 0; c <= N; c++) {
          const u = c / N,
            t = a / N,
            x = cx + (p[i * 2] + (p[k * 2] - p[i * 2]) * u - cx) * t,
            z = cz + (p[i * 2 + 1] + (p[k * 2 + 1] - p[i * 2 + 1]) * u - cz) * t;
          m.v(x, h(x, z) + 0.06, z, 0, 1, 0, x * 0.4, z * 0.4);
        }
      const cw = (p[i * 2] - cx) * (p[k * 2 + 1] - cz) - (p[i * 2 + 1] - cz) * (p[k * 2] - cx) < 0;
      for (let a = 0; a < N; a++)
        for (let c = 0; c < N; c++) {
          const o = b + a * (N + 1) + c,
            q = o + N + 1;
          if (cw) {
            m.t(o, q, q + 1);
            m.t(o, q + 1, o + 1);
          } else {
            m.t(o, q + 1, q);
            m.t(o, o + 1, q + 1);
          }
        }
    }
    m.cast = 2;
  }
  if (lod) return;
  for (let i = 0; i < 620; i++) {
    const t = rng2(p, r, cx, cz);
    if (t) tuft(m, t[0], h(t[0], t[1]) + 0.04, t[1], 0.2 + r() * 0.16, 0.2 + r() * 0.22, r, r() < 0.7 ? FLOWERS[(r() * 4) | 0] : null);
  }
};
const FLOWERS: RGB[] = [
  [206, 60, 70],
  [230, 170, 50],
  [236, 232, 220],
  [196, 90, 150],
];
/** Small leafy plant: a loose dome of leaves, some with flowers on the outside. */
function tuft(m: MB, x: number, y: number, z: number, R: number, H: number, r: () => number, fl: RGB | null) {
  for (let i = 0; i < 46; i++) {
    const f = i > 39;
    if (f && !fl) return;
    const a = r() * 6.283,
      e = Math.acos(1 - r() * (f ? 0.7 : 1)),
      k = f ? 1.03 : 0.5 + 0.5 * Math.sqrt(r()),
      nx = Math.cos(a) * Math.sin(e),
      ny = Math.cos(e),
      nz = Math.sin(a) * Math.sin(e),
      X = x + nx * R * k,
      Y = y + ny * H * k,
      Z = z + nz * R * k,
      s = f ? 0.045 : 0.045 + r() * 0.035,
      w = f ? s : s * 0.5,
      c = Math.cos(a),
      d = Math.sin(a),
      q = f ? 0.2 : 0.35 + r() * 0.5;
    m.mat(L.PLAIN, f ? fl! : [66 + r() * 40, 108 + r() * 40, 40 + r() * 22], 0.6 + 0.4 * k);
    m.tq(X - c * s, Y - q * s, Z - d * s, X - d * w, Y, Z + c * w, X + c * s, Y + (f ? 0 : -q * s), Z + d * s, X + d * w, Y, Z - c * w);
  }
}
const rng2 = (p: number[], r: () => number, cx: number, cz: number): [number, number] | null => {
  const x = cx + (r() - 0.5) * 30,
    z = cz + (r() - 0.5) * 34;
  return inside(x, z, p) ? [x, z] : null;
};
export const PLACE_FNS: Record<string, Fn> = {
  ...thingFns,
  pl_civ: (m, o, T, lod) => drawCiv(m, o, T, lod, places()[o.c!].c, nameId),
  pl_culture: (m, o, T, lod) => {
    const [x, z] = HOOK[o.c!];
    m.move(-x, 0, -z);
    drawCulture(m, o, T, lod);
  },
  pl_step: step,
  pl_path: path,
  pl_fence: fence1,
  pl_gate: gate,
  pl_watch: watch,
  pl_lawn: lawn,
};
export const PLACE_FAR = ['pl_civ', 'pl_culture', 'pl_watch', 'pl_gate', ...Object.entries(THINGS).flatMap(([k, t]) => (t.far ? [TH + k] : []))];
