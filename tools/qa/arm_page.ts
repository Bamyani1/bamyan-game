// One man with a gun on a plain ground, without the game: how he holds, aims, loads and shoots it, from outside, over his shoulder and out of his own eyes.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { Steps, ease, steps, turn } from '../../src/actors/steps';
import { Sets } from '../../src/actors/sets';
import { GUNS } from '../../src/combat/guns';
import { gunModel } from '../../src/combat/models';
import { Held, bare, type Eye } from '../../src/combat/arm';
import type { GunId } from '../../src/combat/types';
import { Sling } from '../../src/combat/sling';
import { PACK } from '../../src/actors/jan';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
{ /* sewn cloth: the inside of a fold does not shade itself, as in core/engine.ts */
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.shadowmap_pars_fragment = 'varying vec3 vShadeN;\n' + C.shadowmap_pars_fragment.replace('uniform sampler2DShadow directionalShadowMap', 'uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];\nuniform sampler2DShadow directionalShadowMap'); C.shadowmap_pars_vertex = 'varying vec3 vShadeN;\n' + C.shadowmap_pars_vertex;
  C.shadowmap_vertex = C.shadowmap_vertex.replace('vec4 shadowWorldPosition;', 'vec4 shadowWorldPosition; vShadeN = shadowWorldNormal;');
  C.lights_fragment_begin = C.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ]', 'vDirectionalShadowCoord[ i ] - ( defined_sewn && ! gl_FrontFacing ? directionalShadowMatrix[ i ] * vec4( normalize( vShadeN ) * 2.0 * directionalLightShadow.shadowNormalBias, 0.0 ) : vec4( 0.0 ) )');
  C.common += '\n#ifdef SEWN\n#define defined_sewn true\n#else\n#define defined_sewn false\n#endif';
}
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 300);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(-4, 7, -3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.01; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
{ const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); for (const [a, b] of [[0, '#5d86b8'], [0.42, '#b9cbd8'], [0.5, '#d9d6cb'], [0.51, '#8d7a5f'], [1, '#6d5c45']] as const) g.addColorStop(a, b); x.fillStyle = g; x.fillRect(0, 0, 512, 256); const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.environment = new THREE.PMREMGenerator(r).fromEquirectangular(t).texture; scene.environmentIntensity = 0.5; }
const cv = document.createElement('canvas'); cv.width = cv.height = 256; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(100, 100); tile.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
for (const [z, x] of [[12, 0], [25, 3], [50, -4], [100, 6]]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.25, 6, 14), new THREE.MeshStandardMaterial({ color: 0x9c4a36, roughness: 1 })); m.position.set(x, 0.87, z); m.castShadow = true; scene.add(m); }
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
/** heights of his eye in the game, view_eyes.ts */ const TALL = 1.62, CROUCHED = 1.22;
let pack = PACK;
let rig: Rig, T: Steps, held: Held | null = null, sling: Sling | null = null;
/** What he does: up, sights, eye (0..1 out of his own eyes), v speed, dir way he walks, low crouched, pitch and yaw of the view, run, then: at t seconds fire, load, empty, work. */
interface Do { up?: boolean; sights?: boolean; eye?: number; v?: number; dir?: number; low?: boolean; pitch?: number; yaw?: number; run?: number; wall?: number; /** it hangs on his back; he takes it after half a second */ back?: boolean; at?: [number, 'fire' | 'load' | 'empty' | 'work' | 'each'][] }
interface See { /** outside: from this angle about him (0 = behind), this far, this high */ from?: number; dist?: number; up?: number; look?: number; /** over the shoulder: metres behind, right */ shoulder?: [number, number]; eye?: boolean; fov?: number }
const E = new THREE.Vector3(), D = new THREE.Vector3(), H = new THREE.Vector3(), o = [0, 0, 0], q = [0, 0], sounds: string[] = [];
Object.assign(window, {
  THREE, __sounds: sounds,
  async __load(model: string, id: GunId) { if (!rig) { pack = model === 'laila' ? 0 : PACK; const [{ def, lib }, s] = await Promise.all([character(g, model), steps(g)]); rig = new Rig(def, lib); rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); T = new Sets(s!); } held?.o.removeFromParent(); held = new Held(GUNS[id], await gunModel(g, id), (s) => sounds.push(s), model === 'jan'); rig.root.add(held.o); sling?.band.removeFromParent(); sling = held.short ? null : new Sling(held.m, id); if (sling) rig.root.add(sling.band); return [...held.m.parts.keys()]; },
  /** Plays `d` for some seconds, 60 steps a second, and gives pictures at the times asked for. */
  __play(d: Do, secs: number, shots: number[], see: See[], w: number, h: number) {
    const A = held!, P = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 }, dt = 1 / 60, pics: string[] = [], eye: Eye = { p: new THREE.Vector3(), dir: new THREE.Vector3(), k: d.eye ?? 0 }, yaw = d.yaw ?? 0, pitch = d.pitch ?? 0, v = d.v ?? 0, dir = d.dir ?? 0; sounds.length = 0; T = new Sets(T.s); rig.steps = T; rig.heading = 0; T.duck(!!d.low); rig.squat = 0; rig.root.position.set(0, 0, 0); rig.root.rotation.y = 0;
    A.stop(); A.ducked = !!d.low; A.up = !!d.up; A.sights = !!d.sights; A.run = d.run ?? 0; A.wall = d.wall ?? 0; const want = { x: Math.sin(dir) * v, z: Math.cos(dir) * v }, face = v > 0 && !d.up && !d.eye ? dir : yaw, todo = [...(d.at ?? [])]; bare(rig, (d.eye ?? 0) > 0.5); A.worn = d.back ? (r, o) => sling!.hang(r, o, pack) : null; if (d.back) (A as unknown as { own: boolean }).own = true; A.drawn = 1;
    rig.foresee = (B) => { Steps.times.forEach((t, i) => { ease(P.vx, P.ax, want.x, 0.17, t, o); B[i * 3] = P.x + o[0]; ease(P.vz, P.az, want.z, 0.17, t, o); B[i * 3 + 1] = P.z + o[0]; turn(P.yaw, P.w, face, 0.16, t, q); B[i * 3 + 2] = q[0]; }); };
    for (let n = 0; n <= secs * 60; n++) {
      const t = n * dt; while (todo.length && todo[0][0] <= t) { const [, k] = todo.shift()!; if (k === 'fire') A.fire(); else A.work(k, k === 'work' ? A.gun.gap : k === 'empty' ? A.gun.load.empty : A.gun.load.time); }
      ease(P.vx, P.ax, want.x, 0.17, dt, o); P.x += o[0]; P.vx = o[1]; P.ax = o[2]; ease(P.vz, P.az, want.z, 0.17, dt, o); P.z += o[0]; P.vz = o[1]; P.az = o[2]; turn(P.yaw, P.w, face, 0.16, dt, q); P.yaw = q[0]; P.w = q[1]; rig.root.position.set(P.x, 0, P.z); rig.root.rotation.y = P.yaw; rig.heading = P.yaw;
      if (d.back) { const x = Math.min(1, Math.max(0, (t - 0.5) / 0.5)); A.drawn = x * x * (3 - 2 * x); A.o.matrixAutoUpdate = true; } const y = yaw - P.yaw; A.dir.set(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)); eye.dir.copy(A.dir); eye.p.set(0, d.low ? CROUCHED : TALL, 0.08).applyAxisAngle(THREE.Object3D.DEFAULT_UP, y); if (d.eye) { rig.local('Neck', E).sub(rig.sunken); rig.below.set(0, Math.min(0, eye.p.y - 0.08 - E.y), Math.min(0, eye.p.z - 0.076 - E.z)).clampLength(0, 0.45); } A.eye = d.eye ? eye : null; A.pace = Math.hypot(P.vx, P.vz); A.phase = rig.phase; A.step(dt); A.place(rig, dt); rig.stance = rig.bears.w > 0 ? 0 : d.up ? 1 : 0.5; rig.update(dt); if (sling) { if (d.back && A.drawn === 0) { sling.hang(rig, A.o, pack); sling.draw(rig, A.o, 1, pack, dt); } else sling.draw(rig, A.o, d.back ? 1 - A.drawn * 1.6 : 0, pack, dt); sling.band.visible = !(d.eye && d.eye > 0.02); } rig.root.updateMatrixWorld(true);
      if (shots.some((s) => s >= t && s < t + dt - 1e-9)) for (const s of see) {
        r.setSize(w, h); cam.aspect = w / h; cam.fov = s.fov ?? 30; H.set(P.x, s.look ?? 1.15, P.z); sun.target.position.copy(H); sun.position.set(P.x - 4, 7, P.z - 3); D.copy(A.dir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, P.yaw);
        if (s.eye) { cam.position.copy(eye.p); rig.root.localToWorld(cam.position); cam.lookAt(H.copy(cam.position).add(D)); } else if (s.shoulder) { const [b, x] = s.shoulder; cam.position.set(P.x, (d.low ? 1.14 : 1.56), P.z).addScaledVector(D, -b).add(E.set(-Math.cos(yaw) * x, 0, Math.sin(yaw) * x)); cam.lookAt(H.copy(cam.position).add(D)); }
        else { const a = (s.from ?? 0) + P.yaw; cam.position.set(P.x - Math.sin(a) * (s.dist ?? 3), s.up ?? 1.5, P.z - Math.cos(a) * (s.dist ?? 3)); cam.lookAt(H); } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const L = (window as { __layers?: (draw: () => string) => string[] }).__layers, draw = (kind = 'image/jpeg') => { r.render(scene, cam); return r.domElement.toDataURL(kind, 0.92); }; if (L) pics.push(...L(() => draw('image/png'))); else pics.push(draw());
      }
    }
    return pics;
  },
  __meshes: () => rig.full.map((m) => [m.name, (m.material as THREE.Material).name, m.geometry.index!.count / 3]),
  __rig: () => rig,
  __time: (id: GunId) => GUNS[id].load.empty,
  /** How far each palm stays from its place, metres. */ __miss: () => rig.palms.map((p) => p.miss),
});
document.title = 'ready';
