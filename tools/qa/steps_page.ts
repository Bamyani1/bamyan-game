// One person on a plain ground, without the game: loads in seconds, so the way he moves can be looked at and measured.
import { CAST, type Who } from '../../src/actors/cast'; import { apparel, variant } from '../../src/actors/person'; import { Hold } from '../../src/actors/hold';
import * as THREE from 'three';
import { Assets } from '../../src/core/assets'; import { theirs } from './theirs';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { Steps, ease, steps, turn } from '../../src/actors/steps';
import { Sets } from '../../src/actors/sets'; import { Lead } from '../../src/actors/lead';
import { Board, type Cabin } from '../../src/actors/board';
import { Hands } from '../../src/vehicles/cabin';
import { DOORS, REAR } from '../../src/vehicles/doors';
import { Models, Visual } from '../../src/vehicles/model';
import type { Look } from '../../src/vehicles/specs';
import { cabinOf, doorOf, seatAt } from '../../src/vehicles/riders';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;'; // the game's own light brings it; here no snow lies
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.2 * mix( .74, 1., smoothstep( .0, .12, l ) ) ); c = pow( clamp( c, 0., 1. ), vec3( .4545 ) ); c = mix( c, c * c * ( 3. - 2. * c ), .52 ); c = pow( c, vec3( 2.2 ) ); return mix( c * vec3( .99, .99, 1.015 ), c * vec3( 1.035, 1., .955 ), smoothstep( .1, .75, l ) ); }`); // as Grade in core/engine.ts
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const hemi = new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1), sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, hemi);
const cv = document.createElement('canvas'); cv.width = cv.height = 256; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(100, 100); tile.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const assets = new Assets(), g = { scene, camera: cam, assets, engine: { adopt() {}, adoptMaterial() {}, view: { /* what the eye sees, without the shapes that only throw shadows */ only(o: THREE.Object3D, f: (pass: number) => boolean) { let on = o.visible; Object.defineProperty(o, 'visible', { get: () => on && f(-1), set: (v: boolean) => { on = v; } }); } } } } as unknown as Game;
let ms: Models | null = null, car: Visual | null = null;
let rig: Rig, T: Steps; const P = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 };
/** What the player presses: t seconds, a speed, the direction to go and to look, radians. */
interface Key { t: number; v: number; dir: number; look?: number; /** crouched */ low?: boolean }
const HV = 0.17, HY = 0.16; const o = [0, 0, 0], q = [0, 0];
const v3 = new THREE.Vector3(), PARTS = ['L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_Hand', 'R_Hand', 'Head', 'Pelvis'] as const;
Object.assign(window, {
  THREE,
  /** The light of the game at about ten in the morning: sun from `az`, `el` radians high, sky and lit ground around, its tones. */
  __day(az: number, el: number) {
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec3 d; void main() { float y = normalize( d ).y; gl_FragColor = vec4( y < 0. ? vec3( .52, .40, .28 ) : mix( vec3( .62, .66, .68 ), vec3( .20, .32, .50 ), sqrt( y ) ), 1. ); }' })));
    scene.environment = new THREE.PMREMGenerator(r).fromScene(s, 0, 0.1, 100).texture; sun.color.setRGB(1, 0.95, 0.85); sun.intensity = 7.2; sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(9); hemi.intensity = 1; hemi.color.setRGB(1.1, 0.86, 0.62); hemi.groundColor.setRGB(1.6, 1.25, 0.9); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 0.93;
  },
  /** a model, a friend, or model#look as the street wears it */ async __load(model: string) { await theirs(g); const who = CAST[model as Who]?.is ?? (/#/.test(model) ? variant(model.split('#')[0], +model.split('#')[1]) : undefined), [{ def, lib }, s] = await Promise.all([character(g, who?.m ?? model), steps(g)]); if (!s) throw new Error('no steps'); rig?.dispose(); rig = new Rig(def, lib); if (who) { apparel(rig, model, who); if (who.build) rig.root.scale.set(who.build[1], who.build[0], who.build[1]); } else rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); T = new Sets(s); (window as any).rig = rig; (window as any).T = T; (window as any).Lead = Lead; return s.parts; },
  /** A moment of the store as it is. */
  __raw(at: number, mirror: boolean) { rig.steps = T; rig.heading = 0; rig.loose = true; rig.foresee = null; T.update = () => {}; T.at = at; T.mirror = mirror; const S = T as any; S.o.fill(0); S.raw(at, mirror, S.pose); const h = S.hips(at, mirror, [0, 0, 0]); T.hx = h[0]; T.hy = h[1]; T.hz = h[2]; T.ox = T.oz = T.turn = 0; rig.root.position.set(0, 0, 0); rig.root.rotation.y = 0; rig.update(1 / 60); rig.root.updateMatrixWorld(true); },
  /** Plays keys at 60 steps a second; gives back the numbers of each step, and pictures at the times asked for. */
  __play(keys: Key[], secs: number, shots: number[], view: { w: number; h: number; from: number; dist: number; up: number; turn?: boolean }) {
    Object.assign(P, { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 }); T = new Sets(T.s); rig.squat = 0; T.duck(!!keys[0].low); rig.steps = T; (window as any).T = T; rig.heading = 0; rig.loose = false; rig.root.position.set(0, 0, 0); const dt = 1 / 60, log: number[][] = [], pics: string[] = []; let want = { x: 0, z: 0, yaw: 0 };
    rig.foresee = (A) => { Steps.times.forEach((t, i) => { ease(P.vx, P.ax, want.x, HV, t, o); A[i * 3] = P.x + o[0]; ease(P.vz, P.az, want.z, HV, t, o); A[i * 3 + 1] = P.z + o[0]; turn(P.yaw, P.w, want.yaw, HY, t, q); A[i * 3 + 2] = q[0]; }); };
    for (let n = 0; n < secs * 60; n++) {
      const t = n * dt; let k = keys[0]; for (const e of keys) if (e.t <= t) k = e; want = { x: Math.sin(k.dir) * k.v, z: Math.cos(k.dir) * k.v, yaw: k.look ?? (k.v > 0.1 ? k.dir : want.yaw) };
      ease(P.vx, P.ax, want.x, HV, dt, o); P.x += o[0]; P.vx = o[1]; P.ax = o[2]; ease(P.vz, P.az, want.z, HV, dt, o); P.z += o[0]; P.vz = o[1]; P.az = o[2]; turn(P.yaw, P.w, want.yaw, HY, dt, q); P.yaw = q[0]; P.w = q[1];
      rig.root.position.set(P.x, 0, P.z); rig.root.rotation.y = P.yaw; rig.heading = P.yaw; rig.update(dt); rig.root.updateMatrixWorld(true);
      log.push([t, P.x, P.z, P.yaw, T.at, +T.mirror, T.cost, T.jumps, T.ox, T.oz, T.turn, +T.down[0], +T.down[1], ...PARTS.flatMap((b) => { rig.bone(b, v3); return [v3.x, v3.y, v3.z]; })]);
      if (shots.some((s) => s >= t && s < t + dt - 1e-9)) { const a = view.from + (view.turn ? P.yaw : 0); pics.push(shoot(P.x, P.z, a, view.dist, view.up, view.w, view.h)); }
    }
    return { log, pics };
  },
  /** Into a car or out of it: a car on this ground, he beside its door or in it. Pictures from `from`, radians around the car. */
  async __board(look: Look, out: boolean, side: 1 | -1, shots: number[], view: { w: number; h: number; from: number; dist: number; up: number }, k = 0) {
    if (!ms) { ms = new Models(g); await ms.init(); } if (car) scene.remove(car.root); await ms.load(look); /* rarer cars come later in the game */ const M = ms.get(look), v = (car = new Visual(M, ms)); scene.add(v.root); v.setLod(0, 1); v.paint(M.spec.colors[0] ?? 0xffffff); v.wheels(0); v.root.position.y = 0; v.root.updateMatrixWorld(true); const S = M.spec, seat = seatAt(look, S, k)!, D = (k > 1 ? REAR : DOORS)[S.file], di = k ? doorOf(S, k, seat) : side > 0 ? 0 : 1, want = [0, 0, 0, 0], hands = new Hands();
    const c: Cabin = { root: v.root, ...cabinOf(look, S, M, k), open: () => v.open[di], move: (_, o) => { want[di] = o ? 1 : 0; } }; if (k) side = di % 2 ? -1 : 1;
    /** Of elbow, wrist and finger tips of both arms: how far behind the door they are, negative outside of it; 9 where there is no door beside them. */
    const doorway = (c: Cabin, s: number) => { const D = c.door, o = c.open(s), ang = o * o * (3 - 2 * o) * c.swing, f = new THREE.Vector3(); return ['L', 'R'].flatMap((k) => ['Forearm', 'Hand', 'Finger22', 'Finger02'].map((b) => { if (!D) return 9; const j = rig.lib.idx.get(`Bip01_${k}_${b}`)!; rig.root.localToWorld(f.fromArray((rig as unknown as { mp: Float32Array }).mp, j * 3)); const x = f.x - s * (c.hw - 0.03), z = f.z - D[1], along = x * s * Math.sin(ang) - z * Math.cos(ang); return along < 0 || along > D[1] - D[0] || f.y < c.sill || f.y > c.roof ? 9 : -(f.x - s * (c.hw - 0.03)) * s * Math.cos(ang) - z * Math.sin(ang) - (c.hw - 0.03 - c.skin); })); };
    (window as any).__cab = { ...c, root: 0 }; const i = di, bx = side * (M.hw + 0.5), bz = c.door ? Math.min(D.z[0] - 0.12, seat[2] - 0.2) : c.gap ?? seat[2], spot = new THREE.Vector3(bx, 0, bz), dt = 1 / 60, pics: string[] = [], log: number[][] = [], hold = () => { if (M.wheel && !k) { hands.update(dt, 0); hands.hold(rig, M.wheel, v.root, rig.root); } };
    rig.steps = null; rig.stop(undefined, 0.01); rig.bend = rig.pitch = rig.roll = 0; for (const o of rig.palms) o.w = 0; rig.footW[0] = rig.footW[1] = 0; rig.loose = false; let B: Board; const body = rig.root;
    if (out) { rig.heading = null; void rig.play(c.clip ?? 'drive', { fade: 0.01, loop: true }); body.position.set(0, 0, 0); body.rotation.y = 0; for (let n = 0; n < 5; n++) rig.update(dt); const hip = rig.local('Pelvis', new THREE.Vector3()), low = Math.max(0, rig.local('Head', new THREE.Vector3()).y - hip.y - 0.5); body.position.set(seat[0] - hip.x, seat[1] + 0.1 - low - hip.y, seat[2] - hip.z); body.updateMatrixWorld(true); hold(); for (let n = 0; n < 5; n++) rig.update(dt); want[i] = 1; }
    else { body.position.copy(spot); body.rotation.set(0, (-side * Math.PI) / 2, 0); rig.heading = null; for (let n = 0; n < 20; n++) rig.update(dt); body.updateMatrixWorld(true); want[i] = 1; for (let n = 0; n < 14; n++) v.open[i] = Math.min(1, v.open[i] + dt / 0.3); }
    B = new Board(c, out, rig, body, side, spot, out ? side * 0.8 : body.rotation.y); const F = new THREE.Vector3();
    for (let n = 0; !B.done; n++) {
      for (let q = 0; q < 4; q++) v.open[q] = want[q] > v.open[q] ? Math.min(1, v.open[q] + dt / 0.3) : Math.max(0, v.open[q] - dt / 0.26); v.state(0.1, 0, 0, 0, 0); const riding = out ? B.t < B.dur * 0.5 : true; B.step(dt, rig); if (riding || !out) hold(); else for (const o of rig.palms) o.w = 0; if (B.t < B.dur) B.place(body, rig); B.pose(body, rig, !k && (riding || !out)); rig.update(dt); body.updateMatrixWorld(true);
      log.push([B.t, ...PARTS.flatMap((k) => { rig.bone(k, F); return [F.x, F.y, F.z]; }), ...doorway(c, side)]); if (shots.some((s) => s >= n * dt && s < (n + 1) * dt - 1e-9)) pics.push(shoot(seat[0] * 0.5 + side * 0.35, seat[2] + 0.15, view.from, view.dist, view.up, view.w, view.h, Math.max(0.85, S.seat[1] * 0.85)));
    }
    return { log, pics };
  },
  /** A man is taken from behind. */
  async __hold(model: string, shots: number[], view: { w: number; h: number; from: number; dist: number; up: number }) {
    const { def, lib } = await character(g, model), he = new Rig(def, lib); scene.add(he.root); he.root.position.set(0, 0, 0); rig.root.position.set(0.15, 0, -0.85); rig.root.rotation.y = 0.15; rig.steps = T = new Sets(T.s); rig.heading = 0.15; he.heading = 0; const dt = 1 / 60, pics: string[] = []; for (let n = 0; n < 40; n++) { he.update(dt); rig.update(dt); }
    const H = new Hold({ root: rig.root, rig }, { root: he.root, rig: he }); for (let n = 0; !H.done; n++) { H.guard(dt); he.update(dt); he.root.updateMatrixWorld(true); H.man(dt); rig.update(dt); rig.root.updateMatrixWorld(true); if (shots.some((s) => s >= n * dt && s < (n + 1) * dt - 1e-9)) pics.push(shoot(0, -0.45, view.from, view.dist, view.up, view.w, view.h, 0.8)); } H.end(); scene.remove(he.root); he.dispose(); return pics;
  },
  /** A car straight from the side, so that its edges can be read: 160 dots a metre, the ground at the lower edge, z 0 in the middle. */
  async __side(look: Look, w: number, h: number) {
    if (!ms) { ms = new Models(g); await ms.init(); } if (car) scene.remove(car.root); await ms.load(look); /* rarer cars come later in the game */ const M = ms.get(look), v = (car = new Visual(M, ms)); scene.add(v.root); v.setLod(0, 1); v.paint(M.spec.colors[0] ?? 0xffffff); v.wheels(0); rig.root.visible = false; const c = new THREE.OrthographicCamera(-w / 320, w / 320, h / 160, 0, 0.1, 50); c.position.set(20, 0, 0); c.lookAt(0, 0, 0);
    sun.position.set(8, 6, 3); sun.target.position.set(0, 0, 0); r.setSize(w, h); r.render(scene, c); rig.root.visible = true; return r.domElement.toDataURL('image/jpeg', 0.9);
  },
  /** Close to one part of him: `mid` is the height looked at. */ __near(a: number, dist: number, up: number, w: number, h: number, mid: number) { return shoot(rig.root.position.x, rig.root.position.z, a, dist, up - mid + 0.85, w, h, mid); },
  __shot(a: number, dist: number, up: number, w: number, h: number) { return shoot(rig.root.position.x, rig.root.position.z, a, dist, up, w, h); },
});
function shoot(x: number, z: number, a: number, dist: number, up: number, w: number, h: number, mid = 0.85) { r.setSize(w, h); cam.aspect = w / h; cam.fov = 30; cam.position.set(x + Math.sin(a) * dist, up + mid - 0.85, z + Math.cos(a) * dist); cam.lookAt(x, mid, z); cam.updateProjectionMatrix(); sun.position.set(x + 4, 7, z + 5); sun.target.position.set(x, 0, z); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.85); }
document.title = 'ready';
