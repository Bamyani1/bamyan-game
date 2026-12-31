// Stairs and kerbs under a man whose steps come from recordings made on a flat floor: his body goes up evenly along them, and each foot has a place of its own on a step before it comes down.
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups, type Physics } from '../core/physics';
import type { Lead } from './lead';
import type { Rig } from './rig';

const GAP = 0.04,
  SIZE = 128,
  /** so many of them are known ahead of him */ AHEAD = 48,
  /** highest and lowest edge that is a step, m */ HIGH = 0.36,
  LOW = 0.055,
  from = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0),
  UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = (x: number) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };

/** One foot: the height it stands on and how far it is moved, now, as it left the ground (0) and where it comes down (1). */
class Foot {
  y = 0;
  x = 0;
  z = 0;
  y0 = 0;
  x0 = 0;
  z0 = 0;
  y1 = 0;
  x1 = 0;
  z1 = 0;
  /** seconds of this step in all; 0: it stands */ all = 0;
  known = false;
}

export class Treads {
  /** steps are near, and for how long: 0..1 */ on = false;
  w = 0;
  private near = 0;
  private turn = 0;
  /** the way: a line from here in this direction, and the height of the ground every 4 cm of it */ private ox = 0;
  private oz = 0;
  private dx = 0;
  private dz = 1;
  private h = new Float32Array(SIZE);
  /** where between two of them an edge is, from the middle, in such lengths */ private cut = new Float32Array(SIZE);
  private lo = 0;
  private hi = -1;
  /** the line ends there: a wall or a drop */ private shut = [false, false];
  private feet = [new Foot(), new Foot()];
  /** edges on the way, metres along it, and how far up each goes */ readonly edges: { d: number; up: number }[] = [];
  constructor(private physics: () => Physics) {}
  private ground(x: number, y: number, z: number, deep: number) {
    const t = this.physics().raycast(from.set(x, y, z), DOWN, deep, SOLID);
    return t && t.normal.y > 0.6 ? t.point.y : null;
  }
  private along(x: number, z: number) {
    return (x - this.ox) * this.dx + (z - this.oz) * this.dz;
  }
  private get(k: number) {
    return this.h[((clamp(k, this.lo, this.hi) % SIZE) + SIZE) % SIZE];
  }
  /** The edge between k - 1 and k, to a centimetre. */
  private find(k: number) {
    const a = this.get(k - 1),
      b = this.get(k);
    let t = 0;
    if (Math.abs(b - a) > LOW)
      for (const s of [0.25, 0.125]) {
        const d = (k - 0.5 + t) * GAP,
          y = this.ground(this.ox + this.dx * d, Math.max(a, b) + 0.3, this.oz + this.dz * d, 1) ?? a;
        t += Math.abs(y - a) < Math.abs(y - b) ? s : -s;
      }
    this.cut[((k % SIZE) + SIZE) % SIZE] = t;
  }
  /** the height of the ground `d` metres along the way */ at(d: number) {
    return this.get(Math.round(d / GAP));
  }
  private fill(k: number, by: 1 | -1) {
    const end = by > 0 ? 1 : 0;
    while (!this.shut[end] && (by > 0 ? this.hi < k : this.lo > k)) {
      const j = by > 0 ? this.hi + 1 : this.lo - 1,
        was = this.get(j - by),
        y = this.ground(this.ox + this.dx * j * GAP, was + 0.5, this.oz + this.dz * j * GAP, 1);
      if (y === null || Math.abs(y - was) > HIGH) {
        this.shut[end] = true;
        break;
      }
      this.h[((j % SIZE) + SIZE) % SIZE] = y;
      if (by > 0) this.hi = j;
      else this.lo = j;
      this.find(by > 0 ? j : j + 1);
      if (this.hi - this.lo >= SIZE) {
        if (by > 0) this.lo = this.hi - SIZE + 1;
        else this.hi = this.lo + SIZE - 1;
        this.shut[1 - end] = false;
      }
    }
  }
  private lay(p: THREE.Vector3, dx: number, dz: number) {
    const y = this.ground(p.x, p.y + 0.5, p.z, 1);
    this.ox = p.x;
    this.oz = p.z;
    this.dx = dx;
    this.dz = dz;
    this.lo = this.hi = 0;
    this.h[0] = y ?? p.y;
    this.shut[0] = this.shut[1] = false;
  }
  /** One step of the game: he stands on the ground at p and goes (x, z) m/s; `tilt`: how steep the ground itself is on his way. */
  step(p: THREE.Vector3, x: number, z: number, leads: boolean, tilt: number, dt: number) {
    const v = Math.hypot(x, z);
    if (!leads) this.near = 0;
    else if (v > 0.3) {
      const d = 0.3 * (1 + (this.turn = (this.turn + 1) % 4)) * Math.max(1, v / 2.8),
        y = this.ground(p.x + (x / v) * d, p.y + 0.9, p.z + (z / v) * d, 2);
      if (y !== null && Math.abs(y - p.y - tilt * d) > LOW && Math.abs(y - p.y) < 0.4 + d) this.near = 0.9 / Math.min(v, 2);
      this.near -= dt;
    }
    this.on = false;
    this.edges.length = 0;
    if (this.near > 0) {
      let was: number | null = null;
      const d = this.along(p.x, p.z),
        aside = Math.abs((p.x - this.ox) * this.dz - (p.z - this.oz) * this.dx);
      if (this.hi < this.lo || aside > 0.12 || d < this.lo * GAP - 0.1 || d > this.hi * GAP + 0.1 || (v > 0.3 && (x * this.dx + z * this.dz) / v < 0.97)) {
        const s = v > 0.3 ? 1 / v : 0;
        was = this.w > 0 ? this.line(p.x, p.z) : null;
        this.lay(p, s ? x * s : this.dx, s ? z * s : this.dz);
      }
      const k = Math.round(this.along(p.x, p.z) / GAP);
      this.fill(k + AHEAD, 1);
      this.fill(k - 20, -1);
      this.seam *= Math.exp(-6 * dt);
      if (was !== null) {
        this.seam = 0;
        this.seam = clamp(was - this.line(p.x, p.z), -0.25, 0.25);
      }
      for (let i = Math.max(this.lo, k - 20) + 2; i < Math.min(this.hi, k + AHEAD) - 1; i++) {
        const up = this.get(i) - this.get(i - 1);
        if (Math.abs(up) > LOW && Math.abs(this.get(i + 1) - this.get(i)) < 0.03 && Math.abs(this.get(i - 1) - this.get(i - 2)) < 0.03) this.edges.push({ d: (i - 0.5 + this.cut[((i % SIZE) + SIZE) % SIZE]) * GAP, up });
      }
      const at = k * GAP;
      this.on = this.edges.some((e) => e.d > at - 0.55 && e.d < at + 1.9);
    }
    this.w = clamp(this.w + (this.on ? 4 : -3) * dt);
    if (!this.w) this.tall = 0;
  }
  /** On stairs nobody walks as on a road: how fast he goes at most, and how long his steps are against those on a flat floor. Null: no stairs. */
  pace(p: THREE.Vector3, v: number): [number, number] | null {
    const at = this.along(p.x, p.z),
      E = this.edges.filter((e) => e.d > at - 0.5);
    if (E.length < 2) return null;
    const tread = (E[E.length - 1].d - E[0].d) / (E.length - 1),
      /* one step at a time in a walk, two in a run: steps a second, and the speed at which the man of the recordings takes so many */ [n, beat, own] =
        v < 2 ? [1, 2.1, 1.6] : [Math.max(1, Math.round(0.62 / tread)), v < 4.8 ? 3.1 : 3.5, v < 4.8 ? 3.3 : 4.2],
      /* he slows down on his way there */ ahead = Math.max(0, E[0].d - at - 0.2),
      goes = Math.sqrt((n * tread * beat) ** 2 + 2 * (v < 2 ? 1.6 : 5) * ahead);
    return goes < v ? [goes, clamp(goes / own, 0.3, 1)] : null;
  }
  /** He goes on by (x, z): how far up or down he comes with it, or null if something is in his way there. */
  rides(p: THREE.Vector3, x: number, z: number, half: number, r: number, self: InstanceType<typeof RAPIER.Collider>) {
    const y = clamp(this.rest(p.x + x, p.z + z, r) + 0.02 - p.y, -0.1, 0.2);
    this.cap.halfHeight = half;
    this.cap.radius = r - 0.01;
    return this.physics().world.intersectionWithShape(
      { x: p.x + x, y: p.y + y + half + r + 0.02, z: p.z + z },
      UPRIGHT,
      this.cap,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      groups(G.PLAYER, SOLID | G.PROP | G.VEHICLE | G.FACE),
      self,
    )
      ? null
      : y;
  }
  private cap = new RAPIER.Capsule(0.5, 0.27);
  /** How high the round foot of his body stands at (x, z): on the edges it touches. */
  private rest(x: number, z: number, r: number) {
    const d = this.along(x, z),
      k = Math.round(d / GAP),
      from = (i: number) => (i - 0.5 + this.cut[((i % SIZE) + SIZE) % SIZE]) * GAP - 0.008;
    let y = -1e9;
    for (let i = k - 8; i <= k + 8; i++) {
      const e = Math.max(0, from(i) - d, d - from(i + 1) - 0.016);
      if (e < r) y = Math.max(y, this.get(i) - r + Math.sqrt(r * r - e * e));
    }
    return y;
  }
  /** how much of his body goes by the line */ get by() {
    return ease(this.w);
  }
  /** how much higher he goes than the line, m: when he passes over a foot, the leg he stands on is as straight as on a flat floor */ private tall = 0;
  /** he has turned and his way is another one: how much higher the last one was, fading */ private seam = 0;
  /** The way of his body over them: no steps, a ramp. */
  line(x: number, z: number) {
    const d = this.along(x, z),
      k = Math.round(d / GAP);
    let y = 0,
      n = 0;
    for (let i = k - 14; i <= k + 14; i++) {
      const e = (i * GAP - d) / 0.21,
        w = Math.exp(-0.5 * e * e);
      y += this.get(i) * w;
      n += w;
      const c = i > this.lo && i <= this.hi ? this.cut[((i % SIZE) + SIZE) % SIZE] : 0;
      if (c) y -= c * (this.get(i) - this.get(i - 1)) * Math.exp(-0.5 * (e - (0.5 * GAP) / 0.21) ** 2);
    }
    return y / n + this.seam + this.tall;
  }
  /** Where on its step a foot with its ankle at `d` belongs: the ball on it, the tip not in the next one, the heel off the last one. */
  private fit(d: number) {
    const ball = d + 0.13;
    let lo = -1e9,
      hi = 1e9;
    for (const e of this.edges) {
      if (e.d <= ball) lo = e.d + (e.up > 0 ? -0.07 : 0.07);
      else {
        hi = e.d - (e.up > 0 ? 0.21 : 0.15);
        break;
      }
    }
    return lo > hi ? (lo + hi) / 2 : clamp(d, lo, hi);
  }
  /** The ground under the ball of a foot whose ankle is there; it may be on another step than his body. */
  private under(x: number, z: number) {
    const d = this.along(x, z) + 0.13,
      y = this.at(d);
    return this.ground(x + this.dx * 0.13, y + 0.4, z + this.dz * 0.13, 0.9) ?? y;
  }
  /** The feet for this picture. False: no steps here. */
  tread(r: Rig, T: Lead, root: THREE.Vector3, yaw: number, dt: number) {
    if (!(this.w > 0) || this.hi < this.lo) {
      this.feet[0].known = this.feet[1].known = false;
      return false;
    }
    const S = T.size,
      here = this.along(root.x, root.z);
    for (let i = 0; i < 2; i++) {
      const o = this.feet[i],
        n = T.lands(i),
        a = yaw + T.turn,
        c = Math.cos(a),
        s = Math.sin(a);
      r.bone(i ? 'R_Foot' : 'L_Foot', from);
      const { x, z } = from,
        d = this.along(x, z);
      if (!o.known) {
        o.known = true;
        o.x = o.x1 = o.z = o.z1 = o.all = 0;
        o.y = o.y1 = this.under(x, z);
      }
      if (!n) {
        o.all = 0;
        o.y += (o.y1 - o.y) * (1 - Math.exp(-30 * dt));
        o.x = o.x1;
        o.z = o.z1;
        if (Math.abs(d - here) < 0.08) this.tall = clamp(this.tall + (o.y - root.y + 0.02) * (1 - Math.exp(-4 * dt)), -0.12, 0.12);
      } else {
        const fresh = !o.all;
        if (fresh) {
          o.all = Math.max(n.t, 0.1);
          o.y0 = o.y;
          o.x0 = o.x;
          o.z0 = o.z;
        }
        if (n.t > 0.08 || fresh) {
          const tx = root.x + (n.x * c + n.z * s) * S,
            tz = root.z + (n.z * c - n.x * s) * S,
            to = this.along(tx, tz),
            off = clamp(this.fit(to) - to, -0.3, 0.3);
          o.x1 = this.dx * off;
          o.z1 = this.dz * off;
          o.y1 = this.under(tx + o.x1, tz + o.z1);
        }
        const u = clamp(1 - n.t / o.all),
          g = ease(u),
          up = o.y1 > o.y0;
        o.x = o.x0 + (o.x1 - o.x0) * g;
        o.z = o.z0 + (o.z1 - o.z0) * g;
        let y = o.y0 + (o.y1 - o.y0) * (up ? ease(u / 0.65) : ease((u - 0.35) / 0.65));
        /* over the edges on its way */ if (u > 0.05 && u < 0.9) for (let e = -0.06; e < 0.34; e += 0.05) y = Math.max(y, this.at(d + e) + 0.02);
        o.y += (y - o.y) * (1 - Math.exp(-35 * dt));
      }
      r.footY[i] = o.y - root.y;
      r.footIn[i].x = o.x;
      r.footIn[i].z = o.z;
      r.footN[i].set(0, 1, 0);
    }
    return true;
  }
}
