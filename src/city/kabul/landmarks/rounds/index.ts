/** Squares and bridges of Kabul with what stands on them. Sources, measures and guesses: plan.ts. */
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import type { P, V } from '../../../brick/mesh';
import { shrubs, type ShrubKind } from '../../../shrub';
import { Bars, Faces } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import { frame, globe } from './globe';
import { CLOCK, DEPOT, GLOBE, ISLES, MID, QAZI, SOKHTA, type Isle } from './plan';
import { BLOCKS } from './shape';
const level = ({ at, ground: [g, e, s] }: Isle, x: number, z: number) => g + e * (x - at[0]) + s * (z - at[1]),
  ring = ([x, z]: P, r: number, i: number, n: number, y: (x: number, z: number) => number): V => {
    const [X, Z] = [x + Math.sin((i / n) * 2 * Math.PI) * r, z + Math.cos((i / n) * 2 * Math.PI) * r];
    return [X, y(X, Z), Z];
  },
  SQUARE = ISLES.find((o) => o.id === 'mahmud')!;
/** Low shrubs and roses in the planted rings; their places are a rule. */
const green = () =>
  ISLES.flatMap((o) =>
    (o.shrubs ?? []).flatMap(([n, j]) => {
      const [r0, r1] = o.rings[j];
      return Array.from({ length: n }, (_, i) => {
        const d = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2 + j) * 43758.5) % 1,
          a = (i + d(1) * 0.6) / n,
          r = r1 + 0.5 + (r0 - r1 - 1) * Math.sqrt(d(2)),
          x = o.at[0] + Math.sin(a * 2 * Math.PI) * r,
          z = o.at[1] + Math.cos(a * 2 * Math.PI) * r;
        if (o.ways?.at.some((t) => Math.abs(((a - t + 1.5) % 1) - 0.5) * 2 * Math.PI * r < o.ways!.w / 2 + 0.5)) return null;
        if (Math.hypot(x - CLOCK.at[0], z - CLOCK.at[1]) < 4.6 || Math.hypot(x - CLOCK.at[0] + 5, z - CLOCK.at[1]) < 2.6) return null;
        return [x, level(o, x, z) + o.kerb - 0.1, z, 0.32 + 0.3 * d(3), i % 3 ? 'bush' : 'rose'] as [number, number, number, number, ShrubKind];
      }).filter((q) => q !== null);
    }),
  );
/** Silver posts with balls and three rails on the kerb of Mahmud Khan; open to the tower's side, where the kerb meets its foot. */
function railing() {
  const q = { id: 'mahmud khan rail', bars: new Bars(), faces: new Faces(), far: 260 },
    n = 24,
    { bars, faces } = q,
    at = (i: number, h: number): V => {
      const p = ring(SQUARE.at, 7.32, i, n, (x, z) => level(SQUARE, x, z) + SQUARE.kerb);
      return [p[0], p[1] + h, p[2]];
    },
    free = (i: number) => Math.hypot(at(i, 0)[0] - CLOCK.at[0], at(i, 0)[2] - CLOCK.at[1]) > 3.9;
  for (let i = 0; i < n; i++) {
    if (!free(i)) continue;
    bars.bar(at(i, -0.05), at(i, 1.15), 0.035, 'zinc');
    faces.turned(at(i, 1.2), [0, 1, 0], [[-0.07, 0], [0, 0.07], [0.07, 0]], 'zinc', 8);
    if (!free(i + 1)) continue;
    for (const h of [0.25, 0.65, 1]) bars.bar(at(i, h), at(i + 1, h), 0.022, 'zinc');
    for (let k = 1; k < 6; k++) bars.bar(at(i + k / 6, 0.25), at(i + k / 6, 0.65), 0.012, 'zinc');
  }
  return q;
}
export function create(g: Game): System {
  const [x, z] = GLOBE.at,
    deck = () => GLOBE.y + GLOBE.deck,
    look = ([X, Z]: P, dx: number, dz: number, y: number): [number, number, number, number] => [X + dx, Z + dz, y, Math.atan2(-dx, -dz)];
  let draws: (() => void)[] = [],
    turn = (_: number) => {},
    plants: ReturnType<typeof shrubs> | null = null;
  const s = sight(g, {
    id: 'rounds',
    blocks: BLOCKS,
    mid: MID,
    spots: {
      dahan_bagh: look(GLOBE.at, 24, 14, GLOBE.y),
      mahmud_khan: look(CLOCK.at, -16, 20, CLOCK.y),
      bagh_qazi: look(QAZI.at, 8, 26, QAZI.y),
      pul_nejat: look(SOKHTA[0].a, 30, 34, SOKHTA[0].y),
      milli_bus: look(DEPOT.at, -14, -18, DEPOT.y[0]),
      ...Object.fromEntries(ISLES.filter((o) => o.id !== 'mahmud').map((o) => ['isle_' + o.id, look(o.at, o.rings[0][0] + 9, 6, o.ground[0])])),
    },
    rails: Array.from({ length: 16 }, (_, i) => [ring([x, z], GLOBE.r - 0.25, i, 16, deck), ring([x, z], GLOBE.r - 0.25, i + 1, 16, deck), 1]),
    then() {
      plants = shrubs(g, green());
      g.scene.add(plants.group);
    },
  });
  return {
    name: 'rounds',
    async init() {
      draws = [steel(g, GLOBE.at, [frame()], []), steel(g, CLOCK.at, [railing()], [])];
      [turn] = await Promise.all([globe(g), s.init?.()]);
    },
    update(dt) {
      s.update?.(dt);
      turn(dt);
      for (const d of draws) d();
      plants?.update();
    },
  };
}
