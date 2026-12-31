/** The body that casts the shadow of a person: only numbers, so it can be made beside the game too (see laid.ts). */
import * as THREE from 'three';
import { even } from './even';
import { REACH } from './look/pivot';
import { CLOTH, TROUSER } from './look/kinds';
/** A part of a person without its pictures. sewn: real clothes with folds, cut: cut out by its picture, as hair is. */
export interface Solid {
  geo: THREE.BufferGeometry;
  mid?: THREE.BufferGeometry;
  joints: number[];
  inv: THREE.Matrix4[];
  sewn: boolean;
  cut: boolean;
}
/** Joins the solid parts, in the space of the first one. Null when they do not share one skin. */
export function joined(d: Solid[]): THREE.BufferGeometry | null {
  const L = d.filter((m) => !m.cut);
  if (L.length < 2 || L[0] !== d[0]) return null;
  const at = new Map(L[0].joints.map((j, i) => [j, i])),
    v = new THREE.Vector3(),
    n0 = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    T = new THREE.Matrix4();
  const P: number[] = [],
    J: number[] = [],
    W: number[] = [],
    C: number[] = [],
    I: number[] = [];
  for (const m of L) {
    if (m.joints.some((j) => !at.has(j))) return null;
    const rel = (k: number, o: THREE.Matrix4) => o.copy(L[0].inv[at.get(m.joints[k])!]).invert().multiply(m.inv[k]);
    rel(0, M);
    for (const k of [m.joints.length >> 1, m.joints.length - 1]) {
      rel(k, T);
      if (T.elements.some((e, i) => Math.abs(e - M.elements[i]) > 1e-3 * (1 + Math.abs(e)))) return null;
    }
    const g = m.geo.attributes,
      p = g.position,
      si = g.skinIndex,
      sw = g.skinWeight,
      mid = g.aPivot,
      o = P.length / 3;
    /* wide trousers bulge through the hem of the shirt where nobody sees it: in the shadow they are slimmer there. unit: one metre in the numbers of this mesh */
    const ys = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) =>
        Array.from({ length: a.count }, (_, i) => a.getY(i)).reduce(([l, h], y) => [Math.min(l, y), Math.max(h, y)], [9e9, -9e9]),
      tall = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => ys(a)[1] - ys(a)[0],
      unit = m.sewn && g.aBd ? tall(p) / tall(g.aBd) : 1;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (m.sewn && g.aBd.getW(i) === TROUSER)
        v.addScaledVector(n0.fromBufferAttribute(g.normal, i), -0.045 * unit * Math.min(1, Math.max(0, (g.aBd.getY(i) - 0.38) / 0.1)));
      v.applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      if (mid) v.fromBufferAttribute(mid, i).multiplyScalar(REACH).applyMatrix4(M).divideScalar(REACH);
      C.push(v.x, v.y, v.z, mid ? mid.getW(i) : 1);
      for (let c = 0; c < 4; c++) {
        J.push(at.get(m.joints[si.getComponent(i, c)]) ?? 0);
        W.push(sw.getComponent(i, c));
      }
    }
    const x = ((!m.sewn && m.mid) || m.geo).index /* folds would throw shadows on themselves */,
      n = x ? x.count : p.count;
    /* what lies under other sewn clothes may come through where nobody sees it: it throws no shadow on them */
    const bd = g.aBd,
      ab = m.sewn ? g.aBack : null,
      under = (i: number) => !!ab && (bd.getW(i) === TROUSER ? bd.getY(i) > 0.5 : bd.getW(i) === CLOTH && ab.getX(i) > 0.95);
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((c) => (x ? x.getX(i + c) : i + c));
      if (!t.every(under)) for (const c of t) I.push(o + c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  return even(g);
}
