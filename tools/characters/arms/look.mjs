// Pictures of arms and gun without the game: node tools/characters/arms/look.mjs <job.json> <out.jpg>
// job: { rig, arms?, hide?, restQ?, light?, size?: [w, h], cols?, shots: [{ t, view, light?, label? }] }; paths from the root of the repository or /tmp/...
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const root = path.resolve(import.meta.dirname, '../../..'),
  type = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' },
  job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')),
  out = process.argv[3];
const server = http.createServer((q, s) => {
  const u = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)),
    f = u.startsWith('/tmp/') ? u : path.join(root, u);
  fs.readFile(f, (e, d) => (e ? s.writeHead(404).end() : s.writeHead(200, { 'content-type': type[path.extname(f)] ?? 'application/octet-stream' }).end(d)));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({
  executablePath: ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((f) => fs.existsSync(f)),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/tools/characters/arms/look.html`);
  await p.waitForFunction('window.ready', null, { timeout: 40000 });
  const url = (f) => f && (f.startsWith('/') ? f : '/' + f);
  await p.evaluate((q) => void (window.restQ = q), job.restQ ?? {});
  console.log(JSON.stringify(await p.evaluate(([a, c, h]) => window.load(a, c, h), [url(job.rig), url(job.arms), job.hide ?? []])));
  const [w, h] = job.size ?? [640, 360],
    dir = fs.mkdtempSync('/tmp/look-');
  for (const [i, x] of job.shots.entries()) {
    const d = await p.evaluate(([t, v, w, h, l]) => (window.light(l), window.shot(t, v, w, h)), [x.t, x.view, w, h, x.light ?? job.light ?? 'noon']);
    fs.writeFileSync(`${dir}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  }
  execFileSync('python3', [
    path.join(import.meta.dirname, 'sheet.py'),
    dir,
    out,
    String(job.cols ?? 4),
    JSON.stringify(job.shots.map((x) => x.label ?? `${x.t.toFixed(2)} s`)),
  ]);
  fs.rmSync(dir, { recursive: true });
} finally {
  await b.close();
  server.close();
}
