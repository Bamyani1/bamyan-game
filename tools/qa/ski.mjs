// Skiing without the game. node tools/qa/ski.mjs            : robot skiers go down every run of valley.json over the real ground (seconds, no browser)
//                             node tools/qa/ski.mjs --pics <outdir> [names] : his body on the skis in series of pictures
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const ROOT = path.resolve(import.meta.dirname, '../..'), args = process.argv.slice(2), pics = args.includes('--pics');
/** name: keys over time, slope, speed, seen from (radians round him, 0 = from ahead), pictures */
const SHOWS = {
  stand: [[[2, '']], { deg: 4, speed: 0, yaw: 1.5, from: 0.7 }], straight: [[[3, '']], { deg: 20, speed: 9, from: 0.6 }], tuck: [[[3, 'w']], { deg: 20, speed: 14, from: 1.2 }],
  turn: [[[1, ''], [1.3, 'a'], [1.5, 'd'], [1.2, 'a']], { deg: 20, speed: 10, from: 0 }], behind: [[[1, ''], [1.3, 'a'], [1.5, 'd'], [1.2, 'a']], { deg: 20, speed: 10, from: Math.PI }],
  stop: [[[0.6, ''], [0.5, 'a'], [2, 's']], { deg: 18, speed: 12, from: 0.5 }], plough: [[[0.4, ''], [2, 's']], { deg: 12, speed: 5.5, from: 0.3 }], poles: [[[3, 'w']], { deg: 0, speed: 0, from: 1.2 }],
  climb: [[[3, 'w']], { deg: 14, speed: 0, yaw: Math.PI, from: 2.4 }], boots: [[[0.8, ''], [1, 'a']], { deg: 16, speed: 9, from: 0.9, dist: 1.8, at: 0.2, up: 0.5 }],
  hop: [[[0.6, ''], [0.1, '_'], [1.6, '']], { deg: 18, speed: 12, from: 1.2 }],
};
if (pics) {
  const { createServer } = await import('vite'), { launch } = await import('./browser.mjs'), rest = args.filter((a) => a !== '--pics'), out = rest[0] ?? 'work/ski', names = rest.length > 1 ? rest.slice(1) : Object.keys(SHOWS); fs.mkdirSync(out, { recursive: true });
  const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch(); let bad = 0;
  try {
    const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
    await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/ski.html`); await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 }); await p.evaluate(() => __load());
    for (const n of names) {
      const [script, o] = SHOWS[n], secs = script.reduce((q, s) => q + s[0], 0), N = 12, shots = Array.from({ length: N }, (_, i) => 0.05 + (i * (secs - 0.1)) / (N - 1)), { pics, log } = await p.evaluate(([s, o]) => __ski(s, o), [script, { dist: 6.5, w: 300, h: 330, shots, ...o }]);
      const d = await p.evaluate(async ({ pics, labels }) => { const im = await Promise.all(pics.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; })), w = im[0].width, h = im[0].height, C = 6, c = document.createElement('canvas'); c.width = w * C; c.height = h * Math.ceil(im.length / C); const x = c.getContext('2d'); x.font = '15px sans-serif'; im.forEach((i, n) => { x.drawImage(i, (n % C) * w, Math.floor(n / C) * h); x.fillStyle = '#000'; x.fillText(labels[n], (n % C) * w + 5, Math.floor(n / C) * h + 17); }); return c.toDataURL('image/jpeg', 0.9); }, { pics, labels: shots.map((s) => { const l = log.find((q) => q.t >= s - 0.01); return `${s.toFixed(2)} s, ${l?.v} m/s`; }) });
      fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); const L = log.slice(20), foot = Math.max(...L.flatMap((l) => l.foot)), hand = Math.max(...L.flatMap((l) => l.hand)), ok = foot < 4 && hand < 5; if (!ok) bad++;
      console.log(ok ? 'PASS' : 'FAIL', n.padEnd(9), `foot beside its boot ${foot} cm at ${L.find((l) => l.foot.includes(foot))?.t} | hand beside its pole ${hand} cm at ${L.find((l) => l.hand.includes(hand))?.t}`);
    }
  } finally { await b.close(); await srv.close(); } process.exit(bad ? 1 : 0);
}
const { rolldown } = await import('rolldown'), made = async (n) => { const B = await rolldown({ input: `${ROOT}/src/ski/${n}.ts`, platform: 'node', external: ['three'] }), file = `${ROOT}/node_modules/.ski/${n}.mjs`; await B.write({ file, format: 'esm' }); return import(file); }, { Glide, wrap } = await made('glide'), { Mind, way, passes, course, chase, HALF, CUT } = await made('mind'), DATA = ROOT + '/public/data/valley/', J = JSON.parse(fs.readFileSync(DATA + 'valley.json')), S = 577, tiles = {}; let bad = 0;
/** one tile as src/world/valley/format.ts unpacks it */
const tile = (i, k) => (tiles[i + '_' + k] ??= (() => { const b = zlib.inflateSync(fs.readFileSync(`${DATA}${i}_${k}.bin`)), n = b.readUInt32LE(4), { base } = JSON.parse(b.subarray(8, 8 + n)), o = 8 + n, h = new Float32Array(S * S), row = new Uint16Array(S); for (let z = 0, q = 0; z < S; z++) for (let x = 0, l = 0, c = 0; x < S; x++, q++) { const u = row[x], v = (b[o + q] + (b[o + S * S + q] << 8) + l + u - c) & 65535; c = u; l = row[x] = v; h[q] = base + v / 100; } return h; })());
const y = (x, z) => { const i = Math.floor((x + 2048) / 1024), k = Math.floor((z + 2048) / 1024), h = tile(i, k), a = (x + 2112 - 1024 * i) / 2, b = (z + 2112 - 1024 * k) / 2, m = a | 0, n = b | 0, u = a - m, v = b - n, o = n * S + m; return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + S] * (1 - u) + h[o + S + 1] * u) * v; };
/** How a robot goes down: when he pushes or crouches, when he brakes, how wide his turns swing, m; and between which seconds he should need for 906 m */
const WAYS = { 'crouched all the way': [() => true, () => false, 0, [38, 50]], 'no keys': [(v) => v < 4, () => false, 0, [55, 75]], 'wide turns': [(v) => v < 4, () => false, 9, [68, 95]], 'never fast': [(v) => v < 4, (v) => v > 9, 6, [90, 140]] };
for (const run of J.runs) {
  const L = Array.from({ length: run.p.length / 3 }, (_, i) => [run.p[i * 3], run.p[i * 3 + 2]]), len = L.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0), 0);
  for (const [name, [go, brake, wave, [lo, hi]]] of Object.entries(WAYS)) {
    const g = new Glide({ y, snow: () => 1 }); g.put(L[0][0], L[0][1], Math.atan2(L[2][0] - L[0][0], L[2][1] - L[0][1])); let t = 0, i = 0, top = 0, off = 0, air = 0, falls = 0;
    for (; t < 240 && i < L.length - 3; t += 1 / 60) {
      const v = g.speed, far = (p) => Math.hypot(p[0] - g.p.x, p[1] - g.p.z); for (let q = Math.max(0, i - 3); q < Math.min(L.length, i + 12); q++) if (far(L[q]) < far(L[i])) i = q;
      const a = Math.min(L.length - 1, i + Math.round(2 + v * 0.25)), q = Math.max(0, a - 1), dx = L[a][0] - L[q][0], dz = L[a][1] - L[q][1], l = Math.hypot(dx, dz) || 1, w = Math.sin(((i * 4) / 55) * 2 * Math.PI) * wave, d = wrap(Math.atan2(L[a][0] + (dz / l) * w - g.p.x, L[a][1] - (dx / l) * w - g.p.z) - g.yaw);
      g.step(1 / 60, { turn: Math.max(-1, Math.min(1, d * 3)), go: go(v), brake: brake(v), hop: false }); if (g.fell) { falls++; g.v.set(0, 0, 0); } top = Math.max(top, g.speed); off = Math.max(off, far(L[i])); air = Math.max(air, g.air);
    }
    const ok = t > (lo * len) / 906 && t < (hi * len) / 906 && !falls && off < 14; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', `${run.id}, ${name}:`.padEnd(34), `${Math.round(len)} m in ${t.toFixed(1)} s, top ${Math.round(top * 3.6)} km/h, at most ${off.toFixed(1)} m off the line, ${air.toFixed(2)} s in the air, ${falls} falls`);
  }
  // the others: four of them together at their own paces, and nobody runs into anybody
  const R = way(L.map(([x, z]) => ({ x, z })), run.w), all = [16, 20, 24, 28].map((pace, i) => { const g = new Glide({ y, snow: () => 1 }), a = R.at(3, 4.5 - i * 3), m = new Mind(R, { pace, sway: 2.2, long: 62, lane: 1.5 - i }); g.put(a.x, a.z, a.yaw); return { g, m, w: { turn: 0, go: false, brake: false, hop: false }, pace, t: 0, top: 0, falls: 0, off: 0, brakes: 0, gap: 9 }; });
  for (let t = 0; t < 200 && all.some((o) => !o.t); t += 1 / 60) for (const o of all) { if (o.t) continue; const rest = all.filter((q) => q !== o && !q.t).map((q) => q.g); o.m.down(1 / 60, o.g, o.w, rest); o.g.step(1 / 60, o.w); if (o.g.fell) o.falls++; o.top = Math.max(o.top, o.g.speed); o.off = Math.max(o.off, Math.abs(o.m.x)); o.brakes += o.w.brake / 60; if (t > 3) for (const q of rest) o.gap = Math.min(o.gap, o.g.p.distanceTo(q.p)); if (o.m.s > R.len - 38) o.t = t; }
  for (const o of all) { const ok = o.t && !o.falls && o.off < 12; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', `${run.id}, somebody at ${o.pace} m/s:`.padEnd(34), `${o.t.toFixed(1)} s, top ${Math.round(o.top * 3.6)} km/h, at most ${o.off.toFixed(1)} m off the line, braked ${o.brakes.toFixed(1)} s, nearest to another ${o.gap.toFixed(1)} m, ${o.falls} falls`); }
  // a race through the gates against somebody who drives like a player at this speed: how the four of them come in
  const P = passes(70, R.len - 78), end = R.len - 38, FIELD = [{ race: 25, lead: [[0, 3], [0.3, 16], [0.65, 14], [0.9, 3], [1, -3]], lo: 0.8, hi: 1.1, lane: -0.4 }, { race: 23.5, lead: [[0, 2], [0.4, 10], [0.8, -2], [1, -12]], lo: 0.78, hi: 1.1, lane: 0.5 }, { race: 22, lead: [[0, 0], [0.4, -6], [1, -35]], lo: 0.75, hi: 1.1, lane: 0 }];
  for (const [mine, won] of [[14, 0], [17, 0], [20, 0], [22, 0], [24, 0], [27, 0], [22, 5], [24, 5], [27, 5], [30, 5]]) {
    const all = [...FIELD, { race: mine, me: true, lane: 0.2 }].map((q, i) => { const g = new Glide({ y, snow: () => 1 }), a = R.at(6, 6 - i * 2.8), m = new Mind(R, { pace: q.race, sway: 0.5, long: 70, lane: q.lane }); m.course = (s) => course(P, s) * CUT; g.put(a.x, a.z, a.yaw); return { q, g, m, w: { turn: 0, go: false, brake: false, hop: false }, t: 0, missed: 0, next: 0, off: 0, top: 0 }; }), me = all[3];
    for (let t = 0; t < 200 && all.some((o) => !o.t); t += 1 / 60) for (const o of all) { if (o.t) continue; if (!o.q.me) o.m.style.pace = chase(o.q, o.m.s, me.m.s, end, Math.min(5, won) * 0.6); o.m.down(1 / 60, o.g, o.w, all.filter((q) => q !== o && !q.t).map((q) => q.g)); o.g.step(1 / 60, o.w); o.top = Math.max(o.top, o.g.speed); const G = P[o.next]; if (G && o.m.s > G.s) { o.next++; if (Math.abs(o.m.x - G.x) > HALF) o.missed++; } if (o.m.s > end) o.t = t; }
    const place = 1 + all.filter((o) => o.t < me.t).length, ok = all.every((o) => o.t) && all.reduce((n, o) => n + o.missed, 0) < 3; if (!ok) bad++;
    console.log(ok ? 'PASS' : 'FAIL', `${run.id}, race at ${mine} m/s, ${won} won:`.padEnd(38), `place ${place}, ${all.map((o) => `${o.t.toFixed(1)} s${o.missed ? ` (${o.missed} missed)` : ''} ${Math.round(o.top * 3.6)} km/h`).join(' | ')}`);
  }
}
process.exit(bad ? 1 : 0);
