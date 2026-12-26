// Which missions a change can touch: follows the imports from every changed file up to the missions that use it. Whatever reaches the game itself (engine, people, guns, screen) touches them all.
// Usage: node tools/qa/touched.mjs [commit to compare with, else origin/next]     npm run cloud -- <branch> changed does the same on GitHub
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FOLDERS } from './folders.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  rel = (f) => path.relative(ROOT, f).replaceAll('\\', '/'),
  TALES = 'src/game/sangar/missions/',
  LISTS = new Set(['src/game/sangar/index.ts', 'src/game/chapter2/index.ts', 'src/game/chapters.ts']);
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
/** file to the files that import it; what is imported only as a type does nothing while playing */
function users() {
  const src = walk('src'),
    all = new Set(src),
    by = new Map();
  for (const f of src)
    if (/\.ts$/.test(f))
      for (const m of fs
        .readFileSync(path.join(ROOT, f), 'utf8')
        .matchAll(/(import\s+type\b[^;]*?from\s*)?(?:from\s*|import\s*\(?\s*|new URL\(\s*)?['"](\.{1,2}\/[^'"?]+)/g)) {
        if (
          m[1] ||
          /(?:import|export)\s+type\b[^;'"]*$/.test(
            m.input
              .slice(Math.max(0, m.index - 300), m.index + 1)
              .split(';')
              .pop(),
          )
        )
          continue;
        const to = rel(path.resolve(ROOT, path.dirname(f), m[2]));
        const hit = [to, to + '.ts', to + '/index.ts'].find((x) => all.has(x));
        if (hit) (by.get(hit) ?? by.set(hit, new Set()).get(hit)).add(f);
      }
  return by;
}
/** Names for tools/qa/all.mjs: 'all', or the groups and missions, or nothing. `files`: changed files; `two`: the missions of chapter two. */
export function touched(files, two) {
  const by = users(),
    out = new Set(),
    seen = new Set();
  let why = '';
  const own = (f) => {
    if (f.startsWith(TALES)) {
      const d = f.slice(TALES.length).split('/')[0];
      return d === '02_latif' || FOLDERS[d] ? [d] : null;
    }
    const n = /^src\/game\/chapter2\/(\w+)\.ts$/.exec(f)?.[1];
    if (two.includes(n)) return [n, 'back-' + n, ...(n === 'flame' || n === 'photo' ? [] : ['fail-' + n])];
    return f === 'src/game/story.ts' ? ['chapter1'] : null;
  };
  const up = (f, from) => {
    if (seen.has(f)) return;
    seen.add(f);
    const o = own(f);
    o?.forEach((n) => out.add(n));
    const next = [...(by.get(f) ?? [])].filter((g) => !(o && LISTS.has(g)));
    if (/^src\/(main|start)\.ts$/.test(f) || (!next.length && !o && !/\.ts$/.test(f))) why ||= `${from} belongs to the whole game`;
    /* a .ts that nobody imports is not in the game yet */ next.forEach((g) => up(g, from));
  };
  for (const f of files) {
    if (/^(docs|\.github)\/|\.md$|^LICENSE/.test(f)) continue;
    const pub = /^public\/assets\/sangar\/([^/]+)\//.exec(f)?.[1];
    if (/^src\//.test(f)) {
      if (fs.existsSync(path.join(ROOT, f)) || own(f)) up(f, f);
      else why ||= `${f} is gone`;
    } else if (pub && FOLDERS[pub]) out.add(pub);
    else if (/^tools\/qa\/(\w+)\.mjs$/.test(f)) {
      const n = f.slice(9, -4);
      if (/^(missions|browser|all|folders|kinds)$/.test(n)) why ||= `${f} plays every mission`;
      else if (n === 'chapter2') out.add('chapter2');
      else if (n === 'sangar') out.add('02_latif');
      else if (n === 'bugs' || n === 'pad') out.add(n);
    } else if (/^tools\//.test(f)) continue;
    else why ||= `${f} belongs to the whole game`;
  }
  return { names: why ? ['all'] : [...out], why };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const two = ['flame', 'road', 'guest', 'hot', 'lamb', 'ledge', 'photo', 'race'];
  if (process.argv[2] === '--files') {
    const l = fs.readFileSync(process.argv[3], 'utf8').split('\n').filter(Boolean),
      t = touched(l, two);
    console.error(t.why);
    console.log(l.length >= 300 ? 'all' : t.names.join(' '));
    /* GitHub names at most 300 files */ process.exit(0);
  }
  const base = process.argv[2] ?? 'origin/next',
    files = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean),
    t = touched(files, two);
  console.log(files.length, 'files changed:', t.names.join(' ') || 'no mission', t.why && `(${t.why})`);
}
