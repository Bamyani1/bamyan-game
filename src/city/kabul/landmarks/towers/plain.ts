/** A plain house from one line of houses.ts: ground floor, storeys in one of six looks, roof, name. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { prism, type Hole, type Mesh, type P, type V } from '../../../brick/mesh';
import { Frame, glass, letters } from '../kit';
import { flats, type Col } from './flats';
import { HOUSES, type Body, type House, type Side } from './houses';
import { boards, far, hut, railing, shops, span, tanks, wall, type Wall } from './parts';
const DIR: Record<Side, P> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0], ne: [0.7, -0.7], se: [0.7, 0.7], sw: [-0.7, 0.7], nw: [-0.7, -0.7] };
const turn = (r: P[]) => (r.reduce((s, a, i) => s + a[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * a[1], 0) > 0 ? [...r].reverse() : r);
const towards = (F: Wall, s: Side) => {
  const a = F(0, 0, 0),
    b = F(0, 0, 1);
  return (b[0] - a[0]) * DIR[s][0] + (b[2] - a[2]) * DIR[s][1];
};
/** The storeys of one side, from y0 up. */
function front(m: Mesh, F: Wall, b: Body, y0: number, n: number, st: number, top: number) {
  const L = F.len,
    near = m.lod < 2,
    pane = b.glass.endsWith('pane'),
    e = Math.min(2.4, L * 0.12),
    strip = (a0: number, a1: number, y: number, h: number, d = 0.05) => (pane ? glass(m, F, a0, a1, y, y + h, b.glass, 1.5, h, d) : far(m, F, a0, a1, y, h, Math.max(1, Math.round((a1 - a0) / 2.4)), b.glass, d));
  m.seed += 13;
  if (b.look === 'flats') {
    const k = Math.max(1, Math.round((L - 1.2) / 7.2)),
      w = (L - 1.2) / k,
      c: Col[] = [];
    for (let i = 0; i < k; i++) {
      const a = 0.6 + i * w;
      c.push({ k: i % 2 ? 'loggia' : 'bal', a: a + 0.5, b: a + w * 0.48 }, { k: 'win', a: a + w * 0.62, b: a + w * 0.88 });
    }
    flats(m, F, y0, st, b.G, [{ a: 0, b: L, s: b.wall, n, c, rail: b.trim }], b.glass === 'home' ? 'home' : 'office');
    m.sheet(F, 0, L, y0 + n * st, top, { skin: b.trim, foot: b.G });
    return;
  }
  if (b.look === 'curtain') {
    m.sheet(F, 0, L, y0, top, { skin: b.wall, foot: b.G, holes: near ? [span(e, L - e, y0 + 0.3, n * st - 0.9)].map((h) => ({ ...h, deep: 0.3, door: true, back: null })) : [] });
    glass(m, F, e, L - e, y0 + 0.3, y0 + n * st - 0.6, b.glass, 1.6, st / 2, near ? -0.3 : 0.05);
    if (m.lod < 3) for (let k = 1; k < n; k++) slab(m, F, e, L - e, y0 + k * st - 0.25, y0 + k * st + 0.15, near ? -0.3 : 0.04, near ? 0.06 : 0.12, b.trim, false);
    if (near) for (let i = 1, k = Math.round((L - 2 * e) / 8); i < k; i++) slab(m, F, e + ((L - 2 * e) * i) / k - 0.2, e + ((L - 2 * e) * i) / k + 0.2, y0 + 0.3, y0 + n * st - 0.6, -0.3, 0.1, b.wall);
    return;
  }
  const holes: Hole[] = [],
    count = Math.max(1, Math.floor((L - 1) / (b.look === 'hall' ? 9 : b.look === 'grid' ? 3.6 : 3.2))),
    w = (L - 1) / count;
  for (let k = 0; k < n; k++) {
    const y = y0 + k * st;
    if (b.look === 'ribbon') holes.push(span(e * 0.6, L - e * 0.6, y + 1, st - 1.7));
    else
      for (let i = 0; i < count; i++) {
        const a = 0.5 + (i + 0.5) * w;
        holes.push(b.look === 'hall' ? span(a - 1.4, a + 1.4, y + 0.6, st - 1.6) : b.look === 'grid' ? span(a - w / 2 + 0.3, a + w / 2 - 0.3, y + 0.9, st - 1.1) : span(a - 0.75, a + 0.75, y + 0.95, Math.min(1.6, st - 1.4)));
      }
  }
  if (near && !pane) m.sheet(F, 0, L, y0, top, { skin: b.wall, foot: b.G, holes: holes.map((h) => ({ ...h, deep: 0.18, back: b.glass, shade: 0.95 })) });
  else {
    m.sheet(F, 0, L, y0, top, { skin: b.wall, foot: b.G, holes: near ? holes.map((h) => ({ ...h, deep: 0.25, door: true, back: null })) : [] });
    if (near || b.look === 'hall') for (const h of holes) strip(h.a - h.w, h.a + h.w, h.y, h.h, near ? -0.25 : 0.05);
    else for (let k = 0; k < n; k++) strip(0.6, L - 0.6, y0 + k * st + 0.95, b.look === 'punch' ? 1.5 : st - 1.6);
  }
  if (m.lod > 2) return;
  if (b.look === 'ribbon') for (let k = 0; k <= n; k++) slab(m, F, 0, L, y0 + k * st - 0.35, y0 + k * st + 0.1, 0, 0.35, b.trim, false);
  if (b.look === 'grid') for (let i = 0; i <= count; i++) slab(m, F, 0.5 + i * w - 0.22, 0.5 + i * w + 0.22, y0, top, 0, 0.5, b.trim);
  if (b.look === 'punch' && near) for (const h of holes) slab(m, F, h.a - h.w - 0.15, h.a + h.w + 0.15, h.y - 0.14, h.y, 0, 0.16, b.trim);
  if (b.look === 'hall') slab(m, F, 0, L, y0 - 0.5, y0 + 0.1, 0, 0.9, b.trim, false);
}
function named(m: Mesh, F: Wall, b: Body, y: number) {
  const { t, size, hue, skin, board, down, high } = b.name!,
    lines = down ? [...t[0]] : t,
    step = size * (down ? 1.22 : 1.45),
    wide = Math.max(...lines.map((l) => l.length)) * size * 0.86,
    mid = down ? F.len - 2.2 : F.len / 2;
  const [a0, a1, y0, y1] = [mid - wide / 2 - 0.5, mid + wide / 2 + 0.5, y - 0.4, y + lines.length * step + 0.1];
  if (board) slab(m, F, a0, a1, y0, y1, 0.36, 0.55, board);
  /* over the roof: its back, on struts */
  if (high) {
    m.quad([F(a1, y0, 0.36), F(a0, y0, 0.36), F(a0, y1, 0.36), F(a1, y1, 0.36)], [0, 0, 9, 0, 9, 2, 0, 2], 'zinc');
    for (let a = a0 + 0.6; a < a1 && m.lod < 2; a += 2.6) slab(m, F, a, a + 0.12, y0 - 1, y1 - 0.4, 0, 0.35, 'zinc');
  }
  lines.forEach((l, i) => letters(m, F, l, mid - (l.length * size * 0.86) / 2 + size * 0.08, y + (lines.length - 1 - i) * step + 0.1, size, { d: 0.62, ...(board ? { skin: skin ?? (board === 'white' ? (hue === 'red' ? 'red' : hue === 'blue' ? 'blue' : 'teal') : 'gold') } : { hue }), stroke: 0.2 }));
}
function body(m: Mesh, b: Body) {
  const r = turn(b.p),
    { G, n, h } = b,
    g = b.g ?? 4.2,
    top = G + h,
    low = n < 2 ? 0 : g,
    st = (h - 0.9 - low) / Math.max(1, n < 2 ? 1 : n - 1),
    faces = r.map((a, i) => wall(a, r[(i + 1) % r.length]));
  for (const F of faces) {
    m.seed += 7;
    if (F.len < 3.4 || b.blind?.some((s) => towards(F, s) > 0.85)) {
      m.sheet(F, 0, F.len, G - 2, top, { skin: b.wall, foot: G });
      continue;
    }
    if (low) {
      m.sheet(F, 0, F.len, G - 2.5, G + g, { skin: b.wall, foot: G });
      if (!b.plain) shops(m, F, G, g - 0.1, b.wall, b.trim, b.glass.endsWith('pane') ? b.glass : 'tealpane');
      else {
        glass(m, F, 1.2, F.len - 1.2, G + 0.9, G + g - 0.9, 'tealpane', 1.8, 2.2, 0.04);
        for (let a = 1; a < F.len && m.lod < 3; a += 4.2) slab(m, F, a - 0.25, a + 0.25, G - 1, G + g - 0.4, 0, 0.3, b.trim);
        slab(m, F, 0, F.len, G + g - 0.45, G + g, 0, 0.45, b.trim, false);
      }
    } else m.sheet(F, 0, F.len, G - 2, G, { skin: b.wall, foot: G });
    front(m, F, b, G + low, Math.max(1, n - 1), st, top);
  }
  const roof = top - 0.9;
  prism(m, r, { y0: top - 0.05, roof, top: top + 0.05, skin: b.trim, roofSkin: b.roof ?? 'cement' });
  const A = faces[0],
    facing = (s: Side) => faces.reduce((p, q) => (towards(q, s) * Math.min(1, q.len / 12) > towards(p, s) * Math.min(1, p.len / 12) ? q : p));
  if (b.firms) {
    const F = facing(b.firms[0]);
    boards(m, F, F.len * b.firms[1], F.len * b.firms[2], G + g - 1, b.firms[3]);
  }
  for (const [a, d, w, l, t] of b.huts ?? []) hut(m, A, a, a + w, d - l, d, roof, t, b.wall, b.roof ?? 'cement');
  if (b.well) {
    const [x, z, u, v, t] = b.well,
      ring = new Frame([x, z], t).box(-u, u, -v, v);
    prism(m, ring, { y0: roof - 0.1, roof: roof + (b.lit ? 1.5 : 0.25), top: roof + (b.lit ? 1.5 : 1), skin: b.lit ? 'pane' : b.wall, roofSkin: b.lit ? 'bluepane' : 'dark' });
  }
  if (b.dome) {
    const [x, z, q] = b.dome;
    lathe(m, [x, z], roof, [[q, 0], [q, 1.2], [q * 0.86, 2.5], [q * 0.5, 3.6], [0, 4]], 'bluepane', [16, 12, 8, 6][m.lod]);
  }
  if (b.lights && m.lod < 3) {
    const K = faces.reduce((p, q) => (q.len > p.len ? q : p)),
      inside = (x: number, z: number) => r.reduce((c, p, i) => {
        const q = r[(i + 1) % r.length];
        return p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0] ? !c : c;
      }, false);
    for (let d = -5; d > -130; d -= b.lights * 1.2)
      for (let a = 4; a < K.len; a += b.lights) {
        const at = (u: number, v: number, y: number): V => K(a + u, roof + y, d - v),
          [x, , z] = at(1, 1, 0);
        if (![[-3, -3], [4, -3], [4, 4], [-3, 4]].every(([u, v]) => inside(at(u, v, 0)[0], at(u, v, 0)[2])) || (b.well && Math.hypot(x - b.well[0], z - b.well[1]) < Math.max(b.well[2], b.well[3]) + 2)) continue;
        m.quad([at(0, 0, 0), at(2.4, 0, 0), at(2.4, 0, 1.1), at(0, 0, 1.1)], [0, 0, 2, 0, 2, 1, 0, 1], b.glass);
        m.quad([at(0, 0, 1.1), at(2.4, 0, 1.1), at(2.4, 2, 0.02), at(0, 2, 0.02)], [0, 0, 2, 0, 2, 2, 0, 2], 'white');
      }
  }
  if (!b.lights && !b.roof) tanks(m, roof, [A(A.len * 0.3, 0, -4), A(A.len * 0.3 + 2, 0, -4)].map((v) => [v[0], v[2]]));
  if (b.roof && b.roof !== 'cement') for (const F of faces) if (F.len > 6) railing(m, F, 0.2, F.len - 0.2, top, -0.2, 0.7, 'tin', 1.6);
  if (b.name) {
    const F = facing(b.name.side),
      tall = b.name.down ? [...b.name.t[0]].length * b.name.size * 1.22 : b.name.t.length * b.name.size * 1.45;
    named(m, F, b, b.name.high ? top + 0.7 : b.name.y ? G + b.name.y : n > 4 && !b.name.board ? top - tall - (b.name.down ? 2 : 0.6) : b.name.board && n < 6 ? G + g + 0.3 : top - tall - 0.3);
  }
}
export const plain = (k: House) => (m: Mesh) => (HOUSES[k] as Body[]).forEach((b) => body(m, b));
