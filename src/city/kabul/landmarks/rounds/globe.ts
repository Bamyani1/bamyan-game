/** The turning globe of Dahan-e Bagh, its posts and chains, the lattice arm and the traffic cameras on top. */
import * as THREE from 'three';
import { G, groups, RAPIER } from '../../../../core/physics';
import { picture } from '../../../../core/picture';
import type { Game } from '../../../../core/types';
import { Bars, Faces, type V } from '../../../steel/bars';
import { GLOBE } from './plan';
const { at, y, r, deck, ball, mid, arm } = GLOBE,
  /** along the arm, up, across it */ to = (u: number, v: number, w = 0): V => [at[0] + arm[0] * u - arm[1] * w, y + v, at[1] + arm[1] * u + arm[0] * w];
export function frame() {
  const q = { id: 'globe frame', bars: new Bars(), faces: new Faces(), far: 700 },
    { bars, faces } = q,
    n = 16,
    /* ribs of the foot */ rib = [[2.3, 0], [2.18, 0.3], [1.95, 0.62], [1.62, 0.95]];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * Math.PI,
      p = rib.map(([e, h]) => to(Math.cos(a) * (e + 0.03), deck + h, Math.sin(a) * (e + 0.03)));
    for (let k = 0; k < 3; k++) bars.bar(p[k], p[k + 1], 0.035, 'dark');
  }
  const post = (i: number, h: number) => to(Math.cos((i / n) * 2 * Math.PI) * (r - 0.25), deck + h, Math.sin((i / n) * 2 * Math.PI) * (r - 0.25));
  for (let i = 0; i < n; i++) {
    bars.bar(post(i, 0), post(i, 1.05), 0.035, 'dark');
    for (const h of [0.95, 0.55]) bars.wire(post(i, h), post(i + 1, h), 0.16, 0.012, 'dark', 5);
  }
  /* the arm: two round pipes with struts, from behind the head down to the platform */
  const top = mid + ball,
    bow = (k: number, e: number, w: number) => {
      const t = 1.37 - (k / 20) * 2.26;
      return to(Math.cos(t) * e, mid + Math.sin(t) * e, w);
    };
  for (let k = 0; k < 20; k++) {
    for (const w of [-0.14, 0.14]) for (const e of [4.72, 5.02]) bars.bar(bow(k, e, w), bow(k + 1, e, w), 0.028, 'dark');
    for (const w of [-0.14, 0.14]) bars.bar(bow(k, k % 2 ? 4.72 : 5.02, w), bow(k + 1, k % 2 ? 5.02 : 4.72, w), 0.016, 'dark');
    for (const e of [4.72, 5.02]) bars.bar(bow(k, e, -0.14), bow(k, e, 0.14), 0.016, 'dark');
  }
  const foot = bow(20, 4.87, 0);
  bars.bar(foot, [foot[0], y + deck, foot[2]], 0.07, 'dark');
  /* head, mast, cross bar, cameras */
  faces.box(to(0, top + 0.63), 0.85, 0.47, 0.6, Math.atan2(-arm[1], arm[0]), 'white');
  bars.bar(to(0, top + 1.1), to(0, top + 2.6), 0.07, 'zinc');
  bars.bar(to(-3.4, top + 1.8), to(3.4, top + 1.8), 0.06, 'white');
  for (const s of [-1, 1]) {
    bars.bar(to(0.8 * s, top + 1.1), to(2 * s, top + 1.78), 0.05, 'white');
    bars.bar(to(2.05 * s, top + 1.8), to(2.05 * s, top + 0.85), 0.03, 'zinc');
    faces.turned(to(2.05 * s, top + 0.68), [0, 1, 0], [[-0.1, 0], [-0.06, 0.09], [0.12, 0.1], [0.16, 0]], 'zinc', 8);
    for (const u of [1.75, 3.3]) {
      bars.bar(to(u * s, top + 1.8), to(u * s, top + 2.25), 0.03, 'zinc');
      bars.bar(to(u * s, top + 2.25), to((u + 0.28) * s, top + 2.25), 0.025, 'dark');
      faces.turned(to((u + 0.28) * s, top + 2.12), [0, 1, 0], [[-0.16, 0], [-0.1, 0.12], [0.02, 0.15], [0.1, 0.1], [0.12, 0]], 'dark', 10);
    }
  }
  return q;
}
/** Resolves to what turns it: call it every picture. */
export async function globe(g: Game) {
  const map = await picture(import.meta.env.BASE_URL + 'assets/props/kabul_globe.webp');
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.5, name: 'globe' }),
    forms = [[60, 64, 40], [220, 32, 20], [1e9, 18, 12]].map(([far, a, b]) => ({ far, g: new THREE.SphereGeometry(ball, a, b) })),
    m = new THREE.Mesh(forms[2].g, mat),
    here = new THREE.Vector3(at[0], y + mid, at[1]);
  g.engine.adoptMaterial(mat);
  m.name = 'globe of Dahan-e Bagh';
  m.position.copy(here);
  m.castShadow = m.receiveShadow = true;
  g.scene.add(m);
  g.physics.world.createCollider(RAPIER.ColliderDesc.ball(ball).setTranslation(here.x, here.y, here.z).setCollisionGroups(groups(G.STATIC, 0xffff)));
  return (dt: number) => {
    const d = g.camera.position.distanceTo(here);
    m.visible = d < 3500;
    if (d > 1200) return;
    m.geometry = forms.find((f) => d < f.far)!.g;
    m.rotation.y = (m.rotation.y + (dt * 2 * Math.PI) / GLOBE.turn) % (2 * Math.PI);
  };
}
