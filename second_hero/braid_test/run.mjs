// node second_hero/braid_test/run.mjs <out dir> <port>: moves, numbers and pictures of the braid
import { launch } from '../../tools/qa/browser.mjs'; import { createServer } from 'vite'; import fs from 'fs';
const [, , out, port = '5441'] = process.argv; fs.mkdirSync(out, { recursive: true });
const s = await createServer({ cacheDir: `/tmp/w/vite${port}`, server: { port: +port, hmr: false, watch: null, fs: { strict: false } }, logLevel: 'error' }); await s.listen(); const b = await launch();
const MOVES = [['stand', 1.5, {}], ['walk', 2.5, { v: 1.45 }], ['run', 2.5, { v: 4.2 }], ['sprint', 2, { v: 6.4 }], ['turn', 1.2, { v: 4.2, turn: 3.5 }], ['back', 1.2, { v: 4.2, turn: -3.5 }], ['stop', 1.5, {}], ['wind', 2, { wind: 9 }], ['crouch', 2, { v: 0.9, crouch: 1 }], ['slow', 2, { v: 4.2, fps: 20 }]];
const only = process.env.MOVES?.split(',');
try {
  const p = await b.newPage({ viewport: { width: 900, height: 900 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|WebSocket/.test(m.text())) console.log(m.text().slice(0, 600)); });
  await p.goto(`http://localhost:${port}/second_hero/braid_test/index.html`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
  console.log('rest', JSON.stringify(await p.evaluate(() => __rest)));
  for (const [n, sec, o] of MOVES) {
    if (only && !only.includes(n)) continue;
    const parts = 3, all = []; for (let i = 0; i < parts; i++) { all.push(...(await p.evaluate(([s, o]) => __go(s, o), [sec / parts, { every: 4, ...o }]))); if (process.env.PICS !== '0') for (const [k, a] of [['f', 0.25], ['s', 1.35]]) fs.writeFileSync(`${out}/${n}_${i}${k}.jpg`, Buffer.from((await p.evaluate((a) => __pic(a, 1.9, 1.5, 1.42), a)).split(',')[1], 'base64')); }
    const tip = all.map((f) => f.p.at(-1)), mid = all.map((f) => f.p[4]), way = (q, a) => (Math.max(...q.map((v) => v[a])) - Math.min(...q.map((v) => v[a]))) * 100, jerk = Math.max(...tip.slice(2).map((v, i) => Math.hypot(...v.map((c, a) => c - 2 * tip[i + 1][a] + tip[i][a])))) * 100, d = all.filter((f) => f.d).map((f) => f.d), low = d[0].map((_, k) => Math.min(...d.map((q) => q[k])));
    console.log(n.padEnd(7), 'tip moves cm', [0, 1, 2].map((a) => way(tip, a).toFixed(1)).join(' '), '| middle', [0, 1, 2].map((a) => way(mid, a).toFixed(1)).join(' '), '| jerk', jerk.toFixed(2), '| over the cloth mm', low.map((v) => (v > 5 ? '-' : (v * 1000).toFixed(0))).join(' '));
  }
  console.log('ms a step', (await p.evaluate(() => __time(5000))).toFixed(4));
} finally { await b.close(); await s.close(); } process.exit(0);
