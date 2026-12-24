import * as THREE from 'three';
import type { Game, Npc } from '../../core/types';
import { canvasTex, fuse, mats, mesh, once, std } from '../life/things';
/** Things made in code for chapter two. */
export const FARSI = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const bark = once(() => std(0x9a9482, 0.95)), rope = once(() => std(0x9c8560, 1));
/** A woven band: diamonds between two borders, in the reds and browns of the valley's rugs. */
const woven = once(() => { const t = canvasTex(512, 128, (x) => {
  x.fillStyle = '#6e2620'; x.fillRect(0, 0, 512, 128); for (let i = 0; i < 8; i++) { const c = 32 + i * 64; const d = (r: number, f: string) => { x.fillStyle = f; x.beginPath(); for (let k = 0; k <= 8; k++) for (const s of [1, -1]) { /* stepped edge, as a loom makes it */ const w = Math.max(0, r - k * (r / 8)); x.rect(c - w, 64 + s * k * (r / 8) * 1.15 - r / 14, w * 2, r / 7 + 1); } x.fill(); }; d(30, i % 2 ? '#c08a3c' : '#1f3350'); d(20, '#6e2620'); d(12, i % 2 ? '#1f3350' : '#c08a3c'); d(5, '#e6d6b4'); }
  for (const y of [0, 108]) { x.fillStyle = '#1f1a1c'; x.fillRect(0, y, 512, 20); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#d9c7a0' : '#8f3a2a'; x.beginPath(); x.moveTo(i * 16, y + 16); x.lineTo(i * 16 + 8, y + 4); x.lineTo(i * 16 + 16, y + 16); x.fill(); } }
  for (let j = 0; j < 128; j += 2) { x.fillStyle = `rgba(${j % 4 ? '20,10,6' : '255,236,200'},.07)`; x.fillRect(0, j, 512, 1); } }); t.wrapS = THREE.RepeatWrapping; return t; });
const wovenMat = once(() => new THREE.MeshStandardMaterial({ map: woven(), bumpMap: woven(), bumpScale: 0.6, roughness: 0.97, side: THREE.DoubleSide }));
export interface Gate { root: THREE.Group; x: number; z: number; yaw: number; half: number; wave(t: number): void; remove(): void }
/** Two young poplar trunks beside the road with a woven band between them. `half`: from the middle of the road to a trunk. */
export function gate(g: Game, at: { x: number; z: number; yaw: number }, half: number, tall = 4.5): Gate {
  const root = new THREE.Group(), W = g.world, c = Math.cos(at.yaw), s = Math.sin(at.yaw), y0 = W.floorAt(at.x, at.z), ends: THREE.Vector3[] = []; const cols: ReturnType<Game['physics']['staticBox']>[] = []; root.name = 'race-gate';
  for (const k of [-1, 1]) { const x = at.x - c * half * k, z = at.z + s * half * k, y = W.floorAt(x, z), h = y0 + tall - y; const p = mesh(new THREE.CylinderGeometry(0.045, 0.085, h + 0.7, 9, 5), bark(), x, y + h / 2 - 0.05, z, root), q = p.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const v = q.getY(i); q.setX(i, q.getX(i) + Math.sin(v * 1.3 + k) * 0.035); q.setZ(i, q.getZ(i) + Math.cos(v * 1.7 + k * 2) * 0.03); } p.geometry.computeVertexNormals(); const e = mesh(new THREE.TorusGeometry(0.075, 0.018, 5, 12), rope(), x, y0 + tall - 0.12, z, root); e.rotation.x = Math.PI / 2; ends.push(new THREE.Vector3(x, y0 + tall - 0.1, z)); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k; const o = mesh(new THREE.SphereGeometry(0.14 + (i % 3) * 0.03, 6, 4), mats().stone, x + Math.cos(a) * 0.2, y + 0.05, z + Math.sin(a) * 0.2, root); o.rotation.set(a, a * 2, 0); } cols.push(g.physics.staticBox(x, y + 1.6, z, 0.09, 1.6, 0.09, at.yaw)); }
  const n = 28, geo = new THREE.PlaneGeometry(half * 2 - 0.2, 0.62, n, 3), P = geo.attributes.position as THREE.BufferAttribute, u = geo.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * (half * 2) / 2.5); const base = Float32Array.from(P.array); const band = mesh(geo, wovenMat(), at.x, y0 + tall - 0.42, at.z, root); band.rotation.y = at.yaw; const X = half - 0.1;
  const wave = (t: number) => { for (let i = 0; i < P.count; i++) { const x = base[i * 3], k = 1 - (x / X) ** 2, low = (0.31 - base[i * 3 + 1]) / 0.62; P.setXYZ(i, x, base[i * 3 + 1] - 0.2 * k, Math.sin(x * 1.6 + t * 2.7) * 0.07 * k * (0.35 + low) + Math.sin(x * 3.7 - t * 4.1) * 0.03 * low); } P.needsUpdate = true; geo.computeVertexNormals(); }; wave(at.x); fuse(root, band); g.scene.add(root);
  return { root, ...at, half, wave, remove() { root.removeFromParent(); root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); for (const k of cols) g.physics.world.removeCollider(k, false); } };
}
/** A rider's number, painted on a square of white tin over the rear light. */
export function plate(n: number) {
  const t = canvasTex(128, 128, (x) => { x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#2b2622'; x.lineWidth = 6; x.strokeRect(6, 6, 116, 116); x.fillStyle = '#241f1c'; x.font = '700 92px Kufi, Vazirmatn, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(FARSI(n), 64, 68); }); t.userData.own = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })); o.position.set(0, 0.66, -0.985); o.rotation.set(-0.12, Math.PI, 0); return o;
}
/** Grandfather's loudspeaker: a tin cone with a handle. Mouthpiece at the origin, opening towards +z. */
export function horn() { const o = new THREE.Group(), tin = tinMat(); mesh(new THREE.CylinderGeometry(0.032, 0.145, 0.36, 24, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.2), tin, 0, 0, 0, o); mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.05, 16).rotateX(Math.PI / 2), mats().dark, 0, 0, 0, o); mesh(new THREE.TorusGeometry(0.145, 0.006, 6, 28), tin, 0, 0, 0.38, o); mesh(new THREE.BoxGeometry(0.022, 0.1, 0.03), mats().dark, 0, -0.085, 0.12, o); return o; }
const tinMat = once(() => std(0xb9bcb8, 0.42, { metalness: 0.75, side: THREE.DoubleSide }));
/** Holds something to the mouth with the right hand, as long as `on` says so. */
export function toMouth(n: Npc, o: THREE.Object3D, on: () => boolean) {
  const w = n as unknown as { root: THREE.Object3D; act: ((r: Rig, dt: number) => void) | null }, h = new THREE.Vector3(); let k = 1; type Rig = { local(b: string, v: THREE.Vector3): THREE.Vector3; palms: { w: number; p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; grip: number; dir: number }[] }; w.root.add(o);
  const act = (r: Rig, dt: number) => { k = Math.max(0, Math.min(1, k + (on() ? dt : -dt) * 2.2)); const e = k * k * (3 - 2 * k), p = r.palms[1]; r.local('Head', h); o.position.set(h.x - 0.02 - 0.2 * (1 - e), h.y - 0.01 - 0.55 * (1 - e), h.z + 0.12 + 0.05 * (1 - e)); o.rotation.set(0.9 * (1 - e) - 0.08, 0, 0); p.dir = 1; p.w = 1; p.p.set(o.position.x, o.position.y - 0.1, o.position.z + 0.1); p.f.set(0.35, 0.25, 0.9).normalize(); p.n.set(0.9, 0, -0.35).normalize(); p.grip = 0.75; }; w.act = act;
  return () => { o.removeFromParent(); if (w.act === act) w.act = null; };
}
/** Three stones, one on top of the other. */
export function cairn(g: Game, x: number, z: number) {
  const root = new THREE.Group(); let y = 0; for (const [i, r] of [0.21, 0.155, 0.1].entries()) { const o = mesh(new THREE.IcosahedronGeometry(r, 3), stone(), Math.sin(i * 2.3) * 0.025, y + r * 0.62, Math.cos(i * 3.1) * 0.02, root), q = o.geometry.attributes.position; for (let k = 0; k < q.count; k++) { const a = q.getX(k) / r, b = q.getY(k) / r, c = q.getZ(k) / r, n = 1 + 0.13 * Math.sin(a * 3.1 + i * 5) * Math.cos(c * 2.7 - i) + 0.05 * Math.sin(b * 7 + a * 5 + i); q.setXYZ(k, a * r * n * 1.12, Math.sign(b) * Math.abs(b) ** 0.8 * r * 0.66 * n, c * r * n); } o.geometry.computeVertexNormals(); o.rotation.y = i * 1.9; y += r * 1.2; }
  root.position.set(x, g.world.floorAt(x, z) - 0.03, z); root.name = 'cairn'; g.scene.add(root); g.engine.adopt(root); return root;
}
const stone = once(() => { const t = canvasTex(128, 128, (x) => { x.fillStyle = '#9b8468'; x.fillRect(0, 0, 128, 128); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '222,204,172' : '70,54,40'},${0.06 + r() * 0.16})`; x.beginPath(); x.ellipse(r() * 128, r() * 128, 1 + r() * 7, 1 + r() * 3, r() * 3, 0, 7); x.fill(); } }); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 1 }); });
/** Something flat and hard, tied up in a child's scarf. As big as two hands. */
export function bundle() {
  const o = new THREE.Group(), g = new THREE.SphereGeometry(1, 30, 20), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), c = q.getZ(i), f = 1 + 0.07 * Math.sin(a * 9 + c * 4) * (1 - Math.abs(b)) + 0.05 * Math.sin(c * 11 - a * 3); q.setXYZ(i, Math.sign(a) * Math.abs(a) ** 0.7 * 0.145 * f, Math.sign(c) * Math.abs(c) ** 0.7 * 0.17 * f, b * 0.06 * f); } g.computeVertexNormals(); mesh(g, scarf(), 0, 0, 0, o);
  for (const k of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.045, 0.13, 10, 3), scarf(), 0.05 * k, 0.19, 0.035, o); e.rotation.set(0.5, 0, 1.9 * k); e.scale.z = 0.4; } mesh(new THREE.SphereGeometry(0.032, 12, 9), scarf(), 0, 0.165, 0.04, o); return o;
}
const scarf = once(() => { const t = canvasTex(256, 256, (x) => { x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = i * 32 + (j & 1 ? 16 : 0) + 8, b = j * 32 + 16; x.fillStyle = '#9a2f2a'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(a + Math.cos(k * 1.257) * 5, b + Math.sin(k * 1.257) * 5, 2.8, 0, 7); x.fill(); } x.fillStyle = '#d58a2c'; x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }); });
type Hands = { local(b: string, v: THREE.Vector3): THREE.Vector3; palms: { w: number; p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; grip: number; dir: number }[] };
/** Something small held in front of the chest with the right hand. Returns what lets go of it. */
export function holding(n: Npc, o: THREE.Object3D) {
  const w = n as unknown as { act: ((r: Hands, dt: number) => void) | null }, h = new THREE.Vector3(); const act = (r: Hands) => { const p = r.palms[1]; r.local('Head', h); p.dir = 1; p.w = 1; p.p.set(h.x - 0.1, h.y - 0.36, h.z + 0.3); p.f.set(0.75, 0.35, 0.5).normalize(); p.n.set(0.35, 0.3, -0.85).normalize(); p.grip = 0.6; o.position.set(p.p.x + 0.085, p.p.y + 0.07, p.p.z + 0.035); o.rotation.set(-0.5, 0.25, 0.08); }; w.act = act; return () => { if (w.act === act) w.act = null; };
}
/** A measuring tape on the ground between two points. */
export function tape(g: Game, a: { x: number; z: number }, b: { x: number; z: number }) {
  const n = 24, d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, p: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * d, s = Math.sin(t * 2.1) * 0.03, x = a.x + ux * t - uz * s, z = a.z + uz * t + ux * s; for (const k of [-1, 1]) { const X = x - uz * k * 0.016, Z = z + ux * k * 0.016; p.push(X, g.world.floorAt(X, Z) + 0.014 + Math.abs(Math.sin(t * 3.3)) * 0.012, Z); uv.push(t * 2, k * 0.5 + 0.5); } if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); const o = new THREE.Mesh(q, tapeMat()); o.receiveShadow = true; g.scene.add(o); g.engine.adopt(o); return () => { o.removeFromParent(); q.dispose(); };
}
const tapeMat = once(() => { const t = canvasTex(256, 16, (x) => { x.fillStyle = '#d9b62e'; x.fillRect(0, 0, 256, 16); x.fillStyle = '#2a2418'; for (let i = 0; i < 32; i++) x.fillRect(i * 8, 0, 1.5, i % 8 ? 6 : 16); }); t.wrapS = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }); });
/** A flat-woven rug that lies on uneven ground, `w` across and `l` along `yaw`. */
export function gelim(g: Game, at: { x: number; z: number; yaw: number }, w: number, l: number) {
  const q = new THREE.PlaneGeometry(w, l, 16, 24).rotateX(-Math.PI / 2), p = q.attributes.position, u = q.attributes.uv, c = Math.cos(at.yaw), s = Math.sin(at.yaw); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), x = at.x + a * c + b * s, z = at.z - a * s + b * c; u.setXY(i, b / 2.1, a / 0.52); p.setXYZ(i, x - at.x, g.world.floorAt(x, z) + 0.02 + 0.012 * Math.sin(a * 5 + b * 3), z - at.z); } q.computeVertexNormals(); const o = new THREE.Mesh(q, wovenMat()); o.position.set(at.x, 0, at.z); o.receiveShadow = true; g.scene.add(o); g.engine.adopt(o); return () => { o.removeFromParent(); q.dispose(); };
}
const enamel = once(() => std(0x2f5f86, 0.32));
/** An enamel teapot, blue, with a chipped lid. */
export function pot() {
  const o = new THREE.Group(); mesh(new THREE.LatheGeometry([[0, 0], [0.062, 0], [0.082, 0.02], [0.09, 0.055], [0.078, 0.1], [0.048, 0.125], [0.044, 0.13], [0.03, 0.142], [0.008, 0.147], [0.012, 0.16], [0, 0.166]].map(([a, b]) => new THREE.Vector2(a, b)), 24), enamel(), 0, 0, 0, o); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.07, 0.045, 0), new THREE.Vector3(0.115, 0.07, 0), new THREE.Vector3(0.128, 0.115, 0), new THREE.Vector3(0.152, 0.13, 0)]), 12, 0.011, 8), enamel(), 0, 0, 0, o); const h = mesh(new THREE.TorusGeometry(0.046, 0.006, 7, 16, Math.PI * 1.15), enamel(), -0.082, 0.075, 0, o); h.rotation.z = Math.PI * 0.42; return o;
}
