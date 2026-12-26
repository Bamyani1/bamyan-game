// Builds the page to turn and zoom the new hero into a folder of its own. Usage: node tools/characters/jan/turn.mjs <out dir> <chosen picture.jpg>
import { build } from 'vite'; import fs from 'fs'; import path from 'path';
const [, , out, picked] = process.argv, here = import.meta.dirname, from = path.resolve(here, '../../../public/assets/characters'), to = path.join(path.resolve(out), 'assets/characters');
await build({ root: here, base: './', publicDir: false, logLevel: 'warn', build: { target: 'es2022', outDir: path.resolve(out), emptyOutDir: true, assetsDir: 'code', chunkSizeWarningLimit: 6000, rollupOptions: { input: path.join(here, 'turn.html'), output: { entryFileNames: 'code/[name].js', chunkFileNames: 'code/[name].js' } } } });
fs.renameSync(path.join(out, 'turn.html'), path.join(out, 'index.html')); fs.mkdirSync(to, { recursive: true });
const all = JSON.parse(fs.readFileSync(path.join(from, 'manifest.json'), 'utf8')), { hero, jan } = all.characters; fs.writeFileSync(path.join(to, 'manifest.json'), JSON.stringify({ ...all, characters: { hero, jan } }));
for (const f of ['jan.glb', 'jan_lod1.glb', 'hero.glb', 'hero_lod1.glb', 'anims.glb', 'anims2.glb']) fs.writeFileSync(path.join(to, `${f}.txt`), fs.readFileSync(path.join(from, f)).toString('base64'));
if (picked) fs.copyFileSync(picked, path.join(out, 'picked.jpg'));
