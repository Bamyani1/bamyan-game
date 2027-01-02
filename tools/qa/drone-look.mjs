// Pictures of the job Their Drone, on a graphics chip: the three yards, both sheets, the flight with its guns, both landings, the loading, the crash, the drive and the end.
//   npm run cloud -- --mac <branch> "drone-look.mjs out yard0,yard1,sheet,land"   (four or five a run: a Mac run has 30 minutes)
import fs from 'fs';
import path from 'path';
import { launch } from './browser.mjs';
const out = path.resolve(process.argv[2] ?? 'work/drone'), want = (process.argv[3] ?? 'yard0').split(','), base = process.env.URL_BASE ?? 'http://localhost:5199';
fs.mkdirSync(out, { recursive: true });
/* each: the address, then what happens in the page before the picture; it answers a line for the log */
const yard = (n, f, l, yaw, pitch) => [`step=1&way=meal&yard=${n}`, `async (h) => { const M = await import('/src/game/sangar/missions/20_drone/place.ts'), y = M.YARDS[${n}], [x, z] = M.inYard(y, ${f}, ${l}); await h.till(() => h.r().data.world?.men.length, 90); h.calm(); h.g.player.teleport(x, z, y.yaw + ${yaw}); h.g.player.crouching = ${f < 0}; await h.nap(14); h.look(y.yaw + ${yaw}, ${pitch}); await h.nap(2); return [x, z].join(); }`];
const fly = (land, until, more = '') => [`step=${/lit|rolling/.test(until) || more ? 3 : 2}&land=${land}`, `async (h) => { (await import('/src/game/sangar/missions/20_drone/bot.mjs')).bots(); const s = await h.till(() => h.r().data.sky, 90), B = s.bird, p = B.f.p; await h.till(() => ${until}, 200); return JSON.stringify([p.toArray().map(Math.round), +B.high.toFixed(1), s.flak?.guns.map((q) => q.mode)]); }`];
const SHOTS = {
  yard0: yard(0, -14, 9, 0, -0.06), yard1: yard(1, -14, 9, 0, -0.06), yard2: yard(2, -14, 9, 0, -0.06), gate: yard(1, 30, 6, Math.PI, 0),
  van: yard(1, -1, -3, 3.9, -0.05),
  street: ['step=1&way=ram&yard=1', `async (h) => { await h.nap(6); return h.g.player.position.toArray().join(); }`],
  ...Object.fromEntries([3, 8, 20].map((n) => ['who' + n, ['step=0&yard=1', `async (h) => { const g = h.g; await h.till(() => document.querySelector('.m20-plan'), 90); await h.nap(${n}); const f = g.npcs.list.find((q) => q.id === 'farhad'); h.look(Math.atan2(f.position.x - g.player.position.x, f.position.z - g.player.position.z), 0); await h.nap(1); return JSON.stringify(f.rig.full.map((m) => [m.visible, m.material.name, m.material.colorWrite])); }`]])),
  sheet: ['step=0', `async (h) => { await h.till(() => document.querySelector('.m20-plan'), 90); await h.nap(3); return 'sheet'; }`],
  guns: fly('field', `s.flak?.guns.some((q) => q.mode === 'fire')`), beam: fly('field', `s.flak?.guns.some((q) => q.mode === 'warn')`), air: fly('field', `p.x > 2100`), gap: fly('field', `p.x > 3350`),
  circle: fly('field', `s.lit`), field: fly('field', `s.lit && B.high < 16 && B.f.v.length() < 27`), ground: fly('field', `B.f.rolling`), lake: fly('lake', `s.lit && B.high < 16 && B.f.v.length() < 27`), lake2: fly('lake', `B.f.rolling`),
  load: ['step=4&land=field', `async (h) => { await h.till(() => h.g.interact.list?.size || h.g.ui.marks.get('pin0'), 90); const b = h.r().data.body.root, y = b.rotation.y; await h.stand(b.position, y + 0.9, 9); return 'load'; }`],
  winch: ['step=4&land=lake', `async (h) => { const b = (await h.till(() => h.g.ui.marks.get('pin0') && h.r().data.body, 90)).root; for (const k of ['pin0', 'pin1', 'goal']) { await h.go(k); await h.nap(3); } await h.nap(9); await h.stand(b.position, b.rotation.y + 0.9, 9); return 'winch'; }`],
  fight: ['step=4&land=lake', `async (h) => { await h.till(() => h.r().data.world?.men.length > 2, 200); await h.nap(14); const b = h.r().data.world.men[0].position, p = h.g.player.position; h.look(Math.atan2(b.x - p.x, b.z - p.z), -0.03); await h.nap(1); return 'men ' + Math.hypot(b.x - p.x, b.z - p.z).toFixed(0); }`],
  wreck: ['step=4&land=field&end=camera', `async (h) => { await h.till(() => h.g.ui.marks.get('goal'), 90); const b = h.r().data.body.root; await h.stand(b.position, b.rotation.y + 0.8, 8); return 'wreck'; }`],
  drive: ['step=5&land=field', `async (h) => { await h.till(() => h.g.player.vehicle, 90); h.follow(); await h.till(() => h.r().cars.get('h1'), 150); await h.nap(9); return 'drive'; }`],
  ride: ['step=5&land=lake', `async (h) => { await h.till(() => h.g.player.vehicle, 90); await h.nap(4); const v = h.g.player.vehicle; h.look(v.yaw + 0.7, -0.12); await h.nap(0.6); return 'ride'; }`],
  end: ['step=5&land=field', `async (h) => { const v = await h.till(() => h.g.player.vehicle, 90); await h.nap(5); const g = h.g, M = await import('/src/game/sangar/missions/20_drone/place.ts'), q = M.FIELDS.field.out, r = g.vehicles.route(v.position, { x: q[0], y: 3, z: q[1] }), a = r[r.length - 9], e = r[r.length - 1]; v.put?.(a[0], a[1], Math.atan2(e[0] - a[0], e[1] - a[1])) ?? v.body.setTranslation({ x: a[0], y: g.world.floorAt(a[0], a[1]) + 1, z: a[1] }, true); await h.nap(3); h.follow(); await h.till(() => g.scene && /Enter/.test(document.body.innerText) && !g.input.locked, 90).catch(() => 0); await h.nap(1.5); return v.position.toArray().map(Math.round).join(); }`],
};
const HELP = () => {
  const g = window.__game, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); setInterval(() => g.player.heal?.(999), 400);
  const h = { g, nap, r: () => g.missions.run, look: (y, p) => { g.player.camera.yaw = y; g.player.camera.pitch = p; }, calm: () => g.ui.over?.(null) };
  h.till = async (f, s, every = 0.05) => { for (let t = 0; t < s; t += every) { const v = f(); if (v) return v; await nap(every); } throw new Error('waited in vain: ' + f); };
  h.stand = async (p, a, d) => { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; g.player.teleport(x, z, a + Math.PI, g.world.floorAt(x, z)); await nap(1.5); h.look(a + Math.PI, -0.08); await nap(1.5); };
  h.go = async (id) => { const q = await h.till(() => g.ui.marks.get(id), 40), p = typeof q.pos === 'function' ? q.pos() : q.pos; for (let i = 0; i < 20 && g.ui.marks.get(id) === q; i++) { if (flat(g.player.position, p) > 1.6) g.player.teleport(p.x + 1, p.z + 0.6, 0); await nap(0.8); g.input.sim('KeyE', true); await nap(0.1); g.input.sim('KeyE', false); } };
  /** The truck keeps to the street that leads to its goal. */
  h.follow = () => { const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let rt = null, rk = -9; setInterval(() => { const v = g.player.vehicle, q = g.ui.marks.get('goal'); if (!v || !q) return; const e = typeof q.pos === 'function' ? q.pos() : q.pos; if (g.time - rk > 5) { rt = g.vehicles.route(v.position, e); rk = g.time; } const p = v.position, c = rt.find(([x, z], i) => i >= rt.reduce((b, r, k) => (Math.hypot(r[0] - p.x, r[1] - p.z) < Math.hypot(rt[b][0] - p.x, rt[b][1] - p.z) ? k : b), 0) && Math.hypot(x - p.x, z - p.z) > 7 + Math.abs(v.speed) * 0.5) ?? [e.x, e.z], d = wrap(Math.atan2(c[0] - p.x, c[1] - p.z) - v.yaw), S = (k, on) => on !== g.input.keys.has(k) && g.input.sim(k, on); S('KeyA', d > 0.04); S('KeyD', d < -0.04); S('KeyW', v.speed < Math.max(5, 15 - Math.abs(d) * 14)); }, 50); };
  return h;
};
const b = await launch();
let bad = 0;
try {
  for (const name of want) {
    const [query, play] = SHOTS[name] ?? []; if (!play) { console.log('unknown', name); bad++; continue; }
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    try {
      await p.goto(`${base}/?qa&city=kabul&mission=s20_drone&${query}`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
      await p.waitForFunction(() => { const r = window.__game.missions.run; return r && !r.over && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, null, { timeout: 200000 });
      const said = await p.evaluate(`(${play})((${HELP})())`); await p.screenshot({ path: path.join(out, name + '.png') }); console.log('ok  ', name, said, JSON.stringify(await p.evaluate(() => { const i = window.__game.engine.renderer.info; return { fps: Math.round(window.__game.engine.fps), calls: i.render.calls, tris: i.render.triangles }; })));
    } catch (e) { bad++; console.log('FAIL', name, String(e.message ?? e).slice(0, 400)); await p.screenshot({ path: path.join(out, name + '-failed.png') }).catch(() => {}); }
    await p.close();
  }
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
