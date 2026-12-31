/** The mosque of Shah-do Shamshira by the river Kabul. A house of prayer: nobody fights here, nothing on it breaks, and its doors and gates stay shut. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pigeons, type Flock, type V3 } from '../../../pigeons';
import { look } from './look';
import { AT, EAST, END, KIOSK, paved, POLES, TABLES, toOwn, toWorld } from './plan';
import { D, DOMED, L, PORCH, STAIR, STEPS, YARD, build } from './shape';
import { RISE } from '../../../../world/valley/walk';
import { paving, square } from './square';
import type { Mesh } from './mesh';
/** Metres from its middle up to which the finer shapes are drawn. */
const REACH = [75, 260];
export const geometry = (lod: 0 | 1 | 2) => shape(build(lod));
export function shape(d: ReturnType<Mesh['data']>) {
  const e = new THREE.BufferGeometry();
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
  const T = STAIR;
  if (u > u1 - 0.3 && u < T.u1 + 0.1 && Math.abs(v) <= T.v + 0.05) return high;
  if (u > T.u0 && u < T.u1 && v < -T.v && v > -T.v - T.n * T.deep) return high + ((v + T.v) / T.deep) * T.high;
  const step = Math.ceil((YARD.v0 - v) / STEPS.deep);
  if (u > STEPS.u0 && u < STEPS.u1 && step >= 1 && step <= STEPS.n) return -step * STEPS.high;
  return u > YARD.u0 && u < YARD.u1 && v < YARD.v1 && (v > D - 0.5 || (u > L && v > YARD.v0)) ? 0 : null;
}
/** The pigeons that everybody feeds here: on the square, the yard and the landing, on ledges, roofs and the dome, and in the air. */
function birds(g: Game) {
  const ground = (x: number, z: number) => {
      const own = toOwn(x, z),
        h = floor(...own),
        y = g.world.heightAt(x, z) + (paved(...own) ? RISE : 0.05);
      return h === null ? y : Math.max(y, AT.y + h);
    },
    at = (u: number, v: number, y = 0): V3 => {
      const [x, z] = toWorld(u, v);
      return [x, AT.y + y, z];
    },
    spots: V3[] = [],
    line = (n: number, f: (t: number) => V3) => {
      for (let j = 0; j < n; j++) if ((j * 7) % 10 < 6) spots.push(f((j + 0.5 + 0.6 * Math.sin(j * 12.9)) / n));
    },
    { u0, u1, v } = PORCH;
  /* ridge and eaves of the porch */ line(24, (t) => at(u0 + (u1 + 0.6 - u0) * t, 0, 9.31));
  for (const s of [1, -1]) {
    line(30, (t) => at(u0 + (u1 + 0.6 - u0) * t, s * (v + 0.4), 7.6));
    line(26, (t) => at(u1 + 0.6, s * (v + 0.4) * t, 9.32 - 1.71 * t));
    line(28, (t) => at(9 + 6 * t, s * 0.15, 12.95 - 2.8 * t));
  }
  /* all over the roof of the stair house */ for (const s of [1, -1])
    line(90, (t) => {
      const down = 0.15 + 0.75 * ((t * 37.7) % 1);
      return at(9.2 + 6 * t, s * 2.5 * down, 12.93 - 3.2 * t - 1.7 * down);
    });
  /* ledges of the street side and the front */ line(44, (t) => at(-7 + 12.5 * t, -8.6, 12.92));
  line(34, (t) => at(-7 + 12.5 * t, -8.6, 7.2));
  line(30, (t) => at(9.1, -5.8 + 11.6 * t, 12.92));
  /* the dome: its edge, and two rings higher up */ for (const [n, r, y] of [
    [80, 6.35, 16.8],
    [46, 4.7, 17.85],
    [24, 2.2, 18.87],
  ])
    line(n, (t) => at(DOMED + r * Math.cos(t * 6.28), r * Math.sin(t * 6.28), y));
  const flocks: Flock[] = [
    { kind: 'walk', at: at(14.8, -8.8), r: 4, n: 190, ground },
    { kind: 'walk', at: at(3, -12), r: 2.6, n: 50, ground },
    { kind: 'walk', at: at(16, 7.4), r: 2, n: 24, ground },
    { kind: 'sit', at: at(4, -3, 9), r: 13, n: spots.length, spots },
    { kind: 'fly', at: at(6, -8, 20), r: 20, n: 44 },
  ];
  return pigeons(g, flocks, 0.12);
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    all: THREE.Mesh[] = [];
  let shown = -1,
    laid = '',
    looked = 0,
    around: THREE.Mesh[] = [],
    lay = () => {},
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
      const m = look(DOMED);
      g.engine.adoptMaterial(m);
      lay = () => {
        const own = (u: number, v: number) => g.world.heightAt(...toWorld(u, v)) - AT.y,
          key = [-30, -12, 0, 12, 24, 40, 55].map((u) => own(u, -11).toFixed(2)).join();
        if (key === laid) return;
        laid = key;
        /* his feet stand on it */ const { pos, idx } = paving(1, own).data(),
          feet = new Float32Array(pos.length);
        for (let q = 0; q < pos.length; q += 3) {
          const [x, z] = toWorld(pos[q], pos[q + 2]);
          feet.set([x, AT.y + pos[q + 1], z], q);
        }
        g.physics.unstream(group);
        g.physics.stream(...toWorld(8, -6), 55, () => g.physics.meshDesc(feet, Uint32Array.from(idx)), group);
        for (const e of around) {
          group.remove(e);
          e.geometry.dispose();
        }
        around = ([0, 1] as const).map((lod) => {
          const e = new THREE.Mesh(shape(square(lod, own).data()), m);
          e.name = `shamshira square ${lod}`;
          e.castShadow = !lod;
          e.receiveShadow = true;
          e.visible = lod === shown;
          group.add(e);
          return e;
        });
      };
      lay();
      for (const lod of [0, 1, 2] as const) {
        const e = new THREE.Mesh(geometry(lod), m);
        e.name = `shamshira ${lod}`;
        e.castShadow = e.receiveShadow = true;
        e.visible = false;
        /* near him the middle shape throws the wide shadows of the fine one */ if (lod < 2)
          g.engine.view.only(e, (pass) => (lod ? shown > 0 || pass > 0 : pass < 1));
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
      /* landing and stair, and the rails beside them */ const T = STAIR;
      solid(u1, T.u1, -T.v, T.v, -5, high);
      for (let j = 1; j <= T.n; j++) solid(T.u0, T.u1, -T.v - j * T.deep, -T.v, -3, high - j * T.high);
      solid(T.u1 - 0.16, T.u1 - 0.08, -T.v, T.v, high, high + 1.1);
      solid(u1, T.u1, T.v - 0.16, T.v - 0.08, high, high + 1.1);
      for (let j = 0; j < 5; j++) solid(T.u1 - 0.16, T.u1 - 0.08, -T.v - (j + 1) * 0.9, -T.v - j * 0.9, high - 1.8 - j * 0.54, high + 1 - (j + 0.5) * 0.54);
      /* poles, tables, kiosk; no weeds on the paving */ for (const [u, w] of POLES) solid(u - 0.12, u + 0.12, w - 0.12, w + 0.12, -2.5, 9);
      for (const [u, w, turn] of TABLES)
        solid(
          ...(Math.abs(Math.sin(turn)) > 0.7 ? ([u - 0.4, u + 0.4, w - 0.9, w + 0.9] as const) : ([u - 0.9, u + 0.9, w - 0.4, w + 0.4] as const)),
          -2.5,
          0.1,
        );
      solid(KIOSK.u - 0.95, KIOSK.u + 0.95, KIOSK.v - 0.7, KIOSK.v + 0.7, -2.5, 2);
      for (let u = END + 1; u < EAST; u += 2.4) for (let w = -23; w < 11; w += 2.4) if (paved(u, w)) g.world.clear.push([...toWorld(u, w), 1.8]);
      for (let j = 1; j <= STEPS.n; j++) solid(STEPS.u0, STEPS.u1, Y.v0 - j * STEPS.deep, Y.v0 + 0.1, -1.5, -j * STEPS.high);
      solid(Y.u0, Y.u1, D - 0.5, Y.v1, Y.foot, 0);
      solid(L - 0.5, Y.u1, Y.v0, D, Y.foot, 0);
      solid(Y.u0, Y.u1, Y.v1 - 0.36, Y.v1, 0, 1.95);
      solid(Y.u1 - 0.36, Y.u1, Y.v0, Y.v1, 0, 1.95);
      solid(Y.u0, Y.u0 + 0.36, D - 0.5, Y.v1, 0, 1.95);
      solid(L, T.u0, Y.v0, Y.v0 + 0.36, 0, 1.95);
      solid(T.u1, Y.u1, Y.v0, Y.v0 + 0.36, 0, 1.95);
      const foot = -T.v - T.n * T.deep;
      solid(T.u0, T.u1, foot + 0.1, foot + 0.2, -1, high - T.n * T.high + 2);
      for (let j = 0; j < 5; j++) solid(T.u0 + 0.08, T.u0 + 0.16, -T.v - (j + 1) * 0.9, -T.v - j * 0.9, high - 1.8 - j * 0.54, high + 1 - (j + 0.5) * 0.54);
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - AT.x) > 62 || Math.abs(z - AT.z) > 40) return null;
        const own = toOwn(x, z);
        if (paved(...own)) return g.world.heightAt(x, z) + RISE;
        const h = floor(...own);
        return h === null || AT.y + h > y + 1 ? null : AT.y + h;
      });
      const spot = (name: string, u: number, w: number, yaw: number) => g.world.setAnchor(name, ...toWorld(u, w), yaw + AT.turn, AT.y + (floor(u, w) ?? 0));
      spot('shamshira_front', 17, -9.6, Math.PI);
    },
    update() {
      flock?.update();
      if (shown < 2 && performance.now() - looked > 2000) {
        looked = performance.now();
        lay();
      }
      const c = g.camera.position,
        d = Math.hypot(c.x - AT.x, c.y - AT.y - 8, c.z - AT.z),
        /* a little slack, so that it does not flicker at the line */ far = (k: number) => d > REACH[k] * (shown > k ? 0.95 : 1.05),
        want = far(1) ? 2 : far(0) ? 1 : 0;
      if (want === shown) return;
      shown = want;
      all.forEach((e, j) => (e.visible = j === want || (!want && j === 1)));
      around.forEach((e, j) => (e.visible = j === want));
    },
  };
}
