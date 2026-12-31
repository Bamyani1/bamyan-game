/** Winter jackets, and long coats for women. One is cut from the cloth of the body it goes on: everything above the hips, a little further out and smoother than the shirt, with a straight hem. It moves with the same bones. */
import * as THREE from 'three';
import type { MeshDef } from './rig';
import { forge } from '../core/forge';
import { even } from './even';
import { pivot } from './look/pivot';
export { HEM, LONG } from './sew';
const WOOL = [0x3a3f49, 0x4a3b2e, 0x3f4436, 0x2c2e33, 0x5a4a3a, 0x4b2f2e, 0x373c46];
/** The colour of somebody's jacket. */
export const wool = (n: number) => WOOL[Math.abs(Math.floor(n)) % WOOL.length];
const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const k = a.itemSize,
    o = new Float32Array(a.count * k);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) o[i * k + c] = a.getComponent(i, c);
  return o;
};
/** The jacket or long coat for one body, sewn beside the game. shawl: one lies over it, so it has to be thin. */
export async function jacket(m: MeshDef, cloth: number, long = false, shawl = false): Promise<MeshDef | null> {
  const A = m.geo.attributes;
  if (!A.aBd || !A.skinIndex || !m.geo.index) return null;
  const c = await forge('coat', {
    at: {
      position: floats(A.position),
      uv: A.uv ? floats(A.uv) : null,
      aBd: floats(A.aBd),
      skinIndex: floats(A.skinIndex),
      skinWeight: floats(A.skinWeight),
      index: Uint32Array.from(m.geo.index.array),
      mid: m.mid?.index ? Uint32Array.from(m.mid.index.array) : null,
    },
    cloth,
    long,
    shawl,
  });
  if (!c) return null;
  const g = new THREE.BufferGeometry();
  for (const [k, n] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['aBd', 4],
    ['skinIndex', 4],
    ['skinWeight', 4],
  ] as const)
    g.setAttribute(k, new THREE.BufferAttribute(k === 'uv' ? c.uv.fill(0) : c[k], n));
  /* plain wool: every point has the same dot of the picture */ g.setIndex(new THREE.BufferAttribute(c.index, 1));
  if (m.turns) pivot(g, m.turns);
  const rest = (b: THREE.BufferGeometry, ix: Uint32Array) => {
    const r = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(b.attributes)) r.setAttribute(k, a);
    r.setIndex(new THREE.BufferAttribute(b.attributes.position.count > 65535 ? ix : new Uint16Array(ix), 1));
    return r;
  };
  return {
    geo: even(g),
    turns: m.turns,
    mat: m.mat,
    joints: m.joints,
    inv: m.inv,
    under: { geo: rest(m.geo, c.rest), mid: m.mid && c.restMid ? rest(m.mid, c.restMid) : undefined },
  };
}
