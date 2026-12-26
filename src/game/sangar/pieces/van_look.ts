import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, lathe, mats, mesh, once, rod, std } from '../../life/things';
/** What the listening van carries on its roof, and the telephone it looks for. Built here: no free model of a direction finder of this kind was found. */
const one = (...l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))!,
  ring = (r: number, t: number) => new THREE.TorusGeometry(r, t, 8, 36);
const cone = (r: number, l: number, seg: number) => new THREE.ConeGeometry(r, l, seg).rotateX(Math.PI / 2);
/** Length of the arrow, m, from its middle to its tip. */
export const TIP = 1.02;
const paint = once(() => ({
  box: std(0x565a4e, 0.72, { metalness: 0.2 }),
  arrow: std(0xd9cfae, 0.6),
  pale: std(0xffe2a8, 0.4, { emissive: 0xffc36a, emissiveIntensity: 1.5 }),
  red: std(0xff5a3c, 0.4, { emissive: 0xff2a12, emissiveIntensity: 3 }),
  off: std(0x6d6250, 0.5),
  black: std(0x17171a, 0.34),
}));
const geo = once(() => ({
  base: one(
    box(1.15, 0.05, 1.7).translate(0, 0.03, 0),
    box(0.52, 0.3, 0.62).translate(0.26, 0.2, -0.48),
    box(0.3, 0.2, 0.4).translate(-0.34, 0.15, -0.55),
    rod(0.17, 0.3, 14)
      .rotateZ(Math.PI / 2)
      .translate(-0.3, 0.22, 0.48),
  ),
  iron: one(
    rod(0.045, 0.62).translate(0, 0.34, 0.06),
    rod(0.11, 0.05, 14).translate(0, 0.62, 0.06),
    ...[-1, 1].flatMap((s) => [
      box(0.05, 0.05, 1.7).translate(s * 0.62, 0.02, 0),
      rod(0.018, 0.75)
        .rotateX(0.62 * s)
        .translate(0, 0.3, 0.06 + s * 0.2),
    ]),
    ...[-0.46, -0.14].map((x) =>
      rod(0.215, 0.02, 18)
        .rotateZ(Math.PI / 2)
        .translate(x, 0.24, 0.48),
    ),
    rod(0.014, 0.5).rotateZ(1.1).translate(0.1, 0.25, -0.1),
  ),
  horn: lathe(
    [
      [0.045, -0.2],
      [0.05, -0.12],
      [0.07, 0],
      [0.12, 0.12],
      [0.2, 0.2],
      [0.215, 0.205],
      [0.19, 0.19],
      [0.06, -0.02],
      [0.001, -0.04],
    ],
    24,
  ).rotateX(Math.PI / 2),
  /* the ring that hears, across the arrow, on top of it */ ear: one(
    ring(0.34, 0.022).translate(0, 0.52, 0),
    rod(0.02, 0.2).translate(0, 0.1, 0),
    box(0.09, 0.09, 0.09).translate(0, 0.17, 0),
    rod(0.03, 0.16).translate(0, -0.05, 0),
  ),
  /* thick enough to be read from every side, and its tail crossed, so that it is no thin line from any of them */ arrow: one(
    box(0.09, 0.15, 1.35).translate(0, 0, -0.14),
    cone(0.3, 0.52, 4)
      .rotateZ(Math.PI / 4)
      .translate(0, 0, TIP - 0.26),
    box(0.03, 0.46, 0.34).translate(0, 0, -0.78),
    box(0.46, 0.03, 0.34).translate(0, 0, -0.78),
  ),
  bulbs: one(...[-0.62, -0.32, -0.02, 0.28].flatMap((z) => [-1, 1].map((s) => new THREE.SphereGeometry(0.052, 10, 8).translate(s * 0.07, 0, z)))),
  lamp: new THREE.SphereGeometry(0.085, 14, 10).translate(0, 0, TIP + 0.02),
}));
export type Burn = 'pale' | 'red' | 'off';
export class Gear {
  o = new THREE.Group();
  /** turns with the arrow, which points along its +z */ head = new THREE.Group();
  private bulbs: THREE.Mesh;
  private lamp: THREE.Mesh;
  constructor() {
    const G = geo(),
      P = paint(),
      M = mats();
    mesh(G.base, P.box, 0, 0, 0, this.o);
    mesh(G.iron, M.iron, 0, 0, 0, this.o);
    const h = mesh(G.horn, P.box, 0.36, 0.26, 0.62, this.o);
    h.rotation.x = 0.08;
    this.head.position.set(0, 0.76, 0.06);
    mesh(G.ear, M.steel, 0, 0, 0, this.head);
    mesh(G.arrow, P.arrow, 0, 0, 0, this.head);
    this.bulbs = mesh(G.bulbs, P.pale, 0, 0, 0, this.head);
    this.lamp = mesh(G.lamp, P.pale, 0, 0, 0, this.head);
    this.bulbs.castShadow = this.lamp.castShadow = false;
    this.o.add(this.head);
  }
  burn(b: Burn) {
    const m = paint()[b];
    this.bulbs.material = this.lamp.material = m;
  }
}
const tel = once(() => ({
  body: one(
    new THREE.CylinderGeometry(0.075, 0.125, 0.1, 4, 1)
      .rotateY(Math.PI / 4)
      .scale(1, 1, 0.86)
      .translate(0, 0.055, 0),
    box(0.18, 0.012, 0.16).translate(0, 0.006, 0),
    ...[-1, 1].flatMap((s) => [box(0.02, 0.045, 0.02).translate(s * 0.05, 0.125, 0.018), box(0.02, 0.045, 0.02).translate(s * 0.05, 0.125, -0.018)]),
  ),
  steel: one(
    rod(0.034, 0.012, 20)
      .rotateX(Math.PI / 2 - 0.42)
      .translate(0, 0.066, 0.075),
    rod(0.007, 0.06)
      .rotateZ(Math.PI / 2)
      .translate(0.12, 0.06, 0),
    rod(0.006, 0.06).translate(0.148, 0.04, 0),
  ),
  knob: rod(0.012, 0.035)
    .rotateZ(Math.PI / 2)
    .translate(0.165, 0.012, 0),
  set: one(
    rod(0.013, 0.17).rotateZ(Math.PI / 2),
    ...[-1, 1].map((s) =>
      lathe(
        [
          [0.001, 0.02],
          [0.02, 0.016],
          [0.031, -0.018],
          [0.029, -0.026],
          [0.001, -0.022],
        ],
        18,
      ).translate(s * 0.09, -0.012, 0),
    ),
  ),
}));
/** The part of the telephone he holds to his ear, long side on x. */
export const handset = () => mesh(tel().set, paint().black);
/** An old black telephone with a crank, front along +z. `set` lies on it. */
export function telephone() {
  const o = new THREE.Group(),
    T = tel(),
    P = paint();
  mesh(T.body, P.black, 0, 0, 0, o);
  mesh(T.steel, mats().steel, 0, 0, 0, o);
  mesh(T.knob, P.black, 0, 0, 0, o);
  const set = handset();
  set.position.y = 0.158;
  o.add(set);
  return { o, set };
}
const TURNS = 60;
/** The cord between the two, a thin curled line that hangs a little; `to` lays it anew. */
export class Cord {
  o: THREE.Line;
  private p = new THREE.BufferAttribute(new Float32Array(TURNS * 3), 3);
  constructor() {
    const g = new THREE.BufferGeometry();
    this.p.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.p);
    this.o = new THREE.Line(g, wire());
    this.o.frustumCulled = false;
  }
  to(a: THREE.Vector3, b: THREE.Vector3) {
    for (let i = 0; i < TURNS; i++) {
      const k = i / (TURNS - 1),
        e = Math.min(1, 6 * Math.min(k, 1 - k)) * 0.012,
        w = i * 1.7;
      this.p.setXYZ(
        i,
        a.x + (b.x - a.x) * k + Math.cos(w) * e,
        a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 0.22 + Math.sin(w) * e,
        a.z + (b.z - a.z) * k + Math.sin(w * 0.7) * e,
      );
    }
    this.p.needsUpdate = true;
  }
  end() {
    this.o.removeFromParent();
    this.o.geometry.dispose();
  }
}
const wire = once(() => new THREE.LineBasicMaterial({ color: 0x141416 }));
/** One of each, to be prepared while the game loads. */
export function vanSamples() {
  const a = new Gear(),
    b = new Gear(),
    c = new Gear();
  a.burn('red');
  b.burn('off');
  return [a.o, b.o, c.o, telephone().o, new Cord().o];
}
