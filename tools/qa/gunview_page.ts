// His arms and the AK in his own eyes without the game: the real engine, light and shots in a small yard. The clock moves only when asked.
import * as THREE from 'three';
import { Fx } from '../../src/combat/fx';
import { GUNS } from '../../src/combat/guns';
import { AK } from '../../src/combat/view/ak';
import { Arms } from '../../src/combat/view/arms';
import { KAKA } from '../../src/combat/view/kaka';
import { link, VIEW } from '../../src/combat/view/link';
import { Assets } from '../../src/core/assets';
import { Engine } from '../../src/core/engine';
import { Physics } from '../../src/core/physics';
import type { Game } from '../../src/core/types';
import { light } from '../../src/world/air';

const E = new Engine(document.getElementById('c') as HTMLCanvasElement, { quality: 'high' } as never), P = new Physics(), assets = new Assets(); await P.init(); E.dynamic = false;
const scene = E.scene, cam = E.camera, g = { engine: E, scene, camera: cam, physics: P, assets, player: { position: new THREE.Vector3() }, world: { heightAt: () => 0, surfaceAt: () => 'dirt' }, vehicles: { list: [] } } as unknown as Game;
const lay = (m: THREE.MeshStandardMaterial, u: number, v: number) => { const c = m.clone(); for (const k of ['map', 'normalMap', 'roughnessMap'] as const) if (c[k]) { c[k] = c[k]!.clone(); c[k]!.repeat.set(u, v); } return c; };
const [dirt, plaster] = await Promise.all(['dry_dirt', 'mud_plaster'].map((n) => assets.pbr(n)));
const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); P.staticBox(x, y, z, w / 2, h / 2, d / 2); return o; };
box(0, -0.5, 0, 90, 1, 90, lay(dirt, 30, 30)).castShadow = false; box(-6, 1.6, 12, 8, 3.2, 0.4, lay(plaster, 4, 1.6)); box(7, 1.6, 16, 9, 3.2, 0.4, lay(plaster, 4, 1.6)); box(2.6, 1.6, 2.4, 0.4, 3.2, 5, lay(plaster, 2.4, 1.6)); box(-3, 0.6, 7, 1.8, 1.2, 0.5, lay(plaster, 1, 0.6)); box(0.2, 0.9, 20, 0.5, 1.8, 0.35, new THREE.MeshStandardMaterial({ color: 0x3c3a30, roughness: 0.9 }));
const wall = box(0, 1.6, -30, 4, 3.2, 0.4, lay(plaster, 2, 1.6)); P.world.step();
const lamps = [[-4, 3.4, 9], [6, 3.6, 13]].map(([x, y, z]) => { const l = new THREE.PointLight(0xffc68a, 0, 16, 1.7); l.position.set(x, y, z); scene.add(l); const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd8a0 })); b.position.copy(l.position); scene.add(b); return { l, b }; });
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffc68a, 0, 13, 1.7); l.position.set(0, -500, 0); scene.add(l); }
const fx = new Fx(g); for (const m of await fx.warm()) scene.add(m);
const view = new URLSearchParams(location.search).get('gun') === 'kaka' ? KAKA : AK, model = (await assets.model(view.model))!, arms = new Arms(g, model as never, (await assets.model('arms/jan.glb')) as never, view); scene.add(arms.o); E.placed.push(() => arms.send()); E.adopt(scene);
const pm = new THREE.PMREMGenerator(E.renderer), sky = (top: number[], mid: number[], low: number[]) => { const q = new THREE.Scene(), o = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: top }, b: { value: mid }, c: { value: low } }, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c; varying vec3 v; void main(){ float y=normalize(v).y; gl_FragColor=vec4(y>0.?mix(b,a,pow(y,.5)):c,1.); }' })); q.add(o); return { env: pm.fromScene(q).texture, o }; };
const DAY = sky([0.3, 0.62, 1.5], [1.5, 1.75, 2.0], [0.75, 0.6, 0.42]), NIGHT = sky([0.006, 0.009, 0.02], [0.016, 0.02, 0.032], [0.006, 0.006, 0.007]);
for (const d of [DAY.o, NIGHT.o]) { d.scale.setScalar(200); d.renderOrder = 1; (d.material as THREE.Material).depthWrite = false; d.frustumCulled = false; scene.add(d); }
let clock = 0, yaw = 0, pitch = 0; const eye = new THREE.Vector3(0, 1.62, 0);
const set = (night: boolean) => { const U = E.uniforms, sun = night ? new THREE.Vector3(0.4, 0.6, -0.5) : new THREE.Vector3(-0.45, 0.72, -0.35), c = night ? new THREE.Color(0.55, 0.68, 1) : new THREE.Color(1, 0.93, 0.8), I = night ? 0.12 : 7.2; sun.normalize(); U.gLightDir.value.copy(sun); U.gSunDir.value.copy(sun).setY(night ? -0.6 : sun.y); U.gNight.value = +night; U.gDay.value = +!night; E.setSun(sun, c, I); E.exposure = night ? 1.6 : 0.95; scene.environment = night ? NIGHT.env : DAY.env; DAY.o.visible = !night; NIGHT.o.visible = night; for (const { l, b } of lamps) { l.intensity = night ? 16 : 0; b.visible = night; } light.sun.value.copy(c).multiplyScalar(I); light.amb.value.setRGB(0.43, 0.5, 0.81).multiplyScalar(night ? 0.02 : 1); (scene.fog as THREE.FogExp2).color.setRGB(...(night ? [0.01, 0.012, 0.02] : [0.6, 0.72, 0.9]) as [number, number, number]); };
/** One step of the clock: the camera stands, then the arms hang on it. */
const step = (dt: number) => { clock += dt; fx.update(dt); arms.step(dt); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(eye.x + Math.sin(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch), eye.z + Math.cos(yaw) * Math.cos(pitch)); hang(); if (shown) fx.hold(arms.mark('muzzle', m0), arms.dir(d0)); E.uniforms.gTime.value = clock; };
let shown = true; const hang = () => arms.hang(shown);
const m0 = new THREE.Vector3(), d0 = new THREE.Vector3();
const shoot = (n = 0) => { const q = view === KAKA ? GUNS.enfield : GUNS.ak; hang(); arms.mark('muzzle', m0); arms.dir(d0); fx.eye = { k: arms.k }; fx.flash(m0, d0, q, true); fx.eye = null; arms.play('shot', 0.03); arms.shot(n); };
Object.assign(window, { THREE, E, fx, arms, link, scene, VIEWS: VIEW, __set: set, __step: step, __shoot: shoot, __wall: (d: number) => { wall.position.z = d < 0 ? -30 : d + 0.2; }, __look: (y: number, p: number) => { yaw = y; pitch = p; }, __eye: eye, __show: (on: boolean) => { shown = on; },
  __draw: async (fov = 60, n = 1) => { cam.fov = fov; cam.near = 0.05; cam.updateProjectionMatrix(); hang(); E.focus.near = 0; for (let i = 0; i < n; i++) E.render(0.001); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; E.render(0); c.getContext('2d')!.drawImage(E.canvas, 0, 0, c.width, c.height); return c; } });
set(true); step(1 / 60); document.title = 'ready';
