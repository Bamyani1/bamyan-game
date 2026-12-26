// Pictures of the guns on a plain ground: node tools/qa/guns.mjs <outdir> [side,eye,parts,low,hold,list] [names,...]
//   side   every gun from both sides               eye    as the shooter sees it, from behind and above, 0.7 m away
//   parts  magazine out, bolt back, barrels open   low    the plain one for the distance beside the near one, at 4 m
//   spots  the empties as coloured dots            list   triangles and places, written out
//   aim    through the sights: from 0.3 m behind `sight` towards `front`
import fs from 'fs';
import { createServer } from 'vite';
import path from 'path';
import { launch } from './browser.mjs';
const [, , out = 'work/guns', want = 'side,eye,parts,low', only] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
/** middle and length of each gun, metres from the palm */
const SIZE = {
  auto: [0.02, 0.15, 0.95],
  rifle: [-0.02, 0.255, 1.2],
  long: [0.04, 0.325, 1.3],
  machine: [0.04, 0.28, 1.27],
  shotgun: [-0.03, 0.2, 1.2],
  heavy: [0, 0.13, 1.75],
  pistol: [0.03, 0.065, 0.3],
  grenade: [0.015, 0, 0.2],
  m4: [0.04, 0.124, 0.95],
  m16: [0.04, 0.204, 1.1],
  scar: [0.06, 0.208, 1.15],
  mp5: [0.03, 0.023, 0.75],
  m249: [0.03, 0.19, 1.05],
  m24: [0.01, 0.273, 1.2],
  m82: [0.04, 0.4, 1.6],
  pump: [0.03, 0.204, 1.15],
  m1911: [0.02, 0.07, 0.27],
  shell12: [0, 0, 0.12],
};
/** how the parts move: x, y, z, turn about x, turn about z */
const MOVES = {
  auto: { mag: [0, -0.1, 0.03, -0.35], bolt: [0, 0, -0.1], safety: [0, 0, 0, 0.25] },
  rifle: { mag: [0, -0.1, 0], bolt: [0, 0, -0.09, 0, -1.15] },
  long: { mag: [0, -0.1, 0.02, -0.3], bolt: [0, 0, -0.1] },
  pistol: { mag: [0, -0.07, -0.02], slide: [0, 0, -0.03], hammer: [0, 0, 0, -0.6] },
  machine: { mag: [0, -0.12, 0], belt: [-0.05, -0.03, 0], cover: [0, 0, 0, 1.2], bolt: [0, 0, -0.12] },
  shotgun: { barrels: [0, 0, 0, 0.6] },
  heavy: { cradle: [0, 0, 0, 0.2] },
  grenade: { pin: [-0.03, 0, 0], lever: [-0.03, 0.01, 0, 0, -0.5] },
  m4: { mag: [0, -0.1, 0], bolt: [0, 0, -0.06], charge_handle: [0, 0, -0.07], iron: [0, 0, 0, -1.571] },
  m16: { mag: [0, -0.1, 0], bolt: [0, 0, -0.06], charge_handle: [0, 0, -0.07] },
  scar: { mag: [0, -0.1, 0], bolt: [0, 0, -0.08] },
  mp5: { mag: [0, -0.1, 0.02, -0.12], bolt: [0, 0, -0.05], charge_handle: [0, 0, -0.07] },
  m249: { mag: [0, -0.14, 0], cover: [0, 0, 0, 1.1], bolt: [0, 0, -0.1], bipod: [0, 0, 0, -1.5] },
  m24: { bolt: [0, 0, -0.1, 0, -1.05], mag: [0, -0.09, 0], bipod: [0, 0, 0, 1.571] },
  m82: { mag: [0, -0.12, 0, -0.1], bolt: [0, 0, -0.12], bipod: [0, 0, 0, -1.4] },
  pump: { fore_end: [0, 0, -0.09], bolt: [0, 0, -0.08] },
  m1911: { mag: [0, -0.07, -0.02], slide: [0, 0, -0.035], hammer: [0, 0, 0, -0.55] },
};
const names = only?.split(',') ?? Object.keys(SIZE),
  srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5290 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/ReadPixels|404/.test(m.text())) console.log(m.text().slice(0, 600));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/guns.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  /** Pictures side by side on one sheet. */
  const sheet = async (name, l, w, h, cols) => {
    const d = await p.evaluate(
      async ({ l, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * Math.min(cols, l.length);
        c.height = h * Math.ceil(l.length / cols);
        const x = c.getContext('2d');
        for (const [i, [list, cam, light]] of l.entries()) {
          const im = new Image();
          im.src = __pic(list, cam, w, h, light);
          await im.decode();
          x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h);
        }
        return c.toDataURL('image/jpeg', 0.92);
      },
      { l, w, h, cols },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name);
  };
  const flat = (g, s, put = {}) => {
    const [y, z, l] = SIZE[g];
    return [[{ g, ...put }], [s * -4, y + 0.3, z, 0, y, z, 0, l], [s * -3, 5, 2]];
  };
  for (const q of want.split(',')) {
    if (q === 'side')
      await sheet(
        'side',
        names.flatMap((g) => [flat(g, 1), flat(g, -1)]),
        1100,
        520,
        2,
      );
    else if (q === 'eye')
      await sheet(
        'eye',
        names.flatMap((g) => {
          const s = g === 'heavy' || g === 'm82' ? 1.7 : SIZE[g][2] < 0.4 ? 0.5 : 1;
          return [
            [[{ g }], [-0.26 * s, 0.34 * s, -0.55 * s, 0, 0.03, 0.12 * s, 42]],
            [[{ g }], [-0.62 * s, 0.24 * s, -0.12 * s, 0, 0.03, 0.12 * s, 38]],
          ];
        }),
        1100,
        700,
        2,
      );
    else if (q === 'parts')
      await sheet(
        'parts',
        names.flatMap((g) => {
          const k = SIZE[g][2] < 0.4 ? 0.45 : g === 'heavy' || g === 'm82' ? 1.8 : 1,
            move = MOVES[g];
          return [
            [[{ g, move }], [-0.55 * k, 0.3 * k, 0.12, 0, 0.02, 0.1 * k, 42]],
            [[{ g, move }], [-0.2 * k, -0.45 * k, 0.3 * k, 0, 0.02, 0.1 * k, 42], [-3, -1, 2]],
          ];
        }),
        1100,
        700,
        2,
      );
    else if (q === 'low')
      await sheet(
        'low',
        names.map((g) => [
          [
            { g, at: [0, 0.2, 0] },
            { g: `${g}_low`, at: [0, -0.2, 0] },
          ],
          [-3.6, 0.9, 1.6, 0, 0, 0.15, SIZE[g][2] < 0.4 ? 9 : 24],
        ]),
        900,
        640,
        2,
      );
    else if (q === 'spots')
      await sheet(
        'spots',
        names.map((g) => flat(g, 1, { spots: true })),
        1100,
        520,
        2,
      );
    else if (q === 'aim') {
      const at = await p.evaluate(() => Object.fromEntries(__list().map((o) => [o.name, Object.fromEntries(o.parts.map((k) => [k[0], k.slice(2)]))])));
      await sheet(
        'aim',
        names
          .filter((g) => at[g].front)
          .map((g) => {
            const [a, f] = [at[g].sight, at[g].front],
              l = f[2] - a[2],
              e = a.map((v, i) => v - ((f[i] - v) / l) * 0.22);
            return [[{ g }], [...e, ...f, 14]];
          }),
        800,
        560,
        3,
      );
    } else if (q === 'list')
      for (const o of await p.evaluate(() => __list()))
        console.log(o.name, o.triangles, o.min.join(' '), '/', o.max.join(' '), o.parts.map((q) => q.join(' ')).join('; '));
  }
} finally {
  await b.close();
  await srv.close();
}
