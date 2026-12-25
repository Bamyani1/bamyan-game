import * as THREE from 'three';
/** A front door seen from the side, vehicle space: rear edge and hinge below the window; sill, window line and top; rear edge of the window at its foot and its top; front edge of the same. Read from side views of the models. */
export interface Door { z: [number, number]; y: [number, number, number]; rear: [number, number]; front: [number, number] }
export const DOORS: Record<string, Door> = {
  corolla: { z: [-0.19, 0.8], y: [0.28, 0.855, 1.255], rear: [-0.19, -0.272], front: [0.776, 0.22] },
  wagon: { z: [0.018, 0.86], y: [0.25, 0.894, 1.365], rear: [0.018, 0.045], front: [0.7, 0.31] },
  hilux: { z: [0.145, 1.1], y: [0.4, 1.085, 1.49], rear: [0.14, 0.155], front: [1.08, 0.72] },
  jeep: { z: [-0.1, 0.84], y: [0.518, 1.21, 1.76], rear: [-0.1, -0.1], front: [0.76, 0.39] },
  surf: { z: [-0.19, 0.93], y: [0.47, 1.176, 1.64], rear: [-0.19, -0.19], front: [0.85, 0.48] },
  van: { z: [0.84, 1.93], y: [0.7, 1.176, 1.715], rear: [0.84, 0.865], front: [1.92, 1.49] },
  minibus: { z: [1.96, 2.85], y: [0.95, 1.365, 2.18], rear: [1.96, 1.96], front: [2.83, 2.57] },
  ...Object.fromEntries(['truck', 'jingle', 'tanker'].map((k) => [k, { z: [2.0, 2.98], y: [1.53, 2.2, 2.8], rear: [2.0, 2.0], front: [2.98, 2.84] }])),
};
/** Vehicles that stand open: where one steps up, lengthways, how far out the edge is and how high, what the hand holds on to, where he stands beside it, and the floor if it lies lower than the edge. */
export const OPEN: Record<string, { gap: number; edge: number; sill: number; grab: [number, number, number]; stand: number; floor?: number }> = {
  tractor: { gap: 0.12, edge: 0.5, sill: 0.6, grab: [0.24, 1.36, 0.06], stand: 1.35 },
  roller: { gap: 0.24, edge: 0.92, sill: 0.82, grab: [0.86, 1.62, 0.6], stand: 1.45 },
  buggy: { gap: 0, edge: 0.6, sill: 0.6, grab: [0.52, 1.45, 0.16], stand: 1.05, floor: 0.355 },
};
/** Widest opening, radians. */
export const SWING = 1.12;
type Corner = number[];
/** Cuts the front doors out of the outer skin of a body, along their edges, so that they can turn on their hinges. Gives the new shape and for every corner 0 body, 1 left door, 2 right door. */
export function cutDoors(g: THREE.BufferGeometry, D: Door, hw: number) {
  const names = Object.keys(g.attributes), at = names.map((n) => g.attributes[n] as THREE.BufferAttribute), P = at[names.indexOf('position')], ix = g.index!, out: number[][] = names.map(() => []), mark: number[] = [], I: number[] = [], seen = new Map<number, number>();
  for (let i = 0; i < P.count; i++) mark.push(0); names.forEach((_, k) => { const a = at[k].array; for (let i = 0; i < a.length; i++) out[k].push(a[i]); });
  const size = at.map((a) => a.itemSize), px = (i: number) => out[names.indexOf('position')][i * 3], py = (i: number) => out[names.indexOf('position')][i * 3 + 1], pz = (i: number) => out[names.indexOf('position')][i * 3 + 2];
  /** the same corner once more, for the door */ const twin = (i: number, side: number) => { const k = i * 4 + side; let t = seen.get(k); if (t === undefined) { t = mark.length; names.forEach((_, n) => { for (let q = 0; q < size[n]; q++) out[n].push(out[n][i * size[n] + q]); }); mark.push(side); seen.set(k, t); } return t; };
  const between = (a: number, b: number, t: number) => { const i = mark.length; names.forEach((_, n) => { for (let q = 0; q < size[n]; q++) { const u = out[n][a * size[n] + q]; out[n].push(names[n] === 'aM' && q === 2 ? u : u + (out[n][b * size[n] + q] - u) * t); } }); mark.push(0); return i; };
  /** the part of a polygon on the inner side of an edge, and the rest */ const split = (poly: Corner, f: (i: number) => number): [Corner, Corner] => { const a: Corner = [], b: Corner = []; poly.forEach((i, k) => { const j = poly[(k + 1) % poly.length], di = f(i), dj = f(j); if (di >= 0) a.push(i); if (di <= 0) b.push(i); if (di * dj < 0) { const m = between(i, j, di / (di - dj)); a.push(m); b.push(m); } }); return [a.length > 2 ? a : [], b.length > 2 ? b : []]; };
  const [low, belt, top] = D.y, shape = [[[D.z[0], low], [D.z[1], low], [D.z[1], belt], [D.z[0], belt]], [[D.rear[0], belt], [D.front[0], belt], [D.front[1], top], [D.rear[1], top]]].map((q) => q.map(([z0, y0], k) => { const [z1, y1] = q[(k + 1) % 4], l = Math.hypot(z1 - z0, y1 - y0); return (i: number) => ((z1 - z0) * (py(i) - y0) - (y1 - y0) * (pz(i) - z0)) / l; })), z0 = Math.min(D.z[0], ...D.rear), z1 = Math.max(D.z[1], ...D.front);
  const fan = (p: Corner, side: number) => { for (let i = 1; i < p.length - 1; i++) for (const c of [p[0], p[i], p[i + 1]]) I.push(side ? twin(c, side) : c); };
  for (let t = 0; t < ix.count; t += 3) {
    const tri = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], xs = tri.map(px), ys = tri.map(py), zs = tri.map(pz), s = Math.sign(xs[0] + xs[1] + xs[2]), least = Math.max(...ys) < belt + 0.02 ? hw - 0.2 : hw * 0.61;
    if (Math.max(...zs) <= z0 || Math.min(...zs) >= z1 || Math.max(...ys) <= low || Math.min(...ys) >= top || xs.some((x) => x * s < least)) { I.push(...tri); continue; }
    let rest: Corner[] = [tri]; for (const q of shape) { const next: Corner[] = []; for (const o of rest) { const cut: Corner[] = []; let p = o; for (const f of q) { const [a, b] = split(p, f); if (b.length) cut.push(b); p = a; if (!p.length) break; } if (p.length) { fan(p, s > 0 ? 1 : 2); next.push(...cut); } else next.push(o); } rest = next; } for (const p of rest) fan(p, 0);
  }
  const n = new THREE.BufferGeometry(); names.forEach((k, i) => n.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[i]), size[i]))); n.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); n.computeBoundingSphere(); n.computeBoundingBox(); return { geo: n, mark: mark.some((m) => m) ? Uint8Array.from(mark) : null };
}
/** Writes side and hinge of each door corner next to the kind of its surface (aM.z), where the shader finds them. */
export function hinge(g: THREE.BufferGeometry, mark: Uint8Array, D: Door, hw: number) { const M = g.attributes.aM as THREE.BufferAttribute, k = 100 * (Math.round((D.z[1] + 5.12) * 100) + 1024 * Math.round((hw - 0.03) * 50)) /* stays below 2^23: above that a 32-bit number has no room for the +.5 in the shader, and paint turned into lamp glass */; for (let i = 0; i < mark.length; i++) if (mark[i]) M.setZ(i, Math.round(M.getZ(i)) + 10 * mark[i] + k); }
/** Vertex shader: the opening comes in the lamp bits of iB.y, 0 to 31 for each side. */
export const TURN_NORMAL = /* glsl */ `
  float dq=floor(aM.z+.5), dt=floor(dq/10.+.04), dk=dq-10.*dt, ds=mod(dt,10.); vec3 dh=vec3(1.,0.,0.); vec2 dp=vec2(0.);
  if(ds>.5){ float q=floor(dq/100.), s=ds<1.5?1.:-1., o=mod(floor(floor(iB.y+.5)/(ds<1.5?16.:512.)),32.)/31.; o=o*o*(3.-2.*o)*${SWING.toFixed(2)}*s; dh=vec3(cos(o),sin(o),1.); dp=vec2(floor(q/1024.)*.02*s,mod(q,1024.)*.01-5.12); objectNormal.xz=vec2(objectNormal.x*dh.x-objectNormal.z*dh.y,objectNormal.z*dh.x+objectNormal.x*dh.y); }`;
export const TURN_PLACE = /* glsl */ `
  if(dh.z>.5){ vec2 q=transformed.xz-dp; transformed.xz=dp+vec2(q.x*dh.x-q.y*dh.y,q.y*dh.x+q.x*dh.y); }`;
