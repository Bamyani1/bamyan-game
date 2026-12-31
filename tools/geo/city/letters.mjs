// Measures the joined Dari and Pashto letters of the boards: node tools/geo/city/letters.mjs   (a minute; run it again when a new letter or mark turns up, qa/shops.mjs says so)
// Writes src/world/town/street/dari_letters.json: every form of the Dari alphabet, and the others (Pashto letters, marks) that stand in src/city/*/shops.json and dari_words.json, with its width in thousandths of the letter height. Noto Naskh Arabic (SIL Open Font License 1.1).
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from '../../qa/browser.mjs';
const ROOT = path.resolve(import.meta.dirname, '../../..'), OUT = path.join(ROOT, 'src/world/town/street/dari_letters.json'), at = (f) => path.join(ROOT, f), json = (f) => JSON.parse(fs.readFileSync(at(f), 'utf8'));
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, '{}'); const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } }), { forms, FA_EM } = await vite.ssrLoadModule('/src/world/town/street/dari.ts');
const all = new Set(), add = (s) => s && forms(s).forEach((f) => f !== ' ' && all.add(f)); for (const c of [...'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئءآؤ', 'لا', 'لآ']) for (const s of [c, 'ب' + c, c + 'ب', 'ب' + c + 'ب']) add(s); for (const c of '۰۱۲۳۴۵۶۷۸۹،()«»-') add(c);
for (const d of fs.readdirSync(at('src/city'))) { if (fs.existsSync(at(`src/city/${d}/shops.json`))) json(`src/city/${d}/shops.json`).at.forEach((q) => add(q[5])); } Object.values(json('src/world/town/street/dari_words.json')).forEach(add);
const b = await launch(), p = await b.newPage(), font = fs.readFileSync(at('public/assets/fonts/noto-naskh-arabic-arabic-700-normal.woff2')).toString('base64');
const got = await p.evaluate(async ([font, all, em]) => {
  const F = new FontFace('Naskh', `url(data:font/woff2;base64,${font})`); await F.load(); document.fonts.add(F); const x = document.createElement('canvas').getContext('2d'); x.font = '1000px Naskh, Arial, sans-serif'; x.direction = 'rtl'; x.textAlign = 'right'; const tie = x.measureText('ـ').width, o = {};
  for (const f of all) { const l = f.length > 1 && f.endsWith('ـ'), r = f.length > 1 && f.startsWith('ـ'), m = x.measureText(f), w = m.width - (l ? tie : 0) - (r ? tie : 0); /* a tail that reaches under the next word or letter gets its room */ o[f] = Math.round(w + (l ? 0 : Math.max(0, m.actualBoundingBoxLeft - m.width - 8))); }
  return o;
}, [font, [...all], FA_EM]);
fs.writeFileSync(OUT, JSON.stringify(got, null, 0).replace(/,"/g, ',\n"') + '\n'); console.log(Object.keys(got).length, 'forms'); await b.close(); await vite.close(); process.exit(0);
