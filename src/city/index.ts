/** Which city this page shows. One build holds all cities, one page load shows one: going to another city means saving, loading the page again with ?city= and getting out there (travel). */
import type { City, CityId, Level, Spot } from './types';
export type { City, CityId, Level, Spot } from './types';
const LIST: Record<CityId, (() => Promise<{ default: City }>) | null> = { bamyan: () => import('./bamyan/index'), kabul: () => import('./kabul/index'), mazar: () => import('./mazar/index'), herat: () => import('./herat/index'), malan: () => import('./malan/index'), grey: () => import('./grey/index') };
const TRIP = 'bamyan.trip';
/** A journey that goes on after the page has loaded again. at: where he gets out, null for the city's own spot. */
export interface Trip { city: CityId; from: CityId; at: Spot | null; hour: number }
const note = (): Trip | null => { try { const t = JSON.parse(sessionStorage.getItem(TRIP) ?? 'null') as Trip | null; return t && t.city in LIST ? t : null; } catch { return null; } };
/** The city of this page. Set by pick() before anything of the world is loaded. */
export let here: City;
/** ?city= decides, else Bamyan: the address alone says which city a page shows, so loading it again never changes the city. Loads the record of that city alone. */
export async function pick(q: URLSearchParams): Promise<City> {
  const asked = q.get('city') as CityId | null, id = asked && LIST[asked] ? asked : 'bamyan'; if (asked && !LIST[asked]) console.warn(`no city "${asked}" in this build: Bamyan instead`);
  here = (await (LIST[id] ?? LIST.bamyan)!()).default; return here;
}
/** In a helper thread: the record the page picked, handed over in the first message, so that `here` and level() answer there too. */
export function use(c: City, roads?: Parameters<typeof mainRoads>[0]) { here = c; if (roads) mainRoads(roads); }
/** Degrees to the metres of a city, and back. The same two lines as Frame.xz in tools/geo/city/frame.py. */
export function toXZ(c: City, lat: number, lon: number): [number, number] { const f = c.frame; return [(lon - f.lon) * 111320 * Math.cos((f.lat * Math.PI) / 180) - 2048 + 1024 * f.i, (f.lat - lat) * 110940 - 2048 + 1024 * f.k]; }
export function toDegrees(c: City, x: number, z: number): [number, number] { const f = c.frame; return [f.lat - (z + 2048 - 1024 * f.k) / 110940, f.lon + (x + 2048 - 1024 * f.i) / (111320 * Math.cos((f.lat * Math.PI) / 180))]; }
/** Metres from a main street's middle that still face it (the widest value of FRONT in sangar/kabul/classify.py, and a pavement). */
const FACE = 32, CELL = 64;
let grid: Map<number, number[]> | null = null, main: Map<number, number[]> | null = null;
const key = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
const lay = (lines: number[][]) => { const m = new Map<number, number[]>(); for (const p of lines) for (let q = 0; q + 3 < p.length; q += 2) { const ax = p[q], az = p[q + 1], bx = p[q + 2], bz = p[q + 3]; for (let a = Math.floor((Math.min(ax, bx) - FACE) / CELL); a <= Math.floor((Math.max(ax, bx) + FACE) / CELL); a++) for (let b = Math.floor((Math.min(az, bz) - FACE) / CELL); b <= Math.floor((Math.max(az, bz) + FACE) / CELL); b++) { const k = a * 65536 + b, l = m.get(k); if (l) l.push(ax, az, bx, bz); else m.set(k, [ax, az, bx, bz]); } } return m; };
const close = (m: Map<number, number[]>, x: number, z: number, r: number) => { const l = m.get(key(x, z)); if (l) for (let q = 0; q < l.length; q += 4) { const dx = l[q + 2] - l[q], dz = l[q + 3] - l[q + 1], t = Math.max(0, Math.min(1, ((x - l[q]) * dx + (z - l[q + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - l[q] - dx * t, z - l[q + 1] - dz * t) < r) return true; } return false; };
/** The other main roads of the city, from its map: called once by the world when the roads are read. */
export function mainRoads(roads: { cls: string; w: number; p: number[] }[]) { main = here.streets ? lay(roads.filter((r) => /^(primary|secondary|tertiary)$/.test(r.cls)).map((r) => r.p.filter((_, q) => q % 3 !== 1))) : null; }
/** How much life a spot has. In Bamyan every spot is full. */
export function level(x: number, z: number): Level {
  const c = here; if (!c.streets) return 'full'; grid ??= lay(c.streets.map((s) => s.p));
  if (close(grid, x, z, FACE) || c.places.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) return 'full'; return main && close(main, x, z, FACE) ? 'road' : 'quiet';
}
/** Leaves for another city: the page loads again and the game goes on there by itself. Save first. */
export function travel(to: CityId, hour: number, at: Spot | null = null) {
  try { sessionStorage.setItem(TRIP, JSON.stringify({ city: to, from: here.id, at, hour } satisfies Trip)); } catch { /* no room: he arrives at the city's own spot, through the title */ }
  const u = new URL(location.href); if (to === 'bamyan') u.searchParams.delete('city'); else u.searchParams.set('city', to); for (const k of ['mission', 'step', 'cam']) u.searchParams.delete(k); location.assign(u.href);
}
/** The files of this city are not in this build: back to Bamyan, and no journey goes on. */
export function turnBack() { try { sessionStorage.removeItem(TRIP); } catch { /* nothing to forget */ } const u = new URL(location.href); u.searchParams.delete('city'); location.replace(u.href); }
/** Is somebody on his way to this city? Asked by the menu, which then shows no title. */
export const coming = () => note()?.city === here.id;
/** The journey that ends in this page; told once. */
export function arrived(): Trip | null { const t = note(); if (!t) return null; try { sessionStorage.removeItem(TRIP); } catch { /* stays; harmless */ } return t.city === here.id ? t : null; }
