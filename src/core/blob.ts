import { get } from './get';
/** Ground and walls that the page and a helper both need. Each asks through the page then: two questions for one file at the same time are answered by two downloads. */ const BOTH =
  /textures\/(small\/dry_dirt|cliff_rock|dirt_road|mud_plaster|mudbrick)_(col|nor|arm)\./;
const kept = new Map<string, Promise<Blob>>();
/** The file of a picture, still packed. */
export function blob(url: string) {
  const u = new URL(url, location.href).href,
    had = kept.get(u);
  if (had) return had;
  const p = get(u).then((r) => {
    if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(`${url} ${r.status}`);
    return r.blob();
  });
  if (BOTH.test(u)) {
    kept.set(u, p);
    void p.finally(() => setTimeout(() => kept.delete(u), 60000)).catch(() => {});
  }
  return p;
}
/** Those of a list that others want too, for a helper: it fetches the rest itself. */
export async function both(urls: string[]) {
  const l = await Promise.all(urls.filter((u) => BOTH.test(u)).map(async (u) => [u, await blob(u).catch(() => null)] as const));
  return Object.fromEntries(l.filter(([, b]) => b)) as Record<string, Blob>;
}
export const isBoth = (u: string) => BOTH.test(u);
/** Sets that the game shrinks before it shows them have copies of just that size, see tools/pack/pictures.py. The third picture of the first list was small enough. */
const THOUSAND = new Set(['dry_dirt', 'gravel', 'green_grass', 'dry_grass', 'ploughed_field', 'crop_field', 'river_pebbles']),
  FIVE = new Set(['wood_planks']);
/** Where a picture lies for one who shows it with 1024 (or 512) dots a side. k: col, nor or arm. */
export const small = (n: string, k: string, ext: string, side: 1024 | 512) =>
  (THOUSAND.has(n) && k !== 'arm') || (side === 512 && FIVE.has(n)) ? `textures/small/${n}_${k}.avif` : `textures/${n}_${k}.${ext}`;
