/** Clothes from a rail on the pavement, as sold all over Mandawi and Shahr-e Naw. The same clothes and prices as in Bamyan's shop; the rail's place is a guess. */
import * as THREE from 'three';
import { ClothesShop } from '../../own/clothes';
import type { Spot } from '../../kit';
import { shop, type Info, type Shop } from '../act';
import type { Life } from '../index';
import { box, mats, mesh, once, rod, std } from '../things';
/** A long shirt on its hanger, hem at the bottom, seen from the front along x. */
const shirt = once(() => {
  const s = new THREE.Shape();
  s.moveTo(-0.07, 0);
  for (const [x, y] of [
    [-0.22, -0.05],
    [-0.31, -0.5],
    [-0.24, -0.53],
    [-0.185, -0.2],
    [-0.21, -0.98],
    [0.21, -0.98],
    [0.185, -0.2],
    [0.24, -0.53],
    [0.31, -0.5],
    [0.22, -0.05],
    [0.07, 0],
  ])
    s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, steps: 1, curveSegments: 4 });
  g.translate(0, 0, -0.015);
  g.computeVertexNormals();
  return g;
});
const TONES = [0xd9cfb8, 0xe9e7e0, 0x8fa9c0, 0x6c7050, 0x80807c, 0x3a3f4a, 0x5b4030, 0x26282c, 0x9c8a66];
export class ClothesRack extends ClothesShop {
  info: Info;
  r = 2.3;
  room: [number, number] = [2.6, 1];
  protected light = 1;
  protected hangs: readonly [number, number, number, number] | null = [0, 2.2, 0.55, 1];
  protected front = Math.PI;
  protected eye: [number, number, number][] = [
    [-0.3, 1.45, -2.3],
    [0.3, 1.45, -2.2],
    [-1.2, 1.5, -1.9],
  ];
  protected aim: [number, number, number] = [-0.35, 0.93, 0];
  constructor(
    L: Life,
    private at_: Shop,
  ) {
    super(L);
    this.who = at_.who;
    this.info = shop({ id: '', title: '', icon: 'cloth', note: ['Shirts, coats and hats from a rail on the pavement. You keep what you buy.'], hours: [8, 19.5] }, at_);
  }
  find(): Spot {
    return this.L.stand(this.at_.id, ...this.at_.at, true, this.at_.road);
  }
  build(root: THREE.Group) {
    const M = mats(),
      W = 1.25;
    for (const x of [-W, W]) {
      mesh(rod(0.018, 1.72), M.steel, x, 0.86, 1.05, root);
      mesh(box(0.05, 0.03, 0.6), M.iron, x, 0.03, 1.05, root);
    }
    mesh(rod(0.016, W * 2), M.steel, 0, 1.72, 1.05, root).rotation.z = Math.PI / 2;
    const n = 17,
      m = new THREE.InstancedMesh(shirt(), std(0xffffff, 1), n + 2),
      o = new THREE.Object3D(),
      c = new THREE.Color();
    for (let i = 0; i < n + 2; i++) {
      const front = i >= n;
      /* two hang with their front to the street */ o.position.set(front ? (i === n ? -0.72 : 0.72) : -1.05 + (i * 2.1) / (n - 1), 1.66, front ? 0.72 : 1.05);
      o.rotation.set(0, front ? 0 : Math.PI / 2 + Math.sin(i * 5) * 0.16, 0);
      o.scale.set(1, front ? 0.95 : 0.9 + 0.12 * Math.abs(Math.sin(i * 3.1)), 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.setHex(TONES[(i * 4 + (front ? 1 : 0)) % TONES.length]));
    }
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    for (const x of [-0.72, 0.72]) mesh(rod(0.006, 0.34, 6), M.iron, x, 1.7, 0.88, root).rotation.x = Math.PI / 2;
    /* hats on a box beside it */ mesh(box(0.55, 0.5, 0.4), M.wood, -1.75, 0.25, 0.95, root);
    const hat = new THREE.CylinderGeometry(0.115, 0.125, 0.07, 22),
      brim = new THREE.TorusGeometry(0.118, 0.02, 8, 22).rotateX(Math.PI / 2);
    for (const [x, z, k] of [
      [-1.88, 0.86, 0x6a4c32],
      [-1.62, 0.9, 0x77756f],
      [-1.76, 1.06, 0x8a6a48],
    ]) {
      const w = std(k, 1);
      mesh(hat, w, x, 0.55, z, root);
      mesh(brim, w, x, 0.525, z, root);
    }
    this.solid(0, 0.9, 1.05, W, 0.9, 0.24);
    this.solid(-1.75, 0.3, 0.95, 0.28, 0.3, 0.2);
    const p = this.person('man_b', this.who, 1.7, 0.75, -2.5, undefined, 2);
    p.brain = () => {
      p.ts = 0;
    };
  }
}
