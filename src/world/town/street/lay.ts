/** Where the street things stand: drains along the shops, stalls, lamps, bunting, heaps in the lanes, stones and signs on the roads. Runs in the worker after the town is laid out. */
import { named } from './named';
import { plan } from '../house';
import { POINTS } from './points';
import { actSpots } from './spots';
import { Town, type House, type Misc, type Unit } from '../layout';
import { pick, rng } from '../mb';
import { roofline } from '../rooms/awning';
import { spills } from '../rooms/spill';
import { FARM } from '../yards/place';
import { here } from '../../../city';

type F = { x: number; z: number; ax: number; az: number };
/** Places the activities use (see game/life): no stall or heap within this many metres. */
const KEEP: [number, number, number][] = [
  [343, -178, 11],
  [636, -208, 10],
  [135, -222, 10],
  [-25, -232, 10],
  [340, -240, 9],
  [300, -238, 9],
  [652, -260, 9],
  [120, -230, 11],
  [662, -208, 9],
  [256, -243, 9],
  [-642, -569, 14],
  [-647, -583, 7],
  [612, 518, 14],
  [752, -276, 9],
  [421, -262, 12],
  [1386, -106, 6],
];
/** Speed bumps: in front of schools and where the road enters the bazaar. */
const BUMPS: [number, number][] = [
  [-791, -381],
  [1283, -147],
  [571, 1322],
  [-20, -205],
  [612, -300],
];
const yawOf = (f: { ax: number; az: number }) => Math.atan2(-f.az, f.ax);

export function layStreet(T: Town) {
  const t0 = performance.now(),
    r = rng(0.6173),
    O = T.out,
    pt = Town.pt,
    grid = new Map<number, number[]>(),
    key = (x: number, z: number) => Math.floor((x + 4096) / 8) * 1024 + Math.floor((z + 4096) / 8);
  const take = (x: number, z: number, q: number) => {
    const k = key(x, z),
      a = grid.get(k);
    a ? a.push(x, z, q) : grid.set(k, [x, z, q]);
  };
  /** Nothing else of the street within q metres. */
  const open = (x: number, z: number, q: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const a = grid.get(key(x + i * 8, z + j * 8));
        if (a) for (let k = 0; k < a.length; k += 3) if (Math.hypot(a[k] - x, a[k + 1] - z) < a[k + 2] + q) return false;
      }
    return true;
  };
  /** Places of the activities that have no anchor of the town; the thing itself stands up to 2.4 m behind the player's place. */
  const ACT = actSpots(T).map((a) => [a.x + a.nx, a.z + a.nz]);
  const quiet = (x: number, z: number, q = 0) => {
    for (const [a, b] of ACT) if (Math.hypot(a - x, b - z) < 3.6 + q) return true;
    for (const [a, b, c] of KEEP) if (Math.hypot(a - x, b - z) < c + q) return true;
    for (const [id, a, b] of O.anchors)
      if (!id.includes('|') /* open shops have their own drain and door rules */ && Math.hypot(a - x, b - z) < 5 + q) return true;
    return false;
  };
  for (const c of O.cells.values()) {
    for (const o of c.misc) if (o.t !== 'bridge' && o.t !== 'none') take(o.x, o.z, o.t === 'zarang' ? 1.6 : o.t === 'cart' || o.t === 'stall' ? 1.3 : 0.9);
    for (const p of c.poles) take(p.x, p.z, 0.35);
    for (const g of c.gates) take(g.x + (g.ax * g.w) / 2, g.z + (g.az * g.w) / 2, 2.6);
  }
  const flat = (x: number, z: number, q: number, d: number) => {
    let lo = 1e9,
      hi = -1e9;
    for (const [a, b] of [
      [0, 0],
      [q, 0],
      [-q, 0],
      [0, q],
      [0, -q],
    ]) {
      const y = T.height(x + a, z + b);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    return hi - lo < d;
  };
  /** Free ground for a thing of radius q: off the roads, houses, water and fields. */
  const free = (x: number, z: number, q: number) =>
    Math.abs(x) < 2030 &&
    Math.abs(z) < 2030 &&
    open(x, z, q) &&
    !quiet(x, z, q) &&
    T.edge(x, z).d > q * 0.8 + 0.15 &&
    !T.solidAt(x, z, q) &&
    T.river(x, z) > q + 2.5 &&
    T.field(x, z) < 0.45 &&
    flat(x, z, q, 0.7);
  const put = (t: string, x: number, z: number, yaw: number, q: number, a?: number, b?: number, c?: number, y?: number) => {
    take(x, z, q);
    n[t] = (n[t] ?? 0) + 1;
    return T.add(t, x, z, yaw, r(), y, a, b, c);
  };
  /** Collider for a thing: half width, height, half depth, moved along its own axes. */
  const solid = (o: Misc, hx: number, h: number, hz: number, x = 0, z = 0) => {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    T.box(o.x + c * x + s * z, o.y + h / 2, o.z - s * x + c * z, hx, h / 2, hz, o.yaw);
  };
  /** Does a box with these half sizes reach into a road? */
  const onRoad = (x: number, z: number, hx: number, hz: number, yaw: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => T.edge(x + c * a * hx + s * b * hz, z - s * a * hx + c * b * hz).d < 0.05));
  };
  const n: Record<string, number> = {},
    box0 = O.boxes.length;

  // ---- along the shops of the main street ----
  const front: { u: Unit; side: number; D: number; s: number }[] = [];
  for (const u of T.shops)
    if (u.x > -62) {
      const [x, z] = pt(u, u.w / 2, 0),
        s = T.sAt(x),
        m = T.at(s),
        dx = x - m.x,
        dz = z - m.z,
        D = Math.hypot(dx, dz);
      if (D > 6.4 && D < 13.6 && Math.abs(u.ax * m.tx + u.az * m.tz) > 0.985 && u.lo < 1e6) {
        const out = -u.az * dx + u.ax * dz;
        if (out < 0) front.push({ u, D, s, side: u.ax < 0 ? 1 : -1 });
      }
    }
  front.sort((a, b) => a.s - b.s);
  for (const u of T.shops) if (u.stair === 1) for (const k of [0.1, 0.6, 1.1]) take(...pt(u, u.w * k, 2.6), 0.9); // outside stairs
  {
    const main = new Set(front.map((f) => f.u));
    for (const c of O.cells.values())
      for (const u of c.units)
        if (!main.has(u))
          for (let a = 0.5; a < u.w; a += 1.2) {
            const [x, z] = pt(u, a, 1.1);
            take(x, z, 1.1);
          }
  } // side street shops: their walks stay free
  const BIG: [string, number, number, number, number][] = [
    ['s_fruit', 6, 1, 0.95, 0.6],
    ['s_bolani', 2, 1.1, 0.95, 0.6],
    ['s_juice', 2, 1.1, 0.95, 0.6],
    ['s_cobbler', 2, 1, 0.5, 0.35],
    ['s_phone', 2, 0.7, 0.45, 0.3],
    ['s_scale', 1, 0.5, 0, 0],
    ['s_cans', 2, 1, 0.8, 0.45],
    ['shade', 3, 1.6, 0, 0],
    ['s_shoes', 9, 1.25, 0, 0],
    ['s_tools', 3, 1, 0, 0],
    ['s_motos', 2, 1.3, 0, 0],
    ['s_pile', 3, 0.8, 0.5, 0.4],
    ['s_carts', 1, 1.5, 1.3, 0.6],
  ];
  const bag = BIG.flatMap((b) => Array.from({ length: b[1] }, () => b));
  let last = '',
    lampS = 24;
  for (const { u, side, D, s } of front) {
    const yaw = yawOf(u),
      at = (x: number, z: number) => pt(u, x, z);
    {
      // drain with slabs, and the low kerb you can step on
      const [x, z] = at(0, 0);
      const o = T.add('s_drain', x, z, yaw, u.s, u.fy, u.w, u.open ? 1 : 0);
      n.s_drain = (n.s_drain ?? 0) + 1;
      void o;
      for (const k of [0.25, 0.75]) {
        const [cx, cz] = at(u.w * k, 2.38),
          y = T.height(cx, cz);
        T.box(cx, y - 0.1, cz, u.w / 4, 0.21, 0.34, yaw);
        T.floor(cx, cz, u.ax, u.az, u.w / 4, 0.34, y + 0.11);
      }
    }
    // small things by the posts, on the raised walk
    if (r() < 0.72) {
      const e = r() < 0.5 ? 0.42 : u.w - 0.42,
        [x, z] = at(e, 1.72);
      if (!quiet(x, z, -5)) {
        const v = r();
        if (!spills(u)) {
          T.add('s_door', x, z, yaw, v, u.fy);
          n.s_door = (n.s_door ?? 0) + 1;
        }
      }
    }
    if (side < 0) {
      // the wide side has room for stalls between the shops and the parked cars
      const zs = Math.min(3.95, D - 6.95);
      if (zs > 3.15 && r() < 0.78) {
        let b = pick(r, bag);
        if (b[0] === last) b = pick(r, bag);
        const [x, z] = at(r() < 0.7 ? 0.1 : u.w * 0.5, zs + r() * Math.max(0, D - 7.1 - zs) * 0.7);
        if (open(x, z, b[2]) && !quiet(x, z, b[2]) && T.edge(x, z).d > 0.9 && T.river(x, z) > 3 && flat(x, z, 1, 0.5) && !T.solidAt(x, z, 0.5)) {
          last = b[0];
          if (b[0] === 's_motos') {
            const m = 3 + ((r() * 3) | 0);
            for (let i = 0; i < m; i++) {
              const [a, c] = at(0.1 + (i - m / 2) * 0.82, zs + 0.2 + r() * 0.15);
              T.add('motorbike', a, c, yaw + Math.PI + (r() - 0.5) * 0.22, r());
            }
            const [bx, bz] = at(0.1 - 0.41, zs + 0.27);
            T.box(bx, T.height(bx, bz) + 0.5, bz, m * 0.41, 0.5, 0.9, yaw);
            take(x, z, 1.9);
          } else {
            const o = put(b[0], x, z, yaw + (r() - 0.5) * 0.24, b[2]);
            if (b[3]) solid(o, b[3], 1, b[4]);
          }
        }
      }
      if (r() < 0.3) {
        const [x, z] = at(u.w * 0.8, 3.1);
        if (open(x, z, 0.4) && T.edge(x, z).d > 1) put('s_door', x, z, yaw, 0.5, 1);
      }
      if (r() < 0.16) {
        const [x, z] = at(u.w * r(), Math.min(D - 5.4, 5.2));
        if (T.edge(x, z).d > 0.2) {
          const q = r();
          if (!quiet(x, z, 1) && Math.hypot(x + 16, z + 211) > 4.6 /* the donkey man: a cart keeps him off the place found by actSpots */)
            T.add('litter', x, z, yaw, q);
        }
      }
    } else if (s - lampS > 0) {
      // solar street lamps on the narrow side
      const [x, z] = at(0.02, 2.66);
      if (T.edge(x, z).d > 0.08 && open(x, z, 0.3)) {
        lampS = s + 47;
        const o = put('s_solar', x, z, yaw, 0.3);
        solid(o, 0.075, 6.5, 0.075);
        const [lx, lz] = at(0.02, 4.1);
        O.street.push(lx, o.y + 6.1, lz);
        O.night.push(lx, o.y + 6.1, lz, 0.95);
      }
    }
    // wires from roof to roof, a rope from an awning to a stone
    if (!u.last && r() < 0.8) {
      const [x0, z0] = at(0, 0.08),
        [x1, z1] = at(u.w, 0.08),
        y = Math.min(u.top - 0.15, u.fy + u.h1 + 0.02);
      for (let k = 0; k < 2; k++) O.wires.push(x0, y - k * 0.07, z0, x1, y - k * 0.05, z1, 0.06 + r() * 0.14);
    }
    if (side < 0 && u.awn < 4 && r() < 0.14 && !quiet(...at(0, 2))) {
      const R = roofline(u, Math.min(2.55, u.h1 - 0.7)),
        [x0, z0] = at(0.08, R.d),
        [x1, z1] = at(-0.1, 2.72);
      O.wires.push(x0, u.fy + R.l, z0, x1, T.height(x1, z1) + 0.12, z1, 0.01);
    }
  }
  // paper, broken bricks and small heaps along the shops, from seeds of their own so that nothing else moves
  {
    const q = rng(0.3391);
    for (const { u, side, D } of front)
      for (let i = 0; i < 2; i++) {
        const a = q(),
          b = q(),
          c = q(),
          v = q(),
          [x, z] = pt(u, u.w * a, side < 0 ? 2.95 + b * Math.max(0.2, D - 7.6) : 2.95 + b * Math.max(0.2, D - 6.6));
        if (quiet(x, z, 0.5) || Math.hypot(x + 16, z + 211) < 4.6 || T.solidAt(x, z, 0.2)) continue;
        if (c < 0.6) {
          T.add('litter', x, z, yawOf(u), v);
          n.litter = (n.litter ?? 0) + 1;
        } else if (c > 0.93 && T.edge(x, z).d > 1.3 && open(x, z, 1.1) && flat(x, z, 1, 0.5)) put(c > 0.965 ? 'rubble' : 's_rubbish', x, z, yawOf(u), 1.1);
      }
  }
  // ---- one short run of bunting across the road; the other places only use up their share of the seeds ----
  const S = front.filter((f) => f.side > 0),
    N = front.filter((f) => f.side < 0);
  for (const s0 of [118, 205, 372, 470, 655, 880])
    for (let k = 0; k < 4; k++) {
      const s = s0 + k * 6.5,
        near = (l: typeof front, q: number) => l.reduce<(typeof front)[0] | null>((b, f) => (Math.abs(f.s - q) < Math.abs((b?.s ?? 1e9) - q) ? f : b), null),
        a = near(S, s),
        b = near(N, s + (k & 1 ? 4 : -4));
      if (!a || !b || Math.abs(a.s - s) > 9 || Math.abs(b.s - s) > 12) continue;
      const [x0, z0] = pt(a.u, a.u.w * 0.5, 0.1),
        [x1, z1] = pt(b.u, b.u.w * 0.5, 0.1),
        mx = (x0 + x1) / 2,
        mz = (z0 + z1) / 2,
        y = T.height(mx, mz),
        y0 = Math.max(a.u.top + 0.6, y + 5.9),
        y1 = Math.max(b.u.top + 0.6, y + 5.9),
        l = Math.hypot(x1 - x0, z1 - z0),
        drop = 0.45 + r() * 0.3;
      if (s0 !== 470 || k > 1) {
        r();
        r();
        continue;
      }
      T.add('s_bunting', mx, mz, Math.atan2(-(z1 - z0), x1 - x0), /* how far it hangs through */ drop, y, l, y0 - y, y1 - y);
      O.wires.push(x0, y0, z0, x1, y1, z1, drop);
      for (const [u, x, z, h] of [
        [a.u, x0, z0, y0],
        [b.u, x1, z1, y1],
      ] as [Unit, number, number, number][])
        T.add('s_mast', x, z, 0, r(), u.top - 0.1, h - u.top + 0.15);
      n.bunting = (n.bunting ?? 0) + 1;
    }
  // ---- transformers on two poles ----
  {
    let k = 0;
    for (const c of [...O.cells.values()])
      for (const p of c.poles) {
        const bz = p.lamp && p.k === 0;
        if (++k % (bz ? 9 : 14) !== 4) continue;
        const dx = Math.sin(p.yaw) * 2.1,
          dz = Math.cos(p.yaw) * 2.1,
          x = p.x + dx,
          z = p.z + dz;
        if (T.edge(x, z).d < 0.4 || T.solidAt(x, z, 0.2) || !open(x, z, 0.25) || quiet(x, z)) continue;
        if (named(x, z, 4) || named(p.x, p.z, 4)) {
          r();
          continue; /* not before the door of a bank or office; r() keeps the other places as they are */
        }
        const o = put('s_trafo', p.x, p.z, p.yaw, 0.4, p.h, T.height(x, z) - p.y);
        void o;
        take(x, z, 0.4);
        T.box(x, T.height(x, z) + 3.5, z, 0.13, 3.5, 0.13);
      }
  }

  // ---- points of the open map: gates, crossings, small roundabouts, signs, car parks. Nothing solid on a road. ----
  const q0 = [0, 0],
    DRAWN: [number, number][] = [
      [-47.3, 1058.6],
      [-347, -672.9],
    ]; // the airport gate and the big roundabout are built elsewhere
  const near = (x: number, z: number) => {
    let d = 40,
      w = 0,
      tx = 0,
      tz = 1,
      X = x,
      Z = z;
    for (const rd of T.m.j.roads) {
      const p = rd.p;
      for (let k = 0; k < p.length - 3; k += 3) {
        const dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          l = Math.hypot(dx, dz) || 1,
          t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 2]) * dz) / (l * l))),
          q = Math.hypot(p[k] + dx * t - x, p[k + 2] + dz * t - z);
        if (q < d - 0.05 || (q < d + 0.05 && rd.w > w)) {
          d = Math.min(d, q);
          w = rd.w;
          tx = dx / l;
          tz = dz / l;
          X = p[k] + dx * t;
          Z = p[k + 2] + dz * t;
        }
      }
    }
    return w ? { d, w, tx, tz, x: X, z: Z } : null;
  };
  for (const q of (T.m.j as { points?: typeof POINTS }).points ?? POINTS) {
    if (DRAWN.some(([a, b]) => Math.hypot(a - q.x, b - q.z) < 5)) continue;
    const R = near(q.x, q.z);
    if (!R) continue;
    const { tx, tz, w } = R,
      yaw = Math.atan2(tx, tz);
    if (q.k === 'gate') {
      // posts at the edge, leaves open along the road
      const e = w / 2 + 0.5;
      let G: ReturnType<typeof near> = null;
      for (const k of [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10]) {
        const c = near(q.x + tx * k, q.z + tz * k);
        if (c && c.w === w && c.d < 1 && [1, -1].every((s) => T.edge(c.x + c.tz * s * e, c.z - c.tx * s * e).d > 0.25)) {
          G = c;
          break;
        }
      }
      if (!G) continue; // at a junction the gate stands a few metres along the road
      const { tx: gx, tz: gz } = G;
      for (const s of [1, -1]) {
        const tx = gx,
          tz = gz,
          yaw = Math.atan2(gx, gz),
          x = G.x + tz * s * e,
          z = G.z - tx * s * e;
        let dir = 0,
          len = 0;
        for (const l of [w / 2, w / 3])
          for (const f of [1, -1])
            if (
              !dir &&
              [0.3, 0.6, 1].every(
                (t) =>
                  T.edge(x + tx * f * l * t + tz * s * 0.1, z + tz * f * l * t - tx * s * 0.1).d > 0.2 &&
                  !T.solidAt(x + tx * f * l * t, z + tz * f * l * t, 0.1),
              )
            ) {
              dir = f;
              len = l;
            }
        const o = put('s_gate', x, z, yaw, 0.5, len, dir, s);
        solid(o, 0.2, 2.5, 0.2);
        if (len) {
          solid(o, 0.05, 2, len / 2, 0, dir * (0.2 + len / 2));
          take(x + tx * dir * len * 0.6, z + tz * dir * len * 0.6, len * 0.6);
        }
      }
    } else if (q.k === 'crossing') put('s_zebra', R.x, R.z, yaw, 0, w);
    else if (q.k === 'roundabout') {
      let a = 5;
      while (a > 2.4 && Array.from({ length: 12 }, (_, i) => i * 0.5236).some((t) => T.solidAt(R.x + Math.sin(t) * a, R.z + Math.cos(t) * a, 0.2))) a -= 0.4;
      put('s_ring', R.x, R.z, yaw, a, a);
    } else if (q.k === 'sign') {
      const c: [number, number][] = R.d > w / 2 + 0.5 ? [[q.x, q.z]] : [];
      for (const o of [0.8, 1.3, 2]) for (const s of [-1, 1]) c.push([R.x + tz * s * (w / 2 + o), R.z - tx * s * (w / 2 + o)]);
      const b = c.find(([x, z]) => T.edge(x, z).d > 0.45 && !T.solidAt(x, z, 0.3) && !T.wet(x, z, 0.5) && open(x, z, 0.2));
      if (b) solid(put('s_sign', b[0], b[1], yaw + ((b[0] - R.x) * tz - (b[1] - R.z) * tx > 0 ? 0 : Math.PI), 0.3, 3), 0.05, 2.2, 0.05);
    } else if (q.k === 'parking') {
      let a = 0,
        b = 0,
        m = 0;
      for (const o of [0, 1, -1, 2, -2, 3, -3, 7, -7, 9, -9, 11, -11])
        for (const k of [0, 3, -3, 6, -6]) {
          const cx = q.x + tz * o + tx * k,
            cz = q.z - tx * o + tz * k;
          let A = 7,
            B = 5;
          const hit = () =>
            [-1, -0.5, 0, 0.5, 1].some((i) =>
              [-1, 0, 1].some((j) => {
                const x = cx + tx * A * i + tz * B * j,
                  z = cz + tz * A * i - tx * B * j;
                return T.solidAt(x, z, 0.1);
              }),
            );
          while (A > 2.5 && hit()) {
            A -= 0.5;
            B -= 0.3;
          }
          const v = A - Math.hypot(o, k) * 0.3;
          if (A > 2.5 && v > m) {
            m = v;
            a = A;
            b = B;
            q0[0] = cx;
            q0[1] = cz;
          }
        }
      if (a) put('s_park', q0[0], q0[1], yaw, 1, a, b);
    }
  }
  const t2 = performance.now();
  // ---- lanes: heaps, stacks, taps, benches, things leaning on walls ----
  const WALL: [string, number, number, number, number, number][] = [
    ['s_poplar', 1.1, 1.5, 0.45, 2.2, 5],
    ['s_carts', 1.4, 1.3, 0.6, 1, 4],
    ['woodpile', 0.9, 1, 0.5, 0.7, 5],
    ['s_bench', 0.9, 0.8, 0.22, 0.45, 6],
    ['planks', 0.8, 0, 0, 0, 4],
    ['dung', 0.8, 0, 0, 0, 5],
    ['s_donkey', 1.4, 0, 0, 0, 4],
    ['s_motos', 1.4, 0, 0, 0, 4],
    ['s_pile', 0.8, 0.5, 0.4, 0.7, 5],
    ['tyres', 0.6, 0.4, 0.4, 0.6, 3],
    ['hay', 1.7, 1, 0.8, 1, 3],
  ];
  const OPEN: [string, number, number, number, number, number][] = [
    ['s_sand', 1.6, 1.1, 0.9, 0.5, 5],
    ['s_bricks', 1.1, 0.95, 0.5, 0.85, 3],
    ['s_rubbish', 1.2, 0, 0, 0, 5],
    ['rubble', 1.4, 0, 0, 0, 5],
    ['s_tap', 1.3, 0.45, 0.45, 0.9, 2],
    ['cartold', 1.2, 0.7, 0.8, 0.6, 2],
    ['litter', 0.6, 0, 0, 0, 4],
  ];
  const wb = WALL.filter((w) => !here.farmless || !FARM.has(w[0])).flatMap((w) => Array.from({ length: w[5] }, () => w)),
    ob = OPEN.flatMap((w) => Array.from({ length: w[5] }, () => w));
  let lk = '';
  /** 15 m around named places and the drawn sites stay free of heaps and stacks. */
  const tidy = (x: number, z: number) =>
    named(x, z) ||
    T.sites.some((q) => {
      const R = T.rectOf(q.f, q.d, q.front),
        dx = x - R.x,
        dz = z - R.z;
      return Math.hypot(Math.max(0, Math.abs(dx * R.ax + dz * R.az) - R.hw), Math.max(0, Math.abs(dz * R.ax - dx * R.az) - R.hd)) < 16;
    });
  /** Front doors of the houses, worked out only where something wants to stand. */
  const hg = new Map<number, House[]>(),
    hk = (x: number, z: number) => Math.floor((x + 4096) / 32) * 1024 + Math.floor((z + 4096) / 32),
    dc = new Map<House, [number, number][]>();
  for (const c of O.cells.values())
    for (const H of c.houses) {
      const e = H.fe * 2,
        k = hk(H.p[e], H.p[e + 1]),
        a = hg.get(k);
      a ? a.push(H) : hg.set(k, [H]);
    }
  const doorsOf = (H: House) => {
    let d = dc.get(H);
    if (!d) {
      const e = plan(H, T).edges[H.fe];
      d = (e?.ops ?? []).filter((v) => v.t === 'd' || v.t === 'g').map((v) => pt(e, (v.x0 + v.x1) / 2, 1));
      dc.set(H, d);
    }
    return d;
  };
  const atDoor = (x: number, z: number, q: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const H of hg.get(hk(x + i * 32, z + j * 32)) ?? [])
          if (Math.hypot(H.p[H.fe * 2] - x, H.p[H.fe * 2 + 1] - z) < 40) for (const [a, b] of doorsOf(H)) if (Math.hypot(a - x, b - z) < 1.2 + q) return true;
    return false;
  };
  T.m.j.roads.forEach((rd) => {
    if (rd.w > 7.5 || rd.w < 2.4 || rd.name === 'خیابان بازار') return;
    const p = rd.p;
    let acc = r() * 12;
    for (let k = 0; k < p.length - 3; k += 3) {
      const dx = p[k + 3] - p[k],
        dz = p[k + 5] - p[k + 2],
        l = Math.hypot(dx, dz) || 1,
        tx = dx / l,
        tz = dz / l;
      acc += l;
      const mid = p[k] > -120 && p[k] < 1200 && p[k + 2] > -420 && p[k + 2] < -100;
      if (acc < (mid ? 7 : 15)) continue;
      acc = r() * 5;
      if (!mid && r() < 0.5) continue;
      const sd = r() < 0.5 ? 1 : -1,
        nx = -tz * sd,
        nz = tx * sd,
        X = p[k] + dx * 0.5,
        Z = p[k + 2] + dz * 0.5;
      let wall = 0;
      for (let o = rd.w / 2 + 1.1; o < rd.w / 2 + 5 && !wall; o += 0.9)
        if (T.solidAt(X + nx * o, Z + nz * o, 0.45))
          for (let q = o - 0.5; q < o + 0.7; q += 0.25)
            if (T.solidAt(X + nx * q, Z + nz * q, 0.1)) {
              wall = q;
              break;
            }
      const near = wall > 0 || T.solidAt(X - nx * (rd.w / 2 + 2.5), Z - nz * (rd.w / 2 + 2.5), 1.5);
      if (!near && r() < 0.86) continue;
      let w = pick(r, wall ? (r() < 0.7 ? wb : ob) : ob);
      if (w[0] === lk) w = pick(r, wall ? wb : ob);
      const [t, q, hx, hz, h] = w,
        lean = wall && wb.includes(w);
      const o = lean ? wall - Math.max(0.32, hz + 0.12) : rd.w / 2 + q * 0.85 + 0.35;
      const x = X + nx * o,
        z = Z + nz * o;
      if (lean ? o - (hz || 0.4) < rd.w / 2 + 0.25 : false) continue;
      if (
        !open(x, z, q) ||
        quiet(x, z, q) ||
        T.edge(x, z).d < Math.min(q * 0.7, 0.75) ||
        T.river(x, z) < 3.5 ||
        T.field(x, z) > 0.45 ||
        !flat(x, z, q, 0.6) ||
        T.solidAt(x, z, lean ? 0.1 : q * 0.75)
      )
        continue;
      if (t !== 's_bench' && t !== 's_motos' && tidy(x, z)) continue;
      if (atDoor(x, z, Math.max(hx, hz, t === 's_motos' ? 1.2 : 0.5))) continue;
      if (t === 's_motos' && [-1, 0, 1].some((i) => T.edge(x + tx * i * 0.85 - nx * 0.7, z + tz * i * 0.85 - nz * 0.7).d < 1.1)) continue; // whole bikes off the road
      lk = t;
      const yaw = Math.atan2(-nx, -nz);
      if (t === 's_motos') {
        const bx = x - nx * 0.7,
          bz = z - nz * 0.7;
        T.box(bx, T.height(bx, bz) + 0.5, bz, 1.2, 0.5, 0.9, yaw);
        for (let i = 0; i < 3; i++)
          T.add('motorbike', x + tx * (i - 1) * 0.85 - nx * 0.7, z + tz * (i - 1) * 0.85 - nz * 0.7, yaw + Math.PI + (r() - 0.5) * 0.3, r());
        take(x, z, q);
        continue;
      }
      const yy = yaw + (lean ? 0 : (r() - 0.5) * 1.2);
      if (hx && onRoad(x, z, hx, hz, yy)) continue;
      const o2 = put(t, x, z, yy, q);
      if (hx) solid(o2, hx, h, hz);
    }
  });
  // ---- building sites: poplar scaffolds on a wall ----
  {
    let k = 0;
    const c = T.houses.filter(
      (H: House) =>
        !H.shed && !H.part && H.k !== 'ruined' && H.k !== 'home' && (H.k === 'construction' || (H.k === 'modern' && H.h > 3 && (H.s * 61.7) % 1 < 0.05)),
    );
    for (const H of c) {
      const p = H.p,
        m = p.length / 2;
      let b = -1,
        bl = 5;
      for (let i = 0; i < m; i++) {
        if (i === H.fe || H.blind & (1 << i)) continue;
        const j = (i + 1) % m,
          l = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]);
        if (l > bl) {
          bl = l;
          b = i;
        }
      }
      if (b < 0) continue;
      const j = (b + 1) % m,
        w = Math.min(9, bl - 0.6),
        ax = (p[j * 2] - p[b * 2]) / bl,
        az = (p[j * 2 + 1] - p[b * 2 + 1]) / bl,
        f: F = { x: p[b * 2] + (ax * (bl - w)) / 2, z: p[b * 2 + 1] + (az * (bl - w)) / 2, ax, az };
      let ok = true;
      for (let q = 0; q <= 4; q++) {
        const [x, z] = pt(f, (w * q) / 4, 1.5);
        if (T.edge(x, z).d < 0.4 || T.houseAt(x, z) >= 0 || T.solidAt(...pt(f, (w * q) / 4, 1.9), 0.1) || T.river(x, z) < 3 || !open(x, z, 0.5) || quiet(x, z))
          ok = false;
      }
      if (!ok) continue;
      put('s_scaff', f.x, f.z, yawOf(f), 0.5, w, H.y + H.h);
      for (let i = 0, q = Math.max(2, Math.round(w / 2.1)); i <= q; i++) {
        const [x, z] = pt(f, (w * i) / q, 1.3);
        T.box(x, T.height(x, z) + 1.5, z, 0.07, 1.6, 0.07);
        take(x, z, 0.6);
      }
      const [x, z] = pt(f, w + 1.8, 2.2);
      if (free(x, z, 1.4)) solid(put(k++ & 1 ? 's_sand' : 's_bricks', x, z, yawOf(f), 1.4), 1, 0.6, 0.6);
    }
  }

  const t1 = performance.now();
  // ---- open roads: stones, walls, signs, culverts ----
  T.m.j.roads.forEach((rd) => {
    if (rd.name === 'خیابان بازار' || rd.w < 5.4) return;
    const p = rd.p,
      main = rd.w >= 7,
      e = rd.w / 2;
    let run = r() * 900,
      sign = 60,
      cul = 0;
    const h = (i: number) => T.height(p[i], p[i + 2]);
    for (let k = 6; k < p.length - 9; k += 3) {
      const dx = p[k + 3] - p[k],
        dz = p[k + 5] - p[k + 2],
        l = Math.hypot(dx, dz) || 1,
        tx = dx / l,
        tz = dz / l,
        yaw = Math.atan2(tx, tz);
      run += l;
      sign += l;
      cul += l;
      let tw: boolean | null = null;
      const town = () => (tw ??= T.solidAt(p[k] - tz * (e + 5), p[k + 2] + tx * (e + 5), 2) || T.solidAt(p[k] + tz * (e + 5), p[k + 2] - tx * (e + 5), 2));
      const ok = (x: number, z: number, d = 0.3) => T.edge(x, z).d > d && !T.solidAt(x, z, 0.3) && !T.wet(x, z, 1.5) && open(x, z, 0.5) && !quiet(x, z);
      if (main && run > 1000) {
        const x = p[k] - tz * (e + 0.9),
          z = p[k + 2] + tx * (e + 0.9);
        if (ok(x, z, 0.5)) {
          run = 0;
          const o = put('s_km', x, z, yaw + Math.PI / 2, 0.4);
          solid(o, 0.17, 0.7, 0.13);
        }
      }
      const bend = Math.abs(((Math.atan2(p[k + 6] - p[k], p[k + 8] - p[k + 2]) - Math.atan2(p[k] - p[k - 6], p[k + 2] - p[k - 4]) + 9.4248) % 6.2832) - 3.1416);
      for (const s of [1, -1]) {
        const nx = -tz * s,
          nz = tx * s,
          g = T.height(p[k] + nx * e, p[k + 2] + nz * e),
          drop = g - T.height(p[k] + nx * (e + 4.5), p[k + 2] + nz * (e + 4.5)),
          x = p[k] + dx / 2 + nx * (e + 0.55),
          z = p[k + 2] + dz / 2 + nz * (e + 0.55);
        if (drop > 1.5 && !town()) {
          if (main || drop > 2.4) {
            if (ok(x, z)) {
              const o = put('s_guard', x, z, yaw, 0.5, Math.min(2.6, l * 0.62));
              solid(o, 0.21, 0.62, o.a! / 2);
            }
          } else if (ok(x, z)) put('s_stones', x, z, yaw, 0.4, Math.min(l, 6));
        } else if (main && bend > 0.16 && !town() && ok(x, z)) put('s_stones', x, z, yaw, 0.4, Math.min(l, 6));
      }
      if (main && sign > 240 && k > 36 && k < p.length - 39) {
        // a bend over the next 60 m or so
        const turn = Math.atan2(p[k + 36] - p[k + 18], p[k + 38] - p[k + 20]) - Math.atan2(p[k + 6] - p[k - 6], p[k + 8] - p[k - 4]),
          q = Math.atan2(Math.sin(turn), Math.cos(turn));
        if (Math.abs(q) > 0.55) {
          const x = p[k] + tz * (e + 1.3),
            z = p[k + 2] - tx * (e + 1.3),
            x2 = p[k] - tz * (e + 1.3),
            z2 = p[k + 2] + tx * (e + 1.3),
            a = ok(x2, z2, 0.8) ? [x2, z2] : ok(x, z, 0.8) ? [x, z] : null;
          if (a) {
            sign = 0;
            const o = put('s_sign', a[0], a[1], yaw + Math.PI, 0.3, q > 0 ? 1 : 0);
            solid(o, 0.05, 2.2, 0.05);
          }
        }
      }
      if (cul > 170 && h(k) < h(k - 6) - 0.05 && h(k) < h(k + 6) - 0.05 && !T.wet(p[k], p[k + 2], 6)) {
        let w = false;
        for (const s of [1, -1]) {
          const x = p[k] - tz * s * (e + 0.7),
            z = p[k + 2] + tx * s * (e + 0.7);
          if (ok(x, z, 0.35)) {
            const o = put('s_culvert', x, z, Math.atan2(-tz * s, tx * s), 0.9);
            solid(o, 1.1, 0.42, 0.18);
            w = true;
          }
        }
        if (w) cul = 0;
      }
    }
  });
  for (const [bx, bz] of BUMPS) {
    let b = 1e9,
      f: [number, number, number, number] | null = null;
    for (const rd of T.m.j.roads) {
      if (rd.w < 4.4) continue;
      const p = rd.p;
      for (let k = 0; k < p.length - 3; k += 3) {
        const d = Math.hypot(p[k] - bx, p[k + 2] - bz);
        if (d < b) {
          b = d;
          f = [p[k], p[k + 2], Math.atan2(p[k + 3] - p[k], p[k + 5] - p[k + 2]), rd.w];
        }
      }
    }
    if (f && b < 90) {
      T.add('s_bump', f[0], f[1], f[2], r(), undefined, f[3]);
      n.s_bump = (n.s_bump ?? 0) + 1;
      const w = f[3] / 2 + 0.9,
        tx = Math.sin(f[2]),
        tz = Math.cos(f[2]);
      for (const q of [-1, 1]) {
        const x = f[0] + tx * q * 9 - tz * q * -w,
          z = f[1] + tz * q * 9 + tx * q * -w;
        if (T.edge(x, z).d > 0.3 && !T.solidAt(x, z, 0.3) && open(x, z, 0.4)) solid(put('s_sign', x, z, f[2] + (q > 0 ? 0 : Math.PI), 0.3, 2), 0.05, 2.2, 0.05);
      }
    }
  }
  // last guard: nothing of the street is solid inside a road
  {
    let w = box0;
    for (let i = box0; i < O.boxes.length; i += 7) {
      const b = O.boxes;
      if (onRoad(b[i], b[i + 2], b[i + 3], b[i + 5], b[i + 6])) {
        n.off = (n.off ?? 0) + 1;
        continue;
      }
      if (w !== i) for (let k = 0; k < 7; k++) b[w + k] = b[i + k];
      w += 7;
    }
    O.boxes.length = w;
    O.stats.streetOff = n.off ?? 0;
    delete n.off;
  }
  O.stats.streetMs = Math.round(performance.now() - t0);
  O.stats.streetA = Math.round(t2 - t0);
  O.stats.streetB = Math.round(t1 - t2);
  O.stats.street = Object.values(n).reduce((a, b) => a + b, 0);
  O.stats.drains = n.s_drain ?? 0;
  O.stats.stalls = BIG.reduce((a, b) => a + (n[b[0]] ?? 0), 0);
}
