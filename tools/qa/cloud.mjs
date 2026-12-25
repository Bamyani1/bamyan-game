// Plays missions on GitHub's free computers, side by side, and waits for the result. The branch has to be pushed first.
// Usage: npm run cloud -- <branch> <names as for npm run replay, or all> [--fast 1]     npm run cloud -- --run <number>  goes on waiting for a run
// Proves the rules of a mission, never its looks, its feel or its speed. What fails here though nobody touched it: play it again alone, then on the Mac.
import { execFileSync } from 'child_process';
const REPO = process.env.CLOUD_REPO ?? 'Bamyani1/bamyan-game', FLOW = `repos/${REPO}/actions/workflows/replay.yml`, args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const gh = (...a) => { const s = execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); return s ? JSON.parse(s) : null; }, nap = (s) => new Promise((r) => setTimeout(r, s * 1000));
let run = opt('--run'); const fast = opt('--fast') ?? '4', home = opt('--from') ?? 'next', [branch, ...names] = args;
if (!run) {
  if (!branch || !names.length) { console.log('npm run cloud -- <branch> <missions or all>'); process.exit(2); }
  const title = `${branch}: ${names.join(' ')}`, since = Date.now() - 5000; gh('-X', 'POST', `${FLOW}/dispatches`, '-f', `ref=${home}`, '-f', `inputs[branch]=${branch}`, '-f', `inputs[missions]=${names.join(' ')}`, '-f', `inputs[fast]=${fast}`);
  for (let i = 0; i < 20 && !run; i++) { await nap(3); run = gh(`${FLOW}/runs?event=workflow_dispatch&per_page=20`).workflow_runs.find((r) => r.display_title === title && Date.parse(r.created_at) > since)?.id; } if (!run) throw new Error('GitHub did not start the run');
}
console.log(`https://github.com/${REPO}/actions/runs/${run}`);
const all = () => { const l = []; for (let p = 1; ; p++) { const j = gh(`repos/${REPO}/actions/runs/${run}/jobs?per_page=100&page=${p}`).jobs; l.push(...j); if (j.length < 100) return l; } };
const told = new Set(), bad = []; for (;;) {
  const r = gh(`repos/${REPO}/actions/runs/${run}`), jobs = all();
  for (const j of jobs) if (j.status === 'completed' && !told.has(j.id)) { told.add(j.id); const ok = j.conclusion === 'success'; if (!ok) bad.push(j.name); console.log(ok ? 'PASS  ' : 'FAILED', j.name, Math.round((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000) + ' s'); for (const a of gh(`repos/${REPO}/check-runs/${j.id}/annotations`)) if (/^try /.test(a.message)) console.log((ok ? '         passed only at the second try. ' : '         ') + a.message.slice(0, 900)); }
  if (r.status === 'completed') { console.log(bad.length || r.conclusion !== 'success' ? 'FAILED: ' + bad.join(', ') : 'ALL PASS'); process.exit(bad.length || r.conclusion !== 'success' ? 1 : 0); } await nap(15);
}
