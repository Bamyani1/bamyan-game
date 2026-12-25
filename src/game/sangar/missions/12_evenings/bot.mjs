// How the robot plays Three Wrong Evenings, with real keys only. On the page it takes the answers from the top, so it also gives wrong ones first.
export function bots() {
  window.__ch2 ??= {}; const meter = () => document.querySelector('.b-meter:not([hidden])')?.textContent ?? '', flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /* on its own clock: while a question is asked the last picture of the scene stays, and the general robot waits for scenes to end */
  let last = 0; const answer = () => { const g = window.__game, a = g.missions.run?.data.page?.asked; if (a && g.time - last > 1.5) { for (let i = 0; i < a.n; i++) if (!a.wrong.has(i)) { last = g.time; g.input.sim(`Digit${i + 1}`, true); setTimeout(() => g.input.sim(`Digit${i + 1}`, false), 60); break; } } requestAnimationFrame(answer); }; answer();
  const low = (t) => { t.hold(); if (!t.g.player.crouching) t.tap('KeyC', 1); };
  const after = (id) => (t) => { const { B, g, hold, walk } = t, n = B.run()?.people.get(id); if (!n || document.querySelector('.b-lb')) return false; if (!window.__run && (/Stand still/.test(meter()) || flat(n.position, g.player.position) < 13)) return hold(); walk(n.position, id); };
  const shoot = ({ g, hold, T }) => {
    const P = g.player, m = g.npcs.list.filter((n) => n.foe && !n.down).map((n) => ({ n, l: n.position.distanceTo(P.position) })).sort((a, b) => a.l - b.l)[0]; if (!m) { g.input.mouse.right = false; return hold(); } const p = m.n.position, c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; P.camera.yaw = Math.atan2(dx, dz); P.camera.pitch = Math.atan2(p.y + 1.15 - c.y, Math.hypot(dx, dz)); g.input.mouse.right = true; hold(); if (T() - (shoot.t ?? 0) > 1.5) { shoot.t = T(); g.input.mouse.leftHit = true; }
  };
  const S = (f) => (t) => (t.B.run()?.data.page?.asked ? t.hold() : f ? f(t) : false), at = (t, x, z, r) => flat(t.g.player.position, { x, z }) < r;
  Object.assign(window.__ch2, {
    's12_evenings/daud': S(), 's12_evenings/sima': S(), 's12_evenings/anwar': S(), 's12_evenings/watch': S(({ hold }) => hold()), 's12_evenings/follow': S(after('anwar')), 's12_evenings/home': S(after('anwar')), 's12_evenings/musa': S(after('musa')),
    's12_evenings/window': (t) => (at(t, -54.1, -274.8, 1.4) ? low(t) : false), 's12_evenings/lie': S(({ hold }) => hold()), 's12_evenings/end': S(({ hold }) => hold()),
    's12_evenings/path': (t) => { if (/^Stop/.test(t.B.obj())) { if (t.g.player.crouching) t.tap('KeyC', 1); return shoot(t); } if (at(t, 1083.4, 752, 1.6)) return low(t); return /^Stay low/.test(t.B.obj()) ? t.hold() : false; },
    's12_evenings/map': (t) => { if (t.g.player.crouching) return void t.tap('KeyC', 1); return false; },
  });
}
export const limit = 1700, half = 'window';
/** He runs after Anwar and does not stop when Anwar looks back. */
export const lose = async (t) => { await t.open('qa&mission=s12_evenings&step=5'); await t.until('behind Anwar', () => /^Follow Anwar/.test(__bot.obj()), 90); await t.ev(() => { window.__run = true; }); await t.autopilot(bots); };
export const why = /Anwar saw you/;
/** One picture of every moment that matters, with SHOTS=1. */
const MOMENTS = {
  tea: "B.scene() && S === 'tea'", street: "S === 'daud' && !B.scene() && !A", ask: "S === 'sima' && A", twice: "A && A.wrong.size", hill: "S === 'watch' && /^Watch/.test(B.obj()) && r.cars.size", search: "S === 'watch' && B.scene() && r.people.has('search1')", who: "S === 'watch' && A", follow: "S === 'follow' && !B.scene() && r.people.get('anwar')?.position.x < 100", back: "S === 'home' && /Stand still/.test(meter)",
  room: "S === 'window' && B.scene() && r.people.has('musa')", musa: "S === 'musa' && r.people.get('musa')?.position.x < -75", guard: "S === 'corner' && B.scene()", bait: "S === 'lie' && A", stones: "S === 'path' && /^Stay low/.test(B.obj())", qader: "S === 'path' && r.people.get('qader')?.position.x > 1050", fight: "S === 'path' && /^Stop/.test(B.obj()) && g.input.mouse.right", map: "S === 'map'", chart: "S === 'end' && B.scene() && r.people.size === 2", fate: "S === 'end' && A",
};
export const look = async (t, s, seen) => { if (!process.env.SHOTS) return; const now = await t.ev((M) => { const B = window.__bot, g = window.__game, r = B.run(), S = B.step().split('/')[1], A = r?.data.page?.asked, meter = document.querySelector('.b-meter:not([hidden])')?.textContent ?? ''; if (!r || getComputedStyle(document.querySelector('.b-fade')).opacity > 0.1) return []; return Object.entries(M).filter(([, c]) => { try { return new Function('B', 'g', 'r', 'S', 'A', 'meter', 'return ' + c)(B, g, r, S, A, meter); } catch { return false; } }).map(([k]) => k); }, MOMENTS); for (const k of now) if (!seen.has(k)) { seen.add(k); await t.shot('s12-' + k); break; } };
