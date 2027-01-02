// The mission folders of Sangar and how the robot plays them. Each folder's bot.mjs exports
//   bots()         runs inside the page and fills window.__ch2['<id>/<step>'], as in chapter2.mjs
//   limit          seconds until the robot gives up, 900 without it
//   look(t, s, seen)  called again and again while it plays: for pictures at the right moment
//   losses         how often he may lose on his way, never without it
//   half           the step where the robot leaves and goes on later; without it the checkpoint in the middle
//   lose, why      async (t) => loses on purpose, and what the game must say then (a pattern)
//   jobs           { name: async (t) => ... } more tests of its own
//   later          the same, but only by name: what the mission can't hold yet, and what plays one place again and again (rude.mjs)
//   city           the city it plays in, when that is not Bamyan: its pages are opened with ?city=
// The jobs: <id> (start to end), back-<id> (leaves half way, goes on from the title), fail-<id>; the folder's name, 08_dust, stands for all of them. A sound in sounds.json without its file stops everything.
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const DIR = path.resolve(import.meta.dirname, '../../src/game/sangar/missions'), town = (b) => (b.city ? '&city=' + b.city : '');
const play = (id, b) => async (t) => {
  let n = 0; const seen = new Set(); await t.mission(id, b.limit ?? 900, async (s) => { if (!n++) await t.autopilot(b.bots); await b.look?.(t, s, seen); }, (process.env.STEP ? '&step=' + process.env.STEP : '') + town(b));
  console.log('   wounds', JSON.stringify(await t.ev(() => __bot.wounds))); const a = await t.ev(() => { __bot.auto.on = false; return { fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }; }); t.ok('played without help', !a.tele.length && !a.err, JSON.stringify(a)); t.ok(b.losses ? `lost at most ${b.losses} times on the way` : 'never lost on the way', a.fails.length <= (b.losses ?? 0), a.fails.map((f) => f.join(': ')).join(' | '));
  t.ok(id + ' is saved', await t.ev((i) => !!JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}').done?.includes(i), id));
};
const back = (id, b) => async (t) => {
  await t.open('qa' + town(b)); const step = await t.ev(([id, half]) => { const S = __game.missions.tale.steps(id), c = S.map((s, i) => (s.back ? i : -1)).filter((i) => i > 0), h = S.findIndex((s) => s.id === half); return h >= 0 ? h : (c[c.length >> 1] ?? 0); }, [id, b.half ?? '']); await t.open(`qa&mission=${id}&step=${step}${town(b)}`);
  const at = await t.until('in the middle', () => { const r = __bot.run(), k = JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}'), a = k.jobs?.[r?.mission.id] ?? k.at; return r && !r.over && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1 && a?.id === r.mission.id && a.step; }, 90); if (!at) return; await t.open('all' + town(b)); /* the title with Salsal's row is the whole game's (core/edition.ts) */ await t.nap(1); /* a job of Kabul goes on from its own line, the story from Salsal's */ if (b.city) { await t.p.click('[data-id=sangar-list]'); await t.nap(0.8); await t.p.click(`[data-id=tale-${id}]`); } else await t.p.click('[data-id=sangar]');
  const s = await t.until('goes on', () => { const r = __bot.run(); return r && !r.over && __bot.step(); }, 60); t.ok(`goes on in ${id}/${at}`, s === `${id}/${at}`, s); await t.nap(3); t.ok('and plays', await t.ev(() => !!__bot.run() && !__bot.run().over));
};
const fail = (id, b) => async (t) => { await b.lose(t); await t.failure('fail-' + id, 120, b.why ?? /./); };
/** Folder name to its jobs. */
export const FOLDERS = {}; const LATER = {};
for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR).sort() : []) {
  const file = path.join(DIR, f, 'bot.mjs'), id = 's' + f; if (!fs.existsSync(file)) continue; const b = await import(pathToFileURL(file).href);
  const list = path.join(DIR, f, 'sounds.json'); if (fs.existsSync(list)) for (const [n, o] of Object.entries(JSON.parse(fs.readFileSync(list, 'utf8')))) if (!o.url && !fs.existsSync(path.join(DIR, '../../../../public/assets/sangar', f, n + '.m4a'))) throw new Error(`${f}/sounds.json: public/assets/sangar/${f}/${n}.m4a is missing`);
  Object.assign(LATER, b.later); FOLDERS[f] = { ...(b.bots ? { [id]: play(id, b), ['back-' + id]: back(id, b) } : {}), ...(b.lose ? { ['fail-' + id]: fail(id, b) } : {}), ...b.jobs };
}
export const JOBS = Object.assign({}, ...Object.values(FOLDERS), LATER);
