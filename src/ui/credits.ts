/** Reads docs/credits/*.json whatever their exact shape: arrays or maps of entries with some of name, author, licence, source. */
const files = import.meta.glob('../../docs/credits/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const pick = (o: Record<string, unknown>, ...k: string[]) => {
  for (const q of k)
    for (const [n, v] of Object.entries(o))
      if (n.toLowerCase() === q && (typeof v === 'string' || Array.isArray(v)) && v.length)
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : v;
  return '';
};
const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
/** A recording by its name, without the number and the ending of its file. */
const clean = (n: string) =>
  n
    .replace(/\.(ogg|wav|mp3|flac|glb|webp)\b/gi, '')
    .replace(/^\d{4,} /, '')
    .replace(/, recorded by an iNaturalist observer$/, '')
    .replace(/_/g, ' ')
    .trim();
/** Works that ask to be named stand in a line of their own. Free ones from one place share a line with their makers, and our own are told once at the end. */
function lines(raw: Set<string>): string[] {
  const own: string[] = [],
    free = new Map<string, { n: number; by: Set<string> }>();
  for (const r of raw) {
    const [name, by, site, lic] = JSON.parse(r) as string[];
    if (/own work|project licen[cs]e/i.test(lic) || /^(made for this|reused from the models)/i.test(by)) continue;
    if (/^(cc0|public domain)/i.test(lic) && site) {
      const k = `${site}|${/^cc0/i.test(lic) ? 'CC0' : 'public domain'}`,
        q = free.get(k) ?? { n: 0, by: new Set<string>() };
      q.n++;
      for (const b of by.split(/, (?=[A-Z])/)) if (b && !/not given|observer|unknown|@/i.test(b)) q.by.add(b);
      free.set(k, q);
      continue;
    }
    own.push([name, by && `by ${by}`].filter(Boolean).join(' ') + ` (${[site, lic].filter(Boolean).join(', ')})`);
  }
  for (const [k, q] of free) {
    const [site, lic] = k.split('|');
    own.push(`${q.n} free ${q.n === 1 ? 'work' : 'works'} from ${site} (${lic})${q.by.size ? ', by ' + [...q.by].join(', ') : ''}`);
  }
  return own;
}
function walk(v: unknown, out: Set<string>, key = '') {
  if (Array.isArray(v)) return v.forEach((x) => walk(x, out));
  if (!v || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  const lic = pick(o, 'license', 'licence', 'lic'),
    name = pick(o, 'title', 'name', 'asset', 'what') || (host(pick(o, 'source')) ? '' : pick(o, 'source')) || pick(o, 'id', 'file') || key,
    by = pick(o, 'author', 'authors', 'by', 'creator', 'artist', 'credit'),
    url = pick(o, 'url', 'src', 'link', 'page'),
    raw = pick(o, 'source'),
    src = host(raw) ? raw : url || raw;
  if (/same as the (project|game)/i.test(lic)) return;
  if (lic && (name || by)) {
    const s = host(src) || (src.length < 60 && !src.startsWith('tools/') ? src : '');
    out.add(JSON.stringify([clean(name), by, s, lic]));
    return;
  }
  for (const [k, x] of Object.entries(o)) walk(x, out, k);
}
const LABEL: Record<string, string> = {
  characters: 'People',
  part1_arms: 'People',
  part1_faces: 'People',
  part1_friends: 'People',
  part1_heads: 'People',
  part1_outlines: 'People',
  sangar_clothes: 'People',
  v3_fights: 'People',
  v3_moves: 'People',
  v3_swim: 'People',
  v3_ski: 'People',
  v3_sits: 'People',
  v3_steps: 'People',
  v3_ajian: 'People',
  part1_wolf: 'Trees, plants and animals',
  part1_kaka: 'Things and textures',
  try_arms: 'Things and textures',
  old_photographs: 'Things and textures',
  v3_motion: 'Things and textures',
  v3_night: 'Things and textures',
  planes: 'Vehicles',
  v3_herat: 'Town and named places',
  v3_kabul: 'Town and named places',
  v3_mazar: 'Town and named places',
  props: 'Things and textures',
  sangar_field: 'Things and textures',
  sangar_guns: 'Things and textures',
  sangar_fx: 'Things and textures',
  sangar_guns2: 'Things and textures',
  sangar_van: 'Sound',
  vehicles: 'Vehicles',
  nature: 'Trees, plants and animals',
  audio: 'Sound',
  sounds: 'Sound',
  real_sound: 'Sound',
  world: 'The valley',
  geo: 'The valley',
  v3_build: 'The valley',
  v3_cover: 'The valley',
  v3_height: 'The valley',
  v3_valley: 'The valley',
  v3_amir: 'Band-e Amir',
  v3_heritage: 'Cliff, caves and Gholghola',
  v3_people: 'People',
  v3_combat_body: 'People',
  v3_places: 'Town and named places',
  v3_houses: 'Town and named places',
  v3_bazaar: 'Town and named places',
  v3_street: 'Town and named places',
  v3_nature: 'Trees, plants and animals',
  v3_animals: 'Trees, plants and animals',
  v3_light: 'Light and weather',
  v3_stars: 'Light and weather',
  v3_play: 'Things to do',
  v3_sound: 'Sound',
  v3_vehicles: 'Vehicles',
  v3_menus: 'The valley',
};
export function creditLines(): [string, string[]][] {
  const out: [string, string[]][] = [
    [
      'The valley',
      [
        'Map data from OpenStreetMap contributors, under the Open Database License (ODbL)',
        'Some building outlines from Microsoft Global ML Building Footprints, ODbL',
        'Heights from the Copernicus DEM GLO-30, produced using Copernicus WorldDEM-30, provided by the European Union and ESA',
        'Parts of the ground colour from Sentinel-2 cloudless by EOX IT Services GmbH, contains modified Copernicus Sentinel data, CC BY 4.0',
        'Parts of the cliff heights from Mapzen and Tilezen terrain tiles',
      ],
    ],
  ];
  const found = new Map<string, Set<string>>();
  for (const [p, v] of Object.entries(files)) {
    const n = p.split('/').pop()!.replace('.json', ''),
      s = new Set<string>();
    walk(v, s);
    if (!s.size) continue;
    const t = LABEL[n] ?? (/sound|voices/.test(n) ? 'Sound' : null) ?? n[0].toUpperCase() + n.slice(1).replace(/[_-]/g, ' '),
      had = found.get(t);
    if (had) for (const x of s) had.add(x);
    else found.set(t, s);
  }
  for (const [t, s] of found) {
    const l = lines(s),
      had = out.find((e) => e[0] === t);
    if (!l.length) continue;
    if (had) had[1].push(...l);
    else out.push([t, l]);
  }
  out.push(
    [
      'Lettering',
      [
        'Reem Kufi by The Reem Kufi Project Authors (SIL Open Font License 1.1)',
        'Alegreya Sans by Huerta Tipografica (SIL Open Font License 1.1)',
        'Noto Naskh Arabic by The Noto Project Authors (SIL Open Font License 1.1)',
        'Vazirmatn by Saber Rastikerdar and contributors (SIL Open Font License 1.1)',
      ],
    ],
    ['Built with', ['three.js, postprocessing, three-mesh-bvh, music-metadata, Vite (MIT)', 'Rapier (Apache 2.0)', 'N8AO (CC0)']],
  );
  out.push(
    [
      'Changes',
      [
        'Recordings, models and textures were cut, edited, combined or converted for this game. The music, many effects, and all models and pictures not named here were made for it.',
      ],
    ],
    [
      'Names of businesses',
      ['Names of banks, companies, shops and hotels in the city belong to their owners. None of them sponsors, supports or has approved this game.'],
    ],
    [
      'For Bamyan',
      [
        'The statues stood in the niches for fourteen centuries. Since 2001 the niches have been empty.',
        'The story and the people in this game are invented. The valley is real.',
      ],
    ],
  );
  return out;
}
