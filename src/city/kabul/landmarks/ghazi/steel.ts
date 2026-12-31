/** Floodlight masts of the stadium and the cables between them. The lamps stay dark: no match is on. */
import { Bars, Faces, mix, type V } from '../../../steel/bars';
import type { Group } from '../../../steel/draw';
import { AT, CABLES, MASTS, PITCH, toWorld } from './plan';
const H = 16.5;
export function floodlights(): Group[] {
  const q: Group = { id: 'ghazi masts', bars: new Bars(), faces: new Faces() };
  for (const [u, v] of MASTS) {
    const [x, z] = toWorld(u, v),
      [cx, cz] = toWorld(PITCH.u + (u - PITCH.u) * 0.35, PITCH.v),
      way = Math.atan2(cx - x, cz - z),
      half = (t: number) => mix(0.36, 0.17, t),
      leg = (i: number, t: number): V => {
        const a = way + Math.PI / 4 + (i * Math.PI) / 2;
        return [x + Math.sin(a) * half(t) * Math.SQRT2, AT.y + 0.4 + t * (H - 0.4), z + Math.cos(a) * half(t) * Math.SQRT2];
      },
      n = 26;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 4; i++) {
        q.bars.bar(leg(i, j / n), leg(i, (j + 1) / n), 0.026, 'zinc');
        q.bars.bar(leg(i + (j & 1), j / n), leg(i + 1 - (j & 1), (j + 1) / n), 0.012, 'zinc');
        q.bars.bar(leg(i, (j + 1) / n), leg(i + 1, (j + 1) / n), 0.012, 'zinc');
      }
    q.faces.box([x, AT.y + 0.1, z], 0.55, 0.32, 0.55, way, 'concrete');
    const s = [Math.cos(way), -Math.sin(way)],
      f = [Math.sin(way), Math.cos(way)],
      p = (a: number, y: number, d: number): V => [x + s[0] * a + f[0] * d, AT.y + y, z + s[1] * a + f[1] * d];
    q.bars.bar(p(-0.95, H + 0.05, 0), p(0.95, H + 0.05, 0), 0.045, 'zinc');
    for (const a of [-0.62, 0.62]) {
      /* a square lamp that looks down at the pitch: dark housing, pale glass */
      const c = (b: number, h: number, d: number): V => p(a + b, H + 0.45 + h * 0.8 - d * 0.6, d * 0.8 + h * 0.6 * 0.9),
        w = 0.4,
        g = 0.34,
        front: V[] = [c(-w, -g, 0.2), c(w, -g, 0.2), c(w, g, 0.2), c(-w, g, 0.2)],
        back: V[] = [c(-w * 0.6, -g * 0.6, -0.16), c(w * 0.6, -g * 0.6, -0.16), c(w * 0.6, g * 0.6, -0.16), c(-w * 0.6, g * 0.6, -0.16)];
      q.faces.face(front, 'white', 0.75);
      q.faces.face([...back].reverse(), 'dark', 2);
      for (let i = 0; i < 4; i++) q.faces.face([back[i], back[(i + 1) % 4], front[(i + 1) % 4], front[i]], 'dark', 2);
      q.bars.bar(p(a, H, 0), p(a, H + 0.4, 0), 0.03, 'zinc');
    }
  }
  for (const [a, b, ha, hb] of CABLES) {
    const [p, r] = [toWorld(...a), toWorld(...b)];
    for (const o of [0, 0.25]) q.bars.wire([p[0], AT.y + ha - o, p[1]], [r[0], AT.y + hb - o, r[1]], 0.5 + o + Math.hypot(p[0] - r[0], p[1] - r[1]) * 0.018, 0.011, 'dark', 10);
  }
  return [q];
}
