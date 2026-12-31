/** Light, dust and holes: everything a shot or a burst leaves in the air and on the walls. Two drawings for all of it: `air`, squares that face the eye and are filled again each frame, and `marks`, holes and burns that lie on things. One sheet of pictures for both (tools/props/fx_atlas.py). */
import { holy } from '../city/holy';
import * as THREE from 'three';
import type { Game, V3, Vehicle } from '../core/types';
import { light } from '../world/air';
import { FACE, seen as wall } from './stuff';
import type { Gun, Landed, Rides, Stuff } from './types';

const MAX = 1500,
  W = 40,
  HOLES = 200,
  BURNS = 10,
  MARKS = HOLES + BURNS;
/** Rows of the sheet; from SPARK on drawn without a picture. */
const FIRE = 0,
  DUST = 2,
  WISP = 3,
  FLAME = 4,
  STAR = 5,
  SMALL = 6,
  SPARK = 7,
  CASE = 8,
  GLOW = 9;
/** How a piece moves. */
const PUFF = 0,
  HOT = 1,
  CHIP = 2,
  SHELL = 3,
  DASH = 4,
  STILL = 5;
/** Places in the numbers of one piece. N: the plane it fades into, F: the floor it falls on. */
const X = 0,
  Y = 1,
  Z = 2,
  VX = 3,
  VY = 4,
  VZ = 5,
  AGE = 6,
  LIFE = 7,
  S0 = 8,
  S1 = 9,
  GROW = 10,
  TURN = 11,
  SPIN = 12,
  DRAG = 13,
  LIFT = 14,
  MODE = 15,
  SHEET = 16,
  F0 = 17,
  F1 = 18,
  R = 19,
  A = 22,
  IN = 23,
  HEAT = 24,
  SUN = 25,
  SOFT = 26,
  NX = 27,
  ND = 30,
  FLOOR = 31,
  LONG = 32,
  AX = 33,
  OUT = 36,
  WIND = 37,
  REST = 38,
  SEEN = 39;
type RGB = readonly [number, number, number];
interface Kind {
  /** colour of the dust, of the inside of a hole */ dust: RGB;
  hole: RGB;
  /** dust: how much, how wide in m */ much: number;
  wide: number;
  /** pieces that fly, their size in m, length to width */ chips: number;
  size: number;
  long: number;
  sparks: number;
  /** first picture, how many, width of the mark in m, dull, metal, depth */ mark?: [number, number, number, number, number, number];
}
const K: Record<Stuff, Kind> = {
  mudbrick: {
    dust: [0.5, 0.385, 0.26],
    hole: [0.4, 0.295, 0.185],
    much: 1.15,
    wide: 0.72,
    chips: 13,
    size: 0.021,
    long: 1.2,
    sparks: 0,
    mark: [0, 8, 0.19, 1, 0, 0.16],
  },
  stone: {
    dust: [0.5, 0.43, 0.34],
    hole: [0.4, 0.34, 0.265],
    much: 0.95,
    wide: 0.58,
    chips: 11,
    size: 0.016,
    long: 1.3,
    sparks: 2,
    mark: [8, 6, 0.15, 0.95, 0, 0.12],
  },
  earth: {
    dust: [0.46, 0.33, 0.2],
    hole: [0.27, 0.18, 0.1],
    much: 1.3,
    wide: 0.66,
    chips: 16,
    size: 0.018,
    long: 1.1,
    sparks: 0,
    mark: [14, 4, 0.21, 1, 0, 0.14],
  },
  wood: {
    dust: [0.46, 0.35, 0.23],
    hole: [0.6, 0.42, 0.24],
    much: 0.5,
    wide: 0.34,
    chips: 14,
    size: 0.0065,
    long: 6,
    sparks: 0,
    mark: [18, 6, 0.13, 0.9, 0, 0.14],
  },
  metal: {
    dust: [0.4, 0.4, 0.4],
    hole: [0.62, 0.62, 0.62],
    much: 0.3,
    wide: 0.3,
    chips: 0,
    size: 0.01,
    long: 1,
    sparks: 16,
    mark: [24, 8, 0.045, 0.38, 0.85, 0.2],
  },
  glass: {
    dust: [0.75, 0.8, 0.82],
    hole: [0.82, 0.9, 0.92],
    much: 0.15,
    wide: 0.16,
    chips: 14,
    size: 0.008,
    long: 1.8,
    sparks: 0,
    mark: [40, 2, 0.4, 0.25, 0, 0.02],
  },
  water: { dust: [0.7, 0.75, 0.8], hole: [0, 0, 0], much: 0.5, wide: 0.3, chips: 18, size: 0.011, long: 1, sparks: 0 },
  leaves: { dust: [0.3, 0.33, 0.18], hole: [0, 0, 0], much: 0.3, wide: 0.24, chips: 9, size: 0.018, long: 1.7, sparks: 0 },
  cloth: { dust: [0.5, 0.45, 0.38], hole: [0.1, 0.09, 0.08], much: 0.6, wide: 0.34, chips: 3, size: 0.007, long: 4, sparks: 0, mark: [8, 6, 0.05, 1, 0, 0.05] },
  body: { dust: [0.47, 0.41, 0.33], hole: [0, 0, 0], much: 1, wide: 0.43, chips: 8, size: 0.007, long: 4, sparks: 0 },
};
/** The flame of each kind of gun, m: length, width, star from the front, smoke. */
const FLASH: Record<Gun['kind'], [number, number, number, number]> = {
  rifle: [0.42, 0.1, 0.19, 1],
  smg: [0.24, 0.065, 0.13, 0.6],
  sniper: [0.6, 0.15, 0.26, 1.8],
  shotgun: [0.56, 0.17, 0.26, 2.6],
  pistol: [0.23, 0.07, 0.14, 0.7],
  machine: [0.52, 0.13, 0.22, 1.1],
};
/** Cases, m: half length, half width; brass or a red shell. */
const CASES: Record<Gun['kind'], [number, number, number]> = {
  rifle: [0.021, 0.0052, 0],
  smg: [0.0098, 0.005, 1],
  sniper: [0.027, 0.006, 0],
  shotgun: [0.034, 0.0102, 2],
  pistol: [0.0095, 0.005, 1],
  machine: [0.026, 0.006, 0],
};
const V = () => new THREE.Vector3(),
  _d = V(),
  _n = V(),
  _u = V(),
  _r = V(),
  _q = V(),
  _c = V(),
  _o = V(),
  M = new THREE.Matrix4(),
  I = new THREE.Matrix4(),
  ray = new THREE.Raycaster(),
  BLACK: RGB = [0.05, 0.047, 0.043];
/** A road of asphalt: as stone, but dark. */
const TAR: Kind = { ...K.stone, dust: [0.36, 0.33, 0.29], hole: [0.17, 0.165, 0.16], sparks: 3 };
const BRICK: Kind = { ...K.stone, dust: [0.5, 0.31, 0.21], hole: [0.42, 0.2, 0.12] };
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a),
  pick = (n: number) => (Math.random() * n) | 0,
  smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** How fast a case comes back from a wall. */
const BACK = 0.3;
/** Two directions across n. */
const across = (n: V3) => {
  _u.set(0, 1, 0);
  if (Math.abs(n.y) > 0.9) _u.set(1, 0, 0);
  _r.crossVectors(_u, n).normalize();
  _u.crossVectors(n, _r);
};

export class Fx {
  private p = new Float32Array((MAX + 1) * W);
  private free = new Uint16Array(MAX);
  private left = MAX;
  private live = new Uint16Array(MAX);
  private n = 0;
  private far = new Float32Array(MAX + 1);
  private air!: THREE.Mesh;
  private geo!: THREE.InstancedBufferGeometry;
  private at: THREE.InstancedBufferAttribute[] = [];
  private U!: Record<string, THREE.IUniform>;
  private marks!: THREE.InstancedMesh;
  private cell!: THREE.InstancedBufferAttribute;
  private how!: THREE.InstancedBufferAttribute;
  private on: { v: Rides; m: THREE.Matrix4 }[] = [];
  private rides: (Rides | null)[] = Array(MARKS).fill(null);
  private hole = 0;
  private burnt = 0;
  private dirty = false;
  private made: Promise<THREE.Object3D[]> | null = null;
  private ready = false;
  private busy = 0;
  private carRays = 0;
  private t = 0;
  private down: ReturnType<Game['physics']['aim']> | null = null;
  private toSun: ReturnType<Game['physics']['aim']> | null = null;
  constructor(private g: Game) {
    for (let i = 0; i < MAX; i++) this.free[i] = MAX - 1 - i;
  }

  // ---- what is drawn ----
  /** What it draws, once, while the game loads. */
  /** more that belongs to it: the arms of the new version */ also: (() => Promise<THREE.Object3D[]>) | null = null;
  warm(): Promise<THREE.Object3D[]> {
    return (this.made ??= this.make());
  }
  private async make() {
    const g = this.g,
      e = g.engine.uniforms,
      pic = await g.assets.texture('fx/fx.avif', false, false, false);
    if (pic) {
      pic.generateMipmaps = true;
      pic.minFilter = THREE.LinearMipmapLinearFilter;
      pic.anisotropy = 1;
    }
    const q = new THREE.PlaneGeometry(1, 1),
      geo = (this.geo = new THREE.InstancedBufferGeometry());
    geo.index = q.index;
    geo.setAttribute('position', q.attributes.position);
    for (const k of ['iP', 'iQ', 'iC', 'iF', 'iN']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(k, a);
      this.at.push(a);
    }
    geo.instanceCount = 0;
    this.U = {
      sheet: { value: pic },
      gSunDir: e.gLightDir,
      sun: light.sun,
      amb: light.amb,
      fogC: { value: new THREE.Color() },
      fogD: { value: 0 },
      uPx: { value: 0.001 },
      lampAt: { value: V() },
      lampC: { value: new THREE.Color(0, 0, 0) },
      bulbAt: { value: V() },
      bulbC: { value: new THREE.Color(0, 0, 0) },
    };
    const mat = new THREE.ShaderMaterial({
      name: 'fx_air',
      uniforms: this.U,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    const m = (this.air = new THREE.Mesh(geo, mat));
    m.name = 'fx_air';
    m.frustumCulled = false;
    m.renderOrder = 18;
    m.matrixAutoUpdate = false;
    m.onBeforeRender = () => this.giveBack();
    const f = new THREE.PlaneGeometry(1, 1),
      H = new THREE.InstancedMesh(f, marksMat(pic), MARKS);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
    f.setAttribute('cell', this.cell);
    f.setAttribute('how', this.how);
    H.instanceMatrix.array.fill(0);
    H.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 3), 3);
    H.frustumCulled = false;
    H.name = 'fx_marks';
    H.renderOrder = 5;
    H.receiveShadow = true;
    H.castShadow = false;
    H.matrixAutoUpdate = false;
    this.marks = H;
    for (let i = 0; i < MARKS; i++) this.on.push({ v: null as never, m: new THREE.Matrix4() });
    this.lamps();
    g.engine.placed.push(() => this.shine());
    this.ready = true;
    return this.also ? [m, H, ...(await this.also())] : [m, H];
  }

  // ---- the lamp of a flash: one that stands in the scene already, taken for this picture only ----
  private pool: THREE.PointLight[] = [];
  private lent: THREE.PointLight | null = null;
  private was = { p: V(), c: new THREE.Color(), i: 0, d: 0, k: 0 };
  private glare = { p: V(), i: 0, t: 0, long: 1, far: 9 };
  private lamps() {
    this.pool = [];
    this.g.scene.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight) this.pool.push(o as THREE.PointLight);
    });
  }
  private lit(p: V3, i: number, long: number, far: number) {
    const l = this.glare;
    if (l.t > 0 && this.power() > i) return;
    l.p.copy(p);
    l.i = i;
    l.t = l.long = long;
    l.far = far;
    this.newGlare = true;
  }
  private power() {
    const l = this.glare;
    return l.t > 0 ? l.i * (l.t / l.long) ** 2 : 0;
  }
  private shine() {
    const k = this.power() * (1 - 0.88 * (this.g.engine.uniforms.gDay.value as number)) /* by day the sun drowns it */,
      l = this.glare;
    (this.U.lampC.value as THREE.Color).setRGB(1, 0.62, 0.3).multiplyScalar(k);
    this.U.lampAt.value.copy(l.p);
    if (!this.pool.length) this.lamps();
    this.bulb();
    if (k < 0.05 || this.lent || !this.air.visible) return;
    let best: THREE.PointLight | null = null,
      bs = 1e9;
    for (const q of this.pool) {
      if (!this.shown(q)) continue;
      const s = q.intensity / (1 + q.position.distanceToSquared(l.p));
      if (s < bs) {
        bs = s;
        best = q;
      }
    }
    if (!best) return;
    const w = this.was;
    this.lent = best;
    w.p.copy(best.position);
    w.c.copy(best.color);
    w.i = best.intensity;
    w.d = best.distance;
    w.k = best.decay;
    best.position.copy(l.p);
    best.color.setRGB(1, 0.62, 0.3);
    best.intensity = k;
    best.distance = l.far;
    best.decay = 1.7;
    best.updateWorldMatrix(true, false);
  }
  private shown(q: THREE.Object3D) {
    let o: THREE.Object3D | null = q;
    while (o && o.visible) o = o.parent;
    return !o;
  }
  /** The lamp that shines brightest where something landed last lights the dust too. */
  private spot = V();
  private bulb() {
    const c = this.U.bulbC.value as THREE.Color;
    let b = 0.02;
    c.setRGB(0, 0, 0);
    if (!this.air.visible) return;
    for (const q of this.pool) {
      if (q.intensity < 0.05) continue;
      const d = q.position.distanceToSquared(this.spot),
        s = q.intensity / (1 + d);
      if (s <= b || (q.distance && d > q.distance * q.distance) || !this.shown(q)) continue;
      b = s;
      c.copy(q.color).multiplyScalar(q.intensity);
      q.getWorldPosition(this.U.bulbAt.value as V3);
    }
  }
  private giveBack() {
    const l = this.lent,
      w = this.was;
    if (!l) return;
    this.lent = null;
    l.position.copy(w.p);
    l.color.copy(w.c);
    l.intensity = w.i;
    l.distance = w.d;
    l.decay = w.k;
    l.updateWorldMatrix(true, false);
  }

  // ---- one piece ----
  /** A place for a new piece, with plain values. When all are in use it goes to a place that is never drawn. */
  private born(mode: number, sheet: number, x: number, y: number, z: number, life: number, size: number) {
    const i = this.left ? this.free[--this.left] : MAX,
      o = i * W,
      p = this.p;
    p.fill(0, o, o + W);
    if (i < MAX) this.live[this.n++] = i;
    p[o + X] = x;
    p[o + Y] = y;
    p[o + Z] = z;
    p[o + LIFE] = life;
    p[o + S0] = p[o + S1] = size;
    p[o + MODE] = mode;
    p[o + SHEET] = sheet;
    p[o + A] = 1;
    p[o + SUN] = 1;
    p[o + ND] = -1e4;
    p[o + SOFT] = 0.01;
    p[o + FLOOR] = -1e5;
    p[o + R] = p[o + R + 1] = p[o + R + 2] = 1;
    p[o + TURN] = rnd(0, 6.283);
    p[o + OUT] = 1;
    return o;
  }
  private dye(o: number, c: RGB, k = 1) {
    const p = this.p;
    p[o + R] = c[0] * k;
    p[o + R + 1] = c[1] * k;
    p[o + R + 2] = c[2] * k;
  }
  private go(o: number, d: V3, v: number) {
    const p = this.p;
    p[o + VX] = d.x * v;
    p[o + VY] = d.y * v;
    p[o + VZ] = d.z * v;
  }
  /** It fades where it meets this plane. */
  private meets(o: number, at: V3, n: V3, soft: number) {
    const p = this.p;
    p[o + NX] = n.x;
    p[o + NX + 1] = n.y;
    p[o + NX + 2] = n.z;
    p[o + ND] = n.dot(at);
    p[o + SOFT] = soft;
  }
  /** A cloud: from size a to b, in frames from..to of its row. */
  private puff(sheet: number, at: V3, life: number, a: number, b: number, grow: number, alpha: number, from: number, to: number) {
    const o = this.born(PUFF, sheet, at.x, at.y, at.z, life, a),
      p = this.p;
    p[o + S1] = b;
    p[o + GROW] = grow;
    p[o + A] = alpha;
    p[o + F0] = from;
    p[o + F1] = to;
    p[o + IN] = 0.02;
    p[o + DRAG] = 4;
    p[o + WIND] = 1;
    p[o + SPIN] = rnd(-0.4, 0.4);
    return o;
  }
  /** Does the sun reach this place? */
  private sunny(at: V3, n?: V3) {
    const d = this.g.engine.uniforms.gLightDir.value as V3,
      s = (this.toSun ??= this.g.physics.aim(0, 1, 0));
    if (d.y < 0.02) return 0;
    s.x = d.x;
    s.y = d.y;
    s.z = d.z;
    const k = n ? 0.12 : 0;
    return this.g.physics.far(at.x + (n ? n.x * k : 0), at.y + (n ? n.y * k : 0) + 0.02, at.z + (n ? n.z * k : 0), s, 60) < 0 ? 1 : 0;
  }
  private floor(x: number, y: number, z: number, max = 8) {
    const d = this.g.physics.far(x, y, z, (this.down ??= this.g.physics.aim(0, -1, 0)), max);
    return d < 0 ? this.g.world.heightAt(x, z) : y - d;
  }

  private inside(x: number, y: number, z: number) {
    return this.g.physics.far(x, y, z, (this.down ??= this.g.physics.aim(0, -1, 0)), 0.01) === 0;
  }
  private way: ReturnType<Game['physics']['aim']> | null = null;
  /** How far it is free that way, at most `max`; 0 inside something solid. */
  private open(p: V3, x: number, y: number, z: number, max: number) {
    const d = this.g.physics.far(p.x, p.y, p.z, this.aimed(_o.set(x, y, z)), max);
    return d < 0 ? max : d;
  }
  private aimed(d: V3) {
    const s = (this.way ??= this.g.physics.aim(1, 0, 0));
    s.x = d.x;
    s.y = d.y;
    s.z = d.z;
    return s;
  }

  // ---- the barrel ----
  private hot = 0;
  private mouth = V();
  private smoulder = 0;
  /** Light and smoke at a barrel. `own`: the gun of the player, close to the camera. `drift`: how fast the gun itself is carried, so that the flame stays at the barrel. */
  flash(at: V3, dir: V3, gun?: Partial<Gun>, own = false, drift?: V3) {
    if (own && this.eye) return this.seen(at, dir, this.eye.k);
    const first = this.n;
    this.muzzle(at, dir, gun, own);
    if (!drift || drift.lengthSq() < 1) return;
    for (let i = first; i < this.n; i++) {
      const o = this.live[i] * W,
        p = this.p,
        k = p[o + MODE] === STILL ? 1 : 0.5;
      p[o + VX] += drift.x * k;
      p[o + VY] += drift.y * k;
      p[o + VZ] += drift.z * k;
    }
  }
  private muzzle(at: V3, dir: V3, gun?: Partial<Gun>, own = false) {
    if (!this.ready) return;
    const p = this.p,
      cam = this.g.camera,
      dist = cam.position.distanceTo(at),
      big = gun?.id === 'm82' || gun?.id === 'dshk' ? 1.7 : gun?.kind ? 1 : 1 + 0.5 * (gun?.kick?.push ?? 0.8),
      [len, wide, star, smoke] = FLASH[gun?.kind ?? 'machine'];
    /* never more than a small part of the picture, however close the camera is */ const high = 2 * dist * Math.tan((cam.fov * Math.PI) / 360),
      k = Math.min(
        big * rnd(0.75, 1.25) * (own ? 1 : 1 + Math.min(1.4, Math.max(0, dist - 2) / 6)) /* a camera sees far flames bigger than they are */,
        (0.15 * high) / star,
      ),
      t = 0.036 + 0.012 * Math.random(),
      weak = Math.random() < 0.16;
    _c.subVectors(cam.position, at).normalize();
    const front = _c.dot(dir),
      sight = own ? smooth(1 - Math.max(0, dist * Math.sqrt(Math.max(0, 1 - front * front)) - 0.1) / 0.14) : 0,
      a = own ? 0.62 - 0.22 * sight : 1;
    /* 1: he looks along the barrel, so it stays low and small under the front sight */ const drop = 0.05 * sight;
    const tongue = (x: number, y: number, z: number, l: number, w: number, al: number, f: number) => {
      const o = this.born(STILL, FLAME, at.x + x * l * 0.9, at.y + y * l * 0.9 - drop, at.z + z * l * 0.9, t, w);
      p[o + AX] = x;
      p[o + AX + 1] = y;
      p[o + AX + 2] = z;
      p[o + LONG] = l;
      p[o + F0] = p[o + F1] = f;
      p[o + A] = al;
      p[o + HEAT] = 1;
    };
    tongue(dir.x, dir.y, dir.z, len * k * rnd(0.4, 0.6) * (weak ? 0.6 : 1), wide * k * rnd(0.9, 1.3), a, pick(8));
    if (big > 1.4 || (!weak && Math.random() < 0.5)) {
      across(dir);
      const s = big > 1.4 ? 0.42 : 0.16;
      for (const q of [-1, 1]) {
        _q.copy(_r).multiplyScalar(q).addScaledVector(dir, 0.45).addScaledVector(_u, rnd(-0.2, 0.3)).normalize();
        tongue(_q.x, _q.y, _q.z, len * k * s * rnd(0.8, 1.2), wide * k * 0.55, a, 4 + pick(4));
      }
    }
    if (!weak || front > 0.3) {
      const o = this.born(
        STILL,
        STAR,
        at.x + dir.x * 0.06,
        at.y + dir.y * 0.06 - drop,
        at.z + dir.z * 0.06,
        t,
        star * k * (1 - 0.55 * sight) * (0.95 + 0.4 * Math.max(0, front)) * rnd(0.85, 1.15),
      );
      p[o + F0] = p[o + F1] = pick(4);
      p[o + A] = a * (front > 0 ? 1 : 0.8);
      p[o + HEAT] = 0.8 + 0.4 * Math.max(0, front);
    }
    {
      const o = this.born(STILL, GLOW, at.x + dir.x * 0.05, at.y + dir.y * 0.05, at.z + dir.z * 0.05, t, star * k * (1.9 - 1.1 * sight));
      this.dye(o, [1, 0.55, 0.22]);
      p[o + A] = 0.5 * a;
    }
    _q.copy(at).addScaledVector(dir, 0.14);
    _q.y += 0.05;
    this.lit(_q, 26 * big * (weak ? 0.6 : 1) * (own ? this.soft(_q, dir) : 1), 0.06, 8 + 4 * big);
    if (dist > 70) return;
    const sun = this.sunny(at),
      more = Math.min(1.5, smoke * big) * (own ? 0.7 - 0.45 * sight : 1);
    for (let i = 0; i < (smoke > 1.5 ? 3 : 2); i++) {
      const o = this.puff(
        WISP,
        _q.copy(at).addScaledVector(dir, 0.05 + i * 0.12),
        rnd(0.7, 1.3),
        0.03 + 0.02 * smoke,
        rnd(0.16, 0.26) * (0.8 + 0.25 * smoke),
        3.2,
        0.13 * more,
        pick(16),
        24 + pick(8),
      );
      this.go(o, dir, rnd(1, 3.4) * (1 + i));
      p[o + DRAG] = 6;
      p[o + LIFT] = 0.35;
      this.dye(o, [0.62, 0.62, 0.64]);
      p[o + SUN] = sun;
    }
    if (own) {
      this.hot = Math.min(14, this.hot + (gun?.kind === 'machine' ? 1.2 : 1));
      this.mouth.copy(at);
      this.smoulder = 0;
    }
  }
  /** the next flash is his own, seen out of his own eyes; k: 0 from the hip .. 1 over the sights */ eye: { k: number } | null = null;
  private pins: { o: number; i: number; d: number; s: number; u: number }[] = [];
  private volley = 0;
  /** The flame before his own eyes: as big in the picture whatever the lens, bright in two of three shots, and it stays where he sees the muzzle. */
  private seen(at: V3, dir: V3, k: number) {
    if (!this.ready) return;
    const p = this.p,
      cam = this.g.camera,
      high = 2 * cam.position.distanceTo(at) * Math.tan((cam.fov * Math.PI) / 360),
      weak = this.volley++ % 3 === 2,
      life = 0.03,
      r = rnd(0.88, 1.12) * (weak ? 0.55 : 1);
    this.pins.length = 0;
    const piece = (sheet: number, size: number, d: number, s: number, u: number, frame: number, a: number, heat: number) => {
      const o = this.born(STILL, sheet, at.x, at.y, at.z, life, size * high);
      p[o + SEEN] = 1;
      p[o + F0] = p[o + F1] = frame;
      p[o + A] = a;
      p[o + HEAT] = heat;
      this.pins.push({ o, i: o / W, d: d * high, s: s * high, u: u * high });
      return o;
    };
    if (!weak || k < 0.5) piece(STAR, (0.1 - 0.035 * k) * r, 0.01, 0, 0.012 * k, pick(4), 0.95, 1.05);
    for (const q of [-1, 1]) {
      const o = piece(FLAME, 0.018 * r, 0.02, q * (0.035 + 0.035 * k) * r, 0.01, 4 + pick(4), 0.9, 1);
      across(dir);
      _q.copy(_r).multiplyScalar(q).addScaledVector(_u, rnd(-0.1, 0.5)).addScaledVector(dir, 0.3).normalize();
      p[o + AX] = _q.x;
      p[o + AX + 1] = _q.y;
      p[o + AX + 2] = _q.z;
      p[o + LONG] = (0.045 + 0.02 * k) * r * high * rnd(0.8, 1.3);
    }
    /* over the sights it leaves free what he shoots at */ this.dye(piece(GLOW, (0.2 - 0.08 * k) * r, 0.01, 0, 0, 0, 0.55 - 0.2 * k, 0), [1, 0.55, 0.22]);
    /* well ahead of the hand: right beside it cloth would burn out to white */ _q.copy(at).addScaledVector(
      dir,
      Math.min(0.5, Math.max(0, this.open(at, dir.x, dir.y, dir.z, 0.7) - 0.2)),
    );
    _q.y += 0.12;
    this.lit(_q, 17 * (1 - 0.35 * k) * (weak ? 0.6 : 1) * this.soft(_q, dir), 0.034, 11);
    const o = this.puff(WISP, _q.copy(at).addScaledVector(dir, 0.1), rnd(0.5, 0.8), 0.03, rnd(0.14, 0.2), 3.2, 0.09 - 0.055 * k, pick(16), 24 + pick(8));
    this.go(o, dir, rnd(2, 4));
    p[o + DRAG] = 6;
    p[o + LIFT] = 0.3;
    this.dye(o, [0.62, 0.62, 0.64]);
    p[o + SUN] = this.sunny(at);
    this.hot = Math.min(14, this.hot + 1);
    this.mouth.copy(at);
    this.smoulder = 0;
    this.hold(at, dir);
  }
  /** 0..1 for a lamp close to a wall: its light falls with the distance to the power of 1.7, so a wall beside him never gets more than from 1.6 m away. */
  private soft(p: V3, dir: V3) {
    across(dir);
    let k = 1;
    for (const [a, r, u, max] of [
      [1, 0, 0, 1.6],
      [0, 1, 0, 1.6],
      [0, -1, 0, 1.6],
      [0.7, 0.7, 0, 1.6],
      [0.7, -0.7, 0, 1.6],
      [0, 0, 1, 1],
      [0, 0, -1, 1],
    ])
      k = Math.min(k, this.open(p, dir.x * a + _r.x * r + _u.x * u, dir.y * a + _r.y * r + _u.y * u, dir.z * a + _r.z * r + _u.z * u, max) / max);
    return Math.max(0.06, k) ** 1.7;
  }
  /** The view moved on: the flame goes along with the barrel, in this picture. */
  hold(at: V3, dir: V3) {
    if (!this.pins.length) return;
    const p = this.p;
    across(dir);
    for (const { o, i, d, s, u } of this.pins) {
      let on = false;
      for (let k = 0; k < this.n && !on; k++) on = this.live[k] === i;
      if (!on || p[o + MODE] !== STILL) continue;
      p[o + X] = at.x + dir.x * d + _r.x * s + _u.x * u;
      p[o + Y] = at.y + dir.y * d + _r.y * s + _u.y * u;
      p[o + Z] = at.z + dir.z * d + _r.z * s + _u.z * u;
    }
    this.write();
  }
  /** The sun in the glass of a scope, for this picture: a white point and two rays, for him who looks nearly into it; faint by night. k: 0..1 */
  glint(at: V3, dir: V3, k: number) {
    if (!this.ready) return;
    const cam = this.g.camera,
      l = _c.subVectors(cam.position, at).length(),
      day = this.g.engine.uniforms.gDay.value as number,
      a = k * (0.16 + 0.84 * day) * smooth((_c.dot(dir) / l - 0.86) / 0.11) * rnd(0.8, 1);
    if (a < 0.02) return;
    _c.divideScalar(l);
    /* as big in the picture at 60 m as at 25; by day bigger, for the ground is pale */ const s = Math.max(0.05, 0.011 * Math.min(l, 60)) * (1 + 0.4 * day) * (0.6 + 0.4 * k),
      p = this.p,
      piece = (size: number, long: number, b: number) => {
        const o = this.born(STILL, GLOW, at.x + _c.x * 0.05, at.y + _c.y * 0.05, at.z + _c.z * 0.05, 1e-4, size);
        this.dye(o, [2.2, 2.3, 2.5]);
        p[o + A] = a * b;
        if (!long) return;
        p[o + LONG] = long;
        p[o + AX] = _r.x;
        p[o + AX + 1] = _r.y;
        p[o + AX + 2] = _r.z;
      };
    piece(s, 0, 1);
    across(_c);
    piece(s * 0.16, s * 2.6, 0.9);
    _r.copy(_u);
    piece(s * 0.16, s * 1.5, 0.7);
  }
  /** After a long burst the barrel goes on smoking for a moment. */
  private smoke(dt: number) {
    this.hot = Math.max(0, this.hot - dt * 2.4);
    if (this.hot < 5 || (this.smoulder += dt) < 0.09) return;
    this.smoulder = 0.02;
    if (this.g.player?.position.distanceToSquared(this.mouth) > 4) {
      this.hot = 0;
      return;
    }
    const o = this.puff(WISP, this.mouth, rnd(1, 1.7), 0.012, rnd(0.09, 0.15), 1.6, 0.012 * this.hot, pick(12), 20 + pick(12)),
      p = this.p;
    p[o + VY] = rnd(0.25, 0.45);
    p[o + LIFT] = 0.25;
    p[o + DRAG] = 1.4;
    p[o + WIND] = 0.4;
    p[o + IN] = 0.15;
    p[o + SUN] = this.sunny(this.mouth);
    this.dye(o, [0.6, 0.6, 0.62]);
  }

  // ---- the way of a bullet ----
  private from = Array.from({ length: 12 }, () => ({ p: V(), t: -9, n: 0 }));
  /** The light of a bullet: a short dash that flies at `speed`. In quick fire only every third one burns. */
  trace(from: V3, to: V3, speed = 800, own = false) {
    if (!this.ready) return;
    const far = from.distanceTo(to);
    let s = this.from[0],
      old = this.from[0];
    for (const q of this.from) {
      if (this.t - q.t < 0.22 && q.p.distanceToSquared(from) < 1) {
        s = q;
        old = q;
        break;
      }
      if (q.t < old.t) old = q;
      s = old;
    }
    if (this.t - s.t > 0.22 || s.p.distanceToSquared(from) >= 1) s.n = 0;
    s.p.copy(from);
    s.t = this.t;
    if (s.n++ % 3 || far < 3) return;
    _d.subVectors(to, from).divideScalar(far);
    const o = this.born(DASH, SPARK, from.x, from.y, from.z, far / speed, own ? 0.009 : 0.012),
      p = this.p;
    this.go(o, _d, speed);
    p[o + AX] = _d.x;
    p[o + AX + 1] = _d.y;
    p[o + AX + 2] = _d.z;
    p[o + LONG] = Math.min(far * 0.3, rnd(2.4, 3.8));
    this.dye(o, [9, 4.4, 1.5]);
    p[o + A] = own ? 0.75 : 1;
    const skip = Math.min(rnd(0.25, 1) * (speed / 60), far * 0.6);
    p[o + AGE] = skip / speed;
    p[o + X] += _d.x * skip;
    p[o + Y] += _d.y * skip;
    p[o + Z] += _d.z * skip;
  }

  // ---- where it lands ----
  /** Dust, chips and a hole in that stuff; on a body a puff out of the cloth, never blood. */
  land(l: Landed, dir: V3, power = 1) {
    if (!this.ready || !l.stuff) return;
    let k = K[l.stuff],
      bare = true;
    const n = _n.copy(l.normal ?? _d.copy(dir).negate()).normalize(),
      at = _c.copy(l.at),
      far = this.g.camera.position.distanceTo(at);
    if (far > 320) return;
    this.spot.copy(at);
    if (l.car && !this.skin(l.car, at, n, dir)) return;
    if (l.stuff === 'stone' && n.y > 0.7 && this.g.world.surfaceAt(at.x, at.z, at.y) === 'asphalt') k = TAR;
    else if (!l.car && !l.who && l.stuff !== 'body' && Math.abs(n.y) < 0.5 && this.g.world.made) {
      const f = wall(this.g, at, dir.x, dir.y, dir.z);
      if (f > 0) {
        at.addScaledVector(dir, FACE.d);
        n.set(FACE.x, 0, FACE.z);
        if (FACE.kind === 8) k = BRICK;
      } else bare = f < 0;
    }
    if (k.mark && bare && l.stuff !== 'cloth') this.mark(k, at, n, 0.8 + 0.25 * Math.min(2.4, power), l.car ?? l.who?.board ?? null);
    const p = this.p,
      few = this.busy > 2 ? 0.4 : 1,
      f = Math.sqrt(Math.min(2.2, Math.max(0.6, power))),
      sun = this.sunny(at, n),
      ground = n.y > 0.7,
      floor = ground ? at.y : this.floor(at.x + n.x * 0.25, at.y + 0.1, at.z + n.z * 0.25),
      lod = far > 90 ? 0.25 : 1;
    this.busy++;
    across(n);
    const ax = _r.x,
      ay = _r.y,
      az = _r.z,
      bx = _u.x,
      by = _u.y,
      bz = _u.z;
    /* back out of the hole: between the way it came and straight off the wall */ const out = _d
        .copy(dir)
        .addScaledVector(n, -2 * dir.dot(n))
        .multiplyScalar(0.35)
        .addScaledVector(n, 0.8)
        .normalize(),
      wide = k.wide * f,
      seen = 1 + Math.min(1, far / 90);
    const spray = (o: number, v: number, cone: number) => {
      const a = rnd(0, 6.283),
        r = cone * Math.sqrt(Math.random()),
        c = Math.cos(a) * r,
        s = Math.sin(a) * r;
      p[o + VX] = (out.x + ax * c + bx * s) * v;
      p[o + VY] = (out.y + ay * c + by * s) * v;
      p[o + VZ] = (out.z + az * c + bz * s) * v;
    };
    if (l.stuff === 'water') {
      for (let i = 0; i < 3; i++) {
        const o = this.born(STILL, SMALL, at.x, at.y, at.z, 0.45 + i * 0.14, 0.08 * f);
        p[o + F0] = p[o + F1] = 38 + (i & 1);
        p[o + S1] = rnd(0.2, 0.36) * f;
        p[o + GROW] = 10;
        p[o + AX + 1] = 1;
        p[o + LONG] = -1;
        p[o + A] = 0.75;
        p[o + OUT] = 1.1;
        this.dye(o, [0.42, 0.46, 0.48]);
        p[o + SUN] = sun;
      }
    }
    // a fast jet out of the hole, then the cloud that stays
    for (let i = 0, m = l.stuff === 'water' ? 0 : Math.max(1, Math.round(3 * k.much * few)); i < m; i++) {
      const o = this.puff(
        DUST,
        _q.copy(at).addScaledVector(n, 0.02),
        rnd(0.35, 0.6),
        0.07 * f,
        wide * rnd(0.34, 0.52) * seen,
        13,
        0.9 * Math.min(1, k.much),
        2 + pick(5),
        23,
      );
      spray(o, rnd(2.5, 5.5) * f, 0.22);
      p[o + DRAG] = 8;
      this.dye(o, k.dust, rnd(0.8, 1));
      p[o + SUN] = sun;
      this.meets(o, at, n, 0.05);
    }
    for (let i = 0, m = Math.max(1, Math.round(2.4 * k.much * few)); i < m; i++) {
      const o = this.puff(
        i & 1 ? DUST : WISP,
        _q.copy(at).addScaledVector(n, 0.05),
        rnd(1, 2.1) * (0.7 + 0.3 * k.much),
        0.09,
        wide * rnd(0.6, 1) * seen,
        5,
        (i & 1 ? 0.42 : 0.6) * Math.min(1, k.much),
        i & 1 ? 14 : pick(16),
        i & 1 ? 23.9 : 28,
      );
      spray(o, (i ? rnd(0.7, 1.7) : 0.35) * f, 0.6);
      p[o + DRAG] = 3;
      p[o + LIFT] = -0.12;
      this.dye(o, k.dust, rnd(0.9, 1.1));
      p[o + SUN] = sun;
      this.meets(o, at, n, 0.1);
    }
    if (far > 80) return;
    const chips = Math.round(k.chips * few * lod * rnd(0.7, 1.3));
    for (let i = 0; i < chips; i++) {
      /* the first few are crumbs that can be seen falling from across a street */ const crumb = i < 4 && k.long < 2 && !!k.mark && l.stuff !== 'glass',
        z = k.size * (crumb ? rnd(0.4, 0.65) * (1 + Math.min(1.6, far / 9)) : rnd(0.35, 1.25) ** 1.4),
        o = this.born(CHIP, SMALL, at.x + n.x * 0.02, at.y + n.y * 0.02, at.z + n.z * 0.02, rnd(1.6, 4), z);
      spray(o, rnd(1.2, 5.5) * f, ground ? 0.5 : 0.85);
      p[o + VY] += ground ? 1 : 0.6;
      p[o + F0] = p[o + F1] = l.stuff === 'water' ? 36 : 32 + pick(4);
      p[o + LIFT] = l.stuff === 'leaves' ? -2.2 : -9.8;
      p[o + DRAG] = l.stuff === 'leaves' ? 3 : 0.4;
      p[o + SPIN] = rnd(-22, 22);
      p[o + FLOOR] = floor + z * 0.4;
      p[o + LONG] = k.long > 2 ? z * k.long : 0;
      p[o + SUN] = sun;
      this.dye(
        o,
        l.stuff === 'body'
          ? k.dust
          : l.stuff === 'glass'
            ? [1, 1.05, 1.1]
            : l.stuff === 'leaves'
              ? [0.12, 0.2, 0.05]
              : l.stuff === 'water'
                ? [0.8, 0.85, 0.9]
                : k.hole,
        crumb ? rnd(0.5, 0.7) : rnd(0.8, 1.25),
      );
      if (l.stuff === 'water') p[o + LIFE] = 0.6;
    }
    for (let i = 0, m = Math.round(k.sparks * few * rnd(0.6, 1.4)); i < m; i++) {
      const o = this.born(HOT, SPARK, at.x + n.x * 0.01, at.y + n.y * 0.01, at.z + n.z * 0.01, rnd(0.12, 0.5), 0.0024);
      spray(o, rnd(3, 13), 0.9);
      p[o + LIFT] = -9.8;
      p[o + DRAG] = 2.4;
      p[o + FLOOR] = floor;
      this.dye(o, [10, 5.2, 1.9]);
    }
    if (k.sparks > 4) {
      const o = this.born(STILL, GLOW, at.x + n.x * 0.03, at.y + n.y * 0.03, at.z + n.z * 0.03, 0.05, 0.13);
      this.dye(o, [1, 0.7, 0.36]);
      p[o + A] = 0.8;
    }
  }
  /** The body of a car is not the box that the bullet met: looks for the sheet metal itself. False: went through a gap, or too many at once. */
  private skin(v: Vehicle, at: V3, n: V3, dir: V3) {
    if (this.carRays++ > 2) return false;
    ray.ray.origin.copy(at).addScaledVector(dir, -0.7);
    ray.ray.direction.copy(dir);
    ray.near = 0;
    ray.far = 2.2;
    ray.camera = this.g.camera;
    const h = ray.intersectObject(v.root, true).find((q) => q.face && (q.object as THREE.Mesh).isMesh && q.object.visible && q.object !== this.marks);
    if (!h) return true;
    at.copy(h.point);
    n.copy(h.face!.normal).transformDirection(h.object.matrixWorld);
    if (n.dot(dir) > 0) n.negate();
    return true;
  }

  // ---- marks ----
  /** The place of a square that lies flat at `at`. */
  private lay(at: V3, n: V3, size: number, turn: number) {
    across(n);
    const c = Math.cos(turn),
      s = Math.sin(turn);
    _q.copy(_r).multiplyScalar(c).addScaledVector(_u, s);
    _u.multiplyScalar(c).addScaledVector(_r, -s);
    M.makeBasis(_q.multiplyScalar(size), _u.multiplyScalar(size), _r.copy(n).multiplyScalar(size));
    M.setPosition(at.x + n.x * 0.004, at.y + n.y * 0.004, at.z + n.z * 0.004);
  }
  private set(i: number, u: number, v: number, w: number, c: RGB, dull: number, metal: number, deep: number, car: Rides | null) {
    this.marks.setMatrixAt(i, M);
    this.marks.instanceColor!.setXYZ(i, c[0], c[1], c[2]);
    this.cell.setXYZW(i, u, v, w, 1);
    this.how.setXYZW(i, dull, metal, deep, this.t);
    this.rides[i] = car;
    if (car) {
      car.root.updateWorldMatrix(true, false);
      this.on[i].v = car;
      this.on[i].m.copy(I.copy(car.root.matrixWorld).invert()).multiply(M);
    }
    this.dirty = true;
  }
  private mark(k: Kind, at: V3, n: V3, f: number, car: Rides | null) {
    if (holy(this.g, at)) return;
    const [first, many, size, dull, metal, deep] = k.mark!,
      q = first + pick(many),
      pane = first === 40,
      i = this.hole;
    this.hole = (i + 1) % HOLES;
    /* the oldest go softly */ for (let j = 1; j < 9; j++) {
      const o = (i + j) % HOLES;
      if (this.cell.getW(o) > j / 9) this.cell.setW(o, j / 9);
    }
    this.lay(at, n, size * f * rnd(0.8, 1.2) * 1.25, first === 18 ? rnd(-0.06, 0.06) : rnd(0, 6.283));
    const x = pane ? 0.875 : 0.25 + (q % 10) / 16,
      y = pane ? 0.75 + (q - 40) / 8 : 0.75 + ((q / 10) | 0) / 16;
    this.set(i, x, y, pane ? 0.125 : 0.0625, k.hole, dull, metal, deep, car);
  }
  /** Does the surface go on for `s` to every side? What stands out of it only hides the mark; where it falls back the mark would hang in the air. Below the floor `y` nobody sees where it ends. */
  private wide(at: V3, n: V3, s: number, y = -1e5) {
    across(n);
    const x = _r.clone(),
      z = _u.clone(),
      back = n.clone().negate(),
      q = V(),
      deep = 0.26 + 0.04 * s;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      q.copy(at)
        .addScaledVector(x, Math.cos(a) * s)
        .addScaledVector(z, Math.sin(a) * s)
        .addScaledVector(n, 0.2);
      q.y = Math.max(q.y, y + 0.05);
      if (this.g.physics.far(q.x, q.y, q.z, this.aimed(back), deep) < 0) return false;
    }
    return true;
  }
  /** A burn as wide as the place allows: smaller on something narrow or near an edge, none on a pole. */
  private scorch(at: V3, n: V3, sizes: number[], y?: number) {
    if (holy(this.g, at)) return;
    const size = sizes.find((k) => this.wide(at, n, k * 0.35, y));
    if (size) this.burn(at, n, size);
  }
  private burn(at: V3, n: V3, size: number) {
    const i = HOLES + this.burnt;
    this.burnt = (this.burnt + 1) % BURNS;
    this.lay(at, n, size, rnd(0, 6.283));
    this.set(i, 0, 0.75, 0.25, [0.16, 0.13, 0.1], 1, 0, 0.03, null);
  }

  // ---- cases ----
  /** An empty case out of the breech. */
  shell(at: V3, vel: V3, kind: Gun['kind']) {
    if (!this.ready || this.g.camera.position.distanceToSquared(at) > 900) return;
    const [l, w, c] = CASES[kind],
      vx = vel.x + rnd(-0.35, 0.35),
      vy = vel.y + rnd(-0.2, 0.5),
      vz = vel.z + rnd(-0.35, 0.35),
      v = Math.max(0.01, Math.hypot(vx, vz)),
      q = _q.copy(at);
    let far = this.open(q, vx / v, 0, vz / v, 6);
    if (far < 0.01) {
      /* the breech stands in a wall: it comes out on this side of it, or not at all */ q.x -= (vx / v) * 0.4;
      q.z -= (vz / v) * 0.4;
      far = this.open(q, vx / v, 0, vz / v, 6);
      if (far < 0.01) return;
    }
    const near = this.g.camera.position.distanceToSquared(q) < 225,
      /* at the wall it turns back the way it came, which is free */ hit = Math.max(0, far - 0.04);
    let under = this.floor(q.x, q.y, q.z);
    for (let i = 0, last = under; near && i < 3; i++, last = under) {
      /* where it comes down depends on how deep it falls, and the other way round */ const T =
          (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0, q.y - last))) / 9.8,
        way = (v * T <= hit ? v * T : hit - (v * T - hit) * BACK) / v;
      under = this.floor(q.x + vx * way, q.y, q.z + vz * way);
      if (Math.abs(under - last) < 0.05) break;
    }
    const o = this.born(SHELL, CASE, q.x, q.y, q.z, rnd(14, 22), w),
      p = this.p;
    p[o + VX] = vx;
    p[o + VY] = vy;
    p[o + VZ] = vz;
    if (far < 6) {
      p[o + NX] = -vx / v;
      p[o + NX + 2] = -vz / v;
      p[o + ND] = p[o + NX] * (q.x + (vx / v) * hit) + p[o + NX + 2] * (q.z + (vz / v) * hit);
    }
    p[o + LONG] = l;
    p[o + F0] = p[o + F1] = c;
    p[o + LIFT] = -9.8;
    p[o + TURN] = rnd(0, 6.283);
    p[o + SPIN] = rnd(14, 30) * (Math.random() < 0.5 ? -1 : 1);
    p[o + REST] = rnd(0, 6.283);
    p[o + FLOOR] = under + w;
    p[o + SUN] = this.sunny(q);
    this.dye(o, c === 2 ? [0.42, 0.05, 0.035] : [0.6, 0.37, 0.11]);
  }

  // ---- a grenade or a rocket ----
  burst(at: V3, radius: number) {
    if (!this.ready) return;
    const p = this.p,
      r = radius,
      up = _n.set(0, 1, 0),
      y = this.floor(at.x, at.y + 0.3, at.z, r),
      low = at.y - y < r * 0.35,
      sun = this.sunny(_c.set(at.x, at.y + 0.6, at.z));
    const foot = _c.set(at.x, y, at.z),
      far = this.g.camera.position.distanceTo(at),
      earth: RGB = [0.36, 0.25, 0.14],
      dust: RGB = [0.48, 0.38, 0.27];
    _q.copy(at);
    _q.y += 0.5;
    this.lit(_q, 48 * r, 0.42, r * 7);
    this.spot.copy(at);
    const glare = 0.45 + 0.55 * (this.g.engine.uniforms.gDay.value as number);
    if (low) {
      const w = this.g.world,
        d = 0.6;
      up.set(w.heightAt(at.x - d, at.z) - w.heightAt(at.x + d, at.z), 2 * d, w.heightAt(at.x, at.z - d) - w.heightAt(at.x, at.z + d)).normalize();
      if (up.y < 0.75 || Math.abs(w.heightAt(at.x, at.z) - y) > 0.2) up.set(0, 1, 0);
      this.scorch(foot.clone(), up.clone(), [r * 0.62, r * 0.36, r * 0.2]);
    }
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const h = this.g.physics.raycast(_q.copy(at).setY(at.y + 0.4), _d.set(x, 0, z), r * 0.3);
      if (!h || Math.abs(h.normal.y) > 0.3) continue;
      this.scorch(h.point, h.normal, [r * 0.42, r * 0.24, r * 0.13], y);
    }
    for (const [z, a, t] of [
      [0.62, 1, 0.07],
      [1.15, 0.3, 0.12],
    ]) {
      const o = this.born(STILL, GLOW, at.x, at.y + 0.3, at.z, t, r * z);
      this.dye(o, [2.4, 1.5, 0.75]);
      p[o + A] = a * glare;
    }
    for (let i = 0; i < 2; i++) {
      const o = this.born(STILL, STAR, at.x, at.y + 0.3, at.z, 0.06, r * rnd(0.4, 0.55));
      p[o + F0] = p[o + F1] = pick(4);
      p[o + HEAT] = 1.3;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + rnd(0, 0.8),
        d = i ? r * rnd(0.06, 0.16) : 0;
      _q.set(at.x + Math.cos(a) * d, at.y + r * rnd(0.04, 0.16), at.z + Math.sin(a) * d);
      const o = this.puff(FIRE + (i & 1), _q, rnd(0.75, 1.25), r * 0.13, r * rnd(0.26, 0.36), 7, 1, 0, 21);
      p[o + VX] = Math.cos(a) * r * 0.5;
      p[o + VZ] = Math.sin(a) * r * 0.5;
      p[o + VY] = r * rnd(0.25, 0.7);
      p[o + DRAG] = 3.5;
      p[o + LIFT] = 1.2;
      p[o + HEAT] = 1.15;
      p[o + SUN] = sun;
      p[o + OUT] = 2.2;
      this.dye(o, BLACK, 2);
      this.meets(o, foot, up, r * 0.08);
    }
    if (low)
      for (let i = 0; i < 15; i++) {
        /* earth thrown up in fingers */ const a = rnd(0, 6.283),
          lean = rnd(0.12, 0.7),
          v = r * rnd(0.9, 2.1),
          o = this.puff(DUST, _q.copy(foot).addScaledVector(up, 0.15), rnd(0.9, 1.7), r * 0.05, r * rnd(0.13, 0.22), 3.2, 1, 3 + pick(5), 19);
        p[o + OUT] = 1.8;
        p[o + VX] = Math.cos(a) * v * lean;
        p[o + VY] = v;
        p[o + VZ] = Math.sin(a) * v * lean;
        p[o + DRAG] = 2.4;
        p[o + LIFT] = -5.5;
        p[o + LONG] = 1.9;
        p[o + SUN] = sun;
        this.dye(o, earth, rnd(0.65, 1.1));
        this.meets(o, foot, up, r * 0.05);
      }
    for (let i = 0, m = low ? 16 : 5; i < m; i++) {
      /* the ring that runs out over the ground */ const a = (i / m) * 6.283 + rnd(-0.2, 0.2),
        v = r * rnd(1.1, 2),
        o = this.puff(
          i & 1 ? DUST : WISP,
          _q.copy(foot).addScaledVector(up, r * 0.05),
          rnd(2.2, 4),
          r * 0.08,
          r * rnd(0.24, 0.38),
          1.7,
          i & 1 ? 0.55 : 0.7,
          i & 1 ? 12 : pick(12),
          i & 1 ? 23.9 : 28,
        );
      p[o + VX] = Math.cos(a) * v;
      p[o + VY] = r * 0.1;
      p[o + VZ] = Math.sin(a) * v;
      p[o + DRAG] = 3;
      p[o + LIFT] = 0.12;
      p[o + SUN] = sun;
      this.dye(o, dust, rnd(0.8, 1.1));
      this.meets(o, foot, up, r * 0.09);
    }
    for (let i = 0; i < 9; i++) {
      /* black smoke that stands */ const o = this.puff(
        i % 3 ? FIRE + (i & 1) : WISP,
        _q.set(at.x + rnd(-0.12, 0.12) * r, at.y + r * (0.1 + i * 0.035), at.z + rnd(-0.12, 0.12) * r),
        rnd(4.5, 8),
        r * 0.16,
        r * rnd(0.36, 0.55),
        0.8,
        0.8,
        i % 3 ? 15 : pick(12),
        i % 3 ? 23.9 : 30,
      );
      p[o + AGE] = -rnd(0.25, 0.6);
      p[o + IN] = 0.5;
      p[o + VY] = rnd(0.6, 1.9);
      p[o + LIFT] = 0.22;
      p[o + DRAG] = 0.5;
      p[o + SUN] = sun;
      p[o + WIND] = 0.7;
      this.dye(o, BLACK, rnd(1.4, 3));
      this.meets(o, foot, up, r * 0.1);
    }
    if (far > 160) return;
    for (let i = 0; i < 46; i++) {
      const a = rnd(0, 6.283),
        v = rnd(4, 15),
        e = rnd(0.35, 1.4),
        z = rnd(0.012, 0.055) * (Math.random() < 0.15 ? 1.8 : 1),
        o = this.born(CHIP, SMALL, at.x, at.y + 0.1, at.z, rnd(3, 6), z);
      p[o + VX] = Math.cos(a) * Math.cos(e) * v;
      p[o + VY] = Math.sin(e) * v;
      p[o + VZ] = Math.sin(a) * Math.cos(e) * v;
      p[o + LIFT] = -9.8;
      p[o + DRAG] = 0.25;
      p[o + SPIN] = rnd(-15, 15);
      p[o + F0] = p[o + F1] = 32 + pick(4);
      p[o + FLOOR] = this.g.world.heightAt(at.x + p[o + VX] * 0.8, at.z + p[o + VZ] * 0.8) + z * 0.4;
      p[o + SUN] = sun;
      this.dye(o, earth, rnd(0.6, 1.3));
    }
    for (let i = 0; i < 38; i++) {
      const a = rnd(0, 6.283),
        v = rnd(6, 24),
        e = rnd(0, 1.45),
        o = this.born(HOT, SPARK, at.x, at.y + 0.1, at.z, rnd(0.2, 1), 0.005);
      p[o + VX] = Math.cos(a) * Math.cos(e) * v;
      p[o + VY] = Math.sin(e) * v;
      p[o + VZ] = Math.sin(a) * Math.cos(e) * v;
      p[o + LIFT] = -9.8;
      p[o + DRAG] = 1.6;
      p[o + FLOOR] = y;
      this.dye(o, [10, 4.6, 1.4]);
    }
  }

  // ---- every frame ----
  update(dt: number) {
    if (!this.ready) {
      void this.warm();
      return;
    }
    this.giveBack();
    this.t += dt;
    this.busy = 0;
    this.carRays = 0;
    const s = this.g.scene;
    if (this.air.parent !== s) s.add(this.air, this.marks);
    this.ride();
    this.smoke(dt);
    if (this.glare.t > 0 && !this.newGlare) this.glare.t -= dt;
    this.newGlare = false;
    if (!this.n) {
      this.air.visible = false;
      return;
    }
    this.move(dt);
    this.write();
  }
  private newGlare = false;
  /** Holes in cars go along with them. */
  private ride() {
    let moved = this.dirty;
    for (let i = 0; i < HOLES; i++) {
      const v = this.rides[i];
      if (!v) continue;
      if (!v.root.parent) {
        this.rides[i] = null;
        M.makeScale(0, 0, 0);
        this.marks.setMatrixAt(i, M);
        moved = true;
        continue;
      }
      if (Math.abs(v.speed) < 0.02 && !this.dirty) continue;
      v.root.updateWorldMatrix(true, false);
      M.multiplyMatrices(v.root.matrixWorld, this.on[i].m);
      this.marks.setMatrixAt(i, M);
      moved = true;
    }
    if (moved) this.marks.instanceMatrix.needsUpdate = true;
    if (this.dirty) {
      this.cell.needsUpdate = this.how.needsUpdate = this.marks.instanceColor!.needsUpdate = true;
      this.dirty = false;
    }
  }
  private move(dt: number) {
    const p = this.p,
      w = this.g.engine.uniforms.gWind.value as THREE.Vector2,
      c = this.g.camera.position;
    let n = 0;
    for (let k = 0; k < this.n; k++) {
      const i = this.live[k],
        o = i * W,
        mode = p[o + MODE],
        d = p[o + SEEN] ? dt : 0;
      /* whatever is new is drawn once where it began, however slow the pictures come; a flame goes along with its barrel at once */ if (mode === STILL) {
        p[o + X] += p[o + VX] * dt;
        p[o + Y] += p[o + VY] * dt;
        p[o + Z] += p[o + VZ] * dt;
      }
      p[o + SEEN] = 1;
      const age = (p[o + AGE] += d);
      if (age >= p[o + LIFE]) {
        this.free[this.left++] = i;
        continue;
      }
      this.live[n++] = i;
      if (age < 0) continue;
      if (mode !== STILL && !(p[o + REST] < 0)) {
        if (mode !== DASH) {
          const e = Math.exp(-p[o + DRAG] * d),
            W0 = p[o + WIND];
          p[o + VX] = w.x * W0 + (p[o + VX] - w.x * W0) * e;
          p[o + VZ] = w.y * W0 + (p[o + VZ] - w.y * W0) * e;
          p[o + VY] = p[o + VY] * e + p[o + LIFT] * d;
        }
        p[o + X] += p[o + VX] * d;
        p[o + Y] += p[o + VY] * d;
        p[o + Z] += p[o + VZ] * d;
        p[o + TURN] += p[o + SPIN] * d;
        if (mode === SHELL && p[o + X] * p[o + NX] + p[o + Z] * p[o + NX + 2] < p[o + ND]) {
          p[o + VX] *= -BACK;
          p[o + VZ] *= -BACK;
          p[o + X] += p[o + VX] * d;
          p[o + Z] += p[o + VZ] * d;
          p[o + ND] = -1e4;
        }
        if (mode === PUFF) p[o + SPIN] *= 1 - Math.min(1, d);
        if (mode !== PUFF && mode !== DASH && p[o + Y] < p[o + FLOOR] && p[o + VY] < 0) {
          p[o + Y] = p[o + FLOOR];
          const v = -p[o + VY],
            hop = mode === SHELL ? 0.38 : 0.28;
          /* it came in from the side of something: back out of it */ if (mode === SHELL)
            for (let j = 0; this.inside(p[o + X], p[o + Y] + 0.02, p[o + Z]); j++) {
              p[o + X] -= p[o + VX] / 60;
              p[o + Z] -= p[o + VZ] / 60;
              if (j < 30) continue;
              p[o + LIFE] = age;
              break;
            }
          p[o + VY] = v * hop;
          p[o + VX] *= 0.55;
          p[o + VZ] *= 0.55;
          p[o + SPIN] *= 0.6;
          if (v < 0.55) {
            p[o + VX] = p[o + VY] = p[o + VZ] = 0;
            if (mode === SHELL) p[o + REST] = -1 - (((p[o + REST] % 6.283) + 6.283) % 6.283);
            else p[o + REST] = -1;
          } else if (mode === SHELL) {
            /* the next hop may lead off a step or against one */ let t = p[o + VY] / 4.9;
            const to = -(p[o + VX] * p[o + NX] + p[o + VZ] * p[o + NX + 2]),
              gap = p[o + X] * p[o + NX] + p[o + Z] * p[o + NX + 2] - p[o + ND];
            if (to * t > gap) t = gap / to - (t - gap / to) * BACK;
            const y = this.floor(p[o + X] + p[o + VX] * t, p[o + Y] + 0.1, p[o + Z] + p[o + VZ] * t);
            if (y > p[o + Y] + 0.09) p[o + VX] = p[o + VZ] = 0;
            else p[o + FLOOR] = y + p[o + S0];
          }
        }
      }
      this.far[i] = (p[o + X] - c.x) ** 2 + (p[o + Y] - c.y) ** 2 + (p[o + Z] - c.z) ** 2;
    }
    this.n = n;
    /* the farthest first: nearly in order from the frame before */ const L = this.live,
      F = this.far;
    for (let k = 1; k < n; k++) {
      const i = L[k],
        f = F[i];
      let j = k - 1;
      while (j >= 0 && F[L[j]] < f) {
        L[j + 1] = L[j];
        j--;
      }
      L[j + 1] = i;
    }
  }
  /** Everything alive goes into the drawing. */
  private write() {
    const p = this.p,
      [P, Q, C, F, N] = this.at.map((a) => a.array as Float32Array);
    let m = 0;
    for (let k = 0; k < this.n; k++) {
      const o = this.live[k] * W,
        age = p[o + AGE],
        mode = p[o + MODE];
      if (age < 0) continue;
      const u = age / p[o + LIFE],
        j = m++ * 4,
        g = p[o + GROW];
      let size = g ? p[o + S1] + (p[o + S0] - p[o + S1]) * Math.exp(-age * g) : p[o + S0],
        a = p[o + A],
        ax = 0,
        ay = 0,
        az = 0,
        long = p[o + TURN];
      if (mode === PUFF) {
        a *= smooth(age / p[o + IN] + 0.3) * (1 - smooth(u)) ** (1 / p[o + OUT]);
        if (p[o + LONG]) {
          ax = p[o + VX];
          ay = p[o + VY];
          az = p[o + VZ];
          const v = Math.hypot(ax, ay, az);
          if (v < 0.4) ax = ay = az = 0;
          else long = size * (1 + (p[o + LONG] - 1) * Math.min(1, v / 5));
        }
      } else if (mode === HOT) {
        ax = p[o + VX];
        ay = p[o + VY];
        az = p[o + VZ];
        const v = Math.hypot(ax, ay, az);
        if (v < 0.3) {
          ax = 0;
          ay = 1;
        }
        long = Math.max(size, v * 0.011);
        a *= 1 - u * u;
      } else if (mode === CHIP) {
        if (u > 0.85) size *= (1 - u) / 0.15;
        if (p[o + LONG]) {
          const t = p[o + TURN];
          ax = Math.cos(t);
          ay = p[o + REST] < 0 ? 0.02 : Math.sin(t) * 0.8;
          az = Math.sin(t * 0.7 + o);
          long = p[o + LONG];
        }
      } else if (mode === SHELL) {
        const r = p[o + REST];
        if (r < 0) {
          ax = Math.cos(-r - 1);
          az = Math.sin(-r - 1);
        } else {
          const t = p[o + TURN];
          ax = Math.cos(r) * Math.cos(t);
          ay = Math.sin(t);
          az = Math.sin(r) * Math.cos(t);
        }
        long = p[o + LONG];
        if (u > 0.93) a = (1 - u) / 0.07;
      } else if (p[o + LONG]) {
        ax = p[o + AX];
        ay = p[o + AX + 1];
        az = p[o + AX + 2];
        long = p[o + LONG] < 0 ? size : p[o + LONG];
        if (p[o + LONG] < 0) a *= (1 - u) ** p[o + OUT];
      }
      const lift = mode === STILL && p[o + LONG] < 0 ? size * 0.9 : 0;
      P[j] = p[o + X];
      P[j + 1] = p[o + Y] + lift;
      P[j + 2] = p[o + Z];
      P[j + 3] = size;
      Q[j] = ax;
      Q[j + 1] = ay;
      Q[j + 2] = az;
      Q[j + 3] = long;
      C[j] = p[o + R];
      C[j + 1] = p[o + R + 1];
      C[j + 2] = p[o + R + 2];
      C[j + 3] = a;
      F[j] = p[o + SHEET] * 64 + p[o + F0] + (p[o + F1] - p[o + F0]) * (p[o + SHEET] < DUST ? u ** 0.62 : u);
      F[j + 1] = p[o + HEAT];
      F[j + 2] = p[o + SUN];
      F[j + 3] = p[o + SOFT];
      N[j] = p[o + NX];
      N[j + 1] = p[o + NX + 1];
      N[j + 2] = p[o + NX + 2];
      N[j + 3] = p[o + ND];
    }
    this.geo.instanceCount = m;
    this.air.visible = m > 0;
    for (const a of this.at) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, m * 4);
      a.needsUpdate = true;
    }
    const g = this.g,
      f = g.scene.fog as THREE.FogExp2 | null;
    if (f) {
      (this.U.fogC.value as THREE.Color).copy(f.color);
      this.U.fogD.value = f.density;
    }
    this.U.uPx.value = (2 * Math.tan((g.camera.fov * Math.PI) / 360)) / Math.max(1, g.engine.rows);
  }
  /** For tests: pieces in the air. */ get count() {
    return this.n;
  }
}

/** iP: place, half size. iQ: the way it lies and half its length, or nothing and its turn. iC: colour, strength. iF: row * 64 + frame, heat, sun, softness. iN: the plane it fades into. */
const VERT = /* glsl */ `attribute vec4 iP,iQ,iC,iF,iN; uniform float uPx; uniform vec3 lampAt,lampC,bulbAt,bulbC; varying vec2 vU; varying vec4 vT,vC,vF,vN; varying vec3 vW,vO,vL; varying float vM,vK;
vec4 cell(float s,float f){ if(s<2.5){ float i=s*24.+f; return vec4(mod(i,12.),floor(i/12.),1.,1.)/12.; } if(s<3.5) return vec4(mod(f,16.)/16.,.5+floor(f/16.)/16.,.0625,.0625); if(s<4.5) return vec4(mod(f,4.)/8.,.625+floor(f/4.)/16.,.125,.0625); if(s<5.5) return vec4(.5+f/8.,.625,.125,.125); return vec4(.25+mod(f,10.)/16.,.75+floor(f/10.)/16.,.0625,.0625); }
void main(){ vec2 q=position.xy*2.; vec3 c=iP.xyz,o; float s=floor(iF.x/64.),f=iF.x-s*64.,z=iP.w,al=iC.a; vec3 e=c-cameraPosition; float D=length(e); e/=max(D,.001);
  if(dot(iQ.xyz,iQ.xyz)>1e-6){ vec3 x=normalize(iQ.xyz),y=cross(x,e); float l=length(y); y/=max(l,.001); if(s>6.5&&s<7.5){ bool far=iQ.w>.5; float w=uPx*D*(far?1.2:.75); if(w>z){ al*=max(z/w,far?.75:.35); z=w; } } if(s>3.5&&s<4.5) al*=smoothstep(.1,.55,l); if(s>5.5&&s<6.5&&f>37.5) { o=x*q.y*iQ.w-y*q.x*z; } else o=x*q.x*iQ.w+y*q.y*z; }
  else { float a=cos(iQ.w),b=sin(iQ.w); vec2 r=mat2(a,b,-b,a)*q; vec3 R=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),U=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); if(s>5.5&&s<6.5) z=max(z,uPx*D*.6); o=(R*r.x+U*r.y)*z; }
  if(s<3.5) al*=smoothstep(z*.25,z*1.2+.15,D)*mix(smoothstep(z*.7,z*2.,D),1.,smoothstep(.6,1.3,D)); /* not in the eye; within reach never more than a quarter of the picture */ vW=c+o; vO=o/max(z,.001); vU=q; vC=vec4(iC.rgb,al); vF=iF; vN=iN; vK=s; vec2 u=vec2(q.x*.5+.5,.5-q.y*.5); float k=floor(f+.001); vec4 A=cell(s,k),B=cell(s,min(k+1.,s<2.5?23.:s<3.5?31.:k)); vT=vec4(A.xy+u*A.zw,B.xy+u*B.zw); vM=f-k;
  vec3 h=lampAt-c; vL=lampC*.3183/(.12+dot(h,h)); h=bulbAt-c; vL+=bulbC*.3183/(.3+dot(h,h)); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FRAG = /* glsl */ `uniform sampler2D sheet; uniform vec3 sun,amb,gSunDir,fogC; uniform float fogD; varying vec2 vU; varying vec4 vT,vC,vF,vN; varying vec3 vW,vO,vL; varying float vM,vK;
vec3 hot(float h){ return h*h*vec3(15.,15.*mix(.2,.74,h),15.*mix(.015,.42,h*h)); }
void main(){ vec3 e=vW-cameraPosition; float D=length(e); e/=D; float s=vK; vec3 c; float a=vC.a;
  if(s>8.5){ float r=dot(vU,vU); if(r>1.) discard; float g=1.-sqrt(r); gl_FragColor=vec4(vC.rgb*a*(g*g*g*1.4+pow(g,7.)*5.),0.); return; }
  if(s>7.5){ float k=vF.x-512.; float w=k<.5?(vU.x>.72?.66:vU.x>.5?mix(1.,.66,(vU.x-.5)/.22):1.):1.; if(abs(vU.y)>w) discard; vec3 n=normalize(normalize(vO)*abs(vU.y)/w-e*sqrt(max(0.,1.-vU.y*vU.y/(w*w)))); c=k>1.5&&vU.x<-.45?vec3(.75,.52,.2):vC.rgb; if(vU.x<-.86&&vU.x>-.93) c*=.3; float l=max(dot(n,gSunDir),0.)*vF.z; vec3 h=normalize(gSunDir-e); float g=pow(max(dot(n,h),0.),40.)*vF.z; c=c*(sun*.3183*l+amb*(.6+.4*n.y)+vL)+(k>1.5?.05:.5)*c*(sun*g*1.6+amb*.8*smoothstep(.1,.9,n.y)); gl_FragColor=vec4(c*a,a); return; }
  if(s>6.5){ float x=vU.x,g=exp(-vU.y*vU.y*4.)*(1.-x*x)*smoothstep(-1.1,.8,x); gl_FragColor=vec4(vC.rgb*a*g,0.); return; }
  vec2 dx=max(abs(dFdx(vT.xy)),abs(dFdy(vT.xy)))*2048.; float l=clamp(log2(max(max(dx.x,dx.y),1e-4)),0.,3.); vec4 t=textureLod(sheet,vT.xy,l); if(s<3.5) t=mix(t,textureLod(sheet,vT.zw,l),vM); if(s<2.5) t.a*=1.-smoothstep(.72,1.,length(vU)); if(s>4.5&&s<5.5) t.a*=1.-smoothstep(.4,1.,length(vU));
  if(s>1.5&&s<2.5) { float k=.4*(1.-min(1.,a*1.3)); t.a=max(0.,t.a-k)/(1.-k); } /* dust comes apart, it does not only pale */ a*=t.a;
  if(s>3.5&&s<5.5){ gl_FragColor=vec4(hot(clamp(t.g,0.,1.)*min(1.1,vF.y))*a,0.); return; }
  if(vN.w>-9000.) a*=smoothstep(0.,vF.w,dot(vW,vN.xyz)-vN.w); if(a<.004) discard; float r2=min(1.,dot(vO,vO)); vec3 n=normalize(vO*.9-e*sqrt(1.-r2*.8)); float d=dot(n,gSunDir)*.5+.5, back=pow(max(dot(e,gSunDir),0.),5.);
  if(s>5.5){ c=vC.rgb*t.r*1.5*(sun*.3183*vF.z*(.25+.85*d)+amb*.9+vL); } else c=vC.rgb*(sun*.3183*vF.z*(d*d*mix(.35,1.35,t.r)+.75*back*(1.-.6*a))+amb*mix(.5,1.,t.r)*(.8+.3*n.y)+sun*vF.z*vec3(.075,.054,.033)*t.r+vL*(.4+.8*t.r));
  c=mix(c,fogC,1.-exp(-fogD*D)); gl_FragColor=vec4((c+hot(t.g)*vF.y)*a,a); }`;

/** Holes: a wall with a height of its own. cell: corner and width in the sheet, strength. how: dull, metal, depth. */
function marksMat(sheet: THREE.Texture | null) {
  const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false });
  m.name = 'fx_marks';
  m.onBeforeCompile = (s) => {
    s.uniforms.sheet = { value: sheet };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 cell,how; varying vec2 vQ; varying vec4 vCell; varying vec3 vHow,vTx,vTy;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vQ=uv; vCell=cell; vHow=how.xyz; vTx=normalize((modelViewMatrix*(instanceMatrix*vec4(1.,0.,0.,0.))).xyz); vTy=normalize((modelViewMatrix*(instanceMatrix*vec4(0.,1.,0.,0.))).xyz);
      { vec4 near=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.05/max(-mvPosition.z,.1),.2)),1.); gl_Position.z=near.z/near.w*gl_Position.w; } /* a wall is seldom exactly where its box is */`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D sheet; varying vec2 vQ; varying vec4 vCell; varying vec3 vHow,vTx,vTy;
      vec4 pic(vec2 p,vec2 x,vec2 y){ p=clamp(p,.01,.99); return textureGrad(sheet,vCell.xy+vec2(p.x,1.-p.y)*vCell.z,vec2(x.x,-x.y)*vCell.z,vec2(y.x,-y.y)*vCell.z); }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 gx=dFdx(vQ),gy=dFdy(vQ),mp=vQ; { vec3 v=normalize(vViewPosition),n=normalize(vNormal); vec2 k=vec2(dot(v,vTx),dot(v,vTy))/max(dot(v,n),.3); for(int i=0;i<3;i++) mp=mix(mp,vQ+k*(pic(mp,gx,gy).g-.5)*vHow.z,.75); } vec4 mt=pic(mp,gx,gy); if(mt.a*vCell.w<.01) discard; diffuseColor=vec4(diffuseColor.rgb*mt.r*1.45,mt.a*vCell.w);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vHow.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vHow.y*smoothstep(.1,.4,mt.r);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n { float w=.012; vec2 g=vec2(pic(mp+vec2(w,0.),gx,gy).g-pic(mp-vec2(w,0.),gx,gy).g,pic(mp+vec2(0.,w),gx,gy).g-pic(mp-vec2(0.,w),gx,gy).g)*vHow.z*26.; normal=normalize(normal-vTx*g.x-vTy*g.y); }`,
      );
  };
  m.customProgramCacheKey = () => 'fx_marks';
  return m;
}
