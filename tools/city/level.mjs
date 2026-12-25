// The main streets and important places of a city, from the two files the planners write (plan/city-format.md, section 8), into src/city/<id>/level.json.
//   node tools/city/level.mjs kabul /mnt/project-files/sangar/kabul
// Degrees stay degrees: the game turns them into metres with the frame of the city, so a moved frame needs no new run.
import fs from 'fs'; import path from 'path';
const [id, dir] = process.argv.slice(2); if (!id || !dir) { console.error('level: node tools/city/level.mjs <id> <folder with streets.geojson and places.csv>'); process.exit(2); }
const r6 = (v) => Math.round(v * 1e6) / 1e6, J = fs.existsSync(path.join(dir, 'streets.geojson')) ? JSON.parse(fs.readFileSync(path.join(dir, 'streets.geojson'), 'utf8')) : { features: [] } /* not chosen yet: only the places are full */, streets = [];
for (const f of J.features) { const p = f.properties, g = f.geometry; for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates) streets.push({ id: p.id, en: p.show_en ?? '', fa: p.show_fa ?? '', p: l.flatMap(([lon, lat]) => [r6(lat), r6(lon)]) }); }
/** One line of a CSV file with quoted fields. */
const cells = (s) => { const o = []; let c = '', q = false; for (let i = 0; i < s.length; i++) { const ch = s[i]; if (q) { if (ch === '"' && s[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const [head, ...rows] = fs.readFileSync(path.join(dir, 'places.csv'), 'utf8').split(/\r?\n/).filter(Boolean).map(cells), col = (n) => head.indexOf(n), places = [], edges = [];
/* one table may hold several places of their own (column frame); without a column kind, X is a closed road and everything else a place */
for (const r of rows) { const e = { id: r[col('id')], lat: r6(+r[col('lat')]), lon: r6(+r[col('lon')]), r: +r[col('radius_m')] || 0 }, kind = col('kind') < 0 ? (/^X/.test(e.id) ? 'edge' : 'place') : r[col('kind')]; if (!Number.isFinite(e.lat) || !Number.isFinite(e.lon) || (col('frame') >= 0 && r[col('frame')] !== id)) continue; if (kind === 'place') places.push(e); else if (kind === 'edge') edges.push({ id: e.id, lat: e.lat, lon: e.lon }); }
const out = path.resolve(import.meta.dirname, `../../src/city/${id}/level.json`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ streets, places, edges }) + '\n');
console.log(`${id}: ${streets.length} lines of ${new Set(streets.map((s) => s.id)).size} streets, ${places.length} places, ${edges.length} edges -> ${path.relative(process.cwd(), out)}`);
