import * as THREE from 'three';
import { RAPIER, SOLID, groups } from '../physics';
import type { Physics } from '../physics';
/** How much sky each spot near the camera sees, and from which side, found with rays against the solid world. Rooms, lanes and caves get dark by themselves and bright beside their doors.
 *  A block of points moves with the camera; a texture wraps around, so only new points are worked out. r: open part, gb: side the light comes from (x, z), a: 1 when known (r and gb are scaled by it). */
export const NX = 40, NY = 12, STEP = 1.35;
const N = NX * NX * NY, REACH = 16, DIRS: [number, number, number][] = [];
for (const [el, n, o] of [[0.14, 4, 0.4], [0.5, 6, 0], [1.0, 4, 0.7]] as const) for (let i = 0; i < n; i++) { const a = o + (i / n) * 6.28319; DIRS.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]); }
/** weight of each ray for a point that faces up a little more than sideways */
const W = DIRS.map((d) => 0.35 + d[1]), WS = W.reduce((a, b) => a + b, 0);
export class Probes {
  private data = new Uint8Array(N * 4); readonly tex = new THREE.Data3DTexture(this.data, NX, NY, NX); private key = new Int32Array(N * 3).fill(1 << 29); private order: Int8Array; private at = 0; private cx = 1e9; private cy = 0; private cz = 0; private dirty = false; private wait = 0; private age = 0;
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }); private grp = groups(0xffff, SOLID);
  /** Middle of the block, and 1 when it is in use. */ readonly centre = new THREE.Vector4(0, 0, 0, 0);
  constructor(private phys: Physics, private ground: (x: number, z: number) => number) {
    const t = this.tex; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    const o: [number, number, number][] = []; for (let y = 0; y < NY; y++) for (let z = 0; z < NX; z++) for (let x = 0; x < NX; x++) o.push([x - NX / 2, y - 4, z - NX / 2]); const d = (p: number[]) => p[0] * p[0] + p[1] * p[1] * 2 + p[2] * p[2]; o.sort((a, b) => d(a) - d(b)); this.order = Int8Array.from(o.flat());
  }
  private index(x: number, y: number, z: number) { const m = (v: number, n: number) => ((v % n) + n) % n; return (m(z, NX) * NY + m(y, NY)) * NX + m(x, NX); }
  /** ms: how long it may work in this frame */
  update(p: THREE.Vector3, ms: number, dt: number) {
    const x = Math.round(p.x / STEP), y = Math.round(p.y / STEP), z = Math.round(p.z / STEP); this.age += dt; this.wait -= dt;
    if (Math.abs(x - this.cx) + Math.abs(z - this.cz) > 1 || Math.abs(y - this.cy) > 1) { if (Math.abs(x - this.cx) + Math.abs(z - this.cz) > NX / 2) ms = Math.max(ms, 25); this.cx = x; this.cy = y; this.cz = z; this.at = 0; this.forget(); }
    this.centre.set(this.cx * STEP, (this.cy + 1.5) * STEP, this.cz * STEP, 1);
    if (this.at >= N && this.age > 6) { /* walls and rocks arrive while playing: look again at the nearest ones */ this.age = 0; for (let i = 0; i < 5000; i++) { const o = i * 3, k = this.index(this.cx + this.order[o], this.cy + this.order[o + 1], this.cz + this.order[o + 2]) * 3; this.key[k] = 1 << 29; } this.at = 0; }
    const end = performance.now() + ms; let n = 0;
    while (this.at < N) { const o = this.at++ * 3, gx = this.cx + this.order[o], gy = this.cy + this.order[o + 1], gz = this.cz + this.order[o + 2], i = this.index(gx, gy, gz), k = i * 3, K = this.key; if (K[k] === gx && K[k + 1] === gy && K[k + 2] === gz) continue; K[k] = gx; K[k + 1] = gy; K[k + 2] = gz; this.cast(i, gx * STEP, gy * STEP, gz * STEP); this.dirty = true; if ((++n & 7) === 0 && performance.now() > end) break; }
    if (this.dirty && this.wait <= 0) { this.tex.needsUpdate = true; this.dirty = false; this.wait = 0.05; }
  }
  /** Points that came into the block still hold what was true somewhere else, a dark room for example. Until it is their turn they count as open. */
  private forget() {
    const { order: O, key: K, data: D } = this; for (let o = 0; o < N * 3; o += 3) { const x = this.cx + O[o], y = this.cy + O[o + 1], z = this.cz + O[o + 2], i = this.index(x, y, z), k = i * 3; if (K[k] === x && K[k + 1] === y && K[k + 2] === z) continue; D[i * 4] = D[i * 4 + 3] = 255; D[i * 4 + 1] = D[i * 4 + 2] = 128; this.dirty = true; }
  }
  private cast(i: number, x: number, y: number, z: number) {
    const D = this.data, o = i * 4, h = this.ground(x, z), r = this.ray, w = this.phys.world; if (y < h + 0.3 && y > h - 2.6) y = h + 0.3; r.origin.x = x; r.origin.y = y; r.origin.z = z; let v = 0, dx = 0, dz = 0;
    for (let a = 0; a < DIRS.length; a++) { const d = DIRS[a]; r.dir.x = d[0]; r.dir.y = d[1]; r.dir.z = d[2]; const c = w.castRay(r, REACH, true, undefined, this.grp); if (c) { if (c.timeOfImpact < 0.001) { D[o] = D[o + 1] = D[o + 2] = D[o + 3] = 0; return; } continue; } v += W[a]; dx += d[0] * W[a]; dz += d[2] * W[a]; }
    D[o] = (v / WS) * 255; D[o + 1] = THREE.MathUtils.clamp(0.5 + (dx / WS) * 1.1, 0, 1) * 255; D[o + 2] = THREE.MathUtils.clamp(0.5 + (dz / WS) * 1.1, 0, 1) * 255; D[o + 3] = 255;
  }
  /** Light at one point looking one way, 0..1; the same sum as in the shader. */
  see(p: THREE.Vector3, d: THREE.Vector3) { const gx = Math.round(p.x / STEP), gy = Math.round(p.y / STEP), gz = Math.round(p.z / STEP), i = this.index(gx, gy, gz), k = i * 3, K = this.key, D = this.data; if (K[k] !== gx || K[k + 1] !== gy || K[k + 2] !== gz || !D[i * 4 + 3]) return 1; return THREE.MathUtils.clamp((D[i * 4] + ((D[i * 4 + 1] - 127.5) * d.x + (D[i * 4 + 2] - 127.5) * d.z) * 2) / 255, 0, 1); }
}
/** f = 1 in the open; needs world position p and world normal n. */
export const PROBE_GLSL = /* glsl */ `
uniform mediump sampler3D tProbe; uniform vec4 gProbe;
float uGOpen(vec3 p, vec3 n){ if(gProbe.w<.5) return 1.; vec3 q=p+n*.75; vec3 r=abs(q-gProbe.xyz)/vec3(${((NX / 2 - 1.5) * STEP).toFixed(2)},${((NY / 2 - 1) * STEP).toFixed(2)},${((NX / 2 - 1.5) * STEP).toFixed(2)}); float e=max(r.x,max(r.y,r.z)); if(e>=1.) return 1.; vec4 s=texture(tProbe,q/vec3(${(NX * STEP).toFixed(3)},${(NY * STEP).toFixed(3)},${(NX * STEP).toFixed(3)})+vec3(${(0.5 / NX).toFixed(6)},${(0.5 / NY).toFixed(6)},${(0.5 / NX).toFixed(6)}));
  vec3 k=s.rgb/max(s.a,.01); float f=mix(.45,clamp(k.r+dot(k.gb*2.-1.,n.xz),0.,1.),smoothstep(0.,.2,s.a)); return mix(f,1.,smoothstep(.78,1.,e)); }`;
