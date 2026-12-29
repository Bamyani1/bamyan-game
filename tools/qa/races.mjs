// Races in free play: a robot rides them with real keys and looks at gates, places, money, best times and what stays behind.
// BLIND=1 FAST=4 DARK=1 node tools/qa/races.mjs <outdir> [race cliff ...] [--parts win,again,leave] [--pace 17]     with SHOTS=1 (no DARK) also pictures
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
import { pilot } from './pilot.mjs';
const opt = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv.splice(i, 2)[1]; };
const parts = opt('--parts', 'win,again,leave').split(','), pace = +opt('--pace', 0), [, , dir = 'out', ...only] = process.argv, base = process.env.URL_BASE ?? 'http://localhost:5199';
mkdirSync(dir, { recursive: true });
const b = await launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = new Set();
await p.addInitScript(pilot);
let bad = 0;
const ok = (n, v, d = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, d); };
p.on('pageerror', (e) => errs.add(e.message.slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|WebSocket/.test(m.text())) errs.add(m.text().slice(0, 300)); });
const ev = (f, a) => p.evaluate(f, a), nap = (s) => p.waitForTimeout(s * 1000);
const until = async (f, secs, a) => { for (let t = 0; t < secs; t += 0.25) { const v = await ev(f, a); if (v) return v; await nap(0.25); } return null; };
const shot = async (n) => { if (process.env.BLIND) { if (!process.env.SHOTS) return; const seen = ev(() => window.__look()); await nap(0.05); await seen; } await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 88, type: 'jpeg' }); console.log('shot', n); };
const press = async (k) => { await ev((k) => __game.input.sim(k, true), k); await nap(0.1); await ev((k) => __game.input.sim(k, false), k); await nap(0.1); };
/** Rides along the course like somebody who can: brakes before bends, goes round what is slower, turns back for a missed gate, gets on again after a fall. */
const robot = (top) => {
  const g = __game, I = g.input, held = new Set(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hold = (...k) => { for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) if (k.includes(q) !== held.has(q)) { I.sim(q, k.includes(q)); k.includes(q) ? held.add(q) : held.delete(q); } };
  const B = (window.__rob = { on: true, falls: 0, stuck: 0, jam: 0, rev: 0, tries: 0, resets: 0, where: [], top: 0 });
  const tap = (k) => { I.sim(k, true); setTimeout(() => I.sim(k, false), 80); };
  let last = 0, was = true;
  B.id = setInterval(() => {
    const A = g.missions.life.cur, T = g.time;
    if (!B.on || !A?.moving || !A.mount) return hold();
    const m = A.mount, P = g.player, H = window.__horses, sits = m.car ? P.vehicle === m.car : H.cur === m.horse;
    if (was && !sits) { B.falls++; B.where.push('fell ' + [P.position.x, P.position.z].map(Math.round)); }
    was = sits;
    const at = m.car ? m.car.position : m.horse.p;
    if (!sits) { const d = Math.hypot(at.x - P.position.x, at.z - P.position.z); P.camera.yaw = Math.atan2(at.x - P.position.x, at.z - P.position.z); if (d > 1.7) hold('KeyW', 'ShiftLeft'); else hold(); if (d < 2.6 && T - last > 1.2) { last = T; tap('KeyE'); } return; }
    if (H.state === 'on') return hold();
    const L = A.course.line, v = m.car, s = v ? v.speed : m.horse.speed, yaw = v ? v.yaw : m.horse.body.yaw, G = A.lap.goal, on = A.lap.at;
    B.top = Math.max(B.top, s);
    let a = L.at(Math.min(L.len, on + 5 + s * (v ? 0.5 : 0.8)));
    if (A.lap.missed) a = L.at(G.s - 14); if (A.lap.missed && Math.hypot(at.x - a.x, at.z - a.z) < 8) a = L.at(G.s + 6);
    let off = 0; const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const o of [...g.vehicles.list, ...g.npcs.list]) { if (o === v || o.down) continue; const x = o.position.x - at.x, z = o.position.z - at.z, f = x * fx + z * fz, l = x * fz - z * fx; if (f > 0.5 && f < 6 + s * 0.9 && Math.abs(l) < 1.7 && !(Math.abs(o.speed ?? 0) > s + 0.5)) off = (l >= 0 ? 1 : -1) * (top > 30 ? 3.8 : 1.9); }
    if (off && !A.lap.missed) a = L.at(Math.min(L.len, on + 5 + s * 0.5), off);
    const to = Math.atan2(a.x - at.x, a.z - at.z), e = wrap(to - yaw);
    if (Math.abs(s) < 0.6) { B.stuck ||= T; if (T - B.stuck > 2) { B.stuck = 0; B.jam++; B.where.push('jam ' + [at.x, at.z].map(Math.round)); if (v && ++B.tries % 3 === 0) { B.resets++; tap('KeyR'); } else B.rev = T + 1.5; } } else B.stuck = 0;
    if (!v) { P.camera.yaw = T < B.rev ? to + 1.2 : to; hold('KeyW', ...(A.lap.missed ? [] : ['ShiftLeft'])); return; }
    if (T < B.rev) return hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
    if (top > 30) { /* he pulls out bit by bit, and goes back to the gate when he is lost */
      B.side = (B.side ?? 0) + Math.max(-0.25, Math.min(0.25, off - (B.side ?? 0)));
      const q = L.at(on); if (Math.hypot(q.x - at.x, q.z - at.z) < 26) B.lost = T; else if (T - B.lost > 4) { B.lost = T; B.resets++; B.where.push('lost ' + [at.x, at.z].map(Math.round)); tap('KeyR'); }
      return hold(...__pilot(L, on, v, top, B.side));
    }
    let want = top;
    for (let d = 6; d < 50; d += 6) { const h = Math.abs(wrap(L.at(Math.min(L.len, on + d + 6)).yaw - L.at(Math.max(0, on + d - 6)).yaw)) / 12, vc = Math.sqrt(3.4 / Math.max(h, 1e-3)); want = Math.min(want, Math.sqrt(vc * vc + 2 * 3.6 * d)); }
    if (Math.abs(e) > 0.7) want = Math.min(want, 6);
    const k = []; if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (s < want) k.push('KeyW'); else if (s > want + 1.2) k.push('KeyS'); hold(...k);
  }, 50);
};
const look = () => ev(() => { const g = __game, A = g.missions.life.cur, P = g.player, S = g.missions.saveData; return { cur: A?.info.id ?? null, moving: !!A?.moving, state: P.state, mode: P.camera.mode, car: P.vehicle?.id ?? null, aboard: !!P.aboard, money: S.money, times: JSON.parse(JSON.stringify(S.times ?? {})), log: JSON.parse(JSON.stringify(S.log ?? {})), meter: document.querySelector('.b-meter:not([hidden])')?.textContent ?? '', pos: P.position.toArray().map((n) => Math.round(n)), hp: Math.round(P.health), riders: g.vehicles.list.filter((v) => ['nilofar', 'karim', 'yusuf', 'taher', 'sabir', 'lent'].includes(v.id)).length, bike: !!g.vehicles.get('bike'), gates: g.scene.children.filter((o) => o.name === 'race-gate').length, black: getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity, marks: [...g.ui.marks.keys()].filter((k) => k === 'goal' || k.startsWith('r-')) }; });
/** Off again: with E from a horse, as a player does it. */
const down = async () => { if (await ev(() => { const g = __game; if (!g.player.vehicle) return true; g.vehicles.exit(); return false; })) { await press('KeyE'); await until(() => __horses.state === 'none', 6); } await nap(1.5); };
const go = async (id) => {
  /* the lakes are another land: there by the road trip */ if (await ev((id) => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === id); return !g.world.atLakes && (a.spot ?? a.find()).z > 12000; }, id)) { await ev(() => void __amir.trip.go(true)); await nap(1); await until(() => !__amir.trip.busy, 200); await nap(1); }
  await ev((id) => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === id); if (a.track) a.track.seen = true; const s = a.spot ?? a.find(); if (g.player.vehicle) g.vehicles.exit(); g.player.teleport(s.x, s.z, s.yaw); g.player.camera.yaw = s.yaw + 0.35; g.player.camera.pitch = -0.1; g.sky.set(10); }, id);
  /* outside the town the place is found again once its ground is there */ await until((id) => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === id), s = a.spot; if (!a.root || !a.people.length) return false; if (Math.hypot(g.player.position.x - s.x, g.player.position.z - s.z) > 1) g.player.teleport(s.x, s.z, s.yaw); return true; }, 30, id);
  /* the hidden track: he has found it, and came in a fast car */ if (id === 'ring') await ev(async () => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === 'ring'), p = a.way.at(a.start - 30, -9), l = g.missions.life; let v = g.vehicles.list.find((q) => q.look === 'bugatti' && !q.story); if (!v) { await g.vehicles.soon('bugatti'); v = g.vehicles.spawn('corolla', { look: 'bugatti', x: p.x, z: p.z, yaw: p.yaw }); } g.vehicles.enter(v); await new Promise((f) => setTimeout(f, 600)); g.vehicles.exit(); await new Promise((f) => setTimeout(f, 1500)); g.player.teleport(a.spot.x, a.spot.z, a.spot.yaw); });
  await until((id) => { const a = __game.missions.life.acts.find((q) => q.info.id === id); return a.root && a.people.length && __game.interact.current?.id === 'life-' + id; }, 30, id);
  await nap(1);
  return ev(() => __game.interact.current?.id);
};
const begin = async (id) => { ok(`${id}: the offer stands there`, (await go(id)) === 'life-' + id, String(await ev(() => __game.interact.current?.id))); await press('KeyE'); const s = await until(() => __game.missions.life.cur?.moving, 40); ok(`${id}: it begins`, !!s); return !!s; };
try {
  await p.goto(`${base}/?qa`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await ev(() => { __game.missions.explore(); });
  await ev(() => { const u = __game.ui, f = u.toast.bind(u); window.__said = []; u.toast = (...a) => { __said.push(a.slice(0, 2).flat().join(': ')); return f(...a); }; });
  if (process.env.BLIND) await ev(() => { /* ground outside the town waits until it was drawn once, and nothing is drawn here */ const k = setInterval(() => { const t = [...(window.__valley?.spots.values() ?? [])].find((s) => s.tile)?.tile; if (t) { Object.getPrototypeOf(t).through = () => true; clearInterval(k); } }, 200); });
  await nap(3);
  const all = await ev(() => __game.missions.life.acts.filter((a) => a.races).map((a) => a.info.id));
  console.log('races:', all.join(' '));
  for (const id of only.length ? only : all) {
    if (parts.includes('win')) {
      const m0 = (await look()).money;
      ok(`${id}: the offer stands there`, (await go(id)) === 'life-' + id, String(await ev(() => __game.interact.current?.id)));
      await shot(id + '-0-offer');
      await press('KeyE');
      await until(() => __game.missions.life.cur?.lap && getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity < 0.05, 40);
      await nap(1); await shot(id + '-1-start');
      if (!(await until(() => __game.missions.life.cur?.moving, 30))) { ok(`${id}: it begins`, false, JSON.stringify(await look())); continue; }
      const kind = await ev(() => __game.missions.life.cur.mount.look);
      await ev(robot, pace || (id === 'ring' ? 74 : kind === 'motorbike' ? 18.5 : 16.5));
      const C = await ev(() => { const c = __game.missions.life.cur.course; return { len: Math.round(c.line.len), gates: c.gates.map((k) => Math.round(k.s)), at: c.gates.map((k) => [k.x, k.z, k.half].map(Math.round).join(' ')) }; });
      console.log(id, JSON.stringify(C));
      let n = -1, end = null, rivals = '', astray = 0; const seen = new Set();
      for (let t = 0; t < 700; t += 0.5) {
        const q = await ev(() => { const a = __game.missions.life.cur; return a?.moving ? { n: a.lap.next, t: a.t, place: a.foes?.place ?? a.place, miss: a.lap.missed, off: Math.max(0, ...(a.foes?.list ?? []).map((o) => { const p = o.at(), l = a.course.line.at(o.s); return o.home || !o.s ? 0 : Math.hypot(p.x - l.x, p.z - l.z); })), foes: a.foes?.list.map((o) => `${o.id} ${Math.round(o.s)}${o.home ? ' home' : ''}`).join(', '), m: document.querySelector('.b-meter')?.textContent } : null; });
        if (!q) { end = true; break; }
        rivals = q.foes ?? rivals; astray = Math.max(astray, q.off); if (q.off > 14) console.log('  astray', Math.round(q.off), q.foes);
        if (q.n !== n) { n = q.n; console.log(`  gate ${n} after ${q.t.toFixed(1)} s${q.place ? ', place ' + q.place : ''}${q.miss ? ' missed' : ''}`); }
        if ([1, 4, 8, 9].includes(n) && !seen.has(n)) { seen.add(n); await nap(2); await shot(`${id}-2-gate${n}`); }
        await nap(0.5);
      }
      ok(`${id}: ridden to the finish`, !!end, JSON.stringify(await ev(() => { const { falls, jam, resets, where, top } = __rob; return { falls, jam, resets, where: where.slice(0, 12), top: +top.toFixed(1) }; })));
      if (rivals) ok(`${id}: the others keep to the course`, /* one that he pushes round comes back within some 30 m */ astray < 35, `${rivals}, at most ${Math.round(astray)} m beside it`);
      await ev(() => { clearInterval(__rob.id); }); if (!end) break;
      await shot(id + '-3-finish');
      await until(() => !__game.missions.life.cur, 15); /* a slow computer lifts the black screen later */ await until(() => +getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity !== 1, 20); await nap(1.2);
      const s = await look(); console.log('  said', JSON.stringify(await ev(() => __said.slice(-3))));
      ok(`${id}: on foot at the start, all put away`, s.state === 'foot' && !s.car && !s.aboard && !s.riders && s.bike && s.gates <= 1 && !s.meter && !s.marks.length && +s.black < 0.6, JSON.stringify(s));
      ok(`${id}: best time and count are kept`, s.times[id]?.best > 0 && s.times[id].at.length === C.gates.length && s.log[id]?.n >= 1, JSON.stringify(s.times[id]));
      console.log(`  money ${m0} to ${s.money}`); await shot(id + '-4-after');
    }
    if (parts.includes('again') && (await begin(id))) {
      await nap(4); await press('KeyT');
      const s = await until(() => { const a = __game.missions.life.cur; return a?.moving && a.t < 1 && a.t > 0; }, 30); ok(`${id}: T starts again`, !!s, JSON.stringify(await look()));
      await nap(1); await down();
      ok(`${id}: beside it, still in the race`, (await look()).cur === id); await shot(id + '-5-beside'); await press('KeyE'); await nap(5); const r = await look(); ok(`${id}: E gets him on again`, !!r.car || r.aboard, JSON.stringify(r));
      await down(); await press('KeyX'); await nap(1.5);
      const q = await look(); ok(`${id}: X gives up`, !q.cur && q.state === 'foot' && !q.meter && !q.marks.length && q.gates <= 1, JSON.stringify(q));
    }
    if (parts.includes('leave') && (await begin(id))) {
      await nap(3); await ev(() => { __game.player.damage(1000); }); await nap(9);
      const q = await look(); ok(`${id}: badly hurt, it ends and he stands again`, !q.cur && q.state === 'foot' && !q.meter && !q.marks.length && q.mode === 'follow', JSON.stringify(q));
      const w = await ev(() => { const g = __game; return [g.vehicles.heatEnabled, g.horses?.waits ?? __horses.waits]; }); ok(`${id}: the street is as before`, w[0] === true && w[1] === false, JSON.stringify(w));
    }
  }
} finally {
  ok('no errors', !errs.size, [...errs].slice(0, 5).join(' | '));
  console.log(bad ? `FAILED: ${bad}` : 'ALL PASS');
  await b.close();
}
process.exit(bad ? 1 : 0);
