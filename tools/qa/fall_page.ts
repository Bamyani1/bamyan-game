// Bodies that fall, without the game: a floor, stairs, a slope, a wall, and somebody who is hit there.
import * as THREE from 'three';
import { CAST, type Who } from '../../src/actors/cast'; import { apparel, lookName, variant } from '../../src/actors/person';
import { Rig, character, dyed } from '../../src/actors/rig';
import { Fall, ground, type Blown } from '../../src/combat/fall'; import type { Zone } from '../../src/combat/types';
import { Assets } from '../../src/core/assets';
import { Physics } from '../../src/core/physics';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
const cv = document.createElement('canvas'); cv.width = cv.height = 256; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.colorSpace = THREE.SRGBColorSpace;
const mat = new THREE.MeshStandardMaterial({ map: tile, roughness: 1 });
const assets = new Assets(), g = { scene, camera: cam, assets, engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;

/** Grounds, each far from the next. Height at a place, for the check. */
type Field = (x: number, z: number) => number;
const FIELDS: Record<string, { x: number; f: Field; wall?: number }> = {
  flat: { x: 0, f: () => 0 }, slope: { x: 40, f: (_x, z) => -z * Math.tan((22 * Math.PI) / 180) }, steep: { x: 80, f: (_x, z) => -z * Math.tan((36 * Math.PI) / 180) },
  stairs: { x: 120, f: (_x, z) => (z < 0 ? 0 : -0.18 * Math.min(12, Math.floor(z / 0.3) + 1)) }, wall: { x: 160, f: () => 0, wall: 0.75 }, bumps: { x: 200, f: (x, z) => 0.12 * Math.sin(x * 2.1) * Math.sin(z * 1.7) }, box: { x: 240, f: (_x, z) => (z > 0.5 && z < 1.3 ? 0.45 : 0) }, ledge: { x: 280, f: (_x, z) => (z < 0.55 ? 0 : -1.1) },
};
const ph = new Physics(); let near: ReturnType<typeof ground>;
async function build() {
  await ph.init(); const n = 257, size = 640, h = new Float32Array(n * n).fill(-9); /* the open ground lies deep, except under flat, slope and bumps, which have their own finer piece */ void size;
  for (const [k, F] of Object.entries(FIELDS)) {
    const land = ['flat', 'slope', 'steep', 'bumps'].includes(k); if (land) { const m = 81, W = 16, q = new Float32Array(m * m); for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) q[i * m + j] = F.f((i / (m - 1) - 0.5) * W, (j / (m - 1) - 0.5) * W); const { RAPIER, groups, G } = await import('../../src/core/physics'); ph.world.createCollider(RAPIER.ColliderDesc.heightfield(m - 1, m - 1, q, { x: W, y: 1, z: W }).setTranslation(F.x, 0, 0).setCollisionGroups(groups(G.TERRAIN, 0xffff)));
      const pg = new THREE.PlaneGeometry(W, W, m - 1, m - 1).rotateX(-Math.PI / 2), P = pg.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, F.f(P.getX(i), P.getZ(i))); pg.computeVertexNormals(); const me = new THREE.Mesh(pg, mat.clone()); (me.material as THREE.MeshStandardMaterial).map = tile.clone(); (me.material as THREE.MeshStandardMaterial).map!.repeat.set(W, W); me.position.x = F.x; me.receiveShadow = true; scene.add(me); }
    else { const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => { ph.staticBox(F.x + x, y, z, hx, hy, hz); const m = mat.clone(); m.map = tile.clone(); m.map.repeat.set(2, 2); const me = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), m); me.position.set(F.x + x, y, z); me.castShadow = me.receiveShadow = true; scene.add(me); };
      if (k === 'stairs') { box(0, -0.5, -4, 3, 0.5, 4); const v: number[] = []; for (let i = 0; i < 12; i++) { const y = -0.18 * (i + 1), z = i * 0.3; for (const [a, b, c, d] of [[[-3, y, z], [-3, y, z + 0.3], [3, y, z + 0.3], [3, y, z]], [[-3, y - 0.18, z + 0.3], [3, y - 0.18, z + 0.3], [3, y, z + 0.3], [-3, y, z + 0.3]], ...(i ? [] : [[[-3, y, 0], [3, y, 0], [3, 0, 0], [-3, 0, 0]]])]) v.push(...a, ...b, ...c, ...a, ...c, ...d); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sg.computeVertexNormals(); const uv = new Float32Array((v.length / 3) * 2); for (let i = 0; i < v.length / 3; i++) { uv[i * 2] = v[i * 3]; uv[i * 2 + 1] = v[i * 3 + 2] + v[i * 3 + 1]; } sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const me = new THREE.Mesh(sg, mat); me.position.x = F.x; me.receiveShadow = me.castShadow = true; scene.add(me); ph.trimesh(me); box(0, -2.66, 6.6, 3, 0.5, 3); }
      else if (k === 'ledge') { box(0, -0.6, -4, 3, 0.6, 4.55); box(0, -1.6, 4, 3, 0.5, 4); } else { box(0, -0.5, 0, 6, 0.5, 6); if (k === 'wall') box(0, 1.5, F.wall! + 0.15, 4, 1.5, 0.15); if (k === 'box') box(0, 0.225, 0.9, 0.9, 0.225, 0.4); } }
  }
  for (let i = 0; i < 2; i++) ph.world.step(ph.events); near = ground(ph); void h;
}
interface Case { on: string; clip?: string; at?: number; speed?: number; /** he looks there, radians; the bullet flies along `dir` */ yaw?: number; dir?: number; zone?: Zone; bone?: string; power?: number; dead?: boolean; slack?: boolean; model?: string; z?: number; x?: number }
const rigs = new Map<string, Rig>(); async function person(model: string) {
  let q = rigs.get(model); if (q) return q; const who = CAST[model as Who]?.is ?? (/#/.test(model) ? variant(model.split('#')[0], +model.split('#')[1]) : undefined); void lookName; const { def, lib } = await character(g, who?.m ?? model); if (!rigs.size) for (let i = 0; i < 60 && !lib.clips.has('squat_talk'); i++) await new Promise((r) => setTimeout(r, 100));
  q = new Rig(def, lib); if (who) { apparel(q, model, who); if (who.build) q.root.scale.set(who.build[1], who.build[0], who.build[1]); } else q.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); q.root.visible = false; scene.add(q.root); rigs.set(model, q); return q;
}
const v = new THREE.Vector3();
Object.assign(window, {
  async __ready() { await build(); await person('hero'); },
  async __fall(k: Case, shots: number[], view: { w: number; h: number; from: number; dist: number; up: number }, seed = 1) {
    const rig = await person(k.model ?? 'hero'), F = FIELDS[k.on], root = rig.root, dt = 1 / 60; let s = seed * 7919 + 13; const rnd = Math.random; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (const o of rigs.values()) o.root.visible = o === rig; rig.limp = null; rig.steps = null; rig.stop(undefined, 0.001); rig.speed = k.speed ?? 0; rig.phase = k.at ?? 0.2; rig.loose = false; rig.heading = null; rig.crouch = k.clip === 'crouch' ? 1 : 0; root.position.set(F.x + (k.x ?? 0), 0, k.z ?? 0); root.rotation.set(0, k.yaw ?? 0, 0); root.position.y = F.f(root.position.x - F.x, root.position.z); rig.update(0.05); if (k.clip && k.clip !== 'crouch') void rig.play(k.clip, { from: k.at ?? 0, fade: 0.001, loop: true }); const go = k.speed ?? 0, yaw = k.yaw ?? 0; for (let i = 0; i < 6; i++) { root.position.x += Math.sin(yaw) * go * dt; root.position.z += Math.cos(yaw) * go * dt; root.position.y = F.f(root.position.x - F.x, root.position.z); rig.update(dt); } root.updateMatrixWorld(true);
    const dir = new THREE.Vector3(Math.sin(k.dir ?? 0), 0, Math.cos(k.dir ?? 0)), bone = k.bone ?? { head: 'Head', chest: 'Spine2', belly: 'Spine1', arm: 'R_UpperArm', leg: 'L_Thigh' }[k.zone ?? 'chest'], at = rig.bone(bone as never, new THREE.Vector3()).addScaledVector(dir, -0.1); at.x += (Math.random() - 0.5) * 0.12; at.y += Math.random() * 0.1; const blow: Blown = { dir, zone: k.zone ?? 'chest', bone, power: k.power ?? 1, at }, who = { rig, root, position: root.position.clone(), yaw };
    const pics: string[] = [], one = { x0: root.position.x, z0: root.position.z }; void one; const snap = () => { root.updateMatrixWorld(true); rig.bone('Spine1', v); pics.push(shoot(v.x * 0.7 + (F.x + (k.x ?? 0)) * 0.3, Math.max(F.f(v.x - F.x, v.z) + 0.35, v.y * 0.6 + (F.f(v.x - F.x, v.z) + 0.6) * 0.4), v.z, view)); }; if (shots[0] <= 0) snap();
    const f = new Fall(ph, near, who, blow, { dead: k.dead ?? true, slack: k.slack, vel: { x: Math.sin(yaw) * go, y: 0, z: Math.cos(yaw) * go }, onThud: (n) => thuds.push([+f.t.toFixed(2), +n.toFixed(1)]) }); const thuds: number[][] = [], cost: number[] = []; let still = 0, deep = 0, jerk = 0, off = 0; const last = new Float64Array(48);
    for (let n = 1; n < 60 * 8; n++) { const t0 = performance.now(); f.step(dt); cost.push(performance.now() - t0); if (f.stage === 1 && !still) still = n * dt; const D = f.doll; for (let j = 0; j < 15; j++) { const p = [0, 0, 0]; D.start(j + 1, p); } if (n > 2) for (let i = 0; i < 48; i++) jerk = Math.max(jerk, Math.abs(D.v[i] - last[i])); last.set(D.v); off = Math.max(off, ...[...Array(15).keys()].map((j) => (D as unknown as { beyond(j: number): number }).beyond(j) - (D as unknown as { over: Float64Array }).over[j])); if (shots.some((s) => s > 0 && s >= n * dt - 1e-9 && s < (n + 1) * dt - 1e-9)) snap(); if (still && n * dt > Math.max(still + 0.3, shots.at(-1)!)) break; }
    // how deep the drawn body lies in the ground
    root.updateMatrixWorld(true); let count = 0, sunk = 0; for (const m of rig.full) { if (!/_(body|vest|coat|chapan)/.test(([m.material].flat()[0] as THREE.Material).name)) continue; (m.skeleton as unknown as { update(): void }).update(); const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 9) { v.fromBufferAttribute(P as THREE.BufferAttribute, i); m.applyBoneTransform(i, v); m.localToWorld(v); const e = F.f(v.x - F.x, v.z) - v.y; count++; if (e > 0.03) sunk++; if (Math.abs(v.x) < 1e5) deep = Math.max(deep, e); } } const up = f.up, end = root.position.clone(); let low = 1e9; const p = [0, 0, 0]; for (let i = 0; i < f.doll.rad.length; i++) { f.doll.ball(i, p); low = Math.min(low, p[1] - f.doll.rad[i] - F.f(p[0] - F.x, p[2])); }
    f.end(); Math.random = rnd; cost.sort((a, b) => a - b); return { pics, still: +still.toFixed(2), deep: +deep.toFixed(3), sunk: +((100 * sunk) / count).toFixed(1), low: +low.toFixed(3), jerk: +jerk.toFixed(1), off: +off.toFixed(2), up: +up.toFixed(2), thuds, end: [end.x - F.x, end.y, end.z].map((x) => +x.toFixed(2)), ms: [cost[cost.length >> 1], cost[Math.floor(cost.length * 0.95)]].map((x) => +x.toFixed(2)) };
  },
});
function shoot(x: number, y: number, z: number, s: { w: number; h: number; from: number; dist: number; up: number }) { r.setSize(s.w, s.h); cam.aspect = s.w / s.h; cam.position.set(x + Math.sin(s.from) * s.dist, y + s.up, z + Math.cos(s.from) * s.dist); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); sun.position.set(x + 4, y + 7, z + 3); sun.target.position.set(x, y, z); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.85); }
document.title = 'ready';
