// His arms and the AK as he sees them, without the game: node tools/qa/gunview.mjs <outdir> [name,...]
// Sheets of each clip (clips), poses at night and at noon (poses, noon), the sights in pixels (sights), standing still (drift), one shot (kick), flash (flash), a wall at half a metre (wall).
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs';
const [, , out = 'work/gunview', want = 'poses,clips'] = process.argv; fs.mkdirSync(out, { recursive: true }); const ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5400 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 810 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (!/ReadPixels|GPU stall|vite|Automatic fallback/.test(m.text())) console.log(m.text().slice(0, 900)); });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/gunview.html?qa&try=post&v=new`); await p.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  const save = (n, d) => { fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('wrote', n); };
  /** list of [title, code that sets the moment, angle of view] */
  const sheet = async (name, list, cols = 4, w = 480) => save(name, await p.evaluate(async ({ list, cols, w }) => { const h = (w * 9) / 16, c = document.createElement('canvas'); c.width = w * Math.min(cols, list.length); c.height = h * Math.ceil(list.length / cols); const x = c.getContext('2d'); for (const [i, [t, code, fov]] of list.entries()) { await (0, eval)(`(async()=>{${code}})()`); x.drawImage(await __draw(fov ?? 60, i ? 1 : 3), (i % cols) * w, Math.floor(i / cols) * h, w, h); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(t, (i % cols) * w + 8, Math.floor(i / cols) * h + 18); } return c.toDataURL('image/jpeg', 0.92); }, { list, cols, w }));
  const run = 'const go=(s)=>{for(let i=0;i<Math.round(s*60);i++)__step(1/60)};', calm = `${run} arms.still(); arms.drop=0; Object.assign(arms.wish,{sights:false,sprint:false,crouch:0,wall:0}); link.cam.pace=0; link.cam.phase=0; link.cam.side=0; link.cam.turn.yaw=0; __wall(-1);`;
  const clip = (c, a, z, n) => Array.from({ length: n }, (_, i) => { const t = a + ((z - a) * i) / (n - 1); return [`${c} ${t.toFixed(2)}`, `${calm} arms.play('rest',0); arms.take.still(${t}); arms.hang(true);`]; });
  const POSES = [['hip', calm + 'go(.2)'], ['sights', calm + 'arms.wish.sights=true; go(1)', 48], ['half way up', calm + 'arms.wish.sights=true; go(.12)', 54], ['crouch', calm + 'arms.wish.crouch=1; go(1)'], ['sprint', calm + 'arms.wish.sprint=true; link.cam.pace=6; link.cam.phase=.25; go(.5)'], ['sprint, other foot', calm + 'arms.wish.sprint=true; link.cam.pace=6; link.cam.phase=.75; go(.5)'], ['wall', calm + '__wall(.5); arms.wish.wall=1; go(1)'], ['looks down', calm + '__look(0,-.9); go(.2); ']];
  for (const q of want.split(',')) {
    await p.evaluate(() => { __set(true); __look(0, 0); });
    if (q === 'poses') { await sheet('poses_night', POSES); await p.evaluate(() => { __look(0, 0); }); }
    else if (q === 'noon') { await p.evaluate(() => __set(false)); await sheet('poses_noon', POSES); }
    else if (q === 'clips') { await p.evaluate(() => __set(false)); await sheet('clip_load', clip('load', 3.27, 5.07, 12)); await sheet('clip_empty', clip('empty', 0.25, 3.23, 12)); await sheet('clip_draw', clip('draw', 5.43, 6.6, 12)); await sheet('clip_away_blow', [...clip('away', 5.1, 5.43, 4), ...clip('blow', 7.4, 8.1, 8)]); }
    else if (q.startsWith('one:')) { const [, n, code, fov] = q.split(':'); await sheet(n, [[n, calm + decodeURIComponent(code), +(fov ?? 60)]], 1, 1440); }
  }
} finally { await b.close(); await srv.close(); }
