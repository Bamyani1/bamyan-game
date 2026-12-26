// Jan alone in the light of a morning in the game, standing or with a gun at his shoulder: in his clothes of today, or in new ones handed over as plain files.
import * as THREE from 'three';
import { Assets } from '../../../src/core/assets';
import { shadePass } from '../../../src/core/shade';
import type { Game } from '../../../src/core/types';
import { FIRST, colours, outfit } from '../../../src/actors/outfits';
import { Rig, character, dress } from '../../../src/actors/rig';
import { Steps, steps } from '../../../src/actors/steps';
import { Held } from '../../../src/combat/arm';
import { GUNS } from '../../../src/combat/guns';
import { gunModel } from '../../../src/combat/models';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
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

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
const sun = new THREE.DirectionalLight(0xffffff, 7.2);
sky.color.setRGB(1.1, 0.86, 0.62);
sky.groundColor.setRGB(1.6, 1.25, 0.9);
sun.color.setRGB(1, 0.95, 0.85);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2, bottom: -2, near: 0.1, far: 40 });
sun.shadow.normalBias = 0.01;
scene.add(sun, sun.target, sky);
{
  const s = new THREE.Scene();
  const fragmentShader = 'varying vec3 d; void main() { float y = normalize( d ).y; gl_FragColor = vec4( y < 0. ? vec3( .52, .40, .28 ) : mix( vec3( .62, .66, .68 ), vec3( .20, .32, .50 ), sqrt( y ) ), 1. ); }';
  const vertexShader = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }';
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader, fragmentShader })));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(s, 0, 0.1, 100).texture;
  scene.background = new THREE.Color(0x9fb4c6);
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8566, roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

const g = { scene, camera, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
let rig: Rig;
const old: [THREE.Mesh, THREE.BufferGeometry][] = [];
const fresh: THREE.Mesh[] = [];

const nameOf = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material[0] : m.material).name;
const skinned = () => {
  const list: THREE.SkinnedMesh[] = [];
  rig.root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) list.push(o as THREE.SkinnedMesh);
  });
  return list;
};

/** What stays of him under new clothes: head, hair, hands and shoes. */
function undress(m: THREE.SkinnedMesh) {
  if (/_(vest|cowl)$|shade/.test(nameOf(m))) m.visible = false;
  if (!/_body$/.test(nameOf(m))) return;
  const kind = m.geometry.attributes.aBd;
  const index = m.geometry.index!;
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (t.every((v) => [1, 2].includes(Math.round(kind.getW(v))))) keep.push(...t);
  }
  const geometry = m.geometry.clone();
  geometry.setIndex(keep);
  old.push([m, m.geometry]);
  m.geometry = geometry;
}

interface Piece {
  file: string;
  colour?: number[];
  map?: string;
  normal?: string;
  rough?: number;
}
async function piece(p: Piece) {
  const read = async (end: string) => (await fetch(`/@fs${p.file}.${end}`)).arrayBuffer();
  const picture = async (file: string | undefined, colour: boolean) => {
    if (!file) return null;
    const t = await new THREE.TextureLoader().loadAsync('/@fs' + file);
    t.flipY = false;
    t.anisotropy = 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(await read('pos'));
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(await read('nor')), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(await read('uv')), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(await read('ix')), 1));
  const kind = new Float32Array((position.length / 3) * 4);
  for (let i = 0; i < position.length / 3; i++) kind.set([position[i * 3], position[i * 3 + 1], position[i * 3 + 2], 0], i * 4);
  geometry.setAttribute('aBd', new THREE.BufferAttribute(kind, 4));
  const material = new THREE.MeshStandardMaterial({ map: await picture(p.map, true), normalMap: await picture(p.normal, false), roughness: p.rough ?? 0.95 });
  if (p.colour) material.color.setRGB(p.colour[0], p.colour[1], p.colour[2]);
  material.name = 'sewn';
  if (p.map) dress(material, { kind: 'cloth', far: false, eye: new THREE.Vector3(0, 1.63, 0.1), sway: 0 }, { dust: 0 });
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  fresh.push(mesh);
}

interface View {
  /** 0 in front of him; the sun turns with the camera, so front and back are lit alike */
  from: number;
  dist: number;
  up: number;
  look: number;
  fov?: number;
  w: number;
  h: number;
  side?: number;
}
Object.assign(window, {
  /** stand, aim, or crouch (aiming). Always the same picture of the same second. */
  async __pose(how: string) {
    rig = new Rig(await outfit(g, FIRST), (await character(g, 'hero')).lib);
    rig.setMaterial(colours(FIRST));
    scene.add(rig.root);
    if (how === 'stand') {
      for (let n = 0; n < 50; n++) rig.update(1 / 30);
    } else {
      rig.steps = new Steps((await steps(g))!);
      const held = new Held(GUNS.ak, await gunModel(g, 'ak'), () => {});
      const chest = new THREE.Vector3();
      rig.root.add(held.o);
      rig.steps.duck(how === 'crouch');
      rig.squat = how === 'crouch' ? 0.13 : 0;
      rig.foresee = (b) => b.fill(0);
      held.stop();
      held.up = true;
      for (let n = 0; n < 60; n++) {
        held.dir.set(0, 0, 1);
        rig.local('Spine2', chest);
        held.eye = null;
        held.pace = 0;
        held.phase = rig.phase;
        held.step(1 / 60);
        held.place(rig, 1 / 60);
        rig.update(1 / 60);
        rig.root.updateMatrixWorld(true);
      }
    }
    rig.root.updateMatrixWorld(true);
  },
  __dump() {
    const list = (a?: THREE.BufferAttribute) => (a ? Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent((i / a.itemSize) | 0, i % a.itemSize)) : []);
    return JSON.stringify(
      skinned().map((m) => {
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
  async __wear(list: Piece[]) {
    skinned().forEach(undress);
    for (const p of list) await piece(p);
  },
  __see(v: View) {
    const x = v.side ?? 0;
    renderer.setSize(v.w, v.h);
    camera.aspect = v.w / v.h;
    camera.fov = v.fov ?? 30;
    camera.position.set(Math.sin(v.from) * v.dist, v.up, Math.cos(v.from) * v.dist);
    camera.lookAt(0, v.look, 0);
    camera.translateX(x);
    camera.updateProjectionMatrix();
    sun.position.set(6, 7, 4.2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, v.from);
    sun.target.position.set(0, 0.9, 0);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/jpeg', 0.93);
  },
});
document.title = 'ready';
