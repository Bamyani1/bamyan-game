// Creeping up on a guard without pictures: the real eyes and ears (src/combat/mind) on level ground.
//   node tools/qa/sneak.mjs [20]     so many tries of each kind: a guard who stands, walks, stands under a lamp; from behind, 3 m past his back, straight through his view
//     --rows "1.25,2.6;2,4"  speed and metres he is heard, instead of what senses.ts says now; --slow 0.25  seconds until he presses the key
import path from 'path';
import { createServer } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes('--' + k) ? av[av.indexOf('--' + k) + 1] : d),
  n = /^\d+$/.test(av[0]) ? +av[0] : 20,
  slow = +opt('slow', 0.25),
  rows = opt('rows', '1.25;2')
    .split(';')
    .map((r) => r.split(',').map(Number));
const srv = await createServer({
  root: ROOT,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
try {
  const { creep, Field } = await srv.ssrLoadModule('/tools/qa/minds/sneak.ts'),
    place = await new Field(path.join(ROOT, 'tools/qa/minds')).build();
  for (const [v, ring] of rows) {
    console.log(`\n${v} m/s, heard ${ring ? ring + ' m' : 'as in senses.ts'}, key after ${slow} s`);
    for (const way of ['behind', 'past', 'view'])
      for (const guard of ['stands', 'walks', 'lamp']) {
        const l = Array.from({ length: n }, (_, i) => creep(place, { seed: i + 1, way, guard, v, ring, slow })),
          c = {};
        for (const r of l) c[r.end] = (c[r.end] ?? 0) + 1;
        const sure = l.map((r) => r.sure).sort((a, b) => a - b);
        console.log(
          `  ${way.padEnd(7)}${guard.padEnd(8)}${Object.entries(c)
            .map(([k, x]) => `${k} ${x}`)
            .join(', ')
            .padEnd(36)} sure ${sure[n >> 1].toFixed(2)}, at most ${sure.at(-1).toFixed(2)}`,
        );
      }
  }
} finally {
  await srv.close();
}
