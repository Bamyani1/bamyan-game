// The Dari lists in docs/dari_to_check.md.
//   node tools/qa/dari.mjs            says what is missing there: lines of chapter two, and whether the part about Sangar is out of date
//   node tools/qa/dari.mjs --write    makes the part about Sangar anew from the words.ts of all missions; nobody edits it by hand
//   node tools/qa/dari.mjs file...    only the lines of these files that are missing
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'), DOC = path.join(ROOT, 'docs/dari_to_check.md'), OLD = path.join(ROOT, 'src/game/chapter2'), NEW = path.join(ROOT, 'src/game/sangar'), FA = /[\u0600-\u06ff]/;
const args = process.argv.slice(2), write = args.includes('--write'), files = args.filter((a) => !a.startsWith('--')); let doc = fs.readFileSync(DOC, 'utf8'), n = 0;
const HEAD = '### Sangar', NOTE = 'Made by `node tools/qa/dari.mjs --write` from the words.ts files in src/game/sangar.', cell = (s) => s.replace(/\|/g, '/').replace(/\n/g, ' ');

/** Every [English, Dari] in what a words.ts exports. Lines made by a function are called with (…) for names and numbers, and with 1 and true for their other form. */
function pairs(v, put, seen = new Set()) {
  if (typeof v === 'function') { for (const a of ['(…)', 1, false]) try { pairs(v(a, a, a), put, seen); } catch { /* wants something else */ } return; }
  if (!v || typeof v !== 'object' || seen.has(v)) return; seen.add(v);
  if (Array.isArray(v)) { v.forEach((s, i) => { if (typeof s === 'string' && FA.test(s)) put(s, typeof v[i - 1] === 'string' ? v[i - 1] : ''); else pairs(s, put, seen); }); return; }
  for (const [k, s] of Object.entries(v)) if (typeof s === 'string' && FA.test(s)) { const own = v[k.replace(/Dari$|Fa$/, '')]; put(s, k === 'dari' ? (v.title ?? v.name ?? v.group ?? v.en ?? '') : typeof own === 'string' && own !== s ? own : ''); } else pairs(s, put, seen);
}
async function sangar() {
  const vite = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } }), rows = [], known = new Set();
  try {
    const M = path.join(NEW, 'missions'), Q = path.join(NEW, 'pieces'), list = [path.join(NEW, 'info.ts'), path.join(NEW, 'words.ts'), path.join(NEW, '../team/words.ts'), ...fs.readdirSync(Q).sort().filter((f) => f.endsWith('_words.ts')).map((f) => path.join(Q, f)), ...fs.readdirSync(M).sort().map((f) => path.join(M, f, 'words.ts')).filter((f) => fs.existsSync(f))];
    for (const f of list) { const w = await vite.ssrLoadModule(f), where = Object.values(w).find((v) => v?.title && v.sub)?.title ?? (f.includes('missions') ? path.basename(path.dirname(f)) : f.includes('team') ? 'Friends' : f.includes('pieces') ? path.basename(f, '_words.ts') : 'names'); pairs({ ...w }, (fa, en) => { const k = fa + '|' + en; if (known.has(k) || /\bfalse\b/.test(k)) return; known.add(k); rows.push(`| ${cell(fa)} | ${cell(en)} | ${where} |`); }); }
  } finally { await vite.close(); }
  return `${HEAD}\n\n${NOTE}\n\n| Dari | English | Where |\n|---|---|---|\n${rows.join('\n')}\n`;
}
if (!files.length) {
  const text = await sangar(), a = doc.indexOf(HEAD + '\n'), end = a < 0 ? -1 : doc.indexOf('\n#', a + HEAD.length), was = a < 0 ? '' : doc.slice(a, end < 0 ? undefined : end), count = text.split('\n').length - 7;
  if (was.trim() !== text.trim()) { if (write) { doc = a < 0 ? doc.trimEnd() + '\n\n' + text : doc.slice(0, a) + text + (end < 0 ? '' : doc.slice(end)); fs.writeFileSync(DOC, doc); console.log(`Sangar: ${count} lines written`); } else { n++; console.log('The part about Sangar is out of date: node tools/qa/dari.mjs --write'); } }
}
if (!write) for (const f of files.length ? files : fs.readdirSync(OLD).filter((f) => f.endsWith('.ts')).map((f) => path.join(OLD, f))) {
  const s = fs.readFileSync(f, 'utf8'), title = /title: '([^']+)', dari: '([^']+)'/.exec(s), S = [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'|`([^`\n]*)`/g)].map((m) => (m[1] ?? m[2]).replace(/\\'/g, "'"));
  S.forEach((q, i) => { if (!FA.test(q) || /^[۰-۹]+$/.test(q) || q.split(/\$\{(?:[^{}]|\{[^{}]*\})*\}/).every((part) => !FA.test(part) || doc.includes(part.trim()))) return; n++; let k = i - 1; while (k > 0 && (FA.test(S[k]) || S[k].length < 4)) k--; const en = title && q === title[2] ? title[1] : S[k]; console.log(`| ${q} | ${en} | ${title?.[1] ?? path.basename(f)}${title && q === title[2] ? ', mission title' : ''} |`); });
}
process.exit(n ? 1 : 0);
