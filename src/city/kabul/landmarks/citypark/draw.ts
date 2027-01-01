/** The drawn parts of the park in three degrees of detail, and where each moving part stands at a given moment. */
import * as THREE from 'three';
import { Mesh, type Lod } from '../khishti/mesh';
import { METRES } from '../zarnegar/art';
import { Kit, type Lamp } from './kit';
import { CAROUSEL, CUPS, PLANE, SWING, TOWER, WHEEL } from './plan';
import { cabin as inside, plane } from './plane';
import * as R from './rides';
import { PARTS, yard, yardLamps, type Part } from './yard';
export interface Drawn {
  gloss: THREE.BufferGeometry;
  skin: THREE.BufferGeometry;
}
/** What stands still in one part. */
export function still(part: Part, lod: Lod): Drawn {
  const k = new Kit(lod),
    m = new Mesh(lod, METRES);
  yard(k, m, part);
  if (part === PARTS[1]) plane(k);
  if (part === PARTS[1]) R.bases(k);
  return { gloss: k.geometry(), skin: m.geometry() };
}
export const room = () => {
  const k = new Kit(0);
  inside(k);
  return k.geometry();
};
export const lampList = (): Lamp[] => [...yardLamps(), ...R.rideLamps(), ...[-15, -5, 5, 15].map((o): Lamp => ({ at: [PLANE.s + 20 + Math.abs(o) * 0.45, PLANE.y + 0.2, PLANE.o + o], c: 0xfff0d8, size: 0.5 }))];
/** One kind of thing that moves: its shape at each degree, how many, their paint, its bulbs, and where they are. */
export interface Mover {
  id: string;
  shape: (k: Kit) => void;
  n: number;
  paint?: number[];
  /** middle, and how far round it reaches */ at: [number, number, number, number];
  far: number;
}
export const MOVERS: Mover[] = [
  { id: 'cabins', shape: (k) => R.cabin(k), n: WHEEL.cabins, paint: R.CABINS, at: [WHEEL.s, R.FLOOR.wheel + WHEEL.hub, WHEEL.o, WHEEL.r + 3], far: 2600 },
  { id: 'carousel', shape: R.carousel, n: 1, at: [CAROUSEL.s, R.FLOOR.carousel, CAROUSEL.o, 7], far: 700 },
  { id: 'cups floor', shape: R.cupsFloor, n: 1, at: [CUPS.s, R.FLOOR.cups, CUPS.o, 6], far: 500 },
  { id: 'cups', shape: R.cup, n: 6, paint: R.CUP_PAINT, at: [CUPS.s, R.FLOOR.cups, CUPS.o, 6], far: 400 },
  { id: 'swing', shape: R.swing, n: 1, at: [SWING.s, R.FLOOR.swing, SWING.o, 9], far: 900 },
  { id: 'chairs', shape: R.chair, n: R.CHAIRS.rings.reduce((n, r) => n + r[1], 0), at: [SWING.s, R.FLOOR.swing + 3, SWING.o, 9], far: 300 },
  { id: 'gondola', shape: R.gondola, n: 1, at: [TOWER.s, R.FLOOR.tower + TOWER.h / 2, TOWER.o, TOWER.h / 2 + 2], far: 900 },
];
const e = new THREE.Euler(0, 0, 0, 'YXZ'),
  q = new THREE.Quaternion(),
  v = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  ease = (t: number) => t * t * (3 - 2 * t);
const set = (m: THREE.Matrix4, x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) => m.compose(v.set(x, y, z), q.setFromEuler(e.set(pitch, yaw, roll)), one);
/** Height of the car of the drop tower over its floor, t seconds after the start of a round of 70 s: slowly up, a wait, a fall, brakes. */
export function drop(t: number) {
  const top = TOWER.h - 4,
    low = 0.75;
  t %= 70;
  if (t < 26) return low;
  if (t < 50) return low + (top - low) * ease((t - 26) / 24);
  if (t < 54) return top;
  const f = t - 54,
    /* free for 1.9 s, then the magnets */ free = 1.9,
    d = 4.9 * free * free;
  if (f < free) return top - 4.9 * f * f;
  const left = top - d - low,
    s = (2 * left) / (9.8 * free),
    b = Math.min(1, (f - free) / s);
  return low + left * (1 - b) * (1 - b);
}
/** What the rides do: seconds since the park opened today for each, the wheel's angle. */
export interface Turns {
  wheel: number;
  carousel: number;
  cups: number;
  swing: number;
  tower: number;
}
/** how fast a ride of `on` seconds turns, t into a round of `all`, 0 to 1 */
export const pace = (t: number, on: number, all: number, up = 7) => {
  t %= all;
  return t < up ? ease(t / up) : t < on - up ? 1 : t < on ? ease((on - t) / up) : 0;
};
/** Middle of a cabin in the park's axes. */
export function cabinAt(i: number, a: number, out = new THREE.Vector3()) {
  const f = a + (i / WHEEL.cabins) * 2 * Math.PI;
  return out.set(WHEEL.s, R.FLOOR.wheel + WHEEL.hub + Math.cos(f) * WHEEL.r - R.CABIN.drop, WHEEL.o + Math.sin(f) * WHEEL.r);
}
/** Places row i of a mover. speed: of the chair swing, 0 to 1. */
export function place(id: string, i: number, T: Turns, speed: number, m: THREE.Matrix4) {
  switch (id) {
    case 'cabins': {
      cabinAt(i, T.wheel, v);
      /* they swing a little on their axles */ return set(m, v.x, v.y, v.z, 0, 0.02 * Math.sin(T.wheel * 40 + i * 1.7));
    }
    case 'carousel':
      return set(m, CAROUSEL.s, R.FLOOR.carousel, CAROUSEL.o, T.carousel);
    case 'cups floor':
      return set(m, CUPS.s, R.FLOOR.cups, CUPS.o, T.cups);
    case 'cups': {
      const [x, , z] = R.CUP_AT[i],
        c = Math.cos(T.cups),
        s = Math.sin(T.cups);
      return set(m, CUPS.s + x * c + z * s, R.FLOOR.cups, CUPS.o - x * s + z * c, -T.cups * 2.3 + i);
    }
    case 'swing':
      return set(m, SWING.s, R.FLOOR.swing, SWING.o, T.swing);
    case 'chairs': {
      let n = i,
        ring = 0;
      while (n >= R.CHAIRS.rings[ring][1]) n -= R.CHAIRS.rings[ring++][1];
      const [r, many] = R.CHAIRS.rings[ring],
        a = T.swing + (n / many) * 2 * Math.PI + ring * 0.2;
      /* the chains lean out as it turns */ return set(m, SWING.s + Math.sin(a) * r, R.FLOOR.swing + R.CHAIRS.high + 0.1, SWING.o + Math.cos(a) * r, a + Math.PI / 2, 0, -speed * speed * (0.62 - ring * 0.12));
    }
    default:
      return set(m, TOWER.s, R.FLOOR.tower + 0.9 + drop(T.tower), TOWER.o, 0);
  }
}
