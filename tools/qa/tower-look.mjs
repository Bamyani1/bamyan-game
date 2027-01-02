// Pictures of The Glass Tower job and of a street camera, on a graphics chip: the drone's view, the plan sheet, the cradle, the roof, the bar, the rope and the finish.
//   npm run cloud -- --mac <branch> "tower-look.mjs out drone,sheet,door,cradle"   (four or five a run: a Mac run has 30 minutes)
//   node tools/qa/tower-look.mjs <outdir> [names]                   with npm run dev running
import fs from 'fs';
import path from 'path';
import { launch } from './browser.mjs';
const out = path.resolve(process.argv[2] ?? 'work/tower'), want = (process.argv[3] ?? 'start,drone,sheet,door,cradle,roof,bar,rope,below,end,phones,pole').split(','), base = process.env.URL_BASE ?? 'http://localhost:5199';
fs.mkdirSync(out, { recursive: true });
/** In the page. Keeps her alive and waits for the step; each picture then sets up its own moment. Answers a line for the log. */
const SHOTS = {
  start: [1, async (h) => { const g = h.g; await h.till(() => h.r().data.ground, 60); await h.nap(25); g.ui.over(null); g.player.camera.yaw = 0.9; g.player.camera.pitch = -0.1; await h.nap(2); return `start ${g.player.position.toArray().map((v) => v.toFixed(1))}`; }],
  drone: [0, async (h) => { const d = await h.till(() => h.r().data.drone, 60), t = h.r().data.top, m = t.men[1].position; await h.nap(2); d.p.set(m.x - 9, m.y + 11, m.z - 7); d.v.set(0, 0, 0); d.yaw = Math.atan2(9, 7); d.tilt = -0.8; await h.nap(4); return `battery ${d.battery.toFixed(0)}, marked ${d.seen.size}`; }],
  sheet: [1, async (h) => { await h.till(() => document.querySelector('.m18-plan'), 60); await h.nap(2); return 'sheet'; }],
  door: [1, async (h) => { const g = h.g, d = (await h.till(() => h.r().data.ground, 60)).door, n = 2.527; g.ui.over(null); g.player.teleport(d.x + Math.sin(n) * 5 + Math.cos(n) * 2, d.z + Math.cos(n) * 5 - Math.sin(n) * 2, n + Math.PI, d.y + 0.1); await h.nap(2); g.player.camera.yaw = n + Math.PI - 0.3; g.player.camera.pitch = 0.02; await h.nap(2); return `door at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`; }],
  cradle: [2, async (h) => { const g = h.g, q = await h.till(() => g.ui.marks.get('goal'), 60), p = typeof q.pos === 'function' ? q.pos() : q.pos; g.player.teleport(p.x - 1.2, p.z + 0.4, 0, p.y + 0.1); await h.nap(1); await h.till(() => { h.tap('KeyE'); return g.player.roped; }, 20, 0.8); g.input.sim('KeyW', true); await h.nap(16); g.input.sim('KeyW', false); await h.nap(0.5); return `on the glass at ${g.player.position.y.toFixed(0)} m`; }],
  roof: [3, async (h) => { const g = h.g, t = await h.till(() => h.r().data.top, 60), c = t.room.getWorldPosition(g.player.position.clone()), p = g.player.position; await h.nap(3); g.player.camera.yaw = Math.atan2(c.x - p.x, c.z - p.z); g.player.camera.pitch = -0.05; await h.nap(1.5); return `men ${t.men.filter((s) => s.alive).length}`; }],
  bar: [4, async (h) => { const g = h.g, t = await h.till(() => h.r().data.top, 60); await h.till(() => (h.r().data.keep.share ?? 0) >= 12, 90); const c = t.room.getWorldPosition(g.player.position.clone()), p = g.player.position; g.player.camera.yaw = Math.atan2(c.x - p.x, c.z - p.z); g.player.camera.pitch = -0.08; await h.nap(1.5); return `bar ${h.r().data.keep.share}%, glass broken ${t.broke}`; }],
  rope: [5, async (h) => { const g = h.g; await h.till(() => g.player.roped, 60); g.input.sim('KeyS', true); await h.nap(7); g.input.sim('KeyS', false); await h.nap(0.6); return `on the rope at ${g.player.position.y.toFixed(0)} m`; }],
  below: [5, async (h) => { const g = h.g; await h.till(() => g.player.roped, 60); g.input.sim('KeyS', true); const S = await h.till(() => h.r().data.street, 60); await h.nap(14); g.input.sim('KeyS', false); const q = S.patrol[0].position, p = g.player.position; g.player.camera.yaw = Math.atan2(q.x - p.x, q.z - p.z); g.player.camera.pitch = -Math.atan2(p.y - q.y, Math.hypot(q.x - p.x, q.z - p.z)); await h.nap(4); return `from ${p.y.toFixed(0)} m: ${S.film.length} film`; }],
  end: [5, async (h) => { const g = h.g; await h.till(() => g.player.roped, 60); g.input.sim('KeyS', true); await h.till(() => h.r().data.hung, 150); g.input.sim('KeyS', false); await h.nap(5); const S = h.r().data.street, q = S.patrol[0].position, p = g.player.position; g.player.camera.yaw = Math.atan2(q.x - p.x, q.z - p.z); g.player.camera.pitch = -0.03; await h.nap(1.5); return `patrol ${q.distanceTo(p).toFixed(0)} m off, phones ${S.film.filter((o) => o.held).length}`; }],
  phones: [5, async (h) => { const g = h.g; await h.till(() => g.player.roped, 60); g.input.sim('KeyS', true); await h.till(() => h.r().data.hung, 150); g.input.sim('KeyS', false); await h.nap(3); const S = h.r().data.street, a = S.film[3].p.position, q = S.patrol[0].position, y = Math.atan2(q.x - a.x, q.z - a.z); g.player.teleport(a.x - Math.sin(y) * 3.2 + Math.cos(y) * 1.2, a.z - Math.cos(y) * 3.2 - Math.sin(y) * 1.2, y, a.y + 0.1); await h.nap(1); g.player.camera.yaw = y + 0.1; g.player.camera.pitch = 0; await h.nap(2); return `behind one who films, patrol ${q.distanceTo(a).toFixed(0)} m from him`; }],
  pole: [-1, async (h) => { const g = h.g, C = (await import('/src/city/cameras.ts')).cameras, l = C.poles(), at = l.length ? l.reduce((a, q) => (Math.hypot(q.x - 3060, q.z + 870) < Math.hypot(a.x - 3060, a.z + 870) ? q : a)) : null; if (!at) return 'no pole'; g.player.teleport(at.x + 5, at.z + 6, Math.atan2(-5, -6)); await h.nap(40); g.player.camera.yaw = Math.atan2(at.x - g.player.position.x, at.z - g.player.position.z); g.player.camera.pitch = 0.32; await h.nap(2); return `poles ${l.length}, this one ${Math.round(at.x)}, ${Math.round(at.z)}`; }],
};
const HELP = () => { const g = window.__game, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)); setInterval(() => g.player.heal?.(999), 400); return { g, nap, r: () => g.missions.run, tap: (k) => { g.input.sim(k, true); setTimeout(() => g.input.sim(k, false), 60); }, till: async (f, s, every = 0.1) => { for (let t = 0; t < s; t += every) { const v = f(); if (v) return v; await nap(every); } throw new Error('waited in vain: ' + f); } }; };
const b = await launch();
let bad = 0;
try {
  for (const name of want) {
    const [step, play] = SHOTS[name] ?? []; if (!play) { console.log('unknown', name); bad++; continue; }
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    try {
      await p.goto(`${base}/?qa&city=kabul${step < 0 ? '&t=10' : `&mission=s18_tower&step=${step}`}`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
      if (step >= 0) await p.waitForFunction(() => { const r = window.__game.missions.run; return r && !r.over && !!r.data.world && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1 && !window.__game.ui.titled; }, null, { timeout: 200000 });
      const said = await p.evaluate(`(${play})((${HELP})())`); await p.screenshot({ path: path.join(out, name + '.png') });
      console.log('ok  ', name, said, JSON.stringify(await p.evaluate(() => { const i = window.__game.engine.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; })));
    } catch (e) { bad++; console.log('FAIL', name, String(e.message ?? e).slice(0, 400)); await p.screenshot({ path: path.join(out, name + '-failed.png') }).catch(() => {}); }
    await p.close();
  }
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
