// How the robot plays Three Wrong Evenings, with real keys only. On the page it takes the answers from the top, so it also gives wrong ones first.
import fs from 'fs';
import path from 'path';
export function bots() {
  window.__ch2 ??= {}; const meter = () => document.querySelector('.b-meter:not([hidden])')?.textContent ?? '', flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /* on its own clock: while a question is asked the last picture of the scene stays, and the general robot waits for scenes to end */
  let last = 0; const answer = () => { const g = window.__game, a = g.missions.run?.data.page?.asked; if (a && g.time - last > 1.5) { const lie = window.__lie && g.missions.run.mission.steps[g.missions.run.step].id === 'end' ? 1 : 0; for (let i = lie; i < a.n; i++) if (!a.wrong.has(i)) { last = g.time; g.input.sim(`Digit${i + 1}`, true); setTimeout(() => g.input.sim(`Digit${i + 1}`, false), 60); break; } } requestAnimationFrame(answer); }; answer();
  const low = (t) => { t.hold(); if (!t.g.player.crouching) t.tap('KeyC', 1); };
  const after = (id) => (t) => { const { B, g, hold, walk } = t, n = B.run()?.people.get(id); if (!n || document.querySelector('.b-lb')) return false; const w = (after[id] ??= []), p = g.player.position, q = n.position; /* in his footsteps, not through the corners of the houses */ if (w.length && flat(w.at(-1), q) > 25) w.length = 0; if (!w.length || flat(w.at(-1), q) > 1.5) w.push({ x: q.x, y: q.y, z: q.z }); const i = w.findLastIndex((c) => flat(c, p) < 1.7); if (i >= 0) w.splice(0, i + 1);
    if (!window.__run && (/Stand still/.test(meter()) || flat(q, p) < 13)) return hold(); walk(w[0] ?? q, id); };
  const shoot = ({ g, hold, T }) => {
    const P = g.player, m = g.npcs.list.filter((n) => n.foe && !n.down).map((n) => ({ n, l: n.position.distanceTo(P.position) })).sort((a, b) => a.l - b.l)[0]; if (!m) { g.input.mouse.right = false; return hold(); } const p = m.n.position, c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; P.camera.yaw = Math.atan2(dx, dz); P.camera.pitch = Math.atan2(p.y + 1.15 - c.y, Math.hypot(dx, dz)); g.input.mouse.right = true; hold(); if (T() - (shoot.t ?? 0) > 1.5) { shoot.t = T(); g.input.mouse.leftHit = true; }
  };
  const use = ({ g, hold, tap }) => { if (!/^(Talk|Take)/.test(g.interact.current?.label[0] ?? '')) return false; hold(); tap('KeyE', 1); }, S = (f) => (t) => (t.B.run()?.data.page?.asked ? t.hold() : use(t) !== false ? undefined : f ? f(t) : false), at = (t, x, z, r) => flat(t.g.player.position, { x, z }) < r;
  Object.assign(window.__ch2, {
    's12_evenings/daud': S(), 's12_evenings/sima': S(), 's12_evenings/anwar': S(), 's12_evenings/watch': S(({ hold }) => hold()), 's12_evenings/follow': S(after('anwar')), 's12_evenings/home': S(after('anwar')), 's12_evenings/musa': S(after('musa')),
    's12_evenings/window': (t) => { if (document.querySelector('.b-lb')) return false; if (at(t, -54.1, -274.8, 1.4)) return low(t); const W = [[-62, -262], [-61.5, -267.6], [-58.6, -268.5], [-56.7, -268.9], [-55.2, -269.7], [-54.2, -271.2], [-54.1, -274.8]], i = W.findLastIndex(([x, z]) => at(t, x, z, 0.8)); if (i >= 0) t.B.lane = i + 1; const k = Math.max(i + 1, t.B.lane ?? 0); t.walk({ x: W[Math.min(k, 6)][0], y: 9, z: W[Math.min(k, 6)][1] }, 'lane' + k); }, 's12_evenings/lie': S(({ hold }) => hold()), 's12_evenings/end': S(({ hold }) => hold()),
    's12_evenings/path': (t) => { if (/^Stop/.test(t.B.obj())) { if (t.g.player.crouching) t.tap('KeyC', 1); return shoot(t); } if (at(t, 1083.4, 752, 1.6)) return low(t); return /^Stay low/.test(t.B.obj()) ? t.hold() : false; },
    's12_evenings/map': (t) => { if (t.g.player.crouching) return void t.tap('KeyC', 1); return use(t); },
  });
}
export const limit = 1700, half = 'window';
/** He runs after Anwar and does not stop when Anwar looks back. */
export const lose = async (t) => { await t.open('qa&mission=s12_evenings&step=5'); await t.until('behind Anwar', () => /^Follow Anwar/.test(__bot.obj()), 90); await t.ev(() => { window.__run = true; }); await t.autopilot(bots); };
export const why = /Anwar saw you/;
const ALL = fs.readdirSync(path.resolve(import.meta.dirname, '..')).filter((f) => /^\d/.test(f)).map((f) => 's' + f);
/** The other ways through it: Musa carries one last lie, and Latif leads. */
const way = (hero, lie) => async (t) => {
  await t.p.addInitScript(([hero, lie, done]) => { window.__lie = lie; if (hero) localStorage.setItem('bamyan.sangar', JSON.stringify({ v: 2, hero, team: { jan: 'with', latif: 'with' }, done, past: {} })); }, [hero, lie, ALL]); /* who leads is his choice only when the whole story is done */
  let n = 0, who = ''; const said = new Set(), seen = new Set(); await t.mission('s12_evenings', limit, async (s) => { if (!n++) await t.autopilot(bots); who ||= await t.ev(() => window.__bot.run()?.data.hero ?? ''); if (s.sub) said.add(s.sub.split(' / ')[0]); await look(t, s, seen); }, process.env.STEP ? '&step=' + process.env.STEP : '');
  t.ok('led by ' + (hero || 'jan'), who === (hero || 'jan'), who); const a = await t.ev(() => ({ past: JSON.parse(localStorage.getItem('bamyan.sangar')).past, fails: __bot.auto.fails, tele: __bot.auto.tele })); t.ok('the choice is kept', a.past?.musa === (lie ? 1 : 2), JSON.stringify(a)); t.ok('both friends speak', ['Arman Mohsen', 'Sohrab'].every((q) => said.has(q)), [...said].join(', ')); t.ok('no name left open', ![...said].some((q) => /[{}*]/.test(q)), [...said].join(', '));
};
export const jobs = { 'lie-s12_evenings': way('', true), 'latif-s12_evenings': way('latif', false) };
/** One picture of every moment that matters, with SHOTS=1. */
const MOMENTS = {
  tea: "B.scene() && S === 'tea'", street: "S === 'daud' && !B.scene() && !A", ask: "S === 'sima' && A", twice: "A && A.wrong.size", hill: "S === 'watch' && /^Watch/.test(B.obj()) && r.cars.size", search: "S === 'watch' && B.scene() && r.people.has('search1')", who: "S === 'watch' && A", follow: "S === 'follow' && !B.scene() && r.people.get('anwar')?.position.x < 100", back: "S === 'home' && /Stand still/.test(meter)",
  room: "S === 'window' && B.scene() && r.people.has('musa')", musa: "S === 'musa' && r.people.get('musa')?.position.x < -75", guard: "S === 'corner' && B.scene()", bait: "S === 'lie' && A", stones: "S === 'path' && /^Stay low/.test(B.obj())", qader: "S === 'path' && r.people.get('qader')?.position.x > 1050", fight: "S === 'path' && /^Stop/.test(B.obj()) && g.input.mouse.right", map: "S === 'map'", chart: "S === 'end' && B.scene() && r.people.size === 2", fate: "S === 'end' && A",
};
export const look = async (t, s, seen) => { if (!process.env.SHOTS) return; const now = await t.ev((M) => { const B = window.__bot, g = window.__game, r = B.run(), S = B.step().split('/')[1], A = r?.data.page?.asked, meter = document.querySelector('.b-meter:not([hidden])')?.textContent ?? ''; if (!r || getComputedStyle(document.querySelector('.b-fade')).opacity > 0.1) return []; return Object.entries(M).filter(([, c]) => { try { return new Function('B', 'g', 'r', 'S', 'A', 'meter', 'return ' + c)(B, g, r, S, A, meter); } catch { return false; } }).map(([k]) => k); }, MOMENTS); for (const k of now) if (!seen.has(k)) { seen.add(k); await t.shot('s12-' + k); break; } };
