/** Swan pedal boats on Band-e Haibat, at the boat rental of the open map (OpenStreetMap: amenity=boat_rental). Euronews, 8 October 2021: "Tourists rent paddle boats in the shape of swans". One of them can be ridden. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, Npc } from '../../core/types';
import type { Hero } from '../../actors/player'; import type { Rig } from '../../actors/rig';
import { lifeOf } from '../../ui/book';
import type { AmirJson } from './data'; import { ice } from './water';
/** What a ride costs, in afghani. */
const FARE = 100, COUNT = 7;
/** The seat of the rider: hips over the bench, left of the middle. */
const SEAT = new THREE.Vector3(0.3, 0.44, -0.3), PEDAL = new THREE.Vector3(0.3, 0.2, 0.42);
const ss = THREE.MathUtils.smoothstep, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const tint = (q: THREE.BufferGeometry, c: number) => { const g = q.index ? q.toNonIndexed() : q, k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
/** Hull and cockpit in one skin: every rib runs down the outside, over the rounded rim and back up the inside. y = 0 is the water. */
function hull() {
  const Z = 34, A = 13, p: number[] = [], ix: number[] = [], M = A * 2; for (let i = 0; i <= Z; i++) {
    const z = -1.42 + (2.84 * i) / Z, w = 0.8 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z / 1.42)), 2.7)), 0.55), top = 0.4 + 0.42 * ss(-z, 0.75, 1.4) + 0.2 * ss(z, 0.6, 1.35) + 0.12 * Math.exp(-(((z + 0.25) / 0.5) ** 2)), keel = -0.26 + 0.34 * Math.pow(Math.abs(z / 1.42), 5), pit = (top - 0.05) * ss(z, -0.86, -0.66) * (1 - ss(z, 0.72, 0.95));
    for (let k = 0; k < A; k++) { const a = (Math.PI * k) / (A - 1), c = Math.cos(a); p.push(w * Math.sign(c) * Math.pow(Math.abs(c), 0.62), top - (top - keel) * Math.pow(Math.sin(a), 0.75), z); }
    for (let k = A - 1; k >= 0; k--) { const a = (Math.PI * k) / (A - 1), c = Math.cos(a), s = Math.sin(a); p.push(w * 0.9 * Math.sign(c) * Math.pow(Math.abs(c), 0.35), top + 0.025 + 0.06 * s * (1 - Math.min(1, pit * 4)) - pit * Math.min(1, Math.pow(s, 0.4) * 1.02), z); }
  }
  for (let i = 0; i < Z; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + ((k + 1) % M), c = a + M, d = b + M; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function swan() {
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const WHITE = 0xe9e7df, V = (y: number, z: number) => new THREE.Vector3(0, y, z), neck = new THREE.CatmullRomCurve3([V(0.38, 1.0), V(0.72, 1.27), V(1.08, 1.24), V(1.42, 1.06), V(1.74, 1.08), V(1.9, 1.26)]);
  // the neck tapers from the breast to the head
  const n = new THREE.TubeGeometry(neck, 30, 1, 12, false), q = n.attributes.position, c = new THREE.Vector3(); for (let i = 0; i <= 30; i++) { neck.getPointAt(i / 30, c); const r = 0.105 + 0.15 * Math.pow(1 - i / 30, 2.2); for (let k = 0; k <= 12; k++) { const o = i * 13 + k; q.setXYZ(o, c.x + (q.getX(o) - c.x) * r, c.y + (q.getY(o) - c.y) * r, c.z + (q.getZ(o) - c.z) * r); } }
  const parts = [tint(hull(), WHITE), tint(n, WHITE), tint(put(new THREE.SphereGeometry(1, 16, 12).scale(0.13, 0.14, 0.2), 0, 1.93, 1.32, 0.2), WHITE), tint(put(new THREE.ConeGeometry(0.075, 0.3, 10), 0, 1.86, 1.62, Math.PI / 2 + 0.22), 0xd8761f), tint(put(new THREE.SphereGeometry(0.05, 8, 6), 0, 1.97, 1.48), 0x17150f)];
  for (const s of [-1, 1]) {
    parts.push(tint(put(new THREE.SphereGeometry(0.024, 8, 6), s * 0.112, 1.97, 1.38), 0x100e0c));
    // the folded wings: three rows of feathers along each side
    for (let i = 0; i < 3; i++) parts.push(tint(put(new THREE.SphereGeometry(1, 14, 10).scale(0.055, 0.19 - i * 0.03, 0.8 - i * 0.08), s * (0.765 + i * 0.01), 0.44 + i * 0.085, -0.28 - i * 0.17, 0.13 + i * 0.06), i % 2 ? 0xd9d8d2 : WHITE));
  }
  const BLUE = 0x3a78a8; parts.push(tint(put(new THREE.BoxGeometry(1.24, 0.07, 0.42), 0, 0.33, -0.34), BLUE), tint(put(new THREE.BoxGeometry(1.24, 0.46, 0.06), 0, 0.58, -0.62, -0.2), BLUE), tint(put(new THREE.BoxGeometry(1.2, 0.27, 0.3), 0, 0.17, -0.38), 0xb9b6aa), tint(put(new THREE.BoxGeometry(0.1, 0.2, 0.34), 0, 0.14, 0.42), 0xb9b6aa), tint(put(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), 0, 0.42, 0.28, -0.3), 0x5b5e62), tint(put(new THREE.SphereGeometry(0.035, 8, 6), 0, 0.63, 0.215), 0x1b1b1c));
  const g = mergeGeometries(parts)!; for (const p of parts) p.dispose(); g.computeBoundingSphere(); return g;
}
interface Boat { x: number; z: number; yaw: number; v: number; turn: number; home: [number, number, number]; seed: number }
export class Boats {
  root = new THREE.Group(); private boats: Boat[] = []; private mesh: THREE.InstancedMesh; private y: number; private out: Boat | null = null; private crank = new THREE.Group(); private turn = 0; private man: Npc | null = null; private desk = { x: 0, z: 0, yaw: 0 }; private feet = { p: new THREE.Vector3(), yaw: 0 }; private rock = 0; private ring: Float32Array | number[]; private busy = false; /** boats are out on the lake */ loose = false;
  constructor(private g: Game, J: AmirJson, readonly deep: (x: number, z: number) => number) {
    g.world.swans = this;
    let at: { x: number; z: number } = J.points.find((p) => p.k === 'boat_rental')!; const L = J.lakes.find((l) => l.n.endsWith('Haibat'))!; this.y = L.y; this.ring = L.p; this.root.name = 'boats';
    // the bank nearest to the rental, and the way out over the water
    let b = this.bank(at.x, at.z), low = 1e9; for (let i = -30; i <= 30; i++) { const q = this.bank(at.x - b.nz * i * 2.5, at.z + b.nx * i * 2.5), h = [1.5, 3, 6].reduce((m, d) => Math.max(m, (g.world.heightAt(q.x - q.nx * d, q.z - q.nz * d) - this.y) / (0.5 + d * 0.12)), 0), c = Math.max(h, 0.6) + Math.abs(i) * 0.018 + (deep(q.x + q.nx * 7, q.z + q.nz * 7) < 0.7 ? 2 : 0); if (c < low) { low = c; at = q; } }
    /* the open map marks one dot; the boats lie at the flattest bank near it */ b = this.bank(at.x, at.z); this.desk = { x: b.x - b.nx * 2.6, z: b.z - b.nz * 2.6, yaw: Math.atan2(-b.nx, -b.nz) };
    for (let i = 0, k = 0; i < 40 && k < COUNT; i++) { const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.4 + 0.7 * Math.sin(i * 5.1), q = this.bank(at.x - b.nz * s, at.z + b.nx * s); for (let d = 1.6; d < 14; d += 0.4) { const x = q.x + q.nx * d, z = q.z + q.nz * d; if (deep(x, z) < 0.55 || deep(x - q.nx * 1.2, z - q.nz * 1.2) < 0.3) continue; if (this.boats.some((o) => Math.hypot(o.x - x, o.z - z) < 2)) break; const yaw = Math.atan2(q.nx, q.nz) + 0.5 * Math.sin(i * 2.4); this.boats.push({ x, z, yaw, v: 0, turn: 0, home: [x, z, yaw], seed: i * 1.7 }); k++; break; } }
    this.mesh = new THREE.InstancedMesh(swan(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide, name: 'swan', userData: { snow: true } }), this.boats.length); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(this.mesh, this.crank);
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.5, metalness: 0.6, name: 'pedal' }); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.08), steel); m.castShadow = true; this.crank.add(m); } this.crank.visible = false; this.place(0, 0);
    this.mesh.computeBoundingSphere(); const spot = new THREE.Vector3(); g.interact.add({ id: 'swan', r: 3.4, priority: 2, pos: () => spot.set(this.desk.x, g.player.position.y, this.desk.z), get label() { return ice.value > 0.3 ? 'The lake is frozen, no boats today' : `Take a swan boat, ${FARE} afghani`; }, enabled: () => !this.out && !this.busy && this.root.visible && !g.missions.active && !g.player.vehicle && g.sky.time > 6.5 && g.sky.time < 19.5, run: () => void this.start() });
  }
  /** The point of the shore nearest to x, z and the way from there to the water. */
  private bank(x: number, z: number) {
    const P = this.ring, n = P.length; let b = 1e9, bx = 0, bz = 0, ux = 0, uz = 0; for (let i = 0; i < n; i += 2) { const ax = P[i], az = P[i + 1], dx = P[(i + 2) % n] - ax, dz = P[(i + 3) % n] - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), qx = ax + dx * t, qz = az + dz * t, d = (qx - x) ** 2 + (qz - z) ** 2; if (d < b) { b = d; bx = qx; bz = qz; const q = Math.sqrt(l); ux = -dz / q; uz = dx / q; } }
    if (this.deep(bx + ux * 6, bz + uz * 6) < this.deep(bx - ux * 6, bz - uz * 6)) { ux = -ux; uz = -uz; } return { x: bx, z: bz, nx: ux, nz: uz, d: Math.sqrt(b) };
  }
  /** A ride without the fare, for work at the lake. */ async ride() { await this.start(true); }
  private async start(free = false) {
    const g = this.g, L = lifeOf(g), P = g.player as unknown as Hero; if (ice.value > 0.3 || this.busy) return; if (!free && L && !L.spend(FARE)) return void g.ui.toast('Not enough money', `A ride costs ${FARE} afghani.`);
    this.busy = true; if (!free) g.audio.play('ui_pay'); P.setControl(false); await g.ui.fade(1, 0.35); const b = (this.out = this.boats[0]); [b.x, b.z, b.yaw] = b.home; b.v = b.turn = 0; void P.play('sit_chair', { loop: true }); P.aboard = this.feet; P.pose = (r, dt) => this.pose(r, dt); this.crank.visible = true; this.place(0, g.time); P.camera.yaw = b.yaw; P.camera.pitch = 0.16;
    await g.ui.fade(0, 0.5); g.ui.toast('Swan boat', 'Pedal with W and S, steer with A and D. Come back to a shore and press E to get off.'); this.busy = false;
  }
  private async stop() {
    const b = this.out!, g = this.g, P = g.player as unknown as Hero, q = this.bank(b.x, b.z); if (q.d > 9) return void g.ui.toast('Too far from the shore', 'Pedal closer to the edge of the lake first.');
    // the first dry place behind the edge that is not a cliff
    let spot: [number, number] | null = null; for (let d = 1.2; d < 5 && !spot; d += 0.6) for (const s of [0, 2, -2, 4, -4]) { const x = q.x - q.nx * d - q.nz * s, z = q.z - q.nz * d + q.nx * s, y = g.world.heightAt(x, z); if (y > this.y - 0.1 && y < this.y + 1.3) { spot = [x, z]; break; } } if (!spot) return void g.ui.toast('The bank is too steep here', 'Look for a flat shore.');
    this.busy = true; g.ui.prompt(null); await g.ui.fade(1, 0.35); this.leave(); P.teleport(spot[0], spot[1], Math.atan2(-q.nx, -q.nz)); await g.ui.fade(0, 0.5); this.busy = false;
  }
  /** Ends a ride at once: also when something else has moved the player away. */
  private leave() { const P = this.g.player as unknown as Hero, b = this.out; this.out = null; P.aboard = null; P.pose = null; if (P.rig) P.rig.footW[0] = P.rig.footW[1] = P.rig.handW[0] = P.rig.handW[1] = 0; if (!this.g.missions.active) { void P.play(null); P.setControl(true); } /* a mission that has begun decides itself */ this.crank.visible = false; this.g.ui.prompt(null); if (b) b.v = b.turn = 0; }
  private pose(r: Rig, _dt: number) { for (let i = 0; i < 2; i++) { const a = this.turn + (i ? Math.PI : 0); _v.set((i ? -1 : 1) * 0.11 + PEDAL.x, PEDAL.y + 0.02 + 0.09 * Math.sin(a), PEDAL.z + 0.09 * Math.cos(a)); this.toHero(_v, r.footT[i]); r.footW[i] = 1; } this.toHero(_v.set(0, 0.64, 0.215), r.handT[1]); r.handW[1] = 0.9; }
  private toHero(v: THREE.Vector3, out: THREE.Vector3) { return (this.g.player.root as THREE.Object3D).worldToLocal(out.copy(v).applyMatrix4(_m)); }
  update(dt: number) {
    const g = this.g, p = g.player.position, d = Math.hypot(p.x - this.desk.x, p.z - this.desk.z), b = this.out;
    // the man who rents them out sits by the water while somebody is near; in winter he stays at home
    if (!this.man && d < 90 && ice.value < 0.3 && g.world.known(this.desk.x, this.desk.z)) { const s = this.desk; this.man = g.npcs?.spawn?.({ model: 'man_b', name: 'The boat man', x: s.x + Math.cos(s.yaw) * 1.4, z: s.z - Math.sin(s.yaw) * 1.4, yaw: s.yaw, story: true, anim: 'sit_ground' }) ?? null; } else if (this.man && (d > 130 || (d > 40 && ice.value > 0.3)) && !b) { this.man.remove(); this.man = null; }
    if (b && !this.busy) {
      if (g.player.state !== 'scripted' || g.missions.active || Math.hypot(p.x - b.x, p.z - b.z) > 6) { this.leave(); }
      else {
        const i = g.input, on = g.ui.blocking !== true, w = on ? i.move.y : 0, s = on ? i.move.x : 0; b.v += (w * (w > 0 ? 2.1 : 1.1) - b.v) * (1 - Math.exp(-dt * (Math.abs(w) > 0.05 ? 0.7 : 0.35))); b.turn += (-s * (0.16 + 0.2 * Math.min(1, Math.abs(b.v))) * (b.v < -0.1 ? -1 : 1) - b.turn) * (1 - Math.exp(-dt * 1.8)); b.yaw = wrap(b.yaw + b.turn * dt);
        const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), x = b.x + sx * b.v * dt, z = b.z + sz * b.v * dt, nose = b.v >= 0 ? 1.45 : -1.45, ok = this.deep(x + sx * nose, z + sz * nose) > 0.34 && !this.boats.some((o) => o !== b && Math.hypot(o.x - x, o.z - z) < 1.9 && Math.hypot(o.x - x, o.z - z) < Math.hypot(o.x - b.x, o.z - b.z)); if (ok) { b.x = x; b.z = z; } else { if (Math.abs(b.v) > 0.5) g.audio.play('boat_bump', { pos: p, vol: Math.min(1, Math.abs(b.v) / 2) }); b.v *= -0.25; const q = this.bank(b.x, b.z); if (q.d < 3) { b.x += q.nx * dt * 0.3; b.z += q.nz * dt * 0.3; } }
        this.turn += (Math.abs(w) > 0.05 ? w * 5.2 : b.v * 0.6) * dt; const q = this.bank(b.x, b.z); g.ui.prompt(q.d < 9 ? 'Get off' : null); if (on && i.pressed('KeyE')) void this.stop();
      }
    } else if (!b) { const h = this.boats[0]; if (h && (h.x !== h.home[0] || h.z !== h.home[1]) && Math.hypot(p.x - h.x, p.z - h.z) > 60 && Math.hypot(p.x - h.home[0], p.z - h.home[1]) > 60) [h.x, h.z, h.yaw] = h.home; }
    const S = g.world.lakeSound?.boat; if (S) { const o = this.out; S.on = !!o; S.speed = o?.v ?? 0; if (o) { S.x = o.x; S.y = this.y; S.z = o.z; } }
    if (d < 700 || b) this.place(dt, g.time);
  }
  /** Boats on the waves; the rider goes with his. */
  private place(dt: number, t: number) {
    const still = 1 - ice.value; this.boats.forEach((b, i) => { const mine = b === this.out, a = still * (0.6 + 0.4 * Math.sin(t * 0.21 + b.seed)); _e.set(0.018 * a * Math.sin(t * 1.1 + b.seed) - (mine ? b.v * 0.012 : 0), b.yaw + (mine ? 0 : 0.05 * a * Math.sin(t * 0.33 + b.seed)), 0.026 * a * Math.sin(t * 1.43 + b.seed * 2) + (mine ? (this.rock += (Math.sin(this.turn * 1) * 0.018 * Math.min(1, Math.abs(b.v)) - b.turn * 0.1 - 0.02 - this.rock) * (1 - Math.exp(-4 * dt))) : 0), 'YXZ'); _q.setFromEuler(_e); _p.set(b.x, this.y - 0.07 + 0.02 * a * Math.sin(t * 1.27 + b.seed * 3) - (mine ? 0.03 : 0), b.z); _m2.compose(_p, _q, _one); this.mesh.setMatrixAt(i, _m2); if (mine) _m.copy(_m2); }); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.frustumCulled = !this.out && !this.loose; /* his boat leaves the round space of the others */
    if (!this.out) return; const P = this.g.player as unknown as Hero, hip = P.rig?.local('Pelvis', _v), hy = hip && hip.y > 0.15 ? hip.y : 0.48, hz = hip ? hip.z : 0; this.feet.p.set(SEAT.x, SEAT.y + 0.1 - hy, SEAT.z - hz).applyMatrix4(_m); this.feet.yaw = this.out.yaw;
    this.crank.children.forEach((c, i) => { const a = this.turn + (i ? Math.PI : 0); c.position.set((i ? -1 : 1) * 0.11 + PEDAL.x, PEDAL.y + 0.09 * Math.sin(a), PEDAL.z + 0.09 * Math.cos(a)); }); this.crank.position.setFromMatrixPosition(_m); this.crank.quaternion.setFromRotationMatrix(_m);
  }
  /* For work at the lake: the boats by number, 0 is the one that is ridden. */
  get frozen() { return ice.value > 0.3; } get count() { return this.boats.length; } at(i: number) { return this.boats[i]; } get shore() { return this.desk; } get riding() { return this.out; } put(i: number, x: number, z: number, yaw: number) { Object.assign(this.boats[i], { x, z, yaw }); } home(i: number) { const b = this.boats[i]; [b.x, b.z, b.yaw] = b.home; }
  /** Back on land at the rental, wherever the boat is. */ land() { if (!this.out) return; const s = this.desk; this.leave(); this.home(0); if (!this.g.missions.active) this.g.player.teleport(s.x, s.z, s.yaw); }
  /** For tests. */ get now() { return { boats: this.boats.map((b) => [+b.x.toFixed(1), +b.z.toFixed(1), +this.deep(b.x, b.z).toFixed(2)]), desk: this.desk, out: this.out && { x: this.out.x, z: this.out.z, v: this.out.v, yaw: this.out.yaw } }; }
}
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);
