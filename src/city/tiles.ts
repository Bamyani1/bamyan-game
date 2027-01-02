/** A city of tiles alone: no hand-made square. */
import type { City, Place, Street } from './types';
/** The parts of main.ts that run there; the others stand on Bamyan's town. */
/** `combat` and `fight` are there for the missions of Salsal alone: free play in such a city hands out no gun and meets no soldier (Missions.occupied). */
export const MODULES = ['ground', 'valley', 'nature', 'town', 'landmarks', 'animals', 'combat', 'player', 'npcs', 'vehicles', 'audio', 'ui', 'fight', 'missions'];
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
  c: Pick<City, 'id' | 'name' | 'frame' | 'base' | 'start'> & {
      size: [number, number];
      /** its first tile, when that is not the one of `frame`: the city has grown to the west or north */ at?: [number, number];
      folder?: string;
    } & Pick<City, 'streets' | 'places'> &
    Partial<Pick<City, 'edges' | 'shops' | 'signs' | 'commerce' | 'buff' | 'season' | 'lamps' | 'cameras' | 'night' | 'farmless' | 'zarangless' | 'plate' | 'green' | 'wear' | 'rivers' | 'byhand' | 'banks' | 'pale' | 'glazed' | 'yards' | 'sarais' | 'bazaars' | 'hawkers' | 'markets' | 'traders' | 'stations' | 'marks' | 'renamed' | 'margin' | 'nearer'>>,
): City {
  const { size, at = [c.frame.i, c.frame.k], folder, ...rest } = c,
    x0 = -2048 + 1024 * at[0],
    z0 = -2048 + 1024 * at[1],
    d = folder ?? c.id;
  return {
    ...rest,
    edges: c.edges ?? [],
    core: 0,
    data: d + '/',
    tiles: d,
    modules: MODULES,
    map: { x0, z0, x1: x0 + 1024 * size[0], z1: z0 + 1024 * size[1] },
  };
}
