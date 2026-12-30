// Stairs and kerbs under a man whose steps come from recordings made on a flat floor: his body goes up evenly along them, and each foot has a place of its own on a step before it comes down.
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups, type Physics } from '../core/physics';
import type { Lead } from './lead';
import type { Rig } from './rig';

const GAP = 0.04,
  SIZE = 128,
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

/** One foot: the height it stands on or goes to, how far it is moved along the way, and the same as it left the ground. */
class Foot {
  y = 0;
  off = 0;
  y0 = 0;
  off0 = 0;
  y1 = 0;
  off1 = 0;
  /** seconds of this step in all; 0: it stands */ all = 0;
  known = false;
}

export class Treads {
  /** steps are near, and how much of the body goes by them, 0..1 */ on = false;
  w = 0;
  private near = 0;
  private turn = 0;
  /** the way: a line from here in this direction, and the height of the ground every 4 cm of it */ private ox = 0;
  private oz = 0;
  private dx = 0;
  private dz = 1;
  private h = new Float32Array(SIZE);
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
      const d = 0.3 + 0.3 * (this.turn = (this.turn + 1) % 4),
        y = this.ground(p.x + (x / v) * d, p.y + 0.9, p.z + (z / v) * d, 1.8);
      if (y !== null && Math.abs(y - p.y - tilt * d) > LOW && Math.abs(y - p.y) < 0.4 + d) this.near = 0.9 / Math.min(v, 2);
      this.near -= dt;
    }
    this.on = false;
    this.edges.length = 0;
    if (this.near > 0) {
      const d = this.along(p.x, p.z),
        aside = Math.abs((p.x - this.ox) * this.dz - (p.z - this.oz) * this.dx);
      if (this.hi < this.lo || aside > 0.12 || d < this.lo * GAP - 0.1 || d > this.hi * GAP + 0.1 || (v > 0.3 && (x * this.dx + z * this.dz) / v < 0.97)) {
        const s = v > 0.3 ? 1 / v : 0;
        this.lay(p, s ? x * s : this.dx, s ? z * s : this.dz);
      }
      const k = Math.round(this.along(p.x, p.z) / GAP);
      this.fill(k + 34, 1);
      this.fill(k - 20, -1);
      for (let i = Math.max(this.lo, k - 20) + 2; i < Math.min(this.hi, k + 34) - 1; i++) {
        const up = this.get(i) - this.get(i - 1);
        if (Math.abs(up) > LOW && Math.abs(this.get(i + 1) - this.get(i)) < 0.03 && Math.abs(this.get(i - 1) - this.get(i - 2)) < 0.03) this.edges.push({ d: (i - 0.5) * GAP, up });
      }
      const at = k * GAP;
      this.on = this.edges.some((e) => e.d > at - 0.55 && e.d < at + 0.75);
    }
    this.w = clamp(this.w + (this.on ? 6 : -4) * dt);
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
    const y = clamp(this.rest(p.x + x, p.z + z, r) + 0.02 - p.y, -0.1, 0.1);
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
      k = Math.round(d / GAP);
    let y = -1e9;
    for (let i = k - 7; i <= k + 7; i++) {
      const e = i * GAP - d;
      if (Math.abs(e) < r) y = Math.max(y, this.get(i) - r + Math.sqrt(r * r - e * e));
    }
    return y;
  }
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
    }
    return y / n;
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
  /** The feet for this picture. False: no steps here. */
  tread(r: Rig, T: Lead, root: THREE.Vector3, yaw: number, dt: number) {
    if (!(this.w > 0) || this.hi < this.lo) {
      this.feet[0].known = this.feet[1].known = false;
      return false;
    }
    const S = T.size;
    for (let i = 0; i < 2; i++) {
      const o = this.feet[i],
        n = T.lands(i),
        a = yaw + T.turn,
        c = Math.cos(a),
        s = Math.sin(a);
      r.bone(i ? 'R_Foot' : 'L_Foot', from);
      const d = this.along(from.x, from.z) - o.off;
      if (!o.known) {
        o.known = true;
        o.off = o.off1 = 0;
        o.y = o.y1 = this.at(d + 0.13);
        o.all = 0;
      }
      if (!n) {
        o.all = 0;
        o.y += (o.y1 - o.y) * (1 - Math.exp(-30 * dt));
        o.off = o.off1;
      } else {
        if (!o.all) {
          o.all = Math.max(n.t, 0.1);
          o.y0 = o.y;
          o.off0 = o.off;
        }
        if (n.t > 0.08 || o.all === n.t) {
          const to = this.along(root.x + (n.x * c + n.z * s) * S, root.z + (n.z * c - n.x * s) * S),
            put = this.fit(to);
          o.off1 = clamp(put - to, -0.3, 0.3);
          o.y1 = this.at(put + 0.13);
        }
        const u = clamp(1 - n.t / o.all),
          up = o.y1 > o.y0;
        o.off = o.off0 + (o.off1 - o.off0) * ease(u);
        let y = o.y0 + (o.y1 - o.y0) * (up ? ease(u / 0.65) : ease((u - 0.35) / 0.65));
        /* over the edges on its way */ if (u > 0.05 && u < 0.9) for (let e = -0.06; e < 0.34; e += 0.05) y = Math.max(y, this.at(d + o.off + e) + 0.02);
        o.y += (y - o.y) * (1 - Math.exp(-35 * dt));
      }
      r.footY[i] = o.y - root.y;
      r.footIn[i].x = this.dx * o.off;
      r.footIn[i].z = this.dz * o.off;
      r.footN[i].set(0, 1, 0);
    }
    return true;
  }
}
