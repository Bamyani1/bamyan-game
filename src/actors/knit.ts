import * as THREE from 'three';
import { even } from './even';

/** How far a jumper stands off the shirt, by the height over its lower edge, in metres: a tight ribbed band, and the wool falling over it. */
const SHAPE: [number, number][] = [
    [0, 0.008],
    [0.05, 0.007],
    [0.068, 0.016],
    [0.11, 0.014],
    [0.24, 0],
  ],
  CUTS = [0, 0.05, 0.068, 0.11];
const off = (h: number) => {
  for (let i = 1; i < SHAPE.length; i++)
    if (h < SHAPE[i][0]) {
      const [a, p] = SHAPE[i - 1],
        [b, q] = SHAPE[i],
        t = Math.max(0, (h - a) / (b - a));
      return p + (q - p) * t;
    }
  return 0;
};
const made = new WeakMap<object, Map<string, THREE.BufferGeometry>>();
/** The body with its jumper as cloth of its own: it ends at the height `hem` with a turned edge, and the shirt goes on under it. Once for each body. */
export function jumper(g: THREE.BufferGeometry, hem: number): THREE.BufferGeometry {
  const at = g.attributes.position,
    ix = g.index!,
    id = `${ix.count}:${hem.toFixed(3)}`;
  let by = made.get(at);
  if (!by) made.set(at, (by = new Map()));
  const old = by.get(id);
  if (old) return old;
  const names = Object.keys(g.attributes).filter((k) => k !== 'skinIndex' && k !== 'skinWeight'),
    size = names.map((k) => g.attributes[k].itemSize),
    data = names.map((k, n) => {
      const a = g.attributes[k],
        o: number[] = [];
      for (let i = 0; i < a.count; i++) for (let c = 0; c < size[n]; c++) o.push(a.getComponent(i, c));
      return o;
    });
  const P = names.indexOf('position'),
    N = names.indexOf('normal'),
    B = names.indexOf('aBd'),
    si = g.attributes.skinIndex,
    sw = g.attributes.skinWeight,
    bones: [number, number][][] = [];
  let count = at.count;
  for (let i = 0; i < count; i++) {
    const l: [number, number][] = [];
    for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > 0) l.push([si.getComponent(i, c), sw.getComponent(i, c)]);
    bones.push(l);
  }
  const y = (i: number) => data[B][i * 4 + 1],
    cloth = (i: number) => Math.abs(data[B][i * 4 + 3]) < 0.5;
  const mix = (a: number, b: number, t: number) => {
    names.forEach((_, n) => {
      for (let c = 0; c < size[n]; c++) data[n].push(data[n][a * size[n] + c] * (1 - t) + data[n][b * size[n] + c] * t);
    });
    const w = new Map<number, number>();
    for (const [j, v] of bones[a]) w.set(j, v * (1 - t));
    for (const [j, v] of bones[b]) w.set(j, (w.get(j) ?? 0) + v * t);
    bones.push([...w].sort((p, q) => q[1] - p[1]).slice(0, 4));
    return count++;
  };
  // cut the cloth along the lines where its shape changes
  let up: number[] = [];
  const low: number[] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    (t.every(cloth) && t.some((k) => y(k) > hem) ? up : low).push(...t);
  }
  for (const c of CUTS) {
    const h = hem + c,
      seen = new Map<string, number>(),
      next: number[] = [],
      cut = (a: number, b: number) => {
        const k = a < b ? `${a},${b}` : `${b},${a}`;
        let v = seen.get(k);
        if (v === undefined) {
          v = mix(a, b, (h - y(a)) / (y(b) - y(a)));
          data[B][v * 4 + 1] = h;
          seen.set(k, v);
        }
        return v;
      };
    for (let i = 0; i < up.length; i += 3) {
      const t = [up[i], up[i + 1], up[i + 2]],
        s = t.map((k) => (Math.abs(y(k) - h) < 1e-4 ? 0 : y(k) > h ? 1 : -1)),
        poly: Record<1 | -1, number[]> = { 1: [], [-1]: [] };
      for (let k = 0; k < 3; k++) {
        const a = t[k],
          b = t[(k + 1) % 3],
          p = s[k],
          q = s[(k + 1) % 3];
        if (p >= 0) poly[1].push(a);
        if (p <= 0) poly[-1].push(a);
        if (p * q < 0) {
          const v = cut(a, b);
          poly[1].push(v);
          poly[-1].push(v);
        }
      }
      for (const d of [1, -1] as const) {
        const l = poly[d],
          to = c === 0 && d < 0 ? low : next;
        if (s.every((v) => v === 0) ? d > 0 : s.some((v) => v === d)) for (let k = 2; k < l.length; k++) to.push(l[0], l[k - 1], l[k]);
      }
    }
    up = next;
  }
  // the shirt goes on a little way under the wool
  const under = new Map<number, number>(),
    twin = (i: number, m: Map<number, number>) => {
      let v = m.get(i);
      if (v === undefined) m.set(i, (v = mix(i, i, 0)));
      return v;
    };
  for (let i = 0; i < up.length; i += 3) {
    const t = [up[i], up[i + 1], up[i + 2]];
    if (t.every((k) => y(k) < hem + 0.051 && Math.abs(data[B][k * 4]) < 0.26))
      for (const k of t) {
        const v = twin(k, under);
        data[B][v * 4 + 1] = Math.min(y(k), hem - 0.0035);
        low.push(v);
      }
  }
  // out along the normal; `scale` because the points are kept as whole numbers in a box
  const scale = [0, 1, 2].map((c) => {
    let a = 1e9,
      b = -1e9,
      p = 1e9,
      q = -1e9;
    for (let i = 0; i < at.count; i++) {
      const v = data[P][i * 3 + c],
        w = data[B][i * 4 + c];
      a = Math.min(a, v);
      b = Math.max(b, v);
      p = Math.min(p, w);
      q = Math.max(q, w);
    }
    return (b - a) / (q - p);
  });
  const wool = new Map<number, number>(),
    nk = size[N],
    push = (v: number, d: number, tilt: number) => {
      const n = [0, 1, 2].map((c) => data[N][v * nk + c]),
        l = Math.hypot(n[0], n[1], n[2]) || 1;
      n.forEach((q, c) => {
        data[P][v * 3 + c] += (q / l) * d * scale[c];
      });
      n[1] -= tilt * l;
      const m = Math.hypot(n[0], n[1], n[2]) || 1;
      n.forEach((q, c) => {
        data[N][v * nk + c] = q / m;
      });
    };
  up = up.map((i) => {
    const fresh = !wool.has(i),
      v = twin(i, wool);
    if (fresh) {
      const h = y(i) - hem,
        x = Math.abs(data[B][i * 4]),
        k = 1 - Math.min(1, Math.max(0, (x - 0.22) / 0.04));
      if (h < 0.003) data[B][v * 4 + 1] = hem + 0.0035;
      if (h < 0.24 && k > 0) push(v, off(h) * k, k * (h < 0.002 ? 0.5 : (off(h + 0.012) - off(Math.max(0, h - 0.012))) / 0.024));
    }
    return v;
  });
  // the turned edge: from the outside of the band back to the shirt
  const back = new Map<number, number>(),
    edge = new Set<number>();
  for (const [i, v] of wool) if (Math.abs(y(i) - hem) < 1e-4) edge.add(v);
  const from = new Map([...wool].map(([i, v]) => [v, i])),
    lip: number[] = [],
    turn = (v: number, inner: boolean) => {
      const key = inner ? -v - 1 : v;
      let w = back.get(key);
      if (w === undefined) {
        w = mix(inner ? from.get(v)! : v, inner ? from.get(v)! : v, 0);
        data[B][w * 4 + 1] = hem + 0.0035;
        if (inner) data[P][w * 3 + 1] += 0.004 * scale[1];
        [0, -1, 0].forEach((q, c) => {
          data[N][w! * nk + c] = q;
        });
        back.set(key, w);
      }
      return w;
    };
  for (let i = 0; i < up.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = up[i + k],
        b = up[i + ((k + 1) % 3)];
      if (edge.has(a) && edge.has(b)) lip.push(turn(b, false), turn(a, false), turn(a, true), turn(b, false), turn(a, true), turn(b, true));
    }
  const o = new THREE.BufferGeometry();
  names.forEach((k, n) => o.setAttribute(k, new THREE.BufferAttribute(new Float32Array(data[n]), size[n])));
  const oi = new Uint16Array(count * 4),
    ow = new Float32Array(count * 4);
  bones.forEach((l, i) => {
    const s = l.reduce((a, b) => a + b[1], 0) || 1;
    l.forEach(([j, w], c) => {
      oi[i * 4 + c] = j;
      ow[i * 4 + c] = w / s;
    });
  });
  o.setAttribute('skinIndex', new THREE.BufferAttribute(oi, 4));
  o.setAttribute('skinWeight', new THREE.BufferAttribute(ow, 4));
  o.setIndex([...low, ...up, ...lip]);
  o.boundingSphere = g.boundingSphere;
  o.boundingBox = g.boundingBox;
  even(o, true);
  by.set(id, o);
  return o;
}
