/** TRIAL, not for the game yet: flat leaf pictures cut close to the leaves, switched on and off in the running game to compare. `__leaf(kind, cut)` in ?qa. */
import * as THREE from 'three';
import { fewer, hull } from './outline';
const forms: Record<string, ((cut: boolean) => void)[]> = {};
export const form = (kind: string, f: (cut: boolean) => void) => void (forms[kind] ??= []).push(f);
if (new URLSearchParams(location.search).has('qa'))
  Object.assign(window, { __leaf: (kind: string, cut: boolean) => forms[kind]?.map((f) => f(cut)).length ?? 0, __leafKinds: () => Object.keys(forms) });
/** Two shapes of the same meshes: today's and the cut one. */
export function twoShapes(kind: string, meshes: THREE.Mesh[], cut: THREE.BufferGeometry, today = meshes[0].geometry) {
  cut.boundingSphere = today.boundingSphere;
  cut.boundingBox = today.boundingBox;
  form(kind, (on) => meshes.forEach((m) => (m.geometry = on ? cut : today)));
}
/** Alpha of a picture in smaller and smaller copies, as the graphics chip reads it from afar. */
function copies(image: CanvasImageSource & { width: number; height: number }, n: number) {
  const { width: w, height: h } = image,
    c = new OffscreenCanvas(w, h),
    g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, w, h).data,
    all = [{ w, h, a: Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] / 255) }];
  for (let k = 1; k <= n; k++) {
    const p = all[k - 1],
      q = { w: p.w >> 1, h: p.h >> 1, a: new Float32Array((p.w >> 1) * (p.h >> 1)) };
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) q.a[y * q.w + x] = (p.a[(y * 2 * p.w + x * 2) | 0] + p.a[y * 2 * p.w + x * 2 + 1] + p.a[(y * 2 + 1) * p.w + x * 2] + p.a[(y * 2 + 1) * p.w + x * 2 + 1]) / 4;
    all.push(q);
  }
  return all;
}
/** geo made of flat rectangles (two triangles, four corners). least(k): the smallest alpha that is still drawn in copy k; copies up to `far` are looked at. */
export function cutCards(geo: THREE.BufferGeometry, map: THREE.Texture, o: { least: (k: number) => number; far: number; corners: number; leaf?: (u: number) => boolean }) {
  const mips = copies(map.image as ImageBitmap, o.far),
    I = geo.index!.array,
    uv = geo.attributes.uv as THREE.BufferAttribute,
    P = geo.attributes.position as THREE.BufferAttribute,
    lines = new Map<string, number[][]>(),
    corners: number[] = [],
    index: number[] = [];
  const line = (u0: number, v0: number, u1: number, v1: number) => {
    const key = [u0, v0, u1, v1].map((v) => v.toFixed(4)).join();
    let l = lines.get(key);
    if (!l) {
      const pts: number[][] = [];
      mips.forEach((m, k) => {
        const [t0, t1] = map.flipY ? [1 - v1, 1 - v0] : [v0, v1],
          put = (x: number, y: number) => {
            const s = Math.min(1, Math.max(0, (x / m.w - u0) / (u1 - u0))),
              t = Math.min(1, Math.max(0, (y / m.h - t0) / (t1 - t0)));
            pts.push([s, map.flipY ? 1 - t : t]);
          };
        for (let y = Math.floor(t0 * m.h); y < t1 * m.h; y++)
          for (let x = Math.floor(u0 * m.w); x < u1 * m.w; x++)
            /* half a dot more on every side: between two dots the picture is mixed */ if (m.a[y * m.w + x] >= o.least(k)) for (const [a, b] of [[-0.5, -0.5], [1.5, -0.5], [-0.5, 1.5], [1.5, 1.5]]) put(x + a, y + b); // prettier-ignore
      });
      lines.set(key, (l = pts.length ? fewer(hull(pts), o.corners, 1) : []));
    }
    return l;
  };
  const keep = (i: number) => corners.push(i, i, i, i, 1, 0, 0, 0) / 8 - 1;
  for (let k = 0; k < I.length; ) {
    const q = [...new Set(I.slice(k, k + 6))],
      u = q.map((i) => uv.getX(i)),
      v = q.map((i) => uv.getY(i)),
      [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)],
      at = [-1, -1, -1, -1];
    if (q.length === 4 && (!o.leaf || o.leaf(u1))) q.forEach((i, e) => { const a = (u[e] - u0) / (u1 - u0), b = (v[e] - v0) / (v1 - v0); if (Math.abs(a - Math.round(a)) + Math.abs(b - Math.round(b)) < 0.02) at[Math.round(a) + 2 * Math.round(b)] = i; }); // prettier-ignore
    if (at.includes(-1)) {
      for (let e = 0; e < 3; e++) index.push(keep(I[k++]));
      continue;
    }
    /* the two triangles as they are: the line between them runs from corner to corner; each side of it is cut by itself, so that a bent card keeps its bend */
    const rect = line(u0, v0, u1, v1),
      pos = at.map((i) => new THREE.Vector3().fromBufferAttribute(P, i)),
      off = pos[0].clone().add(pos[3]).sub(pos[1]).sub(pos[2]).length(),
      flat = off < 0.002 * pos[1].distanceTo(pos[0]),
      tris = [Array.from(I.slice(k, k + 3)), Array.from(I.slice(k + 3, k + 6))],
      side = (i: number) => at.indexOf(i);
    const add = (poly: number[][], tri: number[]) => {
      if (poly.length < 3) return;
      /* corner of the picture that this triangle lacks: 3 - it is opposite */ const T = tri.map(side),
        [A, B, C] = T.map((e) => [e & 1, e >> 1]),
        det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]),
        n0 = corners.length / 8,
        area = poly.reduce((s, a, i) => s + a[0] * poly[(i + 1) % poly.length][1] - a[1] * poly[(i + 1) % poly.length][0], 0),
        turned = area > 0 !== det > 0;
      for (const [s, t] of poly) {
        const b = ((s - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (t - A[1])) / det,
          c = ((B[0] - A[0]) * (t - A[1]) - (s - A[0]) * (B[1] - A[1])) / det;
        corners.push(tri[0], tri[1], tri[2], tri[0], 1 - b - c, b, c, 0);
      }
      for (let e = 1; e < poly.length - 1; e++) index.push(n0, n0 + (turned ? e + 1 : e), n0 + (turned ? e : e + 1));
    };
    if (flat) add(rect, tris[0]);
    else {
      const both = tris[0].filter((i) => tris[1].includes(i)).map(side),
        rising = both.includes(0) /* from corner 0 to 3 */,
        d = ([s, t]: number[]) => (rising ? s - t : s + t - 1);
      for (const tri of tris) {
        const own = side(tri.find((i) => !both.includes(side(i)))!),
          sg = Math.sign(d([own & 1, own >> 1])),
          poly: number[][] = [];
        rect.forEach((a, i) => {
          const b = rect[(i + 1) % rect.length],
            [x, y] = [d(a) * sg, d(b) * sg];
          if (x >= 0) poly.push(a);
          if (x > 0 !== y > 0 && x !== y && x !== 0 && y !== 0) poly.push([0, 1].map((e) => a[e] + ((b[e] - a[e]) * x) / (x - y)));
        });
        add(poly, tri);
      }
    }
    k += 6;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
    if ((a as unknown as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
      out.setAttribute(name, a);
      continue;
    }
    const n = a.itemSize,
      to = new Float32Array((corners.length / 8) * n);
    for (let i = 0, k = 0; k < corners.length; k += 8) for (let e = 0; e < n; e++, i++) for (let w = 0; w < 3; w++) to[i] += a.getComponent(corners[k + w], e) * corners[k + 4 + w];
    out.setAttribute(name, new THREE.BufferAttribute(to, n));
  }
  out.setIndex(index);
  out.name = geo.name;
  return out;
}
