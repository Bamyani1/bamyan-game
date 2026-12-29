/** Band-e Amir on the map (see docs/BAND_E_AMIR.md). The lakes lie on the same plane as the town, in tiles far south of it that no valley reaches; the road trip is the only way there. Pure: workers use it too. */
import type { ValleyJson } from '../valley/format';
import type { Light } from '../valley/light';
import type { WorldJson } from '../world';
/** First row of tiles of the lakes, and the line between them and the valleys. */
export const ROW = 16,
  NORTH = 12000;
export const atLakes = (z: number) => z > NORTH;
/** Folder of a tile below public/data. */
export const folder = (k: number) => (k >= ROW ? 'amir' : 'valley');
/** p: edge of the water, x,z pairs. shore: where the water is a metre deep. y: level. */
export interface Lake {
  n: string;
  d: string;
  y: number;
  p: number[];
  shore: number[];
}
/** A wall of travertine that holds a lake. p: its crest, x,z pairs every 2 m; t: height of the ground at its foot. */
/** p: crest, t: height of the foot, o: how far the ground stands out in front of the crest at 0.1, 0.3, 0.5, 0.7 and 0.9 of the height, five numbers a point, decimetres */
export interface Dam {
  lake: number;
  y: number;
  p: number[];
  t: number[];
  o: number[];
}
/** at: number of the point of the dam it runs over, w: metres wide */
export interface Fall {
  dam: number;
  at: number;
  w: number;
}
export interface AmirJson extends ValleyJson {
  lakes: Lake[];
  dams: Dam[];
  falls: Fall[];
  /** what depth.png shows: north-west corner, size and deepest value, metres */ depth: { x: number; z: number; w: number; h: number; max: number };
}
/** Adds the lakes to the lists of the valleys. Their road nodes are numbered from 0 in the file and go on after all others here. */
export function join(town: WorldJson, v: ValleyJson | null, a: AmirJson): ValleyJson {
  const o = town.nodes.length + (v?.nodes.length ?? 0),
    roads = a.roads.map((r) => ({ ...r, a: r.a + o, b: r.b + o }));
  if (!v) return { ...a, roads };
  return {
    tiles: [...v.tiles, ...a.tiles],
    nodes: [...v.nodes, ...a.nodes],
    roads: [...v.roads, ...roads],
    tracks: v.tracks,
    runs: v.runs,
    rivers: [...v.rivers, ...a.rivers],
    bridges: [...v.bridges, ...a.bridges],
    points: [...v.points, ...a.points],
    walls: [...v.walls, ...a.walls],
    places: [...v.places, ...a.places],
  };
}
/** Both light layers in one. */
export function joinLight(v: Light | null, a: Light): Light {
  if (!v) return a;
  const n = v.trees.length / 6,
    trees = new Float32Array(v.trees.length + a.trees.length);
  trees.set(v.trees);
  trees.set(a.trees, v.trees.length);
  return { tiles: new Map([...v.tiles, ...[...a.tiles].map(([k, t]) => [k, { ...t, from: t.from + n }] as const)]), trees };
}
/** The tiles of the light layer that belong to one of the two places. */
export const partOf = (L: Light, lakes: boolean): Light => ({ tiles: new Map([...L.tiles].filter(([, t]) => t.k >= ROW === lakes)), trees: L.trees });
