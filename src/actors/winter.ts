/** Winter jackets, and long coats for women. One is cut from the cloth of the body it goes on: everything above the hips, a little further out and smoother than the shirt, with a straight hem. It moves with the same bones. */
import * as THREE from 'three';
import type { MeshDef } from './rig';
/** Metres over the ground where a jacket and a woman's coat end, for somebody 1.7 m tall. */
export const HEM = 0.8, LONG = 0.46;
const WOOL = [0x3a3f49, 0x4a3b2e, 0x3f4436, 0x2c2e33, 0x5a4a3a, 0x4b2f2e, 0x373c46];
/** The colour of somebody's jacket. */
export const wool = (n: number) => WOOL[Math.abs(Math.floor(n)) % WOOL.length];
interface Pt { p: THREE.Vector3; w: Map<number, number>; uv: THREE.Vector2; bd: THREE.Vector3 }
/** `cloth`: the mark of cloth in the fourth number of aBd (see prepare in rig.ts). shawl: one lies over it, so it has to be thin. */
export function jacket(m: MeshDef, cloth: number, long = false, shawl = false): MeshDef | null {
  const A = m.geo.attributes, bd = A.aBd, si = A.skinIndex, sw = A.skinWeight, ix = m.geo.index; if (!bd || !si || !ix) return null;
  let top = 0; for (let i = 0; i < bd.count; i++) top = Math.max(top, bd.getY(i)); const tall = top / 1.5; if (tall < 0.5) return null; const hem = (long ? LONG : HEM) * tall;
  const pts: Pt[] = [], seen = new Map<string, number>(), tri: number[] = [];
  const add = (q: Pt) => { const k = `${Math.round(q.bd.x * 2000)},${Math.round(q.bd.y * 2000)},${Math.round(q.bd.z * 2000)}`; let i = seen.get(k); if (i === undefined) { seen.set(k, (i = pts.length)); pts.push(q); } return i; };
  const pt = (i: number): Pt => { const w = new Map<number, number>(); for (let c = 0; c < 4; c++) { const v = sw.getComponent(i, c), j = si.getComponent(i, c); if (v > 0) w.set(j, (w.get(j) ?? 0) + v); } return { p: new THREE.Vector3().fromBufferAttribute(A.position, i), w, uv: A.uv ? new THREE.Vector2(A.uv.getX(i), A.uv.getY(i)) : new THREE.Vector2(), bd: new THREE.Vector3(bd.getX(i), bd.getY(i), bd.getZ(i)) }; };
  const mix = (a: Pt, b: Pt, t: number): Pt => { const w = new Map<number, number>(); a.w.forEach((v, j) => w.set(j, v * (1 - t))); b.w.forEach((v, j) => w.set(j, (w.get(j) ?? 0) + v * t)); return { p: a.p.clone().lerp(b.p, t), w, uv: a.uv.clone().lerp(b.uv, t), bd: a.bd.clone().lerp(b.bd, t) }; };
  for (let i = 0; i < ix.count; i += 3) {
    const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (v.some((k) => bd.getW(k) !== cloth) || v.every((k) => bd.getY(k) <= hem)) continue; const P = v.map(pt), out: Pt[] = [];
    for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3], da = a.bd.y - hem, db = b.bd.y - hem; if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) out.push(mix(a, b, da / (da - db))); }
    const id = out.map(add); for (let k = 2; k < id.length; k++) if (id[0] !== id[k - 1] && id[k] !== id[k - 1] && id[0] !== id[k]) tri.push(id[0], id[k - 1], id[k]);
  }
  if (pts.length < 60) return null; const edge = new Map<string, [number, number]>(), near: Set<number>[] = pts.map(() => new Set());
  for (let i = 0; i < tri.length; i += 3) for (let c = 0; c < 3; c++) { const a = tri[i + c], b = tri[i + ((c + 1) % 3)]; near[a].add(b); near[b].add(a); if (edge.has(b + ',' + a)) edge.delete(b + ',' + a); else edge.set(a + ',' + b, [a, b]); }
  /* the dress is open under the hanging end of the head scarf; a coat is not: an opening in the middle of the chest is sewn shut */
  if (long) { const next = new Map<number, number>(), done = new Set<number>(); for (const [a, b] of edge.values()) next.set(a, b);
    const low = (k: number) => { const q = pts[k].bd; return q.z > 0 && q.y > hem + 0.1 * tall && q.y < 1.30 * tall && Math.abs(q.x) < 0.26 * tall; };
    for (const s0 of [...next.keys()]) { if (done.has(s0)) continue; const loop: number[] = []; let i: number | undefined = s0; while (i !== undefined && !done.has(i)) { done.add(i); loop.push(i); i = next.get(i); }
      let from = loop.findIndex((k) => !low(k)); if (from < 0) from = 0; const turn = [...loop.slice(from), ...loop.slice(0, from)]; /* starts at the neck, if it goes there */ let run: number[] = [], best: number[] = []; for (const k of turn) { if (low(k)) run.push(k); else run = []; if (run.length > best.length) best = run.slice(); } if (best.length < 4) continue;
      let c = pts[best[0]]; for (let k = 1; k < best.length; k++) c = mix(c, pts[best[k]], 1 / (k + 1)); const o = pts.push(c) - 1; near.push(new Set());
      const join = (a: number, b: number) => { tri.push(b, a, o); near[a].add(o).add(b); near[b].add(o).add(a); near[o].add(a).add(b); }; for (let k = 0; k + 1 < best.length; k++) { const a = best[k], b = best[k + 1]; if (edge.delete(a + ',' + b)) join(a, b); }
      const a = best[best.length - 1], b = best[0]; join(a, b); edge.set(b + ',' + a, [b, a]); /* its upper edge, under the scarf */ } }
  const rim = new Set<number>(); for (const [a, b] of edge.values()) { rim.add(a); rim.add(b); }
  let unit = 0, un = 0; for (let i = 0; i < tri.length; i += 3) { unit += pts[tri[i]].p.distanceTo(pts[tri[i + 1]].p); un += pts[tri[i]].bd.distanceTo(pts[tri[i + 1]].bd); } unit /= un || 1;
  const norm = () => { const N = pts.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < tri.length; i += 3) { const [x, y, z] = [tri[i], tri[i + 1], tri[i + 2]]; a.subVectors(pts[y].p, pts[x].p); b.subVectors(pts[z].p, pts[x].p); a.cross(b); N[x].add(a); N[y].add(a); N[z].add(a); } N.forEach((v) => v.normalize()); return N; };
  const inner = pts.map((q) => q.p.clone()); /* thick cloth does not show the folds of the shirt */
  for (let t = 0; t < 6; t++) { const o = pts.map((q, i) => { if (rim.has(i)) return q.p; const s = new THREE.Vector3(); near[i].forEach((k) => s.add(pts[k].p)); return q.p.clone().lerp(s.divideScalar(near[i].size), 0.5); }); pts.forEach((q, i) => (q.p = o[i])); }
  const N = norm(), dir = new THREE.Vector3(); pts.forEach((q, i) => { const arm = Math.min(1, Math.max(0, (Math.abs(q.bd.x) / tall - 0.2) / 0.12)), neck = Math.min(1, Math.max(0, (q.bd.y / tall - 1.33) / 0.09)) * (1 - arm); const out = unit * tall * (long ? 0.017 - 0.002 * arm - 0.011 * Math.min(1, Math.max(0, (q.bd.y / tall - 1.2) / 0.1)) * Math.min(1, Math.max(0, (0.25 - Math.abs(q.bd.x) / tall) / 0.05)) /* the head shawl lies over the shoulders */ + 0.02 * Math.min(1, Math.max(0, (1.05 - q.bd.y / tall) / 0.3)) : (shawl ? 0.01 : 0.03) - (shawl ? 0 : 0.012 * arm + 0.017 * neck)); if (!rim.has(i)) { /* smoothing never brings it inside a fold of the shirt */ const in_ = -dir.subVectors(q.p, inner[i]).dot(N[i]); if (in_ > 0) q.p.addScaledVector(N[i], in_); } q.p.addScaledVector(N[i], out); });
  const S = norm(), P: number[] = [], Q: number[] = [], U: number[] = [], B: number[] = [], J: number[] = [], W: number[] = [], put = (q: Pt, p: THREE.Vector3, nn: THREE.Vector3) => { P.push(p.x, p.y, p.z); Q.push(nn.x, nn.y, nn.z); U.push(q.uv.x, q.uv.y); B.push(q.bd.x, q.bd.y, q.bd.z, cloth); const t = [...q.w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((x, y) => x + y[1], 0) || 1; for (let c = 0; c < 4; c++) { J.push(t[c]?.[0] ?? 0); W.push((t[c]?.[1] ?? 0) / s); } return P.length / 3 - 1; };
  pts.forEach((q, i) => put(q, q.p, S[i])); const I = tri.slice(), low = new Map<number, number>(); /* the hem, the cuffs and the collar are turned in */ rim.forEach((i) => low.set(i, put(pts[i], inner[i], S[i]))); for (const [a, b] of edge.values()) { const c = low.get(a)!, d = low.get(b)!; I.push(b, a, c, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aBd', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I);
  /* what is left of the body to draw: cloth deep under the jacket is never seen. A hand's breadth stays at the hem, the cuffs and the collar */
  const cell = 0.055 * tall, key = (x: number, y: number, z: number) => (Math.floor(x / cell) + 100) * 40000 + (Math.floor(y / cell) + 100) * 200 + Math.floor(z / cell) + 100, edgy = new Set<number>(), deep = new Uint8Array(bd.count); rim.forEach((i) => { const b = pts[i].bd; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) edgy.add(key(b.x + x * cell, b.y + y * cell, b.z + z * cell)); });
  for (let i = 0; i < bd.count; i++) if (bd.getW(i) === cloth && bd.getY(i) > hem + 0.1 * tall && !edgy.has(key(bd.getX(i), bd.getY(i), bd.getZ(i)))) deep[i] = 1;
  const rest = (b: THREE.BufferGeometry) => { const x = b.index!, K: number[] = []; for (let i = 0; i < x.count; i += 3) { const u = x.getX(i), v = x.getX(i + 1), w = x.getX(i + 2); if (!(deep[u] && deep[v] && deep[w])) K.push(u, v, w); } const r = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(b.attributes)) r.setAttribute(k, a); r.setIndex(new THREE.BufferAttribute(bd.count > 65535 ? new Uint32Array(K) : new Uint16Array(K), 1)); return r; };
  return { geo: g, mat: m.mat, joints: m.joints, inv: m.inv, under: { geo: rest(m.geo), mid: m.mid && rest(m.mid) } };
}
