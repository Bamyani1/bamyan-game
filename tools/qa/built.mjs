// The built game, the way players get it. `npm run dev` packs no files (tools/pack), so a loader that cannot unpack is only found here.
// node tools/qa/built.mjs [--testers] newcomer.mjs free --out out   runs a script of tools/qa on it
// npm run replay -- built:s01_night                                 plays a mission on it; the same name works in the cloud
import { spawnSync, spawn } from 'child_process';
import path from 'path';
import { createServer, preview } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..');
export async function built(mode = 'production', port = 5291) {
  const outDir = path.join(ROOT, 'work/built', mode),
    r = spawnSync('npx', ['vite', 'build', '--mode', mode, '--outDir', outDir, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (r.status) throw new Error('the game does not build');
  /* some robots borrow a function out of src/: they get a copy of their own from here, which knows nothing of the running game */ const src = await createServer({
    root: ROOT,
    logLevel: 'error',
    server: { port: port + 1, hmr: false, host: 'localhost' },
  });
  await src.listen();
  const at = (q) => q.resolvedUrls.local[0].replace(/\/$/, ''),
    s = await preview({
      root: ROOT,
      logLevel: 'error',
      build: { outDir },
      preview: { port, host: 'localhost', proxy: { '^/(src|node_modules|@vite|@id|@fs)/': at(src) } },
    });
  return { url: at(s), close: () => Promise.all([s.close(), src.close()]) };
}
if (process.argv[1] === import.meta.filename) {
  const a = process.argv.slice(2),
    testers = a[0] === '--testers' && !!a.shift(),
    s = await built(testers ? 'testers' : 'production'),
    c = spawn('node', [path.join('tools/qa', a[0]), ...a.slice(1)], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, URL_BASE: s.url } });
  c.on('exit', async (code) => {
    await s.close();
    process.exit(code ?? 1);
  });
}
