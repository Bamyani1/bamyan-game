/** Loose things that keep every place alive: leaves and poplar fluff on the wind, leaves on the channels, scraps of paper in the street, butterflies, dancing midges, kites over the roofs. One mesh and one material for all of them, moved on the graphics chip; nothing is drawn while there is none. */
import { PINE } from './treekinds';
import * as THREE from 'three';
import type { Game, System } from '../core/types';
import { light } from './air';
/** Places in the one mesh: falling leaves, scraps, leaves on water, butterflies, midges, kites (with their strings). */
const FALL = 640,
  SCRAP = 8,
  SWIM = 60,
  FLY = 7,
  MIDGE = 180,
  KITE = 7,
  LIE = 1500;
const AT = { fall: 0, scrap: FALL, swim: FALL + SCRAP, fly: FALL + SCRAP + SWIM, midge: FALL + SCRAP + SWIM + FLY, kite: FALL + SCRAP + SWIM + FLY + MIDGE },
  LIES = AT.kite + KITE * 2,
  MAX = LIES + LIE;
const K = { leaf: 0, fluff: 1, scrap: 2, swim: 3, fly: 4, midge: 5, kite: 6, string: 7, bed: 8 };
type RGB = [number, number, number];
/** Poplar, willow and fruit leaves on the ground in autumn, and the odd green one a gust tears off in summer. */
const YELLOW: RGB[] = [
    [0.62, 0.42, 0.05],
    [0.5, 0.3, 0.04],
    [0.66, 0.5, 0.1],
    [0.36, 0.2, 0.05],
  ],
  PETAL: RGB[] = [
    [0.86, 0.62, 0.68],
    [0.88, 0.8, 0.8],
    [0.9, 0.74, 0.78],
  ],
  BUFF: RGB[] = [
    [0.6, 0.46, 0.2],
    [0.5, 0.38, 0.2],
    [0.66, 0.52, 0.16],
    [0.4, 0.27, 0.12],
  ],
  GREEN: RGB[] = [
    [0.16, 0.24, 0.05],
    [0.24, 0.28, 0.06],
    [0.42, 0.36, 0.08],
  ];
/** Whites, clouded yellows, tortoiseshells and blues: the families known from the mountains of Afghanistan (docs/credits). Wing, then its edge. */
const WINGS: [RGB, RGB][] = [
  [
    [0.8, 0.8, 0.72],
    [0.2, 0.2, 0.19],
  ],
  [
    [0.8, 0.8, 0.72],
    [0.75, 0.75, 0.66],
  ],
  [
    [0.78, 0.52, 0.06],
    [0.06, 0.05, 0.04],
  ],
  [
    [0.6, 0.17, 0.03],
    [0.05, 0.04, 0.05],
  ],
  [
    [0.2, 0.3, 0.62],
    [0.6, 0.62, 0.66],
  ],
];
const PAPER: [RGB, RGB][] = [
  [
    [0.62, 0.05, 0.05],
    [0.8, 0.76, 0.62],
  ],
  [
    [0.05, 0.3, 0.42],
    [0.8, 0.5, 0.06],
  ],
  [
    [0.78, 0.74, 0.62],
    [0.55, 0.06, 0.1],
  ],
  [
    [0.08, 0.28, 0.12],
    [0.8, 0.72, 0.2],
  ],
  [
    [0.5, 0.12, 0.4],
    [0.8, 0.78, 0.7],
  ],
  [
    [0.8, 0.42, 0.04],
    [0.06, 0.12, 0.35],
  ],
];
const pick = <T>(l: readonly T[]) => l[(Math.random() * l.length) | 0],
  rnd = (a: number, b: number) => a + Math.random() * (b - a),
  mod = (a: number) => a - Math.floor(a);
export interface Flow {
  /** x, y, z of the water, downstream */ p: number[];
  w: number;
  /** an irrigation channel from the map */ jui: boolean;
  /** water only painted on the ground: a leaf lies on the ground itself */ flat?: boolean;
}
interface Swimmer {
  f: Flow;
  k: number;
  u: number;
  side: number;
  seed: number;
  size: number;
  age: number;
  c: RGB;
  /** caught at the bank */ held: boolean;
}
interface Flyer {
  x: number;
  z: number;
  y: number;
  hx: number;
  hz: number;
  seed: number;
  left: number;
  k: number;
}

class Loose implements System {
  name = 'loose';
  private a!: THREE.InstancedBufferAttribute;
  private b!: THREE.InstancedBufferAttribute;
  private c!: THREE.InstancedBufferAttribute;
  private d!: THREE.InstancedBufferAttribute;
  private mesh!: THREE.Mesh;
  private U!: Record<string, THREE.IUniform>;
  private cells = new Map<number, number[]>();
  private wet = new Map<number, [Flow, number][]>();
  private homes: { x: number; y: number; z: number; s: number }[] = [];
  private known = 0;
  private li = 0;
  private lies = 0;
  private fi = 0;
  private si = 0;
  private due = 0;
  private sdue = 6;
  private ends = 0;
  private swim: Swimmer[] = [];
  private fly: Flyer[] = [];
  private look = 0;
  private kites = 0;
  private kt = 0;
  private aloft: { x: number; y: number; z: number; s: number; len: number }[] = [];
  private dance: [number, number, number][] = [];
  private dt = 0;
  private st = 0;
  private dir = new THREE.Vector3();
  constructor(private g: Game) {
    g.world.stirring = [];
  }
  init() {
    const e = this.g.engine.uniforms,
      q = new THREE.PlaneGeometry(1, 1, 2, 8),
      geo = new THREE.InstancedBufferGeometry();
    geo.index = q.index;
    geo.setAttribute('position', q.attributes.position);
    const at = () => new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.a = at();
    this.b = at();
    this.c = at();
    this.d = at();
    this.a.array.fill(-1e4);
    for (const [n, x] of [
      ['a', this.a],
      ['b', this.b],
      ['c', this.c],
      ['d', this.d],
    ] as const)
      geo.setAttribute(n, x);
    geo.instanceCount = MAX;
    this.U = {
      gTime: e.gTime,
      gWind: e.gWind,
      gSunDir: e.gSunDir,
      sun: light.sun,
      amb: light.amb,
      fogC: { value: new THREE.Color() },
      fogD: { value: 0 },
      uPx: { value: 0.001 },
    };
    const mat = new THREE.ShaderMaterial({
      name: 'loose',
      uniforms: this.U,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'loose';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    /* before the water, so that a leaf on it covers it */ this.mesh.matrixAutoUpdate = false;
    this.g.scene.add(this.mesh);
  }
  private key(x: number, z: number) {
    return Math.floor((x + 4096) / 32) * 1024 + Math.floor((z + 4096) / 32);
  }
  /** Trees, water and houses by 32 m square; made on the first quiet frame, once the others have built theirs. */
  private learn() {
    const w = this.g.world,
      T = w.trees;
    for (let i = 0; i < T.length; i += 6)
      if (T[i + 1] > -400) {
        const k = this.key(T[i], T[i + 2]);
        let l = this.cells.get(k);
        if (!l) this.cells.set(k, (l = []));
        l.push(i);
      }
    for (const b of w.buildings)
      if (b.k !== 'mosque' && b.s < 0.03 && b.h < 7) {
        let x = 0,
          z = 0;
        const n = b.p.length / 2;
        for (let i = 0; i < n; i++) {
          x += b.p[i * 2] / n;
          z += b.p[i * 2 + 1] / n;
        }
        this.homes.push({ x, y: b.y + b.h, z, s: b.s / 0.03 });
      }
  }
  private flows() {
    const F = this.g.world.flows;
    for (; this.known < F.length; this.known++) {
      const f = F[this.known];
      for (let i = 0; i + 3 < f.p.length; i += 3) {
        const k = this.key(f.p[i], f.p[i + 2]);
        let l = this.wet.get(k);
        if (!l) this.wet.set(k, (l = []));
        l.push([f, i / 3]);
      }
    }
  }
  private put(i: number, a: number[], b: number[], c: RGB, kind: number, d: number[]) {
    this.a.setXYZW(i, a[0], a[1], a[2], a[3]);
    this.b.setXYZW(i, b[0], b[1], b[2], b[3]);
    this.c.setXYZW(i, c[0], c[1], c[2], kind);
    this.d.setXYZW(i, d[0], d[1], d[2], d[3] ?? 0);
  }
  private off(i: number) {
    if (this.a.getY(i) > -9000) {
      this.a.setXYZW(i, 0, -1e4, 0, -1e4);
      return true;
    }
    return false;
  }

  /** A leaf or a tuft of fluff leaves a crown near the camera. Where it comes down is known at once, so it costs nothing on its way. */
  private drop(now: number, fluff: boolean, bare: boolean, petal = false) {
    const g = this.g,
      w = g.world,
      P = g.camera.position,
      T = w.trees,
      r = 3 + 42 * Math.random() ** 1.7,
      t = Math.atan2(this.dir.x, this.dir.z) + (Math.random() - 0.5) * (Math.random() < 0.75 ? 1.7 : 6.28),
      l = this.cells.get(this.key(P.x + Math.sin(t) * r, P.z + Math.cos(t) * r));
    if (!l) return;
    const i = pick(l),
      kind = T[i + 3];
    if (Math.hypot(T[i] - P.x, T[i + 2] - P.z) > 60 || (fluff && kind !== 0) || (petal && kind !== 2 && kind !== 3) || kind === PINE) return;
    const s = T[i + 4],
      H = (kind === 0 ? 13 : kind === 1 ? 8 : 4) * s,
      R = (kind === 0 ? 1.3 : kind === 1 ? 2.8 : 1.7) * s,
      q = Math.random() * 6.283,
      x = T[i] + Math.cos(q) * R * Math.random(),
      z = T[i + 2] + Math.sin(q) * R * Math.random(),
      y = T[i + 1] + H * rnd(0.35, 0.92);
    const v = g.engine.uniforms.gWind.value as THREE.Vector2,
      f = fluff ? rnd(0.16, 0.3) : petal ? rnd(0.4, 0.7) : rnd(0.7, 1.15),
      k = fluff ? 1.1 : rnd(0.9, 1.6),
      wx = v.x * k + rnd(-0.15, 0.15),
      wz = v.y * k + rnd(-0.15, 0.15);
    let gy = w.heightAt(x, z);
    for (let n = 0; n < 2; n++) {
      const F = (y - gy) / f;
      gy = w.heightAt(x + wx * F, z + wz * F);
    }
    const F = Math.max(0.5, (y - gy) / f),
      X = x + wx * F,
      Z = z + wz * F,
      far = Math.hypot(X - P.x, Z - P.z);
    if (far < 40) gy = g.physics.groundY(X, gy + 6, Z, 8) ?? gy;
    if (y - gy < 0.6) return;
    const life = (y - gy) / f + (fluff ? 2 : rnd(5, 22)),
      n = AT.fall + this.fi;
    this.fi = (this.fi + 1) % FALL;
    this.put(
      n,
      [x, y, z, now],
      [Math.random() * 9, fluff ? rnd(0.014, 0.026) : petal ? rnd(0.016, 0.024) : kind === 1 ? 0.045 : rnd(0.05, 0.075), gy, life],
      fluff ? [0.75, 0.74, 0.7] : petal ? pick(PETAL) : pick(bare ? YELLOW : GREEN),
      fluff ? K.fluff : K.leaf,
      [wx, wz, f, kind === 1 ? 0.35 : 1],
    );
    this.ends = Math.max(this.ends, now + life);
    this.st |= 1;
  }
  /** Leaves that lie under the trees round the camera, a patch of them in one piece: as many as have come down by then, none under snow. A few places are looked at each frame. */
  private litter(want: number) {
    const g = this.g,
      w = g.world,
      P = g.camera.position;
    if (!want && !this.lies) return;
    for (let j = 0; j < 40; j++) {
      const i = (this.li = (this.li + 1) % LIE),
        n = LIES + i,
        there = this.a.getY(n) > -9000;
      if (there && i < want && Math.hypot(this.a.getX(n) - P.x, this.a.getZ(n) - P.z) < 31) continue;
      if (there) {
        this.off(n);
        this.lies--;
        this.st |= 1;
      }
      if (i >= want) continue;
      const a = Math.random() * 6.283,
        r = 30 * Math.sqrt(Math.random()),
        l = this.cells.get(this.key(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r));
      if (!l) continue;
      const t = pick(l),
        T = w.trees,
        q = Math.random() * 6.283,
        R = (T[t + 3] === 0 ? 2.6 : T[t + 3] === 1 ? 4.2 : 2.6) * T[t + 4] * (0.25 + Math.random() + 0.6 * Math.random() ** 3),
        x = T[t] + Math.cos(q) * R,
        z = T[t + 2] + Math.sin(q) * R;
      if (Math.hypot(x - P.x, z - P.z) > 30 || w.wetAt(x, z) > 0.8) continue;
      const h = w.heightAt(x, z),
        y = g.physics.groundY(x, h + 3, z, 5) ?? h;
      if (Math.abs(y - h) > 0.35) continue;
      this.put(
        n,
        [x, y + 0.03, z, w.heightAt(x + 0.5, z) - w.heightAt(x - 0.5, z)],
        [Math.random() * 9, rnd(0.9, 1.5), w.heightAt(x, z + 0.5) - w.heightAt(x, z - 0.5), 0],
        pick(BUFF),
        K.bed,
        pick(YELLOW),
      );
      this.lies++;
      this.st |= 1;
    }
  }
  /** A scrap of paper or a thin bag runs down the street before a gust. */
  private blow(now: number) {
    const g = this.g,
      w = g.world,
      P = g.camera.position,
      v = g.engine.uniforms.gWind.value as THREE.Vector2,
      a = Math.atan2(this.dir.x, this.dir.z) + rnd(-0.7, 0.7),
      r = rnd(6, 24),
      x = P.x + Math.sin(a) * r - v.x * 2,
      z = P.z + Math.cos(a) * r - v.y * 2,
      life = rnd(4, 8),
      k = rnd(0.7, 1.1);
    if (w.urbanAt(x, z) < 0.35) return;
    const X = x + v.x * k * life,
      Z = z + v.y * k * life,
      y0 = w.heightAt(x, z),
      y1 = w.heightAt(X, Z),
      m = w.heightAt((x + X) / 2, (z + Z) / 2);
    if (Math.abs((y0 + y1) / 2 - m) > 0.06) return;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6,
        px = x + (X - x) * u,
        pz = z + (Z - z) * u,
        h = y0 + (y1 - y0) * u;
      if (Math.abs((g.physics.groundY(px, h + 5, pz, 7) ?? h) - h) > 0.25) return;
    }
    const n = AT.scrap + this.si;
    this.si = (this.si + 1) % SCRAP;
    this.put(
      n,
      [x, y0 + 0.04, z, now],
      [Math.random() * 9, rnd(0.07, 0.16), y1 + 0.04, life],
      pick([
        [0.44, 0.41, 0.35],
        [0.4, 0.35, 0.25],
        [0.42, 0.42, 0.42],
        [0.24, 0.31, 0.38],
      ] as RGB[]),
      K.scrap,
      [v.x * k, v.y * k, 1, 1],
    );
    this.ends = Math.max(this.ends, now + life);
    this.st |= 1;
  }
  /** Leaves that float down the channels: more in autumn, and none under ice. */
  private float(dt: number, want: number, yellow: boolean) {
    const P = this.g.camera.position;
    if (this.swim.length < want && Math.random() < dt * 20) {
      const a = Math.random() * 6.283,
        r = 1 + 32 * Math.random() ** 1.8,
        l = this.wet.get(this.key(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r));
      if (l) {
        const [f, k] = pick(l);
        if (Math.hypot(f.p[k * 3] - P.x, f.p[k * 3 + 2] - P.z) < 40)
          this.swim.push({
            f,
            k,
            u: Math.random(),
            ...(Math.random() < 0.35
              ? { side: (Math.random() < 0.5 ? -1 : 1) * f.w * rnd(0.36, 0.44), held: true }
              : { side: rnd(-1, 1) * Math.min(f.w * 0.3, 1.6), held: false }),
            seed: Math.random() * 6.28,
            size: rnd(0.05, 0.08),
            age: 0,
            c: pick(yellow ? YELLOW : GREEN),
          });
      }
    }
    for (let i = this.swim.length - 1; i >= 0; i--) {
      const s = this.swim[i],
        p = s.f.p,
        o = s.k * 3;
      s.age += dt;
      const dx = p[o + 3] - p[o],
        dz = p[o + 5] - p[o + 2],
        L = Math.hypot(dx, dz) || 1,
        v =
          (s.held ? 0 : 1) *
          (s.f.w > 2 ? 0.85 : 0.5) *
          (1 - (0.35 * Math.abs(s.side)) / Math.max(0.3, s.f.w / 2)) *
          (1 + 0.25 * Math.sin(s.age * 0.9 + s.seed));
      s.u += (v * dt) / L;
      const x = p[o] + dx * s.u,
        z = p[o + 2] + dz * s.u,
        sd = s.side + 0.05 * Math.sin(s.age * 0.6 + s.seed);
      if (s.u >= 1) {
        s.u = 0;
        s.k++;
      }
      if ((s.k + 1) * 3 + 2 >= p.length || Math.hypot(x - P.x, z - P.z) > 48 || i >= want + 3) {
        this.swim.splice(i, 1);
        continue;
      }
      const end = Math.min(1, s.age, (p.length / 3 - 1 - s.k - s.u) * 2);
      this.put(
        AT.swim + i,
        [
          x - (dz / L) * sd,
          (s.f.flat ? this.g.world.heightAt(x, z) + 0.01 : p[o + 1] + (p[o + 4] - p[o + 1]) * s.u) + 0.012,
          z + (dx / L) * sd,
          s.seed + Math.sin(s.age * 0.35 + s.seed) * (s.held ? 0.2 : 2),
        ],
        [s.seed, s.size * Math.max(0, end), 0, 0],
        s.c,
        K.swim,
        [0, 0, 0, 1],
      );
    }
    for (let i = this.swim.length; i < SWIM; i++) if (this.off(AT.swim + i)) this.st |= 1;
    if (this.swim.length) this.st |= 1;
  }
  /** Butterflies over clover, potatoes in flower and meadows. They keep away from whoever walks up to them. */
  private flutter(dt: number, want: number) {
    const g = this.g,
      w = g.world,
      P = g.camera.position,
      M = g.player?.position ?? P;
    if (this.fly.length < want && (this.look -= dt) < 0) {
      this.look = 0.7;
      const a = Math.random() * 6.283,
        r = rnd(5, 17),
        x = P.x + Math.sin(a) * r,
        z = P.z + Math.cos(a) * r,
        c = w.fieldAt(x, z) > 0.5 ? w.cropAt(x, z) : 0;
      if ((c === 1 || c === 3 || c === 5 || (c === 0 && w.wetAt(x, z) > 0.05)) && w.wetAt(x, z) < 0.9 && w.roadAt(x, z) < 0.2)
        this.fly.push({ x, z, y: w.heightAt(x, z), hx: x, hz: z, seed: Math.random() * 40, left: rnd(25, 80), k: (Math.random() * WINGS.length) | 0 });
    }
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i],
        d = Math.hypot(f.x - M.x, f.z - M.z);
      if ((f.left -= dt) < 0 || Math.hypot(f.x - P.x, f.z - P.z) > 32 || want === 0) {
        this.fly.splice(i, 1);
        continue;
      }
      if (d < 2.4) {
        f.hx = f.x + ((f.x - M.x) / (d || 1)) * 4;
        f.hz = f.z + ((f.z - M.z) / (d || 1)) * 4;
      } else if (Math.random() < dt * 0.15) {
        f.hx = f.x + rnd(-5, 5);
        f.hz = f.z + rnd(-5, 5);
      }
      const dx = f.hx - f.x,
        dz = f.hz - f.z,
        l = Math.hypot(dx, dz),
        v = Math.min(l, (d < 3 ? 2.2 : 0.8) * dt);
      if (l > 0.01) {
        f.x += (dx / l) * v;
        f.z += (dz / l) * v;
      }
      f.y += (w.heightAt(f.x, f.z) + (w.fieldAt(f.x, f.z) > 0.5 ? 0.28 : 0) /* above the crop */ - f.y) * Math.min(1, dt * 4);
      const [A, B] = WINGS[f.k];
      this.put(AT.fly + i, [f.x, f.y, f.z, f.seed], [0, f.k === 4 ? 0.042 : 0.068, 0, 0], A, K.fly, [...B, Math.min(1, f.left)]);
    }
    for (let i = this.fly.length; i < FLY; i++) if (this.off(AT.fly + i)) this.st |= 1;
    if (this.fly.length) this.st |= 1;
  }
  /** Midges that dance over the channels in the last sun. */
  private midges(on: boolean) {
    const P = this.g.camera.position;
    if (!on) {
      if (this.dance.length) {
        this.dance = [];
        for (let i = 0; i < MIDGE; i++) this.off(AT.midge + i);
        this.st |= 1;
      }
      return;
    }
    if (this.dance.length === 3 && this.dance.every(([x, , z]) => Math.hypot(x - P.x, z - P.z) < 45)) return;
    const got: [number, number, number][] = this.dance.filter(([x, , z]) => Math.hypot(x - P.x, z - P.z) < 45);
    for (let i = 0; i < 24 && got.length < 3; i++) {
      const a = Math.random() * 6.283,
        r = rnd(4, 26),
        l = this.wet.get(this.key(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r));
      if (!l) continue;
      const [f, k] = pick(l),
        x = f.p[k * 3],
        y = f.p[k * 3 + 1] + 1.9,
        z = f.p[k * 3 + 2];
      if (Math.hypot(x - P.x, z - P.z) < 30 && got.every((q) => Math.hypot(q[0] - x, q[2] - z) > 5)) got.push([x, y, z]);
    }
    this.dance = got;
    const n = MIDGE / 3;
    for (let i = 0; i < MIDGE; i++) {
      const q = got[(i / n) | 0];
      if (q) this.put(AT.midge + i, [q[0], q[1], q[2], mod(q[0] * 7.13 + i * 0.6180339) * 60], [0, 0.008, 0, 0], [0.5, 0.41, 0.25], K.midge, [0, 0, 0, 0]);
      else this.off(AT.midge + i);
    }
    this.st |= 1;
  }
  /** Kites in the afternoon wind, held by somebody on a roof: the end of the string is behind the edge of it. The same houses every day, more of them the better it blows. */
  private raise(dt: number, how: number) {
    const was = this.kites;
    this.kites += Math.max(-dt * 0.12, Math.min(dt * 0.08, how - this.kites));
    if (how <= 0 && this.kites < 0.01) {
      this.kites = 0;
      if (was) {
        this.aloft = [];
        for (let i = 0; i < KITE * 2; i++) this.off(AT.kite + i);
        this.st |= 1;
      }
      return;
    }
    if ((this.kt -= dt) > 0 && Math.abs(was - this.kites) < 1e-4) return;
    const P = this.g.camera.position;
    if (this.kt <= 0) {
      this.kt = 3;
      const l = this.homes
        .map((h) => ({ h, d: Math.hypot(h.x - P.x, h.z - P.z) }))
        .filter(
          (q) =>
            (this.aloft.some((k) => k.s === q.h.s && k.x === q.h.x)
              ? q.d < 1300
              : q.d > 90 && q.d < 1100) /* a kite that flies does not vanish when somebody comes near */ && mod(q.h.s * 37.7) < 0.35 + 0.65 * how,
        )
        .sort((a, b) => a.d - b.d)
        .slice(0, KITE);
      /* one stays in its place in the mesh as long as it is near */ this.aloft = l.map(({ h }) => ({ ...h, len: 45 + 60 * mod(h.s * 91.3) }));
    }
    for (let i = 0; i < KITE; i++) {
      const k = this.aloft[i];
      if (!k) {
        this.off(AT.kite + i * 2);
        this.off(AT.kite + i * 2 + 1);
        continue;
      }
      const [A, B] = PAPER[((k.s * 997) | 0) % PAPER.length],
        up = Math.min(1, this.kites / Math.max(0.05, 0.25 + 0.5 * mod(k.s * 17.3)));
      for (const q of [0, 1])
        this.put(AT.kite + i * 2 + q, [k.x, k.y + 1.1, k.z, k.s * 80], [k.len * (0.12 + 0.88 * up), 1.7, 0, 0], A, q ? K.string : K.kite, [...B, 1]);
    }
    this.st |= 1;
  }
  /** What a person near could hear moving, for the sounds: cloth, mapped channels, kites. Changed in place, twice a second. */
  private hear(P: THREE.Vector3) {
    const w = this.g.world,
      S = w.stirring;
    S.length = 0;
    for (const l of w.cloth.values())
      for (let i = 0; i < l.length; i += 4)
        if (Math.hypot(l[i] - P.x, l[i + 2] - P.z) < 60) S.push({ kind: 'cloth', x: l[i], y: l[i + 1], z: l[i + 2], size: l[i + 3] });
    const best = new Map<Flow, [number, number]>();
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (const [f, k] of this.wet.get(this.key(P.x + a * 32, P.z + b * 32)) ?? []) {
          if (!f.jui) continue;
          const d = Math.hypot(f.p[k * 3] - P.x, f.p[k * 3 + 2] - P.z),
            o = best.get(f);
          if (d < 60 && (!o || d < o[0])) best.set(f, [d, k]);
        }
    for (const [f, [, k]] of best) S.push({ kind: 'water', x: f.p[k * 3], y: f.p[k * 3 + 1], z: f.p[k * 3 + 2], size: f.w });
    const v = this.g.engine.uniforms.gWind.value as THREE.Vector2,
      l = v.length() || 1;
    if (this.kites > 0.3)
      for (const k of this.aloft) {
        const r = k.len * 0.7,
          x = k.x + (v.x / l) * r,
          z = k.z + (v.y / l) * r;
        if (Math.hypot(x - P.x, z - P.z) < 90) S.push({ kind: 'kite', x, y: k.y + r, z, size: 1 });
      }
  }
  update(dt: number) {
    const g = this.g,
      s = g.sky,
      w = g.world;
    if (!this.mesh || !w.trees || !g.engine.uniforms.gTime.value) return;
    if (!this.cells.size) {
      this.learn();
      return;
    }
    this.flows();
    this.st = 0;
    const now = g.engine.uniforms.gTime.value as number,
      P = g.camera.position,
      h = s.time,
      L = s.look,
      dry = 1 - Math.min(1, s.rain * 3 + s.snow * 3),
      up = P.y - w.heightAt(P.x, P.z) < 45,
      S = THREE.MathUtils.smoothstep;
    g.camera.getWorldDirection(this.dir);
    const gust = 0.35 + 0.9 * (Math.sin(now * 0.7 + P.x * 0.021 + P.z * 0.017) * 0.5 + 0.5),
      blow = s.wind * gust;
    // leaves: a few green ones in summer gusts, showers of yellow ones when the crowns empty
    if (up && this.dt > 0) {
      const b = L.bare,
        shed = L.turn > 0.2 ? 1.6 * Math.min(1, L.turn * 1.4) * (1 - S(b, 0.75, 0.98)) * (0.35 + 2.2 * Math.min(b, 0.5)) : 0,
        green = L.turn < 0.2 && b < 0.5 ? 0.05 + 0.5 * S(blow, 0.35, 0.9) : 0,
        per = shed * (14 + 65 * blow) + green,
        petal = 40 * L.blossom * (0.3 + blow);
      this.due = Math.min(12, this.due + per * dt);
      if (Math.random() < petal * dt) for (let n = 0; n < 3; n++) this.drop(now, false, false, true);
      while (this.due > 1) {
        this.due--;
        this.drop(now, false, shed > 0);
      }
      const seed =
        S(L.dec, 0.32, 0.36) *
        S(0.408 - L.dec, 0.0, 0.03) *
        (L.fresh < 0.6 && L.turn === 0 && L.fresh > 0.004 ? 1 : 0) *
        dry *
        S(h, 7, 9) *
        (1 - S(h, 18, 19.5));
      if (seed > 0 && Math.random() < dt * seed * (4 + 10 * blow)) this.drop(now, true, false);
      if (blow > 0.3 && s.wet < 0.2 && s.lie < 0.05 && (this.sdue -= dt) < 0) {
        this.sdue = rnd(1.5, 9) / Math.max(0.4, blow);
        this.blow(now);
      }
    }
    this.dt = dt;
    this.litter(up && s.lie < 0.05 ? Math.round(LIE * Math.max(S(L.turn, 0.25, 0.8), S(L.bare, 0.3, 0.8) * 0.7)) : 0);
    const ice = L.cold > 0.7 || s.lie > 0.4;
    this.float(dt, ice || !up ? 0 : Math.round(SWIM * Math.min(1, 0.22 + 1.4 * L.turn * (1 - S(L.bare, 0.9, 1)))), L.turn > 0.3);
    const warm = L.cold < 0.3 && L.turn < 0.7 && s.lie < 0.02;
    this.flutter(dt, warm && up ? Math.round(FLY * S(h, 8, 10) * (1 - S(h, 16.5, 18)) * dry * (1 - S(s.wind, 0.45, 0.8))) : 0);
    this.midges(warm && up && dry > 0.9 && s.wind < 0.5 && h > 17.1 && h < 19.3);
    this.raise(dt, s.lie < 0.05 && s.dust < 0.9 && s.kind !== 'storm' ? S(h, 14, 15.2) * (1 - S(h, 18, 18.7)) * dry * S(s.wind, 0.16, 0.45) : 0);
    if ((this.ears -= dt) < 0) {
      this.ears = 0.5;
      this.hear(g.player?.position ?? P);
    }
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.lies ? MAX : LIES;
    this.mesh.visible = now < this.ends || this.lies > 0 || this.swim.length + this.fly.length + this.dance.length > 0 || this.kites > 0;
    if (this.st) for (const q of [this.a, this.b, this.c, this.d]) q.needsUpdate = true;
    if (this.mesh.visible) {
      const f = g.scene.fog as THREE.FogExp2;
      (this.U.fogC.value as THREE.Color).copy(f.color);
      this.U.fogD.value = f.density;
      this.U.uPx.value = (2 * Math.tan((g.camera.fov * Math.PI) / 360)) / Math.max(1, g.engine.rows);
    }
  }
  private ears = 0;
}
/** a: place and start time or seed; b: seed, size, ground, life; c: colour and kind; d: way of the wind and speed of the fall, or the second colour. */
const VERT = /* glsl */ `attribute vec4 a,b,c,d; uniform float gTime,uPx; uniform vec2 gWind; varying vec2 vU; varying vec3 vW,vA,vB; varying float vK,vF,vS;
mat3 turn(vec3 r){ vec3 s=sin(r),c=cos(r); return mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.); }
vec3 dance(float t,float s){ float rest=smoothstep(.55,.7,sin(t*.23+s*1.7)); vec3 p=vec3(sin(t*.71+s)+.55*sin(t*1.93+s*2.1)+.12*sin(t*7.3+s),0.,cos(t*.83+s*1.3)+.5*sin(t*1.57+s*3.)+.12*cos(t*6.1+s))*.8; p.y=.62+.28*sin(t*1.1+s*2.)+.09*sin(t*6.7+s*5.); return mix(p,vec3(.3*sin(s),.42,.3*cos(s*3.)),rest); }
vec3 kite(float t,out float roll){ float s=a.w,w=length(gWind); float az=.24*sin(t*.19+s)+.13*sin(t*.63+s*3.)+.05*sin(t*1.7+s), el=.78+.14*sin(t*.23+s*2.)+.07*sin(t*.97+s)+.12*smoothstep(.6,2.,w); roll=-cos(t*.63+s*3.)*.45-cos(t*1.7+s)*.3; vec2 d=gWind/max(w,.01); d=mat2(cos(az),sin(az),-sin(az),cos(az))*d; float l=b.x*(1.+.08*sin(t*.11+s)); return a.xyz+l*vec3(d.x*cos(el),sin(el),d.y*cos(el)); }
void main(){ float k=c.w,s=b.x,t=gTime,z=b.y; vec2 q=position.xy; vec3 p=a.xyz,o=vec3(0.); vU=q*2.; vA=c.rgb; vB=d.rgb; vK=k; vF=1.; vS=1.; bool off=a.y<-9000.;
  if(k<2.5){ float g=t-a.w; off=off||g<0.||g>b.w; if(k<1.5){ float T=(a.y-b.z)/d.z,u=min(g,T),land=smoothstep(T-.35,T,g); float fl=k<.5?1.:.6; p+=vec3(d.x*u,-d.z*u,d.y*u)+fl*vec3(.32*sin(u*1.9+s*3.)-.32*sin(s*3.),.07*sin(u*3.8+s*6.)*(1.-land),.32*cos(u*1.6+s*2.)-.32*cos(s*2.)); p.y=max(p.y,b.z+.03); vec3 r=vec3(1.5708+land*.3*sin(s*9.),s*4.,land*.25*sin(s*17.))+(1.-land)*vec3(sin(u*2.7+s)*1.1,u*(2.+s*.3),sin(u*3.3+s*2.)*.9); vB.x=d.w; o=turn(r)*vec3(q.x*d.w,q.y,.18*q.x*q.x); if(k>.5){ o=vec3(0.); } }
    else { float u=g+.35*sin(g*1.4+s),f=g/b.w; p+=vec3(d.x*u,0.,d.y*u); p.y=mix(a.y,b.z,f)+.32*pow(abs(sin(u*1.7+s)),1.5)*(.4+.6*sin(u*.6+s*2.)*sin(u*.6+s*2.)); o=turn(vec3(u*4.1+s,u*1.3+s,u*2.3))*vec3(q.x,q.y*.7,.5*q.x*q.x+.3*q.y*q.y); }
    z*=smoothstep(b.w,b.w-1.,g)*(k>1.5?smoothstep(0.,.5,g):1.); }
  else if(k<3.5){ o=turn(vec3(1.5708+.08*sin(t*1.7+s),a.w,.08*sin(t*2.1+s*2.)))*vec3(q,.12*q.x*q.x); p.y+=.004*sin(t*2.3+s); vB.x=1.; }
  else if(k<4.5){ float S=a.w; p+=dance(t,S); vec3 v=dance(t+.08,S)-dance(t,S); float rest=smoothstep(.55,.7,sin(t*.23+S*1.7)); float yaw=mix(atan(v.x,v.z),S,rest), f=mix(sin(t*31.+S)*.95+.25,1.25+.2*sin(t*1.6+S),rest); vec3 w=vec3(q.x*cos(f),abs(q.x)*sin(f),q.y); float cy=cos(yaw),sy=sin(yaw); o=vec3(w.x*cy+w.z*sy,w.y+w.z*.25*(1.-rest),w.z*cy-w.x*sy); z*=d.w; }
  else if(k<5.5){ float S=a.w; p+=vec3(.42*sin(t*(1.1+fract(S)*.9)+S)+.1*sin(t*5.3+S*3.),.55*sin(t*(1.6+fract(S*3.)*1.3)+S*2.)+.12*sin(t*7.1+S),.42*cos(t*(1.3+fract(S*7.)*.8)+S*5.))+vec3(gWind.x,0.,gWind.y)*.25*sin(t*.4); }
  else if(k>7.5){ o=turn(vec3(0.,s*4.,0.))*vec3(q.x,0.,q.y); o.y=a.w*o.x+b.z*o.z; vS=s; vF=1.-smoothstep(22.,29.,distance(p,cameraPosition)); }
  else { float r; vec3 e=kite(t,r); if(k<6.5){ vec3 n=normalize(a.xyz-e),x=normalize(cross(vec3(0.,1.,0.),n)),y=cross(n,x); n=normalize(n-y*.35); y=cross(n,x); float cr=cos(r),sr=sin(r); vec2 m=mat2(cr,sr,-sr,cr)*q; o=x*m.x+y*m.y-n*(.28*q.x*q.x*(1.+.15*sin(t*9.+a.w))); p=e; }
    else { float f=q.y+.5; p=mix(a.xyz,e,f); p.y-=b.x*.07*4.*f*(1.-f); vec3 dr=e-a.xyz; dr.y-=b.x*.28*(1.-2.*f); vec3 sd=normalize(cross(dr,p-cameraPosition)); float D=distance(p,cameraPosition),wd=max(.0022,uPx*D*.55); vF=min(1.,.0022/wd*2.2)*(1.-smoothstep(150.,320.,D)); o=sd*q.x*2.*wd; z=1.; } }
  float D=distance(p,cameraPosition); if(k<6.5) z=max(z,k>5.5?min(z*2.8,uPx*D*20.):k>4.5?min(z*3.6,uPx*D*2.5):min(z*2.6,uPx*D*2.2)); if((k>.5&&k<1.5)||(k>4.5&&k<5.5)){ vec4 m=viewMatrix*vec4(p,1.); m.xy+=q*z; vW=p; gl_Position=projectionMatrix*m; vF=k<1.5?.75:.75; } else { vW=p+o*z; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }
  if(k<5.5) vF*=1.-smoothstep(60.,75.,D); if(off||vF<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
const FRAG = /* glsl */ `uniform vec3 sun,amb,gSunDir,fogC; uniform float fogD; varying vec2 vU; varying vec3 vW,vA,vB; varying float vK,vF,vS;
void main(){ vec2 u=vU; vec3 c=vA; float al=vF,thru=.45,k=vK;
  if(k<.5||(k>2.5&&k<3.5)){ float w=.95*(1.-u.y*u.y)*(1.-.42*u.y); if(abs(u.x)>w) discard; c*=1.-.3*smoothstep(.09,.03,abs(u.x)); c*=.85+.3*fract(sin(floor(u.y*4.)*12.9+floor(abs(u.x)*3.)*78.)*43.); }
  else if(k<1.5){ float r=dot(u,u); if(r>1.) discard; al*=1.-r; }
  else if(k<2.5){ if(abs(u.x)+.2*sin(u.y*5.)>.95||abs(u.y)+.2*sin(u.x*4.+1.)>.95) discard; }
  else if(k<4.5){ vec2 v=vec2(abs(u.x),u.y); vec2 f=(v-vec2(.52,.34))*mat2(.86,.5,-.5,.86),h=v-vec2(.4,-.36); float e=min(length(f/vec2(.56,.36)),length(h/vec2(.4,.42))); bool body=v.x<.055&&abs(u.y)<.5; if(e>1.&&!body) discard; c=body?vec3(.05,.04,.035):mix(vA,vB,smoothstep(.68,.86,e)); }
  else if(k<5.5){ if(dot(u,u)>1.) discard; }
  else if(k<6.5){ float m=abs(u.x)+abs(u.y); if(m>1.) discard; c=u.y>.12+.2*abs(u.x)?vB:vA; if(length(u-vec2(0.,-.12))<.2) c=vB; c=mix(c,vec3(.1,.07,.04),max(smoothstep(.03,.012,abs(u.x)),smoothstep(.03,.012,abs(u.y-.45+u.x*u.x*.9)))); thru=.7; }
  else if(k>7.5){ /* a handful of leaves, one in each square at most */ vec2 g=(u*.5+.5)*8.,i=floor(g); vec3 h=fract(sin(vec3(dot(i,vec2(12.9,78.2)),dot(i,vec2(39.3,11.1)),dot(i,vec2(73.1,52.2)))+vS*vec3(7.1,3.3,5.7))*43758.5); if(h.x>.66-.4*dot(u,u)) discard; float an=h.y*6.283,cs=cos(an),sn=sin(an); vec2 v=mat2(cs,sn,-sn,cs)*(g-i-.5-(h.yz-.5)*.6)/(.15+.07*h.z); float e=1.-abs(v.x)-.75*v.y*v.y-.25*v.y; float px=max(length(fwidth(g))*4.,.02); al*=smoothstep(-px*.3,px,e)*min(1.,2.2-px); if(al<.03) discard; c=mix(vA,vB,step(.6,h.z))*(.42+.4*h.y)*(1.-.25*smoothstep(.12,.04,abs(v.x))); }
  else c=vec3(.75,.72,.65);
  vec3 n=cross(dFdx(vW),dFdy(vW)); n=dot(n,n)>0.?normalize(n):vec3(0.,1.,0.); vec3 e=cameraPosition-vW; if(dot(n,e)<0.) n=-n; float l=dot(n,gSunDir); vec3 lit=sun*.3183*(max(l,0.)+thru*max(-l,0.)); if((k>.5&&k<1.5)||(k>4.5&&k<5.5)||(k>6.5&&k<7.5)){ float back=pow(max(dot(-normalize(e),gSunDir),0.),6.); lit=sun*.3183*(.45+2.5*back); }
  c*=lit+amb*(.75+.35*n.y); float D=length(e); gl_FragColor=vec4(mix(c,fogC,1.-exp(-fogD*D)),al); }`;
export function create(g: Game): System {
  const l = new Loose(g);
  if (g.q.has('qa')) (window as never as { __loose: Loose }).__loose = l;
  return l;
}
