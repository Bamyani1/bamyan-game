// Hands on things, without the game: node tools/qa/hands.mjs <outdir> [names of scenes ...] [--model laila] [--pics] [--n 12] [--cols 6] [--from 1.57] [--dist 5] [--dump clip,clip: our clips as numbers]   MOVES=ajian: theirs
// Prints per scene: when the hand touches, how far off it is, the end, the largest jump of a part from one picture to the next (cm, out of even movement), how far a standing foot slides (cm), and how far the wrists turn and bend at most, left and right (degrees).
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs';
const [, , out = 'work/hands', ...more] = process.argv, opt = (k, d) => { const i = more.indexOf('--' + k); return i < 0 ? d : more[i + 1]; }, has = (k) => more.includes('--' + k), ROOT = path.resolve(import.meta.dirname, '../..'), names = more.filter((a, i) => !a.startsWith('--') && (i === 0 || !/^--(model|n|cols|from|dist|dump|up|size|t0|t1)$/.test(more[i - 1]))); fs.mkdirSync(out, { recursive: true });
const S = {};
for (const h of [0.03, 0.2, 0.4, 0.6, 0.8, 1.1, 1.4]) for (const side of ['right', 'left']) S[`take${h}${side[0]}`] = { secs: h < 0.8 ? 3 : 1.8, take: { h, side, far: h < 0.8 ? 0.6 : 0.5, x: side === 'left' ? 0.12 : -0.12 } };
Object.assign(S, {
  takefar: { secs: 2.4, take: { h: 0.95, far: 1.1 } }, both: { secs: 2.4, take: { h: 0.12, how: 'lift', far: 0.6 } }, press: { secs: 1.4, take: { h: 1.15, how: 'press', far: 0.5 } },
  pickup: { secs: 2.2, play: [[0.2, 'pickup']] }, pickupupper: { secs: 2.2, play: [[0.2, 'pickup', { upper: true, speed: 1.3 }]] },
  lift0: { secs: 5.4, lift: 0 },
});
S['lift0.4'] = { secs: 5.4, lift: 0.4 };
Object.assign(S, {
  chair: { secs: 6, chair: true, play: [[0.3, 'to_chair', { speed: 1.25, fade: 0.25, hold: true }], [1.42, 'sit_chair', { loop: true, fade: 0.5, z: -0.4 }], [3.5, null, { fade: 0.3 }], [3.5, 'from_chair', { from: 0.1, speed: 1.25, fade: 0.3, hold: true, z: 0 }], [4.95, null]] },
  dig: { secs: 7, tool: 'spade', play: [[0.1, 'work_dig', { loop: true }]] }, digupper: { secs: 5, tool: 'spade', play: [[0.1, 'work_dig', { upper: true }]] },
  carry: { secs: 6, walk: 1.2, carry: [0.44, 0.28, 0.32] }, plank: { secs: 6, walk: 1.2, carry: [0.2, 0.06, 1.2] }, door: { secs: 4, walk: 1.3, door: 2.6 },
});
/* the switch in the middle: off, on again */ for (const [n, a, b] of [['take0.4r', 0.35, 0.7], ['take1.1l', 0.3, 0.6], ['lift0', 0.8, 1.2], ['chair', 0.7, 3.8], ['dig', 1.5, 3], ['carry', 2, 3.5]]) S['flip_' + n] = { ...S[n], flip: [[a, false], [b, true]] };
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch(); let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); }); await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/hands.html`); await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 }); const model = opt('model', 'laila'); console.log(model, JSON.stringify(await p.evaluate((m) => __load(m), model)));
  for (const n of opt('dump', '').split(',').filter(Boolean)) { const c = await p.evaluate((n) => __clip(n), n); fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(c)); console.log(n, c.n, c.dur.toFixed(2), 'speed', c.speed, 'cycles', c.cycles, 'phase', c.phase); }
  const [W, H] = opt('size', '200x260').split('x').map(Number), N = +opt('n', 12), C = +opt('cols', 6);
  for (const n of has('dump') && !names.length ? [] : names.length ? names : Object.keys(S)) {
    const s = S[n], a = +opt('t0', 0), z = +opt('t1', s.secs - 0.1), shots = has('pics') ? Array.from({ length: N }, (_, i) => a + (i * (z - a)) / (N - 1)) : [], { log, pics, touch, end, off, ok } = await p.evaluate(([s, sh, v]) => __run(s, sh, v), [s, shots, { w: W, h: H, from: +opt('from', 1.57), dist: +opt('dist', 5), up: +opt('up', 0.85) }]);
    if (pics.length) { const d = await p.evaluate(async ({ pics, labels, C }) => { const im = await Promise.all(pics.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; })), w = im[0].width, h = im[0].height, c = document.createElement('canvas'); c.width = w * C; c.height = h * Math.ceil(im.length / C); const x = c.getContext('2d'); x.font = '13px sans-serif'; im.forEach((i, n) => { x.drawImage(i, (n % C) * w, Math.floor(n / C) * h); x.fillStyle = '#000'; x.fillText(labels[n], (n % C) * w + 4, Math.floor(n / C) * h + 14); }); return c.toDataURL('image/jpeg', 0.88); }, { pics, C, labels: shots.map((t) => `${n} ${t.toFixed(2)}`) }); fs.writeFileSync(path.join(out, `${n}_${model.replace(/\W/g, '')}_${process.env.MOVES ?? 'ours'}.jpg`), Buffer.from(d.split(',')[1], 'base64')); }
    let jump = 0, who = '', slide = 0, sw = ''; for (let i = 2; i < log.length; i++) for (const k of Object.keys(log[0]).filter((k) => /^[A-Z]/.test(k))) { const d = Math.hypot(...log[i][k].map((q, c) => q - 2 * log[i - 1][k][c] + log[i - 2][k][c])) * 100; if (d > jump) { jump = d; who = `${k} at ${log[i].t}`; } }
    for (const k of ['L_Toe0', 'R_Toe0']) { const low = Math.min(...log.map((l) => l[k][1])); let run = 0; for (let i = 1; i < log.length; i++) { const d = Math.hypot(log[i][k][0] - log[i - 1][k][0], log[i][k][2] - log[i - 1][k][2]) * 100; run = log[i][k][1] < low + 0.012 && d < 0.8 ? run + d : 0; if (run > slide) { slide = run; sw = `${k} at ${log[i].t}`; } } }
    const most = (f) => log.reduce((m, l) => (f(l) < f(m) ? l : m)), low = most((l) => Math.min(l.palms[0][1], l.palms[1][1])), sits = most((l) => l.Pelvis[1]); const good = s.take ? ok && off < 0.03 : true; if (!good) bad++;
    if (has('log')) fs.writeFileSync(path.join(out, `${n}_${process.env.MOVES ?? 'ours'}.json`), JSON.stringify(log));
    console.log(good ? 'ok  ' : 'BAD ', n.padEnd(12), s.take ? `touch ${touch?.toFixed(2)} end ${end?.toFixed(2)} off ${(off * 100).toFixed(1)} cm |` : '', `palm lowest ${Math.min(low.palms[0][1], low.palms[1][1]).toFixed(2)} at ${low.t.toFixed(2)}, hips ${sits.Pelvis[1].toFixed(2)} at ${sits.t.toFixed(2)} | jump ${jump.toFixed(1)} cm ${who} | slide ${slide.toFixed(1)} cm ${sw} | wrists turn ${[0, 1].map((i) => Math.max(...log.map((l) => Math.abs(l.joints[i][0])))).join(' ')} bend ${[0, 1].map((i) => Math.max(...log.map((l) => l.joints[i][1]))).join(' ')}`);
  }
} finally { await b.close(); await srv.close(); } process.exit(bad ? 1 : 0);
