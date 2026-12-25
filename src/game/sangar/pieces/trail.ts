import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import { rugs } from '../../../world/nature';
import { where } from '../../chapter2/night';
import { canvasTex, mats, mesh, naanGeo, naanMat, once, std } from '../../life/things';
import type { Run } from '../../run';
import { TONES, type Glow } from '../glow';
import { flat, V } from '../noise';
/** A trail one can read: prints in bare earth, hair on a thorn bush, a piece of bread, a place where somebody slept. The next sign shines a little; whoever loses the trail is told which way it is. */
export interface Sign { x: number; z: number; kind?: 'print' | 'wool' | 'bread' | 'bed' }
export interface TrailOptions {
  /** he stands at this sign for the first time */ onFind?(i: number, s: Sign): void;
  /** no step nearer for `after` seconds: where it is, seen through the camera, and how many metres away */ onLost?(way: Pair, metres: number, s: Sign): void;
  /** seconds */ after?: number; /** the first sign that is still to be found */ from?: number;
}
const FOUND = 3.4, STEPS = 12, HOOVES = 16, rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Three pictures side by side: a paw, two cloven hooves, bare wet earth. Toes point down in the picture, ahead on the ground. */
const print = once(() => new THREE.MeshStandardMaterial({ map: canvasTex(384, 128, (x) => {
  const spot = (cx: number, cy: number, rx: number, ry: number, a: number, turn = 0) => { x.save(); x.translate(cx, cy); x.rotate(turn); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0.45, 0, 0, 1); g.addColorStop(0, `rgba(20,12,7,${a})`); g.addColorStop(1, 'rgba(24,15,9,0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  spot(64, 44, 30, 25, 0.95); for (const [a, b, t] of [[33, 72, 0.35], [52, 88, 0.1], [76, 88, -0.1], [95, 72, -0.35]]) { spot(a, b, 12, 17, 0.95, t); spot(a - t * 16, b + 19, 4, 8, 0.8, t); }
  for (const s of [-1, 1]) spot(192 + s * 20, 64, 17, 44, 0.9, s * 0.12);
  for (let i = 0; i < 90; i++) { const a = rnd(i, 1) * 6.283, r = Math.sqrt(rnd(i, 2)) * 40; x.save(); x.translate(320 + Math.cos(a) * r, 64 + Math.sin(a) * r); const q = 10 + rnd(i, 3) * 13, g = x.createRadialGradient(0, 0, 0, 0, 0, q), c = 74 + rnd(i, 4) * 26; g.addColorStop(0, `rgba(${c},${c * 0.76},${c * 0.55},.42)`); g.addColorStop(1, `rgba(${c},${c * 0.76},${c * 0.55},0)`); x.fillStyle = g; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); }
}), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
const tile = (g: THREE.BufferGeometry, k: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (k + 0.02 + u.getX(i) * 0.96) / 3); return g; };
const paw = once(() => tile(new THREE.PlaneGeometry(0.17, 0.17).rotateX(-Math.PI / 2), 0)), hoof = once(() => tile(new THREE.PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2), 1));
const hair = once(() => std(0x8b8780, 1)), thorn = once(() => std(0x5a4a38, 0.95));
const strand = once(() => { const g = new THREE.CylinderGeometry(0.0025, 0.006, 0.16, 4, 4).translate(0, 0.08, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 5); return g; }), twig = once(() => new THREE.CylinderGeometry(0.004, 0.011, 1, 5).translate(0, 0.5, 0));
/** Grey hair that a thorn bush has pulled out. */
function wool(n = 26) { const o = new THREE.InstancedMesh(strand(), hair(), n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { q.position.set((rnd(i, 5) - 0.5) * 0.09, (rnd(i, 6) - 0.5) * 0.07, (rnd(i, 7) - 0.5) * 0.09); q.rotation.set(1.2 + rnd(i, 8) * 1.4, rnd(i, 9) * 6.28, 0, 'YXZ'); q.scale.setScalar(0.6 + rnd(i, 10) * 0.7); q.updateMatrix(); o.setMatrixAt(i, q.matrix); } o.castShadow = o.receiveShadow = true; return o; }
function bush() { const o = new THREE.Group(), n = 22, t = new THREE.InstancedMesh(twig(), thorn(), n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { q.position.set((rnd(i, 11) - 0.5) * 0.12, 0, (rnd(i, 12) - 0.5) * 0.12); q.rotation.set(0.15 + rnd(i, 13) * 0.75, rnd(i, 14) * 6.28, 0, 'YXZ'); q.scale.set(1, 0.4 + rnd(i, 15) * 0.55, 1); q.updateMatrix(); t.setMatrixAt(i, q.matrix); } t.castShadow = t.receiveShadow = true; o.add(t); const w = wool(34); w.position.set(0.1, 0.5, 0.1); w.scale.setScalar(1.5); o.add(w); return o; }
export function crust() { const o = mesh(naanGeo(), naanMat()); o.scale.set(0.75, 1.2, 0.45); return o; }
const thing = (k: Sign['kind']) => { if (k === 'wool') return bush(); if (k === 'bread') { const o = new THREE.Group(), a = crust(), b = crust(); a.position.y = 0.02; b.position.set(0.24, 0.02, 0.13); b.rotation.y = 1.9; b.scale.multiplyScalar(0.55); o.add(a, b); return o; } if (k === 'bed') { const w = wool(40); w.scale.setScalar(1.7); w.position.y = 0.03; const o = new THREE.Group(); o.add(w); return o; } return null; };

export class Trail {
  /** the sign that is to be found next */ next: number; /** he has gone long without coming nearer, until he finds it */ lost = false; private root = new THREE.Group(); private paws: THREE.InstancedMesh; private hooves: THREE.InstancedMesh; private home: THREE.Matrix4[] = []; private trod: number[]; private best = 1e9; private t = 0; private bare: (typeof rugs)[number][] = [];
  constructor(private m: Run, public signs: Sign[], private o: TrailOptions = {}) {
    const g = m.g, n = signs.length; this.next = o.from ?? 0; this.trod = signs.map(() => 0); this.paws = new THREE.InstancedMesh(paw(), print(), n * STEPS); this.hooves = new THREE.InstancedMesh(hoof(), print(), n * HOOVES); const P: number[] = [], U: number[] = [], I: number[] = [];
    signs.forEach((s, i) => {
      const a = signs[i + 1] ?? s, b = signs[i + 1] ? s : (signs[i - 1] ?? { x: s.x, z: s.z - 1 }), yaw = Math.atan2(a.x - b.x, a.z - b.z), fx = Math.sin(yaw), fz = Math.cos(yaw), big = s.kind === 'bed' ? 1.7 : 1.15; this.earth(s, yaw, big, P, U, I); this.clear(s.x, s.z, big + 0.2);
      for (let k = 0; k < STEPS; k++) { const f = -0.9 + k * 0.5, r = (k % 2 ? 0.11 : -0.11) + Math.sin(k * 1.7 + i) * 0.05; this.home.push(this.lay(s.x + fx * f + fz * r, s.z + fz * f - fx * r, yaw + (rnd(k, i) - 0.5) * 0.3)); if (k > 3 && k % 2 && signs[i + 1]) this.clear(s.x + fx * f, s.z + fz * f, 0.5); }
      const o = thing(s.kind); if (o) { const x = s.x + fz * 0.7, z = s.z - fx * 0.7, c = s.kind === 'bed' ? 0 : 1; o.position.set(s.x + (x - s.x) * c, 0, s.z + (z - s.z) * c); o.position.y = g.world.heightAt(o.position.x, o.position.z); o.rotation.y = yaw + 0.6; this.root.add(o); }
    });
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); e.setIndex(I); e.computeVertexNormals(); const earth = new THREE.Mesh(e, print()); earth.renderOrder = 1; this.paws.renderOrder = this.hooves.renderOrder = 2;
    for (const q of [earth, this.paws, this.hooves]) { q.receiveShadow = true; q.frustumCulled = false; this.root.add(q); } signs.forEach((_, i) => this.tread(i)); g.scene.add(this.root); g.engine.adopt(this.root); m.after(() => this.remove());
  }
  private clear(x: number, z: number, r: number) { const q = { x, z, r }; rugs.push(q); this.bare.push(q); }
  private lay(x: number, z: number, yaw: number) { const W = this.m.g.world, up = V(W.heightAt(x - 0.3, z) - W.heightAt(x + 0.3, z), 0.6, W.heightAt(x, z - 0.3) - W.heightAt(x, z + 0.3)).normalize(), f = V(Math.sin(yaw), 0, Math.cos(yaw)); f.addScaledVector(up, -f.dot(up)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(up, f), up, f).setPosition(x, W.heightAt(x, z) + 0.03, z); }
  /** Bare earth that follows the ground. */
  private earth(s: Sign, yaw: number, r: number, P: number[], U: number[], I: number[]) { const N = 8, o = P.length / 3, W = this.m.g.world, c = Math.cos(yaw), q = Math.sin(yaw); for (let i = 0; i <= N; i++) for (let k = 0; k <= N; k++) { const a = (i / N - 0.5) * 2 * r, b = (k / N - 0.5) * 2.7 * r, x = s.x + a * c + b * q, z = s.z - a * q + b * c; P.push(x, W.heightAt(x, z) + 0.02, z); U.push((2.02 + (i / N) * 0.96) / 3, k / N); if (i < N && k < N) { const v = o + i * (N + 1) + k; I.push(v, v + 1, v + N + 1, v + 1, v + N + 2, v + N + 1); } } }
  /** How far a sign has been trodden out, 0 to 1: the paws go, small hooves come. */
  cover(i: number, k: number) { const was = this.trod[i]; this.trod[i] = Math.max(0, Math.min(1, k)); if (Math.floor(was * 16) !== Math.floor(this.trod[i] * 16)) this.tread(i); }
  covered(i: number) { return this.trod[i]; }
  private tread(i: number) {
    const s = this.signs[i], k = this.trod[i], none = new THREE.Matrix4().makeScale(0, 0, 0); for (let j = 0; j < STEPS; j++) this.paws.setMatrixAt(i * STEPS + j, (j * 7) % STEPS < k * STEPS ? none : this.home[i * STEPS + j]);
    for (let j = 0; j < HOOVES; j++) this.hooves.setMatrixAt(i * HOOVES + j, j < k * HOOVES ? this.lay(s.x + (rnd(j, i + 20) - 0.5) * 2.4, s.z + (rnd(j, i + 40) - 0.5) * 2.4, rnd(j, i + 60) * 6.28) : none); this.paws.instanceMatrix.needsUpdate = this.hooves.instanceMatrix.needsUpdate = true;
  }
  get done() { return this.next >= this.signs.length; }
  get sign(): Sign | null { return this.signs[this.next] ?? null; }
  /** The next sign as a place in the world. */
  at() { const s = this.sign ?? this.signs[this.signs.length - 1]; return V(s.x, this.m.g.world.heightAt(s.x, s.z), s.z); }
  update(dt: number) {
    const g = this.m.g, p = g.player.position; if (this.done || !dt) return;
    for (let i = this.next; i < this.signs.length; i++) if (flat(p, this.signs[i]) < FOUND) { this.next = i + 1; this.lost = false; this.best = 1e9; this.t = 0; this.o.onFind?.(i, this.signs[i]); return; }
    const s = this.sign!, d = flat(p, s); if (d < this.best - 2.5) { this.best = d; this.t = 0; } if ((this.t += dt) < (this.o.after ?? 20)) return; this.t = 0; this.best = d; this.lost = true; this.o.onLost?.(where(g.player.camera.yaw, Math.atan2(s.x - p.x, s.z - p.z)), Math.round(d), s);
  }
  /** The shine over the next sign: from about one sign away, a little brighter close by. Call it between begin() and end() of the glow. */
  draw(l: Glow) { const s = this.sign; if (!s) return; const g = this.m.g, d = flat(g.player.position, s), k = this.lost ? 1 : Math.max(0, Math.min(1, (58 - d) / 24)), b = 0.72 + 0.28 * Math.sin(g.time * 2.6), y = g.world.heightAt(s.x, s.z); if (k <= 0) return; l.ring(s.x, s.z, 1.35, 0.5, TONES.lamp, 0.42 * k * b); l.flash(V(s.x, y + 0.45, s.z), 0.42 + d * 0.012, TONES.lamp, 0.5 * k * b, 4, g.time * 0.3); }
  remove() { this.root.removeFromParent(); for (const q of this.bare.splice(0)) { const i = rugs.indexOf(q); if (i >= 0) rugs.splice(i, 1); } this.paws.dispose(); this.hooves.dispose(); }
}
/** One of each, to be prepared while the game loads. */
export const trailSamples = (_g?: Game) => [new THREE.Mesh(hoof(), print()), new THREE.InstancedMesh(paw(), print(), 1), bush(), crust(), mesh(twig(), mats().wood)];
