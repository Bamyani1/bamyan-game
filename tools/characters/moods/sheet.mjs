// Pictures from page.html: node tools/characters/moods/sheet.mjs <outdir> <all | film:<feeling>:<secs>[:talk until]> [heads, by comma] (needs the dev server, URL_BASE names it). NEAR=2.4 UP=0.08 TURN=0.3 come closer
import { mkdirSync, writeFileSync } from 'fs';
import { launch } from '../../qa/browser.mjs';
const [, , out = 'refs/moods', want = 'all', heads = 'hero,latif,kaka,qader'] = process.argv;
mkdirSync(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 300)));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/tools/characters/moods/page.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  await p.evaluate((h) => __heads(h), heads.split(','));
  const { NEAR, UP, TURN } = process.env,
    close = { ...(NEAR && { near: +NEAR }), ...(UP && { up: +UP }), ...(TURN && { turn: +TURN }) };
  const save = async (name, rows) => {
    const d = await p.evaluate(
      (r) => __sheet(r),
      rows.map((r) => ({ ...r, ...close })),
    );
    writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name);
  };
  for (const w of want.split(',')) {
    if (w.startsWith('film:')) {
      const [, what, secs, talk = 0] = w.split(':'),
        n = 8;
      await save(
        `film_${what}`,
        Array.from({ length: n }, (_, i) => ({
          name: `${what} ${((secs * (i + 0.3)) / n).toFixed(2)} s`,
          what,
          at: (secs * (i + 0.3)) / n,
          go: i > 0,
          talk: (secs * i) / n < +talk ? 1 : 0,
        })),
      );
    } else {
      const names =
        w === 'all'
          ? ['today', 'recognise', 'ashamed', 'moved', 'ask', 'grief', 'closed', 'cold_anger', 'shout', 'finally', 'long_smile', 'complain', 'afraid', 'pain']
          : w.split('+');
      for (let i = 0; i < names.length; i += 5)
        await save(
          `sheet_${w === 'all' ? '' : w + '_'}${i / 5}`,
          names
            .slice(i, i + 5)
            .map((n) => ({ name: n, what: n === 'today' ? null : n, at: n === 'finally' ? 2.6 : n === 'recognise' ? 0.6 : 1.5, talk: n === 'shout' ? 1 : 0 })),
        );
    }
  }
} finally {
  await b.close();
}
