/** A city of tiles alone: no hand-made square. */
import type { City, Place, Street } from './types';
/** The parts of main.ts that run there; the others stand on Bamyan's town. */
export const MODULES = ['ground', 'valley', 'nature', 'town', 'landmarks', 'animals', 'player', 'npcs', 'vehicles', 'audio', 'ui', 'missions'];
type Frame = City['frame'];
const xz = (f: Frame, lat: number, lon: number): [number, number] => [
  (lon - f.lon) * 111320 * Math.cos((f.lat * Math.PI) / 180) - 2048 + 1024 * f.i,
  (f.lat - lat) * 110940 - 2048 + 1024 * f.k,
];
/** level.json of a city (tools/city/level.mjs) in its metres. */
export function levelOf(
  f: Frame,
  L: {
    streets: { id: string; en: string; fa: string; p: number[] }[];
    places: { id: string; lat: number; lon: number; r: number }[];
    edges?: { id: string; lat: number; lon: number }[];
  },
): Pick<City, 'streets' | 'places' | 'edges'> {
  return {
    streets: L.streets.map((s) => ({
      id: s.id,
      name: s.en && s.fa ? [s.en, s.fa] : null,
      p: s.p.flatMap((v, q) => (q & 1 ? [] : xz(f, v, s.p[q + 1]).map((m) => Math.round(m * 10) / 10))),
    })),
    places: L.places.map((p) => {
      const [x, z] = xz(f, p.lat, p.lon);
      return { id: p.id, x, z, r: p.r };
    }),
    edges: (L.edges ?? []).map((e) => {
      const [x, z] = xz(f, e.lat, e.lon);
      return { id: e.id, x, z };
    }),
  };
}
/** The record of a city whose tiles begin at (i, k) and are n by m. */
export function tileCity(
  c: Pick<City, 'id' | 'name' | 'frame' | 'base' | 'start'> & { size: [number, number]; folder?: string } & Pick<City, 'streets' | 'places'> &
    Partial<Pick<City, 'edges' | 'shops' | 'commerce' | 'buff' | 'season' | 'lamps' | 'rivers' | 'byhand' | 'yards' | 'sarais' | 'bazaars'>>,
): City {
  const f = c.frame,
    x0 = -2048 + 1024 * f.i,
    z0 = -2048 + 1024 * f.k,
    d = c.folder ?? c.id;
  return {
    id: c.id,
    name: c.name,
    frame: f,
    base: c.base,
    start: c.start,
    streets: c.streets,
    places: c.places,
    edges: c.edges ?? [],
    shops: c.shops,
    commerce: c.commerce,
    buff: c.buff,
    season: c.season,
    lamps: c.lamps,
    rivers: c.rivers,
    byhand: c.byhand,
    sarais: c.sarais,
    bazaars: c.bazaars,
    yards: c.yards,
    core: 0,
    data: d + '/',
    tiles: d,
    modules: MODULES,
    map: { x0, z0, x1: x0 + 1024 * c.size[0], z1: z0 + 1024 * c.size[1] },
  };
}
