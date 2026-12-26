// The radio: each press the next station, then off; joins a song in the middle; small sets play in the bazaar by day and are silent at night. Usage: node tools/qa/radio.mjs   (needs URL_BASE=http://localhost:PORT of a running server)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const b = await launch(['--autoplay-policy=user-gesture-required']),
  p = await b.newPage({ viewport: { width: 640, height: 360 } }),
  got = [];
p.on('pageerror', (e) => ok(false, 'page error', e.message));
p.on('response', (r) => {
  if (/audio\/(calm|music)|assets\/radio/.test(r.url())) got.push([r.url().split('/').pop(), r.status()]);
});
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=free&notraffic&quality=low&t=12`);
await p.waitForFunction('window.__ready && window.__audio', null, { timeout: 170000 });
await p.mouse.click(320, 180);
await p.evaluate(() => {
  const { m } = window.__audio,
    a = (window.__an = m.ctx.createAnalyser());
  a.fftSize = 32768;
  window.__rms = () => {
    const d = new Float32Array(32768);
    a.getFloatTimeDomainData(d);
    return Math.round(200 * Math.log10(Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length) + 1e-9)) / 10;
  };
  const r = window.__audio.radio,
    real = r.g.ui.toast.bind(r.g.ui);
  window.__told = [];
  r.g.ui.toast = (...x) => {
    window.__told.push(x.join(' | '));
    real(...x);
  };
});
const state = () =>
  p.evaluate(() => {
    const r = window.__audio.radio,
      q = (s) => s && { on: s.on?.id, what: s.track?.what, at: +s.el.currentTime.toFixed(1), paused: s.el.paused, gain: +s.gain.gain.value.toFixed(3) };
    return { car: q(r.car), set: q(r.set), at: r.at, aside: r.aside, dial: r.dial.map((s) => s.id), n: r.spots.length };
  });
const press = async () => {
  await p.keyboard.down('KeyN');
  await p.waitForTimeout(250);
  await p.keyboard.up('KeyN');
  await p.waitForTimeout(2500);
};
/** The loudest of up to five listens: a song may begin softly and has quiet bars. */ const level = async (who) => {
  let l = -99;
  for (let k = 0; k < 5 && l <= -44; k++) l = Math.max(l, await listen(who));
  return l;
};
const listen = (who) =>
  p.evaluate((w) => {
    const s = window.__audio.radio[w];
    s.gain.connect(window.__an);
    return new Promise((r) =>
      setTimeout(() => {
        const v = window.__rms();
        s.gain.disconnect(window.__an);
        r(v);
      }, 1200),
    );
  }, who);
/** Waits out the gap between two songs and the last seconds of one, so that a song is judged and not the pause. */ const song = (who) =>
  p
    .waitForFunction(
      (w) => {
        const s = window.__audio.radio[w];
        return s?.track && !s.el.paused && s.track.secs - s.el.currentTime > 4;
      },
      who,
      { timeout: 9000 },
    )
    .catch(() => {});
const s0 = await state();
ok(s0.n === 5, 'five small sets in the town', s0.n);
ok(!s0.car, 'nothing of the car radio exists before it is used');
// in a car, far from the bazaar
await p.evaluate(() => {
  const g = window.__game,
    r = g.world.nearestRoad(1500, -330, 200, 8),
    q = r.road.p,
    k = r.k;
  const v = g.vehicles.spawn('corolla', { x: q[k], z: q[k + 2], yaw: 0, id: 'radio' });
  g.player.teleport(q[k], q[k + 2], 0);
  g.vehicles.enter(v);
});
await p.waitForTimeout(3000);
const heard = [];
for (let i = 0; i < s0.dial.length; i++) {
  await press();
  await song('car');
  const s = await state(),
    l = await level('car'),
    t = (await p.evaluate(() => window.__told)).at(-1);
  heard.push(s.car.on);
  ok(!s.car.paused && s.car.what && s.aside, `press ${i + 1}: ${s.car.on} plays and the score is silent`, `${s.car.what} at ${s.car.at} s`);
  ok(l > -45 && l < -8, '  loud enough', `${l} dB`);
  ok(/[a-z]/i.test(t ?? '') && /[\u0600-\u06ff]/.test(t ?? ''), '  named in both languages', t);
}
ok(new Set(heard).size === s0.dial.length, 'every station once', heard.join(', '));
const a = await state();
await p.evaluate(() => {
  const r = window.__audio.radio,
    s = r.car.on;
  window.__was = [r.car.track.what, r.car.el.currentTime, r.clock()];
  r.off();
  void s;
});
await p.waitForTimeout(3000);
await press();
await song('car');
const c = await state(),
  was = await p.evaluate(() => [...window.__was, window.__audio.radio.clock()]);
ok(c.car.on === a.car.on, 'switched on again: the station heard last', c.car.on);
if (c.car.what === was[0])
  ok(Math.abs(c.car.at - was[1] - (was[3] - was[2])) < 1.5, '  the song went on meanwhile', `${was[1].toFixed(1)} s, then ${c.car.at} s`);
await song('car');
await p.evaluate(() => window.__game.emit('game:pause', { on: true }));
await p.waitForTimeout(400);
const h1 = await state();
await p.waitForTimeout(1500);
const h2 = await state();
ok(h2.car.paused && h1.car.at === h2.car.at, 'stands still while the game is paused');
await p.evaluate(() => window.__game.emit('game:pause', { on: false }));
const back = await p.evaluate(async () => {
  const r = window.__audio.radio,
    t0 = performance.now();
  while (r.car.el.paused && performance.now() - t0 < 6000) await new Promise((f) => setTimeout(f, 50));
  return [!r.car.el.paused, Math.round(performance.now() - t0), r.car.el.ended, r.car.track?.what, r.car.el.currentTime];
});
ok(back[0], 'goes on afterwards', `after ${back[1]} ms${back[0] ? '' : ` ${back.slice(2).join(' ')}`}`);
// the end of a song brings the next one, and a broken file leaves the programme
const next = await p.evaluate(async () => {
  const r = window.__audio.radio,
    w = r.car.track.what;
  r.tuned.from += r.car.track.secs - r.car.el.currentTime - 1;
  r.car.el.currentTime = r.car.track.secs - 1;
  await new Promise((f) => setTimeout(f, 6000));
  return [w, r.car.track?.what, r.car.el.paused];
});
ok(next[1] && next[1] !== next[0] && !next[2], 'after a song comes the next', next.join(' '));
const lost = await p.evaluate(async () => {
  const r = window.__audio.radio,
    s = r.tuned,
    n = s.list.length;
  for (const t of s.list)
    if (t !== r.car.track) {
      t.what = 'radio/missing.m4a';
      break;
    }
  const i = s.list.findIndex((t) => t.what === 'radio/missing.m4a');
  let at = 0;
  for (let k = 0; k < i; k++) at += s.list[k].secs + 1.6;
  r.car.off();
  s.from = at + 3 - r.clock();
  await new Promise((f) => setTimeout(f, 4000));
  return [n, r.tuned.list.length, r.car.el.paused, r.car.track?.what];
});
ok(lost[1] === lost[0] - 1 && !lost[2], 'a missing file is skipped', lost.join(' '));
await p.evaluate(() => window.__game.vehicles.exit());
await p.waitForTimeout(2500);
const e = await state();
ok(e.car.paused && !e.car.on && !e.aside, 'getting out switches it off');
// on foot in the bazaar
const walk = async (i, hour) => {
  await p.evaluate(
    ([i, hour]) => {
      const g = window.__game,
        q = window.__audio.radio.spots[i];
      g.sky.time = hour;
      g.player.teleport(q.x, q.z + 5, 0);
    },
    [i, hour],
  );
  await p.waitForTimeout(3500);
  return state();
};
for (let i = 0; i < s0.n; i++) {
  await walk(i, 11);
  await song('set');
  const s = await state(),
    l = await level('set');
  ok(s.at === i && !s.set.paused && l > -50, `small set ${i} plays by day`, `${s.set.on} ${s.set.what} ${l} dB, score silent: ${s.aside}`);
}
ok(!(await walk(0, 23)).set.on, 'silent at night');
await walk(0, 11);
const army = await p.evaluate(async () => {
  const g = window.__game,
    was = g.town,
    r = window.__audio.radio,
    w = (ms) => new Promise((f) => setTimeout(f, ms)),
    out = [];
  for (const state of ['occupied', 'retaken', 'free']) {
    g.town = { state };
    await w(1500);
    const set = !!r.set?.on;
    r.press();
    await w(600);
    out.push([state, set, !!r.car?.on]);
    r.off();
    await w(600);
  }
  g.town = was;
  return out;
});
ok(
  JSON.stringify(army) === '[["occupied",false,false],["retaken",false,false],["free",true,true]]',
  'silent while the Dark Army holds the town',
  JSON.stringify(army),
);
ok(
  !(await p.evaluate(async () => {
    window.__game.sky.time = 11;
    window.__game.audio.music(null);
    await new Promise((f) => setTimeout(f, 1500));
    const r = window.__audio.radio;
    return r.set?.on;
  })),
  'silent when a scene asks for silence',
);
ok(
  got.every((x) => [200, 206, 304, 404].includes(x[1])),
  'files',
  JSON.stringify(got.map((x) => x.join(':'))),
);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
