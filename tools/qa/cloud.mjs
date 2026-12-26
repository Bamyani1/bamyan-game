// Plays missions on GitHub's free computers, side by side, and waits for the result. The branch has to be pushed first.
// Usage: npm run cloud -- <branch> <names as for npm run replay, all, or changed: what the branch can have touched since next> [--fast 0] [--side 20: leaves computers for others]     npm run cloud -- --run <number>  goes on waiting for a run
//        npm run cloud -- --mac <branch> "shot.mjs out/a.png 'qa&t=10' 5" [--to <folder>]   a picture script on a free Mac with a graphics chip; what it writes to out/ comes back
// Replays: the rules of a mission, never its looks, its feel or its speed. What fails here though nobody touched it: play it again alone, then on the Mac.
import { execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const REPO = process.env.CLOUD_REPO ?? 'Bamyani1/bamyan-game', FLOW = `repos/${REPO}/actions/workflows/`, args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const gh = (...a) => { const s = execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); return s ? JSON.parse(s) : null; }, nap = (s) => new Promise((r) => setTimeout(r, s * 1000));
const mac = args.includes('--mac') && !!args.splice(args.indexOf('--mac'), 1), flow = FLOW + (mac ? 'mac.yml' : 'replay.yml'); let run = opt('--run'); const to = opt('--to') ?? 'work/mac'; const fast = opt('--fast') ?? '1', side = opt('--side') ?? '40', home = opt('--from') ?? 'next', names = args.slice(1), branch = /^[0-9a-f]{7,39}$/.test(args[0] ?? '') ? gh(`repos/${REPO}/commits/${args[0]}`).sha : args[0]; /* GitHub fetches only whole commit numbers */
if (!run) {
  if (!mac && names.some((n) => /^(all|changed|chapter1|pad:(foot|ride))$/.test(n))) console.log('NOT PLAYED on GitHub, too slow for them: pad:foot pad:ride. Here: BLIND=1 DARK=1 npm run replay -- pad:foot pad:ride');
  if (!branch || !names.length) { console.log('npm run cloud -- <branch> <missions or all>'); process.exit(2); }
  const title = `${branch}: ${names.join(' ')}`, since = Date.now() - 5000; gh('-X', 'POST', `${flow}/dispatches`, '-f', `ref=${home}`, '-f', `inputs[branch]=${branch}`, ...(mac ? ['-f', `inputs[command]=${names.join(' ')}`] : ['-f', `inputs[missions]=${names.join(' ')}`, '-f', `inputs[fast]=${fast}`, ...(side === '40' ? [] : ['-f', `inputs[side]=${side}`])]));
  for (let i = 0; i < 20 && !run; i++) { await nap(3); run = gh(`${flow}/runs?event=workflow_dispatch&per_page=20`).workflow_runs.find((r) => r.display_title === title && Date.parse(r.created_at) > since)?.id; } if (!run) throw new Error('GitHub did not start the run');
}
console.log(`https://github.com/${REPO}/actions/runs/${run}`);
const all = () => { const l = []; for (let p = 1; ; p++) { const j = gh(`repos/${REPO}/actions/runs/${run}/jobs?per_page=100&page=${p}`).jobs; l.push(...j); if (j.length < 100) return l; } };
const told = new Set(), bad = []; for (;;) {
  const r = gh(`repos/${REPO}/actions/runs/${run}`), jobs = all();
  for (const j of jobs) if (j.status === 'completed' && !told.has(j.id)) { told.add(j.id); const ok = j.conclusion === 'success'; if (!ok) bad.push(j.name); console.log(ok ? 'PASS  ' : 'FAILED', j.name, Math.round((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000) + ' s'); for (const a of gh(`repos/${REPO}/check-runs/${j.id}/annotations`)) if (/^(try|touched)/.test(a.message)) console.log((ok && /^try/.test(a.message) ? '         passed only at the second try. ' : '         ') + a.message.slice(0, 900)); }
  if (r.status === 'completed') {
    if (mac) for (const a of gh(`repos/${REPO}/actions/runs/${run}/artifacts`).artifacts) { const zip = path.join(os.tmpdir(), `out-${run}.zip`); fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(zip, execFileSync('gh', ['api', `repos/${REPO}/actions/artifacts/${a.id}/zip`], { maxBuffer: 1 << 29 })); execFileSync('unzip', ['-oq', zip, '-d', to]); console.log(fs.readFileSync(path.join(to, 'log.txt'), 'utf8').slice(0, 3000), 'in', to, fs.readdirSync(to).join(' ')); }
    console.log(bad.length || r.conclusion !== 'success' ? 'FAILED: ' + bad.join(', ') : 'ALL PASS'); process.exit(bad.length || r.conclusion !== 'success' ? 1 : 0); } await nap(15);
}
