// Is he alive? The hero in the real game, from near: face, body and hands as rows of pictures over time, with the clock moved by hand.
// node tools/qa/alive.mjs [wait hide blink talk run hurt ... cost] --out dir [--url http://localhost:5199/] [--query '&quality=high'] [--size 960x540]
//   Each scene gives one sheet for each of its views (face, body, hands, play) and whole-screen pictures at the moments it names.
//   --every 2 draws thirty pictures a second, for a film.   Only the frames that become pictures are drawn, so it works without a graphics chip: about a second for each picture.
import fs from 'fs'; import path from 'path'; import { launch } from './browser.mjs'; import { clock } from './clock.mjs';
process.env.LONG ??= '60'; const av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf(k); return i < 0 ? d : av[i + 1]; }, OUT = path.resolve(opt('--out', 'work/alive')), [W, H] = opt('--size', '960x540').split('x').map(Number);

/** In the page: the scenes. `set` puts the stage up (it may wait), `hands` is what happens at each frame. */
function stage() {
  const g = window.__game, I = g.input, T = window.THREE, P = g.player, C = window.__clock, F = 60, held = new Set(), v = new T.Vector3(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const keys = (l) => { for (const k of [...held]) if (!l.includes(k)) { held.delete(k); I.sim(k, false); } for (const k of l) if (k && !held.has(k)) { held.add(k); I.sim(k, true); } };
  const plan = (l, more) => (s, i) => { let k = ''; for (const [t, q] of l) if (s >= t) k = q; keys(k.split(' ').filter(Boolean)); more?.(s, i); };
  const at = (x, z, yaw) => { P.teleport(x, z, yaw); P.camera.yaw = yaw; P.camera.pitch = -0.12; };
  /** on the road near this spot, looking along it */ const street = (x, z, tx, tz) => { const [a, b] = g.vehicles.route({ x, y: 0, z }, { x: tx, y: 0, z: tz }), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); at(a[0], a[1], yaw); return yaw; };
  /** a spot before him: `d` metres ahead, `l` to his left */ const ahead = (d, l = 0) => { const y = P.yaw, p = P.position; return [p.x + Math.sin(y) * d + Math.cos(y) * l, p.z + Math.cos(y) * d - Math.sin(y) * l]; };
  const man = (d, l, o = {}) => { const [x, z] = ahead(d, l); return g.npcs.spawn({ model: 'man_a', x, z, yaw: Math.atan2(P.position.x - x, P.position.z - z), id: 'alive' + g.npcs.list.length, story: true, ...o }); };
  const quiet = () => { g.npcs.setAmbient(0); g.vehicles.setTraffic?.(0); }, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const war = async () => (window.__war ??= (await import('/src/combat/index.ts')).combat(g));
  const HERE = [60, -232, 700, -262], FIELD = [-690, -583];
  const S = {
    /** he stands and waits */
    wait: { secs: 14, every: 20, views: ['face', 'body'], shots: [6], set: () => { quiet(); street(...HERE); }, hands: () => {} },
    /** he crouches with C and stays down */
    hide: { secs: 14, every: 20, views: ['body'], shots: [6, 13], set: () => { quiet(); street(...HERE); }, hands: plan([[0.3, 'KeyC'], [0.4, '']]) },
    /** C held: he sits down on the ground; C again and he gets up and walks on */
    sit: { secs: 9.5, every: 10, views: ['side', 'body'], shots: [4], set: () => { quiet(); street(...HERE); }, hands: plan([[0.5, 'KeyC'], [2, ''], [5, 'KeyC'], [5.1, ''], [7.6, 'KeyW']]) },
    /** another man sits down on the ground, and gets up */
    other: { secs: 7, every: 10, views: ['him'], set: () => { quiet(); street(...HERE); S.other.him = man(3, 0.6, { name: 'Karim' }); S.other.him.yaw += 1.2; }, hands: (s, i) => { const m = S.other.him; if (i === 60) void m.play('sit_ground', { loop: true }); if (i === 240) void m.play(null); } },
    /** he sits down on a rope bed with a view, and gets up again; he walks there from the side */
    seat: { secs: 10, every: 10, views: ['side', 'body'], shots: [5], set: async () => { quiet(); const L = g.missions.life, a = L.acts.find((q) => q.info.id === 'seat_park'), s = a.find(); at(s.x + 1.1, s.z + 0.8, s.yaw + 1); await sleep(0.1); S.seat.a = a; S.seat.L = L; },
      hands: plan([[6.2, 'KeyX'], [6.3, ''], [8.6, 'KeyW'], [9.6, '']], (s, i) => { if (i === 20) { if (!S.seat.a.root) console.error('no seat here'); S.seat.L.start(S.seat.a); } }) },
    /** the same, eight pictures a second: how a blink and a glance look */
    blink: { secs: 4, every: 4, views: ['face'], set: () => { quiet(); street(...HERE); }, hands: () => {} },
    /** he speaks with a man, then listens */
    talk: { secs: 13, every: 15, views: ['face', 'body'], shots: [3, 9], set: () => { quiet(); street(...HERE); S.talk.him = man(1.5, 0.15, { name: 'Karim' }); },
      hands: (s, i) => { if (i === 30) void g.ui.say('Jan Mohsen', ['Peace, Karim. Have you seen Latif today? He was to bring the truck before noon.', 'سلام کریم. امروز لطیف را دیدی؟']); if (i === 420) void g.ui.say('Karim', ['Not since the morning. He went up to the cliff road with two sacks.', 'از صبح ندیدمش.']); } },
    /** he sprints until he is out of breath, then stands */
    run: { secs: 20, every: 24, views: ['face', 'body'], shots: [13], set: () => { quiet(); at(...FIELD, 1.75); }, hands: plan([[0.3, 'KeyW ShiftLeft'], [11.5, '']]) },
    /** a hard blow, then he walks on */
    hurt: { secs: 10, every: 15, views: ['face', 'body'], shots: [2.2, 6], set: () => { quiet(); street(...HERE); }, hands: plan([[4, 'KeyW'], [8.5, '']], (s, i) => { if (i === 90) { const [x, z] = ahead(2, 1); P.damage(62, new T.Vector3(x, P.position.y + 1, z)); } }) },
    /** through the people of the bazaar */
    crowd: { secs: 12, every: 20, views: ['play', 'face'], shots: [4, 9], set: () => { g.npcs.setAmbient(1); street(95, -229, 700, -262); }, hands: plan([[0.5, 'KeyW'], [7, ''], [9, 'KeyW']]) },
    /** a man greets him as he comes by */
    meet: { secs: 6, every: 15, views: ['play', 'face'], shots: [2.6], set: () => { quiet(); street(...HERE); S.meet.him = man(2.3, 1.5, { name: 'Karim' }); }, hands: plan([[9, '']], (s, i) => { if (i === 60) S.meet.him.greet?.(1.5); }) },
    greet: { secs: 8, every: 15, views: ['play', 'face'], shots: [3.5], set: () => { quiet(); street(...HERE); S.greet.him = man(5.5, 1.2, { name: 'Karim' }); }, hands: plan([[0.5, 'KeyW'], [5, '']], (s, i) => { if (i === 150) S.greet.him.greet?.(1.5); }) },
    /** with the rifle: low, then aiming */
    gun: { secs: 10, every: 20, views: ['face', 'body'], shots: [2, 7], set: async () => { quiet(); at(...FIELD, 1.75); const w = await war(); w.guns.clear(); await w.guns.give('ak'); }, hands: (s) => { I.mouse.right = s > 5 && s < 9; } },
    /** with the rifle: walks, runs, aims ahead and to the side, crouches, goes on low, aims from there; his body shows with --query '&v=old' */
    march: { secs: 14, every: 10, views: ['side', 'body'], shots: [3, 6, 11], set: () => S.gun.set(), hands: (s, i) => { S.march.go ??= plan([[0.5, 'KeyW AltLeft'], [0.6, 'KeyW'], [2.4, 'KeyW AltLeft'], [2.5, 'KeyW'], [4.6, 'KeyW'], [6, 'KeyD'], [7.4, ''], [8, 'KeyC'], [8.1, ''], [9, 'KeyW'], [10.6, ''], [12.6, 'KeyC'], [12.7, '']]); S.march.go(s, i); I.mouse.right = (s > 4.6 && s < 7.8) || (s > 11 && s < 12.4); } },
    /** by the door into a car, a moment at the wheel, and out again: --query '&look=truck' takes another car than the Corolla */
    getin: { secs: 9.5, every: 6, views: ['cab', 'tail'], shots: [2.2], set: () => { quiet(); const y = street(...HERE), [x, z] = ahead(3.4, -2.1), look = new URLSearchParams(location.search).get('look') ?? 'corolla'; S.getin.v = g.vehicles.spawn({ truck: 'truck', van: 'van' }[look] ?? 'corolla', { x, z, yaw: y, id: 'alive', look }); }, hands: plan([[0.5, 'KeyF'], [0.6, ''], [5.6, 'KeyF'], [5.7, '']]) },
    /** shots close by, without a gun of his own */
    shot: { secs: 7, every: 10, views: ['face', 'body'], shots: [2.3], set: async () => { quiet(); at(...FIELD, 1.75); S.shot.w = await war(); S.shot.w.guns.clear(); g.audio.prepare?.('guns'); }, hands: (s, i) => { if (i === 120 || i === 132 || i === 144) { const [x, z] = ahead(-9, 6), p = new T.Vector3(x, P.position.y + 1.4, z); g.audio.play('gun_auto', { pos: p }); S.shot.w.flash(p, new T.Vector3(0, 0, 1)); } } },
    /** a car goes by close and fast */
    car: { secs: 7, every: 10, views: ['play', 'face'], shots: [2.6], set: () => { quiet(); const yaw = street(420, -262, 60, -232), [x, z] = ahead(-38, -1.5); const [tx, tz] = ahead(120, -1.5); S.car.v = g.vehicles.spawn('corolla', { x, z, yaw, id: 'alive' }); S.car.v.setAi({ mode: 'path', points: [[tx, tz]], speed: 15 }); }, hands: () => {} },
    /** winter, snow and wind */
    cold: { secs: 9, every: 20, views: ['face', 'body'], shots: [6], set: async () => { quiet(); g.sky.scene({ season: 'winter', weather: 'blizzard' }); g.sky.setWeather('blizzard', 0.5); street(...HERE); }, hands: plan([[6, 'KeyW']]), end: () => { g.sky.setWeather(null, 0.5); g.sky.scene(null); } },
    /** a summer storm */
    rain: { secs: 9, every: 20, views: ['face', 'body'], shots: [6], set: async () => { quiet(); g.sky.setWeather('storm', 0.5); street(...HERE); }, hands: plan([[6, 'KeyW']]), end: () => g.sky.setWeather(null, 0.5) },
  };
  const VIEW = {
    face: { w: 280, h: 280, set(c) { P.rig.bone('Head', v); const y = P.root.rotation.y + 0.38; c.fov = 15; c.position.set(v.x + Math.sin(y) * 1.5, v.y + 0.04, v.z + Math.cos(y) * 1.5); c.lookAt(v.x, v.y + 0.02, v.z); } },
    body: { w: 270, h: 360, set(c) { const b = P.root.position, y = P.root.rotation.y + 0.85; c.fov = 28; c.position.set(b.x + Math.sin(y) * 4.4, b.y + 1.2, b.z + Math.cos(y) * 4.4); c.lookAt(b.x, b.y + 0.93, b.z); } },
    him: { w: 270, h: 320, set(c) { const m = S.other.him, b = m.position, y = m.yaw + 1.3; c.fov = 28; c.position.set(b.x + Math.sin(y) * 4.2, b.y + 0.9, b.z + Math.cos(y) * 4.2); c.lookAt(b.x, b.y + 0.72, b.z); } },
    side: { w: 270, h: 320, set(c) { const b = P.root.position, y = P.root.rotation.y + 1.5; c.fov = 28; c.position.set(b.x + Math.sin(y) * 4.2, b.y + 0.9, b.z + Math.cos(y) * 4.2); c.lookAt(b.x, b.y + 0.72, b.z); } },
    hands: { w: 320, h: 280, set(c) { P.rig.bone('Spine1', v); const y = P.root.rotation.y + 0.3; c.fov = 24; c.position.set(v.x + Math.sin(y) * 1.9, v.y + 0.1, v.z + Math.cos(y) * 1.9); c.lookAt(v.x, v.y - 0.08, v.z); } },
    cab: { w: 400, h: 320, set(c) { const r = (S.getin.v).root; r.updateMatrixWorld(); r.localToWorld(c.position.set(3.6, 1.5, 2.9)); c.fov = 34; c.lookAt(r.localToWorld(v.set(0.7, 0.85, 0))); } },
    tail: { w: 400, h: 320, set(c) { const r = (S.getin.v).root; r.updateMatrixWorld(); r.localToWorld(c.position.set(3.9, 1.6, -2.7)); c.fov = 34; c.lookAt(r.localToWorld(v.set(0.7, 0.85, 0))); } },
    play: { w: 400, h: 225, set: null },
  };
  const e = g.engine, draw = e.render.bind(e), c = g.camera, p0 = new T.Vector3(), q0 = new T.Quaternion(); let now = null;
  /** draws every view of the scene into its sheet; the last one drawn is what a screenshot shows */
  e.render = (dt) => { if (!now) return draw(dt); if (!now.pic && !now.shot) return; const l = now.shot ? ['play'] : now.s.views;
    for (const n of l) { const V = VIEW[n], f0 = c.fov; p0.copy(c.position); q0.copy(c.quaternion); if (V.set) { V.set(c); c.updateProjectionMatrix(); c.updateMatrixWorld(); } draw(n === l[0] ? dt : 0);
      if (!now.shot) { const k = now.k, sh = now.sheet[n], a = (k % sh.cols) * V.w, b = ((k / sh.cols) | 0) * V.h, K = e.canvas, f = Math.min(K.width / V.w, K.height / V.h), sw = V.w * f, sh2 = V.h * f, x = sh.x; x.drawImage(K, (K.width - sw) / 2, (K.height - sh2) / 2, sw, sh2, a, b, V.w, V.h); x.fillStyle = '#0009'; x.fillRect(a, b, 52, 17); x.fillStyle = '#fff'; x.fillText((now.i / F).toFixed(2), a + 4, b + 13); }
      if (V.set) { c.fov = f0; c.position.copy(p0); c.quaternion.copy(q0); c.updateProjectionMatrix(); c.updateMatrixWorld(); } } };
  const old = new Set(g.npcs.list);
  window.__alive = { names: Object.keys(S),
    async begin(n, every) { const s = S[n]; if (every) s.every = every; const N = Math.round(s.secs * F), pics = Math.ceil(N / s.every), sheet = {}; for (const w of s.views) { const V = VIEW[w], cols = Math.min(pics, Math.max(4, Math.floor((every ? 3800 : 1960) / V.w))), cv = document.createElement('canvas'); cv.width = cols * V.w; cv.height = Math.ceil(pics / cols) * V.h; const x = cv.getContext('2d'); x.font = '12px sans-serif'; sheet[w] = { cv, x, cols }; }
      g.vehicles.wanted = 0; P.heal?.(100); let done = false; Promise.resolve(s.set()).then(() => (done = true), (er) => { console.error('set failed', String(er)); done = true; }); now = { s, sheet, i: 0, k: 0, pic: false, shot: false, N, log: [] }; for (let i = 0; i < 90 || !done; i++) { if (i > 2400) throw new Error('set never ended'); await C.step(); } return N; },
    /** plays on to frame `to`; the last frame is drawn as the player sees it, for a screenshot */
    async advance(to, shot) { const s = now.s; for (; now.i < to; now.i++) { const i = now.i; now.pic = i % s.every === 0; now.k = i / s.every; now.shot = false; await C.step(() => s.hands(i / F, i), () => { const r = P.rig; if (r) now.log.push([+r.lookYaw.toFixed(3), +r.lookPitch.toFixed(3), +r.eyeYaw.toFixed(3), +r.eyePitch.toFixed(3), +r.smile.toFixed(2), +r.talk.toFixed(2), +P.stamina.toFixed(0), +P.health.toFixed(0), +Math.hypot(P.velocity.x, P.velocity.z).toFixed(2), P.mind?.sg ?? -1, +(P.mind?.sw ?? 0).toFixed(2), P.mind?.self.free ? 1 : 0, +r.palms[0].w.toFixed(2), +r.palms[1].w.toFixed(2), +(P.mind?.ache ?? 0).toFixed(2), +(P.mind?.air ?? 0).toFixed(2), +r.vital.turn.toFixed(2), [P.ready, P.ground, !P.reach.letGo, !P.pose, P.reach.grip < 0.03, P.dodge <= 0, !P.mount, P.camera?.mode !== 'photo'].map((x) => (x ? 1 : 0)).join(''), ...['Pelvis', 'L_Foot', 'R_Foot'].flatMap((b) => { r.bone(b, v); return [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]; }), P.sitting ?? '', +P.p.x.toFixed(4), +P.p.z.toFixed(4)]); }); } if (shot) { now.shot = true; now.pic = false; e.render(0); } },
    end() { const s = now.s, out = { log: now.log, sheets: Object.fromEntries(Object.entries(now.sheet).map(([k, v]) => [k, v.cv.toDataURL('image/jpeg', 0.9)])) }; keys([]); I.mouse.right = false; s.end?.(); now = null; for (const m of g.npcs.list.filter((m) => !old.has(m) && /^alive/.test(m.id))) m.remove?.(); for (const m of g.vehicles.list.filter((m) => m.id === 'alive')) m.remove?.(); return out; },
    shots: (n) => S[n].shots ?? [] };
}

const b = await launch(), names = av.filter((a, i) => !a.startsWith('--') && !(av[i - 1] ?? '').startsWith('--')); fs.mkdirSync(OUT, { recursive: true }); const url = opt('--url', 'http://localhost:5199/');
try {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('error:', m.text().slice(0, 300)); });
  await p.addInitScript(clock); const t0 = Date.now(); await p.goto(url + '?qa&t=' + opt('--hour', '10') + opt('--query', '')); await p.waitForFunction('window.__ready', null, { timeout: 600000 }); console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => { window.__game.engine.dynamic = false; return window.__clock.take(); }); await p.evaluate(stage);
  for (const n of names.length ? names : await p.evaluate(() => window.__alive.names)) {
    if (n === 'cost') { /* script time of one frame with his mind and without, nothing drawn; and of the mind alone */
      console.log('cost, ms per frame:', JSON.stringify(await p.evaluate(async () => { const g = window.__game, P = g.player, C = window.__clock, e = g.engine, draw = e.render, m = P.mind, step = m.step.bind(m); let acc = 0; e.render = () => {}; const run = async (k) => { const t = C.real.now(); for (let i = 0; i < k; i++) await C.step(); return +((C.real.now() - t) / k).toFixed(3); };
        await run(60); m.step = (...a) => { const t = C.real.now(); step(...a); acc += C.real.now() - t; }; const a = await run(600), mind = +(acc / 600).toFixed(4); m.step = () => {}; const b = await run(600); m.step = step; const a2 = await run(600); e.render = draw; return { with: a, without: b, with_again: a2, mind_alone: mind, people: g.npcs.list.length }; }))); continue; }
    const t = Date.now(), N = await p.evaluate(([n, every]) => window.__alive.begin(n, +every), [n, opt('--every', '0')]), shots = await p.evaluate((n) => window.__alive.shots(n), n);
    for (const s of shots) { await p.evaluate(([to]) => window.__alive.advance(to, true), [Math.round(s * 60)]); await p.screenshot({ path: path.join(OUT, `${n}_at_${s}.jpg`), quality: 88, timeout: 180000 }); }
    await p.evaluate(([to]) => window.__alive.advance(to, false), [N]); const { log, sheets } = await p.evaluate(() => window.__alive.end());
    for (const [k, v] of Object.entries(sheets)) fs.writeFileSync(path.join(OUT, `${n}_${k}.jpg`), Buffer.from(v.split(',')[1], 'base64')); fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(log)); console.log(n, 'done in', Math.round((Date.now() - t) / 1000), 's');
  }
} finally { await b.close(); } process.exit(0);
