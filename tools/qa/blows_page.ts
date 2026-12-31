// One man on a plain ground, without the game: the recorded blows of src/fight/clips.ts on a real body, to look at and to measure.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed, type KeyBone } from '../../src/actors/rig';
import { along, blows, moves } from '../../src/fight/clips';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;'; // the game's own light brings it; here no snow lies
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const hemi = new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.3), sun = new THREE.DirectionalLight(0xfff0dc, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, hemi);
const cv = document.createElement('canvas'); cv.width = cv.height = 256; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(100, 100); tile.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
// the line to the other man, and where his chin would be at arm's length
const line = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 3).rotateX(-Math.PI / 2).translate(0, 0.004, 1.2), new THREE.MeshBasicMaterial({ color: 0xffffff })), mark = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); mark.visible = false; scene.add(line, mark);
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
let rig: Rig; const v3 = new THREE.Vector3(), o = [0, 0, 0], at = { x: 0, z: 0, yaw: 0 };
const PARTS: KeyBone[] = ['L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_Hand', 'R_Hand', 'Head', 'Pelvis', 'L_Calf', 'R_Calf', 'L_Forearm', 'R_Forearm'];
/** The body on its way: t seconds into the move, begun at `at`. */
function place(name: string, t: number) { const m = moves.get(name); if (m) along(m, t, o); else o.fill(0); const s = Math.sin(at.yaw), c = Math.cos(at.yaw); rig.root.position.set(at.x + s * o[0] + c * o[1], 0, at.z + c * o[0] - s * o[1]); rig.root.rotation.y = at.yaw + o[2]; }
function arrive(name: string) { const m = moves.get(name); if (!m) return; place(name, m.dur); at.x = rig.root.position.x; at.z = rig.root.position.z; at.yaw = rig.root.rotation.y; }
function shoot(x: number, z: number, a: number, dist: number, up: number, w: number, h: number, mid = 0.95) { r.setSize(w, h); cam.aspect = w / h; cam.fov = 30; cam.position.set(x + Math.sin(a) * dist, up, z + Math.cos(a) * dist); cam.lookAt(x, mid, z); cam.updateProjectionMatrix(); sun.position.set(x - 5, 7, z + 4); sun.target.position.set(x, 0, z); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.86); }
const parts = () => PARTS.flatMap((b) => { rig.bone(b, v3); return [v3.x, v3.y, v3.z]; });
Object.assign(window, {
  async __load(model: string) { const { def, lib } = await character(g, model); await blows(g, lib, def.bones); rig = new Rig(def, lib); rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); rig.steps = null; rig.heading = null; (window as any).rig = rig; return [...moves.values()].map((m) => ({ ...m, way: m.way ? Array.from(m.way.subarray(m.way.length - 3)) : null, n: lib.clips.get(m.name)!.n })); },
  /** Frames of one clip as it is, he on his way: pictures from each angle in `views` (radians around him, 0: from the other man), and where his parts are. */
  __frames(name: string, frames: number[], views: number[], w: number, h: number, dist = 5.2) {
    at.x = at.z = at.yaw = 0; const m = moves.get(name)!, pics: string[][] = views.map(() => []), log: number[][] = []; line.visible = true; mark.visible = !!m.limb; if (m.limb) mark.position.set(0, m.high, m.reach);
    for (const f of frames) { place(name, f / 30); void rig.play(name, { fade: 0, from: f / 30, speed: 0, hold: true, loop: false }); rig.update(1 / 30); rig.root.updateMatrixWorld(true); log.push(parts()); views.forEach((a, i) => pics[i].push(a > 9 ? top(w, h) : shoot(rig.root.position.x * 0.6, rig.root.position.z * 0.6 + 0.25, a, dist, 1.25, w, h))); }
    mark.visible = false; return { pics, log };
  },
  /** Clips one after the other at 60 steps a second, as the game plays them, each to its end: where his parts are at every step. */
  __run(names: string[], fade = 0.12) {
    at.x = at.z = at.yaw = 0; const dt = 1 / 60, log: number[][] = []; rig.stop(undefined, 0.01);
    for (const [k, name] of names.entries()) { const m = moves.get(name)!, loop = m.kind === 'ready'; void rig.play(name, { fade, loop, hold: !loop }); for (let t = 0; t < m.dur - 1e-6; t += dt) { place(name, t + dt); rig.update(dt); rig.root.updateMatrixWorld(true); log.push([k, t + dt, ...parts()]); } arrive(name); }
    return log;
  },
});
function top(w: number, h: number) { r.setSize(w, h); cam.aspect = w / h; cam.fov = 30; const x = rig.root.position.x * 0.6, z = rig.root.position.z * 0.6 + 0.25; cam.position.set(x, 5.6, z + 0.01); cam.up.set(0, 0, 1); cam.lookAt(x, 0, z); cam.up.set(0, 1, 0); cam.updateProjectionMatrix(); sun.position.set(x - 5, 7, z + 4); sun.target.position.set(x, 0, z); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.86); }
document.title = 'ready';
