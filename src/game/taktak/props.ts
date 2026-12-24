import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mats, mesh } from '../life/things';
/** Things of Tak Tak, made in code. They wear the shared materials of the activities, so that nothing new has to be prepared for the graphics chip. */
type Geo = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geo => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A bar along z. */
const bar = (r: number, l: number, x = 0, y = 0, z = 0, r2 = r): Geo => new THREE.CylinderGeometry(r2, r, l, 10).rotateX(Math.PI / 2).translate(x, y, z);
const one = (...g: Geo[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
const made = new Map<string, Geo>(); const geo = (k: string, f: () => Geo) => { let g = made.get(k); if (!g) made.set(k, (g = f())); return g; };
/** Where the hands and the barrel are on a rifle: origin at the grip, barrel along +z, up +y. */
export const GUN = { muzzle: new THREE.Vector3(0, 0.045, 0.8), left: new THREE.Vector3(0, -0.012, 0.34), butt: -0.33 };
/** An old bolt-action rifle, 1.13 m. `plain`: one piece, for men further off. */
export function rifle(plain = false) {
  const o = new THREE.Group(), M = mats();
  const wood = geo('wood', () => { const s = new THREE.Shape(); for (const [i, [z, y]] of [[-0.33, -0.115], [-0.33, 0.015], [-0.12, 0.022], [-0.02, 0.012], [0.05, 0.022], [0.56, 0.022], [0.57, -0.014], [0.16, -0.03], [0.06, -0.042], [-0.02, -0.03], [-0.1, -0.05]].entries()) if (i) s.lineTo(-z, y); else s.moveTo(-z, y); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2, steps: 1 }).translate(0, 0, -0.015).rotateY(Math.PI / 2); });
  const iron = geo('iron', () => one(bar(0.0115, 0.78, 0, 0.045, 0.42, 0.009), bar(0.016, 0.2, 0, 0.042, 0.06), box(0.026, 0.03, 0.17, 0, 0.026, 0.06), box(0.02, 0.05, 0.075, 0, -0.052, 0.085), box(0.004, 0.02, 0.004, 0, 0.066, 0.78), box(0.018, 0.014, 0.012, 0, 0.066, 0.17), bar(0.019, 0.02, 0, 0.032, 0.36), bar(0.019, 0.02, 0, 0.032, 0.54), box(0.006, 0.02, 0.06, 0, -0.046, 0.02), new THREE.CylinderGeometry(0.005, 0.005, 0.055, 8).rotateZ(1.2).translate(-0.036, 0.03, 0.0), new THREE.SphereGeometry(0.0105, 10, 8).translate(-0.062, 0.02, 0)));
  mesh(wood, plain ? M.dark : M.wood, 0, 0, 0, o); mesh(iron, M.dark, 0, 0, 0, o); if (plain) for (const c of o.children) c.castShadow = false; return o;
}
/** The tin horn of a listening truck: as big as a door, mouth along +z, on a turning post. Origin at the foot of the post. */
export function horn() {
  const o = new THREE.Group(), head = new THREE.Group(), M = mats(); head.name = 'head'; head.position.y = 1.25;
  const tin = geo('horn', () => { const P: [number, number][] = [], q: THREE.Vector2[] = []; for (let i = 0; i <= 16; i++) { const u = i / 16; P.push([0.05 + 0.68 * u ** 2.3, -0.75 + 1.75 * u]); } for (const [r, y] of P) q.push(new THREE.Vector2(r, y)); q.push(new THREE.Vector2(0.75, 1.0), new THREE.Vector2(0.745, 0.985)); for (const [r, y] of [...P].reverse()) q.push(new THREE.Vector2(Math.max(0.02, r - 0.012), y - 0.004)); return new THREE.LatheGeometry(q.reverse(), 28).rotateX(Math.PI / 2); });
  const ribs = geo('ribs', () => one(...[0.35, 0.62, 0.86].map((u) => new THREE.TorusGeometry(0.055 + 0.68 * u ** 2.3, 0.012, 6, 28).translate(0, 0, -0.75 + 1.75 * u)), bar(0.075, 0.2, 0, 0, -0.84), new THREE.TorusGeometry(0.14, 0.014, 6, 20).rotateY(Math.PI / 2).translate(0, 0, -1.0)));
  mesh(tin, M.steel, 0, 0, 0, head); mesh(ribs, M.dark, 0, 0, 0, head); o.add(head);
  mesh(geo('post', () => one(new THREE.CylinderGeometry(0.05, 0.07, 1.2, 10).translate(0, 0.6, 0), box(0.7, 0.05, 0.7, 0, 0.02, 0), box(0.24, 0.1, 0.2, 0, 1.18, 0), box(0.04, 0.04, 1.0, 0.24, 0.36, 0).rotateX(0.0), box(0.3, 0.32, 0.22, 0.0, 0.3, -0.42))), M.iron, 0, 0, 0, o); return o;
}
/** Reel of telephone wire and its box, at the back of a truck and beside the post. */
export function wirebox() { const o = new THREE.Group(), M = mats(); mesh(geo('wbox', () => one(box(0.42, 0.5, 0.26, 0, 0.25, 0), box(0.46, 0.04, 0.3, 0, 0.52, 0))), M.iron, 0, 0, 0, o); mesh(geo('reel', () => one(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.15), new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.25), new THREE.CylinderGeometry(0.11, 0.11, 0.1, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.2))), M.wood, 0, 0, 0, o); return o; }
/** Head set: Roya's, and the thick cups the Listeners wear. Origin in the middle of the head, face along +z. */
export function cups(thick = false) { const M = mats(), k = thick ? 1.25 : 1; return mesh(geo('cups' + k, () => one(new THREE.TorusGeometry(0.108, 0.007, 6, 18, Math.PI).translate(0, 0.012, 0), ...[-1, 1].flatMap((s) => [new THREE.CylinderGeometry(0.036 * k, 0.04 * k, 0.03 * k, 16).rotateZ(Math.PI / 2).translate(s * (0.095 + 0.015 * k), 0.0, 0.0), new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10).rotateZ(Math.PI / 2).translate(s * (0.112 + 0.03 * k), 0, 0)]))), M.dark); }
/** The gun on the bed of the gun truck: a heavy barrel on a post, with a plate before it. Barrel along +z of the head. */
export function mount() { const o = new THREE.Group(), head = new THREE.Group(), M = mats(); head.name = 'head'; head.position.y = 1.12; mesh(geo('mpost', () => one(new THREE.CylinderGeometry(0.045, 0.06, 1.1, 10).translate(0, 0.55, 0), box(0.6, 0.05, 0.6, 0, 0.02, 0))), M.iron, 0, 0, 0, o); mesh(geo('mgun', () => one(box(0.11, 0.14, 0.52, 0, 0, 0), bar(0.03, 0.62, 0, 0.02, 0.55), bar(0.014, 0.4, 0, 0.02, 1.0), bar(0.024, 0.07, 0, 0.02, 1.2), box(0.2, 0.16, 0.13, -0.16, -0.02, 0.06), box(0.3, 0.025, 0.025, 0, -0.02, -0.32), box(0.03, 0.14, 0.03, 0.13, -0.02, -0.33), box(0.03, 0.14, 0.03, -0.13, -0.02, -0.33))), M.dark, 0, 0, 0, head); const plate = geo('mplate', () => one(box(0.34, 0.5, 0.012, 0.25, -0.02, 0.36), box(0.34, 0.5, 0.012, -0.25, -0.02, 0.36), box(0.84, 0.16, 0.012, 0, -0.3, 0.36))); mesh(plate, M.iron, 0, 0, 0, head); o.add(head); return o; }
/** A crate with the rifles that were taken from the town. */
export function rack() { const o = new THREE.Group(), M = mats(); mesh(geo('crate', () => one(box(1.3, 0.04, 0.5, 0, 0.4, 0), box(1.3, 0.34, 0.03, 0, 0.2, 0.235), box(1.3, 0.34, 0.03, 0, 0.2, -0.235), box(0.03, 0.34, 0.5, 0.635, 0.2, 0), box(0.03, 0.34, 0.5, -0.635, 0.2, 0))), M.wood, 0, 0, 0, o); return o; }
/** A small petrol generator in its frame of pipes, long side on x, pull rope in front (+z). */
export function generator() {
  const o = new THREE.Group(), M = mats(), pipe = (l: number, x: number, y: number, z: number, along: 'x' | 'y' | 'z') => { const g = new THREE.CylinderGeometry(0.014, 0.014, l, 8); if (along === 'x') g.rotateZ(Math.PI / 2); if (along === 'z') g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
  mesh(geo('gframe', () => one(...[-1, 1].flatMap((s) => [pipe(0.7, 0, 0.03, s * 0.21, 'x'), pipe(0.7, 0, 0.52, s * 0.21, 'x'), pipe(0.49, -0.35, 0.275, s * 0.21, 'y'), pipe(0.49, 0.35, 0.275, s * 0.21, 'y'), pipe(0.42, s * 0.35, 0.03, 0, 'z'), pipe(0.42, s * 0.35, 0.52, 0, 'z')]))), M.iron, 0, 0, 0, o);
  mesh(geo('gengine', () => one(box(0.24, 0.24, 0.27, -0.13, 0.17, 0), new THREE.CylinderGeometry(0.115, 0.115, 0.28, 18).rotateZ(Math.PI / 2).translate(0.14, 0.18, 0), new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18).rotateX(Math.PI / 2).translate(-0.13, 0.19, 0.15), ...[0, 1, 2, 3].map((i) => box(0.16, 0.012, 0.2, -0.13, 0.3 + i * 0.022, 0)), box(0.2, 0.13, 0.03, 0.17, 0.32, 0.17), new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12).rotateZ(Math.PI / 2).translate(-0.12, 0.35, -0.16))), M.dark, 0, 0, 0, o);
  mesh(geo('gtank', () => one(box(0.5, 0.13, 0.33, 0, 0.455, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14).translate(0.1, 0.535, 0))), M.red, 0, 0, 0, o); mesh(geo('gplate', () => box(0.1, 0.05, 0.004, 0.17, 0.33, 0.187)), M.steel, 0, 0, 0, o); return o;
}
/** The receiver of a field telephone, upright, ear and mouth towards +x. */
export const handset = () => mesh(geo('handset', () => one(box(0.02, 0.15, 0.026, -0.012, 0, 0), ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.024, 0.02, 0.026, 14).rotateZ(Math.PI / 2).translate(0.004, s * 0.078, 0)))), mats().dark);
/** The table of the post: the field telephone with its crank, and the book in which they write what they take. `ear` is the receiver on its rest. */
export function desk() {
  const o = new THREE.Group(), M = mats(); mesh(geo('table', () => one(box(0.86, 0.035, 0.5, 0, 0.72, 0), ...[-1, 1].flatMap((s) => [-1, 1].map((z) => box(0.05, 0.7, 0.05, s * 0.38, 0.35, z * 0.2))), box(0.78, 0.09, 0.02, 0, 0.655, 0.21), box(0.78, 0.09, 0.02, 0, 0.655, -0.21))), M.wood, 0, 0, 0, o);
  const t = new THREE.Group(); t.position.set(0.24, 0.737, -0.04); t.rotation.y = -0.25; o.add(t); mesh(geo('tbox', () => one(box(0.27, 0.13, 0.17, 0, 0.065, 0), box(0.275, 0.012, 0.175, 0, 0.132, 0))), M.iron, 0, 0, 0, t); mesh(geo('tparts', () => one(...[-1, 1].flatMap((s) => [box(0.014, 0.03, 0.05, s * 0.05, 0.152, 0), box(0.03, 0.02, 0.012, s * 0.05, 0.172, 0.022)]), new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).rotateZ(Math.PI / 2).translate(0.155, 0.075, 0), box(0.008, 0.07, 0.014, 0.178, 0.1, 0), new THREE.CylinderGeometry(0.009, 0.009, 0.034, 8).rotateZ(Math.PI / 2).translate(0.196, 0.13, 0))), M.dark, 0, 0, 0, t); mesh(geo('tplate', () => one(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 18).rotateX(Math.PI / 2).translate(-0.06, 0.07, 0.087), box(0.07, 0.028, 0.004, 0.05, 0.075, 0.087))), M.steel, 0, 0, 0, t);
  const ear = handset(); ear.name = 'ear'; ear.rotation.set(0, 0, -Math.PI / 2); ear.position.set(0, 0.198, 0); t.add(ear);
  const b = new THREE.Group(); b.position.set(-0.17, 0.738, 0.04); b.rotation.y = 0.12; o.add(b); mesh(geo('cover', () => box(0.47, 0.008, 0.325, 0, 0.004, 0)), M.red, 0, 0, 0, b); mesh(geo('pages', () => one(...[-1, 1].map((s) => new THREE.BoxGeometry(0.222, 0.016, 0.3).rotateZ(-s * 0.035).translate(s * 0.113, 0.016, 0)))), M.cloth, 0, 0, 0, b);
  mesh(geo('lines', () => one(...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => new THREE.BoxGeometry(0.17 - ((i * 7) % 5) * 0.014, 0.001, 0.0035).rotateZ(-s * 0.035).translate(s * 0.113 - ((i * 7) % 5) * 0.005, 0.0248, -0.115 + i * 0.028))))), M.dark, 0, 0, 0, b); return o;
}
/** The stone in his hand. */
export const pebble = () => mesh(geo('pebble', () => new THREE.IcosahedronGeometry(0.035, 1).scale(1, 0.7, 0.85)), mats().stone);
/** All of it once, to be prepared while the game loads. */
export const samples = () => [rifle(), rifle(true), horn(), wirebox(), cups(), cups(true), mount(), rack(), generator(), desk(), pebble()];
