import * as THREE from 'three';
import { G, RAPIER, SOLID, groups, type Physics } from '../core/physics';

const from = new THREE.Vector3(),
  n = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0),
  WALLS = SOLID | G.PROP | G.VEHICLE | G.FACE;

/** What lies on the hero's way while a recording leads him: people in a studio had neither walls nor drops, so he learns of them in time. */
export class Way {
  private n = 0;
  /** the wall before him, straight out of it, and how far it is */ private wall = new THREE.Vector3();
  private far = 9;
  constructor(private physics: () => Physics) {}
  /** 1 in a room: a ceiling above him and walls on three sides at least. An arcade is none. */ room = 0;
  private met = [false, false, false, false, false];
  private look = 0;
  private closed(p: THREE.Vector3) {
    const i = (this.look = (this.look + 1) % 5),
      a = (i * Math.PI) / 2;
    dir.set(i < 4 ? Math.sin(a) : 0, i < 4 ? 0 : 1, i < 4 ? Math.cos(a) : 0);
    this.met[i] = !!this.physics().raycast(from.set(p.x, p.y + 1.4, p.z), dir, i < 4 ? 6 : 2.6, SOLID | G.FACE);
    if (i === 4) this.room = this.met[4] && this.met.filter(Boolean).length > (this.room ? 2 : 3) ? 1 : 0;
  }
  private short = 1;
  /** How far it is to a wall along `dir`, 9: none; `n` points out of it. Stairs are met too, but further off the higher one looks. */
  private ahead(p: THREE.Vector3, reach: number) {
    let was = -9,
      to = 9;
    for (const y of [1.1, 0.8, 0.5]) {
      const h = this.physics().raycast(from.set(p.x, p.y + y, p.z), dir, reach, WALLS);
      if (!h || Math.abs(h.normal.y) > 0.4) {
        was = -9;
        continue;
      }
      if ((h.dist < 0.42 || Math.abs(h.dist - was) < 0.15) && h.dist < to) {
        to = h.dist;
        n.copy(h.normal).setY(0).normalize();
      }
      was = h.dist;
    }
    return to;
  }
  /** He goes (x, z) m/s and wants to stop: how much shorter his last steps must be so that he stands before a wall or a drop. */
  left(p: THREE.Vector3, x: number, z: number, w: { x: number; z: number }) {
    const v = Math.hypot(x, z),
      m = Math.hypot(w.x, w.z);
    if (this.n++ % 4 === 0) this.closed(p);
    if (v < 0.5 || (m > 0.6 * v && w.x * x + w.z * z > 0.6 * v * m)) return (this.short = 1);
    if (this.n % 3) return this.short;
    const need = 0.15 + 0.4 * v,
      P = this.physics();
    let free = need;
    dir.set(x / v, 0, z / v);
    free = Math.min(free, this.ahead(p, need + 0.4) - 0.4);
    for (let d = 0.3; d < free + 0.3; d += 0.3)
      if (!P.raycast(from.set(p.x + dir.x * d, p.y + 0.6 + 0.5 * d, p.z + dir.z * d), DOWN, 1.2 + d, WALLS)) free = d - 0.4;
    return (this.short = Math.max(0.3, Math.min(1, free / need)));
  }
  /** Turns a wish that leads into a wall along the wall; straight into it he slows down in time, unless he storms on. */
  along(p: THREE.Vector3, w: { x: number; z: number }, storms: boolean) {
    const v = Math.hypot(w.x, w.z);
    if (v < 0.05) return;
    dir.set(w.x / v, 0, w.z / v);
    if (this.n % 3 === 1) {
      this.far = this.ahead(p, storms ? 0.42 : 0.42 + 0.72 * v);
      this.wall.copy(n);
    }
    if (this.far > 8) return;
    const into = w.x * this.wall.x + w.z * this.wall.z,
      most = -Math.max(0, (-this.far * dir.dot(this.wall) - 0.4) * 1.45);
    if (into >= most) return;
    w.x += this.wall.x * (most - into);
    w.z += this.wall.z * (most - into);
    if (Math.hypot(w.x, w.z) > 0.35 * v || most < -0.3) return;
    if (this.n % 3 === 1) {
      if (this.n - this.when > 30) this.side = 0;
      this.when = this.n;
      this.side = this.end(p, Math.sign(w.x * this.wall.z - w.z * this.wall.x) || 1);
    }
    /* the wall ends beside him: he goes round it, before a long one he stands */ const go = this.side * Math.min(v, 1.5);
    w.x = this.wall.z * go;
    w.z = -this.wall.x * go;
  }
  private side = 0;
  private when = 0;
  private body = new RAPIER.Capsule(0.45, 0.27);
  private still = { x: 0, y: 0, z: 0, w: 1 };
  /** On which side the wall right before him ends within a metre, so that he fits through: 1, -1, or 0 for none. `leans`: the side to which he wants anyway. */
  private end(p: THREE.Vector3, leans: number) {
    const { wall } = this,
      fits = (aside: number, on: number) =>
        !this.physics().world.intersectionWithShape(
          { x: p.x + wall.z * aside - wall.x * on, y: p.y + 1.02, z: p.z - wall.x * aside - wall.z * on },
          this.still,
          this.body,
          RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
          groups(0xffff, WALLS),
        ),
      last = this.side || leans;
    let side = 0,
      least = 1.2;
    for (const s of [last, -last])
      for (let off = 0.15; off < least && fits(s * off, 0); off += 0.15)
        if (fits(s * off, this.far * 0.6) && fits(s * off, this.far + 0.3)) {
          /* the way he has begun he goes on */ least = off - (this.side ? 0.3 : 0);
          side = s;
          break;
        }
    return side;
  }
}
