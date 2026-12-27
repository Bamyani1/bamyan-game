import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { crowd, type Beast } from '../../world/animals/crowd';
import { load } from '../../world/animals/loads';
import type { Person } from '../person';

const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  STEP = 0.047,
  /** those at the corner that take the blow */ HIT = [0, 1, 6, 7, 12];
let kit: {
  board: THREE.BufferGeometry;
  whole: THREE.BufferGeometry;
  hit: THREE.BufferGeometry;
  shell: THREE.BufferGeometry;
  yolk: THREE.BufferGeometry;
  mats: THREE.Material[];
} | null = null;
function make() {
  const egg = new THREE.SphereGeometry(0.0215, 10, 7),
    p = egg.attributes.position,
    at = (i: number): [number, number] => [((i % 6) - 2.5) * STEP, (Math.floor(i / 6) - 2) * STEP],
    put = (l: number[], f: (i: number) => THREE.BufferGeometry) => mergeGeometries(l.map((i) => f(i).translate(at(i)[0], 0, at(i)[1])))!,
    all = Array.from({ length: 30 }, (_, i) => i);
  /* narrow end up */ for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      k = y > 0 ? 1 - y * 7 : 1;
    p.setXYZ(i, p.getX(i) * k, y * 1.32, p.getZ(i) * k);
  }
  egg.computeVertexNormals();
  const flat = (y: number, h: number, w: number) => new THREE.BoxGeometry(6 * STEP + w, h, 5 * STEP + w).translate(0, y, 0);
  /* nothing free fits: a stack of three paper trays, eggs on the uppermost */ kit = {
    board: mergeGeometries([
      flat(-0.012, 0.014, 0.014),
      flat(-0.038, 0.03, 0.002),
      flat(-0.06, 0.014, 0.014),
      flat(-0.086, 0.03, 0.002),
      flat(-0.108, 0.014, 0.014),
    ])!,
    whole: put(
      all.filter((i) => !HIT.includes(i)),
      (i) => egg.clone().rotateY(i),
    ),
    hit: put(HIT, (i) => egg.clone().rotateY(i)),
    shell: put(HIT, (i) => {
      const g = new THREE.SphereGeometry(0.0225, 12, 5, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
        q = g.attributes.position;
      /* the rim is broken in teeth, and one side stands higher */ for (let k = 0; k < q.count; k++)
        if (k < 13) q.setY(k, q.getY(k) + 0.007 * Math.sin((k % 12) * 2.4 + i) + 0.006 * Math.cos(((k % 12) / 12) * Math.PI * 2 + i * 2));
      g.computeVertexNormals();
      return g.scale(1, 1.2, 1).rotateZ(((i % 3) - 1) * 0.35);
    }),
    yolk: put(HIT, (i) =>
      new THREE.SphereGeometry(0.016 + (i % 3) * 0.003, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1.05, 0.5, 1)
        .translate(((i % 5) - 2) * 0.002, -0.006, 0.002),
    ),
    mats: [
      new THREE.MeshStandardMaterial({ name: 'egg_tray', color: 0x8d8a80, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ name: 'egg', color: 0xd9b48c, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ name: 'egg_yolk', color: 0xe8a21c, roughness: 0.2 }),
      new THREE.MeshStandardMaterial({ name: 'egg_shell', color: 0xe2c5a2, roughness: 0.6, side: THREE.DoubleSide }),
    ],
  };
  return kit;
}
/** What two hands carry lies straight between them, not straight before the body. */
export function level(p: Person) {
  const o = p.held?.o;
  if (!o || !p.rig || p.camD > 40) return;
  p.rig.bone('L_Hand', _a).sub(p.rig.bone('R_Hand', _b));
  o.rotation.y = Math.atan2(-_a.z, _a.x) - p.root.rotation.y;
}
/** Thirty eggs on paper trays. `userData.crack()`: somebody has run into them. */
export function eggs() {
  const k = kit ?? make(),
    o = new THREE.Group(),
    add = (g: THREE.BufferGeometry, m: number) => {
      const q = new THREE.Mesh(g, k.mats[m]);
      q.castShadow = q.receiveShadow = true;
      o.add(q);
      return q;
    };
  add(k.board, 0);
  add(k.whole, 1);
  const hit = add(k.hit, 1),
    broken = [add(k.yolk, 2), add(k.shell, 3)],
    is = (b: boolean) => {
      hit.visible = !b;
      for (const q of broken) q.visible = b;
    };
  is(false);
  o.userData.crack = () => is(true);
  return o;
}
/** Teapot and glasses on a round tray. */
export function tray(g: Game) {
  const o = new THREE.Group();
  void g.assets.instance('props/tea_set.glb').then((m) => {
    if (!m) return;
    m.scale.setScalar(0.78);
    o.add(m);
    g.engine.adopt(o);
  });
  return o;
}
/** A loaded donkey that stands and waits for its man. */
export class Donkey {
  private b: Beast;
  private o: THREE.Mesh;
  constructor(
    private g: Game,
    x: number,
    z: number,
    yaw: number,
  ) {
    const b = (this.b = crowd(g).add('donkey')),
      o = (this.o = load('bags'));
    b.x = x;
    b.z = z;
    b.y = g.world.floorAt(x, z, g.world.heightAt(x, z) + 0.6);
    b.yaw = yaw;
    b.clip = b.prev = 'idle';
    o.position.set(x, b.y, z);
    o.rotation.y = yaw;
    g.scene.add(o);
    g.engine.adopt(o);
  }
  remove() {
    crowd(this.g).drop(this.b);
    this.o.removeFromParent();
  }
}
