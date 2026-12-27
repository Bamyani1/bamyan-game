import * as THREE from 'three';
import { canvasTex, mats, mesh, once, std } from '../../../life/things';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/** What the hunters carry, and the empty crates with the two numbers. */
const straw = once(() => std(0xa08a5c, 1)),
  cord = once(() => std(0x4e5a46, 1)),
  pine = once(() => std(0xb08d5c, 0.92));
const ropeGeo = once(() =>
  mergeGeometries(
    [0, 1, 2, 3].map((i) =>
      new THREE.TorusGeometry(0.24 + (i % 2) * 0.012, 0.013, 6, 28).rotateY(Math.PI / 2 + (i - 1.5) * 0.05).translate((i - 1.5) * 0.024, 0, 0),
    ),
  )!,
);
/** A net rolled up to carry on the back: a mesh of cord round a soft roll. */
const netGeo = once(() => {
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const c = new THREE.CatmullRomCurve3(
        Array.from({ length: 15 }, (_, k) => {
          const t = k / 14,
            a = s * t * 5.2 + (i / 9) * 6.283,
            r = 0.115 + 0.012 * Math.sin(i * 3 + t * 9);
          return new THREE.Vector3((t - 0.5) * 0.66, Math.sin(a) * r, Math.cos(a) * r);
        }),
      );
      g.push(new THREE.TubeGeometry(c, 22, 0.006, 4));
    }
  for (const x of [-0.3, 0, 0.3]) g.push(new THREE.TorusGeometry(0.124, 0.011, 5, 18).rotateY(Math.PI / 2).translate(x, 0, 0));
  return mergeGeometries(g)!;
});
const coreGeo = once(() => new THREE.CapsuleGeometry(0.1, 0.5, 4, 12).rotateZ(Math.PI / 2));
export const rope = () => mesh(ropeGeo(), straw());
export function net() {
  const o = new THREE.Group();
  mesh(netGeo(), cord(), 0, 0, 0, o);
  mesh(coreGeo(), mats().dark, 0, 0, 0, o);
  return o;
}
const boards = once(() => {
  const g: THREE.BufferGeometry[] = [],
    b = (x: number, y: number, z: number, X: number, Y: number, Z: number) => g.push(new THREE.BoxGeometry(x, y, z).translate(X, Y, Z));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      b(1.6, 0.2, 0.025, 0, 0.13 + i * 0.215, s * 0.44);
      b(0.025, 0.2, 0.86, s * 0.79, 0.13 + i * 0.215, 0);
    }
    for (const x of [-0.72, 0.72]) b(0.09, 0.66, 0.03, x, 0.34, s * 0.468);
  }
  b(1.58, 0.03, 0.86, 0, 0.05, 0);
  for (const x of [-0.6, 0.6]) b(0.1, 0.05, 0.9, x, 0.015, 0);
  return mergeGeometries(g)!;
});
const lid = once(() =>
  mergeGeometries(
    [0, 1, 2, 3]
      .map((i) => new THREE.BoxGeometry(1.62, 0.025, 0.215).translate(0, 0, (i - 1.5) * 0.225))
      .concat([-0.6, 0.6].map((x) => new THREE.BoxGeometry(0.09, 0.025, 0.88).translate(x, 0.025, 0))),
  )!,
);
const nest = once(() => {
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i / 46);
    g.push(
      new THREE.CylinderGeometry(0.006, 0.006, 0.34, 3)
        .rotateZ(1.4 + Math.sin(i) * 0.3)
        .rotateY(a * 1.7)
        .translate(Math.cos(a) * r * 0.62, 0.09 + (i % 5) * 0.012, Math.sin(a) * r * 0.3),
    );
  }
  return mergeGeometries(g)!;
});
const chalkMat = once(() =>
  [55, 38].map(
    (n) =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(256, 128, (x) => {
          x.font = '700 104px Georgia, serif';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.save();
          x.translate(128, 70);
          x.rotate(n === 55 ? -0.05 : 0.04);
          x.lineJoin = 'round';
          x.strokeStyle = 'rgba(246,244,236,.95)';
          x.lineWidth = 9;
          x.strokeText(String(n), 0, 0);
          x.fillStyle = 'rgba(246,244,236,.95)';
          x.fillText(String(n), 0, 0);
          x.restore();
          x.globalCompositeOperation = 'destination-out';
          for (let i = 0; i < 900; i++) {
            x.fillStyle = `rgba(0,0,0,${0.25 + 0.5 * Math.abs(Math.sin(i * 7.7))})`;
            x.fillRect((i * 97.3) % 256, (i * 53.9) % 128, 1.6, 1.6);
          }
        }),
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
  ),
);
/** An open crate with straw in it and nothing else. `k`: which number is on it. The lid lies on it, 0.69 m up, and is a thing of its own: he can take it off. */
export function crate(k: 0 | 1, open = true) {
  const o = new THREE.Group();
  mesh(boards(), pine(), 0, 0, 0, o);
  mesh(nest(), straw(), 0, 0, 0, o);
  const l = mesh(lid(), pine(), 0, 0, 0, o);
  if (open) {
    l.position.set(0.1, 0.36, -0.66);
    l.rotation.x = -1.12;
  } else l.position.y = 0.69;
  const n = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), chalkMat()[k]);
  n.position.set(0, 0.37, 0.4545);
  n.receiveShadow = true;
  o.add(n);
  return { o, lid: l };
}
/** A net spread out, `r` metres to its edge: open meshes and a rope round it, light enough to throw. `sink`: how far its middle hangs over what lies under it. */
export function spread(r = 1.3, sink = 0) {
  const n = 14,
    g: THREE.BufferGeometry[] = [],
    up = (x: number, z: number) => sink * Math.max(0, 1 - (x * x + z * z) / (r * r)) ** 1.5,
    cordOf = (a: [number, number], b: [number, number]) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 9 }, (_, i) => {
            const x = a[0] + ((b[0] - a[0]) * i) / 8,
              z = a[1] + ((b[1] - a[1]) * i) / 8;
            return new THREE.Vector3(x + 0.012 * Math.sin(i * 2.3 + b[1] * 9), 0.012 + up(x, z), z + 0.012 * Math.cos(i * 1.9 + a[0] * 7));
          }),
        ),
        16,
        0.0045,
        4,
      );
  for (let i = 1; i < n; i++) {
    const d = -r + (2 * r * i) / n,
      w = Math.sqrt(r * r - d * d);
    /* the meshes stand on their corners */ const c = Math.SQRT1_2,
      q = (s: number, t: number): [number, number] => [(s + t) * c, (s - t) * c];
    g.push(cordOf(q(d, -w), q(d, w)), cordOf(q(-w, d), q(w, d)));
  }
  g.push(new THREE.TorusGeometry(r, 0.012, 5, 48).rotateX(Math.PI / 2).translate(0, 0.012, 0));
  return mesh(mergeGeometries(g)!, cord());
}
export const breadSamples = () => [rope(), net(), spread(), crate(0).o, crate(1, false).o];
