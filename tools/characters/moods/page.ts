// Feelings on the heads of the story, without the game. By hand: choose a feeling and how strong; O takes it away and shows the everyday face from the same place. For scripts: __heads, __feel, __step, __sheet.
import * as THREE from 'three';
import { Assets } from '../../../src/core/assets';
import { shadePass } from '../../../src/core/shade';
import type { Game } from '../../../src/core/types';
import { Rig, character } from '../../../src/actors/rig';
import { CAST, type Who } from '../../../src/actors/cast';
import { FOLK, type Being, type Folk } from '../../../src/actors/people';
import { apparel } from '../../../src/actors/person';
import { MOODS, mood, type Mood } from '../../../src/actors/moods';

let seed = 7;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(17, 1, 0.05, 50),
  sun = new THREE.DirectionalLight(0xfff0dc, 5),
  W = 300,
  H = 340;
r.toneMapping = THREE.AgXToneMapping;
r.shadowMap.enabled = true;
shadePass(r);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -0.4, right: 0.4, top: 0.4, bottom: -0.4, near: 0.1, far: 8 });
sun.shadow.normalBias = 0.004;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xa8b8d0, 0x6a5a48, 1.1));
scene.background = new THREE.Color(0x59606a);
{
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20), new THREE.MeshBasicMaterial({ color: 0x4a525e, side: THREE.BackSide })));
  scene.environment = new THREE.PMREMGenerator(r).fromScene(s).texture;
}
document.body.append(r.domElement);
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
type One = { name: string; rig: Rig };
let all: One[] = [];
const v = new THREE.Vector3(),
  draw = (turn = 0.3, near = 1, up = 0.07) => {
    r.setSize(W * all.length, H);
    r.setScissorTest(true);
    for (const [i, o] of all.entries()) {
      all.forEach((q) => (q.rig.root.visible = q === o));
      o.rig.root.updateMatrixWorld(true);
      o.rig.bone('Head', v);
      v.y += up;
      cam.aspect = W / H;
      cam.zoom = near;
      cam.position.set(v.x + Math.sin(turn) * 1.25, v.y, v.z + Math.cos(turn) * 1.25);
      cam.lookAt(v);
      cam.updateProjectionMatrix();
      sun.position.set(v.x + 2.4, v.y + 1.5, v.z + 2);
      sun.target.position.copy(v);
      sun.target.updateMatrixWorld();
      r.setViewport(i * W, 0, W, H);
      r.setScissor(i * W, 0, W, H);
      r.render(scene, cam);
    }
    return r.domElement;
  },
  step = (s: number) => {
    for (let n = Math.max(1, Math.round(s * 60)); n--;) for (const o of all) o.rig.update(1 / 60);
  };
const api = {
  async __heads(names: string[]) {
    for (const o of all) scene.remove(o.rig.root);
    all = [];
    for (const name of names) {
      const b = (CAST[name as Who] ?? FOLK[name as Folk]) as Being | undefined,
        { def, lib } = await character(g, b?.is?.m ?? name),
        rig = new Rig(def, lib);
      if (b?.is) apparel(rig, name, b.is);
      rig.root.position.x = all.length * 3;
      rig.smile = 0.32;
      scene.add(rig.root);
      all.push({ name, rig });
    }
    step(1);
    draw();
  },
  /** everybody, or one by name */ __feel(what: Mood | null, power = 1, who?: string) {
    for (const o of all) if (!who || o.name === who) mood(o, what ?? 'calm', what ? power : 0);
  },
  __talk(on: number) {
    for (const o of all) o.rig.talk = on;
  },
  __step: step,
  /** rows of pictures: each entry sets something up, runs for so long, and is drawn with its name */ __sheet(
    rows: { name: string; what: Mood | null; at: number; power?: number; talk?: number; turn?: number; near?: number; up?: number; go?: boolean }[],
  ) {
    const c = document.createElement('canvas'),
      x = c.getContext('2d')!;
    c.width = W * all.length;
    c.height = H * rows.length;
    let t = 0;
    rows.forEach((q, i) => {
      if (!q.go) {
        for (const o of all) mood(o, 'calm', 0);
        step(1.2);
        seed = 7;
        api.__talk(q.talk ?? 0);
        api.__feel(q.what, q.power);
        t = 0;
      }
      api.__talk(q.talk ?? 0);
      step(q.at - t);
      t = q.at;
      x.drawImage(draw(q.turn, q.near, q.up), 0, i * H);
      x.font = '16px sans-serif';
      x.fillStyle = '#fff';
      x.fillText(q.name, 6, i * H + 18);
    });
    return c.toDataURL('image/jpeg', 0.92);
  },
};
Object.assign(window, api, { THREE, __all: () => all });
const q = new URLSearchParams(location.search);
if (q.has('hand')) {
  await api.__heads((q.get('hand') || 'hero,latif,kaka,qader').split(','));
  const bar = document.getElementById('bar')!,
    s = document.createElement('select'),
    p = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1, step: 0.05, value: 1 });
  s.append(...Object.keys(MOODS).map((n) => new Option(n)));
  bar.append(s, p);
  let old = false;
  const set = () => api.__feel(old ? null : (s.value as Mood), +p.value);
  s.onchange = p.oninput = set;
  addEventListener('keydown', (e) => e.code === 'KeyO' && ((old = !old), set()));
  const go = () => (step(1 / 60), draw(), requestAnimationFrame(go));
  go();
}
document.title = 'ready';
