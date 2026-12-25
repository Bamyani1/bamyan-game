// Fetches the grey Kabul of the speed test (48 tiles, 20 MB) from its branch into public/data/grey, which git ignores, and brings its list into the form of plan/city-format.md.
//   node tools/city/grey.mjs            then  ?city=grey  in the game
// It was built beside Bamyan's town: the tiles keep their place (8 to 15, 4 to 9), only the road nodes are counted from 0 again.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.join(ROOT, 'public/data/grey'), REF = process.argv[2] ?? 'f93b1be0' /* the speed test; the real Kabul replaces these files later on the same branch */, git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
try { git('rev-parse', '--verify', '-q', REF + '^{commit}'); } catch { git('fetch', 'origin', 'ma/project-thread-juzwt6:refs/remotes/origin/ma/project-thread-juzwt6'); }
fs.mkdirSync(OUT, { recursive: true }); const files = git('ls-tree', '--name-only', REF, 'public/data/kabul/').toString().trim().split('\n');
for (const f of files) fs.writeFileSync(path.join(OUT, path.basename(f)), git('show', `${REF}:${f}`));
const p = path.join(OUT, 'valley.json'), J = JSON.parse(fs.readFileSync(p, 'utf8')), first = Math.min(...J.roads.flatMap((r) => [r.a, r.b]));
for (const r of J.roads) { r.a -= first; r.b -= first; } Object.assign(J, { city: 'grey', frame: { lat: 34.54224, lon: 69.10376, base: 1790 } }); fs.writeFileSync(p, JSON.stringify(J));
console.log(`grey: ${files.length} files in public/data/grey, ${J.tiles.length} tiles, ${J.roads.length} roads, nodes counted from 0 (were from ${first})`);
