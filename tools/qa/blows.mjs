// The recorded blows of src/fight/clips.ts on the hero, without the game: node tools/qa/blows.mjs <outdir> [names,... | all] [--pics] [--model hero] [--every 3] [--frames 0,7,12 --size 520x680: these frames only, large]
// Prints for each clip how far it is from the guard at both ends, how far standing feet slide, the lowest point of a foot and the hardest jolt; then the same for clips played one after the other (--chain a,b,c;d,e), with the hardest jolt at their seams.
// --pics draws a sheet a clip: from his open side, from the other man and from above, the frame of the hit marked red.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/blows', want = 'all', ...more] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..'),
  opt = (n, d) => {
    const i = more.indexOf('--' + n);
    return i < 0 ? d : (more[i + 1] ?? true);
  };
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5490 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
const P = 12,
  at = (l, i) => l.slice(i * 3, i * 3 + 3),
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Sliding of feet that stand: low and slower than half a metre a second (m, summed), lowest toe or ankle, and the hardest change of speed of any part between steps (m/s²). `o`: numbers before the parts. */
function judge(log, dt, o = 0) {
  let slide = 0,
    low = 9,
    lowAt = 0,
    jolt = 0,
    where = 0,
    seam = 0,
    seamAt = 0;
  const part = (l, i) => at(l.slice(o), i),
    by = [],
    st = o ? 2 : 1; // feet are compared a thirtieth of a second apart, as the clips are recorded: between two frames a standing toe wanders by up to a millimetre
  // a chain begins with the fade out of the pose the rig was built in: that is not judged
  for (let i = o ? 10 : 1; i < log.length; i++) {
    if (i % st === 0)
      for (const f of [0, 1]) {
        const t0 = part(log[i - st], 2 + f),
          t1 = part(log[i], 2 + f);
        {
          const y = Math.min(t1[1], part(log[i], f)[1]);
          if (y < low) {
            low = y;
            lowAt = i;
          }
        }
        const d = Math.hypot(t1[0] - t0[0], t1[2] - t0[2]);
        if (t0[1] < 0.014 && t1[1] < 0.014 && d < 0.5 * dt * st) {
          slide += d;
          if (o) by[log[i][0]] = (by[log[i][0]] ?? 0) + d;
        }
      }
    if (i > 1)
      for (let k = 0; k < P; k++) {
        const a = part(log[i - 2], k),
          c = part(log[i - 1], k),
          e = part(log[i], k),
          j = Math.hypot(e[0] - 2 * c[0] + a[0], e[1] - 2 * c[1] + a[1], e[2] - 2 * c[2] + a[2]) / (dt * dt);
        if (j > jolt) {
          jolt = j;
          where = i;
        }
        if (o && i > 8 && log[i][1] <= 0.1 && j > seam) {
          seam = j;
          seamAt = i;
        }
      }
  } // seam: in the first tenth of a second of a clip that follows another
  return { slide, low, lowAt, jolt, where, seam, seamAt, by };
}
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 600));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/blows.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  const all = await p.evaluate((m) => __load(m), opt('model', 'hero'));
  if (!all.length) throw new Error('no blows: public/assets/characters/blows.bin and blows.json are missing');
  const names = want === 'all' ? all.map((m) => m.name) : want.split(','),
    [W, H] = String(opt('size', '230x300')).split('x').map(Number),
    COLS = Math.max(1, Math.floor(1840 / W)),
    only = opt('frames') ? String(opt('frames')).split(',').map(Number) : null,
    guard = (await p.evaluate(() => __frames('b_ready', [0], [], 1, 1))).log[0];
  const sheet = async (name, rows, labels, red) => {
    const d = await p.evaluate(
      async ({ rows, labels, red, W, H, COLS }) => {
        const n = rows[0].length,
          blocks = Math.ceil(n / COLS),
          c = document.createElement('canvas');
        c.width = W * Math.min(COLS, n);
        c.height = H * rows.length * blocks;
        const x = c.getContext('2d');
        x.font = 'bold 15px sans-serif';
        for (let r = 0; r < rows.length; r++)
          for (let i = 0; i < n; i++) {
            const im = new Image();
            im.src = rows[r][i];
            await im.decode();
            const X = (i % COLS) * W,
              Y = (Math.floor(i / COLS) * rows.length + r) * H;
            x.drawImage(im, X, Y);
            if (i === red) {
              x.strokeStyle = '#e02010';
              x.lineWidth = 5;
              x.strokeRect(X + 3, Y + 3, W - 6, H - 6);
            }
            if (!r) {
              x.fillStyle = i === red ? '#e02010' : '#000';
              x.fillText(labels[i], X + 7, Y + 19);
            }
          }
        return c.toDataURL('image/jpeg', 0.88);
      },
      { rows, labels, red, W, H, COLS },
    );
    fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
  };
  const table = [];
  for (const name of names) {
    const m = all.find((x) => x.name === name);
    if (!m) {
      console.log(name, 'is not among the clips');
      continue;
    }
    const whole = Array.from({ length: m.n }, (_, i) => i),
      { log } = await p.evaluate(([n, f]) => __frames(n, f, [], 1, 1), [name, whole]),
      j = judge(log, 1 / 30),
      ends = [log[0], log.at(-1)].map((l) => Math.max(...Array.from({ length: P }, (_, k) => dist(at(l, k), at(guard, k)))));
    const end = m.way ? null : ends[1];
    table.push({
      name,
      kind: m.kind,
      dur: +m.dur.toFixed(2),
      hit: m.hit,
      back: m.back,
      limb: m.limb,
      reach: m.reach,
      high: m.high,
      side: m.side,
      way: m.way ? m.way.map((v) => +v.toFixed(2)) : null,
      fromGuard: +ends[0].toFixed(3),
      toGuard: end === null ? null : +end.toFixed(3),
      slide: +j.slide.toFixed(3),
      low: +j.low.toFixed(3),
      jolt: Math.round(j.jolt),
    });
    console.log(
      name.padEnd(15),
      m.kind.padEnd(8),
      'dur',
      m.dur.toFixed(2),
      'hit',
      m.hit.toFixed(2),
      (m.limb ?? '-').padEnd(6),
      'reach',
      m.reach.toFixed(2),
      'high',
      m.high.toFixed(2),
      'side',
      m.side.toFixed(2).padStart(5),
      '| way',
      m.way ? m.way.map((v) => v.toFixed(2)).join(' ') : '-',
      '| off the guard at start',
      ends[0].toFixed(3),
      'at end',
      end === null ? '(moved)' : end.toFixed(3),
      '| slide',
      j.slide.toFixed(3),
      'm, lowest',
      j.low.toFixed(3),
      ', jolt',
      Math.round(j.jolt),
      'm/s2 at frame',
      j.where,
    );
    if (more.includes('--pics')) {
      const every = Math.max(+opt('every', 3), Math.ceil(m.n / 14)),
        hit = Math.round(m.hit * 30),
        fr = only ? only.filter((i) => i < m.n) : whole.filter((i) => i % every === 0 || i === m.n - 1 || (m.hit && i === hit)),
        red = m.hit ? fr.reduce((a, f, i) => (Math.abs(f - hit) < Math.abs(fr[a] - hit) ? i : a), 0) : -1,
        { pics } = await p.evaluate(([n, f, w, h, d]) => __frames(n, f, [-Math.PI / 2, 0, 99], w, h, d), [name, fr, W, H, +opt('dist', 5.2)]);
      await sheet(
        name + (only ? '_near' : ''),
        pics,
        fr.map((f) => `${f}  ${(f / 30).toFixed(2)} s`),
        red,
      );
    }
  }
  fs.writeFileSync(`${out}/blows.json`, JSON.stringify(table, null, 1));
  // one after the other, as the game plays them
  for (const seq of opt(
    'chain',
    'b_ready,b_jab_l,b_cross_r,b_hook_l,b_ready;b_ready,b_block_lh,b_upper_r,b_kick_front,b_ready;b_in,b_adv,b_jab_l2,b_back,b_duck_l,b_side_r,b_out',
  ).split(';')) {
    const s = seq.split(',').filter((n) => all.some((m) => m.name === n));
    if (s.length < 2) continue;
    const log = await p.evaluate((s) => __run(s), s),
      j = judge(log, 1 / 60, 2);
    console.log(
      'chain',
      s.map((n, i) => `${n} ${(j.by[i] ?? 0).toFixed(3)}`).join(' > '),
      '| slide',
      j.slide.toFixed(3),
      'm (after each name: its part), lowest',
      j.low.toFixed(3),
      'in',
      s[log[j.lowAt][0]],
      'at',
      log[j.lowAt][1].toFixed(2),
      's, jolt',
      Math.round(j.jolt),
      'm/s2 in',
      s[log[j.where][0]],
      'at',
      log[j.where][1].toFixed(2),
      's; hardest where one clip takes over from another',
      Math.round(j.seam),
      'm/s2 into',
      s[log[j.seamAt][0]],
    );
  }
} finally {
  await b.close();
  await srv.close();
}
