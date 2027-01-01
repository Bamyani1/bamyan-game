/** The Kabul Silo on Silo Road with its mill. Sources, measures and guesses: plan.ts. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { look } from './look';
import { AT, END, MILL, toWorld, TURN, WIDE } from './plan';
import { build, SOLID } from './shape';
/** Metres from its walls up to which the finer shapes are drawn. */
const REACH = [70, 300];
export function geometry(lod: 0 | 1 | 2) {
  const d = build(lod).data(),
    e = new THREE.BufferGeometry();
  e.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  e.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3, true));
  e.setAttribute('aC', new THREE.BufferAttribute(d.col, 4, true));
  e.setIndex(new THREE.BufferAttribute(d.idx, 1));
  e.computeBoundingSphere();
  return e;
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    all: THREE.Mesh[] = [];
  let shown = -1;
  group.name = 'silo';
  group.position.set(AT.x, AT.y, AT.z);
  group.rotation.y = TURN;
  return {
    name: 'silo',
    init() {
      const m = look();
      g.engine.adoptMaterial(m);
      for (const lod of [0, 1, 2] as const) {
        const e = new THREE.Mesh(geometry(lod), m);
        e.name = `silo ${lod}`;
        e.castShadow = e.receiveShadow = true;
        e.visible = false;
        /* close by, the middle shape throws the wide shadows of the fine one */ if (lod < 2) g.engine.view.only(e, (pass) => (lod ? shown > 0 || pass > 0 : pass < 1));
        all.push(e);
        group.add(e);
      }
      g.scene.add(group);
      for (const [s0, s1, v0, v1, y0, y1] of SOLID) {
        const [x, z] = toWorld((s0 + s1) / 2, (v0 + v1) / 2);
        g.physics.stream(x, z, Math.hypot(s1 - s0, v1 - v0) / 2, () => g.physics.boxDesc(x, AT.y + (y0 + y1) / 2, z, (v1 - v0) / 2, (y1 - y0) / 2, (s1 - s0) / 2, TURN));
      }
      const spot = (name: string, s: number, v: number, to: [number, number]) => {
        const [x, z] = toWorld(s, v),
          [a, b] = toWorld(...to);
        g.world.setAnchor(name, x, z, Math.atan2(a - x, b - z));
      };
      spot('silo_road', -75, -12, [5, 9]);
      spot('silo_yard', 30, WIDE + 13, [8, WIDE]);
    },
    update() {
      const c = g.camera.position,
        C = Math.cos(TURN),
        S = Math.sin(TURN),
        [x, z] = [c.x - AT.x, c.z - AT.z],
        v = x * C - z * S,
        s = -x * S - z * C,
        d = Math.hypot(Math.max(0, -v, v - WIDE), Math.max(0, MILL.s0 - s, s - END), Math.max(0, c.y - AT.y - 50)),
        /* a little slack, so that it does not flicker at the line */ far = (k: number) => d > REACH[k] * (shown > k ? 0.95 : 1.05),
        want = far(1) ? 2 : far(0) ? 1 : 0;
      if (want === shown) return;
      shown = want;
      all.forEach((e, j) => (e.visible = j === want || (!want && j === 1)));
    },
  };
}
