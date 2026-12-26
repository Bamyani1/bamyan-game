import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { keep, mesh, share, std } from '../life/things';
/** Sacks as the traders of Bamyan use them: white woven plastic with a coloured stripe, 0.95 m long, potatoes or onions under a net at the open end.
 *  Seen in potatopro.com, "Afghan Bamiyan people turn to potato growing" (2018). */
export type Fill = 'potato' | 'onion' | 'flour';
const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};
let mats: Record<Fill, THREE.MeshStandardMaterial> | undefined, food: THREE.MeshStandardMaterial | undefined;
const made = new Map<string, THREE.BufferGeometry>();
const STRIPE: Record<Fill, [string, string]> = { potato: ['#c8566f', '#c8566f'], onion: ['#3f8a5a', '#b8352c'], flour: ['#2f5f9e', '#2f5f9e'] };
function cloth(k: Fill) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d9d5c8';
  x.fillRect(0, 0, 512, 128);
  const [a, b] = STRIPE[k];
  for (const [u, w, q] of [
    [60, 16, a],
    [84, 8, b],
    [316, 16, a],
    [340, 8, b],
  ] as [number, number, string][]) {
    x.fillStyle = q;
    x.fillRect(u, 0, w, 128);
  }
  for (let i = 0; i < 128; i++)
    for (let j = 0; j < 32; j++) {
      x.fillStyle = `rgba(60,50,38,${0.05 + 0.1 * ((i + j) & 1) + 0.05 * rnd(i * 31 + j)})`;
      x.fillRect(i * 4, j * 4, 4, 4);
    }
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(122,96,62,${0.08 + 0.1 * rnd(i)})`;
    x.beginPath();
    x.ellipse(rnd(i + 5) * 512, rnd(i + 90) * 128, 14 + rnd(i + 7) * 46, 6 + rnd(i + 3) * 16, 0, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return std(0xffffff, 0.82, { map: t, bumpMap: t, bumpScale: 0.6 });
}
/** The sack along z, its open end at +z. Lying, it is flat below; standing, it bulges at the foot. */
function shell(v: number, stand: boolean) {
  const g = new THREE.SphereGeometry(1, 36, 22).rotateX(Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const r = Math.hypot(x, y) || 1e-6,
      a = Math.atan2(y, x),
      end = Math.pow(Math.min(1, r), 0.34),
      l = z * 0.47,
      fat = 0.19 * (1 + 0.1 * Math.sin(z * 4 + v * 2) + (stand ? -0.1 * z : 0.03));
    const fold = 1 + 0.03 * Math.sin(a * 7 + z * 5 + v) + 0.02 * Math.sin(a * 13 - z * 9);
    x = (x / r) * fat * end * fold * (stand ? 1.05 : 1.2);
    y = (y / r) * fat * end * fold * (stand ? 0.95 : 0.86);
    if (!stand && y < -0.115) y = -0.115 + (y + 0.115) * 0.15;
    p.setXYZ(i, x, y, l);
  }
  g.computeVertexNormals();
  return stand ? g.rotateX(-Math.PI / 2).translate(0, 0.46, 0) : g.translate(0, 0.13, 0);
}
/** Round things piled in a dome; every size is made once and kept. */
export function dome(n: number, r: number, h: number, size: number, k: 'potato' | 'onion') {
  const id = `${n},${r},${h},${size},${k}`;
  let g = made.get(id);
  if (!g) {
    made.set(id, (g = pile(n, r, h, size, k)));
    keep(g);
  }
  return g;
}
function pile(n: number, r: number, h: number, size: number, k: 'potato' | 'onion') {
  const l: THREE.BufferGeometry[] = [],
    c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      q = Math.sqrt((i + 0.4) / n) * r,
      s = size * (0.8 + 0.45 * rnd(i)),
      g = new THREE.IcosahedronGeometry(s, 1);
    if (k === 'potato') g.scale(1.3, 0.85, 1);
    g.rotateY(rnd(i + 9) * 6).translate(Math.cos(a) * q, h * (1 - (q / r) ** 2) + s * 0.2, Math.sin(a) * q);
    c.setHex(k === 'potato' ? 0xb08a58 : 0x8a3d45).multiplyScalar(0.75 + 0.4 * rnd(i + 21));
    const m = g.attributes.position.count,
      b = new Float32Array(m * 3);
    for (let j = 0; j < m; j++) c.toArray(b, j * 3);
    g.setAttribute('color', new THREE.BufferAttribute(b, 3));
    l.push(g);
  }
  // a dark core, so that nobody looks through the pile
  {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2))
        .toNonIndexed()
        .scale(r * 0.96, h * 0.97, r * 0.96),
      m = g.attributes.position.count,
      b = new Float32Array(m * 3);
    c.setHex(k === 'potato' ? 0x6b5236 : 0x4a2228);
    for (let j = 0; j < m; j++) c.toArray(b, j * 3);
    g.setAttribute('color', new THREE.BufferAttribute(b, 3));
    l.push(g);
  }
  return mergeGeometries(l)!;
}
let skin: THREE.CanvasTexture | undefined;
/** Mud plaster with chopped straw and small stones, for earth heaped by hand. */
export function mudSkin() {
  if (skin) return skin;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d8d0c4';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const d = rnd(i + 0.5) > 0.5;
    x.fillStyle = d ? `rgba(70,52,34,${0.1 + 0.2 * rnd(i)})` : `rgba(255,248,232,${0.1 + 0.2 * rnd(i)})`;
    x.beginPath();
    x.arc(rnd(i + 11) * 256, rnd(i + 23) * 256, 1 + rnd(i + 31) * 4, 0, 7);
    x.fill();
  }
  x.lineWidth = 1.2;
  for (let i = 0; i < 260; i++) {
    const a = rnd(i + 41) * 6.3,
      u = rnd(i + 51) * 256,
      v = rnd(i + 61) * 256;
    x.strokeStyle = i % 3 ? 'rgba(226,200,140,0.7)' : 'rgba(80,60,40,0.6)';
    x.beginPath();
    x.moveTo(u, v);
    x.lineTo(u + Math.cos(a) * 9, v + Math.sin(a) * 9);
    x.stroke();
  }
  skin = new THREE.CanvasTexture(c);
  skin.colorSpace = THREE.SRGBColorSpace;
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;
  skin.repeat.set(8, 2.5);
  skin.anisotropy = 8;
  return skin;
}
export const foodMat = () => (food ??= std(0xffffff, 0.9, { vertexColors: true }));
/** One sack; `v` 0 to 2 gives it another shape. */
export function bag(k: Fill, v = 0, stand = false): THREE.Object3D {
  mats ??= { potato: cloth('potato'), onion: cloth('onion'), flour: cloth('flour') };
  const id = `${v % 3}${stand}`;
  let g = made.get(id);
  if (!g) made.set(id, (g = shell(v % 3, stand)));
  const o = new THREE.Group();
  mesh(g, mats[k], 0, 0, 0, o);
  if (k !== 'flour') {
    const m = mesh(dome(16, 0.14, 0.07, 0.042, k), foodMat(), 0, 0, 0, o);
    if (stand) m.position.y = 0.88;
    else {
      m.rotation.x = Math.PI / 2;
      m.position.set(0, 0.13, 0.42);
      m.scale.z = 0.85;
    }
  }
  return share(o);
}
/** One of everything the traders have, made and painted while the game loads: all of it at once would hold up a car that drives by. */
export function wares(): THREE.Object3D[] {
  const l: THREE.Object3D[] = [];
  for (const k of ['potato', 'onion', 'flour'] as const) for (let v = 0; v < 3; v++) l.push(bag(k, v), bag(k, v, true));
  for (const [n, r, h, s] of [
    [12, 0.13, 0.06, 0.04],
    [46, 0.42, 0.16, 0.044],
    [60, 0.42, 0.3, 0.05],
  ])
    l.push(mesh(dome(n, r, h, s, 'potato'), foodMat()));
  l.push(mesh(dome(12, 0.13, 0.06, 0.04, 'potato'), std(0xffffff, 1, { map: mudSkin(), bumpMap: mudSkin(), bumpScale: 2 })));
  return l;
}
