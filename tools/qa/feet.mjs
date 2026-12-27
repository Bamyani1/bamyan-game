// Does every step sound when the foot lands, and like the pace he goes at? The running game with the clock moved by hand.
// node tools/qa/feet.mjs [walk,jog,sprint,stops,turns,low,gun,breath,film,man,guard] [--fps 60] [--place x,z[,yaw]] [--json file] [--film folder]
// A landing is read from the bones: the lowest of ankle and ball comes down to the ground. Prints how many landings had a sound, how late it was, and which sounds were asked for.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs'; import { clock } from './clock.mjs';
const av = process.argv.slice(2), opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), HZ = +opt('--fps', 60), FILM = opt('--film'), ROOT = path.resolve(import.meta.dirname, '../..'), want = (av[0] && !av[0].startsWith('--') ? av[0] : 'walk,jog,sprint,stops,turns,low,gun').split(',');
/** [from second, keys] */
const PLANS = {
  walk: [8, [[0, ''], [1, 'AltLeft KeyW'], [1.1, 'KeyW'], [7, ''], [7.8, 'AltLeft'], [7.9, '']]],
  jog: [8, [[0, ''], [1, 'KeyW'], [7, '']]],
  sprint: [10, [[0, ''], [1, 'KeyW ShiftLeft'], [8.5, '']]],
  stops: [16, [[0, ''], ...[0, 1, 2, 3, 4].flatMap((i) => [[1 + i * 3, i % 2 ? 'KeyW ShiftLeft' : 'KeyW'], [2.4 + i * 3 + i * 0.07, '']])]],
  turns: [13, [[0, ''], [1, 'KeyW'], [2.5, 'KeyD'], [4, 'KeyA'], [5.5, 'KeyS'], [7, 'KeyW'], [8.5, 'KeyW KeyD'], [10, 'KeyS ShiftLeft'], [11.5, '']]],
  low: [9, [[0, ''], [0.5, 'KeyC'], [0.6, ''], [2, 'KeyW'], [7, ''], [8, 'KeyC'], [8.1, '']]],
  breath: [52, [[0, ''], [1, 'KeyW ShiftLeft'], [11, ''], [28, 'KeyW'], [46, '']]],
  film: [10, [[0, ''], [0.4, 'AltLeft KeyW'], [0.5, 'KeyW'], [2.4, 'AltLeft KeyW'], [2.5, 'KeyW'], [4.6, 'KeyW ShiftLeft'], [8.2, '']]],
  /* others: [from second, pace] */ man: [14, [[0, 'walk'], [6, 'run'], [13, '']]],
  guard: [14, [[0, 'walk'], [6, 'run'], [13, '']]],
  gun: [11, [[0, ''], [1, 'KeyW'], [4, 'KeyW ShiftLeft'], [7, 'Aim KeyW'], [9.5, '']]],
};
async function stage({ HZ, place, film }) {
  const g = window.__game, P = g.player, I = g.input, V = P.position.constructor, held = new Set(), { next } = await import('/src/core/next.ts'), { Close } = await import('/src/audio/close.ts'); next.use(g, true); const draw = g.engine.render; g.engine.render = () => {};
  const heard = [], sound = Close.prototype.sound; Close.prototype.sound = function (n, o = {}, again) { if (again !== false) heard.push([n, +(o.vol ?? 1).toFixed(2), o]); return sound.call(this, n, o, again); };
  const steps = []; g.on('footstep', (e) => e.player && steps.push([e.gait, e.surface, e.run]));
  const keys = (l) => { I.mouse.right = l.includes('Aim'); for (const k of [...held]) if (!l.includes(k)) { held.delete(k); I.sim(k, false); } for (const k of l) if (k && k !== 'Aim' && !held.has(k)) { held.add(k); I.sim(k, true); } }, v = new V();
  window.__feet = {
    async begin(gun) { keys([]); let q = place?.split(',').map(Number); if (!q) { const [a, b] = g.vehicles.route({ x: 60, y: 0, z: -232 }, { x: 700, y: 0, z: -262 }); q = [a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1])]; } P.teleport(...q); P.camera.reset(q[2] ?? 0); P.camera.yaw = q[2] ?? 0; g.vehicles.setTraffic?.(0); if (gun) { const { combat } = await import('/src/combat/index.ts'); await combat(g).guns.give('ak'); } for (let i = 0; i < 90; i++) await __clock.step(); },
    /** Somebody else walks and runs along the road, the hero stands and is set down again beside him. */
    async other(l, secs, guard, by) {
      const a = P.yaw, c = [Math.sin(a), Math.cos(a)], n = g.npcs.spawn({ model: guard ? 'looter_a' : 'man', x: P.position.x + c[0] * 3, z: P.position.z + c[1] * 3, yaw: a, story: true, id: 'feet' + Math.random() }), out = []; for (let i = 0; i < 400 && !n.rig; i++) await __clock.step(); let m = null; if (guard) { const { soldier } = await import('/src/combat/soldier.ts'), { minds } = await import('/src/combat/mind/index.ts'); m = soldier(g, n, { side: 'none', gun: 'ak' }); minds(g).remove(m); } for (let i = 0; i < 60; i++) await __clock.step();
      const said = [], old = n.rig.onStep; n.rig.onStep = (x) => { said.push(x); old(x); }; const steps = []; g.on('footstep', (e) => !e.player && Math.hypot(e.pos.x - n.position.x, e.pos.z - n.position.z) < 0.3 && steps.push([e.gait, e.surface, e.run])); let how = null;
      for (let j = 0; j < secs * HZ; j++) {
        let q = l[0]; for (const r of l) if (j / HZ >= r[0]) q = r; if (q[1] !== how) { how = q[1]; const to = { x: n.position.x + c[0] * 80, z: n.position.z + c[1] * 80 }; if (m) how ? m.go([to], { run: how === 'run' }) : m.halt(); else how ? n.walkTo(to.x, to.z, { run: how === 'run' }) : n.walkTo(n.position.x, n.position.z); }
        steps.length = 0; if (j % 30 === 0) { P.teleport(n.position.x - c[0] * by, n.position.z - c[1] * by, a); P.camera.reset(a); } await __clock.step(() => keys([]), null, 1000 / HZ);
        const at = ['L_Foot', 'L_Toe0', 'R_Foot', 'R_Toe0'].flatMap((k) => { n.rig.bone(k, v); return [v.x, v.y - n.position.y, v.z]; }); out.push({ t: j / HZ, k: 'Key ' + q[1], real: n.speed, v: n.speed, own: n.rig.own ?? 0, part: n.rig.steps?.part?.name, down: [], at, steps: steps.map((s) => [...s]), heard: [] });
      }
      if (m) m.remove(); n.remove(); return out;
    },
    async run(l, i, n, tired) { const out = []; let shot; for (let j = i; j < i + n; j++) { let q = l[0]; for (const r of l) if (j / HZ >= r[0]) q = r; for (const m of [...g.npcs.list]) if (Math.hypot(m.position.x - P.position.x, m.position.z - P.position.z) < 9) m.position.x += 40; heard.length = steps.length = 0; await __clock.step(() => { keys(q[1].split(' ')); if (!tired) P.stamina = 100; if (film) g.engine.render = j % 2 ? () => {} : function (...a) { const o = draw.apply(this, a); shot = document.querySelector('canvas').toDataURL('image/jpeg', 0.85); return o; }; }, null, 1000 / HZ);
      const at = ['L_Foot', 'L_Toe0', 'R_Foot', 'R_Toe0'].flatMap((k) => { P.rig.bone(k, v); return [v.x, v.y - P.position.y, v.z]; }); out.push({ t: j / HZ, k: q[1], real: P.real, v: Math.hypot(P.velocity.x, P.velocity.z), own: P.rig.own ?? 0, part: P.rig.steps?.part?.name, down: [...(P.rig.steps?.down ?? [])], at, steps: steps.map((s) => [...s]), heard: heard.map((s) => [...s]), shot }); shot = undefined; } return out; },
  };
}
/** Landings by the bones: a foot that was in the air slows down on the ground. */
function landings(L) {
  const all = []; for (const f of [0, 6]) { const h = (l) => Math.min(l.at[f + 1] - 0.095, l.at[f + 4]), low = [...L.map(h)].sort((a, b) => a - b)[Math.floor(L.length * 0.1)]; let air = false; for (let i = 1; i < L.length; i++) { const y = h(L[i]) - low; if (y > 0.04) air = true; else if (air && y < 0.01) { air = false; all.push({ t: L[i].t, foot: f ? 'R' : 'L', i }); } } } return all.sort((a, b) => a.t - b.t);
}
const srv = await createServer({ root: ROOT, logLevel: 'error', cacheDir: path.join(os.tmpdir(), 'feet-vite-' + process.pid), server: { port: 5800 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch(), all = {};
try {
  const p = await b.newPage({ viewport: FILM ? { width: 960, height: 540 } : { width: 320, height: 240 } }); p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.addInitScript(clock); await p.addInitScript(() => { let game; Object.defineProperty(window, '__game', { configurable: true, get: () => game, set: (g) => { game = g; if (g.engine.gate) { g.engine.gate.first = async () => {}; g.engine.gate.note = () => {}; } } }); });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&god&t=15&quality=low`, { timeout: 90000 }); await p.waitForFunction('window.__ready', null, { timeout: 600000 }); await p.evaluate(() => __clock.take()); await p.evaluate(stage, { HZ, place: opt('--place'), film: !!FILM });
  for (const n of want) {
    const [secs, l] = PLANS[n], L = []; await p.evaluate((g) => __feet.begin(g), n === 'gun'); if (n === 'man' || n === 'guard') L.push(...(await p.evaluate(([l, s, m, by]) => __feet.other(l, s, m, by), [l, secs, n === 'guard', +opt('--by', 5)]))); else for (let i = 0; i < secs * HZ; i += 60) L.push(...(await p.evaluate(([l, i, tired]) => __feet.run(l, i, 60, tired), [l, i, n === 'breath']))); all[n] = L; if (FILM) { const d = path.join(FILM, n); fs.mkdirSync(d, { recursive: true }); L.forEach((x, i) => { if (x.shot) fs.writeFileSync(path.join(d, String(i).padStart(5, '0') + '.jpg'), Buffer.from(x.shot.split(',')[1], 'base64')); delete x.shot; }); }
    const land = landings(L), said = L.flatMap((x) => x.steps.map((s) => ({ t: x.t, s, v: x.real, used: false }))), late = []; let mute = 0; for (const q of land) { const s = said.filter((x) => !x.used && Math.abs(x.t - q.t) < 0.16).sort((a, b) => Math.abs(a.t - q.t) - Math.abs(b.t - q.t))[0]; if (s) { s.used = true; late.push((s.t - q.t) * 1000); } else mute++; }
    late.sort((a, b) => a - b); const c = {}; for (const x of L) for (const [q] of x.heard) c[q] = (c[q] ?? 0) + 1; const g = {}; for (const { s } of said) g[s.join('/')] = (g[s.join('/')] ?? 0) + 1; const mv = L.filter((x) => x.k.includes('Key') && x.t > 2.2);
    console.log(n.padEnd(7), `${land.length} landings, ${said.length} step sounds, ${mute} landings silent, ${said.filter((s) => !s.used).length} sounds without a landing | sound after the landing: middle ${late[late.length >> 1]?.toFixed(0)} ms, ${late[0]?.toFixed(0)} to ${late.at(-1)?.toFixed(0)} | speed ${(mv.reduce((a, x) => a + x.real, 0) / mv.length).toFixed(1)} m/s |`, JSON.stringify(g), JSON.stringify(c));
  }
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(all));
} finally { await b.close(); await srv.close(); }
