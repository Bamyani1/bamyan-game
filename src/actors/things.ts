import * as THREE from 'three';
import type { Rig } from './rig';

/** What somebody is known by, in the hand or in the belt. A few boxes and turned shapes made here; nothing is loaded. */
export type Thing = 'book' | 'oldbook' | 'notebook' | 'papers' | 'case' | 'whip';
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V();
const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
let kit: Record<'paper' | 'red' | 'brown' | 'black' | 'board' | 'leather' | 'brass' | 'lash', THREE.Material> | null = null;
const mats = () =>
  (kit ??= {
    paper: mat(0xe6dfcc),
    red: mat(0x6a2a2a),
    brown: mat(0x5c4226),
    black: mat(0x1e1c1c, { roughness: 0.6 }),
    board: mat(0x7a5a38),
    leather: mat(0x3a2618, { roughness: 0.55 }),
    brass: mat(0xb08a3a, { metalness: 0.8, roughness: 0.35 }),
    lash: mat(0x2a1c12, { roughness: 0.7 }),
  });
function add(o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const q = new THREE.Mesh(g, m);
  q.position.set(x, y, z);
  q.castShadow = true;
  o.add(q);
  return q;
}
const smooth = (t: number) => {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
};

/** Covers, back and the pale block of pages; x through the covers, the back at -z. */
function book(h: number, w: number, t: number, cover: THREE.Material) {
  const o = new THREE.Group();
  add(o, new THREE.BoxGeometry(t - 0.006, h - 0.008, w - 0.006), mats().paper, 0, 0, 0.002);
  for (const s of [-1, 1]) add(o, new THREE.BoxGeometry(0.003, h, w), cover, s * (t / 2 - 0.0015));
  add(o, new THREE.BoxGeometry(t, h, 0.003), cover, 0, 0, -w / 2 + 0.0015);
  return o;
}
/** A board with forms under a clip. */
function papers() {
  const o = new THREE.Group(),
    m = mats();
  add(o, new THREE.BoxGeometry(0.006, 0.32, 0.23), m.board);
  add(o, new THREE.BoxGeometry(0.004, 0.297, 0.21), m.paper, 0.005, -0.006);
  add(o, new THREE.BoxGeometry(0.012, 0.022, 0.09), m.black, 0.006, 0.148);
  return o;
}
/** A doctor's bag: wide below, closed to a ridge above, hanging from its handle. */
function bag() {
  const o = new THREE.Group(),
    m = mats(),
    g = new THREE.BoxGeometry(0.14, 0.2, 0.34, 4, 6, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      t = smooth((y + 0.02) / 0.12),
      e = 1 - 0.1 * (Math.abs(p.getZ(i)) / 0.17) ** 3;
    p.setXYZ(i, p.getX(i) * (1 - 0.72 * t) * e, y * e, p.getZ(i) * (1 - 0.06 * t));
  }
  g.computeVertexNormals();
  add(o, g, m.leather, 0, -0.16);
  add(o, new THREE.TorusGeometry(0.05, 0.007, 6, 14, Math.PI), m.leather, 0, -0.058).rotation.y = Math.PI / 2;
  add(o, new THREE.BoxGeometry(0.03, 0.018, 0.03), m.brass, 0, -0.064);
  return o;
}
/** A rider's whip: a wound handle, the lash looped back to the hand. Its origin is where the belt holds it. */
function whip() {
  const o = new THREE.Group(),
    m = mats();
  add(o, new THREE.CylinderGeometry(0.009, 0.012, 0.4, 8), m.leather, 0, 0.08);
  add(o, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8), m.brass, 0, 0.285);
  const lash = new THREE.CatmullRomCurve3(
    [
      [0, -0.12, 0],
      [0.012, -0.3, 0.01],
      [0.03, -0.42, 0.012],
      [0.05, -0.3, 0.016],
      [0.03, -0.1, 0.014],
      [0.014, 0.02, 0.012],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  add(o, new THREE.TubeGeometry(lash, 20, 0.004, 5), m.lash);
  return o;
}
type Step = (r: Rig) => void;
/** In the right hand beside the leg; when both hands lie together in front, held there with both. */
function held(o: THREE.Object3D, drop: number, both = true): Step {
  return (r) => {
    r.palm(1, a);
    r.palm(0, b);
    r.local('Pelvis', c);
    const k = both && Math.min(a.z, b.z) > c.z + 0.06 ? smooth(1 - (a.distanceTo(b) - 0.1) / 0.14) : 0;
    o.position.copy(a).lerp(b.add(a).multiplyScalar(0.5), k);
    o.position.y -= drop * (1 - 0.4 * k);
    o.position.z += 0.035 * k;
    o.rotation.set(0, (-k * Math.PI) / 2, 0); /* its face to the street */
  };
}
const MAKE: Record<Thing, (root: THREE.Object3D) => Step> = {
  book: (root) => held(root.add(book(0.24, 0.17, 0.034, mats().red)).children.at(-1)!, 0.09),
  oldbook: (root) => held(root.add(book(0.21, 0.15, 0.045, mats().brown)).children.at(-1)!, 0.08),
  notebook: (root) => held(root.add(book(0.15, 0.1, 0.016, mats().black)).children.at(-1)!, 0.05),
  papers: (root) => held(root.add(papers()).children.at(-1)!, 0.12),
  case: (root) => held(root.add(bag()).children.at(-1)!, -0.03, false),
  whip: (root) => {
    const o = whip();
    root.add(o);
    o.rotation.set(0.2, 0, -0.45);
    return (r) => {
      r.local('Pelvis', c);
      o.position.set(c.x + 0.15, c.y + 0.03, c.z + 0.13);
    };
  },
};
/** Puts the things on somebody; the answer is called once a frame, after his bones are worked out. */
export function things(root: THREE.Object3D, list: Thing[]): Step {
  const steps = list.map((t) => MAKE[t](root));
  return (r) => {
    for (const f of steps) f(r);
  };
}
