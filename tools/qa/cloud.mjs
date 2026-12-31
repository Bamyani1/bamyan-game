// Plays missions on GitHub's free computers, side by side, and waits for the result. The branch has to be pushed first.
// Usage: npm run cloud -- <branch> <names as for npm run replay, or changed: what the branch can have touched since next; all: only next, before it goes into main> [--fast 0] [--side 36: computers at once, 36 for all, so that 4 stay for others]
//        npm run cloud -- --run <number>   goes on waiting for a run
//        npm run cloud -- --mac <branch> "shot.mjs out/a.png 'qa&t=10' 5" [--to <folder>]   a picture script on a free Mac with a graphics chip; what it writes to out/ comes back
// The same command once more, after it was cut off or beside the first one, waits for the run that is there already; --again starts a new one.
// All threads together may ask GitHub 5000 times an hour. So this asks seldom, and waits when it is refused: don't ask beside it in a loop of your own.
// Replays: the rules of a mission, never its looks, its feel or its speed. What fails here though nobody touched it: play it again alone, then on the Mac.
import { execFileSync, spawnSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
const REPO = process.env.CLOUD_REPO ?? 'Bamyani1/bamyan-game',
  HOME = `repos/${REPO}/actions`,
  NOTES = path.resolve(import.meta.dirname, '../../work/cloud'),
  args = process.argv.slice(2),
  opt = (k) => {
    const i = args.indexOf(k);
    return i < 0 ? null : args.splice(i, 2)[1];
  },
  flag = (k) => args.includes(k) && !!args.splice(args.indexOf(k), 1),
  nap = (s) => new Promise((r) => setTimeout(r, s * 1000)),
  clock = (ms) => new Date(ms).toISOString().slice(11, 16) + ' UTC';
let left = 5000,
  born = 0; /* when this started a run: for a while GitHub may not find it yet */

/** Seconds to wait before GitHub answers again; 0: it was no refusal for asking too often. */
export function patience(status, head, body, now = Date.now()) {
  if (status !== 429 && !(status === 403 && (head['x-ratelimit-remaining'] === '0' || head['retry-after'] || /rate limit/i.test(body)))) return 0;
  if (head['retry-after']) return +head['retry-after'] + 1;
  return head['x-ratelimit-remaining'] === '0' ? Math.max(5, +head['x-ratelimit-reset'] - now / 1000 + 2) : 90;
}
const tags = new Map();
/** Asks GitHub. A question whose answer has not changed since is free. */
async function gh(where, ...more) {
  const ask = !more.length;
  for (let n = 1; ; n++) {
    const old = ask && tags.get(where),
      r = spawnSync('gh', ['api', '-i', where, ...more, ...(old ? ['-H', `If-None-Match: ${old.tag}`] : [])], { encoding: 'utf8', maxBuffer: 1 << 26 }),
      cut = r.stdout?.search(/\r?\n\r?\n/) ?? -1,
      top = cut < 0 ? '' : r.stdout.slice(0, cut),
      body = cut < 0 ? '' : r.stdout.slice(cut).trim(),
      status = +(top.match(/^HTTP\/\S+ (\d+)/)?.[1] ?? 0),
      head = Object.fromEntries([...top.matchAll(/^([\w-]+): *(.*?)\r?$/gm)].map((m) => [m[1].toLowerCase(), m[2]]));
    if (head['x-ratelimit-remaining']) left = +head['x-ratelimit-remaining'];
    if (status === 304) return old.is;
    if (status >= 200 && status < 300) {
      const is = body ? JSON.parse(body) : null;
      if (ask && head.etag) tags.set(where, { tag: head.etag, is });
      return is;
    }
    const wait = patience(status, head, body);
    if (wait) {
      const s = wait + Math.random() * 60; /* not all threads in the same second */
      console.log(`GitHub has been asked too often by all threads together; this waits until ${clock(Date.now() + s * 1000)} and goes on by itself`);
      await nap(s);
    } else if (ask && n < 8 && (!status || status >= 500 || (status === 404 && Date.now() - born < 180000))) await nap(15 * n);
    else throw Object.assign(new Error(`GitHub: ${status || 'no answer'} ${body.slice(0, 300)} ${r.stderr ?? ''}`), { status });
  }
}

async function main() {
  const mac = flag('--mac'),
    again = flag('--again'),
    flow = `${HOME}/workflows/${mac ? 'mac.yml' : 'replay.yml'}`,
    to = opt('--to') ?? 'work/mac',
    fast = opt('--fast') ?? '1',
    side = opt('--side') ?? (args.includes('all') ? '36' : '40'),
    home = opt('--from') ?? 'next';
  let run = opt('--run'),
    note = null;
  const keep = (o) => {
    if (!note) return;
    fs.mkdirSync(NOTES, { recursive: true });
    fs.writeFileSync(note, JSON.stringify(o));
  };
  if (!run) {
    const git = (...a) => spawnSync('git', a, { encoding: 'utf8' }).stdout.trim(),
      names = args.slice(1).join(' ');
    let branch = args[0];
    if (!branch || !names) {
      console.log('npm run cloud -- <branch> <missions or all>');
      process.exit(2);
    }
    /* a name nobody can play is told here, before GitHub is asked for a computer */ if (!mac && !['all', 'changed'].includes(names)) {
      const l = spawnSync('node', [path.join(import.meta.dirname, 'all.mjs'), '--list', ...args.slice(1)], { encoding: 'utf8' });
      if (l.status) {
        console.log('FAILED: ' + (l.stderr.trim().split('\n').pop() || 'the names could not be read'));
        process.exit(1);
      }
    }
    /* GitHub fetches only whole commit numbers */ if (/^[0-9a-f]{7,39}$/.test(branch))
      branch = git('rev-parse', '--verify', '--quiet', branch + '^{commit}') || (await gh(`repos/${REPO}/commits/${branch}`)).sha;
    const sha = /^[0-9a-f]{40}$/.test(branch) ? branch : git('ls-remote', 'origin', `refs/heads/${branch}`).split('\t')[0],
      title = `${branch}: ${names}`;
    if (sha) note = path.join(NOTES, crypto.createHash('sha1').update([sha, title, mac, fast, home].join('\n')).digest('hex').slice(0, 16) + '.json');
    const was = !again && note && fs.existsSync(note) ? JSON.parse(fs.readFileSync(note, 'utf8')) : null,
      find = async (since) =>
        (await gh(`${flow}/runs?event=workflow_dispatch&per_page=30`)).workflow_runs.find((r) => r.display_title === title && Date.parse(r.created_at) > since)
          ?.id;
    if (was && !was.told) {
      run = was.run ?? (await find(was.at));
      if (run) console.log('this run was started already, no second one');
    }
    if (!run) {
      born = Date.now();
      const at = born - 5000,
        inputs = { branch, ...(mac ? { command: names } : { missions: names, fast, ...(side === '40' ? {} : { side }) }) };
      try {
        const r = await gh(
          `${flow}/dispatches`,
          '-X',
          'POST',
          '-f',
          `ref=${home}`,
          '-F',
          'return_run_details=true',
          ...Object.entries(inputs).flatMap(([k, v]) => ['-f', `inputs[${k}]=${v}`]),
        );
        run = r?.workflow_run_id;
      } catch (e) {
        if (e.status && e.status < 500) throw e; /* no answer: it may have started all the same */
      }
      keep({ run, at });
      for (let i = 1; i < 7 && !run; i++) {
        await nap(5 * i);
        run = await find(at);
      }
      if (!run) throw new Error('GitHub did not start the run');
      keep({ run, at });
    }
  }
  console.log(`https://github.com/${REPO}/actions/runs/${run}`);
  const told = new Set(),
    bad = [],
    all = async () => {
      const l = [];
      for (let p = 1; ; p++) {
        const j = (await gh(`${HOME}/runs/${run}/jobs?per_page=100&page=${p}`)).jobs;
        l.push(...j);
        if (j.length < 100) return l;
      }
    };
  /** What is new; how a mission passed is only asked where there is something to tell. */
  const tell = async (jobs, counts) => {
    for (const j of jobs) {
      if (j.status !== 'completed' || told.has(j.id)) continue;
      const ok = j.conclusion === 'success';
      if (ok && !counts) continue;
      told.add(j.id);
      if (!ok) bad.push(j.name);
      console.log(ok ? 'PASS  ' : 'FAILED', j.name, Math.round((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000) + ' s');
      if (!mac && (!ok || j.name === 'plan' || (counts.get(j.id) ?? 2) > 1))
        for (const a of await gh(`repos/${REPO}/check-runs/${j.id}/annotations`))
          if (/^(try|touched|unknown|passed in)/.test(a.message))
            console.log((ok && /^try/.test(a.message) ? '         passed only at the second try. ' : '         ') + a.message.slice(0, 900));
    }
  };
  const start = Date.now();
  let seen = start;
  for (;;) {
    const r = await gh(`${HOME}/runs/${run}`);
    if (r.status === 'completed') {
      const counts = new Map();
      if (!mac)
        for (let p = 1; ; p++) {
          const l = (await gh(`repos/${REPO}/check-suites/${r.check_suite_id}/check-runs?per_page=100&page=${p}`)).check_runs;
          for (const c of l) counts.set(c.id, c.output.annotations_count);
          if (l.length < 100) break;
        }
      await tell(await all(), counts);
      if (mac)
        for (const a of (await gh(`${HOME}/runs/${run}/artifacts`)).artifacts) {
          const zip = path.join(os.tmpdir(), `out-${run}.zip`);
          fs.mkdirSync(to, { recursive: true });
          const out = fs.openSync(zip, 'w');
          execFileSync('gh', ['api', `${HOME}/artifacts/${a.id}/zip`], { stdio: ['ignore', out, 'inherit'] });
          fs.closeSync(out);
          execFileSync('unzip', ['-oq', zip, '-d', to]);
          console.log(fs.readFileSync(path.join(to, 'log.txt'), 'utf8').slice(0, 3000), 'in', to, fs.readdirSync(to).join(' '));
        }
      keep({ run, told: true });
      const lost = bad.length || r.conclusion !== 'success',
        some = /: changed$/.test(r.display_title ?? ''),
        played = mac || (await all()).some((j) => !['plan', 'check'].includes(j.name) && j.conclusion === 'success');
      /* a run in which no mission was played never reads as a pass */
      console.log(lost ? 'FAILED: ' + bad.join(', ') : played ? 'ALL PASS' : 'NOTHING WAS PLAYED: typecheck and build passed, but no mission ran' + (some ? ', the branch touches none' : ''));
      if (!lost && !played && !some) process.exit(1);
      process.exit(lost ? 1 : 0);
    }
    /* what failed is told while the others still play */ if (!mac && Date.now() - seen > 170000) {
      seen = Date.now();
      await tell(await all());
    }
    const age = (Date.now() - Date.parse(r.run_started_at ?? r.created_at)) / 1000;
    await nap(left < 1000 ? 180 : age < 60 ? 60 : age < 600 ? 40 : 90);
  }
}
if (process.argv[1] === import.meta.filename) await main();
