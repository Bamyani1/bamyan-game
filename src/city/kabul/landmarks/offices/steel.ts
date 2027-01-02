/** Mast and dishes of the television, floodlights of the cricket ground. Places and heights are guesses: plan.ts. */
import { Bars, Faces, mast, type Lamp, type V } from '../../../steel/bars';
import type { Group } from '../../../steel/draw';
import { CRICKET, MAST } from './plan';
/** A dish on a stand, looking up to the south. */
function dish(F: Faces, B: Bars, x: number, z: number, y: number, r: number) {
  const at: V = [x, y + r + 0.9, z],
    way: V = [0.25, 0.9, 1];
  F.box([x, y + 0.2, z], 0.7, 0.5, 0.7, 0, 'concrete');
  B.bar([x, y + 0.6, z], at, 0.11, 'zinc');
  F.turned(at, way, [[0, 0.06], [0.06 * r, r * 0.4], [0.17 * r, r * 0.75], [0.3 * r, r]], 'white', 20);
  F.turned(at, way, [[0.32 * r, r], [0.2 * r, r * 0.75], [0.09 * r, r * 0.4], [0.03 * r, 0.02]], 'white', 20);
  const l = Math.hypot(...way),
    tip = way.map((v, i) => at[i] + (v / l) * r * 0.9) as V;
  for (let i = 0; i < 3; i++) {
    const g = (i / 3) * 2 * Math.PI;
    B.bar([x + Math.cos(g) * r * 0.8, at[1] + Math.sin(g) * r * 0.55 + 0.1, z - Math.sin(g) * r * 0.5 + 0.2], tip, 0.025, 'zinc');
  }
}
export function aerials(lamps: Lamp[]): Group[] {
  const tv: Group = { id: 'offices television', bars: new Bars(), faces: new Faces() },
    sport: Group = { id: 'offices floodlights', bars: new Bars(), faces: new Faces() };
  const [x, z] = MAST.at;
  mast(tv.bars, tv.faces, lamps, { x, z, y: MAST.y, h: MAST.h, foot: 4.2, top: 1, straight: 0.8, bands: ['red', 'white', 'red', 'white', 'red', 'white', 'red'], dishes: [[0.55, 0.1, 0.9], [0.66, 0.45, 0.7], [0.72, 0.8, 0.7]], panels: [3, 0.9], whips: 6, blink: 1.6 });
  for (const [a, b, r] of MAST.dishes) dish(tv.faces, tv.bars, a, b, MAST.y, r);
  for (const [a, b] of CRICKET.masts) {
    const H = 30,
      y = CRICKET.y - 1.5,
      way = Math.atan2(CRICKET.wicket[0] - a, CRICKET.wicket[1] - b),
      [s, c] = [Math.sin(way), Math.cos(way)],
      p = (u: number, h: number, d: number): V => [a + c * u + s * d, y + h, b - s * u + c * d];
    mast(sport.bars, sport.faces, [], { x: a, z: b, y, h: H, foot: 1.8, top: 0.8, bands: ['zinc'] });
    for (let j = 0; j < 4; j++) {
      sport.bars.bar(p(-2.6, H + 0.2 + j * 0.9, 0), p(2.6, H + 0.2 + j * 0.9, 0), 0.05, 'zinc');
      for (let i = 0; i < 5; i++) {
        const [u, h] = [-2.2 + i * 1.1, H + 0.2 + j * 0.9];
        sport.faces.face([p(u - 0.4, h - 0.3, 0.2), p(u + 0.4, h - 0.3, 0.2), p(u + 0.4, h + 0.3, 0.45), p(u - 0.4, h + 0.3, 0.45)], 'white', 0.8);
        sport.faces.face([p(u + 0.4, h - 0.3, 0.17), p(u - 0.4, h - 0.3, 0.17), p(u - 0.4, h + 0.3, 0.42), p(u + 0.4, h + 0.3, 0.42)], 'dark', 2);
      }
    }
  }
  return [tv, sport];
}
