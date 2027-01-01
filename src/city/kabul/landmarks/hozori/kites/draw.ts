/** Draws every kite in one mesh and every line in another, rebuilt on the processor for each picture: some twelve kites are less than a thousand triangles. */
import * as THREE from 'three';
import { blow, DOWN, gust } from './flight';
import { CORNERS, corner, paper, weave } from './paper';
import { air, type Bird } from './state';
const MOST = 14,
  QUADS = 760,
  SEG = 26,
  UP = new THREE.Vector3(0, 1, 0),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _r = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  rnd = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1,
  clamp = (v: number) => Math.max(0, Math.min(1, v));
type RGB = readonly [number, number, number];
export class Flock {
  root = new THREE.Group();
  private kites: THREE.Mesh;
  private lines: THREE.Mesh;
  private P = new Float32Array(MOST * CORNERS * 3);
  private N = new Float32Array(MOST * CORNERS * 3);
  private U = new Float32Array(MOST * CORNERS * 2);
  private L = new Float32Array(QUADS * 12);
  private C = new Float32Array(QUADS * 16);
  private q = 0;
  private cam = new THREE.Vector3();
  /** metres that one dot of the picture covers, one metre away */ private dot = 0.001;
  private light = 1;
  private blown = 0;
  private sheet = Array.from({ length: CORNERS }, (_, i) => ({ ...corner(i, 0, { x: 0, y: 0, z: 0, u: 0, v: 0 }) }));
  constructor(private mid: THREE.Vector3) {
    const mesh = (a: Record<string, [Float32Array, number]>, ix: number[], m: THREE.Material, name: string) => {
      const g = new THREE.BufferGeometry();
      for (const k in a) g.setAttribute(k, new THREE.BufferAttribute(a[k][0], a[k][1]).setUsage(THREE.DynamicDrawUsage));
      g.setIndex(ix);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 420);
      const o = new THREE.Mesh(g, m);
      o.name = name;
      this.root.add(o);
      return o;
    };
    this.kites = mesh({ position: [this.P, 3], normal: [this.N, 3], uv: [this.U, 2] }, weave(MOST), paper(), 'hozori kites');
    const ix: number[] = [];
    for (let i = 0; i < QUADS; i++) ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    this.lines = mesh({ position: [this.L, 3], color: [this.C, 4] }, ix, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 'hozori kite lines');
    this.lines.renderOrder = 6;
    this.root.position.copy(mid);
  }
  /** t: seconds of the game; wind: Sky.wind; high: rows of dots the world is drawn with; dark: 0 by day, 1 at night. */
  draw(dt: number, t: number, wind: number, camera: THREE.PerspectiveCamera, high: number, dark: number, ground: (x: number, z: number) => number) {
    this.cam.copy(camera.position);
    this.dot = (2 * Math.tan((camera.fov * Math.PI) / 360)) / high;
    this.light = 1 - 0.8 * dark;
    (this.kites.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.32 * (1 - dark);
    this.q = 0;
    let n = 0,
      low = false;
    const g = gust(t),
      w = blow(t, wind);
    for (const b of air.birds) {
      if (!b.on || n >= MOST) continue;
      this.kite(b, n++, t, g);
      if (b.loose || b.held) low = true;
      this.rope(b, ground, w);
    }
    if (air.rub) this.dust(air.rub.x, air.rub.y, air.rub.z, air.rub.k, t);
    if (air.straw > 0) this.straw(dt, t, g, w);
    const k = this.kites.geometry,
      l = this.lines.geometry;
    k.setDrawRange(0, n * 6 * 36);
    l.setDrawRange(0, this.q * 6);
    this.kites.visible = n > 0;
    this.lines.visible = this.q > 0;
    /* its shadow on the ground tells where a falling kite is */ this.kites.castShadow = low;
    for (const a of [k.attributes.position, k.attributes.normal, k.attributes.uv, l.attributes.position, l.attributes.color]) (a as THREE.BufferAttribute).needsUpdate = true;
  }
  private kite(b: Bird, n: number, t: number, g: number) {
    const w = b.w,
      s = w.seed;
    if (b.held) {
      _a.copy(b.held.p);
      _q.copy(b.held.q);
    } else if (b.loose) {
      const l = b.loose;
      _a.set(l.x, l.y, l.z);
      _q.setFromEuler(_e.set(-0.25 - l.nod, Math.atan2(-DOWN[0], -DOWN[1]) + 0.5 * Math.sin(l.t * 0.9 + s), l.bank, 'YXZ'));
    } else {
      _a.set(w.kx, w.ky, w.kz);
      /* its face to the hand, its top leaning with the wind */ _n.set(w.x - w.kx, w.y - w.ky, w.z - w.kz).normalize();
      _b.copy(UP).addScaledVector(_c.set(DOWN[0], 0, DOWN[1]), 0.5).normalize();
      _c.crossVectors(_b, _n).normalize();
      _b.crossVectors(_n, _c);
      _m.makeBasis(_c, _b, _n);
      _q.setFromRotationMatrix(_m);
      _q.multiply(_r.setFromEuler(_e.set(0.32, 0, w.steer * 0.35 + w.va * 2.2 + (0.05 + 0.1 * g * (1 - w.calm)) * Math.sin(t * 2.3 + s), 'ZYX')));
    }
    /* never smaller than some dots, or nobody would notice it over the roofs */ const far = _a.distanceTo(this.cam),
      D = Math.max(w.size, (6 - 2.8 * clamp((far - 400) / 900)) * this.dot * far),
      flap = b.held ? 0.004 : 0.012 + 0.02 * g,
      o = n * CORNERS,
      cell = this.sheet[0];
    _a.sub(this.mid);
    for (let i = 0; i < CORNERS; i++) {
      const c = corner(i, b.paper, cell);
      _b.set(c.x, c.y, c.z + flap * Math.sin(t * 21 + s + c.y * 9 + c.x * 4) * (c.y < 0 ? 1 : 0.4)).multiplyScalar(D).applyQuaternion(_q).add(_a);
      _n.set(c.x * 1, 0, 1).normalize().applyQuaternion(_q);
      _b.toArray(this.P, (o + i) * 3);
      _n.toArray(this.N, (o + i) * 3);
      this.U[(o + i) * 2] = c.u;
      this.U[(o + i) * 2 + 1] = c.v;
    }
  }
  /** One piece of a ribbon that always faces the camera, px dots wide but never thinner than a real line. */
  private bit(a: THREE.Vector3, b: THREE.Vector3, px: number, ca: RGB, cb: RGB, aa: number, ab: number, real = 0.0012) {
    if (this.q >= QUADS || (aa < 0.01 && ab < 0.01)) return;
    const q = this.q++,
      L = this.L,
      C = this.C,
      k = this.light;
    for (let e = 0; e < 2; e++) {
      const p = e ? b : a,
        c = e ? cb : ca;
      _n.subVectors(this.cam, p);
      const d = _n.length();
      _c.subVectors(b, a).cross(_n).normalize().multiplyScalar(Math.max(real, px * this.dot * d) / 2);
      for (let s = 0; s < 2; s++) {
        const i = q * 4 + e * 2 + s,
          f = s ? -1 : 1;
        L[i * 3] = p.x + _c.x * f - this.mid.x;
        L[i * 3 + 1] = p.y + _c.y * f - this.mid.y;
        L[i * 3 + 2] = p.z + _c.z * f - this.mid.z;
        C[i * 4] = c[0] * k;
        C[i * 4 + 1] = c[1] * k;
        C[i * 4 + 2] = c[2] * k;
        C[i * 4 + 3] = e ? ab : aa;
      }
    }
  }
  private from = new THREE.Vector3();
  private till = new THREE.Vector3();
  private p0 = new THREE.Vector3();
  private p1 = new THREE.Vector3();
  /** A piece of line that hangs through by so many metres. */
  private hang(a: THREE.Vector3, b: THREE.Vector3, sag: number, n: number, px: number, see: (p: THREE.Vector3, u: number) => number, col: (u: number) => RGB, floor?: (x: number, z: number) => number) {
    const { p0, p1 } = this;
    let was = 0,
      cw: RGB = col(0);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      p1.lerpVectors(a, b, u);
      p1.y -= sag * 4 * u * (1 - u);
      if (floor) p1.y = Math.max(p1.y, floor(p1.x, p1.z) + 0.03);
      const s = see(p1, u),
        c = col(u);
      if (i) this.bit(p0, p1, px, cw, c, was, s);
      p0.copy(p1);
      was = s;
      cw = c;
    }
  }
  private rope(b: Bird, ground: (x: number, z: number) => number, wind: number) {
    const w = b.w,
      { from, till } = this,
      see = (p: THREE.Vector3) => 0.85 * clamp(1.35 - p.distanceTo(this.cam) / 190),
      plain = () => b.line;
    if (b.held) return;
    if (b.loose) {
      const l = b.loose,
        k = l.down ? 0.3 : 1;
      from.set(l.x, l.y, l.z);
      till.set(l.x - DOWN[0] * l.tail * 0.5 * k, l.y - l.tail * 0.86, l.z - DOWN[1] * l.tail * 0.5 * k);
      return this.hang(from, till, 0.9, 12, 1.5, see, plain, ground);
    }
    from.set(w.x, w.y, w.z);
    till.set(w.kx, w.ky, w.kz);
    if (from.distanceTo(this.cam) > 320 && till.distanceTo(this.cam) > 320) return;
    const k = b.knot,
      px = b.lent ? 1.7 : 1.15;
    if (k) {
      const at = _a.set(k.x, k.y, k.z).clone(),
        burnt: RGB = [0.5, 0.16, 0.06],
        near = (u: number): RGB => {
          const f = clamp(k.hot * 1.15) * u;
          return [b.line[0] + (burnt[0] - b.line[0]) * f, b.line[1] + (burnt[1] - b.line[1]) * f, b.line[2] + (burnt[2] - b.line[2]) * f];
        },
        /* it gets thin where it is sawn */ sag = 0.012 * w.len * (1.5 - w.tight);
      this.hang(from, at, sag * k.s, 13, px, see, (u) => near(Math.max(0, u * 9 - 8)));
      this.hang(at, till, sag * (1 - k.s), 10, px, see, (u) => near(Math.max(0, 1 - u * 7)));
      this.fray(at, b, k.hot);
    } else this.hang(from, till, w.len * (0.018 + 0.05 * clamp(1.1 - w.tight)) * (0.8 + 0.2 * wind), SEG, px, see, plain);
    if (b.reel) this.hang(from, b.reel, 0.35 + 0.1 * Math.sin(w.len * 2), 8, 1.5, see, plain);
  }
  /** Threads that stand off where the line is half through. */
  private fray(at: THREE.Vector3, b: Bird, hot: number) {
    const n = Math.floor(hot * 9);
    for (let i = 0; i < n; i++) {
      const r = rnd(i + b.paper * 7),
        l = 0.1 + 0.28 * hot * rnd(i * 3 + 1),
        a = _a.copy(at).addScaledVector(_b.set(b.w.kx - at.x, b.w.ky - at.y, b.w.kz - at.z).normalize(), (r - 0.5) * 0.5),
        e = new THREE.Vector3(a.x + DOWN[0] * l, a.y + (rnd(i * 5) - 0.6) * l, a.z + DOWN[1] * l + (rnd(i * 9) - 0.5) * l);
      this.bit(a.clone(), e, 1.5, b.line, b.line, 0.9, 0);
    }
  }
  /** Powder of glass blown off where two lines rub. */
  private dust(x: number, y: number, z: number, rub: number, t: number) {
    const k = clamp(rub / 9);
    for (let i = 0; i < 16; i++) {
      const u = (t * (0.9 + 0.7 * rnd(i)) + rnd(i + 40)) % 1,
        r = (q: number) => (rnd(i * 7 + q + Math.floor(t * (0.9 + 0.7 * rnd(i)) + rnd(i + 40)) * 3) - 0.5) * (0.2 + 1.3 * u),
        a = _a.set(x + DOWN[0] * u * 2.6 + r(1), y - 0.9 * u * u + r(2), z + DOWN[1] * u * 2.6 + r(3)).clone();
      this.bit(a, _b.copy(a).add(_c.set(0.05 + 0.05 * u, 0, 0.02)).clone(), 2.4, [1, 0.99, 0.95], [1, 0.99, 0.95], k * (1 - u) * 0.9, k * (1 - u) * 0.5);
    }
  }
  /** Straw and dust in the air round the eye: slow in a lull, quick streaks in a gust. */
  private straw(dt: number, t: number, g: number, w: number) {
    this.blown += dt * w * 7.5;
    const R = 9,
      l = 0.05 + 0.5 * g * w;
    for (let i = 0; i < 34; i++) {
      const wrap = (v: number) => (((v % (2 * R)) + 2 * R) % (2 * R)) - R,
        k = 0.7 + 0.6 * rnd(i + 3),
        f = wrap(rnd(i) * 2 * R + this.blown * k - this.cam.x * DOWN[0] - this.cam.z * DOWN[1]),
        c = wrap(rnd(i + 50) * 2 * R + this.cam.x * DOWN[1] - this.cam.z * DOWN[0]),
        h = wrap(rnd(i + 90) * 2 * R - t * 0.25 * k - this.cam.y + 0.5 * Math.sin(t * 1.3 + i)),
        a = new THREE.Vector3(this.cam.x + DOWN[0] * f - DOWN[1] * c, this.cam.y + h, this.cam.z + DOWN[1] * f + DOWN[0] * c),
        d = Math.hypot(f, c, h),
        s = air.straw * clamp((R - d) / 3) * clamp((d - 1.5) / 2) * (0.16 + 0.34 * g);
      this.bit(a, _b.set(a.x - DOWN[0] * l, a.y + 0.03, a.z - DOWN[1] * l).clone(), 1.6, [0.93, 0.86, 0.68], [0.93, 0.86, 0.68], s, 0);
    }
  }
}
