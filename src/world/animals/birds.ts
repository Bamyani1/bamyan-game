import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** The wild birds of the valley: one body whose proportions and plumage change from kind to kind, so any number of kinds is one material and one draw call.
 *  Which kinds live here, and where: Busuttil and Aye, Sandgrouse 31 (2009), for Band-e Amir and Ajar; see docs/credits. */
export type Bird =
  | 'sparrow'
  | 'magpie'
  | 'wagtail'
  | 'hoopoe'
  | 'crow'
  | 'swift'
  | 'chough'
  | 'martin'
  | 'redstart'
  | 'wheatear'
  | 'lark'
  | 'snowfinch'
  | 'chukar'
  | 'coot'
  | 'redshank';
/** what is drawn on the plumage besides the plain colours */
const M = {
  none: 0,
  /** dark cheek and a band over the breast */ lark: 1,
  /** dark line from the eye round the throat, bars on the flank */ chukar: 2,
  /** dark mask through the eye, dark end of the tail */ mask: 3,
  /** pale shield over the bill */ shield: 4,
  /** dark throat and breast */ bib: 5,
  /** streaks on the breast */ streak: 6,
  /** white bars over the wing */ bars: 7,
  /** dark throat only */ throat: 8,
  /** black head and breast round a white face */ face: 9,
};
interface Look {
  /** length from bill to tail in metres */ len: number;
  /** parts of the plain body */ tail: number;
  bill: number;
  crest: number;
  span: number;
  neck: number;
  fat: number;
  leg: number;
  mark: number;
  /** back, belly, wing tip, bill */ c: [number, number, number, number];
  /** leg, head, tail, mark */ d: [number, number, number, number];
  /** how thick the bill is, 0..1 */ thick?: number;
  /** metres at which it leaves */ shy: number;
  /** wing beats in a second */ flap: number;
  hop: number;
  /** metres a second in the air */ v: number;
  /** winters elsewhere */ away?: boolean;
  /** runs before it flies */ runs?: boolean;
}
export const BIRDS: Record<Bird, Look> = {
  sparrow: {
    len: 0.15,
    tail: 0.85,
    bill: 0.8,
    crest: 0,
    span: 0.9,
    neck: 0,
    fat: 1.05,
    leg: 0.9,
    mark: M.throat,
    c: [0x7a5a3a, 0xb9ab95, 0x3a2c20, 0x2e2925],
    d: [0x9a7a62, 0x7b6f62, 0x4a392a, 0x1c1815],
    shy: 4,
    flap: 13,
    hop: 1,
    v: 7,
  },
  magpie: {
    len: 0.46,
    tail: 2.9,
    bill: 1.2,
    crest: 0,
    span: 0.95,
    neck: 0.1,
    fat: 0.95,
    leg: 1.4,
    mark: M.bib,
    c: [0x14161b, 0xe6e2d8, 0xe4e2da, 0x111111],
    d: [0x141414, 0x0f1013, 0x12231f, 0x0f1013],
    thick: 0.6,
    shy: 9,
    flap: 5,
    hop: 1,
    v: 7,
  },
  wagtail: {
    len: 0.18,
    tail: 1.9,
    bill: 1,
    crest: 0,
    span: 0.9,
    neck: 0,
    fat: 0.88,
    leg: 1.25,
    mark: M.face,
    c: [0x777c80, 0xe6e3da, 0x25272a, 0x161616],
    d: [0x1a1a1a, 0x141414, 0x17181a, 0x141414],
    shy: 5,
    flap: 8,
    hop: 0,
    v: 7,
    away: true,
  },
  hoopoe: {
    len: 0.28,
    tail: 1.15,
    bill: 2.3,
    crest: 1,
    span: 1.05,
    neck: 0.15,
    fat: 0.85,
    leg: 0.8,
    mark: M.bars,
    c: [0xb98a62, 0xc99d76, 0x15130f, 0x3a3230],
    d: [0x5c5550, 0xc28e63, 0x17140f, 0xe8e0d0],
    shy: 8,
    flap: 4,
    hop: 0,
    v: 6,
    away: true,
  },
  crow: {
    len: 0.46,
    tail: 1,
    bill: 1.45,
    crest: 0,
    span: 1.1,
    neck: 0.1,
    fat: 1,
    leg: 1.2,
    mark: 0,
    c: [0x14151a, 0x16171c, 0x0c0d11, 0x0e0e0e],
    d: [0x101010, 0x131419, 0x0f1014, 0x0f0f0f],
    thick: 1,
    shy: 14,
    flap: 3.6,
    hop: 0,
    v: 9,
  },
  swift: {
    len: 0.17,
    tail: 0.85,
    bill: 0.25,
    crest: 0,
    span: 1.5,
    neck: -0.2,
    fat: 0.8,
    leg: 0,
    mark: 0,
    c: [0x2a2320, 0x352c27, 0x1f1a18, 0x111111],
    d: [0x111111, 0x3a312b, 0x231d1a, 0x111111],
    shy: 0,
    flap: 9,
    hop: 0,
    v: 14,
    away: true,
  },
  chough: {
    len: 0.38,
    tail: 1,
    bill: 1.6,
    crest: 0,
    span: 1.25,
    neck: 0.1,
    fat: 0.92,
    leg: 1.2,
    mark: 0,
    c: [0x111218, 0x121319, 0x0a0a0e, 0xb0301c],
    d: [0xb33a28, 0x101116, 0x0d0e12, 0x0f0f0f],
    thick: 0.35,
    shy: 16,
    flap: 3.4,
    hop: 0,
    v: 9,
  },
  martin: {
    len: 0.145,
    tail: 0.75,
    bill: 0.35,
    crest: 0,
    span: 1.35,
    neck: -0.2,
    fat: 0.85,
    leg: 0,
    mark: 0,
    c: [0x7a6a58, 0xc0ad97, 0x5a4c3e, 0x1a1815],
    d: [0x6a5a50, 0x7a6b5a, 0x66584a, 0x1a1815],
    shy: 0,
    flap: 6,
    hop: 0,
    v: 9,
    away: true,
  },
  redstart: {
    len: 0.14,
    tail: 1.05,
    bill: 0.9,
    crest: 0,
    span: 0.85,
    neck: 0,
    fat: 0.95,
    leg: 1.15,
    mark: M.bib,
    c: [0x3f3d3e, 0xa4532a, 0x35302d, 0x141414],
    d: [0x171717, 0x4a4849, 0xb0572a, 0x121214],
    shy: 6,
    flap: 10,
    hop: 1,
    v: 7,
    away: true,
  },
  wheatear: {
    len: 0.15,
    tail: 0.75,
    bill: 1.05,
    crest: 0,
    span: 0.9,
    neck: 0.1,
    fat: 0.95,
    leg: 1.3,
    mark: M.mask,
    c: [0x8f8f8c, 0xdcc9ab, 0x1c1a18, 0x141414],
    d: [0x171717, 0x92928f, 0xe8e4da, 0x141312],
    shy: 9,
    flap: 10,
    hop: 1,
    v: 8,
    away: true,
  },
  lark: {
    len: 0.17,
    tail: 0.95,
    bill: 0.8,
    crest: 0.45,
    span: 1,
    neck: 0,
    fat: 1,
    leg: 0.8,
    mark: M.lark,
    c: [0x97826b, 0xe3dccf, 0x5d4f42, 0x4c4a48],
    d: [0x2a2522, 0xd9cfb4, 0x3a322c, 0x16130f],
    shy: 7,
    flap: 9,
    hop: 0,
    v: 8,
  },
  snowfinch: {
    len: 0.15,
    tail: 0.85,
    bill: 0.9,
    crest: 0,
    span: 1,
    neck: 0,
    fat: 1.08,
    leg: 0.8,
    mark: M.throat,
    c: [0xa08a70, 0xd6c8b2, 0x54483c, 0x3c3630],
    d: [0x2c2722, 0xa99379, 0x6c5c4c, 0x4a3b2f],
    shy: 7,
    flap: 9,
    hop: 1,
    v: 8,
  },
  chukar: {
    len: 0.34,
    tail: 0.6,
    bill: 1.0,
    crest: 0,
    span: 0.72,
    neck: 0.35,
    fat: 1.28,
    leg: 1.0,
    mark: M.chukar,
    c: [0x8b8178, 0xc9a67f, 0x5e5148, 0xa52a1c],
    d: [0xb04436, 0x8a8a88, 0x8c5a40, 0x14110f],
    thick: 0.6,
    shy: 20,
    flap: 9,
    hop: 0,
    v: 11,
    runs: true,
  },
  coot: {
    len: 0.38,
    tail: 0.35,
    bill: 0.8,
    thick: 0.7,
    crest: 0,
    span: 0.8,
    neck: 0.2,
    fat: 1.5,
    leg: 0.8,
    mark: M.shield,
    c: [0x26282a, 0x2b2d2f, 0x1c1d1f, 0xe6ddd0],
    d: [0x7a8570, 0x101113, 0x202224, 0xeee9e0],
    shy: 14,
    flap: 6,
    hop: 0,
    v: 8,
  },
  redshank: {
    len: 0.27,
    tail: 0.65,
    bill: 1.6,
    crest: 0,
    span: 1.15,
    neck: 0.55,
    fat: 0.88,
    leg: 2.6,
    mark: M.streak,
    c: [0x77695a, 0xd6cdbd, 0x3a322b, 0x9a3420],
    d: [0xc2442a, 0x80705f, 0xb0a596, 0x4a3d32],
    shy: 18,
    flap: 7,
    hop: 0,
    v: 11,
    away: true,
  },
};
/** the plain body, bill to the front: z, height of the middle, half width, half height; its feet stand at 0 */
const ST: [number, number, number, number][] = [
  [-0.44, 0.355, 0.03, 0.022],
  [-0.36, 0.352, 0.082, 0.062],
  [-0.22, 0.362, 0.146, 0.128],
  [-0.04, 0.385, 0.186, 0.18],
  [0.1, 0.42, 0.184, 0.19],
  [0.2, 0.485, 0.15, 0.164],
  [0.265, 0.56, 0.12, 0.13],
  [0.325, 0.615, 0.115, 0.118],
  [0.385, 0.63, 0.1, 0.098],
  [0.432, 0.622, 0.062, 0.058],
  [0.462, 0.612, 0.03, 0.028],
];
const along = (n: number) => {
  const c = new THREE.CatmullRomCurve3(ST.map((s) => new THREE.Vector3(s[0], s[1], 0))),
    r = new THREE.CatmullRomCurve3(ST.map((s) => new THREE.Vector3(s[2], s[3], 0)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n,
      p = c.getPoint(u),
      q = r.getPoint(u),
      t = c.getTangent(u);
    return { z: p.x, y: p.y, rx: q.x, ry: q.y, tz: t.x, ty: t.y };
  });
};
/** what the shader knows of a part: its number, the wing's side, and a place on it (round the body, or along a feather) */
const part = (g: THREE.BufferGeometry, id: number, side = 0, v: number | ((i: number) => number) = 0) => {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = id;
    a[i * 3 + 1] = side;
    a[i * 3 + 2] = typeof v === 'number' ? v : v(i);
  }
  g.setAttribute('part', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
/** parts: 0 body, 1 folded wing, 2 open wing, 3 bill, 4 tail, 5 crest, 6 eye, 7 leg */
export function birdGeo(light = false) {
  const b: THREE.BufferGeometry[] = [],
    U = light ? 9 : 22,
    A = light ? 7 : 14,
    S = along(U),
    fine = along(60);
  const grid = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number], wrap = false) => {
    const p: number[] = [],
      id: number[] = [],
      w = nv + +!wrap;
    for (let i = 0; i <= nu; i++) for (let j = 0; j < w; j++) p.push(...f(i / nu, j / nv));
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = i * w + j,
          c = i * w + ((j + 1) % w);
        id.push(a, c, a + w, c, c + w, a + w);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(id);
    g.computeVertexNormals();
    return g;
  };
  b.push(
    part(
      grid(
        U,
        A,
        (u, v) => {
          const s = S[Math.round(u * U)],
            a = v * Math.PI * 2,
            n = Math.sin(a) * s.ry;
          return [Math.cos(a) * s.rx, s.y + n * s.tz, s.z - n * s.ty];
        },
        true,
      ),
      0,
      0,
      (i) => Math.sin(((i % A) / A) * Math.PI * 2),
    ),
  );
  const at = (z: number) => fine.reduce((m, s) => (Math.abs(s.z - z) < Math.abs(m.z - z) ? s : m)),
    nu = light ? 4 : 10,
    nv = light ? 2 : 5;
  for (const s of [1, -1]) {
    // the folded wing lies on the flank: round at the shoulder, its long feathers cross over the root of the tail
    b.push(
      part(
        grid(nu, nv, (u, v) => {
          const z = 0.17 - u * 0.74,
            q = at(Math.max(z, -0.4)),
            h = 0.15 * Math.min(1, Math.sqrt(u * 5 + 0.02)) * (1 - 0.86 * THREE.MathUtils.smoothstep(u, 0.4, 1)),
            y = THREE.MathUtils.lerp(0.462, 0.385, u) + (v - 0.5) * 2 * h,
            k = Math.min(0.97, Math.abs(y - q.y) / (q.ry + 0.02));
          return [
            s * (Math.max(0.028, q.rx * Math.sqrt(1 - k * k)) + 0.016 * Math.sin(Math.PI * Math.min(1, u * 1.6 + 0.1)) * (1 - Math.abs(v - 0.5)) + 0.004),
            y,
            z,
          ];
        }),
        1,
        0,
        (i) => (i % (nv + 1)) / nv,
      ),
    );
    // the open wing: arm, hand and long outer feathers
    b.push(
      part(
        grid(light ? 4 : 9, light ? 1 : 3, (u, v) => {
          const lead = 0.17 + 0.07 * Math.sin(Math.min(1, u * 2) * Math.PI * 0.5) - 0.3 * Math.max(0, u - 0.45) ** 1.3,
            chord = 0.33 * (1 - 0.12 * u) * (1 - 0.8 * THREE.MathUtils.smoothstep(u, 0.55, 1));
          return [s * (0.1 + u * 0.86), 0.47, lead - v * chord];
        }),
        2,
        s,
        (i) => (i % (light ? 2 : 4)) / (light ? 1 : 3),
      ),
    );
    b.push(part(new THREE.CylinderGeometry(0.011, 0.009, 0.23, light ? 3 : 5).translate(s * 0.07, 0.115, 0.0), 7));
    for (const a of light ? [0] : [-0.5, 0, 0.5, 3.14])
      b.push(
        part(
          new THREE.CylinderGeometry(0.007, 0.004, a > 3 ? 0.06 : 0.1, 3)
            .rotateX(Math.PI / 2)
            .translate(0, 0.006, a > 3 ? 0.03 : 0.05)
            .rotateY(a)
            .translate(s * 0.07, 0, 0.0),
          7,
        ),
      );
    if (!light) b.push(part(new THREE.SphereGeometry(0.0175, 7, 6).translate(s * 0.098, 0.645, 0.365), 6));
  }
  b.push(
    part(
      new THREE.ConeGeometry(0.03, 0.13, light ? 4 : 7)
        .rotateX(Math.PI / 2 + 0.06)
        .scale(0.8, 1, 1)
        .translate(0, 0.611, 0.515),
      3,
    ),
  );
  b.push(
    part(
      grid(light ? 1 : 5, 2, (u, v) => {
        const w = (0.04 + 0.03 * u) * (v - 0.5) * 2;
        return [w, 0.362 - 0.045 * Math.abs(v - 0.5) * 2 - u * 0.045, -0.36 - u * 0.42];
      }),
      4,
      0,
      (i) => (i % 3) / 2,
    ),
  );
  b.push(
    part(
      grid(light ? 1 : 6, 1, (u, v) => {
        const a = -0.35 + u * 1.75,
          r = 0.1 + v * (0.17 - 0.05 * Math.abs(u - 0.4));
        return [0, 0.62 + Math.cos(a) * r, 0.345 - Math.sin(a) * r];
      }),
      5,
      0,
      (i) => i % 2,
    ),
  );
  return mergeGeometries(b)!;
}
export const PARTS: [string, number][] = [
  ['iA', 4],
  ['iB', 4],
  ['iC', 4],
  ['cA', 4],
  ['cB', 4],
];
/** One bird as 36 numbers from place o: its matrix, then the parts above. */
export function row(D: Float32Array, o: number, k: Bird, m: THREE.Matrix4, fly: number, flap: number, wag: number, nod: number) {
  const b = BIRDS[k];
  m.toArray(D, o);
  D.set([fly, flap, wag, nod, b.tail, b.bill, b.crest, b.span, b.mark + 0.4 * (b.thick ?? 0), b.neck, b.fat, b.leg, ...b.c, ...b.d], o + 16);
}
/** Metres for one unit of the body, so that the whole bird has its real length. */
export const unit = (k: Bird) => {
  const b = BIRDS[k];
  return b.len / (0.8 + 0.13 * b.bill + 0.42 * b.tail);
};
export function birdMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      attribute vec3 part; attribute vec4 iA, iB, iC, cA, cB; varying vec4 vO; varying vec2 vP; flat varying vec4 vK, vL;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
      { float id = part.x, fly = iA.x, up = step(.5, fly); vO = vec4(position, id); vP = vec2(part.z, iC.x); vK = cA; vL = cB; bool leg = id > 6.5; vec3 q = transformed;
        float hd = id < 2.5 ? (id < .5 ? smoothstep(.14, .30, q.z) : 0.) : (id > 2.5 && id < 3.5) || (id > 4.5 && id < 6.5) ? 1. : 0.;
        if (id < 1.5) { float f = iC.z; q.x *= mix(f, 1., hd); q.y += (q.y - .40) * (f - 1.) * .6 * (1. - hd); }
        if (id > .5 && id < 1.5 && fly > .5) q = vec3(0., .4, 0.);
        if (id > 1.5 && id < 2.5) { if (fly < .5) q = vec3(0., .4, 0.); else { float x = (abs(q.x) - .10) * iB.w, a = iA.y, h = max(0., x - .42), c = min(x, .42), b = a * .55 - max(0., -cos(a * 1.6)) * .2; q.x = part.y * (.10 + c * cos(a) + h * cos(a + b * .5)); q.y += c * sin(a) + h * sin(a + b * .5) - part.z * .03; } }
        if (id > 3.5 && id < 4.5) { float t = -(q.z + .36); q.z = -.36 - t * iB.x; q.x *= 1. + up * t * 2.4; q.y += t * iA.z * iB.x; }
        if (id > 2.5 && id < 3.5) { float t = q.z - .45; q.z = .45 + t * iB.y; q.y = .611 + (q.y - .611) * (1. + fract(iC.x) * 2.6); q.x *= 1. + fract(iC.x) * 1.6; q.y -= max(0., iB.y - 1.1) * t * iB.y * t * 1.1; }
        if (id > 4.5 && id < 5.5) { vec3 r = vec3(0., .62, .345); q = r + (q - r) * mix(.5, 1., iB.z) * step(.01, iB.z); if (part.z > .5) q -= vec3(0., .10, 0.) * (1. - iB.z) ; }
        if (hd > 0.) { float n = iC.y * (1. - up * .55); q.y += hd * n * .22; q.z += hd * (n * .03 + up * .05); float a = iA.w * hd; vec3 r = vec3(0., .42, .14), d = q - r; float c = cos(a), e = sin(a); q = r + vec3(d.x, d.y * c - d.z * e, d.y * e + d.z * c); }
        float L = .23 * (iC.w - 1.); if (leg) { if (fly > .5 || iC.w < .05) q = vec3(q.x, .30, -.10 - q.y * .8); else q.y *= max(.2, iC.w); } else if (fly < .5) q.y += L; transformed = q; }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec4 vO; varying vec2 vP; flat varying vec4 vK, vL; vec3 bC(float v) { v = floor(v + .5); return pow(vec3(floor(v / 65536.), mod(floor(v / 256.), 256.), mod(v, 256.)) / 255., vec3(2.2)); } float bH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
      { float id = vO.w, v = vP.x, mk = floor(vP.y + .5), z = vO.z; vec3 back = bC(vK.x), belly = bC(vK.y), tip = bC(vK.z), head = bC(vL.y), dark = bC(vL.w), c = back; float n = bH(floor(vec2(z * 46., atan(vO.x, vO.y - .4) * 9.)));
        if (id < .5) { float side = smoothstep(-.30, .22, v + (n - .5) * .25), hw = smoothstep(.20, .28, z); c = mix(belly, back, side); c = mix(c, mix(mix(belly, head, .55), head, smoothstep(-.75, -.1, v)), hw); c *= .88 + .24 * n;
          float eye = length(vec2(z - .365, (vO.y - .645) * 1.1));
          if (mk == 1.) { float w = max(smoothstep(.055, .035, abs(z - .235)) * smoothstep(.25, .0, v), max(smoothstep(.022, .012, abs(vO.y - .630)) * step(.365, z), smoothstep(1.1, .8, length(vec2((z - .345) / .024, (vO.y - .595) / .045))))); c = mix(c, dark, w); }
          else if (mk == 2.) { float r = length(vec2((z - .375) * .85, vO.y - .600)), ring = smoothstep(.030, .014, abs(r - .115)) * smoothstep(.40, .33, z - v * .02); float line = smoothstep(.020, .010, abs(vO.y - .645)) * step(.28, z); c = mix(c, bC(vK.y) * 1.25, smoothstep(.115, .10, r) * smoothstep(.645, .630, vO.y)); c = mix(c, dark, max(ring * smoothstep(.66, .64, vO.y), line)); float bar = smoothstep(.35, .55, abs(fract(z * 13. + v * .5) - .5) * 2.) ; c = mix(c, mix(vec3(.62, .55, .44), dark, 1. - bar), smoothstep(.16, .10, z) * smoothstep(-.24, -.16, z) * smoothstep(-.75, -.6, v) * smoothstep(.15, .0, v)); }
          else if (mk == 3.) { c = mix(c, vec3(.75, .70, .62), smoothstep(.022, .010, abs(vO.y - .685)) * step(.27, z)); c = mix(c, dark, smoothstep(.040, .024, abs(vO.y - .640 + (.36 - z) * .15)) * smoothstep(.25, .28, z)); }
          else if (mk == 4.) c = mix(c, dark, smoothstep(.405, .420, z) * smoothstep(-.1, .2, v)); else if (mk == 5.) c = mix(c, dark, smoothstep(.10, .17, z + v * .03) * smoothstep(.10, -.10, v + (z - .30) * .6));
          else if (mk == 8.) c = mix(c, dark, max(smoothstep(.27, .30, z - v * .06) * smoothstep(-.02, -.22, v), smoothstep(.375, .39, z) * smoothstep(.75, .55, v))); else if (mk == 9.) { c = mix(c, dark, smoothstep(.15, .19, z)); c = mix(c, vec3(.76, .74, .70), smoothstep(1.1, .9, length(vec2((z - .385) / .05, (vO.y - .652) / .042)))); } else if (mk == 6.) c = mix(c, dark, step(.60, bH(floor(vec2(z * 40., v * 16.)))) * smoothstep(-.9, -.5, v) * .38); }
        else if (id < 1.5) { float u = (.17 - z) / .74, f = abs(fract(v * 4.) - .5) * 2., q = abs(fract(u * 9. + step(.5, fract(v * 2.)) * .5) - .5) * 2.; bool pied = tip.g > back.g * 2. && mk == 5.; if (tip.g > back.g * 2.) tip = pied ? vec3(.010, .035, .085) : back * .8; c = mix(back, tip, smoothstep(.42, .62, u + (n - .5) * .08)); c *= u < .45 ? .84 + .26 * q : .80 + .32 * smoothstep(.1, .6, f); if (pied) c = mix(c, bC(vK.z), smoothstep(1.1, .85, length(vec2((u - .20) / .20, (v - .72) / .30)))); if (mk == 7.) c = mix(bC(vK.z), dark, smoothstep(.35, .55, abs(fract(u * 5.) - .5) * 2.) * smoothstep(.12, .2, u)); }
        else if (id < 2.5) { float u = abs(vO.x) - .10; c = mix(back, tip, smoothstep(.30, .52, u + v * .22)); c *= .82 + .28 * smoothstep(.1, .7, abs(fract((u + v * .10) * 15.) - .5) * 2.) * step(.3, v); if (mk == 7.) c = mix(tip, dark, step(.5, fract(v * 2.4 + u * .8)) * step(.14, u)); if (!gl_FrontFacing) c = mix(c, belly, .30); }
        else if (id < 3.5) c = bC(vK.w); else if (id < 4.5) { float t = (-.36 - z) / .42; c = bC(vL.z) * (.86 + .28 * abs(v - .5)); if (mk == 3.) c = mix(c, dark, step(.62, t + step(abs(v - .5), .16))); if (mk == 7.) c = mix(c, dark, smoothstep(.09, .05, abs(t - .55))); if (mk == 1. || mk == 5. && vL.z < 1.3e6) c = mix(c, vec3(.62, .60, .56), step(.40, abs(v - .5)) * step(mk, 1.)); }
        else if (id < 5.5) c = mix(head, vec3(.02), step(.72, v)); else if (id < 6.5) c = vec3(.008); else c = bC(vL.x); diffuseColor.rgb = c; }`,
      );
  };
  m.customProgramCacheKey = () => 'smallbirds';
  return m;
}
/** One bird alone, for pictures. */
export function birdMesh(k: Bird, fly = 0, flap = 0, nod = 0) {
  const g = birdGeo(),
    D = new Float32Array(36);
  row(D, 0, k, new THREE.Matrix4(), fly, flap, 0, nod);
  let o = 16;
  for (const [n, s] of PARTS) {
    g.setAttribute(n, new THREE.InstancedBufferAttribute(D.slice(o, o + s), s));
    o += s;
  }
  const m = new THREE.InstancedMesh(g, birdMat(), 1);
  m.setMatrixAt(0, new THREE.Matrix4());
  m.scale.setScalar(unit(k));
  m.frustumCulled = false;
  return m;
}
