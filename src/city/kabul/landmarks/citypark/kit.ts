/** Painted metal and fibreglass of the park: shapes with a colour, a gloss and a light of their own at each corner, all in one material. Lamps are points of light in one draw call. */
import * as THREE from 'three';
import type { Lod } from '../khishti/mesh';
export type V = [number, number, number];
export interface Paint {
  /** sRGB */ c: number;
  /** shines by itself at night, 0 to 1 */ glow?: number;
  /** 0 mirror, 1 dull */ rough?: number;
}
export type Ink = number | Paint;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a: V): V => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
export class Kit {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private k: number[] = [];
  private i: number[] = [];
  private m: THREE.Matrix4 | null = null;
  private q = new THREE.Vector3();
  private inks = new Map<number, V>();
  constructor(public lod: Lod) {}
  /** Everything in f is turned by yaw and moved to x, y, z. */
  at(x: number, y: number, z: number, yaw: number, f: () => void, tilt = 0) {
    const old = this.m,
      m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, tilt, 'YZX')).setPosition(x, y, z);
    this.m = old ? old.clone().multiply(m) : m;
    f();
    this.m = old;
  }
  v(p: V, n: V, ink: Ink) {
    const o = typeof ink === 'number' ? { c: ink } : ink,
      { q, m } = this;
    let l = this.inks.get(o.c);
    if (!l) this.inks.set(o.c, (l = [16, 8, 0].map((b) => Math.round(Math.sqrt(new THREE.Color().setRGB(((o.c >> b) & 255) / 255, 0, 0, THREE.SRGBColorSpace).r) * 255)) as V));
    q.set(...p);
    if (m) q.applyMatrix4(m);
    this.p.push(q.x, q.y, q.z);
    q.set(...n);
    if (m) q.transformDirection(m);
    this.n.push(q.x, q.y, q.z);
    this.c.push(...l);
    this.k.push((o.glow ?? 0) * 255, (o.rough ?? 0.45) * 255);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.i.push(a, b, c);
  }
  /** Flat, corners against the clock as seen from outside. */
  face(l: V[], ink: Ink) {
    const n: V = [0, 0, 0];
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    });
    if (Math.hypot(...n) < 1e-9) return;
    const u = unit(n),
      at = l.map((p) => this.v(p, u, ink));
    for (let i = 2; i < l.length; i++) this.tri(at[0], at[i - 1], at[i]);
  }
  /** The same seen from both sides. */
  sheet(l: V[], ink: Ink, back: Ink = ink) {
    this.face(l, ink);
    this.face([...l].reverse(), back);
  }
  /** Middle and half sizes. */
  box(x: number, y: number, z: number, a: number, b: number, c: number, ink: Ink, yaw = 0, top: Ink = ink) {
    const C = Math.cos(yaw),
      S = Math.sin(yaw),
      q = (i: number, j: number, k: number): V => [x + i * a * C + k * c * S, y + j * b, z - i * a * S + k * c * C];
    for (const [i, k] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) this.face([q(i - k, -1, k + i), q(i + k, -1, k - i), q(i + k, 1, k - i), q(i - k, 1, k + i)], ink);
    this.face([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], top);
    this.face([q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)], ink);
  }
  /** Round, from a to b, as thick there as r and s. */
  tube(a: V, b: V, r: number, ink: Ink, seg = [8, 5, 3][this.lod], s = r, caps = false) {
    const w = unit(sub(b, a)),
      e = unit(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)),
      f = cross(w, e),
      ring = (o: V, r: number) =>
        Array.from({ length: seg + 1 }, (_, i) => {
          const g = (i / seg) * 2 * Math.PI,
            n: V = [0, 1, 2].map((k) => e[k] * Math.cos(g) + f[k] * Math.sin(g)) as V;
          return this.v([o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r], n, ink);
        }),
      A = ring(a, r),
      B = ring(b, s);
    for (let i = 0; i < seg; i++) {
      this.tri(A[i], A[i + 1], B[i + 1]);
      this.tri(A[i], B[i + 1], B[i]);
    }
    if (caps)
      for (const [o, R, d] of [[a, r, -1], [b, s, 1]] as [V, number, number][]) {
        const l = Array.from({ length: seg }, (_, i): V => {
          const g = ((d * i) / seg) * 2 * Math.PI;
          return [0, 1, 2].map((k) => o[k] + (e[k] * Math.cos(g) + f[k] * Math.sin(g)) * R) as V;
        });
        this.face(l, ink);
      }
  }
  /** Turned round an upright axis: radius, height pairs from below, a colour for each band or one for all; `ink` may also ask the place round it. Edges stay sharp. */
  turned(x: number, z: number, prof: number[], seg: number, ink: Ink | ((band: number, i: number) => Ink), a0 = 0, squash = 1) {
    for (let j = 0; j + 3 < prof.length; j += 2) {
      const [r0, y0, r1, y1] = prof.slice(j, j + 4),
        l = Math.hypot(r1 - r0, y1 - y0) || 1,
        [nr, ny] = [(y1 - y0) / l, (r0 - r1) / l];
      for (let i = 0; i < seg; i++) {
        const o = typeof ink === 'function' ? ink(j / 2, i) : ink,
          at = (k: number, r: number, y: number) => {
            const g = a0 + (k / seg) * 2 * Math.PI;
            return this.v([x + Math.sin(g) * r, y, z + Math.cos(g) * r * squash], [Math.sin(g) * nr, ny, Math.cos(g) * nr], o);
          },
          q = [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)];
        if (r0 > 1e-4) this.tri(q[0], q[1], q[2]);
        if (r1 > 1e-4) this.tri(q[0], q[2], q[3]);
      }
    }
  }
  /** A skin over rows of points, smooth; `ink` of each square, null leaves a hole. flip: seen from the other side. */
  skin(rows: V[][], ink: (j: number, i: number) => Ink | null, flip = false) {
    const N = rows.map((r, j) =>
      r.map((_, i) => {
        const a = rows[Math.max(0, j - 1)][i],
          b = rows[Math.min(rows.length - 1, j + 1)][i],
          wrap = Math.hypot(...sub(r[0], r[r.length - 1])) < 1e-4,
          m = r.length - 1,
          c = r[i ? i - 1 : wrap ? m - 1 : 0],
          d = r[i < m ? i + 1 : wrap ? 1 : m],
          n = unit(cross(sub(d, c), sub(b, a)));
        return (flip ? n : n.map((e) => -e)) as V;
      }),
    );
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i + 1 < rows[j].length; i++) {
        const o = ink(j, i);
        if (o === null) continue;
        const q = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]].map(([a, b]) => this.v(rows[a][b], N[a][b], o));
        if (flip) q.reverse();
        this.tri(q[0], q[1], q[2]);
        this.tri(q[0], q[2], q[3]);
      }
  }
  get size() {
    return this.i.length / 3;
  }
  raw() {
    return { p: new Float32Array(this.p), i: new Uint32Array(this.i) };
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(Uint8Array.from(this.c), 3, true));
    g.setAttribute('aK', new THREE.BufferAttribute(Uint8Array.from(this.k), 2, true));
    g.setIndex(this.i);
    return g;
  }
}
/** how far the lights of the park are up, 0 to 1 */ export const lit = { value: 0 };
/** What is pure white takes the colour of its instance. within: a closed room, no sun and some light from its windows. */
export function gloss(within = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name: 'citypark' });
  m.userData.snow = true;
  m.shadowSide = THREE.DoubleSide;
  m.customProgramCacheKey = () => (within ? 'citypark within' : 'citypark');
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = lit;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute vec2 aK; varying vec3 vT; varying vec2 vK;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=aT*aT; vK=aK;\n#ifdef USE_INSTANCING_COLOR\n if(min(aT.r,min(aT.g,aT.b))>.99) vT=instanceColor;\n#endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vT; varying vec2 vK; uniform float uLit;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb=vT; gWearK.z=' + (within ? '0.' : '.45') + '; /* painted and wiped: less of the city\'s dirt (core/wear.ts) */')
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vK.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vT*vK.x*uLit*1.5;');
    if (within) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=.04; reflectedLight.directSpecular*=0.; reflectedLight.indirectDiffuse*=1.25;');
  };
  return m;
}
export interface Lamp {
  at: V;
  c: number;
  /** metres */ size: number;
  /** runs along with its neighbours: seconds of a round and its place in it, 0 to 1 */ run?: [number, number];
}
/** Bulbs: never smaller than a dot and a half, so that the wheel shines across the city. */
export function lamps(l: Lamp[]) {
  const g = new THREE.BufferGeometry(),
    c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((q) => q.at), 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(l.flatMap((q) => c.setHex(q.c).toArray()), 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(l.flatMap((q) => [q.size, ...(q.run ?? [0, 0])]), 3));
  const m = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.customProgramCacheKey = () => 'citypark-lamps';
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = lit;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aC,aL; varying vec4 vL; uniform float uLit,gTime;')
      .replace(
        'gl_PointSize = size;',
        `float dd=-mvPosition.z, want=aL.x*1100./dd; gl_PointSize=clamp(want,2.2,60.); float on=aL.y>0.?.25+.75*smoothstep(.45,.6,abs(fract(gTime/aL.y-aL.z)-.5)*2.):1.;
         vL=vec4(aC,on*uLit*clamp(want/1.1,.12,1.)*clamp(2400./dd,.25,1.)); if(uLit<.01) gl_Position=vec4(2.,2.,2.,1.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vL;')
      .replace('#include <color_fragment>', 'float rr=length(gl_PointCoord-.5)*2.; diffuseColor.rgb=mix(vL.rgb,vec3(1.,.95,.85),smoothstep(.4,.0,rr)*.6)*3.2; diffuseColor.a*=vL.a*pow(max(0.,1.-rr),1.7);');
  };
  const p = new THREE.Points(g, m);
  p.renderOrder = 3;
  p.name = 'citypark lamps';
  return p;
}
