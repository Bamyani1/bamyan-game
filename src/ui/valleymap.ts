/** The valleys on the survey map: one picture of the whole land around the town, sharper ones of the loaded tiles, and houses, trees and height lines from the light layer. */
import type { World } from '../world/world';
import { edgeOf, middleOf, TILE, tileAt, tileKey } from '../world/valley/format';
import { here } from '../city';
import { PLACES, type Place } from './places';
import { atLakes } from '../world/amir/data';
import { get } from '../core/get';
/** What public/data/valley/map.webp shows (tools/geo/valley_map.py), in metres. */
export const LAND = { x0: -10240, z0: -4096, x1: 16384, z1: 8192 };
/** The same for public/data/amir/map.webp (tools/geo/amir_map.py). */
export const AMIR = { x0: -2048, z0: 14336, x1: 7168, z1: 20480 };
/** What the map can show where the player is now. */
/** Another city brings its own box (src/city). */ const land = () => (here.core ? LAND : here.map);
export const landOf = (w: World) => (w.atLakes ? AMIR : land());
interface Shapes {
  house: Path2D;
  tree: Path2D;
  thin: Path2D;
  thick: Path2D;
}
export class ValleyMap {
  /** of the valleys, of the lakes */ private pics: (ImageBitmap | null)[] = [null, null];
  private asked = [false, false];
  private water: Path2D | null = null;
  private lined = new Set<number>();
  /** Called when the picture is there. */ ready: (() => void) | null = null;
  constructor(private w: World) {}
  get on() {
    return !!this.w.light;
  }
  /** Fetches the picture of the land. It is wanted when the map is opened or the town is left. */
  want(n = this.w.atLakes ? 1 : 0) {
    if (this.asked[n] || !this.on) return;
    this.asked[n] = true;
    get(`${import.meta.env.BASE_URL}data/${n ? 'amir' : here.tiles}/map.webp`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.blob();
      })
      .then((b) => createImageBitmap(b))
      .then((b) => {
        this.pics[n] = b;
        this.ready?.();
      })
      .catch((e: unknown) => {
        console.warn('picture of the valleys', e);
      });
  }
  /** Paints the ground of everything outside the town that lies in the given box (metres). */
  ground(x: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number) {
    if (!this.on) return;
    const H = this.w.half;
    if (x0 > -H && x1 < H && z0 > -H && z1 < H) return;
    /* the guide book shows either place from anywhere */ const n = this.w.amir && atLakes((z0 + z1) / 2) ? 1 : 0;
    this.want(n);
    const A = n ? AMIR : land(),
      pic = this.pics[n];
    if (pic) x.drawImage(pic, A.x0, A.z0, A.x1 - A.x0, A.z1 - A.z0);
    for (let k = tileAt(z0); k <= tileAt(z1); k++)
      for (let i = tileAt(x0); i <= tileAt(x1); i++) {
        const p = this.w.beyond?.picture(i, k);
        if (p) x.drawImage(p, edgeOf(i), edgeOf(k), TILE, TILE);
      }
    if (n && this.w.amir) {
      if (!this.water) {
        this.water = new Path2D();
        for (const l of this.w.amir.lakes) {
          for (let i = 0; i < l.p.length; i += 2) this.water[i ? 'lineTo' : 'moveTo'](l.p[i], l.p[i + 1]);
          this.water.closePath();
        }
      }
      x.fillStyle = '#5f9fd4';
      x.fill(this.water);
      x.strokeStyle = '#2f6397';
      x.lineWidth = 3;
      x.stroke(this.water);
    }
  }
  /** Adds the houses and trees of one map cell (its west and north edge and its size). */
  fill(c: Shapes, x0: number, z0: number, size: number) {
    const L = this.w.light,
      i = tileAt(x0),
      k = tileAt(z0),
      t = L?.tiles.get(tileKey(i, k));
    if (!L || !t) return;
    const X = middleOf(i),
      Z = middleOf(k),
      H = t.houses,
      T = L.trees;
    for (let e = 0; e < H.length; e += 7) {
      const x = X + H[e] / 16,
        z = Z + H[e + 1] / 16;
      if (x < x0 || z < z0 || x >= x0 + size || z >= z0 + size) continue;
      const a = H[e + 2] / 16,
        b = H[e + 3] / 16,
        th = (H[e + 4] / 1e4) * Math.PI * 2,
        C = Math.cos(th),
        S = Math.sin(th);
      for (const [n, u, v] of [
        [0, -a, -b],
        [1, a, -b],
        [1, a, b],
        [1, -a, b],
      ])
        c.house[n ? 'lineTo' : 'moveTo'](x + u * C - v * S, z + u * S + v * C);
      c.house.closePath();
    }
    for (const { p, walk, deck } of this.w.valley?.byhand ?? []) {
      if (walk || deck || p[0] < x0 || p[1] < z0 || p[0] >= x0 + size || p[1] >= z0 + size) continue;
      for (let q = 0; q < p.length; q += 2) c.house[q ? 'lineTo' : 'moveTo'](p[q], p[q + 1]);
      c.house.closePath();
    }
    for (let q = t.from; q < t.from + t.n; q++) {
      const x = T[q * 6],
        z = T[q * 6 + 2];
      if (x < x0 || z < z0 || x >= x0 + size || z >= z0 + size) continue;
      const r = T[q * 6 + 3] > 0.5 ? 2.4 : 1.5;
      c.tree.moveTo(x + r, z);
      c.tree.arc(x, z, r, 0, 6.3);
    }
  }
  /** Height lines of the tiles in the given box, every 10 m, handed over in short pieces. */
  lines(x0: number, z0: number, x1: number, z1: number, piece: (level: number, ax: number, az: number, bx: number, bz: number) => void) {
    const L = this.w.light;
    if (!L) return;
    for (const t of L.tiles.values()) {
      const key = tileKey(t.i, t.k),
        X = edgeOf(t.i),
        Z = edgeOf(t.k);
      if (this.lined.has(key) || X > x1 || X + TILE < x0 || Z > z1 || Z + TILE < z0) continue;
      this.lined.add(key);
      const n = 33,
        s = TILE / 32,
        h = t.h;
      for (let k = 0; k < 32; k++)
        for (let i = 0; i < 32; i++) {
          const o = k * n + i,
            B = here.base,
            a = B + h[o],
            b = B + h[o + 1],
            c = B + h[o + n + 1],
            d = B + h[o + n],
            hi = Math.max(a, b, c, d),
            x = X + i * s,
            z = Z + k * s;
          for (let l = Math.ceil(Math.min(a, b, c, d) / 10) * 10; l <= hi; l += 10) {
            const e: number[] = [];
            if (a > l !== b > l) e.push(x + ((l - a) / (b - a)) * s, z);
            if (b > l !== c > l) e.push(x + s, z + ((l - b) / (c - b)) * s);
            if (d > l !== c > l) e.push(x + ((l - d) / (c - d)) * s, z + s);
            if (a > l !== d > l) e.push(x, z + ((l - a) / (d - a)) * s);
            for (let m = 0; m + 3 < e.length; m += 4) piece(l, e[m], e[m + 1], e[m + 2], e[m + 3]);
          }
        }
    }
  }
}
/** Labels that say little or lie: a building project, and a river that the town map names already. */
const NOT = new Set([
  '14.59 km Road Bamyan-Kabul Highway to Amirdad',
  'Bamian River',
  'Bamyan Road from Sar Kotal Shibar to Bazar Wales Wali Yakawlang',
  'Bamiyan Airport',
  /* in the guide book */ 'Foladi Valley',
]);
/** The open lists put a valley's name at its mouth. On the map it stands inside the valley, on the road beside the stream. */
const INSIDE: Record<string, [number, number]> = { 'Kakrak Valley': [1545, 2770] };
const MAIN = new Set(['Shahr-e Zuhak']);
/** Badge, weight and reach of a named place in a city of tiles, from its tags. */
const ofCity = (t: Record<string, string>): [string, number, number] =>
  t.historic
    ? ['fort', 3, 150]
    : t.amenity === 'place_of_worship'
      ? ['shrine', 3, 60]
      : t.amenity === 'marketplace'
        ? ['shop', 2, 90]
        : t.amenity
          ? ['school', 2, 120]
          : t.leisure
            ? ['tree', 2, 90]
            : t.natural
              ? ['cliff', 2, 250]
              : t.man_made
                ? ['', 1, 70]
                : ['', 2, 110];
/** The real names of the valleys, from valley.json: each one there has its source. */
export function valleyPlaces(w: World): Place[] {
  const v = w.valley;
  if (!v) return [];
  const out: Place[] = [];
  v.places.forEach((p, i) => {
    const t = p.t as Record<string, string>;
    const A = land();
    if (NOT.has(p.n) || p.x < A.x0 || p.x > A.x1 || p.z < A.z0 || p.z > A.z1 || t.highway) return;
    if (!here.core) {
      if (here.marks?.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 40)) return;
      const [k, imp, r] = ofCity(t);
      out.push({ id: 'v' + i, en: p.n, fa: p.d ?? '', x: p.x, z: p.z, k, imp, r });
      return;
    }
    if (PLACES.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 250 && (q.fa === p.d || q.en === p.n || (!!t.tourism && Math.hypot(q.x - p.x, q.z - p.z) < 120))))
      return;
    const osm = p.src.startsWith('osm'),
      [k, imp, r] =
        t.place === 'village'
          ? ['house', osm ? 2 : 1, 280]
          : t.historic === 'ruins'
            ? ['fort', 3, 260]
            : t.historic
              ? ['cave', 2, 120]
              : t.natural === 'valley'
                ? ['valley', INSIDE[p.n] ? 3 : 0, 260]
                : t.natural === 'peak' || t.natural === 'hill' || t.natural === 'slope'
                  ? ['cliff', 1, 200]
                  : t.amenity
                    ? ['school', 1, 120]
                    : ['', 1, 200],
      at = INSIDE[p.n] ?? [p.x, p.z];
    out.push({ id: 'v' + i, en: p.n, fa: p.d ?? '', x: at[0], z: at[1], k: k as string, imp: MAIN.has(p.n) ? 3 : (imp as number), r: r as number });
  });
  if (here.marks) for (const { n, x, z, k, r, imp = 3 } of here.marks) out.push({ id: 'm' + n, en: n, x, z, k, imp, r });
  if (here.stations) here.stations.forEach((s, i) => out.push({ id: 'fuel' + i, en: s.name, x: s.x, z: s.z, k: 'fuel', imp: 0, r: 30 }));
  return out;
}
