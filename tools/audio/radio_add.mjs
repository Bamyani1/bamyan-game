// Puts a recording on the radio: converts it, measures it and writes its line in docs/credits/radio.json, which is its credit and its place on the air.
// node tools/audio/radio_add.mjs song.wav --station chainak --title "..." --titleFa "..." --author "..." --authorFa "..." --licence "CC BY 4.0" --link https://... [--instrument "..." --instrumentFa "..." --from 3 --to 190]
// node tools/audio/radio_add.mjs --check     every line has its file, licence and link
import fs from 'fs'; import { spawnSync } from 'child_process'; import { parseArgs } from 'util';
const LIST = 'docs/credits/radio.json', ASSETS = 'public/assets/', FREE = /^(CC0( 1\.0)?|CC BY \d\.\d|MIT|public domain)$/i, OWN = 'same as the game', NEED = ['station', 'title', 'titleFa', 'author', 'authorFa', 'licence', 'link'];
const all = JSON.parse(fs.readFileSync(LIST, 'utf8')), ids = [...fs.readFileSync('src/audio/radio.ts', 'utf8').match(/NAMES[^=]*= \[(.*)\];/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]);
const wrong = (t) => [...NEED.filter((k) => !t[k] && !(k === 'link' && t.licence === OWN)).map((k) => 'no ' + k), ...(t.licence === OWN || FREE.test(t.licence ?? '') ? [] : [`licence not allowed: ${t.licence}`]), ...(ids.includes(t.station) ? [] : [`no such station, use one of ${ids.join(', ')}`])];
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`${cmd}: ${r.error?.message ?? r.stderr.slice(-400)}`); return r; };
const measure = (f) => ({ secs: Math.round(+run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout * 10) / 10, lufs: +run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-']).stderr.split('I:').pop().trim().split(/\s+/)[0] });
const { values: v, positionals: [file] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['check', ...NEED, 'instrument', 'instrumentFa', 'from', 'to'].map((k) => [k, { type: k === 'check' ? 'boolean' : 'string' }])) });
if (v.check) {
  const bad = all.flatMap((t) => { const e = wrong(t), f = ASSETS + t.what; if (!fs.existsSync(f)) e.push('no file'); else { const m = measure(f); if (Math.abs(m.secs - t.secs) > 0.3 || Math.abs(m.lufs - t.lufs) > 0.6) e.push(`measured ${m.secs} s, ${m.lufs} LUFS`); } return e.map((x) => `${t.what}: ${x}`); });
  console.log(bad.join('\n') || `${all.length} recordings, all in order`); process.exit(bad.length ? 1 : 0);
}
const bad = wrong(v); if (!file || !fs.existsSync(file)) bad.unshift('no recording given'); const name = (v.title ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), what = `radio/${name}.m4a`;
if (!name) bad.push('the English title needs letters'); if (fs.existsSync(ASSETS + what)) bad.push(`${what} is there already`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
fs.mkdirSync(ASSETS + 'radio', { recursive: true }); run('ffmpeg', ['-v', 'error', ...(v.from ? ['-ss', v.from] : []), ...(v.to ? ['-to', v.to] : []), '-i', file, '-vn', '-map_metadata', '-1', '-ac', '2', '-ar', '44100', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', ASSETS + what]);
const { station, title, titleFa, author, authorFa, instrument, instrumentFa, licence, link } = v; all.push({ what, station, title, titleFa, author, authorFa, instrument, instrumentFa, ...measure(ASSETS + what), licence, link, changes: v.from || v.to ? 'cut and converted' : 'converted' });
fs.writeFileSync(LIST, '[\n' + all.map((t) => '  ' + JSON.stringify(t)).join(',\n') + '\n]\n'); console.log(`${what} is on ${station}. Add its Dari to docs/dari_to_check.md.`);
