/** The smallest shape with few corners round a cloud of points. */
type P = number[];
export function hull(points: P[]) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (row: P[]) => {
    const h: P[] = [];
    for (const p of row) {
      while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) <= (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0])) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(points), ...half(points.slice().reverse())];
}
/** Takes away the side whose neighbours, made longer until they meet, add least (as tools/props/leaf_outline.py does). The shape stays between lo and side. */
export function fewer(p: P[], k: number, side: number, lo = 0) {
  p = p.slice();
  while (p.length > k) {
    let best: [number, number, P] | null = null;
    for (let i = 0; i < p.length; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((e) => p[(i + e + p.length) % p.length]),
        [x, y] = [
          [b[0] - a[0], b[1] - a[1]],
          [c[0] - d[0], c[1] - d[1]],
        ],
        det = x[0] * y[1] - x[1] * y[0];
      if (Math.abs(det) < 1e-12) continue;
      const t = ((d[0] - a[0]) * y[1] - (d[1] - a[1]) * y[0]) / det,
        q = [a[0] + t * x[0], a[1] + t * x[1]];
      if (t <= 1 || Math.min(...q) < lo - 1e-9 || Math.max(...q) > side + 1e-9) continue;
      const more = Math.abs((q[0] - b[0]) * (c[1] - b[1]) - (c[0] - b[0]) * (q[1] - b[1]));
      if (!best || more < best[0]) best = [more, i, q];
    }
    if (!best) break;
    p[best[1]] = best[2];
    p.splice((best[1] + 1) % p.length, 1);
  }
  return p;
}
