/** Pipes along the ridge road, the fence on the terrace wall and the lamps at the doors. */
import type { Bars, Faces, Lamp, V } from '../../../steel/bars';
import { HUTS, ROUND, TERRACE, type P } from './plan';
/** A pipe railing on the valley side of the road, to the north of it. */
export function rail(B: Bars, road: [number, number, number][], off: number) {
  const l = road.map((p, i): V => {
    const a = road[Math.max(0, i - 1)],
      b = road[Math.min(road.length - 1, i + 1)],
      s = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    let n: P = [(b[2] - a[2]) / s, -(b[0] - a[0]) / s];
    if (n[1] > 0) n = [-n[0], -n[1]];
    return [p[0] + n[0] * off, p[1] - 0.1, p[2] + n[1] * off];
  });
  const up = (p: V, y: number): V => [p[0], p[1] + y, p[2]];
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]],
      n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4));
    for (const y of [0.55, 1.05]) B.bar(up(a, y), up(b, y), 0.025, 'zinc');
    for (let k = 0; k < n; k++) {
      const p = [0, 1, 2].map((q) => a[q] + ((b[q] - a[q]) * k) / n) as V;
      B.bar(up(p, -0.4), up(p, 1.05), 0.03, 'zinc');
    }
  }
}
/** Posts that lean out at the top, three lines of barbed wire, and wire mesh below as a few crossing lines. */
export function fence(B: Bars, l: P[], y: number) {
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]],
      s = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(s / 2.5)),
      at = (t: number, h: number): V => [a[0] + (b[0] - a[0]) * t, y + h, a[1] + (b[1] - a[1]) * t];
    for (let k = 0; k < n; k++) B.bar(at(k / n, -0.1), at(k / n, 2.1), 0.028, 'zinc');
    for (const h of [0.1, 1.6]) B.bar(at(0, h), at(1, h), 0.012, 'zinc');
    for (const h of [1.75, 1.9, 2.05]) B.bar(at(0, h), at(1, h), 0.004, 'rust');
    const m = Math.round(s / 0.16);
    for (let k = -9; k < m; k++)
      for (const f of [0, 1]) {
        const t0 = Math.max(0, k),
          t1 = Math.min(m, k + 9);
        if (t1 <= t0) continue;
        const h = (t: number) => 0.1 + (1.5 * (f ? 9 - (t - k) : t - k)) / 9;
        B.bar(at(t0 / m, h(t0)), at(t1 / m, h(t1)), 0.0022, 'zinc');
      }
  }
}
/** One warm lamp at every third hut, some at the television's house and round the round one. */
export function doors(L: Lamp[]) {
  const warm = (x: number, y: number, z: number, size = 0.8) => L.push({ at: [x, y, z], red: false, blink: 0, size });
  HUTS.forEach((h, i) => {
    if (i % 3 === 0) warm(h.p[0], h.hi + 2.7, h.p[1]);
  });
  for (const k of [0, 3, 6, 9]) warm(TERRACE.p[k][0], TERRACE.y + 3, TERRACE.p[k][1]);
  for (let i = 0; i < 6; i++) warm(ROUND.c[0] + Math.sin(i * 1.047) * 13.2, ROUND.roof - 0.4, ROUND.c[1] + Math.cos(i * 1.047) * 13.2, 0.7);
}
/** A dish on three legs, its face up to the sky. */
export function stand(B: Bars, F: Faces, [x, y, z, r, turn]: [number, number, number, number, number]) {
  const g = turn * 2 * Math.PI,
    c: V = [x, y + r + 0.55, z],
    w: V = [Math.sin(g), 0.55, Math.cos(g)],
    s = Math.hypot(...w);
  F.turned(c, w, [[-0.3 * r, 0.1], [-0.26 * r, r * 0.4], [-0.12 * r, r * 0.75], [0.1 * r, r]], 'white', 18);
  F.turned([c[0] + (w[0] / s) * r * 0.1, c[1] + (w[1] / s) * r * 0.1, c[2] + (w[2] / s) * r * 0.1], w, [[0, r], [-0.2 * r, r * 0.72], [-0.33 * r, r * 0.38], [-0.37 * r, 0]], 'white', 18);
  const horn = [0, 1, 2].map((k) => c[k] + (w[k] / s) * r * 0.85) as V;
  for (let k = 0; k < 3; k++) {
    const a = g + (k / 3) * 2 * Math.PI,
      foot: V = [x + Math.sin(a) * r * 0.62, y - 0.3, z + Math.cos(a) * r * 0.62];
    B.bar(foot, [c[0] - (w[0] / s) * r * 0.3, c[1] - (w[1] / s) * r * 0.3, c[2] - (w[2] / s) * r * 0.3], 0.05, 'zinc');
    B.bar([c[0] + Math.sin(a) * r * 0.8, c[1] + 0.05, c[2] + Math.cos(a) * r * 0.8], horn, 0.018, 'zinc');
  }
}
