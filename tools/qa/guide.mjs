// What a newcomer is told, second by second. Usage: BLIND=1 node tools/qa/guide.mjs <mission> [--steps 0,1,2] [--act idle|away|fail] [--secs 60] [--pad xbox|ps5] [--shots 3,20] [--out dir]
// Starts each step by itself and writes down every change of goal, marker, key, notice, subtitle and title. idle: does nothing; away: walks away from the goal; fail: is badly hurt after 5 s.
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const what = process.argv[2] ?? 'chai',
  opt = (k, d) => {
    const i = process.argv.indexOf(k);
    return i > 0 ? process.argv[i + 1] : d;
  };
const out = opt('--out', process.env.TMPDIR ?? '.'),
  secs = +opt('--secs', 60),
  act = opt('--act', 'idle'),
  pad = opt('--pad', ''),
  shots = opt('--shots', '').split(',').filter(Boolean).map(Number);
mkdirSync(out, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.routeWebSocket(/.*/, () => {});
p.on('pageerror', (e) => console.log('PAGEERROR', (e.stack ?? e.message).slice(0, 500)));
p.on('console', (m) => {
  if (m.type() === 'error') console.log('ERROR', m.text().slice(0, 300));
});
await p.addInitScript((kind) => {
  if (!kind) return;
  const none = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    it = {
      id: kind === 'ps5' ? 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)' : 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
      connected: true,
      index: 0,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: none,
    };
  navigator.getGamepads = () => [it, null, null, null];
}, pad);
await p.clock.install();
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa`, { timeout: 60000 });
await p.waitForFunction('window.__ready', null, { timeout: 240000 });
for (let i = 1; ; i++) {
  const at = (await p.evaluate(() => Date.now())) + 3000 * i;
  try {
    await p.clock.pauseAt(at);
    break;
  } catch (e) {
    if (i > 5) throw e;
  }
}
await p.evaluate((pad) => {
  const g = window.__game,
    G = (window.__g = { log: [], act: '', t0: 0, tip: 0 });
  if (pad) g.input.usingPad = true;
  const seen = (e) => {
      if (!e || e.hidden) return false;
      for (let q = e; q && q.id !== 'ui'; q = q.parentElement) {
        const s = getComputedStyle(q);
        if (q.hidden || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
      }
      return true;
    },
    txt = (s) => {
      const e = document.querySelector(s);
      return seen(e) ? e.innerText.replace(/\s*\n\s*/g, ' / ').trim() : '';
    };
  const was = {};
  const put = (k, v) => {
    if (was[k] === v) return;
    const old = was[k];
    was[k] = v;
    if (v || old) G.log.push(`${(g.time - G.t0).toFixed(1).padStart(6)}  ${k.padEnd(7)} ${v || '(gone)'}`);
  };
  G.reset = () => {
    G.log = [];
    for (const k in was) delete was[k];
    G.t0 = g.time;
  };
  const loop = () => {
    requestAnimationFrame(loop);
    const r = g.missions.run,
      P = g.player;
    if (P.state !== 'dead') {
      put('step', r && !r.over ? r.mission.id + '/' + r.mission.steps[r.step].id : 'none');
    }
    {
      const c = document.querySelector('.b-obj').classList,
        t = txt('.b-obj');
      put('goal', t && (c.contains('did') ? 'DONE ' : c.contains('look') ? 'AGAIN ' : '') + t);
    }
    put('key', txt('.b-prompt'));
    put('help', document.querySelector('.b-teach')?.classList.contains('did') ? '' : txt('.b-teach'));
    put('speech', txt('.b-sub'));
    put('title', txt('.b-banner'));
    put('count', txt('.b-count'));
    put('clock', txt('.b-timer') ? 'running' : '');
    put('scene', document.querySelector('.b-lb') ? 'yes' : '');
    put('note', [...document.querySelectorAll('.b-toast:not(.out)')].map((e) => e.innerText.replace(/\s*\n\s*/g, ': ')).join('  ||  '));
    put('corner', txt('.t-cover'));
    put(
      'marks',
      [...g.ui.marks.values()].map((m) => `${m.id}${m.label ? ' "' + m.label + '"' : ''}`).join(', ') +
        (g.scene.getObjectByName('goal-way')?.visible ? ' + arrows' : ''),
    );
    put('hero', `${P.state}${P.vehicle ? ' in ' + P.vehicle.kind : ''}`);
    G.where = P.position.toArray().map(Math.round).join(',');
    if (G.act === 'away') {
      const m = g.ui.marks.get('goal') ?? [...g.ui.marks.values()][0];
      if (m && P.state === 'foot') {
        const q = typeof m.pos === 'function' ? m.pos() : m.pos;
        P.camera.yaw = Math.atan2(P.position.x - q.x, P.position.z - q.z);
        g.input.sim('KeyW', true);
      } else g.input.sim('KeyW', !!P.vehicle);
    } else if (G.act === 'fail' && g.time - G.t0 > 5 && P.state === 'foot' && !G.hurt) {
      G.hurt = true;
      P.damage(999);
    }
  };
  loop();
}, pad);
const n = await p.evaluate((id) => (g.missions?.tale?.steps?.(id) ?? []).length, what).catch(() => 0),
  steps = opt('--steps', '').split(',').filter(Boolean).map(Number),
  list = steps.length ? steps : Array.from({ length: n || 5 }, (_, i) => i);
const look = async (name) => {
  const seen = p.evaluate(() => window.__look?.());
  await p.clock.runFor(40);
  await seen;
  await p.screenshot({ path: `${out}/${name}.png` });
};
try {
  for (const s of list) {
    await p.evaluate(
      ([id, s, act]) => {
        __g.act = '';
        for (const k of ['KeyW']) __game.input.sim(k, false);
        __g.hurt = false;
        __game.missions.start(id, s);
        __g.reset();
        __g.act = act;
      },
      [what, s, act],
    );
    const t0 = Date.now();
    let at = 0;
    for (const q of [...shots.filter((x) => x < secs), secs]) {
      while (at < q) {
        await p.clock.runFor(500);
        at += 0.5;
      }
      if (q !== secs) await look(`${what}-${s}-${act}${pad ? '-' + pad : ''}-${q}`);
    }
    console.log(
      `\n=== ${what} step ${s}, ${act}${pad ? ', ' + pad : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s, ends at ${await p.evaluate(() => __g.where)})`,
    );
    console.log((await p.evaluate(() => __g.log)).join('\n'));
  }
} finally {
  await b.close();
}
