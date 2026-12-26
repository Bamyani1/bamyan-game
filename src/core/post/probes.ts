import * as THREE from 'three';
import { SOLID } from '../physics';
import type { Physics } from '../physics';
/** How much sky each spot near the camera sees, and from which side, found with rays against the solid world. Rooms, lanes and caves get dark by themselves and bright beside their doors.
 *  A block of points moves with the camera; a texture wraps around, so only new points are worked out. r: open part, gb: side the light comes from (x, z), a: 1 when known, half when a roof is straight above, 0 inside a wall (r and gb are scaled by it). */
export const NX = 40,
  NY = 12,
  STEP = 1.35;
const N = NX * NX * NY,
  REACH = 16,
  DIRS: [number, number, number][] = [];
for (const [el, n, o] of [
  [0.14, 4, 0.4],
  [0.5, 6, 0],
  [1.0, 4, 0.7],
] as const)
  for (let i = 0; i < n; i++) {
    const a = o + (i / n) * 6.28319;
    DIRS.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]);
  }
/** weight of each ray for a point that faces up a little more than sideways */
const W = DIRS.map((d) => 0.35 + d[1]),
  WS = W.reduce((a, b) => a + b, 0);
/** Points as near as this (counted from the nearest) are always worked out one by one. NEAR: how many are looked at again now and then. */
const FINE = 1500,
  NEAR = 5000;
const wrap = (v: number, n: number) => ((v % n) + n) % n;
export class Probes {
  private data = new Uint8Array(N * 4);
  readonly tex = new THREE.Data3DTexture(this.data, NX, NY, NX);
  private key = new Int32Array(N * 3).fill(1 << 29);
  private cx = 1e9;
  private cy = 0;
  private cz = 0;
  private dirty = false;
  private wait = 0;
  private age = 0;
  /** all points of the block, the nearest first, and the way back from a point to its number */ private order = new Int8Array(N * 3);
  private rank = new Uint16Array(N);
  /** numbers of points nobody has worked out yet, and of those that got the light of a point beside them */ private todo = new Uint16Array(N);
  private again = new Uint16Array(N);
  private rough = new Uint8Array(N);
  private todoN = 0;
  private todoAt = 0;
  private againN = 0;
  private againAt = 0;
  private round = 0;
  /** where a step along the block lies in the texture */ private ix = new Uint16Array(NX);
  private iy = new Uint16Array(NY);
  private iz = new Uint16Array(NX);
  private dirs: ReturnType<Physics['aim']>[];
  private up: ReturnType<Physics['aim']>;
  /** Middle of the block, and 1 when it is in use. */ readonly centre = new THREE.Vector4(0, 0, 0, 0);
  constructor(
    private phys: Physics,
    private ground: (x: number, z: number) => number,
  ) {
    this.dirs = DIRS.map((d) => phys.aim(d[0], d[1], d[2]));
    this.up = phys.aim(0, 1, 0);
    const t = this.tex;
    t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    const o: [number, number, number][] = [];
    for (let y = 0; y < NY; y++) for (let z = 0; z < NX; z++) for (let x = 0; x < NX; x++) o.push([x - NX / 2, y - 4, z - NX / 2]);
    const d = (p: number[]) => p[0] * p[0] + p[1] * p[1] * 2 + p[2] * p[2];
    o.sort((a, b) => d(a) - d(b));
    o.forEach((p, i) => {
      this.order.set(p, i * 3);
      this.rank[this.place(p[0], p[1], p[2])] = i;
    });
  }
  /** number of a point of the block, counted from its corner */
  private place(x: number, y: number, z: number) {
    return ((z + NX / 2) * NY + y + 4) * NX + x + NX / 2;
  }
  private index(x: number, y: number, z: number) {
    return (wrap(z, NX) * NY + wrap(y, NY)) * NX + wrap(x, NX);
  }
  /** ms: how long it may work in this frame */
  update(p: THREE.Vector3, ms: number, dt: number) {
    if ((window as { __blind?: boolean }).__blind) return; /* a test run without a picture, tools/qa/browser.mjs */
    const x = Math.round(p.x / STEP),
      y = Math.round(p.y / STEP),
      z = Math.round(p.z / STEP),
      way = Math.abs(x - this.cx) + Math.abs(z - this.cz);
    this.age += dt;
    this.wait -= dt;
    if (way > 1 || Math.abs(y - this.cy) > 1) {
      if (way > NX / 2) ms = Math.max(ms, 25);
      this.cx = x;
      this.cy = y;
      this.cz = z;
      this.move();
    }
    this.centre.set(this.cx * STEP, (this.cy + 1.5) * STEP, this.cz * STEP, 1);
    const end = performance.now() + ms;
    for (let n = 1; this.next(); n++) if ((n & 7) === 0 && performance.now() > end) break;
    if (this.dirty && this.wait <= 0) {
      this.tex.needsUpdate = true;
      this.dirty = false;
      this.wait = 0.05;
    }
  }
  /** Works out one point: first what is missing, then what was only taken over from a neighbour, then the nearest ones again, because walls and rocks arrive while playing. False when all is done. */
  private next(): boolean {
    while (this.todoAt < this.todoN) {
      const s = this.todo[this.todoAt++];
      if (this.known(s)) continue;
      this.work(s);
      if (s >= FINE) this.share(s);
      return true;
    }
    if (this.againAt < this.againN) {
      this.work(this.again[this.againAt++]);
      return true;
    }
    if (this.age < 6) return false;
    this.work(this.round++);
    if (this.round >= NEAR) this.round = this.age = 0;
    return true;
  }
  private at(s: number) {
    const O = this.order,
      o = s * 3;
    return (this.iz[O[o + 2] + NX / 2] + this.iy[O[o + 1] + 4]) * NX + this.ix[O[o] + NX / 2];
  }
  private known(s: number) {
    const O = this.order,
      K = this.key,
      o = s * 3,
      k = this.at(s) * 3;
    return K[k] === this.cx + O[o] && K[k + 1] === this.cy + O[o + 1] && K[k + 2] === this.cz + O[o + 2];
  }
  private work(s: number) {
    const O = this.order,
      K = this.key,
      o = s * 3,
      i = this.at(s),
      k = i * 3,
      x = (K[k] = this.cx + O[o]),
      y = (K[k + 1] = this.cy + O[o + 1]),
      z = (K[k + 2] = this.cz + O[o + 2]);
    this.rough[i] = 0;
    this.cast(i, x * STEP, y * STEP, z * STEP);
    this.dirty = true;
  }
  /** Further away the light of one point stands for the four of its square until there is time for the others: a fast car reaches new ones quicker than they can be worked out. */
  private share(s: number) {
    const O = this.order,
      K = this.key,
      D = this.data,
      o = s * 3,
      i = this.at(s) * 4;
    if (!D[i + 3]) return;
    /* inside a wall */ const x = O[o],
      y = O[o + 1],
      z = O[o + 2],
      sx = (this.cx + x) & 1 ? -1 : 1,
      sz = (this.cz + z) & 1 ? -1 : 1;
    for (let q = 1; q < 4; q++) {
      const a = q & 1 ? x + sx : x,
        b = q & 2 ? z + sz : z;
      if (a < -NX / 2 || a >= NX / 2 || b < -NX / 2 || b >= NX / 2) continue;
      const r = this.rank[this.place(a, y, b)];
      if (r < FINE || this.known(r)) continue;
      const j = this.at(r),
        k = j * 3;
      K[k] = this.cx + a;
      K[k + 1] = this.cy + y;
      K[k + 2] = this.cz + b;
      D.copyWithin(j * 4, i, i + 4);
      this.rough[j] = 1;
      this.again[this.againN++] = r;
    }
  }
  /** The block has moved. Points that came into it still hold what was true somewhere else, a dark room for example. Until it is their turn they count as open. */
  private move() {
    for (let i = 0; i < NX; i++) {
      this.ix[i] = wrap(this.cx + i - NX / 2, NX);
      this.iz[i] = wrap(this.cz + i - NX / 2, NX) * NY;
    }
    for (let i = 0; i < NY; i++) this.iy[i] = wrap(this.cy + i - 4, NY);
    const D = this.data;
    this.todoN = this.todoAt = this.againN = this.againAt = this.round = 0;
    for (let s = 0; s < N; s++) {
      const i = this.at(s);
      if (this.known(s)) {
        if (this.rough[i]) this.again[this.againN++] = s;
        continue;
      }
      this.todo[this.todoN++] = s;
      D[i * 4] = D[i * 4 + 3] = 255;
      D[i * 4 + 1] = D[i * 4 + 2] = 128;
      this.dirty = true;
    }
  }
  private cast(i: number, x: number, y: number, z: number) {
    const D = this.data,
      o = i * 4,
      h = this.ground(x, z);
    if (y < h + 0.3 && y > h - 2.6) y = h + 0.3;
    let v = 0,
      dx = 0,
      dz = 0;
    for (let a = 0; a < DIRS.length; a++) {
      const d = DIRS[a],
        far = this.phys.far(x, y, z, this.dirs[a], REACH, SOLID);
      if (far >= 0) {
        if (far < 0.001) {
          D[o] = D[o + 1] = D[o + 2] = D[o + 3] = 0;
          return;
        }
        continue;
      }
      v += W[a];
      dx += d[0] * W[a];
      dz += d[2] * W[a];
    }
    const k = v < WS * 0.93 && this.phys.far(x, y, z, this.up, REACH, SOLID) >= 0 ? 128 : 255;
    D[o] = (v / WS) * k;
    D[o + 1] = THREE.MathUtils.clamp(0.5 + (dx / WS) * 1.1, 0, 1) * k;
    D[o + 2] = THREE.MathUtils.clamp(0.5 + (dz / WS) * 1.1, 0, 1) * k;
    D[o + 3] = k;
  }
  /** Light at one point looking one way, 0..1; the same sum as in the shader. */
  see(p: THREE.Vector3, d: THREE.Vector3) {
    const gx = Math.round(p.x / STEP),
      gy = Math.round(p.y / STEP),
      gz = Math.round(p.z / STEP),
      i = this.index(gx, gy, gz),
      k = i * 3,
      K = this.key,
      D = this.data;
    if (K[k] !== gx || K[k + 1] !== gy || K[k + 2] !== gz || !D[i * 4 + 3]) return 1;
    const a = D[i * 4 + 3];
    return THREE.MathUtils.clamp((D[i * 4] + ((D[i * 4 + 1] - a / 2) * d.x + (D[i * 4 + 2] - a / 2) * d.z) * 2) / a, 0, 1);
  }
}
/** f = 1 in the open; needs world position p and world normal n. */
export const PROBE_GLSL = /* glsl */ `
uniform mediump sampler3D tProbe; uniform vec4 gProbe;
float uGOpen(vec3 p, vec3 n){ if(gProbe.w<.5) return 1.; vec3 q=p+n*.75; vec3 r=abs(q-gProbe.xyz)/vec3(${((NX / 2 - 1.5) * STEP).toFixed(2)},${((NY / 2 - 1) * STEP).toFixed(2)},${((NX / 2 - 1.5) * STEP).toFixed(2)}); float e=max(r.x,max(r.y,r.z)); if(e>=1.) return 1.; vec4 s=texture(tProbe,q/vec3(${(NX * STEP).toFixed(3)},${(NY * STEP).toFixed(3)},${(NX * STEP).toFixed(3)})+vec3(${(0.5 / NX).toFixed(6)},${(0.5 / NY).toFixed(6)},${(0.5 / NX).toFixed(6)}));
  vec3 k=s.rgb/max(s.a,.01); float f=mix(.45,clamp(k.r+dot(k.gb*2.-1.,n.xz),0.,1.),smoothstep(0.,.2,s.a)); return mix(f,1.,smoothstep(.78,1.,e)); }
/* 0 under a roof, 1 where rain and snow can fall */
float uGFall(vec3 p){ if(gProbe.w<.5) return 1.; vec3 r=abs(p-gProbe.xyz)/vec3(${((NX / 2 - 1.5) * STEP).toFixed(2)},${((NY / 2 - 1) * STEP).toFixed(2)},${((NX / 2 - 1.5) * STEP).toFixed(2)}); float e=max(r.x,max(r.y,r.z)); if(e>=1.) return 1.; return max(smoothstep(.55,.85,texture(tProbe,p/vec3(${(NX * STEP).toFixed(3)},${(NY * STEP).toFixed(3)},${(NX * STEP).toFixed(3)})+vec3(${(0.5 / NX).toFixed(6)},${(0.5 / NY).toFixed(6)},${(0.5 / NX).toFixed(6)})).a),smoothstep(.78,1.,e)); }`;
