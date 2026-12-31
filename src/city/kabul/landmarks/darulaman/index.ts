/**
 * Young trees and low shrubs on the middle strip of Darulaman Road, from Deh Mazang to the south edge of the map.
 * Real: the municipality planted hundreds of saplings of several kinds in the planters of this road (km.gov.af/?p=14178) and waters them there; the open satellite picture of 2022 shows the green strip.
 * Guesses: that so many of them are pines, their spacing of 7 m and their height. The 2,200 pines that it reports (km.gov.af/?p=14862) stand on another, new road in district 6, outside the map.
 * strip.json: x, z and ground of each tree, on the middle line between the two carriageways of the map where the strip is wide enough and no street crosses.
 */
import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { shrubs, type ShrubKind } from '../../../shrub';
import strip from './strip.json';
export function create(g: Game): System {
  const T = strip as [number, number, number][],
    low: [number, number, number, number, ShrubKind][] = [];
  T.forEach(([x, z, y], i) => {
    const n = T[i + 1];
    if (!n || Math.hypot(n[0] - x, n[1] - z) > 9) return;
    for (let k = 1; k < 4; k++) low.push([x + ((n[0] - x) * k) / 4, y + ((n[2] - y) * k) / 4, z + ((n[1] - z) * k) / 4, 0.5 + ((i * 3 + k * 5) % 7) / 20, 'bush']);
  });
  const green = [pines(g, T.map(([x, z, y], i) => [x, y, z, 2 + ((i * 7) % 11) / 6]), 420), shrubs(g, low)];
  return {
    name: 'darulaman',
    init() {
      for (const t of green) g.scene.add(t.group);
    },
    update() {
      for (const t of green) t.update();
    },
  };
}
