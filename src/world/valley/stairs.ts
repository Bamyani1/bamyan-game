/** Stairs up the hillsides of a city of tiles, where the map has a way of steps. They follow the ground: a tread lasts as long as the ground stays under it, so gentle stretches get landings. Pure. */
import type { Road } from '../world';
import { TILE } from './format';
import { FACE, STONE, type Laid } from './walk';
const RISER = 0.17,
  /** a tread is at least so deep */ DEEP = 0.27,
  FINE = 0.09,
  CS = 64,
  H = TILE / 2;
export function stairs(roads: Road[], ground: (x: number, z: number) => number): Laid[] {
  const cells = new Map<number, { v: number[]; f: number[]; e: number[] }>();
  for (const r of roads) if (r.steps) climb(r.p, r.w / 2, ground, cells);
  return [...cells].flatMap(([cell, { v, f, e }]) => {
    const p = new Float32Array(v);
    return [
      { cell, kind: STONE, v: p, f: new Uint16Array(f) },
      { cell, kind: FACE, v: p, f: new Uint16Array(e) },
    ];
  });
}
function climb(p: number[], hw: number, ground: (x: number, z: number) => number, cells: Map<number, { v: number[]; f: number[]; e: number[] }>) {
  // points every few centimetres with the way to the right and the ground under the whole width
  const at: { x: number; z: number; nx: number; nz: number; y: number }[] = [];
  for (let q = 0; q + 5 < p.length; q += 3) {
    const dx = p[q + 3] - p[q],
      dz = p[q + 5] - p[q + 2],
      l = Math.hypot(dx, dz);
    if (l < 0.01) continue;
    const n = Math.max(1, Math.round(l / FINE)),
      nx = -dz / l,
      nz = dx / l;
    for (let k = at.length ? 1 : 0; k <= n; k++) {
      const x = p[q] + (dx * k) / n,
        z = p[q + 2] + (dz * k) / n;
      at.push({ x, z, nx, nz, y: Math.max(ground(x, z), ground(x + nx * hw, z + nz * hw), ground(x - nx * hw, z - nz * hw)) });
    }
  }
  if (at.length < 4) return;
  // at a bend the edges meet
  const turn = at.map((o, i) => {
    const a = at[Math.max(0, i - 6)],
      b = at[Math.min(at.length - 1, i + 6)],
      x = a.nx + o.nx + b.nx,
      z = a.nz + o.nz + b.nz,
      l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  });
  const level = at.map((o) => Math.ceil(o.y / RISER - 0.05)),
    runs: [number, number, number][] = [];
  for (let i = 0; i < at.length; i++) {
    const last = runs.at(-1);
    if (last && (last[2] === level[i] || (i - last[0]) * FINE < DEEP)) {
      last[1] = i;
      last[2] = Math.max(last[2], level[i]);
    } else runs.push([i, i, level[i]]);
  }
  const edge = (i: number, s: number): [number, number] => [at[i].x + turn[i][0] * hw * s, at[i].z + turn[i][1] * hw * s];
  runs.forEach(([a, b, n], q) => {
    const end = Math.min(at.length - 1, b + 1),
      y = n * RISER,
      m = at[(a + end) >> 1];
    if (Math.abs(m.x) >= H || Math.abs(m.z) >= H) return;
    const cell = Math.floor((m.z + H) / CS) * 16 + Math.floor((m.x + H) / CS);
    let c = cells.get(cell);
    if (!c) cells.set(cell, (c = { v: [], f: [], e: [] }));
    const put = (x: number, z: number, h = y) => c.v.push(x, h, z) / 3 - 1,
      /** an upright side seen from the right of a to b, as far down as `low` */ face = (A: [number, number], B: [number, number], low: number) => {
        for (let h = y; h > low; h -= 0.38) c.e.push(put(...A, h), put(...B, h));
      };
    // long landings follow the bends of the way
    for (let i = a; i < end; ) {
      const k = Math.min(end, i + 14),
        [R0, L0, R1, L1] = [edge(i, 1), edge(i, -1), edge(k, 1), edge(k, -1)],
        [e, f, g, h] = [put(...L0), put(...R0), put(...R1), put(...L1)],
        low = Math.min(ground(...R0), ground(...L0), ground(...R1), ground(...L1)) - 0.1;
      c.f.push(e, f, g, e, g, h);
      face(R0, R1, low);
      face(L1, L0, low);
      i = k;
    }
    const before = runs[q - 1]?.[2] ?? -1e9,
      after = runs[q + 1]?.[2] ?? -1e9,
      foot = (v: number, i: number) => (v < -1e8 ? at[i].y - 0.3 : v * RISER);
    if (before < n) face(edge(a, -1), edge(a, 1), foot(before, a));
    if (after < n) face(edge(end, 1), edge(end, -1), foot(after, end));
  });
}
