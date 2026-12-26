import * as THREE from 'three';
import type { Model, Visual } from './model';
/** The kickstand is part of the frame's mesh. While somebody rides, its points are turned up beside the wheel; every bike of a model shares the two sets of points. */
type Part = Model['body'][number];
interface Fold {
  parts: Map<Part, { ids: number[]; up: THREE.BufferAttribute }>;
  far: THREE.BufferAttribute | null;
}
type Inside = { parts: { mesh: THREE.Mesh; part: Part; lods: THREE.BufferGeometry[] }[]; farLods: THREE.BufferGeometry[]; dent: boolean };
const folds = new Map<Model, Fold>();
/** Loose pieces of the frame that reach the ground, folded back about their upper end. */
function find(m: Model): Fold {
  const F: Fold = { parts: new Map(), far: null },
    solid = m.body.filter((p) => !p.glass),
    low = 0.45;
  const sel: { part: Part; ids: number[]; o: number }[] = [];
  let o = 0;
  for (const part of solid) {
    const g = part.geo[0],
      P = g.attributes.position as THREE.BufferAttribute,
      ix = g.index!,
      n = P.count,
      up = new Int32Array(n),
      root = (i: number) => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      },
      seen = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      up[i] = i;
      if (P.getY(i) > low) continue;
      const k = (Math.round(P.getX(i) * 2000) + 2048) * 67108864 + (Math.round(P.getY(i) * 2000) + 2048) * 8192 + Math.round(P.getZ(i) * 2000) + 4096,
        s = seen.get(k);
      if (s === undefined) seen.set(k, i);
      else up[i] = root(s);
    }
    for (let i = 0; i < ix.count; i += 3) {
      const a = root(ix.getX(i));
      up[root(ix.getX(i + 1))] = a;
      up[root(ix.getX(i + 2))] = root(a);
    }
    const lo = new Map<number, number>(),
      hi = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      const r = root(i),
        y = P.getY(i);
      lo.set(r, Math.min(lo.get(r) ?? 9, y));
      hi.set(r, Math.max(hi.get(r) ?? -9, y));
    }
    const ids: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = root(i);
      if (lo.get(r)! < 0.13 && hi.get(r)! < 0.36) ids.push(i);
    }
    if (ids.length) sel.push({ part, ids, o });
    o += n;
  }
  let top = -9,
    z = 0,
    k = 0;
  const all = (f: (P: THREE.BufferAttribute, i: number) => void) => {
    for (const s of sel) for (const i of s.ids) f(s.part.geo[0].attributes.position as THREE.BufferAttribute, i);
  };
  all((P, i) => {
    top = Math.max(top, P.getY(i));
  });
  all((P, i) => {
    if (P.getY(i) > top - 0.04) {
      z += P.getZ(i);
      k++;
    }
  });
  z /= k || 1;
  const c = Math.cos(1.45),
    s = Math.sin(1.45),
    far = m.far.body[0]?.attributes.position as THREE.BufferAttribute | undefined;
  if (far && sel.length && far.count >= o) F.far = far.clone();
  for (const e of sel) {
    const up = (e.part.geo[0].attributes.position as THREE.BufferAttribute).clone();
    for (const i of e.ids) {
      const y = up.getY(i) - top,
        q = up.getZ(i) - z,
        x = up.getX(i);
      up.setXYZ(i, x, top + y * c - q * s, z + y * s + q * c);
      F.far?.setXYZ(e.o + i, x, up.getY(i), up.getZ(i));
    }
    F.parts.set(e.part, { ids: e.ids, up });
  }
  return F;
}
/** Folds the stand up or puts it down. */
export function prop(vis: Visual, up: boolean) {
  let F = folds.get(vis.model);
  if (!F) folds.set(vis.model, (F = find(vis.model)));
  const V = vis as unknown as Inside;
  for (const e of V.parts) {
    const f = F.parts.get(e.part);
    if (!f) continue;
    const P = e.lods[0].attributes.position as THREE.BufferAttribute,
      o = e.part.geo[0].attributes.position as THREE.BufferAttribute,
      want = up ? f.up : o;
    if (P === want) continue;
    if (P === o || P === f.up) {
      for (const l of e.lods) l.setAttribute('position', want);
      if (F.far && !V.dent) for (const l of V.farLods) l.setAttribute('position', up ? F.far : vis.model.far.body[0].attributes.position);
    } else if (Math.abs(P.getZ(f.ids[0]) - want.getZ(f.ids[0])) + Math.abs(P.getY(f.ids[0]) - want.getY(f.ids[0])) > 1e-4) {
      for (const i of f.ids) P.setXYZ(i, want.getX(i), want.getY(i), want.getZ(i));
      P.needsUpdate = true;
    } // a dented one has points of its own
  }
}
