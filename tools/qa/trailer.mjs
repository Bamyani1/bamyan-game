// Films shots for the trailer inside the missions: the good robot plays (missions.mjs, bot.mjs), and one or more cameras of our own look on. Square pictures, so that a wide and an upright film can be cut from the same take.
// node tools/qa/trailer.mjs <reel>[.shot+shot] --out out [--size 1920x1920] [--fps 30] [--quality ultra]   needs npm run dev on port 5199. The reels and their cameras: tools/clips/reels.js
//   <reel>_<shot>_<camera>.mp4 without sound, <reel>_<shot>.json: what the game asked of its mixer, for sound.mjs --log. On a free Mac: npm run cloud -- --mac <branch> "trailer.mjs night --out out"
import fs from 'fs';
import path from 'path';
import { execSync, spawn } from 'child_process';
import { pathToFileURL } from 'url';
import { clock } from './clock.mjs';
process.env.LONG ??= '38';
const { launch } = await import('./browser.mjs'),
  { bots } = await import('./chapter2.mjs'),
  { REELS } = await import('../clips/reels.js');
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  [name, only] = av[0].split('.'),
  reel = REELS[name],
  OUT = path.resolve(opt('--out', 'out')),
  [W, H] = opt('--size', '1920x1920').split('x').map(Number),
  FPS = +opt('--fps', 30),
  EVERY = Math.round(60 / FPS),
  here = import.meta.dirname,
  read = (f) => fs.readFileSync(path.join(here, f), 'utf8'),
  part = (src, n) => src.match(new RegExp(`^(?:async )?function ${n}\\([^)]*\\) \\{[\\s\\S]*?^\\}`, 'm'))[0],
  soft = (s) => s.replace(/\b(?:P\.camera|c)\.yaw = ([^;]+);/g, 'window.__turn("yaw", $1);').replace(/\bc\.pitch = ([^;]+);/g, 'window.__turn("pitch", $1);');
fs.mkdirSync(OUT, { recursive: true });
try {
  execSync('ffmpeg -version', { stdio: 'ignore' });
} catch {
  execSync('HOMEBREW_NO_AUTO_UPDATE=1 brew install -q ffmpeg > /dev/null', { stdio: ['ignore', 'inherit', 'inherit'] });
}
const b = await launch(),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.setDefaultTimeout(900000);
p.on('pageerror', (e) => told('PAGEERROR', e.message));
p.on('console', (m) => m.type() === 'error' && told('ERROR', m.text().slice(0, 300)));
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.addInitScript(`(${part(read('watch.mjs'), 'early')})()`);
await p.addInitScript(`(${part(read('watch.mjs'), 'ears')})()`);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&quality=${opt('--quality', 'ultra')}&${reel.query}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { polling: 500 });
told('ready');
await p.evaluate(`(${part(read('missions.mjs'), 'inject')})()`);
if (reel.bot) {
  const { bots: own } = await import(pathToFileURL(path.resolve(here, '../../src/game/sangar/missions', reel.bot, 'bot.mjs')).href);
  await p.evaluate(`(${bots})()`);
  await p.evaluate(`(${soft(String(own))})()`);
}
await p.evaluate(async (name) => {
  const { film } = await import('/tools/clips/film.js');
  await film(name);
}, name);
if (reel.bot) await p.evaluate(`(${soft(part(read('missions.mjs'), 'autopilot'))})()`);
const shots = await p.evaluate(() => window.__film.names());
for (const s of shots) {
  if (only && !only.split('+').includes(s.name)) continue;
  let r;
  do r = await p.evaluate(([n, a]) => window.__film.until(n, a), [s.name, 600]);
  while (r.wait);
  told(s.name, r.missed ? 'missed' : 'at', JSON.stringify(r));
  if (r.missed) continue;
  s.cams = r.cams;
  const n = Math.round(s.secs * FPS),
    s0 = Date.now(),
    ff = s.cams.map((c) =>
      spawn(
        'ffmpeg',
        `-y -loglevel error -f image2pipe -c:v mjpeg -framerate ${FPS} -i - -c:v libx264 -preset fast -crf 17 -pix_fmt yuv420p ${path.join(OUT, `${name}_${s.name}_${c}.mp4`)}`.split(' '),
        { stdio: ['pipe', 'inherit', 'inherit'] },
      ),
    ),
    end = ff.map((f) => new Promise((r) => f.on('close', r)));
  for (let f = 0; f < n; f++) {
    const l = await p.evaluate(([f, v]) => window.__film.frame(f, v), [f, EVERY]);
    for (const [i, j] of l.entries()) if (!ff[i].stdin.write(Buffer.from(j, 'base64'))) await new Promise((r) => ff[i].stdin.once('drain', r));
  }
  ff.forEach((f) => f.stdin.end());
  await Promise.all(end);
  fs.writeFileSync(path.join(OUT, `${name}_${s.name}.json`), JSON.stringify({ from: r.t, to: await p.evaluate(() => window.__film.now()), calls: await p.evaluate(() => window.__ears ?? []) }));
  told(s.name, n, 'pictures', ((Date.now() - s0) / 1000 / n).toFixed(2), 's each');
}
await b.close();
process.exit(0);
