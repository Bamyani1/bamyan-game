// Loads the game once, waits for the loading screen to go, prints what the console said and takes a whole-screen picture.
// node tools/qa/load.mjs out.png "qa&city=grey" [seconds to wait at most, 240] [--eval "js"] [--press KeyM]; with BLIND=1 the picture is one drawn frame.
import { launch } from './browser.mjs';
const [, , out, query = 'qa', most = '240'] = process.argv;
const opt = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }),
    seen = new Map(),
    note = (t) => seen.set(t, (seen.get(t) ?? 0) + 1);
  p.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error') note('ERROR ' + t.slice(0, 700));
    else if (m.type() === 'warning' && !/^ground texture missing|GPU stall|WebGL/.test(t)) note('warn ' + t.slice(0, 300));
    else if (t.startsWith('init ')) note(t);
  });
  p.on('pageerror', (e) => note('PAGEERROR ' + e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' | ')));
  const t0 = Date.now();
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}`);
  const ok = await p.waitForFunction('window.__ready', null, { timeout: +most * 1000 }).then(
    () => true,
    () => false,
  );
  console.log(ok ? 'ready' : 'NOT READY', Math.round((Date.now() - t0) / 1000), 's');
  const key = opt('--press');
  if (key) {
    await p.keyboard.press(key);
    await p.waitForTimeout(6000);
  }
  if (process.env.BLIND) await p.evaluate('window.__look?.()');
  else await p.waitForTimeout(4000);
  const ev = opt('--eval');
  if (ev) console.log('eval:', JSON.stringify(await p.evaluate(ev)));
  await p.screenshot({ path: out });
  for (const [t, n] of seen) console.log(n > 1 ? `(${n}x)` : '', t);
} finally {
  await b.close();
}
