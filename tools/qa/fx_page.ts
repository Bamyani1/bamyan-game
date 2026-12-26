// Shots and bursts without the town: the real engine, physics and bodies on a yard with a wall of every stuff. Loads in seconds; the clock moves only when asked, so every moment can be looked at.
import * as THREE from 'three';
import { Fx } from '../../src/combat/fx';
import { GUNS } from '../../src/combat/guns';
import type { GunId, Landed, Stuff } from '../../src/combat/types';
import { Assets } from '../../src/core/assets';
import { Engine } from '../../src/core/engine';
import { Physics, SOLID } from '../../src/core/physics';
import type { Game, Vehicle } from '../../src/core/types';
import { light } from '../../src/world/air';

const quality = (new URLSearchParams(location.search).get('q') ?? 'low') as 'low' | 'high', E = new Engine(document.getElementById('c') as HTMLCanvasElement, { quality } as never), P = new Physics(), assets = new Assets(); await P.init(); E.dynamic = false;
/* these read the light code when they load: only after the engine has put its own in */ const { Rig, character, dyed } = await import('../../src/actors/rig'), { aim0, hold } = await import('../../src/game/sangar/hold');
const scene = E.scene, cam = E.camera, player = { position: new THREE.Vector3() }, g = { engine: E, scene, camera: cam, physics: P, assets, player, world: { heightAt: () => 0, surfaceAt: () => 'dirt' }, vehicles: { list: [] } } as unknown as Game;
const lay = (m: THREE.MeshStandardMaterial, u: number, v: number) => { const c = m.clone(); for (const k of ['map', 'normalMap', 'roughnessMap'] as const) if (c[k]) { c[k] = c[k]!.clone(); c[k]!.repeat.set(u, v); } return c; };
const [dirt, plaster, stone, planks, brick] = await Promise.all(['dry_dirt', 'mud_plaster', 'cliff_rock_b', 'wood_planks', 'mudbrick'].map((n) => assets.pbr(n)));
const made = new Map<number, Stuff>(), box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material, s: Stuff) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); const c = P.staticBox(x, y, z, w / 2, h / 2, d / 2); made.set(c.handle, s); return o; };
box(0, -0.5, 0, 90, 1, 90, lay(dirt, 30, 30), 'earth').castShadow = false; box(-3.2, 1.5, 9, 6, 3, 0.4, lay(plaster, 3, 1.5), 'mudbrick'); box(2.2, 1.2, 9, 2.6, 2.4, 0.3, lay(brick, 1.3, 1.2), 'mudbrick'); box(4.6, 1, 9, 2, 2, 0.5, lay(stone, 0.7, 0.7), 'stone'); box(-1.4, 1.05, 8.77, 1.1, 2.1, 0.06, lay(planks, 1, 1), 'wood');
box(6.4, 1, 9, 1.4, 1.6, 0.05, new THREE.MeshStandardMaterial({ color: 0x35506a, roughness: 0.45, metalness: 0.3 }), 'metal'); box(8, 1.2, 9, 1.4, 1.4, 0.02, new THREE.MeshStandardMaterial({ color: 0x20282c, roughness: 0.06, metalness: 0.1 }), 'glass'); box(-14, 2.2, 20, 12, 4.4, 8, lay(plaster, 6, 2), 'mudbrick'); box(12, 2, 24, 9, 4, 7, lay(plaster, 5, 2), 'mudbrick');
/* narrow things, edges and a corner, away from the rest */ const mud = lay(plaster, 1, 1), sack = lay(dirt, 1, 0.5);
box(20, 1.5, 4, 0.1, 3, 0.1, lay(planks, 0.1, 2), 'wood'); box(26, 1.5, 4, 0.5, 3, 0.5, mud, 'mudbrick'); box(32, 0.3, 4, 3, 0.6, 3, mud, 'mudbrick'); box(38, 0.075, 5, 4, 0.15, 2, lay(stone, 2, 1), 'stone'); for (const [x, y] of [[37, 0.32], [37.65, 0.32], [37.3, 0.66]]) box(x, y, 4.6, 0.62, 0.34, 0.4, sack, 'earth');
box(20, 1.5, -10, 0.3, 3, 8, mud, 'mudbrick'); box(24, 1.5, -6, 8, 3, 0.3, mud, 'mudbrick'); box(24, 0.075, -6.6, 8, 0.15, 0.9, lay(stone, 4, 0.5), 'stone'); for (const [x, y] of [[20.8, 0.17], [21.45, 0.17], [21.1, 0.51]]) box(x, y, -9, 0.62, 0.34, 0.4, sack, 'earth');
const side = box(0, 1.5, 60, 0.3, 3, 9, lay(plaster, 3, 1), 'mudbrick'), sideBox = P.world.colliders.getAll().at(-1)!;
box(-2.6, 0, 4.6, 2.6, 0.04, 2.6, new THREE.MeshStandardMaterial({ color: 0x2c3a34, roughness: 0.07 }), 'water'); P.world.step(); /* rays find nothing before the first step */ const car = new THREE.Mesh(new THREE.SphereGeometry(0.7, 48, 32).scale(1, 0.75, 2.1), new THREE.MeshStandardMaterial({ color: 0x8a8d88, roughness: 0.35, metalness: 0.2 })); car.position.set(-7.6, 0.8, 7); car.castShadow = true; scene.add(car); const truck = { root: car, speed: 0 } as unknown as Vehicle;
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffc68a, 0, 13, 1.7); l.position.set(0, -500, 0); scene.add(l); }
const lamp = new THREE.PointLight(0xffc68a, 0, 14, 1.7); lamp.position.set(-4.5, 2.7, 8.2); scene.add(lamp);
const { def, lib } = await character(g, 'hero'), rig = new Rig(def, lib); rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); const guns = (await assets.model('guns/guns.glb'))!.scene, held = new THREE.Group(); rig.root.add(held); const s = aim0(); s.k = 1; let gun: GunId = 'ak', o3: THREE.Object3D | null = null;
const FILE: Partial<Record<GunId, string>> = { ak: 'auto', enfield: 'rifle', svd: 'long', pkm: 'machine', double: 'shotgun', makarov: 'pistol', dshk: 'heavy' };
const take = (id: GunId) => { gun = id; o3?.removeFromParent(); o3 = (guns.getObjectByName(FILE[id] ?? 'auto') as THREE.Object3D).clone(true); o3.position.set(0, 0, 0); o3.rotation.set(0, 0, 0); held.add(o3); }; take('ak'); const find = (k: string, out: THREE.Vector3) => { let q: THREE.Object3D | undefined; o3!.traverse((n) => { if (n.userData.name === k) q ??= n; }); scene.updateMatrixWorld(true); return q ? q.getWorldPosition(out) : held.localToWorld(out.set(0, 0.06, 0.6)); };
const fx = new Fx(g); for (const m of await fx.warm()) scene.add(m); E.adopt(scene);
const pm = new THREE.PMREMGenerator(E.renderer), sky = (top: number[], mid: number[], low: number[]) => { const q = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: top }, b: { value: mid }, c: { value: low } }, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c; varying vec3 v; void main(){ float y=normalize(v).y; gl_FragColor=vec4(y>0.?mix(b,a,pow(y,.5)):c,1.); }' }), o = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m); q.add(o); return { env: pm.fromScene(q).texture, o }; };
const DAY = sky([0.3, 0.62, 1.5], [1.5, 1.75, 2.0], [0.75, 0.6, 0.42]), NIGHT = sky([0.006, 0.009, 0.02], [0.016, 0.02, 0.032], [0.006, 0.006, 0.007]); const dome = [DAY.o, NIGHT.o]; for (const d of dome) { d.scale.setScalar(200); d.renderOrder = -1; (d.material as THREE.Material).depthWrite = false; d.frustumCulled = false; d.name = 'dome'; scene.add(d); }
let clock = 0, dark = false; const dir = new THREE.Vector3(), from = new THREE.Vector3(), at = new THREE.Vector3(), a = new THREE.Vector3();
const set = (night: boolean) => { dark = night; const U = E.uniforms, sun = night ? new THREE.Vector3(0.4, 0.6, -0.5) : new THREE.Vector3(-0.55, 0.62, -0.5), c = night ? new THREE.Color(0.55, 0.68, 1) : new THREE.Color(1, 0.93, 0.8), I = night ? 0.5 : 7.2; sun.normalize(); U.gLightDir.value.copy(sun); U.gSunDir.value.copy(sun).setY(night ? -0.6 : sun.y); U.gNight.value = +night; U.gDay.value = +!night; E.setSun(sun, c, I); E.exposure = night ? 1.6 : 0.95; scene.environment = night ? NIGHT.env : DAY.env; dome[0].visible = !night; dome[1].visible = night; lamp.intensity = night ? 14 : 0; light.sun.value.copy(c).multiplyScalar(I); light.amb.value.setRGB(0.43, 0.5, 0.81).multiplyScalar(night ? 0.02 : 1); (scene.fog as THREE.FogExp2).color.setRGB(...(night ? [0.01, 0.012, 0.02] : [0.6, 0.72, 0.9]) as [number, number, number]); };
const pose = (yaw: number, pitch: number) => { rig.root.rotation.y = yaw; s.pitch = pitch; hold(rig, held, s); rig.update(1 / 60); rig.root.updateMatrixWorld(true); };
const step = (dt: number) => { clock += dt; s.kick = Math.max(0, s.kick - dt * 9); pose(rig.root.rotation.y, s.pitch); fx.update(dt); E.uniforms.gTime.value = clock; };
/** One shot from his gun at a point, as the game does it. */
const shoot = (x: number, y: number, z: number, wide = 0) => {
  const q = GUNS[gun], n = q.pellets ?? 1; find('muzzle', from); dir.set(x, y, z).sub(from).normalize(); s.kick = 1; fx.flash(from, dir, q, true); find('eject', a); fx.shell(a, new THREE.Vector3(-2.4, 1.5, 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.root.rotation.y), q.kind);
  for (let i = 0; i < n; i++) { const d = dir.clone(); if (n > 1 || wide) d.x += (Math.random() - 0.5) * (wide || 0.06), (d.y += (Math.random() - 0.5) * (wide || 0.06)); d.normalize(); hit(from, d, n > 1 ? 1 : q.kick.push, q.speed); }
};
const hit = (o: THREE.Vector3, d: THREE.Vector3, power: number, speed = 0, stuff?: Stuff) => { const h = P.raycast(o, d, 300, SOLID); at.copy(h ? h.point : o.clone().addScaledVector(d, 300)); if (speed) fx.trace(o, at, speed, true); if (h) fx.land({ at, normal: h.normal, stuff: stuff ?? made.get(h.collider.handle) ?? 'earth', dist: h.dist, car: null } as unknown as Landed, d, power); };
Object.assign(window, {
  THREE, E, fx, g, __take: take, __set: set, __pose: pose, __step: step, __shoot: shoot, __burst: (x: number, y: number, z: number, r: number) => fx.burst(new THREE.Vector3(x, y, z), r),
  __hit: (x: number, y: number, z: number, power = 1, stuff?: Stuff, eye = [0, 1.5, 0]) => { from.fromArray(eye); hit(from, new THREE.Vector3(x, y, z).sub(from).normalize(), power, 0, stuff); },
  __car: (y: number, z: number) => { const o = new THREE.Vector3(-3, y, z), d = new THREE.Vector3(-1, 0, 0); fx.land({ at: new THREE.Vector3(-6.7, y, z), normal: new THREE.Vector3(1, 0, 0), stuff: 'metal', dist: 3, car: truck } as unknown as Landed, d, 1); void o; }, __drive: (x: number, z: number, yaw: number) => { car.position.x = x; car.position.z = z; car.rotation.y = yaw; (truck as { speed: number }).speed = 5; },
  /** The eye behind the sights. */ __eye: (back: number, up: number) => { find('muzzle', from); dir.set(-2.6, 1.45, 9).sub(from).normalize(); const e = from.clone().addScaledVector(dir, -back); return [e.x, e.y + up, e.z, e.x + dir.x * 9, e.y + up + dir.y * 9, e.z + dir.z * 9, 40]; },
  /** A wall d metres to his right, 0: none. */ __beside: (d: number) => { const z = d ? 1.5 : 60; side.position.set(-d - 0.15, 1.5, z); side.updateMatrixWorld(true); sideBox.setTranslation({ x: -d - 0.15, y: 1.5, z }); P.world.step(); },
  /** One shot out of his own eyes. */ __own: () => { (fx as { eye: unknown }).eye = { k: 0 }; shoot(-0.2, 1.45, 30); fx.eye = null; },
  /** How bright a part of the last picture is, 0 to 255: the middle and the brightest hundredth. */
  __bright: async (url: string, box: number[]) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0); const d = x.getImageData(box[0] * im.width, box[1] * im.height, box[2] * im.width, box[3] * im.height).data, l: number[] = []; for (let i = 0; i < d.length; i += 4) l.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); l.sort((p, q) => p - q); return [0.5, 0.99].map((k) => Math.round(l[Math.floor(l.length * k)])); },
  /** 200 cases in the corner with the kerb and the bags: how many hang, how many lie inside something. */
  __cases: (n = 200) => {
    cam.position.set(22, 1.6, -9); const q = fx as unknown as { p: Float32Array; live: Uint16Array; n: number }, V3 = THREE.Vector3, down = new V3(0, -1, 0), bad: number[][] = []; let hang = 0, inside = 0, seen = 0, lost = 0;
    for (let k = 0; k < n; k++) {
      const yaw = Math.random() * 6.283, from = new V3(20.35 + Math.random() * 3.5, 0.5 + Math.random() * 1.1, -10 + Math.random() * 3.6), v = new V3(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(k % 2 ? 4.4 + Math.random() : 2.4).setY(1.2); if (from.z < -8.6 && from.y < 0.8) from.y = 1.2;
      const before = q.n; fx.shell(from, v, 'rifle'); if (q.n === before) { lost++; continue; } const o = q.live[q.n - 1] * 40; for (let i = 0; i < 300; i++) fx.update(1 / 60);
      const a = new V3(q.p[o], q.p[o + 1], q.p[o + 2]); seen++; const up = P.raycast(a.clone().setY(a.y + 0.02), down, 9), gap = up ? up.dist - 0.02 : 9; if (up && up.dist < 0.001) { inside++; bad.push([1, a.x, a.y, a.z]); } else if (gap > 0.05) { hang++; bad.push([2, a.x, a.y, a.z, gap]); }
    }
    return { seen, lost, hang, inside, bad: bad.slice(0, 5).map((b) => b.map((x) => +x.toFixed(2))) };
  },
  /** Wind, the figure on or off. */ __hero: (on: boolean) => { rig.root.visible = on; },
  /** A picture from c[0..2] to c[3..5] with this angle of view. */
  __pic: (c: number[], w: number, h: number) => { Object.defineProperty(window, 'innerWidth', { value: w, configurable: true }); Object.defineProperty(window, 'innerHeight', { value: h, configurable: true }); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]); cam.fov = c[6] ?? 55; E.resize(); player.position.copy(rig.root.position); fx.update(0); E.render(0); return E.canvas.toDataURL('image/jpeg', 0.92); }, __dark: () => dark,
}); set(false); for (let i = 0; i < 90; i++) step(1 / 60); document.title = 'ready';
