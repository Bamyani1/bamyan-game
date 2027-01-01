/** After the cut: where the loose kite comes down, and who runs for it. Everybody who competes is grown up; the boys only run along and cheer. It never comes down on or near a road with traffic. */
import { Loose, DOWN, type Wing } from '../../../../city/kabul/landmarks/hozori/kites/flight';
import type { Bird } from '../../../../city/kabul/landmarks/hozori/kites/state';
import type { Person } from '../../../../actors/person';
type XZ = { x: number; z: number };
/** The East Road, x for z, from the map. */ const EAST: [number, number][] = [[840, 5948], [970, 5988], [1050, 6014], [1101, 6031], [1200, 6063]];
const east = (z: number) => {
  let i = 0;
  while (i < EAST.length - 2 && z > EAST[i + 1][0]) i++;
  const [a, b] = [EAST[i], EAST[i + 1]];
  return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]);
};
/** Open field, away from the road and the football. */
export const open = (x: number, z: number) => x > 5760 && x < east(z) - 26 && z > 880 && z < 1150 && Math.hypot(x - 5785, z - 815) > 60;
const flat = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
/** Seconds somebody needs who sprints as long as his breath lasts and then runs. */
export const pace = (d: number) => (d < 66 ? d / 6 : 11 + (d - 66) / 4.15);
/** Between the bushes and the backs of the stalls on the south side: the row stands between him and the road. */ const LANE = (x: number): [number, number] => [x, 1295 + (x - 5872) * 0.0914];
/** lanes: behind the stalls on the south side instead of the field. */
export function fall(w: Wing, me: XZ, lanes: boolean, rnd = Math.random): Loose {
  const base = Math.atan2(DOWN[1], DOWN[0]);
  let to: [number, number] = [5905, 1062],
    late: [number, number] = [-8, 9],
    via: [number, number] | null = null;
  if (lanes) {
    to = LANE(5889 + rnd() * 30);
    late = [rnd() < 0.5 ? 9 : 14, 1];
    via = [w.kx + DOWN[0] * 120, w.kz + DOWN[1] * 120 + 40];
  } else
    for (let i = 0; i < 60; i++) {
      const a = base + (rnd() - 0.45) * 1.25,
        d = 48 + rnd() * 62,
        x = w.kx + Math.cos(a) * d,
        z = w.kz + Math.sin(a) * d,
        b = rnd() * 6.283,
        l: [number, number] = [Math.cos(b) * 12, Math.sin(b) * 12];
      if (!open(x, z) || !open(x + l[0], z + l[1]) || Math.hypot(x - me.x, z - me.z) < 70) continue;
      to = [x, z];
      late = l;
      break;
    }
  const d = Math.hypot(to[0] + late[0] - me.x, to[1] + late[1] - me.z);
  return new Loose(w, to, 2.5 + pace(d) * 1.09, late, via);
}
interface Runner {
  p: Person;
  /** seconds after the landing at which he would be there, and before he starts */ late: number;
  wait: number;
  /** where he thinks that it comes down, seen from the true place */ off: [number, number];
  to: XZ;
  near: number;
  home: XZ & { yaw: number };
}
/** The others who run for it. */
export class Chase {
  men: Runner[] = [];
  got: Person | null = null;
  constructor(men: Person[], homes: (XZ & { yaw: number })[]) {
    this.men = men.map((p, i) => ({ p, late: 0, wait: 0, off: [0, 0], to: { x: p.position.x, z: p.position.z }, near: 0, home: homes[i] }));
  }
  /** easy: 1 at the first run, 0 later. */
  start(easy: number, rnd = Math.random) {
    this.got = null;
    this.men.forEach((m, i) => {
      const a = rnd() * 6.283,
        r = 5 + 5 * rnd();
      m.late = [-0.6, 0.8, 2.4][i % 3] + rnd() * 1.6 + easy * 2.2;
      m.wait = 0.5 + rnd() * 1.2;
      m.off = [Math.cos(a) * r, Math.sin(a) * r];
      m.to = { x: m.p.position.x, z: m.p.position.z };
      m.near = 0;
    });
  }
  /** Where he runs to in this moment; called by his brain. */
  lead(m: Runner, l: Loose | null, dt: number) {
    const p = m.p,
      at = p.position;
    if (!l || this.got) {
      /* somebody has it: they slow down and stand round him; later everybody goes back */ const q = this.got ? this.got.position : m.home,
        d = flat(at, q),
        stop = this.got ? 3.2 : 0.6;
      p.tx = q.x;
      p.tz = q.z;
      p.ts = this.got === p || d < stop ? 0 : this.got ? Math.min(3, d * 0.6) : 1.35;
      return;
    }
    if ((m.wait -= dt) > 0) return void (p.ts = 0);
    const u = Math.min(1, l.t / l.T),
      [ax, az] = l.aim,
      k = Math.max(0.12, 1 - u) * (l.down ? 0 : 1),
      e = 1 - Math.exp(-dt / 0.9);
    m.to.x += (ax + m.off[0] * k - m.to.x) * e;
    m.to.z += (az + m.off[1] * k - m.to.z) * e;
    const d = flat(at, m.to),
      left = Math.max(0.4, l.T - l.t + m.late);
    p.tx = m.to.x;
    p.tz = m.to.z;
    p.ts = d < 0.4 ? 0 : Math.max(1.6, Math.min(4.9, d / left));
  }
  /** Has one of them got hold of it? */
  take(l: Loose, floor: number, dt: number): Person | null {
    for (const m of this.men) {
      const close = flat(m.p.position, l) < 1.25 && l.y - floor < 2.15;
      m.near = close ? m.near + dt : 0;
      if (m.near > 0.45) return (this.got = m.p);
    }
    return null;
  }
}
/** Can he get hold of the kite, or of the end of its line? */
export function within(p: { x: number; y: number; z: number }, b: Bird): 'kite' | 'line' | null {
  const l = b.loose;
  if (!l) return null;
  if (flat(p, l) < 1.75 && l.y - p.y < 2.6) return 'kite';
  const k = l.down ? 0.3 : 1,
    e = { x: l.x - DOWN[0] * l.tail * 0.5 * k, z: l.z - DOWN[1] * l.tail * 0.5 * k };
  return flat(p, e) < 1.6 && l.y - l.tail * 0.86 - p.y < 2.1 ? 'line' : null;
}
