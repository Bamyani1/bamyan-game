import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** What pack animals carry, as in the photos: brushwood, rolled rugs, woven saddlebags, jerrycans, sheaves; or what lies under a rider. Origin on the ground under the animal, nose towards +z. */
export type Load = 'brush' | 'bale' | 'bags' | 'saddle' | 'cans' | 'sheaf';
let q = 5;
const R = () => (q = (q * 16807) % 2147483647) / 2147483647,
  col = new THREE.Color();
function tint(g: THREE.BufferGeometry, hex: number, vary = 0, shade?: (x: number, y: number, z: number) => number) {
  const p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  col.setHex(hex);
  const k = 1 + (R() - 0.5) * vary;
  for (let i = 0; i < p.count; i++) {
    const s = k * (shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1);
    c[i * 3] = col.r * s;
    c[i * 3 + 1] = col.g * s;
    c[i * 3 + 2] = col.b * s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  Q = new THREE.Quaternion();
function twig(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number) {
  const d = b.clone().sub(a),
    g = new THREE.ConeGeometry(r, d.length(), 3, 1, true).translate(0, d.length() / 2, 0);
  g.applyQuaternion(Q.setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z);
  return tint(g, hex, 0.7);
}
function rope(pts: THREE.Vector3[], r = 0.008, closed = true) {
  return tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 28, r, 5, closed), 0xc4b896, 0.1);
}
/** Outline of the donkey round its middle (0, 0.8): from the spine down the flank to the belly, every 0.35 radians. */
const BACK = [0.235, 0.228, 0.214, 0.202, 0.199, 0.204, 0.216, 0.232, 0.24, 0.244],
  skinAt = (t: number) => {
    const k = Math.min(8.99, Math.abs(t) / 0.35),
      i = Math.floor(k);
    return BACK[i] + (BACK[i + 1] - BACK[i]) * (k - i);
  };
/** Cloth over the back: lies on it to the widest part of the flanks and hangs straight down from there. t is the angle from the spine. */
function drape(out: number, z0: number, l: number, arc: number, nx = 40, nz = 20) {
  const g = new THREE.PlaneGeometry(1, 1, nx, nz),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) * -2 * arc,
      z = p.getY(i) * l,
      w = Math.min(1.35, Math.abs(t)),
      r = skinAt(w) + out,
      over = Math.abs(t) - w,
      s = Math.sign(t);
    p.setXYZ(
      i,
      s * (Math.sin(w) * r + over * 0.012 + 0.006 * Math.sin(z * 34 + 2 * s) * over * 3),
      0.8 + Math.cos(w) * r - over * 0.24 + 0.003 * Math.sin(z * 41 + t * 6),
      z0 + z * (1 + 0.03 * Math.sin(t * 5)),
    );
  }
  g.computeVertexNormals();
  return g;
}
/** Felt pad under a load. */
const pad = (hex: number, l = 0.66, arc = 2.1) =>
  tint(drape(0.012, -0.03, l, arc), hex, 0, (x, y, z) => 0.8 + 0.12 * Math.sin(y * 90 + x * 31) * Math.sin(z * 70) + 0.14 * Math.sin(z * 9 + x * 7));
/** A rope once round load and belly. */
const lash = (z: number, half: number, top: number, wide: number, low = 0.62, sh = 0.09, k = 0.78) =>
  rope(
    [
      V(half * 0.86, low, z),
      V(half + 0.02, wide, z),
      V(half * k, (wide + top) / 2 + sh, z),
      V(half * 0.4, top - 0.015, z),
      V(0, top, z),
      V(-half * 0.4, top - 0.015, z),
      V(-half * k, (wide + top) / 2 + sh, z),
      V(-half - 0.02, wide, z),
      V(-half * 0.86, low, z),
      V(-0.17, 0.585, z),
      V(0, 0.555, z),
      V(0.17, 0.585, z),
    ],
    0.0095,
  );
/** Brushwood or sheaves: one bundle down each flank and one on top, stalks along the animal, ends sticking out. */
function heap(golden: boolean) {
  const out: THREE.BufferGeometry[] = [pad(0x6b5438)],
    hue = golden ? [0xb8924a, 0xa07a38, 0xc7a45c, 0x8f7136] : [0x5a4632, 0x6e5840, 0x43352a, 0x7b6648, 0x857358],
    dark = golden ? [0x7a5c2a, 0x5e451f] : [0x46382a, 0x2f251c];
  const lie: [number, number, number, number, number][] = golden
    ? [
        [0.4, 0.92, 0.2, 0.3, 0.56],
        [-0.4, 0.94, 0.2, 0.3, 0.55],
        [0, 1.24, 0.36, 0.2, 0.58],
      ]
    : [
        [0.45, 0.93, 0.25, 0.36, 0.55],
        [-0.45, 0.97, 0.25, 0.35, 0.56],
        [0.02, 1.32, 0.42, 0.27, 0.54],
      ];
  lie.forEach(([cx, cy, rx, ry, rz], b) => {
    const g = new THREE.SphereGeometry(1, 44, 22).rotateX(Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(y, x),
        n = 0.9 + 0.09 * Math.sin(a * 11 + z * 3 + b) + 0.07 * Math.sin(a * 23 + b * 2) + 0.05 * Math.sin(z * 9 + a * 4);
      p.setXYZ(i, cx + x * rx * n, cy + y * ry * n, -0.1 + Math.sign(z) * Math.abs(z) ** 0.6 * rz * 0.88 * (0.9 + 0.08 * Math.sin(a * 17)));
    }
    g.computeVertexNormals();
    out.push(
      paint(g, (x, y, z) => {
        const a = Math.atan2(y - cy, x - cx);
        return [dark[Math.sin(a * 37 + z * 2) > 0 ? 0 : 1], 0.75 + 0.35 * Math.sin(a * 61 + z * 5) + (0.35 * (y - cy)) / ry];
      }),
    );
    for (let i = 0; i < (golden ? 760 : 760); i++) {
      const a = R() * 6.283,
        z = (R() * 2 - 1) * 0.92,
        q = Math.sqrt(1 - z ** 4),
        ox = Math.cos(a),
        oy = Math.sin(a),
        s = V(cx + ox * rx * q * 0.93, cy + oy * ry * q * 0.93, -0.1 + z * rz * 0.88);
      if (Math.hypot(s.x, s.y - 0.8) < 0.24) continue;
      const w = golden ? 0.16 : 0.42,
        d = V(
          ox * w * R() + (R() - 0.5) * w,
          oy * w * R() + (R() - 0.5) * w - (golden ? 0.1 * Math.abs(z) : 0),
          (R() < 0.5 + z * 0.45 ? 1 : -1) * (0.7 + 0.3 * R()),
        )
          .normalize()
          .multiplyScalar((0.18 + R() * (golden ? 0.2 : 0.24)) * (z > 0.5 ? 0.6 : 1));
      out.push(twig(s, s.clone().add(d), golden ? 0.0058 : 0.0068, hue[i % hue.length]));
    }
  });
  const h = golden ? 0.58 : 0.68,
    t = golden ? 1.43 : 1.57;
  for (const z of [-0.34, 0.16]) out.push(lash(z, h, t, 0.95));
  return out;
}
/** Paints a shape corner by corner. */
function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number, n: THREE.Vector3) => [number, number]) {
  const o = g.index ? g.toNonIndexed() : g,
    p = o.attributes.position,
    N = o.attributes.normal,
    c = new Float32Array(p.count * 3),
    n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const [h, k] = f(p.getX(i), p.getY(i), p.getZ(i), n.fromBufferAttribute(N, i));
    col.setHex(h);
    c[i * 3] = col.r * k;
    c[i * 3 + 1] = col.g * k;
    c[i * 3 + 2] = col.b * k;
  }
  o.setAttribute('color', new THREE.BufferAttribute(c, 3));
  o.deleteAttribute('uv');
  return o;
}
/** Kilim bands across u with a row of diamonds in every wide one; v runs along the band. Wool dyed with madder, walnut and indigo, faded by the sun. */
const WOOL = [0x6e2f28, 0x3b2b24, 0xa89474, 0x2f3a4a, 0x7d4a30, 0x8f7c5e];
function kilim(u: number, v: number, seed: number): number {
  const b = u * 6.5 + seed,
    i = Math.floor(b),
    f = b - i,
    c = WOOL[((i * 5 + seed) | 0) % 6];
  if (f < 0.1 || f > 0.9) return WOOL[1];
  if (f < 0.18 || f > 0.82) return WOOL[2];
  if (i % 2) return c;
  const d = Math.abs(f - 0.5) * 2.4 + Math.abs(((v * 6 + 40) % 1) - 0.5) * 2;
  return d < 0.38 ? WOOL[(i + 4) % 6] : d < 0.62 ? WOOL[2] : c;
}
/** Bulging bag of woven wool that hangs flat against the flank; x is outwards. */
function bag(side: number, seed: number, h = 0.46, l = 0.5, top = 0.9) {
  const g = new THREE.BoxGeometry(0.2, h, l, 8, 30, 34),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / 0.1,
      y = p.getY(i) / (h / 2),
      z = p.getZ(i) / (l / 2);
    const e = Math.max(0, 1 - Math.abs(y) ** 3.5) * Math.max(0, 1 - Math.abs(z) ** 4),
      low = 1 + 0.45 * Math.max(0, -y);
    /* the weight sits low */ x *= 0.16 + 0.84 * Math.sqrt(e) * low * (x > 0 ? 1 : 0.45);
    z *= 1 - 0.05 * y - 0.06 * y * y;
    const fold = 0.05 * Math.sin(z * 7 + seed) * Math.max(0, y) + 0.04 * Math.sin(y * 9 + z * 4 + seed * 2);
    p.setXYZ(i, (x + fold * Math.sign(x)) * 0.1, y * (h / 2) - 0.02 * z * z, z * (l / 2));
  }
  g.computeVertexNormals();
  const o = paint(g, (_x, y, z, n) => {
    const u = 0.5 - y / h,
      v = z / l + 0.5;
    return [u < 0.05 ? WOOL[1] : kilim(u * 0.95, v, seed), (0.78 + 0.22 * Math.abs(Math.sin(v * 260))) * (n.y < -0.4 ? 0.6 : 0.9 + 0.2 * n.y)];
  });
  if (side < 0) {
    o.scale(-1, 1, 1);
    flip(o);
  }
  return o.rotateZ(side * 0.1).translate(side * 0.278, top - h / 2, -0.03);
}
function flip(g: THREE.BufferGeometry) {
  for (const k in g.attributes) {
    const a = g.attributes[k],
      n = a.itemSize,
      A = a.array;
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < n; c++) {
        const t = A[(i + 1) * n + c];
        A[(i + 1) * n + c] = A[(i + 2) * n + c];
        A[(i + 2) * n + c] = t;
      }
  }
}
/** The band of the same cloth over the back that joins two bags. */
const band = (l: number, arc: number, seed: number, z0 = -0.03) =>
  paint(drape(0.026, z0, l, arc, 44, 26), (x, y, z) => {
    const t = Math.abs(Math.atan2(x, y - 0.8));
    return [kilim(t * 0.75 + 0.1, (z - z0) / l + 0.5, seed), 0.8 + 0.2 * Math.abs(Math.sin(z * 520))];
  });
/** Saddlebags: one woven piece over the back with a bag on each side. */
const bags = () => [pad(0x5b4a38), band(0.46, 1.5, 1), bag(1, 1), bag(-1, 1), ...tassels(1), ...tassels(-1)];
function tassels(s: number) {
  return Array.from({ length: 9 }, (_, i) => {
    const z = -0.03 + (i / 8 - 0.5) * 0.44;
    return twig(V(s * 0.3, 0.46, z), V(s * 0.305, 0.38 + 0.01 * (i % 3), z + 0.01), 0.014, WOOL[i % 2 ? 0 : 1]);
  });
}
/** Under a rider: a folded quilt, a small rug over it and two half-empty bags behind his legs. */
const saddle = () => [
  pad(0x4a3b30, 0.72, 2.2),
  band(0.6, 1.95, 3),
  ...[1, -1].map((s) => bag(s, 3, 0.3, 0.3, 0.88).translate(-s * 0.012, 0, -0.27)),
  rope(
    Array.from({ length: 18 }, (_, i) => {
      const t = (i / 18) * 6.283,
        r = skinAt(t > 3.1416 ? 6.283 - t : t) + 0.036;
      return V(Math.sin(t) * r, 0.8 + Math.cos(t) * r, 0.16);
    }),
    0.011,
  ),
];
/** Two rolled rugs, one down each flank, and a bundle of bedding between them, all roped over a pad. */
function bale() {
  const roll = (s: number, r: number, l: number, seed: number) => {
    const g = new THREE.CylinderGeometry(r, r, l, 26, 40).rotateX(Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(y, x),
        tie = 1 - 0.13 * Math.exp(-(((Math.abs(z) - 0.3) / 0.035) ** 2)),
        n = tie * (1 + 0.025 * Math.sin(a * 3 + z * 6 + seed) + 0.03 * Math.max(0, Math.cos(a - 1.1)) ** 9);
      p.setXYZ(i, x * n * 0.94, y * n - 0.1 * z * z, z + 0.012 * Math.sin(a * 5 + seed) * +(Math.abs(z) > l * 0.49));
    }
    g.computeVertexNormals();
    return paint(g, (x, y, z, n) => {
      const q = Math.hypot(x, y + 0.1 * z * z),
        e = Math.abs(n.z) > 0.7;
      /* the ends show the turns of the roll */ if (e) {
        const t = (q / 0.017 + Math.atan2(y, x) / 6.283 + 20) % 1;
        return [t < 0.4 ? 0x2a2019 : 0x8a7354, 0.9];
      }
      return [kilim(z / l + 0.5, Math.atan2(y, x) / 2.6 + 0.5, seed), 0.8 + 0.2 * Math.abs(Math.sin(z * 300))];
    })
      .rotateZ(s * 0.15)
      .translate(s * (0.215 + r), 0.86, -0.04);
  };
  const b = new THREE.SphereGeometry(1, 26, 18),
    p = b.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = 1 + 0.05 * Math.sin(x * 7 + z * 5) + 0.03 * Math.sin(z * 17 + y * 9);
    p.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.7 * 0.27 * n, Math.sign(y) * Math.abs(y) ** 0.75 * 0.105 * n, Math.sign(z) * Math.abs(z) ** 0.7 * 0.37 * n);
  }
  b.translate(0, 1.12, -0.04);
  b.computeVertexNormals();
  return [
    pad(0x51453a, 0.8),
    roll(1, 0.155, 1.06, 2),
    roll(-1, 0.145, 1.0, 5),
    paint(b, (x, _y, z, n) => [Math.floor(z * 14 + 40) % 4 === 0 ? 0x8f8468 : 0x59604f, 0.7 + 0.35 * n.y + 0.06 * Math.sin(x * 60)]),
    ...[-0.33, 0.27].map((z) => lash(z, 0.485, 1.235, 0.86, 0.705, 0.0, 0.8)),
  ];
}
function cans() {
  const can = (x: number, hex: number, w: number, h: number) => {
    const g = new THREE.BoxGeometry(w, h, 0.42, 6, 8, 6),
      p = g.attributes.position,
      r = 0.055;
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i)),
        l = V(w / 2 - r, h / 2 - r, 0.21 - r),
        k = v.clone().clamp(l.clone().negate(), l),
        d = v.sub(k);
      if (d.lengthSq() > 0) d.normalize().multiplyScalar(r);
      const y = k.y + d.y,
        groove = Math.abs(k.y) < h * 0.36 ? -0.008 * (Math.sin(y * 62) > 0.3 ? 1 : 0) : 0;
      p.setXYZ(i, (k.x + d.x) * (1 + groove * 6), y, (k.z + d.z) * (1 + groove * 3));
    }
    g.computeVertexNormals();
    g.translate(x, 0.76, 0);
    const dirt = (_x: number, y: number) => 0.72 + 0.4 * THREE.MathUtils.clamp((y - 0.5) * 2, 0, 1);
    return [
      tint(g, hex, 0.1, dirt),
      tint(new THREE.CylinderGeometry(0.032, 0.036, 0.05, 12).translate(x, 0.76 + h / 2 + 0.02, 0.13), 0x1c1c1c),
      tint(new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(x, 0.76 + h / 2 - 0.004, -0.05), hex),
    ];
  };
  return [
    pad(0x9c8560),
    ...can(0.355, 0x27507c, 0.27, 0.5),
    ...can(-0.36, 0xb58a2e, 0.28, 0.47),
    rope([
      V(0.355, 1.05, -0.05),
      V(0.2, 1.035, 0.02),
      V(0, 1.062, 0.04),
      V(-0.2, 1.035, 0.02),
      V(-0.36, 1.035, -0.05),
      V(-0.2, 1.03, -0.1),
      V(0, 1.062, -0.12),
      V(0.2, 1.03, -0.1),
    ]),
  ];
}
const made = new Map<Load, THREE.BufferGeometry>();
let mat: THREE.MeshStandardMaterial | null = null;
export function load(k: Load) {
  let g = made.get(k);
  if (!g) {
    const l = (k === 'bale' ? bale() : k === 'bags' ? bags() : k === 'saddle' ? saddle() : k === 'cans' ? cans() : heap(k === 'sheaf')).map((o) => {
      const n = o.index ? o.toNonIndexed() : o;
      for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(a)) n.deleteAttribute(a);
      return n;
    });
    g = mergeGeometries(l)!;
    made.set(k, g);
  }
  mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, mat);
  o.name = 'smallload';
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** Trodden straw painted stroke by stroke, thinning out to nothing at the rim. */
function strawTex() {
  const n = 1024,
    c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!,
    tone = ['#8d7848', '#a58d58', '#b89f68', '#c9b27c', '#756238', '#d6c493'];
  x.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const a = R() * 6.2832,
      u = Math.pow(R(), 0.62) * (0.97 + 0.03 * Math.sin(a * 5)),
      px = n / 2 + Math.cos(a) * u * n * 0.485,
      py = n / 2 + Math.sin(a) * u * n * 0.485,
      b = R() * 3.1416,
      l = 7 + R() * 20;
    x.strokeStyle = tone[Math.floor(R() * 6)];
    x.lineWidth = 1 + R() * 1.6;
    x.beginPath();
    x.moveTo(px - Math.cos(b) * l * 0.5, py - Math.sin(b) * l * 0.5);
    x.lineTo(px + Math.cos(b) * l * 0.5, py + Math.sin(b) * l * 0.5);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
let straw: THREE.MeshStandardMaterial | null = null;
/** A threshing floor: trodden straw on beaten earth, following the ground, with loose stalks and a low heap in the middle. */
export function strawFloor(at: (x: number, z: number) => number, cx: number, cz: number, r = 5) {
  const N = 40,
    M = 12,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    y0 = at(cx, cz),
    up = (u: number, a: number) =>
      0.035 + 0.035 * Math.sin(a * 7 + u * 9) * (1 - u) + (u < 0.3 ? 0.38 * (0.5 + 0.5 * Math.cos((u / 0.3) * 3.1416)) * (0.85 + 0.15 * Math.sin(a * 3)) : 0);
  for (let j = 0; j <= M; j++)
    for (let i = 0; i < N; i++) {
      const u = j / M,
        a = (i / N) * 6.2832,
        x = Math.cos(a) * u * r,
        z = Math.sin(a) * u * r;
      p.push(x, at(cx + x, cz + z) - y0 + up(u, a), z);
      uv.push(0.5 + Math.cos(a) * u * 0.5, 0.5 + Math.sin(a) * u * 0.5);
      if (j < M) {
        const q = j * N + i,
          w = j * N + ((i + 1) % N);
        ix.push(q, w, q + N, w, w + N, q + N);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  straw ??= new THREE.MeshStandardMaterial({ map: strawTex(), alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, straw);
  o.receiveShadow = true;
  o.position.set(cx, y0, cz);
  o.name = 'smallstraw';
  const l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 700; i++) {
    const a = R() * 6.2832,
      u = Math.pow(R(), 0.7) * 0.95,
      x = Math.cos(a) * u * r,
      z = Math.sin(a) * u * r,
      b = R() * 6.2832,
      s = 0.14 + R() * 0.16,
      q = V(x, at(cx + x, cz + z) - y0 + up(u, a) + 0.004, z);
    l.push(twig(q, q.clone().add(V(Math.cos(b) * s, R() * 0.05, Math.sin(b) * s)), 0.0028, [0xb8a067, 0x9a8450, 0xcdb987][i % 3]));
  }
  const m = mergeGeometries(
    l.map((t) => {
      for (const k of Object.keys(t.attributes)) if (!['position', 'normal', 'color'].includes(k)) t.deleteAttribute(k);
      return t;
    }),
  )!;
  mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  const loose = new THREE.Mesh(m, mat);
  loose.receiveShadow = true;
  loose.name = 'smallstalks';
  o.add(loose);
  return o;
}
