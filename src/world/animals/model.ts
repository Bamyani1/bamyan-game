import * as THREE from 'three';
import type { Game } from '../../core/types';
import { FPS, Skel, type BoneDef, type Build, type Clip, type Pose } from './clips';
import { get } from '../../core/get';
export type Beastly = 'sheep' | 'goat' | 'donkey' | 'cow' | 'dog' | 'horse' | 'cat' | 'fox' | 'pika' | 'ibex';
/** Colours are linear. base coat, light patches, dark patches; grow moves the edge of the light patches (-1 none .. 1 all). */
export interface Coat {
  base: [number, number, number];
  light: [number, number, number];
  dark: [number, number, number];
  grow: number;
  dirt: number;
}
const c = (h: number) => {
    const k = new THREE.Color(h);
    return [k.r, k.g, k.b] as [number, number, number];
  },
  coat = (b: number, l: number, d: number, grow = 0, dirt = 0.5): Coat => ({ base: c(b), light: c(l), dark: c(d), grow, dirt });
export const COATS: Record<Beastly, Coat[]> = {
  // as in photos from Bamyan and Kabul: reddish brown, black and pied sheep, oatmeal ones with a brown face; small dark cattle
  sheep: [
    coat(0x584538, 0xd2c4aa, 0x2c1a12, -0.3),
    coat(0x2a211d, 0xd6cab2, 0x15100e, -0.3),
    coat(0x9c8868, 0xc9b792, 0x4a3324, -0.4),
    coat(0x35271f, 0xd9ccb2, 0x1c110c, -0.35),
    coat(0x2c2320, 0xcfc4ae, 0x17110f, 0.32),
    coat(0xbcae90, 0xd8ccb2, 0x5a3e2a, -0.4),
    coat(0x7d6f62, 0xc9bda5, 0x2f2723, 0.1),
    coat(0x6c5746, 0xd4c3a4, 0x3a2216, -0.6),
  ],
  goat: [
    coat(0x221d1b, 0x5a4434, 0x0f0c0b, -0.25),
    coat(0x211c1a, 0xcfc5b4, 0x0f0c0b, 0.3),
    coat(0x4c3a2d, 0xb39a7a, 0x20140d, -0.25),
    coat(0x6f6963, 0xbdb3a3, 0x231f1d, 0.12),
    coat(0xb4a894, 0xd2c8b5, 0x5a4a3c, -0.2, 0.8),
    coat(0x2a2422, 0x8d8378, 0x0f0c0b, 0.1),
  ],
  donkey: [
    coat(0x7d7064, 0xc4b8a6, 0x2a211c),
    coat(0x39302b, 0xb0a292, 0x120e0c),
    coat(0xa59a8c, 0xcfc6b7, 0x3f342d),
    coat(0xc9beae, 0xd8d0c4, 0x8a7763, 0, 0.9),
    coat(0x5f4a3a, 0xbcab95, 0x1f1713),
    coat(0x4a403a, 0xb9ab9a, 0x171210),
  ],
  cow: [
    coat(0x2c1f18, 0x7d6a55, 0x0f0a08, -0.35),
    coat(0x1d1816, 0x8f8372, 0x0b0908, -0.4),
    coat(0x8b7558, 0xb7a68a, 0x2a1e17, -0.35),
    coat(0x40302a, 0xa08c72, 0x1a0f0a, -0.35),
    coat(0x211b19, 0xcfc5b2, 0x0c0a09, 0),
    coat(0x5e4636, 0xb39e82, 0x28170e, -0.4),
  ],
  dog: [
    coat(0xb39a74, 0xd9ccb0, 0x33271e, -0.2),
    coat(0xcbbb9c, 0xe0d6bf, 0x5a4836, 0.1),
    coat(0x2f2825, 0xb8a284, 0x15100e, -0.15),
    coat(0x8a6c48, 0xcdb892, 0x231913, -0.25),
    coat(0x6f6860, 0xc4bbab, 0x241f1c, 0),
  ],
  horse: [coat(0x5c3420, 0x6d4028, 0x140d0a, -1), coat(0x8b8178, 0xb5aca2, 0x2e2926), coat(0x2d1d15, 0x3a271c, 0x0c0807, -1)],
  cat: [coat(0x8a7252, 0xcdbd9e, 0x3a2c1f), coat(0xb07038, 0xdcc6a0, 0x7a4319), coat(0x201c1a, 0xcfc6b8, 0x100d0c)],
  fox: [coat(0x8f6440, 0xd2c6b0, 0x241812, 0, 0.7), coat(0x9c6a42, 0xd6cab4, 0x2c1c14, 0, 0.7)],
  pika: [coat(0x7a5f45, 0xbfa784, 0x4a3626, 0, 0.8), coat(0x8a7258, 0xc9b594, 0x55402e, 0, 0.8)],
  ibex: [coat(0x705740, 0xc4b396, 0x2b1f17, 0, 0.8), coat(0x5e4836, 0xb09c80, 0x241a14, 0, 0.8), coat(0x86704f, 0xcdbfa6, 0x3a2a20, 0, 0.8)],
};
export const BUILD: Record<Beastly, Build> = {
  sheep: { graze: [0.88, 0.62, -0.3] },
  goat: { graze: [0.95, 0.68, -0.3] },
  donkey: { graze: [0.86, 0.6, -0.32] },
  cow: { graze: [0.72, 0.5, -0.16] },
  horse: { graze: [0.95, 0.62, -0.34] },
  dog: { graze: [0.6, 0.45, 0.1], paw: true, tailUp: 0.1 },
  cat: { graze: [0.4, 0.3, 0.1], paw: true, tailUp: 0.2 },
  fox: { graze: [0.4, 0.3, 0.1], paw: true, tailUp: 0.05 },
  pika: { graze: [0.3, 0.2, 0.1], paw: true },
  ibex: { graze: [0.95, 0.68, -0.3] },
};
/** Coats whose colours run into each other. */
const SOFT = new Set<Beastly>(['donkey', 'goat', 'dog', 'horse', 'fox', 'cat', 'pika', 'ibex']);
/** Hair: length in metres, layers, strand width in metres, how much it hangs. */
const HAIR: Partial<Record<Beastly, { len: number; n: number; w: number; droop: number; curl: number }>> = {
  sheep: { len: 0.034, n: 5, w: 0.0075, droop: 0.5, curl: 1 },
  goat: { len: 0.055, n: 5, w: 0.0048, droop: 1.15, curl: 0 },
  dog: { len: 0.026, n: 5, w: 0.0036, droop: 0.9, curl: 0 },
};
/** Coat of the light meshes: how fine across and along the body, how strong. */
const DETAIL: Partial<Record<Beastly, [number, number, number]>> = { sheep: [1.5, 1.35, 0.62], goat: [2.2, 0.32, 0.6], dog: [1.9, 0.8, 0.4] };
const CLIPS: Clip[] = ['idle', 'walk', 'trot', 'run', 'graze', 'drink', 'chew', 'alert', 'lie', 'sleep', 'sit', 'scratch', 'shake', 'roll', 'kick'];
export interface ClipInfo {
  row: number;
  n: number;
  dur: number;
  speed: number;
}
export interface Model {
  kind: Beastly;
  skel: Skel;
  near: THREE.BufferGeometry;
  /** skin the hair grows on */ skin: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  low: THREE.BufferGeometry;
  /** low without its hair */ shade: THREE.BufferGeometry;
  fur: THREE.BufferGeometry | null;
  boneTex: THREE.DataTexture;
  clips: Record<Clip, ClipInfo>;
  mapA: THREE.Texture | null;
  mapB: THREE.Texture | null;
  radius: number;
  height: number;
  inv: THREE.Matrix4[];
  clip(name: Clip): THREE.AnimationClip;
}
const cache = new Map<string, Promise<Model | null>>();
export const model = (g: Game, k: Beastly) => {
  let p = cache.get(k);
  if (!p)
    cache.set(
      k,
      (p = read(g, k).catch((e) => {
        console.warn('missing animal', k, e);
        return null;
      })),
    );
  return p;
};
async function read(g: Game, kind: Beastly): Promise<Model> {
  const base = g.assets.base + 'animals/',
    r = await get(`${base}${kind}.bin`);
  if (!r.ok) throw new Error(String(r.status));
  const buf = await r.arrayBuffer(),
    hl = new DataView(buf).getUint32(0, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as {
      bones: BoneDef[];
      lods: (Record<string, [number, number, string]> & { solid?: number })[];
    },
    o0 = 4 + hl;
  const size: Record<string, [number, boolean]> = {
      position: [3, false],
      normal: [4, true],
      uv: [2, true],
      skinIndex: [4, false],
      skinWeight: [4, true],
      pa: [4, true],
      pb: [4, true],
    },
    geo = (l: Record<string, [number, number, string] | number | undefined>) => {
      const q = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(l)) {
        if (!Array.isArray(v)) continue;
        const [o, n, t] = v;
        const T = t === 'float32' ? Float32Array : t === 'int8' ? Int8Array : t === 'uint16' ? Uint16Array : Uint8Array,
          a = new T(buf, o0 + o, n);
        if (k === 'index') q.setIndex(new THREE.BufferAttribute(a, 1));
        else q.setAttribute(k, new THREE.BufferAttribute(a, size[k][0], size[k][1]));
      }
      q.computeBoundingSphere();
      q.computeBoundingBox();
      return q;
    };
  const near = geo(h.lods[0]),
    skin = geo(h.lods[1]),
    far = h.lods[2] ? geo(h.lods[2]) : skin,
    low = h.lods[3] ? geo(h.lods[3]) : far,
    shade = low.clone(),
    skel = new Skel(h.bones, BUILD[kind]),
    N = h.bones.length;
  /* locks of hair would shade the skin they grow on */ if (h.lods[3]?.solid)
    shade.setIndex(new THREE.BufferAttribute((low.index!.array as Uint16Array).slice(0, h.lods[3].solid), 1));
  const [mapA, mapB] = await Promise.all([
    g.assets.texture(`animals/${kind}_a.webp`, false, false, false),
    g.assets.texture(`animals/${kind}_b.webp`, true, false, false),
  ]);
  // Every clip, every frame, every bone: three texels each.
  const clips = {} as Record<Clip, ClipInfo>;
  let row = 0;
  for (const k of CLIPS) {
    const dur = skel.dur(k),
      n = Math.max(12, Math.round(dur * (dur > 4 ? FPS / 2 : FPS)));
    clips[k] = { row, n, dur, speed: skel.speed(k) };
    row += n + 1;
  }
  const data = new Float32Array(N * 3 * 4 * row),
    rig = bones(h.bones),
    inv = h.bones.map((b) => new THREE.Matrix4().makeTranslation(-b[2][0], -b[2][1], -b[2][2])),
    m = new THREE.Matrix4();
  const pose = (q: Pose) => {
    skel.apply(q, (i, a, mv) => {
      rig[i].quaternion.copy(a);
      if (mv) rig[i].position.copy(rig[i].userData.p).add(mv);
    });
    rig[0].updateMatrixWorld(true);
  };
  for (const k of CLIPS) {
    const c = clips[k];
    for (let f = 0; f <= c.n; f++) {
      pose(skel.pose(k, (f % c.n) / c.n));
      for (let b = 0; b < N; b++) {
        m.multiplyMatrices(rig[b].matrixWorld, inv[b]);
        const e = m.elements,
          o = ((c.row + f) * N * 3 + b * 3) * 4;
        for (let q = 0; q < 3; q++) {
          data[o + q * 4] = e[q];
          data[o + q * 4 + 1] = e[4 + q];
          data[o + q * 4 + 2] = e[8 + q];
          data[o + q * 4 + 3] = e[12 + q];
        }
      }
    }
  }
  const boneTex = new THREE.DataTexture(data, N * 3, row, THREE.RGBAFormat, THREE.FloatType);
  boneTex.needsUpdate = true;
  const bb = near.boundingBox!;
  const anims = new Map<Clip, THREE.AnimationClip>();
  const clip = (name: Clip) => {
    let a = anims.get(name);
    if (!a) {
      const c = clips[name],
        n = c.n,
        t = new Float32Array(n + 1),
        qs = h.bones.map(() => new Float32Array((n + 1) * 4)),
        ps = new Float32Array((n + 1) * 3),
        hi = skel.idx.get('hips')!;
      for (let f = 0; f <= n; f++) {
        t[f] = (f / n) * c.dur;
        pose(skel.pose(name, (f % n) / n));
        rig.forEach((b, i) => {
          b.quaternion.toArray(qs[i], f * 4);
          if (f) {
            let d = 0;
            for (let e = 0; e < 4; e++) d += qs[i][f * 4 + e] * qs[i][f * 4 - 4 + e];
            if (d < 0) for (let e = 0; e < 4; e++) qs[i][f * 4 + e] *= -1;
          }
        });
        rig[hi].position.toArray(ps, f * 3);
      }
      a = new THREE.AnimationClip(name, c.dur, [
        ...h.bones.map((b, i) => new THREE.QuaternionKeyframeTrack(b[0] + '.quaternion', t as never, qs[i] as never)),
        new THREE.VectorKeyframeTrack('hips.position', t as never, ps as never),
      ]);
      anims.set(name, a);
    }
    return a;
  };
  return {
    kind,
    skel,
    near,
    skin,
    far,
    low,
    shade,
    fur: HAIR[kind] ? hair(skin, HAIR[kind]!.n) : null,
    boneTex,
    clips,
    mapA,
    mapB,
    radius: Math.max(near.boundingSphere!.radius, 0.2),
    height: bb.max.y,
    inv,
    clip,
  };
}
/** Joints with no turn at rest, so that a joint turns about the animal's own axes. */
export function bones(d: BoneDef[]) {
  const b = d.map((q) => {
    const o = new THREE.Bone();
    o.name = q[0];
    return o;
  });
  d.forEach((q, i) => {
    const p = q[1];
    b[i].position.set(q[2][0] - (p >= 0 ? d[p][2][0] : 0), q[2][1] - (p >= 0 ? d[p][2][1] : 0), q[2][2] - (p >= 0 ? d[p][2][2] : 0));
    b[i].userData.p = b[i].position.clone();
    if (p >= 0) b[p].add(b[i]);
  });
  return b;
}
/** The far mesh n times over, without the bald faces; `layer` runs from the skin to the tips. */
function hair(src: THREE.BufferGeometry, n: number) {
  const ix = src.index!.array,
    pa = src.attributes.pa.array,
    keep: number[] = [];
  for (let i = 0; i < ix.length; i += 3) if (pa[ix[i] * 4 + 3] + pa[ix[i + 1] * 4 + 3] + pa[ix[i + 2] * 4 + 3] > 40) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const V = src.attributes.position.count,
    g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'pa']) {
    const a = src.attributes[k] as THREE.BufferAttribute,
      T = a.array.constructor as Float32ArrayConstructor,
      o = new T(a.array.length * n);
    for (let i = 0; i < n; i++) o.set(a.array, i * a.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized));
  }
  const l = new Uint8Array(V * n * 4);
  for (let i = 0; i < n; i++) for (let v = 0; v < V; v++) l[(i * V + v) * 4] = Math.round(((i + 0.6) / n) * 255);
  g.setAttribute('layer', new THREE.BufferAttribute(l, 4, true));
  const I = new Uint32Array(keep.length * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < keep.length; k++) I[i * keep.length + k] = keep[k] + i * V;
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
let strandT: THREE.DataTexture | null = null;
/** R: height of the strand at this place (dots of many sizes), G: curls. Tiles; 32 strands a side. */
function strands() {
  if (strandT) return strandT;
  const N = 256,
    M = 32,
    d = new Uint8Array(N * N * 4),
    s = new Float32Array(M * M * 3);
  let q = 77;
  const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < s.length; i++) s[i] = R();
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * M,
        v = (y / N) * M;
      let b = 0;
      for (let a = -1; a <= 1; a++)
        for (let e = -1; e <= 1; e++) {
          const i = Math.floor(u) + a,
            j = Math.floor(v) + e,
            o = (((j + M) % M) * M + ((i + M) % M)) * 3,
            dx = u - i - s[o],
            dy = v - j - s[o + 1],
            r = Math.hypot(dx, dy);
          b = Math.max(b, (0.45 + 0.55 * s[o + 2]) * (1 - (r / 0.72) ** 2));
        }
      const o = (y * N + x) * 4;
      d[o] = 255 * Math.max(0, b);
      d[o + 1] = 127 + 127 * Math.sin((u + 0.8 * Math.sin((v / M) * 25.13)) * 1.178) * Math.sin(v * 1.178);
      d[o + 3] = 255;
    }
  strandT = new THREE.DataTexture(d, N, N);
  strandT.wrapS = strandT.wrapT = THREE.RepeatWrapping;
  strandT.magFilter = THREE.LinearFilter;
  strandT.minFilter = THREE.LinearMipmapLinearFilter;
  strandT.generateMipmaps = true;
  strandT.anisotropy = 4;
  strandT.needsUpdate = true;
  return strandT;
}
/** Metres of skin for one unit of uv. */
function perUv(g: THREE.BufferGeometry) {
  const p = g.attributes.position,
    u = g.attributes.uv,
    ix = g.index!.array,
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  let A = 0,
    U = 0;
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]);
    b.fromBufferAttribute(p, ix[i + 1]).sub(a);
    c.fromBufferAttribute(p, ix[i + 2]).sub(a);
    A += b.cross(c).length() / 2;
    const x = u.getX(ix[i]),
      y = u.getY(ix[i]);
    U += Math.abs((u.getX(ix[i + 1]) - x) * (u.getY(ix[i + 2]) - y) - (u.getX(ix[i + 2]) - x) * (u.getY(ix[i + 1]) - y)) / 2;
  }
  return Math.sqrt(A / Math.max(1e-9, U));
}

export const INST = ['iA', 'iB', 'iC', 'iD'] as const;
type Part = 'near' | 'far' | 'fur' | 'depth';
const VERT = /* glsl */ `
#ifdef CROWD
attribute vec4 iA, iB, iC, iD; uniform highp sampler2D tBones; uniform float uBones; uniform vec4 uNeck;
mat4 row3(float r, float b){ int x = int(b) * 3, y = int(r); vec4 a = texelFetch(tBones, ivec2(x, y), 0), c = texelFetch(tBones, ivec2(x + 1, y), 0), d = texelFetch(tBones, ivec2(x + 2, y), 0); return mat4(a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1.); }
mat4 pose(float r){ mat4 m = row3(r, skinIndex.x) * skinWeight.x;
  if (skinWeight.y > 0.) m += row3(r, skinIndex.y) * skinWeight.y;
  #ifndef FAR
  if (skinWeight.z > 0.) m += row3(r, skinIndex.z) * skinWeight.z; if (skinWeight.w > 0.) m += row3(r, skinIndex.w) * skinWeight.w;
  #else
  m /= skinWeight.x + skinWeight.y;
  #endif
  return m; }
float turnOf(float b){ return b < 2.5 ? 0. : b < 3.5 ? .35 : b < 4.5 ? .7 : (b < 5.5 || b > 23.5) ? 1. : 0.; }
#else
uniform vec4 iB, iC, iD;
#ifdef USE_SKINNING
#endif
#endif
uniform float uH, uCold;
#ifndef DEPTH
attribute vec4 pa;
#ifndef FUR
attribute vec4 pb; varying vec4 vPb;
#endif
varying vec4 vPa, vB, vC, vD; varying vec3 vR;
#endif
#ifdef FUR
attribute vec4 layer; varying float vL; varying vec2 vFu; uniform vec4 uHair; uniform float uTile;
#endif
`;
/** Shared by all: uCold makes the coats thick for the winter, uFlakes lays falling snow on their backs. */
export const WINTER = { uCold: { value: 0 }, uFlakes: { value: 0 } };
/** Material for a herd (`crowd`) or for one animal with real joints. */
export function material(m: Model, part: Part, crowd: boolean, one?: Coat) {
  const H = HAIR[m.kind],
    nk = m.skel.bones[m.skel.idx.get('neck1')!][2];
  const U: Record<string, THREE.IUniform> = {
    tBones: { value: m.boneTex },
    uBones: { value: m.skel.bones.length },
    uNeck: { value: new THREE.Vector4(nk[0], nk[1], nk[2], 0) },
    tA: { value: m.mapA },
    tB: { value: m.mapB },
    tS: { value: strands() },
    uHair: { value: new THREE.Vector4(H?.len ?? 0, H?.droop ?? 0, H?.curl ?? 0, 0) },
    uTile: { value: H && part === 'fur' ? perUv(m.skin) / (32 * H.w) : 1 },
    uH: { value: m.height },
    uSoft: { value: SOFT.has(m.kind) ? 1 : 0 },
    uDet: { value: new THREE.Vector3(...(DETAIL[m.kind] ?? [0.9, 0.35, 0.22])) },
  };
  if (one)
    Object.assign(U, {
      iB: { value: new THREE.Vector4(...one.base, 0.37) },
      iC: { value: new THREE.Vector4(...one.light, one.grow) },
      iD: { value: new THREE.Vector4(...one.dark, one.dirt) },
    });
  const mat =
    part === 'depth'
      ? new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking })
      : new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const D = (mat.defines ??= {}) as Record<string, string>;
  if (crowd) D.CROWD = '';
  if (part === 'far' || part === 'depth') D.FAR = '';
  if (part === 'fur') D.FUR = '';
  D[part === 'depth' ? 'DEPTH' : 'BEAST'] = '';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, WINTER);
    const skin = /* glsl */ `
      vec3 rest = position;
      #ifdef DEPTH
        transformed -= normal * uH * .034 * smoothstep(.38, .52, position.y / uH); /* the light shadow mesh stays inside the skin */
      #endif
      #if !defined(DEPTH) && !defined(FUR)
        transformed += normal * uH * .016 * uCold * pa.w;
      #endif
      #ifdef FUR
        float ll = layer.x, hl = uHair.x * pa.w * (1. + .45 * uCold); vec3 fall = normalize(vec3(0., -1., -.45) - normal * dot(vec3(0., -1., -.45), normal)); vL = ll; vFu = uv * uTile; transformed += normal * uH * .009 * step(.06, pa.w); /* the hair starts above the finer skin */ transformed += (normal.xyz * (1. - .35 * uHair.y * ll) + fall * uHair.y * ll) * hl * ll;
      #endif
      #ifdef CROWD
        mat4 sk = pose(iA.x); if (iA.z > .001) sk = sk * (1. - iA.z) + pose(iA.y) * iA.z;
        transformed = (sk * vec4(transformed, 1.)).xyz; float tw = turnOf(skinIndex.x) * skinWeight.x + turnOf(skinIndex.y) * skinWeight.y; float ca = cos(iA.w * tw), sa = sin(iA.w * tw); vec3 np = (sk * vec4(uNeck.xyz, 1.)).xyz; vec3 dd = transformed - uNeck.xyz; transformed = uNeck.xyz + vec3(dd.x * ca + dd.z * sa, dd.y, dd.z * ca - dd.x * sa);
      #endif
      #ifndef DEPTH
        vR = rest; vPa = pa; vB = iB; vC = iC; vD = iD;
        #ifndef FUR
          vPb = pb;
        #endif
      #endif`;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + skin);
    if (crowd) {
      if (part !== 'depth')
        s.vertexShader = s.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
      { mat4 k = pose(iA.x); if (iA.z > .001) k = k * (1. - iA.z) + pose(iA.y) * iA.z; objectNormal = normalize(mat3(k) * objectNormal); float tw = turnOf(skinIndex.x) * skinWeight.x + turnOf(skinIndex.y) * skinWeight.y, ca = cos(iA.w * tw), sa = sin(iA.w * tw); objectNormal.xz = vec2(objectNormal.x * ca + objectNormal.z * sa, objectNormal.z * ca - objectNormal.x * sa); }`,
        );
      s.vertexShader = 'attribute vec4 skinIndex, skinWeight;\n' + s.vertexShader;
    }
    if (part === 'depth') return;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec4 vPa, vB, vC, vD; varying vec3 vR; uniform sampler2D tA, tB, tS; uniform float uH, uFlakes, uSoft; uniform vec3 uDet;
      #ifdef FUR
        varying float vL; varying vec2 vFu; uniform vec4 uHair;
      #else
        varying vec4 vPb;
      #endif
      #if !defined(FAR) && !defined(FUR)
        varying vec2 vU2;
      #endif
      float gGloss;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
      vec3 A = vPa.rgb; vec4 B = vec4(0.); float edge = .16; gGloss = 0.;
      #if !defined(FAR) && !defined(FUR)
        A = texture2D(tA, vU2).rgb; B = texture2D(tB, vU2); if (vU2.y > .97) { A = vPa.rgb; B = vec4(pow(vPb.rgb, vec3(2.2)), vPb.a); } /* ears, horns and locks of hair have no picture */ edge = mix(.13, .34, uSoft);
      #elif !defined(FUR)
        B = vec4(pow(vPb.rgb, vec3(2.2)), vPb.a);
      #endif
      vec2 np = vR.zy * vec2(2.1, 2.7) + vB.w * 17.; float n1 = texture2D(tS, np * .11 + vR.x * .13).g, n2 = texture2D(tS, vR.zx * .9 + vR.y * .7 + vB.w).r;
      float hairN = A.r;
      #if defined(FAR) && !defined(FUR)
        /* the light meshes have no picture: curls or strands from the shared noise, faded out where a strand is finer than a point */
        vec2 fq = vec2(vR.z + vR.x * .7, vR.y + vR.x * .35) * uDet.xy; float fin = fwidth(fq.x) + fwidth(fq.y), fl2 = texture2D(tS, fq).r, big = texture2D(tS, fq * .31 + .37).r; float wo = (fl2 - .52) * uDet.z * (1. - smoothstep(.05, .22, fin)) + (big - .52) * uDet.z * .55 * (1. - smoothstep(.15, .7, fin)); wo *= 1. - B.a; A.r = clamp(A.r + wo, .05, 1.);
      #endif
      #ifdef FUR
        float st = texture2D(tS, vFu + uHair.z * vL * vL * .035 * vec2(sin(vFu.y * 2.1), cos(vFu.x * 1.9))).r, cut = vL * 1.02; if (vPa.w < .06 || st * mix(.75, 1., vPa.w) < cut * .82 + .06) discard; hairN = .5 + (st - .5) * .1;
      #endif
      float li = clamp(A.g * (1. + min(vC.w, 0.)) + max(vC.w, 0.) * .5, 0., 1.); li = smoothstep(.5 - edge, .5 + edge, li + (hairN - .5) * mix(.55, .18, uSoft) * step(.02, li) * step(li, .98) + (n1 - .5) * (edge < .15 ? .06 : .2) * step(.03, li)); if (vC.w < -.99) li = 0.;
      vec3 co = mix(vB.rgb, vD.rgb, clamp(A.b, 0., 1.)); co = mix(co, vC.rgb, li);
      co *= .88 + .24 * n1; 
      #ifdef FUR
        co *= mix(.42, 1.22, vL) * (.8 + .4 * st); co *= .55 + .9 * A.r; co = mix(co, co * 1.25 + vec3(.012, .008, .004), vL * vL * .5);
      #else
        co *= .25 + 1.5 * A.r;
      #endif
      vec3 du = vec3(.33, .25, .17); float dz = clamp(1. - vR.y / (uH * .42), 0., 1.); co = mix(co, du * (.45 + .9 * A.r), vD.w * (.55 * dz * dz + .16) * (.4 + .9 * n2));
      gGloss = B.a * smoothstep(.92, 1., B.a) * step(B.r + B.g + B.b, .5) * (1. - smoothstep(.0, .06, uH * .12 - vR.y));
      #if !defined(FUR)
        co = mix(co, B.rgb * (.35 + 1.3 * A.r), B.a);
      #endif
      if (uFlakes > .01) co = mix(co, vec3(.78, .81, .86), uFlakes * .85 * smoothstep(.45, .85, dot(normalize(vNormal), (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) * smoothstep(.34, .60, n1 + uFlakes * .12) * (1. - B.a)); /* snow that fell on the back */
      diffuseColor.rgb = co;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, gGloss);')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
      #if !defined(FUR)
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(A.r), hy = dFdy(A.r), dt = dot(px, cross(py, normal)); vec3 gr = sign(dt) * (hx * cross(py, normal) + hy * cross(normal, px)); normal = normalize(abs(dt) * normal - gr * .0045 * (1. - B.a)); }
      #endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{ float rim = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.); outgoingLight *= 1. + .35 * rim * (1. - B.a); }
      #include <opaque_fragment>`,
      );
    if (part === 'near')
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vU2;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU2 = uv;');
  };
  /* only what changes the shader text; coats and maps are uniforms */ const key = `beast${part}${crowd}`;
  mat.customProgramCacheKey = () => key;
  return mat;
}
