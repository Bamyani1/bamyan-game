// The second visit: how much of the built game comes down the line again.
// node tools/qa/second.mjs [--dist dist] [--host check|short|silent] [--city kabul] [--keep 0]   BLIND=1 DARK=1 makes it quick; needs a built game (npm run build).
// npm run replay -- built:second:visits   the same as a test, on the game that the replay builds (work/built/production); the same name works in the cloud
// Three visits with one browser that keeps its files on disk as a player's does: the first, the second, and one after the browser's own cache was emptied,
// which is what some days of other sites do to it (it is shared by all sites; in Chrome on Windows it holds 320 MB). What the game keeps itself (src/core/get.ts) must carry that visit.
// --host: what the host says about keeping files.
//   check:  "ask me each time", with a mark of the content (ETag). The play server on the Mac (tools/play.mjs) answers so, and so do the free hosts for plain files.
//   short:  "good for ten minutes", with the mark.
//   silent: no mark and no word about keeping, the worst a plain host can do.
// --keep 0: the game keeps nothing itself, to compare.
// The server in here counts what really goes over the line, helper threads included. Bytes only: never a measure of speed.
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { lasting } from './browser.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  DIST = path.resolve(opt('--dist', process.env.URL_BASE ? 'work/built/production' : 'dist')),
  KEEPS = opt('--keep', '') !== '0',
  HOST = opt('--host', 'check'),
  q = [opt('--city', '') && 'city=' + opt('--city', ''), opt('--keep', '') === '0' && 'keep=0'].filter(Boolean).join('&'),
  TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', glb: 'model/gltf-binary', m4a: 'audio/mp4' };
if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error(`${DIST} holds no built game`);
let sent = { bytes: 0, whole: 0, same: 0 };
const server = http.createServer((rq, r) => {
  const file = path.join(DIST, decodeURIComponent(new URL(rq.url, 'http://x').pathname).replace(/\/$/, '/index.html')),
    s = file.startsWith(DIST) ? fs.statSync(file, { throwIfNoEntry: false }) : null;
  if (!s?.isFile()) return r.writeHead(404).end();
  const tag = `"${s.size}-${Math.round(s.mtimeMs)}"`,
    head = { 'Content-Type': TYPE[path.extname(file).slice(1)] ?? 'application/octet-stream', ...(HOST === 'silent' ? {} : { ETag: tag, 'Cache-Control': HOST === 'short' ? 'max-age=600' : 'no-cache' }) };
  if (HOST !== 'silent' && rq.headers['if-none-match'] === tag) return (sent.same++, r.writeHead(304, head).end());
  sent.whole++;
  if (rq.method !== 'HEAD') sent.bytes += s.size;
  r.writeHead(200, { ...head, 'Content-Length': s.size });
  if (rq.method === 'HEAD') return r.end();
  fs.createReadStream(file).pipe(r);
});
await new Promise((f) => server.listen(0, 'localhost', f));
const url = `http://localhost:${server.address().port}/${q ? '?' + q : ''}`,
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bamyan-second-')),
  c = await lasting(dir),
  seen = [];
let bad = 0;
const ok = (what, yes, more = '') => (console.log(yes ? 'PASS' : 'FAIL', what, more), yes || bad++);
try {
  for (const visit of ['first visit', 'second visit', "after the browser's own cache was emptied"]) {
    const p = await c.newPage();
    if (visit.startsWith('after')) await (await c.newCDPSession(p)).send('Network.clearBrowserCache');
    sent = { bytes: 0, whole: 0, same: 0 };
    await p.goto(url);
    await p.waitForFunction('window.__ready', null, { timeout: 420000, polling: 500 });
    const secs = await p.evaluate(() => performance.now() / 1000),
      before = { ...sent },
      kept = await p.evaluate(() => window.__got.kept);
    /* what is kept is written behind the game's back: give it its time */ await p.waitForFunction('window.__drained', null, { timeout: 300000, polling: 1000 }).catch(() => {});
    await p.waitForTimeout(5000);
    const store = await p.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
    await p.close();
    seen.push({ line: before.bytes, kept });
    console.log(`${visit}: ${(before.bytes / 1e6).toFixed(1)} MB over the line before play in ${before.whole} files, ${before.same} answered "not changed", ${(kept / 1e6).toFixed(1)} MB from what the game kept; ready after ${secs.toFixed(0)} s here; ${((sent.bytes - before.bytes) / 1e6).toFixed(1)} MB more until the first minutes were through; the site's store holds ${(store / 1e6).toFixed(0)} MB`);
  }
  if (KEEPS) {
    const [a, b, d] = seen,
      mb = (n) => (n / 1e6).toFixed(1) + ' MB';
    ok('the second visit fetches nothing again', b.line < 1e6 && b.kept > 0.7 * a.line, `${mb(b.line)} over the line, ${mb(b.kept)} kept`);
    ok("with the browser's own cache emptied, the game still has its files", d.line < 0.3 * a.line && d.kept > 0.7 * a.line, `${mb(d.line)} of ${mb(a.line)} over the line`);
    console.log(bad ? `FAILED: ${bad}` : 'ALL PASS');
    if (bad) process.exitCode = 1;
  }
} catch (e) {
  console.log('FAIL', String(e).split('\n')[0]);
  process.exitCode = 1;
} finally {
  await c.close().catch(() => {});
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
