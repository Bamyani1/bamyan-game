/** Babur's Gardens with their water, roses and Judas trees. Sources and measures: plan.ts. A grave and a mosque stand here: no fight and no damage belong in it. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { waterMat } from '../../../../world/water';
import { sight } from '../../../brick/sight';
import { shrubs, type ShrubKind } from '../../../shrub';
import { JUDAS, level, lower, northAt, PATHS, slabs, southAt, TERRACES, toWorld, U, upper } from './plan';
import { BLOCKS, MID } from './shape';
import { waters } from './terraces';
const UPHILL = Math.atan2(U[0], U[1]);
/** Water that lies, and the thin sheets that slide over the lips. */
function water(g: Game) {
  const { flat, falls } = waters(),
    p: number[] = [],
    n: number[] = [],
    uv: number[] = [],
    e: number[] = [],
    ix: number[] = [],
    put = (s: number, y: number, v: number, q: number, u: [number, number]) => {
      const [x, z] = toWorld(s, v);
      p.push(x, y, z);
      n.push(0, 1, 0);
      uv.push(...u);
      e.push(q, 0);
    };
  for (const [s0, s1, v0, v1, y] of flat) {
    /* a rim two hands wide where it is shallow, as everywhere in the game */ const r = Math.min(0.16, (v1 - v0) * 0.3),
      o = p.length / 3,
      S = [s0, s0 + r, s1 - r, s1],
      T = [v0, v0 + r, v1 - r, v1];
    S.forEach((s, i) => T.forEach((v, j) => put(s, y, v, i % 3 && j % 3 ? 0.4 : 0.09, [v, -s])));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ((q) => ix.push(q, q + 1, q + 5, q, q + 5, q + 4))(o + i * 4 + j);
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  G.setAttribute('aEdge', new THREE.Float32BufferAttribute(e, 2));
  G.setIndex(ix);
  const still = waterMat(true),
    a = new THREE.Mesh(G, still),
    q: number[] = [],
    m: number[] = [],
    iy: number[] = [];
  for (const [s, w, top, foot] of falls) {
    const o = q.length / 3;
    for (const [v, y] of [[-w, foot], [w, foot], [w, top], [-w, top]]) {
      const [x, z] = toWorld(s, v);
      q.push(x, y, z);
      m.push(-U[0], 0.2, -U[1]);
    }
    iy.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const F = new THREE.BufferGeometry();
  F.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
  F.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3));
  F.setIndex(iy);
  const thin = new THREE.MeshStandardMaterial({ color: 0xc4cfcc, transparent: true, opacity: 0.38, roughness: 0.15, depthWrite: false, name: 'babur falls' }),
    b = new THREE.Mesh(F, thin);
  for (const [k, l] of [[a, 'babur water'], [b, 'babur falls']] as const) {
    k.name = l;
    k.receiveShadow = true;
    k.matrixAutoUpdate = false;
    g.engine.adoptMaterial(k.material as THREE.Material);
  }
  const o = new THREE.Group();
  o.add(a, b);
  return o;
}
/** What grows in the beds: roses along the walls' tops, dark shrubs behind them. */
function beds() {
  const o: [number, number, number, number, ShrubKind][] = [],
    chance = (a: number, b: number) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1,
    put = (s: number, v: number, y: number, h: number, k: ShrubKind) => {
      const [x, z] = toWorld(s, v);
      o.push([x, y, z, h, k]);
    },
    row = (s: number, a: number, b: number, gap: number, y: (s: number, v: number) => number, rose: number, high: number, free: (v: number) => boolean = () => true) => {
      for (let v = a; v < b; v += gap) {
        const r = chance(s, v),
          w = v + (r - 0.5) * gap * 0.5;
        if (r < 0.1 || !free(w)) continue;
        put(s + (chance(v, s) - 0.5) * 0.5, w, y(s, w) + 0.04, high * (0.8 + 0.45 * chance(v, 3)), chance(w, 7) < rose ? 'rose' : 'bush');
      }
    },
    off = (v: number) => PATHS.every(([p, w]) => Math.abs(v - p) > w + 0.7);
  TERRACES.forEach(([s], i) => {
    const [a, b] = [northAt(s) + 1.5, southAt(s) - 1.5],
      axis = (v: number) => off(v) && Math.abs(v) > 1.6,
      hall = (v: number) => off(v) && (v < -21 || v > 19);
    if (i === 13) {
      row(s + 1.2, a, b, 1.35, lower, 0.35, 1, hall);
      row(s + 3.6, a, b, 1.2, lower, 0.85, 0.95, hall);
    } else if (slabs(i)) row(s + 3.9, a, b, 1.5, lower, 0.75, 0.9, axis);
    else {
      row(s + 1.4, a, b, 1.6, lower, 0.3, 1.05, axis);
      row(s + 3.4, a, b, 1.7, lower, 0.7, 0.95, axis);
    }
  });
  const path = (v: number) => Math.abs(v - 11.4) > 2.4;
  for (const s of [270, 288]) row(s + 2.4, -50, 66, 1.7, (_, v) => upper(s + 0.1, v), 0.5, 0.9, (v) => path(v) && Math.abs(v - 50.6) > 2.4);
  for (const s of [345, 358]) row(s + 2.2, -55, 51, 1.8, (_, v) => upper(s + 0.1, v), 0.3, 0.9, path);
  row(322.4, 11, 41, 1.3, () => 46.03, 0.2, 0.8, (v) => v > 14);
  /* at the foot of the walls round the mosque, in the court, below the south wall */ row(318.2, -19, 44, 1.5, () => 43.2, 0.15, 0.9, (v) => path(v) && (v < -10 || v > 11));
  row(299.8, -14, 10, 1.4, (s) => upper(s, 0), 0.1, 0.8, () => true);
  for (let v = 97; v < 136; v += 1.5) put(269 - (v - 94) * 0.125 + 1.8, v, 40.75, 0.75 + 0.4 * chance(v, 2), chance(v, 9) < 0.75 ? 'rose' : 'bush');
  for (const [a, b] of [[101, 111.5], [126, 138]]) for (const s of [282.4, 292.6]) row(s, a, b, 1.5, () => 40.7, 0.8, 0.85);
  for (let i = 3; i < 13; i++) for (let s = TERRACES[i][0] + 6; s < TERRACES[i + 1][0] - 1; s += 2) put(s, southAt(s) - 1.7, lower(s, 150) + 0.04, 0.8 + 0.4 * chance(s, 1), chance(s, 5) < 0.4 ? 'rose' : 'bush');
  /* the flower field in the lower garden */ for (let v = 29; v < 59; v += 2.6) for (let s = 29; s < 60; s += 1.5) if (Math.abs(s - 44.5) > 3.5 && chance(s, v) > 0.25) put(s, v, level(s, v) + 0.02, 0.5 + 0.3 * chance(v, s), chance(v, s) < 0.6 ? 'rose' : 'bush');
  for (let i = 0; i < JUDAS.length; i += 3) put(JUDAS[i], JUDAS[i + 1], level(JUDAS[i], JUDAS[i + 1]) + 0.03, JUDAS[i + 2], 'judas');
  return o;
}
const at = (s: number, v: number, way = 0): [number, number, number, number] => [...toWorld(s, v), level(s, v) + 0.8, UPHILL + way];
export function create(g: Game): System {
  let green: ReturnType<typeof shrubs> | null = null;
  const s = sight(g, {
    id: 'babur',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      babur_gate: at(-52, -5),
      babur_axis: at(14, 7),
      babur_pavilion: at(215, 6),
      babur_mosque: at(298, -14, -0.6),
      babur_tomb: at(296, 22, 0.55),
      babur_palace: at(258, 60, -1.1),
      babur_view: at(364, 20, Math.PI),
    },
    then() {
      green = shrubs(g, beds());
      g.scene.add(green.group, water(g));
    },
  });
  return {
    ...s,
    update(dt) {
      s.update?.(dt);
      green?.update();
    },
  };
}
