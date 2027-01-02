/** Flowers and ribbons on a car that waits for a wedding: wreaths on bonnet and boot, ribbons to the corners, bows at the doors. Laid on the body itself, whatever its shape. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const RED = 0xb3202c,
  WHITE = 0xf3eee4,
  PINK = 0xe08aa4,
  LEAF = 0x3f6b3a;
/** Highest point of the body over x, z; null beside it. */
function roofOf(b: THREE.BufferGeometry) {
  const p = b.attributes.position,
    I = b.index,
    n = I ? I.count : p.count,
    at = (i: number) => (I ? I.getX(i) : i);
  return (x: number, z: number) => {
    let top: number | null = null;
    for (let i = 0; i < n; i += 3) {
      const [a, e, c] = [at(i), at(i + 1), at(i + 2)],
        ux = p.getX(e) - p.getX(a),
        uz = p.getZ(e) - p.getZ(a),
        vx = p.getX(c) - p.getX(a),
        vz = p.getZ(c) - p.getZ(a),
        D = ux * vz - uz * vx,
        s = ((x - p.getX(a)) * vz - (z - p.getZ(a)) * vx) / D,
        t = (ux * (z - p.getZ(a)) - uz * (x - p.getX(a))) / D;
      if (!(s >= 0 && t >= 0 && s + t <= 1)) continue;
      const y = p.getY(a) + s * (p.getY(e) - p.getY(a)) + t * (p.getY(c) - p.getY(a));
      if (top === null || y > top) top = y;
    }
    return top;
  };
}
export function bridal(body: THREE.BufferGeometry) {
  const top = roofOf(body),
    parts: THREE.BufferGeometry[] = [],
    hue = new THREE.Color(),
    put = (g: THREE.BufferGeometry, c: number) => {
      const q = g.index ? g.toNonIndexed() : g,
        n = q.attributes.position.count,
        a = new Float32Array(n * 3);
      hue.set(c);
      for (let i = 0; i < n; i++) hue.toArray(a, i * 3);
      for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
      parts.push(q.setAttribute('color', new THREE.BufferAttribute(a, 3)));
    },
    bloom = (x: number, z: number, r: number, c: number, lift = 0) => {
      const y = top(x, z);
      if (y !== null) put(new THREE.IcosahedronGeometry(r, r > 0.07 ? 1 : 0).scale(1, 0.7, 1).translate(x, y + r * 0.45 + lift, z), c);
    },
    wreath = (z: number, R: number) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        bloom(Math.sin(a) * R, z + Math.cos(a) * R * 0.8, 0.065, [RED, WHITE, PINK][i % 3]);
        bloom(Math.sin(a + 0.2) * R * 1.25, z + Math.cos(a + 0.2) * R, 0.05, LEAF);
      }
      for (const [x, d] of [[0, 0], [0.1, 0.05], [-0.1, 0.04], [0, -0.1]]) bloom(x, z + d, 0.075, d ? WHITE : RED, 0.04);
    },
    ribbon = (x0: number, z0: number, x1: number, z1: number, w = 0.035) => {
      const n = 10,
        l = Math.hypot(x1 - x0, z1 - z0),
        [ox, oz] = [(-(z1 - z0) / l) * w, ((x1 - x0) / l) * w],
        v: number[] = [];
      for (let i = 0; i < n; i++) {
        const q = [i, i + 1].map((k) => {
          const x = x0 + ((x1 - x0) * k) / n,
            z = z0 + ((z1 - z0) * k) / n,
            y = top(x, z);
          return y === null ? null : [x, y + 0.012, z];
        });
        if (!q[0] || !q[1]) continue;
        const [a, b] = q as number[][],
          A = [a[0] - ox, a[1], a[2] - oz],
          B = [a[0] + ox, a[1], a[2] + oz],
          C = [b[0] + ox, b[1], b[2] + oz],
          D = [b[0] - ox, b[1], b[2] - oz];
        v.push(...A, ...B, ...C, ...A, ...C, ...D);
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      put(g, WHITE);
    };
  body.computeBoundingBox();
  const { min, max } = body.boundingBox!,
    hx = max.x - 0.14;
  for (const s of [-1, 1]) {
    ribbon(s * hx * 0.82, max.z - 1.15, s * 0.05, max.z - 0.2);
    ribbon(s * hx * 0.8, min.z + 0.55, s * 0.05, min.z + 0.2);
    for (const z of [0.35, -0.5]) for (let i = 0; i < 4; i++) put(new THREE.IcosahedronGeometry(0.045, 0).translate(s * (max.x - 0.1), 0.86 + (i >> 1) * 0.06, z + (i & 1) * 0.07), i % 2 ? WHITE : RED);
  }
  wreath(max.z - 0.75, 0.24);
  wreath(min.z + 0.38, 0.15);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  return { g: mergeGeometries(parts), mat };
}
