/** The mosque of Shah-do Shamshira by the river Kabul. A house of prayer: nobody fights here, nothing on it breaks, and its doors stay shut. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pigeons, type Flock, type V3 } from '../../../pigeons';
import { look } from './look';
import { D, L, PORCH, STEPS, YARD, build } from './shape';
/** Middle of the main building, its floor above the city's zero, and the turn of its long axis from the east towards the north. */
export const AT = { x: 3652.9, z: 896.8, y: 12, turn: (24 * Math.PI) / 180 };
/** Metres from its middle up to which the finer shapes are drawn. */
const REACH = [75, 260];
const C = Math.cos(AT.turn),
  S = Math.sin(AT.turn);
export const toWorld = (u: number, v: number): [number, number] => [AT.x + u * C + v * S, AT.z - u * S + v * C];
const toOwn = (x: number, z: number): [number, number] => [(x - AT.x) * C - (z - AT.z) * S, (x - AT.x) * S + (z - AT.z) * C];
export function geometry(lod: 0 | 1 | 2) {
  const d = build(lod),
    e = new THREE.BufferGeometry();
  e.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  e.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3, true));
  e.setAttribute('aC', new THREE.BufferAttribute(d.col, 4, true));
  e.setIndex(new THREE.BufferAttribute(d.idx, 1));
  e.computeBoundingSphere();
  return e;
}
/** The height one stands on, from the yard to the porch. */
function floor(u: number, v: number) {
  const { u0, u1, v: w, floor: high } = PORCH;
  if (u > u0 - 0.2 && u < u1 + 0.2 && Math.abs(v) < w + 0.2) return high;
  if (Math.abs(v) < 1.9 && u >= u1 && u < u1 + 1.4) return high * Math.min(1, Math.max(0, 1 - (u - u1 - 0.1) / 1.28));
  const step = Math.ceil((YARD.v0 - v) / STEPS.deep);
  if (u > STEPS.u0 && u < STEPS.u1 && step >= 1 && step <= STEPS.n) return -step * STEPS.high;
  return u > YARD.u0 && u < YARD.u1 && v < YARD.v1 && (v > D - 0.5 || (u > L && v > YARD.v0)) ? 0 : null;
}
/** The pigeons that everybody feeds here: on the square before the porch, on the ledges and gables, and in the air. */
function birds(g: Game) {
  const at = (u: number, v: number, y?: number): V3 => {
      const [x, z] = toWorld(u, v);
      return [x, y === undefined ? g.world.heightAt(x, z) : AT.y + y, z];
    },
    spots: V3[] = [],
    line = (n: number, f: (t: number) => V3) => {
      for (let j = 0; j < n; j++) if ((j * 7) % 10 < 6) spots.push(f((j + 0.5 + 0.6 * Math.sin(j * 12.9)) / n));
    };
  /* ridge and eaves of the porch, the ledges of the north side, the edge of the dome */ line(20, (t) => at(PORCH.u0 + 5 * t, 0, 7.75));
  line(22, (t) => at(PORCH.u0 + 5 * t, -4.2, 6.13));
  line(34, (t) => at(-7 + 12.5 * t, -8.6, 12.92));
  line(26, (t) => at(-7 + 12.5 * t, -8.6, 7.2));
  line(30, (t) => at(-0.5 + 5.5 * Math.cos(t * 6.28), 5.5 * Math.sin(t * 6.28), 15.99));
  const flocks: Flock[] = [
    { kind: 'walk', at: at(18, -11.6), r: 4.6, n: 90 },
    { kind: 'walk', at: at(8, -13), r: 3, n: 30 },
    { kind: 'sit', at: at(4, -5, 9), r: 12, n: spots.length, spots },
    { kind: 'fly', at: at(6, -8, 19), r: 20, n: 26 },
  ];
  return pigeons(g, flocks, 0.12);
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    all: THREE.Mesh[] = [];
  let shown = -1,
    flock: ReturnType<typeof pigeons> | null = null;
  group.name = 'shamshira';
  group.position.set(AT.x, AT.y, AT.z);
  group.rotation.y = AT.turn;
  const solid = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => {
    const [x, z] = toWorld((u0 + u1) / 2, (v0 + v1) / 2);
    g.physics.stream(x, z, Math.hypot(u1 - u0, v1 - v0) / 2, () =>
      g.physics.boxDesc(x, AT.y + (y0 + y1) / 2, z, (u1 - u0) / 2, (y1 - y0) / 2, (v1 - v0) / 2, AT.turn),
    );
  };
  return {
    name: 'shamshira',
    init() {
      const m = look(-0.5);
      g.engine.adoptMaterial(m);
      for (const lod of [0, 1, 2] as const) {
        const e = new THREE.Mesh(geometry(lod), m);
        e.name = `shamshira ${lod}`;
        e.castShadow = e.receiveShadow = true;
        e.visible = false;
        all.push(e);
        group.add(e);
      }
      flock = birds(g);
      g.scene.add(group, flock.group);
      const { u0, u1, v, floor: high } = PORCH,
        Y = YARD;
      solid(-L, L, -D, D, -5, 15);
      solid(L - 0.5, u0 + 0.2, -2.3, 2.3, -5, 9);
      solid(u0, u1, -v, v, -5, high);
      solid(u0, u1 - 0.55, 0.55 - v, v - 0.55, high, 7);
      for (const s of [-1, 1])
        for (const [a, b] of [
          [u1 - 0.34, 0.34],
          [u1 - 0.34, 1.15],
          [u0 + 0.45, 0.34],
        ])
          solid(a - 0.27, a + 0.27, s * (v - b) - 0.27, s * (v - b) + 0.27, high, 4.4);
      for (let j = 0; j < 4; j++) solid(u1, u1 + 0.1 + (4 - j) * 0.32, -1.9, 1.9, -1, (high * (j + 1)) / 4);
      for (let j = 1; j <= STEPS.n; j++) solid(STEPS.u0, STEPS.u1, Y.v0 - j * STEPS.deep, Y.v0 + 0.1, -1.5, -j * STEPS.high);
      solid(Y.u0, Y.u1, D - 0.5, Y.v1, Y.foot, 0);
      solid(L - 0.5, Y.u1, Y.v0, D, Y.foot, 0);
      solid(Y.u0, Y.u1, Y.v1 - 0.36, Y.v1, 0, 1.95);
      solid(Y.u1 - 0.36, Y.u1, Y.v1 - 9.2, Y.v1, 0, 1.95);
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - AT.x) > 30 || Math.abs(z - AT.z) > 30) return null;
        const h = floor(...toOwn(x, z));
        return h === null || AT.y + h > y + 1 ? null : AT.y + h;
      });
      const spot = (name: string, u: number, w: number, yaw: number) => g.world.setAnchor(name, ...toWorld(u, w), yaw + AT.turn, AT.y + (floor(u, w) ?? 0));
      spot('shamshira_front', u1 + 2.6, -1, -Math.PI / 2);
      spot('shamshira_yard', 12, 8, Math.PI);
    },
    update() {
      flock?.update();
      const c = g.camera.position,
        d = Math.hypot(c.x - AT.x, c.y - AT.y - 8, c.z - AT.z),
        /* a little slack, so that it does not flicker at the line */ far = (k: number) => d > REACH[k] * (shown > k ? 0.95 : 1.05),
        want = far(1) ? 2 : far(0) ? 1 : 0;
      if (want === shown) return;
      shown = want;
      all.forEach((e, j) => (e.visible = j === want));
    },
  };
}
