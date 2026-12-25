import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Stuff } from '../../../combat/types';
import type { Game } from '../../../core/types';
import { mats, std } from '../../life/things';
import { sandbags } from '../props';
import type { Wagon } from './train';
/**
 * What the carriages look like and what one bumps into. No free model of an old goods wagon with a roof to walk on, a hatch, ladders and a brake platform was found, so they are made here in code; the engine is a model (docs/credits/sangar_train.json).
 * Space of a carriage: x to the left, y up from the plain, z ahead, its middle at z 0. Couplings are in the middle between two of them.
 */
export type Kind = 'engine' | 'covered' | 'flat' | 'open' | 'last';
/** `x`, `z`: the middle of its rungs; (nx, nz): the way he hangs out from it; from `y0`, where the feet come on, up to the edge at `y1`. */
export interface Ladder { x: number; z: number; nx: number; nz: number; y0: number; y1: number; id: string }
type Box = [x: number, y: number, z: number, hx: number, hy: number, hz: number, stuff: Stuff];
export interface Shape { mass: number; boxes: Box[]; /** solid pieces by their corners */ solids: { v: Float32Array; stuff: Stuff }[]; ladders: Ladder[]; /** places to stand, height by x and z */ floors: ((x: number, z: number) => number | null)[]; /** the lever of the hook on the platform, at the coupling with the carriage before it, and the wheel of the hand brake */ lever?: THREE.Object3D; wheel?: THREE.Object3D; show?: (w: Wagon, along: number, dt: number) => void }
export interface Build { root: THREE.Group; shape: Shape }

/** Sizes in metres. */
export const RAIL = 0.42, FLOOR = 1.7, EAVES = 4.32, CROWN = 4.7, WIDE = 1.55, BACK = -6.85, FRONT = 5.95, PLATFORM = 6.75, HALF = 7.365;
/** The hatch in the roof of the last one, and the wall inside. */ export const HATCH = { x: 0, z: 1.6, w: 0.5, l: 0.55 }, WALL = -2.2, DOOR = { x: -0.35, w: 0.45, h: 1.95 };
/** Where he stands to pull the hook, to turn the brake, in the space of the carriage. */ export const HOOK = { x: 0.1, y: 2.28, z: 6.62 }, BRAKE = { x: -1.08, y: 2.62, z: 6.3 };
const ENGINE = 17.2, WHEEL = 0.46, { PI, abs, min, max, sin, cos } = Math;
export const lengthOf = (k: Kind) => (k === 'engine' ? ENGINE : HALF * 2);
/** The roof: an arch with a path of boards along its middle. */
export const roofY = (x: number) => { x = abs(x); const arch = CROWN - (CROWN - EAVES) * (x / 1.62) ** 2; return x < 0.36 ? CROWN + 0.05 : x < 0.44 ? arch + 0.05 * (1 - (x - 0.36) / 0.08) : arch; };

type Skin = 'paint' | 'iron' | 'boards' | 'roof' | 'cloth';
const TILE: Record<Skin, number> = { paint: 1.7, iron: 1, boards: 1.7, roof: 1.5, cloth: 1.2 }, dice = (n: number) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Collects shapes by what they are made of; pictures lie on them in metres. */
class Kit {
  parts = new Map<Skin, THREE.BufferGeometry[]>(); private n = 0;
  add(k: Skin, g: THREE.BufferGeometry) { let a = this.parts.get(k); if (!a) this.parts.set(k, (a = [])); a.push(g.index ? g.toNonIndexed() : g); return g; }
  /** `turn`: the boards lie the other way; `rx`, `rz`: tilted about its middle. */
  box(k: Skin, w: number, h: number, d: number, x: number, y: number, z: number, o: { turn?: boolean; rx?: number; rz?: number; ry?: number } = {}) {
    const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, t = TILE[k], q = dice(++this.n) * 5, r = dice(this.n + 0.5) * 5;
    for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), X = abs(N.getX(i)) > 0.5, Y = abs(N.getY(i)) > 0.5; let u = X ? c : a, v = Y ? c : b; if (o.turn) [u, v] = [v, u]; U.setXY(i, u / t + q, v / t + r); }
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); return this.add(k, g.translate(x, y, z));
  }
  rod(k: Skin, r: number, l: number, x: number, y: number, z: number, way: 'x' | 'y' | 'z', n = 8, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, l, n); if (way === 'x') g.rotateZ(PI / 2); if (way === 'z') g.rotateX(PI / 2); return this.add(k, g.translate(x, y, z)); }
  /** A line of iron between two points. */
  bar(r: number, a: [number, number, number], b: [number, number, number], n = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); return this.add('iron', g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)); }
  ladder(l: Ladder) {
    const s = 0.21, off = 0.1, tx = -l.nz, tz = l.nx /* along the rungs */, x = l.x + l.nx * off, z = l.z + l.nz * off, y1 = l.y1 + 0.02;
    for (const q of [-s, s]) { this.bar(0.019, [x + tx * q, l.y0 - 0.1, z + tz * q], [x + tx * q, y1, z + tz * q]); for (const y of [l.y0 + 0.15, (l.y0 + y1) / 2, y1 - 0.12]) this.bar(0.012, [x + tx * q, y, z + tz * q], [l.x + tx * q, y, l.z + tz * q], 5); }
    for (let y = l.y0; y < l.y1 - 0.08; y += RUNG) this.bar(0.0145, [x + tx * s, y, z + tz * s], [x - tx * s, y, z - tz * s]);
  }
  build(M: Record<Skin, THREE.Material>, into: THREE.Group) { for (const [k, a] of this.parts) { const m = new THREE.Mesh(mergeGeometries(a)!, M[k]); m.castShadow = m.receiveShadow = true; into.add(m); } }
}
/** From rung to rung. */ export const RUNG = 0.32;

/** Frame, buffers, hooks, bogies: the same under every wagon. */
function chassis(K: Kit) {
  for (const s of [-1, 1]) { K.box('iron', 0.14, 0.32, PLATFORM - BACK, s * 1.05, 1.42, (PLATFORM + BACK) / 2); K.box('iron', 0.1, 0.16, PLATFORM - BACK, s * 1.5, 1.6, (PLATFORM + BACK) / 2); }
  for (let z = BACK + 0.6; z < PLATFORM; z += 1.52) K.box('iron', 2.9, 0.12, 0.1, 0, 1.55, z);
  for (const [z, d] of [[PLATFORM, 1], [BACK, -1]]) {
    K.box('iron', 2.9, 0.34, 0.1, 0, 1.46, z - d * 0.05); const l = HALF - abs(z);
    for (const s of [-0.87, 0.87]) { K.rod('iron', 0.12, l * 0.55, s, 1.48, z + d * l * 0.275, 'z', 12); K.rod('iron', 0.055, l, s, 1.48, z + d * l * 0.48, 'z', 10); K.rod('iron', 0.225, 0.045, s, 1.48, z + d * (l - 0.03), 'z', 18); }
    K.bar(0.018, [-1.3, 0.75, z], [-1.3, 1.35, z]); K.bar(0.018, [1.3, 0.75, z], [1.3, 1.35, z]); K.rod('iron', 0.03, 0.35, 0.35, 1.18, z + d * 0.05, 'y'); /* the hose of the brake */
  }
  for (const c of [-4.6, 4.6]) {
    for (const s of [-1, 1]) { const x = s * 0.98; K.box('iron', 0.1, 0.2, 2.5, x, 0.98, c); K.box('iron', 0.12, 0.34, 0.5, x, 1.02, c); for (const a of [-0.9, 0.9]) { K.box('iron', 0.16, 0.26, 0.26, x + s * 0.02, RAIL + WHEEL, c + a); K.rod('iron', 0.075, 0.12, x + s * 0.12, RAIL + WHEEL, c + a, 'x', 12); } for (const a of [-0.16, 0, 0.16]) K.rod('iron', 0.055, 0.3, x + s * 0.02, 1.2, c + a, 'y', 8); for (const a of [-1.42, -0.38, 0.38, 1.42]) K.box('iron', 0.1, 0.3, 0.05, s * 0.76, RAIL + WHEEL - 0.05, c + a); }
    K.box('iron', 1.9, 0.18, 0.36, 0, 1.08, c);
  }
  K.rod('iron', 0.19, 0.9, 0.45, 1.05, 0.6, 'z', 14); K.box('iron', 0.5, 0.36, 1.1, -0.75, 1.1, -0.4); K.bar(0.02, [0, 1.1, -4], [0, 1.1, 4]);
}
/** Platform at the front end with the post of the hand brake and a rail at its side. */
function platform(K: Kit, boxes: Box[]) {
  const l = PLATFORM - FRONT, z = (PLATFORM + FRONT) / 2; for (let i = 0; i < 4; i++) K.box('boards', 2.96, 0.05, l / 4 - 0.012, 0, FLOOR - 0.025, FRONT + (l / 4) * (i + 0.5), { turn: true });
  K.bar(0.024, [BRAKE.x, 0.95, BRAKE.z], [BRAKE.x, BRAKE.y, BRAKE.z]); K.box('iron', 0.12, 0.05, 0.12, BRAKE.x, FLOOR + 0.02, BRAKE.z);
  for (const s of [1]) { K.bar(0.02, [s * 1.45, FLOOR, FRONT + 0.06], [s * 1.45, FLOOR + 1.05, FRONT + 0.06]); K.bar(0.02, [s * 1.45, FLOOR, PLATFORM - 0.06], [s * 1.45, FLOOR + 1.05, PLATFORM - 0.06]); K.bar(0.02, [s * 1.45, FLOOR + 1.05, FRONT + 0.06], [s * 1.45, FLOOR + 1.05, PLATFORM - 0.06]); K.bar(0.014, [s * 1.45, FLOOR + 0.55, FRONT + 0.06], [s * 1.45, FLOOR + 0.55, PLATFORM - 0.06]); boxes.push([s * 1.47, FLOOR + 0.54, z, 0.03, 0.54, l / 2, 'metal']); }
  K.box('iron', 0.34, 0.03, 0.28, -1.3, 0.98, PLATFORM - 0.25); /* a step below the platform */
}
const wheelGeo = () => { const g: THREE.BufferGeometry[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; g.push(new THREE.TorusGeometry(0.2, 0.016, 6, 5, PI / 8).rotateZ(a)); } for (let i = 0; i < 4; i++) g.push(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6).translate(0, 0.1, 0).rotateZ((i * PI) / 2)); g.push(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10).rotateX(PI / 2)); return mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!.rotateX(-PI / 2); };
const leverGeo = () => mergeGeometries([new THREE.CylinderGeometry(0.018, 0.022, 0.78, 8).translate(0, 0.39, 0), new THREE.CylinderGeometry(0.027, 0.027, 0.16, 10).translate(0, 0.8, 0), new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12).rotateZ(PI / 2)].map((q) => q.toNonIndexed()))!;
const axleGeo = () => { const p: [number, number][] = [[0.05, -0.07], [WHEEL + 0.03, -0.065], [WHEEL + 0.03, -0.035], [WHEEL, -0.03], [WHEEL - 0.012, 0.07], [WHEEL - 0.07, 0.07], [WHEEL - 0.09, 0.02], [0.14, 0.01], [0.12, 0.08], [0.05, 0.08]], w = (s: number) => { const q = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y * s)), 28); if (s < 0) { const i = q.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } q.computeVertexNormals(); } return q.rotateZ(-PI / 2).translate(s * 0.76, 0, 0); }; const hole = (s: number) => Array.from({ length: 4 }, (_, i) => new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8).rotateZ(PI / 2).translate(s * 0.785, cos((i * PI) / 2) * 0.27, sin((i * PI) / 2) * 0.27)); return mergeGeometries([w(1), w(-1), new THREE.CylinderGeometry(0.065, 0.065, 1.95, 12).rotateZ(PI / 2), ...hole(1), ...hole(-1)].map((q) => (q.index ? q.toNonIndexed() : q)))!; };
/** The chain that hangs between two carriages, 1.2 m, from the hook of the one behind to the one before. */
const chainGeo = () => { const g: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) g.push(new THREE.TorusGeometry(0.075, 0.021, 6, 12).scale(0.72, 1, 1).rotateY(i % 2 ? PI / 2 : 0).rotateX(PI / 2).translate(0, 0, 0.1 + i * 0.125)); return mergeGeometries(g.map((q) => q.toNonIndexed()))!; };

/** The roof to stand on, in solid pieces without inner edges: on a net of triangles he gets caught at the seams. */
function solidRoof(a: number, b: number, hole: typeof HATCH | null) {
  const W = 1.64, bow = (x: number) => CROWN - (CROWN - EAVES) * (x / 1.62) ** 2, o: { v: Float32Array; stuff: Stuff }[] = [];
  const piece = (top: [number, number][], low: number, z0: number, z1: number, stuff: Stuff) => { const v: number[] = [], e = [top[0][0], top[top.length - 1][0]]; for (const z of [z0, z1]) { for (const [x, y] of top) v.push(x, y, z); for (const x of e) v.push(x, low, z); } o.push({ v: new Float32Array(v), stuff }); };
  const bent = (x0: number, x1: number) => { const n = Math.ceil((x1 - x0) / 0.3); return Array.from({ length: n + 1 }, (_, i): [number, number] => { const x = x0 + ((x1 - x0) * i) / n; return [x, bow(x)]; }); };
  for (const [s, e] of hole ? [[a, hole.z - hole.l], [hole.z + hole.l, b]] : [[a, b]]) { piece(bent(-W, W), bow(W) - 0.04, s, e, 'metal'); piece([[-0.44, bow(0.44)], [-0.36, CROWN + 0.05], [0.36, CROWN + 0.05], [0.44, bow(0.44)]], bow(0.44) - 0.05, s, e, 'wood'); }
  if (hole) for (const [x0, x1] of [[-W, -hole.w], [hole.w, W]]) piece(bent(x0, x1), bow(W) - 0.04, hole.z - hole.l, hole.z + hole.l, 'metal');
  return o;
}
/** A tube of the roof as triangles, along z from a to b, with room for a hole. */
function arch(a: number, b: number, thick: number, hole: typeof HATCH | null) {
  const X = [-1.64, -1.3, -0.95, -0.6, -0.5, -0.44, -0.36, 0, 0.36, 0.44, 0.5, 0.6, 0.95, 1.3, 1.64], Z = hole ? [a, hole.z - hole.l, hole.z + hole.l, b] : [a, (a + b) / 2, b], v: number[] = [], ix: number[] = [], n = X.length, m = Z.length;
  for (const d of [0, thick]) for (const z of Z) for (const x of X) v.push(x, roofY(x) - d, z); const S = n * m, open = (i: number, j: number) => !!hole && j === 1 && X[i] >= -hole.w && X[i + 1] <= hole.w, at = (l: number, i: number, j: number) => l * S + j * n + i;
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { if (open(i, j)) continue; ix.push(at(0, i, j), at(0, i, j + 1), at(0, i + 1, j), at(0, i + 1, j), at(0, i, j + 1), at(0, i + 1, j + 1), at(1, i, j), at(1, i + 1, j), at(1, i, j + 1), at(1, i + 1, j), at(1, i + 1, j + 1), at(1, i, j + 1)); for (const [di, p, q] of [[-1, [i, j], [i, j + 1]], [1, [i + 1, j + 1], [i + 1, j]]] as const) if (i + di < 0 || i + di >= n - 1 || open(i + di, j)) wall(p, q); for (const [dj, p, q] of [[-1, [i + 1, j], [i, j]], [1, [i, j + 1], [i + 1, j + 1]]] as const) if (j + dj < 0 || j + dj >= m - 1 || open(i, j + dj)) wall(p, q); }
  function wall(p: readonly [number, number], q: readonly [number, number]) { const A = at(0, p[0], p[1]), B = at(0, q[0], q[1]), C = at(1, p[0], p[1]), D = at(1, q[0], q[1]); ix.push(A, C, B, B, C, D); }
  return { v: new Float32Array(v), i: new Uint32Array(ix) };
}
/** The same roof to look at: iron sheets over the arch, a path of three boards on it. */
function roof(K: Kit, a: number, b: number, hole: typeof HATCH | null) {
  const q = arch(a, b, 0.05, hole), p = Array.from(q.v), g = new THREE.BufferGeometry(); for (let i = 0; i < p.length; i += 3) p[i + 1] = EAVES + (CROWN - EAVES) * (1 - (p[i] / 1.62) ** 2) - (i >= p.length / 2 ? 0.05 : 0); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap((_, i) => (i % 3 ? [] : [p[i + 2] / TILE.roof, p[i] / TILE.roof])), 2)); g.setIndex(Array.from(q.i)); const flat = g.toNonIndexed(); flat.computeVertexNormals(); K.add('roof', flat);
  const parts = hole ? [[a, hole.z - hole.l - 0.05], [hole.z + hole.l + 0.05, b]] : [[a, b]]; for (const [s, e] of parts) { for (let i = -1; i <= 1; i++) { let z = s; while (z < e - 0.05) { const l = min(e - z, 2.4 + dice(z + i * 3) * 1.4); K.box('boards', 0.21, 0.035, l - 0.015, i * 0.235, CROWN + 0.032 + dice(z * 3 + i) * 0.006, z + l / 2); z += l; } } for (let z = s + 0.4; z < e; z += 1.6) K.box('iron', 0.74, 0.03, 0.06, 0, CROWN + 0.002, z); }
  for (let z = a + 0.02; z <= b; z += (b - a - 0.04) / 6) if (!hole || abs(z - hole.z) > hole.l + 0.1) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x0 = 0.45 + i * 0.3, x1 = x0 + 0.3, y = (x: number) => EAVES + (CROWN - EAVES) * (1 - (x / 1.62) ** 2) + 0.012; K.box('iron', Math.hypot(0.3, y(x1) - y(x0)) + 0.01, 0.022, 0.045, s * (x0 + 0.15), (y(x0) + y(x1)) / 2, z, { rz: s * Math.atan2(y(x1) - y(x0), 0.3) }); }
}
/** Wooden walls on iron ribs, a sliding door in the middle of both sides. */
function walls(K: Kit, o: { door: boolean }) {
  const H = EAVES - FLOOR + 0.06, y = FLOOR + H / 2 - 0.06, L = FRONT - BACK, m = (FRONT + BACK) / 2; for (const s of [-1, 1]) {
    K.box('paint', 0.07, H, L, s * (WIDE - 0.035), y, m); for (let z = BACK + 0.04; z <= FRONT; z += (L - 0.08) / 8) K.box('iron', 0.05, H + 0.1, 0.08, s * (WIDE + 0.02), y, z); K.box('iron', 0.06, 0.1, L, s * (WIDE + 0.02), EAVES - 0.03, m); K.box('iron', 0.06, 0.1, L, s * (WIDE + 0.02), FLOOR - 0.03, m);
    for (const [z0, z1] of [[BACK + 0.1, BACK + 3.1], [FRONT - 0.1, FRONT - 3.1]] as const) K.bar(0.022, [s * (WIDE + 0.025), FLOOR, z0], [s * (WIDE + 0.025), EAVES - 0.1, z1]);
    const d = s * (WIDE + 0.085); K.box('paint', 0.05, 2.36, 2.1, d, FLOOR + 1.2, m); for (const z of [m - 1.03, m, m + 1.03]) K.box('iron', 0.03, 2.38, 0.07, d + s * 0.03, FLOOR + 1.2, z); for (const h of [0.05, 1.2, 2.34]) K.box('iron', 0.03, 0.07, 2.1, d + s * 0.03, FLOOR + h, m); K.box('iron', 0.05, 0.07, 4.4, d, EAVES - 0.16, m - 0.9); K.box('iron', 0.06, 0.04, 4.4, d, FLOOR - 0.02, m - 0.9); K.box('iron', 0.04, 0.26, 0.04, d + s * 0.06, FLOOR + 1.15, m + 0.86);
    for (const z of [m - 3.9, m + 3.9]) { K.box('iron', 0.03, 0.42, 0.72, s * (WIDE + 0.01), EAVES - 0.45, z); for (let i = 0; i < 4; i++) K.box('iron', 0.05, 0.02, 0.62, s * (WIDE + 0.03), EAVES - 0.6 + i * 0.1, z, { rz: s * 0.6 }); }
  }
  const end = (z: number, n: number) => { if (n > 0 && o.door) { const a = DOOR.x - DOOR.w, b = DOOR.x + DOOR.w; K.box('paint', a + WIDE, H, 0.07, (a - WIDE) / 2, y, z); K.box('paint', WIDE - b, H, 0.07, (b + WIDE) / 2, y, z); K.box('paint', DOOR.w * 2, H - DOOR.h, 0.07, DOOR.x, FLOOR + DOOR.h + (H - DOOR.h) / 2 - 0.03, z); for (const x of [a, b]) K.box('iron', 0.06, DOOR.h, 0.1, x, FLOOR + DOOR.h / 2, z); K.box('iron', DOOR.w * 2, 0.06, 0.1, DOOR.x, FLOOR + DOOR.h, z); /* the door stands open, against the wall inside */ K.box('paint', 0.86, DOOR.h - 0.05, 0.04, DOOR.x - DOOR.w - 0.02, FLOOR + DOOR.h / 2, z - 0.48, { ry: PI / 2 }); } else K.box('paint', WIDE * 2 - 0.02, H, 0.07, 0, y, z); K.box('paint', 2.3, 0.26, 0.06, 0, EAVES + 0.08, z); for (const x of [-WIDE + 0.03, WIDE - 0.03]) K.box('iron', 0.09, H + 0.05, 0.09, x, y, z + n * 0.02); if (!(n > 0 && o.door)) for (const h of [0.75, 1.75]) K.box('iron', WIDE * 2, 0.08, 0.05, 0, FLOOR + h, z + n * 0.05); }; end(FRONT - 0.035, 1); end(BACK + 0.035, -1);
}
const endLadders = (y: number): Ladder[] => [{ id: 'front', x: 0.78, z: FRONT, nx: 0, nz: 1, y0: FLOOR + 0.3, y1: y }, { id: 'rear', x: -0.78, z: BACK, nx: 0, nz: -1, y0: 1.42, y1: y }, { id: 'left', x: WIDE + 0.03, z: BACK + 0.45, nx: 1, nz: 0, y0: 0.98, y1: min(y, EAVES) }, { id: 'right', x: -WIDE - 0.03, z: BACK + 0.45, nx: -1, nz: 0, y0: 0.98, y1: min(y, EAVES) }];
const inRoof = (x: number, z: number) => abs(x) < 1.6 && z > BACK - 0.02 && z < FRONT + 0.02, onPlatform = (x: number, z: number) => (abs(x) < 1.48 && z >= FRONT && z <= PLATFORM ? FLOOR : null), frameBoxes = (): Box[] => [[0, 1.44, (PLATFORM + BACK) / 2, 1.5, 0.26, (PLATFORM - BACK) / 2, 'metal'], [0, 0.98, 4.6, 1, 0.3, 1.3, 'metal'], [0, 0.98, -4.6, 1, 0.3, 1.3, 'metal'], [0, 1.48, HALF - 0.31, 1.05, 0.12, 0.28, 'metal'], [0, 1.48, -HALF + 0.26, 1.05, 0.12, 0.24, 'metal']];
/** A crate of rough boards with corners. */
function crate(K: Kit, B: Box[], x: number, y: number, z: number, w: number, h: number, d: number) { K.box('boards', w, h, d, x, y + h / 2, z, { turn: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) { K.box('boards', 0.09, h + 0.01, 0.025, x + a * (w / 2 - 0.045), y + h / 2, z + b * (d / 2 + 0.01)); K.box('boards', 0.025, h + 0.01, 0.09, x + a * (w / 2 + 0.01), y + h / 2, z + b * (d / 2 - 0.045)); } for (const b of [-1, 1]) for (const v of [0.05, h - 0.05]) K.box('boards', w, 0.09, 0.025, x, y + v, z + b * (d / 2 + 0.012), { turn: true }); B.push([x, y + h / 2, z, w / 2, h / 2, d / 2, 'wood']); }
/** A load under a cloth, tied down. */
function covered(K: Kit, B: Box[], y: number, z: number, w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d, 14, 8, 20), P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { let X = P.getX(i), Y = P.getY(i) + h / 2, Z = P.getZ(i); const u = X / (w / 2), v = Z / (d / 2), t = Y / h; const r = 0.16; X -= Math.sign(X) * r * max(0, (t - 0.72) / 0.28) ** 2; Z -= Math.sign(Z) * r * max(0, (t - 0.72) / 0.28) ** 2; const fold = (1 - t) * 0.05 * (sin(Z * 7.3 + Y * 1.7) * abs(u) ** 8 * Math.sign(X) + 0); X += fold; Z += (1 - t) * 0.05 * sin(X * 8.1 + Y * 2) * abs(v) ** 8 * Math.sign(Z); if (t > 0.9) Y += 0.05 * sin(X * 3.1 + 1) * cos(Z * 2.3) - 0.03; const nx = abs(N.getX(i)) > 0.5, ny = abs(N.getY(i)) > 0.5; U.setXY(i, (nx ? Z : X) / TILE.cloth, (ny ? Z : Y) / TILE.cloth); P.setXYZ(i, X, Y, Z); } g.computeVertexNormals(); K.add('cloth', g.translate(0, y, z));
  for (let q = -d / 2 + 0.5; q < d / 2; q += (d - 1) / 2) { const e = w / 2 + 0.02, T = y + h; K.bar(0.011, [-e - 0.06, y, z + q], [-e + 0.12, T - 0.05, z + q], 5); K.bar(0.011, [e + 0.06, y, z + q], [e - 0.12, T - 0.05, z + q], 5); K.bar(0.011, [-e + 0.12, T - 0.05, z + q], [0, T + 0.045, z + q], 5); K.bar(0.011, [e - 0.12, T - 0.05, z + q], [0, T + 0.045, z + q], 5); } B.push([0, y + h / 2, z, w / 2 - 0.02, h / 2, d / 2 - 0.02, 'cloth']);
}
function deck(K: Kit, a: number, b: number) { for (let z = a, i = 0; z < b - 0.01; z += 0.24, i++) K.box('boards', 3.02, 0.05, 0.228, 0, FLOOR - 0.025 - dice(i) * 0.006, z + 0.12, { turn: true }); }
const bags = (root: THREE.Group, B: Box[], x: number, y: number, z: number, yaw: number) => { const o = sandbags(6); o.position.set(x, y - 0.03, z); o.rotation.y = yaw; o.castShadow = o.receiveShadow = true; root.add(o); const s = abs(sin(yaw)) > 0.5; B.push([x, y + 0.43, z, s ? 0.2 : 1.5, 0.46, s ? 1.5 : 0.2, 'earth']); };

const COLOUR = [0x8d6552, 0x6f7a70, 0x94765a, 0x7c5f56, 0x7f8078];
export async function builders(g: Game): Promise<(k: Kind, i: number) => Build> {
  const A = g.assets, [paint, roofing, boards, tarp, loco] = await Promise.all([A.pbr('wood_planks', { color: 0xffffff }), A.pbr('corrugated_metal', { color: 0x9a948c, metalness: 0.25, side: THREE.DoubleSide }), A.pbr('wood_planks', { color: 0xb9ab98 }), A.pbr('fabric', { color: 0x77745c }), A.instance('sangar/train/engine.glb')]);
  const iron = std(0x3a3530, 0.72, { metalness: 0.35 }), paints = COLOUR.map((c) => { const m = paint.clone(); m.color.set(c); return m; }), axles = axleGeo(), turn = wheelGeo(), pull = leverGeo(), chain = chainGeo(), M = new THREE.Matrix4(), steel = mats().iron;
  const rolling = (root: THREE.Group, at: number[], r: number) => { const o = new THREE.InstancedMesh(axles, steel, at.length); o.castShadow = true; root.add(o); let last = NaN; return (along: number) => { const a = (along / r) % (2 * PI); if (a === last) return; last = a; at.forEach((z, i) => o.setMatrixAt(i, M.makeRotationX(a + i).setPosition(0, RAIL + WHEEL, z))); o.instanceMatrix.needsUpdate = true; if (!o.boundingSphere) o.computeBoundingSphere(); }; };
  const engine = (): Build => {
    const root = new THREE.Group(); if (loco) { loco.traverse((o) => { o.castShadow = o.receiveShadow = true; }); root.add(loco); } const boxes: Box[] = [[0, 2.7, 0, 1.45, 1.75, ENGINE / 2 - 0.65, 'metal'], [0, 1.4, 0, 1.1, 0.45, ENGINE / 2 - 0.4, 'metal']]; return { root, shape: { mass: 1.16e5, boxes, solids: [], ladders: [], floors: [(x, z) => (abs(x) < 1.4 && abs(z) < ENGINE / 2 - 0.7 ? 4.45 : null)] } };
  };
  return (kind, i) => {
    if (kind === 'engine') return engine(); const root = new THREE.Group(), K = new Kit(), B = frameBoxes(), shape: Shape = { mass: kind === 'flat' ? 4.6e4 : 5.4e4, boxes: B, solids: [], ladders: [], floors: [onPlatform] }; chassis(K); platform(K, B); const L = FRONT - BACK, m = (FRONT + BACK) / 2;
    if (kind === 'covered' || kind === 'last') {
      const hole = kind === 'last' ? HATCH : null; walls(K, { door: !!hole }); roof(K, BACK - 0.06, FRONT + 0.06, hole); shape.ladders = endLadders(roofY(0.78)); shape.solids.push(...solidRoof(BACK - 0.06, FRONT + 0.06, hole));
      if (!hole) { B.push([0, (FLOOR + EAVES) / 2, m, WIDE, (EAVES - FLOOR) / 2, L / 2, 'wood']); shape.floors.push((x, z) => (inRoof(x, z) ? roofY(x) : null)); }
      else {
        const H = (EAVES - FLOOR) / 2, y = FLOOR + H, a = DOOR.x - DOOR.w, b = DOOR.x + DOOR.w, e = FRONT - 0.04; deck(K, BACK + 0.07, FRONT - 0.07); for (const s of [-1, 1]) B.push([s * (WIDE - 0.05), y, m, 0.05, H, L / 2, 'wood']); B.push([0, y, BACK + 0.05, WIDE, H, 0.05, 'wood'], [(a - WIDE) / 2, y, e, (a + WIDE) / 2, H, 0.05, 'wood'], [(b + WIDE) / 2, y, e, (WIDE - b) / 2, H, 0.05, 'wood'], [DOOR.x, FLOOR + DOOR.h + (2 * H - DOOR.h) / 2, e, DOOR.w, H - DOOR.h / 2, 0.05, 'wood'], [a - 0.02, FLOOR + DOOR.h / 2, e - 0.48, 0.025, DOOR.h / 2, 0.43, 'wood']);
        /* the wall between the two rooms, with a way through at its right */ const w = 0.95; K.box('boards', 2 * WIDE - 0.14 - w, 2 * H, 0.06, w / 2, y, WALL); K.box('boards', w, 2 * H - 2, 0.06, -WIDE + 0.07 + w / 2, EAVES - (2 * H - 2) / 2, WALL); B.push([w / 2, y, WALL, WIDE - 0.07 - w / 2, H, 0.04, 'wood'], [-WIDE + 0.07 + w / 2, EAVES - (H - 1), WALL, w / 2, H - 1, 0.04, 'wood']);
        /* the frame and the lid of the hatch, and the ladder below it */ const c = CROWN + 0.02, h = hole; for (const s of [-1, 1]) { K.box('iron', 0.05, 0.16, 2 * h.l + 0.1, s * (h.w + 0.01), c - 0.02, h.z); K.box('iron', 2 * h.w + 0.06, 0.16, 0.05, 0, c - 0.02, h.z + s * (h.l + 0.02)); } K.box('paint', 0.05, 2 * h.l + 0.06, 1.0, h.w + 0.62, roofY(1.1) + 0.04, h.z, { rz: PI / 2 - 0.36 }); const l: Ladder = { id: 'hatch', x: 0, z: h.z - h.l + 0.02, nx: 0, nz: 1, y0: FLOOR + 0.32, y1: CROWN + 0.02 }; K.ladder(l); shape.ladders.push(l);
        crate(K, B, 1.02, FLOOR, 3.7, 0.85, 0.8, 1.1); crate(K, B, 1.0, FLOOR, 4.75, 0.9, 1.15, 0.8); crate(K, B, -1.05, FLOOR, 0.1, 0.8, 0.95, 1.2); crate(K, B, 1.05, FLOOR, -0.9, 0.8, 1.2, 1.0); crate(K, B, 1.02, FLOOR, -4.2, 0.85, 0.9, 1.3); crate(K, B, -1.0, FLOOR, -5.9, 0.9, 1.2, 1.1); crate(K, B, -0.95, FLOOR + 1.2, -5.95, 0.7, 0.55, 0.8);
        shape.floors.push((x, z) => (inRoof(x, z) && !(abs(x) < h.w && abs(z - h.z) < h.l) ? roofY(x) : null), (x, z) => (abs(x) < WIDE - 0.1 && z > BACK + 0.1 && z < FRONT ? FLOOR : null));
      }
      for (const l of shape.ladders) if (l.id !== 'hatch') K.ladder(l); if (kind === 'last') for (const x of [-1.2, 1.2]) { K.rod('iron', 0.09, 0.2, x, EAVES - 0.35, BACK - 0.08, 'z', 12); K.rod('cloth', 0.07, 0.03, x, EAVES - 0.35, BACK - 0.19, 'z', 12); }
    } else {
      deck(K, BACK, FRONT); shape.floors.push((x, z) => (abs(x) < WIDE - 0.05 && z >= BACK && z <= FRONT ? FLOOR : null)); shape.ladders = [];
      if (kind === 'open') {
        const H = 1.12, y = FLOOR + H / 2; for (const s of [-1, 1]) { K.box('paint', 0.07, H, L, s * (WIDE - 0.035), y, m); K.box('iron', 0.1, 0.07, L, s * (WIDE - 0.02), FLOOR + H, m); for (let z = BACK + 0.04; z <= FRONT; z += (L - 0.08) / 8) K.box('iron', 0.06, H + 0.08, 0.09, s * (WIDE + 0.02), y, z); B.push([s * (WIDE - 0.04), y + 0.02, m, 0.05, H / 2 + 0.02, L / 2, 'wood']); } for (const [z, n] of [[FRONT - 0.035, 1], [BACK + 0.035, -1]]) { const w = 0.5; for (const s of [-1, 1]) { K.box('paint', WIDE - w, H, 0.07, s * (WIDE + w) / 2, y, z); K.box('iron', WIDE - w, 0.07, 0.1, s * (WIDE + w) / 2, FLOOR + H, z); K.box('iron', 0.07, H, 0.1, s * w, y, z + n * 0.01); B.push([s * (WIDE + w) / 2, y + 0.02, z, (WIDE - w) / 2, H / 2 + 0.02, 0.05, 'wood']); } }
        crate(K, B, 0.85, FLOOR, 3.6, 1.1, 0.95, 1.1); crate(K, B, -0.8, FLOOR, 1.1, 1.2, 1.15, 0.9); bags(root, B, 0, FLOOR, -2.1, 0); crate(K, B, -0.9, FLOOR, -5.2, 1.0, 1.0, 1.3); crate(K, B, 0.95, FLOOR, -4.6, 0.8, 0.7, 0.9);
      } else {
        for (const s of [-1, 1]) for (let z = BACK + 0.8; z < FRONT; z += 2.2) { K.box('iron', 0.07, 0.5, 0.09, s * (WIDE - 0.02), FLOOR + 0.1, z); } covered(K, B, FLOOR, 2.9, 2.0, 1.35, 3.2); crate(K, B, -0.75, FLOOR, -0.6, 1.2, 0.95, 1.0); crate(K, B, 0.85, FLOOR, -2.4, 1.0, 1.1, 1.0); bags(root, B, 0, FLOOR, -5.2, 0);
      }
    }
    K.build({ paint: paints[i % paints.length], iron, boards, roof: roofing, cloth: tarp }, root); const roll = rolling(root, [-5.5, -3.7, 3.7, 5.5], WHEEL);
    const lever = new THREE.Mesh(pull, iron), wheel = new THREE.Mesh(turn, iron), link = new THREE.Mesh(chain, iron); lever.position.set(HOOK.x, 1.62, PLATFORM + 0.02); wheel.position.set(BRAKE.x, BRAKE.y, BRAKE.z); link.position.set(0, 1.46, PLATFORM + 0.02); for (const o of [lever, wheel, link]) { o.castShadow = true; root.add(o); } shape.lever = lever; shape.wheel = wheel; let open = 0, spun = 0;
    shape.show = (w, along, dt) => { roll(along); open += ((w.held ? 0 : 1) - open) * (1 - Math.exp(-9 * dt)); lever.rotation.x = -0.12 + 0.95 * open; link.rotation.x = 0.05 + 1.15 * open; spun += (w.hand * 9 - spun) * (1 - Math.exp(-8 * dt)); wheel.rotation.y = spun; };
    return { root, shape };
  };
}
