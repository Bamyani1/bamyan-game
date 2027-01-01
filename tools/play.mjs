// The versions Bamyani plays, side by side at one address: an open game stays whole on the version it was loaded with, and every new page load gets the newest. So a version goes up without anybody closing the game.
// Usage: node tools/play.mjs <folder> [--port 5290]        serves <folder>/<name>/ as /v/<name>/; the file <folder>/newest holds the name for the next page load
//        node tools/play.mjs <folder> --up <dist> <name>   copies a built game in and makes it the newest (going back: --up with the name alone)
// The saved games belong to the address with its port, so they stay. An old and a new tab share them: the later save wins.
import { execFileSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
const args = process.argv.slice(2),
  opt = (k) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : null),
  port = +(opt('--port') ?? 5290),
  up = args.indexOf('--up'),
  HOME = path.resolve(args[0] ?? 'work/play'),
  NEWEST = path.join(HOME, 'newest'),
  good = (n) => /^[\w-]+$/.test(n ?? '') && fs.existsSync(path.join(HOME, n, 'index.html')),
  stop = (why) => {
    console.log(why);
    process.exit(1);
  };
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', mp4: 'video/mp4', glb: 'model/gltf-binary' };

function put(dist, name) {
  if (!/^[\w-]+$/.test(name ?? '')) stop('a name has only letters, numbers, _ and -');
  const to = path.join(HOME, name);
  if (dist) {
    if (fs.existsSync(to)) stop(`${to} is there already`);
    if (!fs.existsSync(path.join(dist, 'index.html'))) stop(`${dist} holds no built game`);
    fs.mkdirSync(HOME, { recursive: true });
    /* on the Mac cp -c shares the blocks (1 MB instead of 458), which cpSync does not do there */
    if (process.platform === 'darwin') execFileSync('cp', ['-Rc', path.resolve(dist), to + '.part']);
    else fs.cpSync(dist, to + '.part', { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
    fs.renameSync(to + '.part', to);
  }
  if (!good(name)) stop(`no version ${name} in ${HOME}`);
  fs.writeFileSync(NEWEST + '.part', name);
  fs.renameSync(NEWEST + '.part', NEWEST);
  const old = fs.readdirSync(HOME).filter((n) => n !== name && good(n));
  console.log(`${name} is the newest. Also there: ${old.join(' ') || 'none'}. Nothing was deleted; an open game may still use an old one.`);
}

function answer(q, r) {
  const say = (code, head = {}, text = '') => r.writeHead(code, { 'Cache-Control': 'no-store', ...head }).end(text),
    url = new URL(q.url, 'http://localhost'),
    [, name, rest] = /^\/v\/([\w-]+)\/(.*)$/.exec(url.pathname) ?? [],
    page = q.headers['sec-fetch-dest'] === 'document' || (!q.headers['sec-fetch-dest'] && /text\/html/.test(q.headers.accept ?? ''));
  if (q.method !== 'GET' && q.method !== 'HEAD') return say(405);
  /* the saved games belong to the name localhost: who comes by 127.0.0.1 is sent there */ if (q.headers.host && !/^localhost(:\d+)?$/.test(q.headers.host)) return say(302, { Location: `http://localhost:${port}${q.url}` });
  if (!name || page) {
    const now = fs.existsSync(NEWEST) ? fs.readFileSync(NEWEST, 'utf8').trim() : '';
    if (!good(now)) return say(503, {}, 'no version is up');
    /* a page asked for by a wrong ending, as a link copied with a sign after it, opens the game all the same */
    if (name !== now) return url.pathname === '/' || name || page ? say(302, { Location: `/v/${now}/${url.search.replace(/(%60|[)*,.'"\]>])+$/, '')}` }) : say(404);
  }
  const root = path.join(HOME, name),
    file = path.join(root, decodeURIComponent(rest) || 'index.html');
  if (!file.startsWith(root + path.sep)) return say(403);
  const s = fs.statSync(file, { throwIfNoEntry: false });
  if (!s?.isFile()) return page ? say(302, { Location: `/v/${name}/` }) : say(404);
  const tag = `"${s.size}-${Math.round(s.mtimeMs)}"`,
    head = { 'Cache-Control': 'no-cache', ETag: tag, 'Accept-Ranges': 'bytes', 'Content-Type': TYPE[path.extname(file).slice(1)] ?? 'application/octet-stream' };
  if (q.headers['if-none-match'] === tag) return r.writeHead(304, head).end();
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? ''),
    part = m && (m[1] || m[2]),
    from = !part ? 0 : m[1] ? +m[1] : Math.max(0, s.size - +m[2]),
    to = part && m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1;
  if (part && (from > to || from >= s.size)) return say(416, { 'Content-Range': `bytes */${s.size}` });
  r.writeHead(part ? 206 : 200, { ...head, 'Content-Length': Math.max(0, to - from + 1), ...(part ? { 'Content-Range': `bytes ${from}-${to}/${s.size}` } : {}) });
  if (q.method === 'HEAD' || !s.size) return r.end();
  fs.createReadStream(file, { start: from, end: to }).on('error', () => r.destroy()).pipe(r);
}

/** What was asked and what came of it, in <folder>/requests.log: every page, and every file that did not come. So a player's "it does not work" can be looked up. */
function note(q, r) {
  const dest = q.headers['sec-fetch-dest'] ?? '',
    code = r.writableFinished ? r.statusCode : 'cut off';
  if (dest !== 'document' && code !== 'cut off' && code < 400 && !(dest === '' && code >= 300)) return;
  try {
    const log = path.join(HOME, 'requests.log'),
      who = /(Edg|OPR|Firefox|Chrome|Safari|curl|Electron)\/[\d.]+/.exec(q.headers['user-agent'] ?? '')?.[0] ?? (q.headers['user-agent'] ?? '').slice(0, 40);
    if (fs.statSync(log, { throwIfNoEntry: false })?.size > 2e6) fs.renameSync(log, log + '.old');
    fs.appendFileSync(log, `${new Date().toISOString()} ${code} ${q.method} ${q.headers.host ?? ''}${q.url} ${dest || '-'} ${who}${q.headers.range ? ' ' + q.headers.range : ''}\n`);
  } catch {
    /* the game comes first */
  }
}

if (up >= 0) {
  const [a, b] = args.slice(up + 1);
  put(b ? a : null, b ?? a);
} else {
  let open = 0;
  /* both ways a browser may reach localhost */ for (const host of ['::1', '127.0.0.1'])
    http
      .createServer((q, r) => {
        r.on('close', () => note(q, r));
        try {
          answer(q, r);
        } catch (e) {
          console.log(q.url, e.message);
          if (!r.headersSent) r.writeHead(400);
          r.end();
        }
      })
      .on('error', (e) => {
        console.log(host, e.message);
        if (e.code === 'EADDRINUSE') process.exit(1);
      })
      .listen(port, host, () => ++open === 1 && console.log(`http://localhost:${port}/ from ${HOME}`));
}
