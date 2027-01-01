/** Bagh-e Bala palace and the Intercontinental Hotel with their pools, hedges and lamps. Sources, measures and guesses: plan.ts. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { noise } from '../../../../core/noise';
import { sight } from '../../../brick/sight';
import { shrubs, type ShrubKind } from '../../../shrub';
import { Bars, Faces, type Lamp } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import { BED, DECK_Y, EDGE, GARDEN, H, HOTEL_POOL, MID as HILL, type P, POOL, toWorld, Y } from './plan';
import * as HOTEL from './hotel';
import * as PALACE from './palace';
/** Clean water over a pale blue floor, with small waves near the eye. */
function pool() {
  const m = new THREE.MeshStandardMaterial({ color: 0x2f93ad, roughness: 0.06, transparent: true, opacity: 0.66, depthWrite: false, name: 'pool' });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPl; uniform float gTime; ${noise('pn')}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n { float k=1.-smoothstep(10.,70.,length(vViewPosition)); vec2 q=vPl.xz; vec2 w=vec2(pn(q*1.7+gTime*.35)+.5*pn(q*4.1-gTime*.6),pn(q*1.7+31.-gTime*.3)+.5*pn(q*4.1+17.+gTime*.5))-.75; normal=normalize(normal+(viewMatrix*vec4(w.x,0.,w.y,0.)).xyz*.07*k); }`,
      );
  };
  m.customProgramCacheKey = () => 'bala-pool';
  return m;
}
function water(g: Game, pools: [P[], number][]) {
  const p: number[] = [],
    ix: number[] = [];
  for (const [l, y] of pools) {
    const o = p.length / 3;
    let S = 0;
    l.forEach((a, i) => (S += a[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * a[1]));
    for (const [x, z] of S > 0 ? [...l].reverse() : l) p.push(x, y, z);
    for (let i = 2; i < l.length; i++) ix.push(o, o + i - 1, o + i);
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => +(i % 3 === 1)), 3));
  G.setIndex(ix);
  const m = new THREE.Mesh(G, pool());
  m.name = 'bala water';
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  g.engine.adoptMaterial(m.material);
  return m;
}
const chance = (a: number, b: number) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
/** Clipped bushes along the garden's walls, roses in the oval bed. */
function beds() {
  const o: [number, number, number, number, ShrubKind][] = [],
    put = (u: number, v: number, y: number, h: number, k: ShrubKind) => {
      const [x, z] = toWorld(u, v);
      o.push([x, y, z, h, k]);
    };
  for (let u = 27; u < 73; u += 3.1) for (const v of [GARDEN.v0 + 1.6, GARDEN.v1 - 1.8]) if (v < 0 || u < 27 || u > 35.5) put(u + chance(u, v), v, Y.garden, 0.9 + 0.7 * chance(v, u), 'bush');
  for (let v = -19; v < 19; v += 2.6) put(GARDEN.u1 - 1.8, v, Y.garden, 0.8 + 0.5 * chance(v, 2), chance(v, 7) < 0.5 ? 'rose' : 'bush');
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.2832;
    put(BED.at[0] + Math.sin(a) * (BED.u - 0.7), BED.at[1] + Math.cos(a) * (BED.v - 0.7), Y.court + 0.16, 0.45 + 0.2 * chance(i, 3), chance(i, 5) < 0.75 ? 'rose' : 'bush');
  }
  return o;
}
/** Lamp posts, and the mast on the hotel's roof. */
function lights() {
  const q = { id: 'bala lamps', bars: new Bars(), faces: new Faces(), far: 420 },
    mast = { id: 'hotel mast', bars: new Bars(), faces: new Faces() },
    l: Lamp[] = [],
    post = (x: number, z: number, y: number, h = 4.2) => {
      q.bars.bar([x, y, z], [x, y + h, z], 0.045, 'white');
      q.faces.box([x, y + h + 0.14, z], 0.15, 0.15, 0.15, 0.4, 'white');
      l.push({ at: [x, y + h + 0.14, z], red: false, blink: 0, size: 1 });
    },
    at = (u: number, v: number, y: number, h?: number) => post(...toWorld(u, v), y, h);
  for (const u of [28, 41, 54]) for (const v of [POOL.v0 - 3.5, POOL.v1 + 3.5]) at(u, v, Y.garden);
  for (const [u, v] of [[-20, -29], [0, -29], [-20, 15], [-41, 8], [-38, -14]]) at(u, v, Y.court);
  for (const [x, z] of [[-536, -1431], [-510, -1428], [-499, -1411], [-512, -1396], [-534, -1404]]) post(x, z, DECK_Y);
  const [x, z] = [-578.5, -1500.4],
    foot = 103.4,
    top = 112.6;
  for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) mast.bars.bar([x + a, foot, z + b], [x + a * 0.5, top - 1, z + b * 0.5], 0.03, 'white');
  for (let y = foot; y < top - 1.5; y += 1) for (const s of [-1, 1]) mast.bars.bar([x - 0.25 * s, y, z - 0.25], [x + 0.25 * s, y + 1, z + 0.25], 0.015, 'white');
  mast.bars.bar([x, top - 1, z], [x, top, z], 0.03, 'white');
  mast.bars.bar([x - 0.2, top - 1.2, z - 1.3], [x + 0.2, top - 1.2, z + 1.3], 0.025, 'white');
  l.push({ at: [x, top + 0.1, z], red: true, blink: 0, size: 1.2 });
  for (const [a, b] of [[-562, -1423], [-567.5, -1529.5], [-582, -1420]]) l.push({ at: [a, H.roof + 0.3, b], red: false, blink: 0, size: 1.1 });
  return { groups: [q, mast], l };
}
const look = (a: P, b: P) => Math.atan2(b[0] - a[0], b[1] - a[1]),
  spot = (a: P, y: number, to: P): [number, number, number, number] => [a[0], a[1], y + 0.8, look(a, to)];
export function create(g: Game): System {
  let green: ReturnType<typeof shrubs> | null = null,
    turn = () => {};
  /* the tea seat stands at the wall, square to it */ const [a, b] = [EDGE[3], EDGE[4]].map(([u, v]) => toWorld(u, v)),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    out: P = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
    tea: P = toWorld(-43.4, -7.9);
  const l2 = [
    sight(g, {
      id: 'bala',
      blocks: PALACE.BLOCKS,
      mid: PALACE.MID,
      spots: {
        bala_court: spot(toWorld(-46, 4), Y.court, toWorld(0, 0)),
        bala_terrace: spot(toWorld(18, 0), Y.court, toWorld(60, 0)),
        bala_garden: spot(toWorld(62, 14), Y.garden, toWorld(5, 0)),
        tea_bala: [...tea, Y.court + 0.5, Math.atan2(out[0], out[1])],
      },
      then() {
        green = shrubs(g, beds());
        g.scene.add(
          green.group,
          water(g, [
            [([[POOL.u0, POOL.v0], [POOL.u1, POOL.v0], [POOL.u1, POOL.v1], [POOL.u0, POOL.v1]] as P[]).map(([u, v]) => toWorld(u, v)), Y.water],
            [HOTEL_POOL, DECK_Y - 0.16],
          ]),
        );
      },
    }),
    sight(g, {
      id: 'intercon',
      blocks: HOTEL.BLOCKS,
      mid: HOTEL.MID,
      spots: { hotel_pool: spot([-500, -1404], DECK_Y, [-560, -1450]), hotel_front: spot([-622, -1430], 76, [-588, -1480]) },
    }),
  ];
  return {
    name: 'bala',
    async init() {
      const { groups, l } = lights();
      turn = steel(g, HILL, groups, l);
      await Promise.all(l2.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of l2) s.update?.(dt);
      green?.update();
      turn();
    },
  };
}
