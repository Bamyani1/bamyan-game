import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { alarm, banged } from './chase';
/** Hens, roosters, chicks and turkeys of the yards: one draw call for each sort in view. Sizes in metres, nose to +z. */
export type Fowl = 'hen' | 'rooster' | 'chick' | 'turkey';
type St = [z: number, y: number, rx: number, ry: number];
type Hex = number;
interface Look {
  body: St[];
  neck: number;
  col: (u: number, a: number, z: number, y: number) => Hex;
  leg: { h: number; r: number; x: number; z: number; c: Hex };
  comb: number;
  tail: 'fan' | 'sickle' | 'none';
  tc: Hex;
  wing: number;
  wc: Hex;
}
const LOOK: Record<Fowl, Look> = {
  hen: {
    body: [
      [-0.135, 0.265, 0.018, 0.03],
      [-0.105, 0.245, 0.055, 0.062],
      [-0.045, 0.215, 0.082, 0.084],
      [0.025, 0.205, 0.084, 0.083],
      [0.075, 0.225, 0.066, 0.066],
      [0.105, 0.272, 0.043, 0.043],
      [0.118, 0.322, 0.029, 0.029],
      [0.13, 0.352, 0.023, 0.024],
      [0.15, 0.362, 0.019, 0.019],
      [0.168, 0.36, 0.008, 0.009],
    ],
    neck: 0.25,
    col: (u, _a, _z, y) => (u > 0.62 ? 0xa06a34 : y < 0.17 ? 0xa57a4c : 0x7a4a26),
    leg: { h: 0.15, r: 0.0065, x: 0.036, z: 0.0, c: 0xb39a55 },
    comb: 0.55,
    tail: 'fan',
    tc: 0x3a2618,
    wing: 0.13,
    wc: 0x6a3f20,
  },
  rooster: {
    body: [
      [-0.135, 0.325, 0.018, 0.03],
      [-0.105, 0.305, 0.055, 0.06],
      [-0.045, 0.275, 0.08, 0.082],
      [0.03, 0.27, 0.086, 0.086],
      [0.085, 0.305, 0.067, 0.07],
      [0.112, 0.365, 0.048, 0.048],
      [0.122, 0.425, 0.034, 0.033],
      [0.134, 0.462, 0.025, 0.026],
      [0.156, 0.472, 0.02, 0.02],
      [0.176, 0.47, 0.008, 0.009],
    ],
    neck: 0.31,
    col: (u, _a, z, y) => (u > 0.52 ? 0xb8752a : y < 0.27 ? 0x14161a : z < -0.05 ? 0xa3521c : 0x5e2412),
    leg: { h: 0.205, r: 0.008, x: 0.038, z: 0.0, c: 0xb39a55 },
    comb: 1,
    tail: 'sickle',
    tc: 0x0d1a18,
    wing: 0.145,
    wc: 0x6b2a14,
  },
  chick: {
    body: [
      [-0.04, 0.066, 0.006, 0.008],
      [-0.026, 0.06, 0.022, 0.022],
      [0.002, 0.056, 0.027, 0.026],
      [0.022, 0.066, 0.021, 0.021],
      [0.03, 0.082, 0.017, 0.017],
      [0.038, 0.09, 0.014, 0.014],
      [0.048, 0.09, 0.006, 0.006],
    ],
    neck: 0.066,
    col: (_u, a) => (Math.sin(a) > 0.75 ? 0x7a5a30 : 0xcfae62),
    leg: { h: 0.038, r: 0.0026, x: 0.012, z: 0.0, c: 0xb48a50 },
    comb: 0,
    tail: 'none',
    tc: 0,
    wing: 0.03,
    wc: 0xa88848,
  },
  turkey: {
    body: [
      [-0.24, 0.48, 0.03, 0.04],
      [-0.19, 0.445, 0.1, 0.105],
      [-0.08, 0.4, 0.15, 0.155],
      [0.05, 0.395, 0.155, 0.165],
      [0.14, 0.445, 0.112, 0.12],
      [0.185, 0.52, 0.06, 0.062],
      [0.2, 0.61, 0.03, 0.031],
      [0.215, 0.69, 0.025, 0.026],
      [0.245, 0.712, 0.024, 0.024],
      [0.278, 0.708, 0.01, 0.011],
    ],
    neck: 0.47,
    col: (u, a) => (u > 0.8 ? 0x7d8fa3 : u > 0.7 ? 0xa04a40 : Math.sin(a) > 0.2 ? 0x211d1b : 0x2d2722),
    leg: { h: 0.28, r: 0.012, x: 0.062, z: 0.0, c: 0x8a6a5c },
    comb: 0.0,
    tail: 'fan',
    tc: 0x2a211b,
    wing: 0.25,
    wc: 0x3a322c,
  },
};
const C = new THREE.Color();
/** move.x = how far it follows the head, move.y = -1 / 1 for the legs. */
const dress = (g: THREE.BufferGeometry, col: Hex | ((i: number) => Hex), head: number | ((i: number) => number) = 0, side = 0) => {
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    m = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    C.setHex(typeof col === 'number' ? col : col(i));
    C.toArray(c, i * 3);
    m[i * 2] = typeof head === 'number' ? head : head(i);
    m[i * 2 + 1] = side;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('move', new THREE.BufferAttribute(m, 2));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
function build(k: Fowl) {
  const L = LOOK[k],
    out: THREE.BufferGeometry[] = [],
    S = L.body,
    s0 = S[S.length - 3],
    big = S[Math.floor(S.length * 0.3)];
  const pc = new THREE.CatmullRomCurve3(S.map((s) => new THREE.Vector3(0, s[1], s[0]))),
    rc = new THREE.CatmullRomCurve3(S.map((s) => new THREE.Vector3(s[2], s[3], 0)));
  const U = k === 'chick' ? 9 : 24,
    A = k === 'chick' ? 9 : 15,
    pos: number[] = [],
    idx: number[] = [],
    cs: Hex[] = [],
    hd: number[] = [];
  for (let i = 0; i <= U; i++) {
    const u = i / U,
      p = pc.getPoint(u),
      t = pc.getTangent(u),
      r = rc.getPoint(u);
    for (let j = 0; j < A; j++) {
      const a = (j / A) * Math.PI * 2,
        f = 1 + 0.02 * Math.sin(a * 7 + i * 2.1),
        x = Math.cos(a) * r.x * f,
        n = Math.sin(a) * r.y * f;
      pos.push(x, p.y + n * t.z, p.z - n * t.y);
      cs.push(L.col(u, a, p.z, p.y + n));
      hd.push(THREE.MathUtils.smoothstep(p.y, L.neck, s0[1] - (s0[1] - L.neck) * 0.15) * +(p.z > 0));
    }
  }
  for (let i = 0; i < U; i++)
    for (let j = 0; j < A; j++) {
      const a = i * A + j,
        b = i * A + ((j + 1) % A);
      idx.push(a, b, a + A, b, b + A, a + A);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  out.push(
    dress(
      g,
      (i) => cs[i],
      (i) => hd[i],
    ),
  );
  const e = S[S.length - 1],
    q = s0[2];
  const red = 0x9e1d16;
  out.push(
    dress(
      new THREE.ConeGeometry(q * 0.42, q * 1.5, 7).rotateX(Math.PI / 2 + 0.25).translate(0, e[1] - q * 0.15, e[0] + q * 0.45),
      k === 'chick' ? 0xc79a60 : 0x9b8355,
      1,
    ),
  );
  for (const s of [1, -1]) {
    out.push(dress(new THREE.SphereGeometry(q * 0.2, 5, 4).translate(s * q * 0.86, s0[1] + q * 0.35, s0[0] + q * 0.75), 0x0a0605, 1));
    {
      const w = new THREE.SphereGeometry(1, 14, 10),
        p = w.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i),
          b = Math.max(0, -z);
        /* round at the shoulder, a narrow tip at the back that lifts a little */ p.setXYZ(
          i,
          p.getX(i) * big[2] * (0.2 - 0.1 * b),
          p.getY(i) * L.wing * (0.36 - 0.24 * b * b) + L.wing * 0.1 * b * b,
          z * L.wing * 0.8,
        );
      }
      w.computeVertexNormals();
      w.rotateX(0.16)
        .rotateY(s * 0.13)
        .translate(s * big[2] * 0.84, big[1] + big[3] * 0.22, big[0] - L.wing * 0.02);
      const q = w.attributes.position;
      out.push(
        dress(w, (i) => {
          const z = (q.getZ(i) - big[0]) / L.wing,
            y = (q.getY(i) - big[1]) / L.wing;
          return z < -0.25 && Math.sin(y * 60 + z * 8) > 0.1 ? L.tc || L.wc : L.wc;
        }),
      );
    }
    const l = L.leg;
    out.push(dress(new THREE.CylinderGeometry(l.r, l.r * 0.9, l.h, 6).translate(s * l.x, l.h / 2, l.z), l.c, 0, s));
    out.push(
      dress(
        new THREE.SphereGeometry(1, 9, 8)
          .scale(l.r * 3.3, l.h * 0.36, l.r * 4.6)
          .rotateX(0.25)
          .translate(s * l.x, l.h * 1.02, l.z + l.r),
        L.col(0.3, -1, 0, big[1]),
        0,
        s,
      ),
    );
    for (const a of [-0.5, 0, 0.5, Math.PI])
      out.push(
        dress(
          new THREE.ConeGeometry(l.r * 0.75, l.h * (a === Math.PI ? 0.16 : 0.33), 4)
            .rotateX(Math.PI / 2)
            .translate(0, l.r * 0.6, l.h * (a === Math.PI ? 0.08 : 0.16))
            .rotateY(a)
            .translate(s * l.x, 0, l.z),
          l.c,
          0,
          s,
        ),
      );
    if (L.comb)
      out.push(
        dress(
          new THREE.SphereGeometry(q * 0.5, 7, 6).scale(0.35, 1.3 * (0.6 + L.comb * 0.6), 0.8).translate(s * q * 0.35, s0[1] - q * 1.1, s0[0] + q * 1.0),
          red,
          1,
        ),
      );
  }
  if (L.comb) {
    const n = 15,
      p: number[] = [],
      id: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        z = s0[0] + q * (1.35 - 2.3 * u),
        y0 = s0[1] + q * (0.75 + 0.35 * Math.sin(u * 3.1)),
        h = q * (0.35 + 1.5 * L.comb * Math.sin((0.12 + u * 0.8) * 3.14) * (0.62 + 0.38 * Math.abs(Math.sin(u * 5 * 3.14))));
      for (const x of [q * 0.16, -q * 0.16]) p.push(x, y0 - q * 0.3, z, x * 0.35, y0 + h, z - q * 0.12);
      if (i < n) {
        const o = i * 4;
        id.push(o, o + 4, o + 1, o + 1, o + 4, o + 5, o + 2, o + 3, o + 6, o + 3, o + 7, o + 6);
      }
    }
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    c.setIndex(id);
    c.computeVertexNormals();
    out.push(dress(c, red, 1));
  }
  if (k === 'turkey') {
    out.push(dress(new THREE.CapsuleGeometry(q * 0.18, q * 1.7, 3, 6).rotateX(0.2).translate(0, s0[1] - q * 0.3, e[0] + q * 0.25), red, 1));
    out.push(dress(new THREE.SphereGeometry(q * 0.55, 8, 7).scale(0.6, 2.4, 0.8).translate(0, s0[1] - q * 2.0, s0[0] + q * 0.7), red, 0.85));
  }
  const t0 = S[1];
  const feather = (len: number, w: number, a0: number, curl: number, x: number, sx: number) => {
    const n = 9,
      p: number[] = [],
      id: number[] = [];
    let z = t0[0] + 0.02,
      y = t0[1] + t0[3] * 0.4;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = a0 - curl * u,
        ww = w * Math.sin(Math.min(1, u * 1.25 + 0.25) * Math.PI * 0.9) + 0.001;
      {
        const e = ww * 0.5,
          ny = Math.cos(a) * e,
          nz = Math.sin(a) * e;
        p.push(x + sx * u - e * 0.22, y + ny, z + nz, x + sx * u + e * 0.22, y - ny, z - nz);
      }
      z -= (Math.cos(a) * len) / n;
      y += (Math.sin(a) * len) / n;
      if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    f.setIndex(id);
    f.computeVertexNormals();
    out.push(dress(f, L.tc));
  };
  if (L.tail === 'fan') {
    const len = k === 'turkey' ? 0.27 : 0.115;
    for (let i = 0; i < 9; i++) {
      const o = (i - 4) / 4;
      feather(
        len * (1 - 0.12 * Math.abs(o)),
        len * 0.36,
        (k === 'turkey' ? 0.12 : 0.95) - Math.abs(o) * (k === 'turkey' ? 0.35 : 0.85),
        0.1,
        o * 0.02,
        o * len * 0.16,
      );
    }
  }
  if (L.tail === 'sickle')
    for (let i = 0; i < 12; i++) {
      const o = (i % 3) - 1;
      feather(0.17 + 0.022 * (i % 5) + (i > 8 ? 0.1 : 0), 0.05, 1.35 - (i % 4) * 0.16, 1.5 + (i % 5) * 0.3, o * 0.014, o * 0.035);
    }
  const m = mergeGeometries(out)!;
  m.computeBoundingSphere();
  return m;
}
export interface One {
  k: Fowl;
  x: number;
  y: number;
  z: number;
  yaw: number;
  v: number;
  tx: number;
  tz: number;
  t: number;
  g: number;
  s: number;
  tint: number;
  peck: number;
  mum: One | null;
  /** moved by someone else */ led?: boolean;
  home: { x: number; z: number; r: number };
  /** its place for the night */ nest?: { x: number; z: number };
  /** 0 stands .. 1 sits on its feet */ sit?: number;
}
const CAP = 24,
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  TINT = [0xffffff, 0xfff4e0, 0x5c5550, 0xd8d4cc, 0xe0a070];
export class Poultry {
  list: One[] = [];
  private sets: Record<Fowl, { mesh: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute }> | null = null;
  private crow = 20;
  constructor(private g: Game) {}
  make() {
    if (this.sets) return;
    const g = this.g,
      m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 move; attribute vec4 iA; varying vec3 vO; varying float vH;')
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `#include <begin_vertex>
    vO = position; vH = move.x; if (move.y != 0.) { float a = iA.x * move.y, l = position.y / iA.w; transformed.z += (1. - l) * a * iA.w * .5; transformed.y += max(0., cos(iA.y + (move.y < 0. ? 3.1416 : 0.))) * abs(iA.x) * .35 * iA.w * (1. - l); }
    if (move.x > 0.) { float d = iA.z * move.x; transformed.y -= d * iA.w * 1.55; transformed.z += d * iA.w * .62 + sin(iA.y * 2.) * abs(iA.x) * .10 * iA.w * move.x; }`,
        );
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying float vH;').replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
    { vec2 q = vec2(vO.z * 62. + vO.y * 20., atan(vO.x, .02) * 9. + vO.y * 58.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float e = smoothstep(.30, .52, length(f + vec2(.12, 0.))); float st = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5); diffuseColor.rgb *= (1.16 - .5 * e * (1. - vH * .6)) * (.84 + .32 * st); }`,
      );
    };
    m.customProgramCacheKey = () => 'poultry';
    const r = {} as NonNullable<Poultry['sets']>;
    for (const k of Object.keys(LOOK) as Fowl[]) {
      const geo = build(k),
        a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iA', a);
      const o = new THREE.InstancedMesh(geo, m, CAP);
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      o.name = 'smallfowl_' + k;
      o.count = 0;
      o.setColorAt(0, C.setHex(0xffffff));
      g.scene.add(o);
      g.engine.adopt(o);
      r[k] = { mesh: o, a };
    }
    this.sets = r;
  }
  /** A yard: a rooster, some hens, a hen with chicks, or turkeys. */
  flock(
    x: number,
    z: number,
    r: number,
    seed: number,
    /** foot of the wall they sleep at, and the way it runs */ wall?: { x: number; z: number; dx: number; dz: number },
  ) {
    const out: One[] = [],
      w = this.g.world,
      home = { x, z, r };
    const add = (k: Fowl, mum: One | null = null) => {
      const a = Math.random() * 6.28,
        q = Math.random() * r * 0.7,
        o: One = {
          k,
          x: x + Math.cos(a) * q,
          y: 0,
          z: z + Math.sin(a) * q,
          yaw: a,
          v: 0,
          tx: x,
          tz: z,
          t: Math.random() * 3,
          g: 0,
          s: 0.92 + Math.random() * 0.16,
          tint: TINT[k === 'hen' ? Math.floor(Math.random() * 5) : 0],
          peck: Math.random() * 9,
          mum,
          home,
        };
      if (mum) {
        o.x = mum.x + Math.random() * 0.4;
        o.z = mum.z + Math.random() * 0.4;
      }
      o.tx = o.x;
      o.tz = o.z;
      o.y = w.floorAt(o.x, o.z);
      out.push(o);
      this.list.push(o);
      return o;
    };
    if (seed > 0.8) for (let i = 0; i < 4; i++) add('turkey');
    else {
      const n = 3 + Math.floor(seed * 4);
      let h: One | null = null;
      for (let i = 0; i < n; i++) h = add('hen');
      if (seed > 0.25) add('rooster');
      if (seed < 0.5) for (let i = 0; i < 6; i++) add('chick', h);
    }
    if (wall) {
      let k = 0;
      for (const o of out)
        if (!o.mum) {
          const g = (o.k === 'turkey' ? 0.46 : 0.25) * (k++ - out.length * 0.2);
          o.nest = { x: wall.x + wall.dx * g, z: wall.z + wall.dz * g };
        }
      for (const o of out)
        if (o.mum?.nest) {
          const a = Math.random() * 6.28;
          o.nest = { x: o.mum.nest.x + Math.cos(a) * 0.1, z: o.mum.nest.z + Math.sin(a) * 0.1 };
        }
    }
    return out;
  }
  /** One bird that somebody else moves. */
  led(k: Fowl): One {
    const o: One = {
      k,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      v: 0,
      tx: 0,
      tz: 0,
      t: 0,
      g: 0,
      s: 1,
      tint: TINT[k === 'hen' ? Math.floor(Math.random() * 5) : 0],
      peck: Math.random() * 9,
      mum: null,
      led: true,
      home: { x: 0, z: 0, r: 0 },
    };
    this.list.push(o);
    return o;
  }
  drop(l: One[]) {
    this.list = this.list.filter((o) => !l.includes(o));
  }
  update(dt: number, P: THREE.Vector3, hour: number, busy: (x: number, z: number, r: number) => boolean) {
    if (!this.list.length && !this.sets) return;
    if (!this.sets) this.make();
    const S = this.sets!,
      g = this.g,
      w = g.world;
    for (const k in S) S[k as Fowl].mesh.count = 0;
    const sleep = hour < 5.6 || hour > 19;
    if ((this.crow -= dt) < 0) {
      this.crow = (hour < 7 ? 12 : 45) + Math.random() * 30;
      const r = this.list.find((o) => o.k === 'rooster');
      if (r && !sleep) g.audio.play('rooster', { pos: new THREE.Vector3(r.x, r.y + 0.4, r.z), vol: 0.6 });
    }
    for (const o of this.list) {
      const L = LOOK[o.k].leg,
        dp = Math.hypot(P.x - o.x, P.z - o.z);
      if (dp > 70) continue;
      if (o.led) o.g += (o.v * dt * 3.1) / L.h;
      else {
        let fast = false;
        const dn = sleep ? Math.hypot((o.nest ??= { x: o.home.x, z: o.home.z }).x - o.x, o.nest.z - o.z) : 9;
        if (sleep && dn > 0.3 && dp > 45) {
          o.x = o.nest!.x;
          o.z = o.nest!.z;
        }
        o.sit = Math.max(0, Math.min(1, (o.sit ?? 0) + (sleep && dn < 0.25 && dp > 1.1 ? dt * 0.8 : -dt * 1.5)));
        if (sleep && dp > 1.1) {
          o.tx = o.nest!.x;
          o.tz = o.nest!.z;
          o.t = 1;
        } else if (banged(g, o.x, o.z)) {
          const q = Math.hypot(alarm.x - o.x, alarm.z - o.z) || 1;
          o.tx = o.x + ((o.x - alarm.x) / q) * 2.5 + Math.random() - 0.5;
          o.tz = o.z + ((o.z - alarm.z) / q) * 2.5 + Math.random() - 0.5;
          o.t = 2;
          fast = true;
        } else if (dp < 1.5) {
          o.tx = o.x + ((o.x - P.x) / (dp || 1)) * 2.4;
          o.tz = o.z + ((o.z - P.z) / (dp || 1)) * 2.4;
          o.t = 1;
          fast = true;
        } else if ((o.t -= dt) < 0) {
          o.t = 1.5 + Math.random() * 5;
          const c = o.mum ?? o.home,
            r = o.mum ? 0.45 : o.home.r,
            a = Math.random() * 6.28,
            q = Math.random() * r;
          o.tx = c.x + Math.cos(a) * q;
          o.tz = c.z + Math.sin(a) * q;
        }
        if (!sleep && o.mum && Math.hypot(o.mum.x - o.x, o.mum.z - o.z) > 0.8) {
          o.tx = o.mum.x;
          o.tz = o.mum.z;
          fast = true;
        }
        const dx = o.tx - o.x,
          dz = o.tz - o.z,
          l = Math.hypot(dx, dz),
          want = l < 0.12 ? 0 : (fast ? 1.5 : 0.35) * (o.k === 'chick' ? 0.8 : 1);
        o.v += (want - o.v) * (1 - Math.exp(-8 * dt));
        if (o.v > 0.03) {
          const a = Math.atan2(dx, dz) - o.yaw;
          o.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-7 * dt));
          const nx = o.x + Math.sin(o.yaw) * o.v * dt,
            nz = o.z + Math.cos(o.yaw) * o.v * dt;
          if (busy(nx, nz, 0.12)) {
            o.tx = o.home.x;
            o.tz = o.home.z;
            o.v *= 0.5;
            o.yaw += 2 * dt;
          } else {
            o.x = nx;
            o.z = nz;
          }
          o.g += (o.v * dt * 3.1) / L.h;
        }
        o.y = w.floorAt(o.x, o.z, o.y + 0.3);
      }
      const si = o.sit ?? 0,
        pk = si > 0.01 ? 0.16 * si : o.v < 0.15 ? Math.max(0, Math.sin(g.time * 0.9 + o.peck)) * (0.72 + 0.28 * Math.sin(g.time * 9 + o.peck)) : 0;
      const q = S[o.k],
        i = q.mesh.count;
      if (i >= CAP) continue;
      _m.compose(_p.set(o.x, o.y - si * L.h * 0.82, o.z), _q.setFromAxisAngle(UP, o.yaw), _s.setScalar(o.s));
      q.mesh.setMatrixAt(i, _m);
      q.mesh.setColorAt(i, C.setHex(o.tint));
      const amp = Math.min(1, o.v * 4);
      q.a.setXYZW(i, Math.sin(o.g) * amp, o.g, pk, L.h);
      q.mesh.count = i + 1;
    }
    for (const k in S) {
      const q = S[k as Fowl];
      q.mesh.visible = q.mesh.count > 0;
      if (q.mesh.count) {
        q.mesh.instanceMatrix.needsUpdate = q.a.needsUpdate = true;
        q.mesh.instanceColor!.needsUpdate = true;
      }
    }
  }
}
let one: Poultry | null = null;
/** The poultry of this game; made on first use. */
export const poultry = (g: Game) => (one ??= new Poultry(g));
/** A standing bird as a plain mesh. */
export const fowlMesh = (k: Fowl) => new THREE.Mesh(build(k), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
