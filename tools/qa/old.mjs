// The old photographs of free play: the photographer, the envelope, each place, the reward, the save.  node tools/qa/old.mjs [all | shahmama,river,...] [--rest: the others count as found, so the last one brings the prize] [--out dir], with npm run dev running.
// BLIND=1 FAST=4 DARK=1 LONG=15 proves the rules without pictures; SHOTS=1 with BLIND=1 draws single pictures on the way.
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const args = process.argv.slice(2),
  k = args.indexOf('--out'),
  out = k < 0 ? 'work/old' : args.splice(k, 2)[1],
  rest = args.includes('--rest') && args.splice(args.indexOf('--rest'), 1).length > 0,
  only = !args[0] || args[0] === 'all' ? [] : args[0].split(',');
mkdirSync(out, { recursive: true });
let bad = 0;
const ok = (t, v, more = '') => {
  if (!v) bad++;
  console.log(v ? 'ok  ' : 'FAIL', t, more);
};
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => ok('no error', false, (e.stack ?? e.message).slice(0, 400)));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=9`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  const ev = (f, a) => p.evaluate(f, a),
    nap = (s) => p.waitForTimeout(s * 1000),
    life = (f, a) => ev(`((L, g, a) => (${f})(L, g, a))(__game.missions.free.life, __game, ${JSON.stringify(a ?? null)})`),
    press = async (k) => {
      await p.keyboard.down(k);
      await nap(0.08);
      await p.keyboard.up(k);
      await nap(0.12);
    },
    until = async (f, s = 10) => {
      for (let t = 0; t < s; t += 0.25) {
        const v = await life(f);
        if (v) return v;
        await nap(0.25);
      }
      return null;
    },
    shot = async (n) => {
      if (process.env.BLIND) {
        if (!process.env.SHOTS) return;
        await ev('window.__look?.()');
      }
      await p.screenshot({ path: `${out}/${n}.png` });
    };
  ok('free play is on', await until('(L) => L.on', 20));
  const list = await ev(async () => (await import('/src/game/life/old.list.ts')).OLD);
  await life('(L, g) => { g.sky.frozen = true; const a = L.acts.find((a) => a.info.id === "oldphotos"), s = a.spot; g.player.teleport(s.x, s.z, s.yaw); g.player.camera.yaw = s.yaw; }');
  ok('the photographer is there', await until('(L) => L.acts.find((a) => a.info.id === "oldphotos").people.length === 1', 20));
  await nap(2);
  console.log('stand', JSON.stringify(await life('(L) => { const s = L.acts.find((a) => a.info.id === "oldphotos").spot; return [s.x, s.z, s.yaw].map((v) => +v.toFixed(1)); }')));
  await press('KeyE');
  ok('E talks to him', await until('(L) => L.cur?.info.id === "oldphotos"', 3));
  await nap(1.6);
  await shot('photographer');
  await press('KeyE');
  await nap(1.1);
  await shot('envelope');
  ok('he has the envelope', await until('(L) => !L.cur && L.save.old?.now', 6));
  const first = await life('(L) => L.save.old.now');
  await press('KeyP');
  await nap(1.5);
  ok('far away the picture says the way', /Taken .* to the /.test(await ev(() => document.querySelector('.b-old p')?.textContent ?? '')), await ev(() => document.querySelector('.b-old p')?.textContent));
  await shot('far');
  await press('KeyR');
  ok('R takes out another', (await life('(L) => L.save.old.now')) !== first);
  for (let i = 0; i < 9 && (await life('(L) => L.save.old.now')); i++) await press('KeyR');
  ok('and puts them away', !(await life('(L) => L.save.old.now')) && !(await ev(() => !!document.querySelector('.b-old'))));
  await press('KeyP');
  let sum = 0;
  const todo = list.filter((q) => !only.length || only.includes(q.id));
  if (rest) await life('(L, g, a) => { L.save.old.got.push(...a); }', list.filter((q) => !todo.includes(q)).map((q) => q.id));
  /* some places are also views the hotel pays for */
  const paid = await life('(L) => { const pay = L.pay.bind(L); window.__pays = []; L.pay = (n, why) => (window.__pays.push(n), pay(n, why)); return L.save.money; }');
  for (const q of todo) {
    const s = q.s;
    await life('(L, g, q) => { g.ui.hush(); const s = q.s, x = s.x - Math.cos(s.yaw) * 9, z = s.z + Math.sin(s.yaw) * 9; g.player.teleport(x, z, s.yaw); L.old.take(q); }', q);
    await p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 90000 }).catch(() => {});
    await nap(3);
    /* he can walk to the place from the side */
    const walk = await life('(L, g, s) => { let worst = 0, last = null; for (let k = 0; k <= 9; k += 0.5) { const y = g.world.floorAt(s.x - Math.cos(s.yaw) * k, s.z + Math.sin(s.yaw) * k); if (last !== null) worst = Math.max(worst, Math.abs(y - last)); last = y; } return worst; }', s);
    await life('(L, g, s) => { g.player.teleport(s.x - Math.cos(s.yaw) * (s.near + 3), s.z + Math.sin(s.yaw) * (s.near + 3), s.yaw); g.player.camera.yaw = s.yaw; g.player.camera.pitch = s.pitch; }', s);
    await nap(0.6);
    await press('KeyP');
    ok(`${q.id}: the picture is up`, await until('(L) => !!document.querySelector(".b-old:not(.gone) canvas")', 8));
    await nap(0.4);
    await p.mouse.move(800, 450);
    await press('KeyE');
    const m0 = await life('(L) => L.save.money');
    ok(`${q.id}: from the wrong place it does not count`, !(await life('(L, g, q) => L.save.old.got.includes(q.id)', q)), await ev(() => document.querySelector('.b-old p')?.textContent));
    await life('(L, g, s) => { g.player.teleport(s.x + 0.4, s.z + 0.3, s.yaw); const c = g.player.camera; c.yaw = s.yaw; c.pitch = s.pitch; c.zoomT = s.zoom; }', s);
    await nap(1.6);
    const at = await life('(L, g, s) => { const p = g.player.position; return { off: Math.hypot(p.x - s.x, p.z - s.z), y: p.y - g.world.floorAt(s.x, s.z) }; }', s);
    await shot(`${q.id}-1`);
    ok(`${q.id}: the edges line up at the place`, /Click/.test(await ev(() => document.querySelector('.b-old p')?.textContent ?? '')), JSON.stringify({ ...at, step: walk, hint: await ev(() => document.querySelector('.b-old p')?.textContent) }));
    await press('KeyE');
    ok(`${q.id}: found and paid`, await life('(L, g, a) => L.save.old.got.includes(a[0]) && L.save.money === a[1]', [q.id, m0 + q.pay]));
    sum++;
    await nap(1);
    await shot(`${q.id}-2`);
    await nap(5);
    await shot(`${q.id}-3`);
    ok(`${q.id}: he is free again`, await until('(L, g) => g.player.state === "foot" && g.player.camera.mode === "follow" && !document.querySelector(".b-was")', 8));
    await nap(0.6);
    await shot(`${q.id}-4`);
  }
  const s = await life('(L) => ({ old: L.save.old, money: L.save.money })');
  ok('the save knows them', s.old.got.length === (rest ? list.length : sum), JSON.stringify(s));
  if (rest || sum === list.length) {
    const more = await ev(() => window.__pays);
    ok('the prize for all', more.filter((n) => n === 2000).length === 1 && s.money === [...more, ...todo.map((q) => q.pay)].reduce((a, n) => a + n, paid), `${paid} to ${s.money}, prize and hotel: ${more}`);
  }
  const mend = await ev(async () => (await import('/src/game/save.ts')).mendSave({ v: 1, done: [], money: 1, sherds: [], fares: 0, old: { got: ['river', 3], now: 7 } }).old);
  ok('a broken save is mended', JSON.stringify(mend) === '{"got":["river"]}', JSON.stringify(mend));
  await life('(L, g) => { const s = L.acts.find((a) => a.info.id === "oldphotos").spot; g.player.teleport(s.x, s.z, s.yaw); }');
  await until('(L) => L.acts.find((a) => a.info.id === "oldphotos").people.length === 1', 20);
  await nap(3);
  await press('KeyE');
  await nap(2);
  ok('he shows the board', await life('(L) => L.cur?.info.id === "oldphotos"'));
  await shot('board');
  if (rest || sum === list.length) ok('he has nothing more to find', /All ten found/.test(await ev(() => document.body.innerText)));
  await press('KeyX');
  await nap(0.5);
  await life('(L, g) => { g.player.camera.photo?.(true); }');
  await life('(L, g) => { g.missions.start("dust"); }');
  await nap(4);
  ok('a mission starts without it', !(await ev(() => !!document.querySelector('.b-old, .b-was'))) && (await ev(() => __game.player.state)) !== 'dead');
} finally {
  await b.close();
}
console.log(bad ? `FAILED: ${bad}` : 'ALL PASS');
process.exitCode = bad ? 1 : 0;
