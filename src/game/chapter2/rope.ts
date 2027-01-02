import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import { SOLID } from '../../core/physics';
import type { Game } from '../../core/types';
import { canvasTex, mesh, once, std } from '../life/things';
import type { Run } from '../run';
import type { Posed } from './carry';
/** Hanging on a rope against a rock face: the wall as a height field, the rope as a pendulum, the feet on the stone. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _n = V(),
  _d = V(),
  _f = V();
/** Where a face stands and the way it looks; yaw 0 looks south. Walls, edges, holds and hooks are given in it: x to the right of whoever looks at the rock, y up, z out of the rock towards him. */
export class Front {
  private c: number;
  private s: number;
  constructor(
    public x = 0,
    public y = 0,
    public z = 0,
    public yaw = 0,
  ) {
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
  }
  /** Turns a direction of the face into one of the world. */
  turn(d: THREE.Vector3) {
    return d.set(d.x * this.c + d.z * this.s, d.y, d.z * this.c - d.x * this.s);
  }
  /** A place on the face, in the world. */
  out(p: THREE.Vector3) {
    return this.turn(p).add(_f.set(this.x, this.y, this.z));
  }
  /** A place in the world, on the face. */
  in(p: THREE.Vector3) {
    const x = p.x - this.x,
      z = p.z - this.z;
    return p.set(x * this.c - z * this.s, p.y - this.y, x * this.s + z * this.c);
  }
}
/** The face is given in the world itself, as the cliff of Bamyan. */ const SOUTH = new Front();
/** Depth of the wall at every half metre, felt out once with rays. */
export class Wall {
  private nx: number;
  private ny: number;
  private d: Float32Array;
  constructor(
    g: Game,
    private x0: number,
    x1: number,
    private y0: number,
    y1: number,
    zs: number,
    private s = 0.5,
    public front = SOUTH,
    /** the rock exactly as it is drawn, where that is known: the feet go there */ public skin: ((x: number, y: number) => number) | null = null,
    /** and how far it stands out round a spot, for the body */ hull = skin,
  ) {
    const nx = (this.nx = Math.ceil((x1 - x0) / s) + 1),
      ny = (this.ny = Math.ceil((y1 - y0) / s) + 1),
      d = new Float32Array(nx * ny).fill(NaN),
      dir = front.turn(V(0, 0, -1));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (hull) {
          d[j * nx + i] = hull(x0 + i * s, y0 + j * s);
          continue;
        }
        const h = g.physics.raycast(front.out(_a.set(x0 + i * s, y0 + j * s, zs)), dir, 90, SOLID);
        if (h) d[j * nx + i] = zs - h.dist;
      }
    /* a hole (a cave door, the edge) goes on from the row below it */ for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i,
          u = j ? d[k - nx] : hull ? d[k] : -950;
        if (!(Math.abs(d[k] - u) < 4)) d[k] = u - 0.12;
      }
    this.d = d;
    for (let q = 0; q < 2; q++) {
      const c = d.slice();
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const k = j * nx + i;
          d[k] = (c[k] * 2 + c[k - 1] + c[k + 1] + c[k - nx] + c[k + nx]) / 6;
        }
    }
  }
  z(x: number, y: number) {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.s)),
      v = Math.max(0, Math.min(this.ny - 1.001, (y - this.y0) / this.s)),
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      h = v - j,
      d = this.d,
      k = j * this.nx + i;
    return (d[k] * (1 - f) + d[k + 1] * f) * (1 - h) + (d[k + this.nx] * (1 - f) + d[k + this.nx + 1] * f) * h;
  }
  /** Out of the rock. */
  n(x: number, y: number, o: THREE.Vector3) {
    return o.set(-(this.z(x + 0.4, y) - this.z(x - 0.4, y)) / 0.8, -(this.z(x, y + 0.5) - this.z(x, y - 0.5)), 1).normalize();
  }
  at(x: number, y: number, out: number, o: THREE.Vector3) {
    this.n(x, y, _n);
    return o.set(x, y, this.z(x, y)).addScaledVector(_n, out);
  }
}
const twist = once(() => {
  const t = canvasTex(32, 64, (x) => {
    x.fillStyle = '#c8622a';
    x.fillRect(0, 0, 32, 64);
    x.lineWidth = 7;
    for (let i = -2; i < 6; i++) {
      x.strokeStyle = i % 2 ? '#e9d9b8' : '#8f3d18';
      x.beginPath();
      x.moveTo(-4, i * 16);
      x.lineTo(36, i * 16 + 22);
      x.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
});
/** A rope through any points. */
export class Cord {
  o: THREE.Mesh;
  private p: THREE.BufferAttribute;
  private nn: THREE.BufferAttribute;
  private uv: THREE.BufferAttribute;
  constructor(
    g: Game,
    private n: number,
    private r = 0.013,
    front = SOUTH,
  ) {
    const q = new THREE.BufferGeometry(),
      k = 6,
      ix: number[] = [];
    this.p = new THREE.BufferAttribute(new Float32Array(n * (k + 1) * 3), 3);
    this.nn = new THREE.BufferAttribute(new Float32Array(n * (k + 1) * 3), 3);
    this.uv = new THREE.BufferAttribute(new Float32Array(n * (k + 1) * 2), 2);
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < k; j++) {
        const a = i * (k + 1) + j,
          b = a + k + 1;
        ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    q.setAttribute('position', this.p);
    q.setAttribute('normal', this.nn);
    q.setAttribute('uv', this.uv);
    q.setIndex(ix);
    this.o = new THREE.Mesh(q, twist());
    this.o.castShadow = true;
    this.o.frustumCulled = false;
    this.o.position.set(front.x, front.y, front.z);
    this.o.rotation.y = front.yaw;
    g.scene.add(this.o);
    g.engine.adopt(this.o);
  }
  set(pts: THREE.Vector3[]) {
    let l = 0;
    for (let i = 0; i < this.n; i++) {
      const c = pts[i],
        a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(this.n - 1, i + 1)];
      _d.copy(b).sub(a).normalize();
      _a.set(-_d.y, _d.x, 0.01).cross(_d).normalize();
      _b.crossVectors(_d, _a);
      if (i) l += c.distanceTo(a);
      for (let j = 0; j <= 6; j++) {
        const t = (j / 6) * 6.2832,
          x = Math.cos(t),
          y = Math.sin(t),
          k = i * 7 + j;
        this.nn.setXYZ(k, _a.x * x + _b.x * y, _a.y * x + _b.y * y, _a.z * x + _b.z * y);
        this.p.setXYZ(k, c.x + this.nn.getX(k) * this.r, c.y + this.nn.getY(k) * this.r, c.z + this.nn.getZ(k) * this.r);
        this.uv.setXY(k, j / 6, l * 9);
      }
    }
    this.p.needsUpdate = this.nn.needsUpdate = this.uv.needsUpdate = true;
  }
  end() {
    this.o.removeFromParent();
    this.o.geometry.dispose();
  }
}
/** Length of a ribbon. */ const LONG = 1.15;
export interface Rot {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
const dark = once(() => std(0x6e4a34, 1)),
  red = once(() => std(0xb3211c, 0.95, { side: THREE.DoubleSide })),
  wood = once(() => std(0xa07a4c, 0.9));
/** What hangs in the wall: pegs with a red ribbon where a foot finds a hold, and patches of rock that wait for somebody to touch them. */
export class Face {
  private stones: { o: THREE.Object3D; zone: number; v: THREE.Vector3 | null; t: number }[] = [];
  private flags: THREE.Mesh[] = [];
  private lies: number[][] = [];
  private all: THREE.Object3D[] = [];
  private loose: { o: THREE.Object3D; v: THREE.Vector3; t: number }[] = [];
  constructor(
    private g: Game,
    public wall: Wall,
    public pegs: [number, number][],
    public zones: Rot[],
    private rocks: THREE.Object3D[],
  ) {
    for (const [x, y] of pegs) {
      const o = new THREE.Group();
      wall.at(x, y, 0.09, o.position);
      wall.n(x, y, _n);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), _n);
      mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.34, 8), wood(), 0, 0, 0, o);
      mesh(new THREE.TorusGeometry(0.03, 0.012, 6, 12).rotateX(Math.PI / 2), red(), 0, 0.12, 0, o);
      g.scene.add(o);
      this.all.push(o);
      const f = mesh(new THREE.PlaneGeometry(0.17, LONG, 2, 12).translate(0, -LONG / 2, 0), red(), 0, 0, 0);
      f.position.copy(o.position).addScaledVector(_n, 0.13);
      f.frustumCulled = false;
      /* it lies on the rock where the rock comes out */ this.lies.push(
        Array.from({ length: f.geometry.attributes.position.count }, (_, i) => {
          const q = f.geometry.attributes.position;
          return wall.z(x + q.getX(i), f.position.y + q.getY(i)) - f.position.z + 0.04;
        }),
      );
      g.scene.add(f);
      this.flags.push(f);
      this.all.push(f);
    }
    let s = 11;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    zones.forEach((z, k) => {
      for (let i = 0; i < 17; i++) {
        const a = R() * 6.283,
          r = Math.sqrt(R()) * 0.96,
          x = z.x + Math.cos(a) * r * z.rx,
          y = z.y + Math.sin(a) * r * z.ry,
          o = rocks[i % rocks.length].clone();
        o.traverse((q) => {
          const m = q as THREE.Mesh;
          if (m.isMesh) {
            m.material = dark();
            m.castShadow = m.receiveShadow = true;
          }
        });
        o.scale.multiplyScalar(0.35 + R() * 0.75);
        wall.at(x, y, 0.02, o.position);
        o.rotation.set(R() * 6, R() * 6, R() * 6);
        g.scene.add(o);
        this.all.push(o);
        this.stones.push({ o, zone: k, v: null, t: 0 });
      }
    });
    for (const o of this.all) g.engine.adopt(o);
  }
  hold(x: number, y: number, r = 1.05) {
    return this.pegs.findIndex(([a, b]) => Math.hypot(x - a, (y - b) * 0.8) < r);
  }
  rotten(x: number, y: number) {
    return this.zones.findIndex((z, k) => ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1 && this.stones.some((q) => q.zone === k && !q.v));
  }
  /** Three stones of the patch come loose. */
  crack(k: number, x: number, y: number) {
    const near = this.stones
      .filter((q) => q.zone === k && !q.v)
      .sort((a, b) => Math.hypot(a.o.position.x - x, a.o.position.y - y) - Math.hypot(b.o.position.x - x, b.o.position.y - y))
      .slice(0, 3);
    for (const q of near) q.v = V((Math.random() - 0.5) * 1.6, -0.5, 1.2 + Math.random() * 1.6);
    if (near.length) {
      this.g.audio.play('crash_light', { pos: near[0].o.position, vol: 0.5, rate: 0.7 });
      this.g.audio.play('step_gravel', { pos: near[0].o.position, vol: 1, rate: 0.6 });
    }
  }
  /** One stone from above, down the wall at `x`. */
  drop(x: number, y: number) {
    const o = this.rocks[0].clone();
    o.traverse((q) => {
      const m = q as THREE.Mesh;
      if (m.isMesh) {
        m.material = dark();
        m.castShadow = true;
      }
    });
    o.scale.multiplyScalar(0.8);
    this.wall.at(x, y, 0.4, o.position);
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.all.push(o);
    const q = { o, v: V(0, -2, 0.3), t: 0 };
    this.loose.push(q);
    return q;
  }
  tick(dt: number, wind: number) {
    const t = this.g.time;
    this.flags.forEach((f, q) => {
      const p = f.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = -p.getY(i),
          k = y / LONG;
        p.setX(i, ((i % 3) - 1) * 0.085 + Math.sin(t * (3 + wind * 6) + y * 6 + f.position.x) * 0.09 * k * (0.5 + wind) + wind * 0.45 * k * k);
        p.setZ(i, Math.max(this.lies[q][i], 0) + (Math.sin(t * 4.1 + y * 5 + f.position.y) + 1) * 0.04 * k + 0.02);
      }
      p.needsUpdate = true;
    });
    const fall = (q: { o: THREE.Object3D; v: THREE.Vector3 | null; t: number }) => {
      if (!q.v || !q.o.visible) return;
      q.t += dt;
      q.v.y -= 9.81 * dt;
      q.o.position.addScaledVector(q.v, dt);
      q.o.rotation.x += dt * 5;
      q.o.rotation.z += dt * 3;
      const z = this.wall.z(q.o.position.x, q.o.position.y) + 0.12;
      if (q.o.position.z < z) {
        q.o.position.z = z;
        q.v.z = Math.abs(q.v.z) * 0.4 + 0.7;
        q.v.y *= 0.8;
        q.v.x += (Math.random() - 0.5) * 0.8;
      }
      if (q.o.position.y < this.g.world.heightAt(q.o.position.x, q.o.position.z) + 0.1 || q.t > 5) {
        q.o.visible = false;
        this.g.audio.play('land', { pos: q.o.position, vol: 0.5, rate: 0.7 });
      }
    };
    this.stones.forEach(fall);
    this.loose.forEach(fall);
  }
  end() {
    for (const o of this.all) o.removeFromParent();
    for (const f of this.flags) f.geometry.dispose();
  }
}
export interface Will {
  down: number;
  up: number;
  side: number;
  push: boolean;
}
/** Jan Mohsen on the rope. `x`, `y` is where his feet are on the wall, `l` how much rope is out, `off` how far he is away from the rock. */
export class Abseil {
  x: number;
  y: number;
  vx = 0;
  off = 0;
  vo = 0;
  l: number;
  vl = 0;
  /** strength in the hands, 0..1 */ grip = 1;
  /** extra pull along the wall, m/s2 */ wind = 0;
  /** somebody on the back */ heavy = false;
  /** what the feet sound on, and how fast he pulls himself up, m/s */ foot = 'step_rock';
  haul = 0.5;
  rest = false;
  slips = 0;
  private slip = 0;
  private P: Posed;
  private cord: Cord;
  private tail: Cord;
  private feet = [V(), V()];
  private step = [1, 1];
  private from = [V(), V()];
  private to = [V(), V()];
  private pts: THREE.Vector3[];
  private tp: THREE.Vector3[];
  readonly hang = { p: V(), yaw: Math.PI, lean: 0.9 };
  /** as far as he can go to either side */ sides: [number, number] = [-1e9, 1e9];
  private belt: THREE.Mesh;
  private touch = 0;
  edge: THREE.Vector3;
  onStep: (x: number, y: number) => void = () => {};
  onLand: (x: number, y: number, hard: number) => void = () => {};
  more: ((r: Rig) => void) | null = null;
  constructor(
    private m: Pick<Run, 'g' | 'after'>,
    public wall: Wall,
    ex: number,
    ey: number,
    /** where the rope is tied, on the face */ private hook: THREE.Vector3,
    l: number,
    x = ex,
  ) {
    const g = m.g;
    this.P = g.player as unknown as Posed;
    this.l = l;
    this.x = x;
    this.edge = V(ex, ey, wall.z(ex, ey) + 0.12);
    this.y = ey - Math.sqrt(Math.max(0.01, l * l - (x - ex) ** 2));
    this.hang.yaw += wall.front.yaw;
    this.cord = new Cord(g, 26, undefined, wall.front);
    this.tail = new Cord(g, 14, undefined, wall.front);
    this.pts = Array.from({ length: 26 }, () => V());
    this.tp = Array.from({ length: 14 }, () => V());
    this.belt = mesh(new THREE.TorusGeometry(0.168, 0.016, 7, 26).rotateX(Math.PI / 2), twist(), 0, 0, 0);
    this.belt.scale.set(1, 1, 0.82);
    this.P.root.add(this.belt);
    for (const i of [0, 1]) this.plant(i, true);
    this.P.roped = this.hang;
    this.P.pose = (r) => this.pose(r);
    this.P.posed = (r) => {
      this.belt.position.copy(r.local('Pelvis', _a)).add(_b.set(0, 0.06, 0.01));
      this.ropes(r);
      this.more?.(r);
    };
    this.place();
    m.after(() => this.end());
  }
  get onWall() {
    return this.off < 0.03;
  }
  private aim(i: number, o: THREE.Vector3) {
    const s = i ? -1 : 1;
    /* he looks at the rock: his left is west */ this.wall.at(this.x - s * 0.17 + this.vx * 0.16, this.y + (i ? 0.05 : -0.05) - this.vl * 0.14, 0.035, o);
    /* the wall is known only roughly: on to the rock as it is drawn */ if (this.wall.skin) {
      const d = this.wall.skin(o.x, o.y) - o.z;
      if (Math.abs(d) < 0.8) o.addScaledVector(_n, d + 0.05);
    } else
      for (let k = 0; k < 2; k++) {
        const d = this.m.g.heritage.sunk(o.x, o.y, o.z);
        if (Math.abs(d) < 0.8) o.addScaledVector(_n, d + 0.035);
      }
    return o;
  }
  private plant(i: number, now = false) {
    this.from[i].copy(this.feet[i]);
    this.aim(i, this.to[i]);
    if (now) {
      this.feet[i].copy(this.to[i]);
      this.step[i] = 1;
    } else this.step[i] = 0;
  }
  /** The hands let go for a moment. */
  slide() {
    this.slip = 0.9;
    this.slips++;
    this.grip = 0.4;
    this.m.g.audio.play('cloth', { vol: 0.9, rate: 0.7 });
    this.m.g.audio.play('dust_hiss', { vol: 0.5, rate: 1.4 });
  }
  tick(dt: number, w: Will) {
    const g = this.m.g,
      dx = this.x - this.edge.x,
      sin = Math.max(-0.7, Math.min(0.7, dx / this.l)),
      pull = -9.81 * sin + this.wind;
    let ax = pull,
      vl = 0;
    if (this.slip > 0) {
      this.slip -= dt;
      vl = 6.5;
    } else if (this.onWall) {
      const walk = this.heavy ? 0.85 : 1.25,
        k = Math.max(-3.5, Math.min(3.5, (w.side * walk - this.vx) * 7));
      /* braced feet hold him, up to an angle */ ax += k;
      vl = w.down * 0.95 - w.up * (this.heavy ? 0.95 : this.haul);
      if (w.push && this.grip > 0.05) {
        this.vo = 2.9;
        this.off = 0.04;
        this.vx += w.side * 1.7;
        g.audio.play('jump', { vol: 0.6 });
      }
    } else {
      ax += w.side * 0.9;
      vl = w.down * 4.4;
      this.vx *= 1 - 0.12 * dt;
    }
    this.vl += (vl - this.vl) * (1 - Math.exp(-dt * (this.slip > 0 ? 14 : 7)));
    this.vx += ax * dt;
    this.vx = Math.max(-5, Math.min(5, this.vx));
    this.l = Math.max(0.8, this.l + this.vl * dt);
    this.x += this.vx * dt;
    const lim = this.l * 0.72;
    if (Math.abs(this.x - this.edge.x) > lim) {
      this.x = this.edge.x + Math.sign(dx) * lim;
      this.vx = 0;
    }
    if (this.x < this.sides[0] || this.x > this.sides[1]) {
      this.x = Math.max(this.sides[0], Math.min(this.sides[1], this.x));
      this.vx *= -0.3;
    }
    this.y = this.edge.y - Math.sqrt(this.l * this.l - (this.x - this.edge.x) ** 2);
    if (this.off > 0 || this.vo > 0) {
      this.vo -= 5.6 * dt;
      this.off += this.vo * dt;
      if (this.off <= 0) {
        const v = -this.vo;
        this.off = this.vo = 0;
        this.vx *= 0.45;
        for (const i of [0, 1]) this.plant(i, true);
        this.touch = 0.24;
        g.audio.play('land', { vol: Math.min(0.7, 0.2 * v), rate: 1.1 });
        this.onLand(this.x, this.y, v);
      }
    }
    this.touch = Math.max(0, this.touch - dt);
    if (this.onWall)
      for (const i of [0, 1]) {
        if (this.step[i] < 1) {
          this.step[i] = Math.min(1, this.step[i] + dt / 0.23);
          const u = this.step[i],
            e = u * u * (3 - 2 * u);
          this.aim(i, _a);
          this.to[i].lerp(_a, 0.35);
          this.feet[i].lerpVectors(this.from[i], this.to[i], e).addScaledVector(this.wall.n(this.x, this.y, _n), Math.sin(u * Math.PI) * 0.12);
          if (u >= 1) {
            g.audio.play(this.foot, { pos: this.wall.front.out(_a.copy(this.feet[i])), vol: 0.45 });
            this.onStep(this.feet[i].x, this.feet[i].y);
          }
        } else if (this.step[1 - i] >= 1 && this.aim(i, _a).distanceTo(this.feet[i]) > (this.vx || this.vl ? 0.24 : 0.1)) this.plant(i);
      }
    this.place();
  }
  private place() {
    this.wall.at(this.x, this.y, this.off, this.hang.p);
    this.wall.n(this.x, this.y, _n);
    const F = this.wall.front,
      yaw = Math.atan2(-_n.x, -_n.z) + F.yaw,
      e = Math.atan2(Math.sin(yaw - this.hang.yaw), Math.cos(yaw - this.hang.yaw));
    this.hang.yaw += e * 0.12;
    this.hang.lean += ((this.onWall ? 0.86 : 0.55) - 0.12 * this.touch * 4 - this.hang.lean) * 0.14;
    this.m.g.player.position.copy(F.out(this.hang.p));
    F.turn(this.m.g.player.velocity.set(this.vx, -this.vl, 0));
  }
  private pose(r: Rig) {
    const R = this.P.root,
      F = this.wall.front;
    R.updateMatrixWorld();
    r.speed = 0;
    r.ikOn = 0;
    r.bend = this.onWall ? 0.34 : 0.2;
    for (const i of [0, 1]) {
      r.footW[i] = 1;
      const s = i ? -1 : 1;
      if (this.onWall) R.worldToLocal(F.out(r.footT[i].copy(this.feet[i])));
      else {
        const k = Math.min(1, this.off * 3);
        r.footT[i].set(s * 0.13, 0.22 * k + (i ? 0.08 : 0), 0.34 * k + (i ? 0.05 : 0));
      }
    }
    /* left hand up on the rope, right hand low behind the hip: that one brakes */ const w = this.waist(r, _a),
      up = _d.copy(this.edge).sub(w).normalize(),
      a = r.palms[0],
      b = r.palms[1];
    a.w = a.dir = a.grip = b.w = b.dir = b.grip = 1;
    R.worldToLocal(F.out(a.p.copy(w).addScaledVector(up, 0.46)));
    a.f.set(-0.5, 0.25, 0.75).normalize();
    a.n.set(-0.75, -0.2, -0.55).normalize();
    r.local('Pelvis', _b);
    b.p.set(_b.x - 0.25, _b.y - 0.02 + 0.03 * Math.sin(this.l * 9), _b.z + 0.03);
    b.f.set(0.35, -0.45, 0.8).normalize();
    b.n.set(0.9, 0, -0.35).normalize();
  }
  private waist(r: Rig, o: THREE.Vector3) {
    r.local('Pelvis', o);
    o.y += 0.07;
    o.z += 0.15;
    return this.wall.front.in(this.P.root.localToWorld(o));
  }
  private ropes(r: Rig) {
    const w = this.waist(r, V()),
      n = this.pts.length,
      E = this.edge;
    this.pts[0].copy(this.hook);
    this.pts[1].copy(E).add(_a.set(0, 0.1, -0.7));
    this.pts[2].copy(E);
    for (let i = 3; i < n; i++) {
      const t = (i - 2) / (n - 3),
        p = this.pts[i].lerpVectors(E, w, t);
      if (t < 0.96) p.z = Math.max(p.z, this.wall.z(p.x, p.y) + 0.03);
    }
    this.cord.set(this.pts);
    const h = r.palm(1, V());
    this.wall.front.in(this.P.root.localToWorld(h));
    const T = this.tp,
      m = T.length,
      t = this.m.g.time;
    T[0].copy(w);
    T[1]
      .copy(w)
      .lerp(h, 0.5)
      .add(_a.set(0, -0.05, 0));
    T[2].copy(h);
    for (let i = 3; i < m; i++) {
      const k = (i - 2) / (m - 3),
        y = h.y - k * 7,
        x = h.x + Math.sin(t * 1.3 + k * 3) * 0.1 * k - this.vx * 0.12 * k + this.wind * 0.12 * k * k;
      T[i].set(x, y, Math.max(h.z + 0.02, this.wall.z(x, y) + 0.04));
    }
    this.tail.set(T);
  }
  private on = true;
  end() {
    if (!this.on) return;
    this.on = false;
    this.cord.end();
    this.tail.end();
    this.belt.removeFromParent();
    const P = this.P;
    if (P.roped === this.hang) {
      P.roped = null;
      P.pose = P.posed = null;
      const r = P.rig;
      if (r) {
        r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = r.bend = 0;
      }
    }
  }
}
