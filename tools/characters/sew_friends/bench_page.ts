// People of the game on a plain ground in the light of a morning: any look, any clip at any second. Black shapes before a night sky, or everything below the top layer in magenta.
import * as THREE from 'three';
import { Assets } from '../../../src/core/assets';
import { shadePass } from '../../../src/core/shade';
import type { Game } from '../../../src/core/types';
import { FIRST, colours, outfit } from '../../../src/actors/outfits';
import { CAST, type Look, type Who } from '../../../src/actors/cast';
import { FOLK, type Folk } from '../../../src/actors/people';
import { apparel } from '../../../src/actors/person';
import { Rig, character, coats } from '../../../src/actors/rig';
import { Steps, steps } from '../../../src/actors/steps';
import { wool } from '../../../src/actors/winter';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
// Marks of the points (__marks): 1 cloth, 2 cloth that lies under other cloth, 3 anything else. Magenta is 2, and the inside of 1. Without marks nothing changes.
THREE.ShaderChunk.fog_pars_vertex += '\nattribute float aMark; varying float vMark;';
THREE.ShaderChunk.fog_vertex += '\nvMark = aMark;';
THREE.ShaderChunk.fog_pars_fragment += '\nvarying float vMark;';
THREE.ShaderChunk.dithering_fragment +=
  '\nif ( vMark > 0.5 ) gl_FragColor = vMark > 1.98 && vMark < 2.02 || vMark < 1.02 && ! gl_FrontFacing ? vec4( 1., 0., 1., 1. ) : vec4( vec3( 0.25 + 0.3 * gl_FragColor.g ), 1. );';
// Tone as Grade in core/engine.ts
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.2 * mix( .74, 1., smoothstep( .0, .12, l ) ) ); c = pow( clamp( c, 0., 1. ), vec3( .4545 ) ); c = mix( c, c * c * ( 3. - 2. * c ), .52 ); c = pow( c, vec3( 2.2 ) ); return mix( c * vec3( .99, .99, 1.015 ), c * vec3( 1.035, 1., .955 ), smoothstep( .1, .75, l ) ); }`,
);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 0.93;
shadePass(renderer);
document.body.append(renderer.domElement);
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200),
  sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1),
  sun = new THREE.DirectionalLight(0xffffff, 7.2),
  day = new THREE.Color(0x9fb4c6);
sky.color.setRGB(1.1, 0.86, 0.62);
sky.groundColor.setRGB(1.6, 1.25, 0.9);
sun.color.setRGB(1, 0.95, 0.85);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.01;
scene.add(sun, sun.target, sky);
{
  const s = new THREE.Scene();
  const fragmentShader =
    'varying vec3 d; void main() { float y = normalize( d ).y; gl_FragColor = vec4( y < 0. ? vec3( .52, .40, .28 ) : mix( vec3( .62, .66, .68 ), vec3( .20, .32, .50 ), sqrt( y ) ), 1. ); }';
  const vertexShader = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }';
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader, fragmentShader })));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(s, 0, 0.1, 100).texture;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8566, roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);
const g = { scene, camera, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;

/** `who`: hero, a name of cast.ts or people.ts, or a look written out. */
interface One {
  who: string | Look;
  clip?: string;
  /** seconds into the clip, or walked */ t?: number;
  /** walks or runs at so many metres a second */ v?: number;
  yaw?: number;
  /** the clip that he comes from: `t` is then the time since the change, which takes 0.6 s */ before?: string;
  /** on his belly with the steps of the game, at `v` metres a second */ crawl?: boolean;
  /** the shape for far away */ far?: boolean;
  /** in the cold months: the jacket that the game sews over the shirt */ cold?: boolean;
  /** turns on the spot, radians a second */ turn?: number;
}
interface View {
  /** 0 is from the front */ from: number;
  dist: number;
  up: number;
  look: number;
  x?: number;
  fov?: number;
  w: number;
  h: number;
  /** counts what is drawn in magenta: a lower layer, or the inside of the cloth, see __marks */ count?: boolean;
  /** black shapes before a night sky */ black?: boolean;
}
let rigs: Rig[] = [];
const parts = () =>
  rigs.flatMap((r) => {
    const l: THREE.SkinnedMesh[] = [];
    r.root.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && o.visible && l.push(o as THREE.SkinnedMesh));
    return l;
  });
const nameOf = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material[0] : m.material).name;
Object.assign(window, {
  async __line(list: One[], { gap = 0.9 }: { gap?: number }) {
    for (const r of rigs) {
      scene.remove(r.root);
      r.dispose();
    }
    rigs = [];
    for (const [i, o] of list.entries()) {
      const being = typeof o.who === 'string' ? (CAST[o.who as Who] ?? FOLK[o.who as Folk]) : undefined,
        look = typeof o.who === 'string' ? being?.is : o.who,
        hero = o.who === 'hero',
        { def, lib } = hero ? { def: await outfit(g, FIRST), lib: (await character(g, 'hero')).lib } : await character(g, look!.m);
      if (o.cold) await coats(def, false);
      const rig = new Rig(def, lib);
      if (hero) rig.setMaterial(colours(FIRST));
      else if (being?.look !== 0) {
        apparel(rig, JSON.stringify(o.who), look!);
        if (look!.build) rig.root.scale.set(look!.build[1], look!.build[0], look!.build[1]);
      }
      if (o.cold) rig.warm(wool(3), false);
      rig.root.position.x = (i - (list.length - 1) / 2) * gap;
      rig.root.rotation.y = rig.heading = o.yaw ?? 0;
      if (o.crawl) {
        rig.steps = new Steps((await steps(g))!);
        rig.steps.crawl(true);
        rig.foresee = (A) =>
          Steps.times.forEach((t, k) => {
            A[k * 3] = rig.root.position.x + Math.sin(rig.heading!) * (o.v ?? 0) * t;
            A[k * 3 + 1] = rig.root.position.z + Math.cos(rig.heading!) * (o.v ?? 0) * t;
            A[k * 3 + 2] = rig.heading!;
          });
        rig.stepping = true;
        rig.ikOn = 0;
      }
      if (o.far) rig.setLod(1);
      const step = () => {
        rig.speed = o.v ?? 0;
        rig.root.rotation.y = rig.heading += (o.turn ?? 0) / 30;
        if (o.crawl) rig.root.position.add(new THREE.Vector3(Math.sin(rig.heading), 0, Math.cos(rig.heading)).multiplyScalar((o.v ?? 0) / 30));
        rig.update(1 / 30);
        rig.root.updateMatrixWorld(true);
      };
      if (o.before) {
        void rig.play(o.before, { loop: true, fade: 0.01 });
        for (let k = 0; k < 20; k++) step();
      }
      if (o.clip) void rig.play(o.clip, { loop: true, fade: o.before ? 0.6 : 0.01 });
      scene.add(rig.root);
      rigs.push(rig);
      const n = Math.round((o.t ?? 1.667) * 30);
      for (let k = 0; k < n; k++) step();
    }
  },
  /** goes on for so many seconds; where hips and head are */
  __go(t: number, names: Parameters<Rig['bone']>[0][] = ['Pelvis', 'Head', 'R_Hand', 'L_Hand', 'R_Foot', 'L_Foot']) {
    const v = new THREE.Vector3();
    return rigs.map((r) => {
      for (let k = 0; k < Math.round(t * 30); k++) {
        if (r.stepping) r.root.position.add(new THREE.Vector3(Math.sin(r.heading!), 0, Math.cos(r.heading!)).multiplyScalar(r.speed / 30));
        r.update(1 / 30);
        r.root.updateMatrixWorld(true);
      }
      return names.map((n) =>
        r
          .bone(n, v)
          .toArray()
          .map((x) => +x.toFixed(3)),
      );
    });
  },
  /** holds the pose of the crawl, while the cloth goes on moving */
  __hold() {
    for (const r of rigs) {
      r.speed = 0;
      r.steps!.update = () => {};
    }
  },
  /** ends the crawl: up to sitting in `fade` seconds */
  __sit(fade: number) {
    for (const r of rigs) {
      r.speed = 0;
      r.stepping = false;
      void r.play('sit_ground', { loop: true, fade });
    }
  },
  /** marks of the points by the name of their material, from marks.py */
  __marks(marks: Record<string, number[]>) {
    for (const m of parts()) {
      const n = m.geometry.attributes.position.count,
        of = marks[nameOf(m)] ?? new Array(n).fill(3);
      if (of.length !== n) throw new Error(`${nameOf(m)}: ${of.length} marks for ${n} points`);
      m.geometry.setAttribute('aMark', new THREE.BufferAttribute(Float32Array.from(of), 1));
    }
  },
  __dump() {
    const list = (a?: THREE.BufferAttribute) =>
      a ? Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent((i / a.itemSize) | 0, i % a.itemSize)) : [];
    return JSON.stringify(
      parts().map((m) => {
        const a = m.geometry.attributes as Record<string, THREE.BufferAttribute>;
        return {
          n: nameOf(m),
          pos: list(a.position),
          nor: list(a.normal),
          uv: list(a.uv),
          bd: list(a.aBd),
          si: list(a.skinIndex),
          sw: list(a.skinWeight),
          ix: Array.from(m.geometry.index!.array),
          bm: Array.from(m.skeleton.boneMatrices ?? []),
          inv: m.skeleton.boneInverses?.flatMap((q) => q.toArray()),
          bind: m.bindMatrix.toArray(),
          binv: m.bindMatrixInverse.toArray(),
          world: m.matrixWorld.toArray(),
        };
      }),
    );
  },
  __see(v: View) {
    const x = v.x ?? 0;
    renderer.setSize(v.w, v.h);
    camera.aspect = v.w / v.h;
    camera.fov = v.fov ?? 30;
    camera.position.set(x + Math.sin(v.from) * v.dist, v.up, Math.cos(v.from) * v.dist);
    camera.lookAt(x, v.look, 0);
    camera.updateProjectionMatrix();
    sun.position.set(6, 7, 4.2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, v.from);
    sun.position.x += x;
    sun.target.position.set(x, 0.9, 0);
    Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2, bottom: -2, near: 0.1, far: 40 });
    sun.shadow.camera.updateProjectionMatrix();
    const dark = !!v.black,
      env = scene.environment;
    sun.visible = sky.visible = ground.visible = !dark;
    if (v.count) ground.visible = false;
    if (dark) scene.environment = null;
    scene.background = dark ? new THREE.Color(0x2a3446) : day;
    scene.traverse((o) => (o as THREE.Light).isLight && o !== sun && o !== sky && (o.visible = !dark));
    renderer.render(scene, camera);
    scene.environment = env;
    let count = 0;
    if (v.count) {
      const gl = renderer.getContext(),
        px = new Uint8Array(v.w * v.h * 4);
      gl.readPixels(0, 0, v.w, v.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const hit = (i: number) => (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200 ? 1 : 0),
        row = v.w * 4;
      // lone points along a seam are not a hole: a point counts with six of its eight neighbours
      for (let i = row + 4; i < px.length - row - 4; i += 4)
        if (hit(i) && hit(i - 4) + hit(i + 4) + hit(i - row - 4) + hit(i - row) + hit(i - row + 4) + hit(i + row - 4) + hit(i + row) + hit(i + row + 4) > 5)
          count++;
    }
    return { url: renderer.domElement.toDataURL('image/jpeg', 0.93), count };
  },
});
document.title = 'ready';
