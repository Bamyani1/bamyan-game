import * as THREE from 'three';
/** Leaf pictures lie in columns 2 to 4 of a sheet of 4 x 4. Outlines: x, y, x, y ... in 512ths of a picture, column by column (tools/props/leaf_outline.py). */
const SIDE = 512;
/** How far the fourth corner of a card may lie off its plane, in card widths. */ const FLAT = 0.01;
const within = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
/** The same tree with its leaf cards cut to the outline of the leaves. Two thirds of a card are empty, ten cards lie behind each other, and the graphics chip works for every dot of them. */
export function cutLeaves(geo: THREE.BufferGeometry, outlines: number[][]) {
  const I = geo.index!.array,
    names = Object.keys(geo.attributes),
    uv = geo.attributes.uv as THREE.BufferAttribute,
    P = geo.attributes.position as THREE.BufferAttribute,
    /** each new corner: four old ones, and how much of each */ corners: number[] = [],
    index: number[] = [],
    kept = new Map<number, number>();
  const old = (i: number) => {
    let n = kept.get(i);
    if (n === undefined) {
      kept.set(i, (n = corners.length / 8));
      corners.push(i, i, i, i, 1, 0, 0, 0);
    }
    return n;
  };
  for (let k = 0; k < I.length;) {
    const c = card(k);
    if (!c) {
      for (let e = 0; e < 3; e++) index.push(old(I[k++]));
      continue;
    }
    const line = outlines[(c.x - 1) * 4 + c.y],
      n = line.length / 2,
      n0 = corners.length / 8;
    for (let e = 0; e < n; e++) {
      const s = within(line[e * 2] / SIDE, c.left, c.right),
        t = within(line[e * 2 + 1] / SIDE, c.top, c.bottom);
      corners.push(...c.at, (1 - s) * (1 - t), s * (1 - t), (1 - s) * t, s * t);
    }
    for (let e = 1; e < n - 1; e++) index.push(n0, n0 + (c.turned ? e + 1 : e), n0 + (c.turned ? e : e + 1));
    k += 6;
  }
  /** The two triangles from k on, if they are one flat leaf card: its corners in the order of the picture. */
  function card(k: number) {
    if (k + 6 > I.length) return null;
    const q = [...new Set(I.slice(k, k + 6))];
    if (q.length !== 4) return null;
    const u = q.map((i) => uv.getX(i) * 4),
      v = q.map((i) => uv.getY(i) * 4),
      x = Math.round(Math.min(...u)),
      y = Math.round(Math.min(...v)),
      at = [-1, -1, -1, -1];
    if (x < 1) return null;
    for (let e = 0; e < 4; e++) {
      if (Math.abs(u[e] - Math.round(u[e])) + Math.abs(v[e] - Math.round(v[e])) > 0.03) return null;
      at[Math.round(u[e]) - x + 2 * (Math.round(v[e]) - y)] = q[e];
    }
    if (at.length !== 4 || at.includes(-1)) return null;
    let off = 0,
      wide = 0;
    for (let e = 0; e < 3; e++) {
      const [a, b, c, d] = at.map((i) => P.getComponent(i, e));
      off += (a + d - b - c) ** 2;
      wide += (b - a) ** 2;
    }
    if (off > wide * FLAT * FLAT) return null;
    const [a, b, c] = [I[k], I[k + 1], I[k + 2]],
      turn = (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) - (uv.getX(c) - uv.getX(a)) * (uv.getY(b) - uv.getY(a));
    /* a card leaves out the outermost dots of its picture */
    return { at, x, y, turned: turn < 0, left: Math.min(...u) - x, right: Math.max(...u) - x, top: Math.min(...v) - y, bottom: Math.max(...v) - y };
  }
  const out = new THREE.BufferGeometry(),
    count = corners.length / 8,
    C = new Float32Array(corners);
  for (const name of names) {
    const a = geo.attributes[name],
      row = a as THREE.InterleavedBufferAttribute,
      wide = row.isInterleavedBufferAttribute ? row.data.stride : a.itemSize,
      at = row.isInterleavedBufferAttribute ? row.offset : 0,
      raw = a.array,
      n = a.itemSize,
      to = new (raw.constructor as Float32ArrayConstructor)(count * n),
      whole = !(raw instanceof Float32Array);
    for (let i = 0, k = 0; i < to.length; k += 8)
      for (let e = 0; e < n; e++, i++) {
        let v = 0;
        for (let w = 0; w < 4; w++) v += raw[C[k + w] * wide + at + e] * C[k + 4 + w];
        to[i] = whole ? Math.round(v) : v;
      }
    out.setAttribute(name, new THREE.BufferAttribute(to, n, a.normalized));
  }
  out.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  out.name = geo.name;
  return out;
}
