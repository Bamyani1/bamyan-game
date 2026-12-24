#!/usr/bin/env node
/* node build.mjs
   Writes dist/ (the folder that gets published): index.html, style.css, app.js, flow.js, data.js,
   and a copy of each optional module that exists: maps.js, geo.js, board.js, boards/*.js.
   Plain files, no bundling, no minifying.

   Story data: data/plan_X.json when it exists and is valid JSON, else data/sample_X.json (X = A, B, C).
   The team's pick: data/pick.json {"pick":"A","why":"...","first":"..."} goes to PLANS.pick when it exists.
   The build never stops on a data problem: it prints a warning and goes on. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const at = (...p) => path.join(ROOT, ...p);
const exists = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const readJson = (p) => { const v = JSON.parse(fs.readFileSync(p, 'utf8')); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not a JSON object'); return v; };
const warnings = [];
const warn = (m) => { warnings.push(m); };
/** True when the file exists and is JavaScript that parses. A file somebody is still writing is left out, with a warning. */
const parsed = new Map();
const parses = (p) => {
  if (parsed.has(p)) return parsed.get(p);
  const ok = parsesNow(p); parsed.set(p, ok); return ok;
};
const parsesNow = (p) => {
  if (!exists(p)) return false;
  const r = spawnSync(process.execPath, ['--check', p], { encoding: 'utf8' });
  if (r.status === 0) return true;
  warn(`${path.relative(ROOT, p)} does not parse as JavaScript, so it is left out: ${String(r.stderr || '').split('\n').filter((l) => /Error/.test(l))[0] || 'syntax error'}`);
  return false;
};

/* ------------------------------------------------------------------ story data */
const IDS = ['A', 'B', 'C'];
const PLANS = {}, sources = {};
for (const id of IDS) {
  const plan = at('data', `plan_${id}.json`), sample = at('data', `sample_${id}.json`);
  let data = null;
  if (exists(plan)) {
    try { data = readJson(plan); sources[id] = 'plan'; } catch (e) { warn(`data/plan_${id}.json is not valid JSON (${e.message}). The sample is used instead.`); }
  }
  if (!data && exists(sample)) {
    try { data = readJson(sample); sources[id] = 'sample'; } catch (e) { warn(`data/sample_${id}.json is not valid JSON (${e.message}).`); }
  }
  if (!data) { warn(`No data for story ${id}: its tab will be left out.`); continue; }
  data.id = id;
  PLANS[id] = data;
  check(id, data, sources[id]);
}
if (exists(at('data', 'pick.json'))) {
  try { PLANS.pick = readJson(at('data', 'pick.json')); } catch (e) { warn(`data/pick.json is not valid JSON (${e.message}). The pick is left out.`); }
}

/* Distances: the map draws its own km from the road line, so a stop whose km in the data differs is reported.
   Runs only when data/geo.js and src/maps.js are there and parse. */
try {
  if (parses(at('data', 'geo.js')) && parses(at('src', 'maps.js'))) {
    const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(at('data', 'geo.js'), 'utf8'), ctx); vm.runInContext(fs.readFileSync(at('src', 'maps.js'), 'utf8'), ctx);
    for (const id of IDS) for (const st of (PLANS[id] && Array.isArray(PLANS[id].route) ? PLANS[id].route : [])) {
      const km = ctx.BMaps && typeof ctx.BMaps.roadKm === 'function' ? ctx.BMaps.roadKm(id, 'Bamyan', st && st.place) : null;
      if (typeof km === 'number' && st && typeof st.km === 'number' && Math.abs(km - st.km) > 3) warn(`${sources[id]}_${id}: route stop ${st.place} has km ${st.km}, but the road line on the map gives ${Math.round(km)}`);
    }
  }
} catch (e) { warn(`The distance check against the map could not run (${e.message}).`); }

/* Checks a plan against the schema (SCHEMA.md, "File 2"). Warnings only. */
function check(id, p, src) {
  const tag = `${src}_${id}`, words = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
  const lim = (where, v, n) => { if (typeof v !== 'string' || !v.trim()) warn(`${tag}: ${where} is empty`); else if (words(v) > n) warn(`${tag}: ${where} has ${words(v)} words (limit ${n})`); if (typeof v === 'string' && v.includes('\u2014')) warn(`${tag}: ${where} has an em dash`); };
  const one = (where, v, list) => { if (!list.includes(String(v ?? '').toLowerCase())) warn(`${tag}: ${where} is "${v}", not one of ${list.join('|')}`); };
  const list = (where, v, min, max) => { const a = Array.isArray(v) ? v : []; if (a.length < min || a.length > max) warn(`${tag}: ${where} has ${a.length} entries (wanted ${min === max ? min : min + ' to ' + max})`); return a; };
  const o = (v) => (v && typeof v === 'object' ? v : {});
  const PINS = ['Salsal, the great niche', 'Shahmama, the smaller niche', 'The painted caves', 'Shahr-e Gholghola', 'Ticket office', 'Kakrak caves', 'Bamyan bazaar', 'The tea house', "Kaka Qurban's tea house", 'Potato market', 'Car repair', 'Mahdi hospital', 'Old Bamyan hospital', 'Bamyan University', 'Bamyan airport', 'The runway', 'Yakhsoz shrine', 'Yurt hill', 'Sayedabad', 'North bridge', 'West bridge', 'Police station', 'Bus station', 'Home', 'Dawudi', 'Tolwara', 'Kakrak', 'Municipality', 'Farhad bakery', 'Fuel station', 'Shahr-e Zohak'];
  for (const k of ['title', 'tagline', 'pitch', 'feeling', 'handsDo', 'season', 'hero', 'friends', 'enemy', 'villain', 'loop', 'screen', 'orders', 'army', 'route', 'missions', 'storyboard', 'moment', 'ending', 'special', 'reuse', 'newWork', 'firstPiece', 'risks', 'askOwner']) if (p[k] == null) warn(`${tag}: the key "${k}" is missing`);
  lim('tagline', p.tagline, 18); lim('pitch', p.pitch, 70); lim('feeling', p.feeling, 5); lim('handsDo', p.handsDo, 16);
  list('plain', p.plain, 2, 3).forEach((t, i) => lim(`plain[${i}]`, t, 160));   // the story told simply, to a player
  lim('hero.abroad', o(p.hero).abroad, 14); lim('hero.look', o(p.hero).look, 14);
  list('friends', p.friends, 3, 5).forEach((f, i) => { f = o(f); lim(`friends[${i}].role`, f.role, 6); lim(`friends[${i}].wants`, f.wants, 12); lim(`friends[${i}].inPlay`, f.inPlay, 16); lim(`friends[${i}].look`, f.look, 12); });
  lim('enemy.look', o(p.enemy).look, 14); lim('enemy.holdsBy', o(p.enemy).holdsBy, 20); lim('enemy.menace', o(p.enemy).menace, 22);
  lim('villain.idea', o(p.villain).idea, 20); lim('villain.speaks', o(p.villain).speaks, 8); lim('villain.look', o(p.villain).look, 12);
  list('villain.moves', o(p.villain).moves, 2, 3).forEach((m, i) => lim(`villain.moves[${i}]`, m, 16));
  for (const k of ['s30', 'm10', 'evening']) lim(`loop.${k}`, o(p.loop)[k], 22);
  list('screen', p.screen, 3, 5).forEach((s, i) => lim(`screen[${i}]`, s, 9));
  list('orders', p.orders, 3, 4).forEach((s, i) => lim(`orders[${i}].does`, o(s).does, 10));
  for (const k of ['is', 'grows', 'canLose', 'hourOne', 'hourTen']) lim(`army.${k}`, o(p.army)[k], 18);
  list('route', p.route, 4, 6).forEach((r, i) => { r = o(r); lim(`route[${i}].real`, r.real, 16); lim(`route[${i}].why`, r.why, 16); lim(`route[${i}].newRule`, r.newRule, 14); if (typeof r.km !== 'number') warn(`${tag}: route[${i}].km is not a number`); });
  const ms = Array.isArray(p.missions) ? p.missions.map(o) : [];
  if (ms.filter((m) => !m.optional).length !== 12) warn(`${tag}: ${ms.filter((m) => !m.optional).length} missions that are not optional (wanted 12)`);
  if (ms.filter((m) => m.optional).length > 2) warn(`${tag}: more than 2 optional missions`);
  ms.forEach((m, i) => {
    const w = `missions[${i}] (${m.n})`;
    lim(`${w}.does`, m.does, 24); lim(`${w}.newThing`, m.newThing, 10); lim(`${w}.after`, m.after, 12);
    one(`${w}.time`, m.time, ['dawn', 'day', 'dusk', 'night']); one(`${w}.kind`, m.kind, ['drive', 'sneak', 'gunfight', 'show', 'defend', 'chase', 'climb', 'choice', 'rescue']); one(`${w}.cost`, m.cost, ['reuse', 'medium', 'expensive']);
    if (m.pin && !PINS.includes(m.pin)) warn(`${tag}: ${w}.pin "${m.pin}" is not a name from the list of town places`);
  });
  list('storyboard', p.storyboard, 6, 6).forEach((s, i) => {
    s = o(s); const w = `storyboard[${i}]`;
    lim(`${w}.title`, s.title, 5); lim(`${w}.sees`, s.sees, 45); lim(`${w}.moves`, s.moves, 16); lim(`${w}.screen`, s.screen, 12); lim(`${w}.caption`, s.caption, 20);
    one(`${w}.time`, s.time, ['dawn', 'day', 'dusk', 'night']); one(`${w}.weather`, s.weather, ['clear', 'dust', 'snow', 'rain', 'storm']); one(`${w}.shot`, s.shot, ['wide', 'medium', 'close', 'over the shoulder', 'from above']);
    if (!ms.some((m) => m.n === s.mission)) warn(`${tag}: ${w}.mission ${s.mission} is not a mission number`);
  });
  lim('moment', p.moment, 30); lim('ending', p.ending, 45); lim('special', p.special, 30); lim('firstPiece', p.firstPiece, 35);
  (Array.isArray(p.reuse) ? p.reuse : []).forEach((s, i) => lim(`reuse[${i}]`, s, 6));
  list('newWork', p.newWork, 5, 8).forEach((s, i) => { lim(`newWork[${i}].what`, o(s).what, 8); one(`newWork[${i}].size`, o(s).size, ['small', 'medium', 'large']); });
  list('risks', p.risks, 1, 3).forEach((s, i) => lim(`risks[${i}]`, s, 18));
  list('askOwner', p.askOwner, 3, 5).forEach((s, i) => lim(`askOwner[${i}]`, s, 24));
}

/* ------------------------------------------------------------------ files */
const DIST = at('dist');
fs.mkdirSync(DIST, { recursive: true });

// the page's own files
for (const f of ['style.css', 'app.js', 'flow.js']) {
  if (!exists(at('src', f))) { warn(`src/${f} is missing.`); continue; }
  fs.copyFileSync(at('src', f), path.join(DIST, f));
}

// optional modules of the other builders: copied when they exist, removed from dist when they are gone
const scripts = ['data.js'];
for (const [from, to] of [[at('data', 'geo.js'), 'geo.js'], [at('src', 'maps.js'), 'maps.js'], [at('src', 'board.js'), 'board.js']]) {
  if (parses(from)) { fs.copyFileSync(from, path.join(DIST, to)); scripts.push(to); } else fs.rmSync(path.join(DIST, to), { force: true });
}
fs.rmSync(path.join(DIST, 'boards'), { recursive: true, force: true });
let boards = [];
try { boards = fs.readdirSync(at('boards')).filter((f) => /^[\w.-]+\.js$/.test(f)).sort().filter((f) => parses(at('boards', f))); } catch { boards = []; }
if (boards.length) {
  fs.mkdirSync(path.join(DIST, 'boards'), { recursive: true });
  for (const f of boards) { fs.copyFileSync(at('boards', f), path.join(DIST, 'boards', f)); scripts.push('boards/' + f); }
}
scripts.push('flow.js', 'app.js');

// data.js
const meta = { sources, built: new Date().toISOString().slice(0, 10) };
fs.writeFileSync(path.join(DIST, 'data.js'),
  '/* Written by build.mjs. Do not edit this file: edit data/plan_X.json (or data/sample_X.json) and run `node build.mjs`. */\n' +
  'window.PLANS = ' + JSON.stringify(PLANS, null, 1) + ';\n' +
  'window.PLAN_META = ' + JSON.stringify(meta) + ';\n');

/* ------------------------------------------------------------------ index.html */
const have = IDS.filter((id) => PLANS[id]);
const tabs = ['<a href="#compare" data-view="compare"><span class="tab-t">Compare</span></a>']
  .concat(have.map((id) => `<a href="#${id.toLowerCase()}" data-view="${id.toLowerCase()}" data-story="${id}" aria-label="Story ${id}: ${esc(PLANS[id].title || '')}"><span class="badge" aria-hidden="true">${id}</span><span class="tab-t">${esc(PLANS[id].title || 'Story ' + id)}</span></a>`))
  .join('\n      ');
const drafts = have.filter((id) => sources[id] === 'sample');
const draftNote = drafts.length
  ? `<p>${drafts.length === have.length ? 'All three stories' : 'Story ' + drafts.join(' and story ')} on this page ${drafts.length === 1 ? 'is' : 'are'} filled from the first draft. The second rewrite will replace ${drafts.length === 1 ? 'it' : 'them'}.</p>`
  : '';

// a strip of kilim teeth, as on the borders of the game's menus: walnut, ochre, stepped madder on wool, walnut
const teeth = [0, 1, 2, 3].map((i) => `<rect x="${2 * i}" y="${8 - 2 * i}" width="${16 - 4 * i}" height="2"/>`).join('');
const kilim = `<svg class="kilim" aria-hidden="true" focusable="false" preserveAspectRatio="none"><defs><pattern id="kilim-teeth" width="16" height="12" patternUnits="userSpaceOnUse"><rect width="16" height="12" fill="#d9c9a8"/><rect width="16" height="1" fill="#4a3021"/><rect y="1" width="16" height="1" fill="#dc9a35"/><g fill="#a83427">${teeth}</g><rect y="10" width="16" height="2" fill="#4a3021"/></pattern></defs><rect width="100%" height="12" fill="url(#kilim-teeth)"/></svg>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Bamyan story plan</title>
<meta name="claude:search" content="A game studio's story plan for the open-world game BAMYAN. It compares three action stories side by side, then shows each one in full: storyboard pictures, the road on a map, a flow chart of twelve missions, the people, how it plays, and the work it needs. A dark page in the colours of a woven kilim, with tabs for Compare and for stories A, B and C. Also known as a game design document or pitch document.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&amp;family=Reem+Kufi:wght@400..700&amp;display=swap">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="top">
  <div class="wrap"><h1><b>BAMYAN</b>: three stories to choose from</h1></div>
  ${kilim}
</header>
<nav class="tabs" aria-label="Views">
  <div class="wrap">
    <div class="tabs-in">
      ${tabs}
    </div>
  </div>
</nav>
<main class="wrap" id="app">
  <noscript><p class="noscript">This page draws its maps and charts with JavaScript. Please turn JavaScript on to read the plan.</p></noscript>
</main>
<footer class="foot">
  <div class="wrap">
    <div>
      <h2>How this was made</h2>
      <p>The writers' room started with nine ideas. A critic and a game designer each chose three, and they chose the same three. Those three were written in full, criticised, rewritten, and then checked once more by a jury.</p>
      <p>Nothing is built yet. This page is a plan to choose from, and every part of it can still change.</p>
      ${draftNote}
    </div>
    <div>
      <h2>Credits</h2>
      <p>Roads and places &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL). Town map from the game's own data.</p>
      <p>Typefaces: Reem Kufi and Alegreya Sans, as in the game.</p>
    </div>
  </div>
</footer>
${scripts.map((s) => `<script src="${s}"></script>`).join('\n')}
</body>
</html>
`;
fs.writeFileSync(path.join(DIST, 'index.html'), html);

/* ------------------------------------------------------------------ report */
console.log('built dist/index.html');
console.log('  stories: ' + (have.map((id) => `${id} from ${sources[id] === 'plan' ? 'data/plan_' + id + '.json' : 'data/sample_' + id + '.json'}`).join(', ') || 'none') + (PLANS.pick ? ', pick.json' : ''));
console.log('  scripts: ' + scripts.join(', '));
const missing = [['geo.js', 'data/geo.js'], ['maps.js', 'src/maps.js'], ['board.js', 'src/board.js']].filter(([s]) => !scripts.includes(s)).map(([, f]) => f).concat(boards.length ? [] : ['boards/*.js']);
if (missing.length) console.log('  not there yet (the page shows a placeholder): ' + missing.join(', '));
if (warnings.length) { console.log('  ' + warnings.length + ' warning' + (warnings.length === 1 ? '' : 's') + ':'); for (const w of warnings) console.log('   - ' + w); }
