// The people of the story side by side on a plain ground, without the game: a line-up in seconds, in the light of a morning in the game.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { Rig, character } from '../../src/actors/rig';
import { scarfUp } from '../../src/actors/jan';
import { CAST, type Look, type Who } from '../../src/actors/cast';
import { apparel, variant } from '../../src/actors/person';
import { ARMY, FOLK, type Being, type Folk, type Rank } from '../../src/actors/people';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.2 * mix( .74, 1., smoothstep( .0, .12, l ) ) ); c = pow( clamp( c, 0., 1. ), vec3( .4545 ) ); c = mix( c, c * c * ( 3. - 2. * c ), .52 ); c = pow( c, vec3( 2.2 ) ); return mix( c * vec3( .99, .99, 1.015 ), c * vec3( 1.035, 1., .955 ), smoothstep( .1, .75, l ) ); }`); // as Grade in core/engine.ts
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 0.93; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 7.2);
hemi.color.setRGB(1.1, 0.86, 0.62); hemi.groundColor.setRGB(1.6, 1.25, 0.9); sun.color.setRGB(1, 0.95, 0.85); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 4, bottom: -4, near: 0.1, far: 40 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, hemi);
{ const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec3 d; void main() { float y = normalize( d ).y; gl_FragColor = vec4( y < 0. ? vec3( .52, .40, .28 ) : mix( vec3( .62, .66, .68 ), vec3( .20, .32, .50 ), sqrt( y ) ), 1. ); }' }))); scene.environment = new THREE.PMREMGenerator(r).fromScene(s, 0, 0.1, 100).texture; scene.background = new THREE.Color(0x9fb4c6); }
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8566, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
/** How one stands in the line: a name of the cast or of people.ts, a rank as `soldier:3`, `model#look` of the street, or a look written out; `clip` instead of standing, `yaw` away from the camera. */
const named = (o: string) => (CAST[o as Who] ?? FOLK[o as Folk] ?? ARMY[o.split(':')[0] as Rank]?.[+o.split(':')[1]]) as Being | undefined;
type One = string | (Look & { clip?: string; yaw?: number });
let rigs: Rig[] = [];
Object.assign(window, {
  THREE, __rigs: () => rigs, __scarf: (on: boolean) => rigs.map((o) => scarfUp(o.full, on)),
  async __line(list: One[], gap = 0.85) {
    for (const o of rigs) { scene.remove(o.root); o.dispose(); } rigs = [];
    for (const [i, o] of list.entries()) {
      const role = typeof o === 'string' ? named(o) : undefined, who = typeof o === 'string' ? role?.is ?? (o.includes('#') ? variant(o.split('#')[0], +o.split('#')[1]) : undefined) : o, key = typeof o === 'string' ? o : JSON.stringify(o), { def, lib } = await character(g, who?.m ?? (o as string));
      const rig = new Rig(def, lib), how = role?.how; if (how) { rig.idle = how.idle ?? 'idle'; rig.stoop = how.stoop ?? 0; } if (who && role?.look !== 0) { apparel(rig, key, who); if (who.build) rig.root.scale.set(who.build[1], who.build[0], who.build[1]); } rig.root.position.x = (i - (list.length - 1) / 2) * gap; rig.root.rotation.y = rig.heading = (typeof o === 'object' && o.yaw) || 0; rig.phase = i * 0.37;
      const clip = typeof o === 'object' ? o.clip : undefined; if (clip) void rig.play(clip, { loop: true, fade: 0.01 }); scene.add(rig.root); rigs.push(rig);
    }
    for (let n = 0; n < 50; n++) for (const o of rigs) { o.update(1 / 30); o.root.updateMatrixWorld(true); } return rigs.length;
  },
  /** A picture from `a` radians round the point x, `mid` high: 0 is from the front. */
  __see(x: number, a: number, dist: number, up: number, w: number, h: number, mid = 0.85) { r.setSize(w, h); cam.aspect = w / h; cam.position.set(x + Math.sin(a) * dist, up, Math.cos(a) * dist); cam.lookAt(x, mid, 0); cam.updateProjectionMatrix(); sun.position.set(x + 4, 7, 5); sun.target.position.set(x, 0, 0); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.9); },
});
document.title = 'ready';
