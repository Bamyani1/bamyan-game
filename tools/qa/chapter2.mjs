// Chapter two for the test bot: how it plays each new mission. `bots` runs inside the page; every entry is one step of a mission. An entry that returns false leaves the moment to the autopilot.
// t: { g, B, T, hold(...keys), tap(key, every), walk(point, key), drive(point, stop, max), wrap(angle) } from the autopilot in missions.mjs
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /** Finds the place of an old photograph with nothing but the hint on its edge, as a player does. */
  const look = ({ g, T, hold, tap, out }) => {
    const c = g.player.camera, e = document.querySelector('.b-old'), M = (look.m ??= { t: 0, x: 0, z: 0, side: 0 }); if (!e || e.classList.contains('side') || document.querySelector('.b-lb')) return false; if (g.player.vehicle) { out(); return; } if (c.mode !== 'photo') { hold(); tap('KeyP', 1.2); return; } const h = e.querySelector('p')?.textContent ?? '', p = g.player.position;
    if (T() - M.t > 2) { if (/Closer|back|More/.test(h) && Math.hypot(p.x - M.x, p.z - M.z) < 0.4) M.side = T() + 1.5; M.t = T(); M.x = p.x; M.z = p.z; } const key = { Closer: 'KeyW', 'Further back': 'KeyS', 'More to the right': 'KeyD', 'More to the left': 'KeyA' }[h]; if (key && T() < M.side) hold('KeyW', 'KeyD'); else hold(...(key ? [key] : []));
    if (/^Turn/.test(h)) c.yaw += /left/.test(h) ? 0.006 : -0.006; if (/^Look/.test(h)) c.pitch += /higher/.test(h) ? 0.004 : -0.004; if (/^Zoom/.test(h)) c.zoomT *= /in/.test(h.slice(5)) ? 1.006 : 1 / 1.006; if (/agree/.test(h)) tap('KeyE', 0.8);
  };
  window.__ch2 = {
    'photo/cliff': look, 'photo/niche': look, 'photo/foot': look,
    /** Rides the line of the race like a player who can drive: __pace is his top speed in m/s. */
    'race/race': ({ g, B, T, hold, tap, wrap }) => {
      const m = B.run(), R = m.data.race, v = g.player.vehicle, my = m.cars.get('bike'); if (!R) return; const M = (R.bot ??= { s: 0, stuck: 0, rev: 0, tries: 0 }); if (!v) { const p = my.position, y = my.yaw + Math.PI / 2; if (flat(g.player.position, p) < 2.4) { hold(); tap('KeyF', 1.2); } else { g.player.camera.yaw = Math.atan2(p.x + Math.sin(y) * 1.2 - g.player.position.x, p.z + Math.cos(y) * 1.2 - g.player.position.z); hold('KeyW', 'ShiftLeft'); } return; }
      const p = v.position, s = v.speed, L = R.line, top = window.__pace ?? 17; const c = L.near(p.x, p.z, M.s, 60, 40); if (c.off < 60) M.s = c.s; let off = 0; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); for (const o of [...g.vehicles.list, ...g.npcs.list]) { if (o === v || o.down) continue; const x = o.position.x - p.x, z = o.position.z - p.z, f = x * fx + z * fz, l = x * fz - z * fx; if (f > 0.5 && f < 6 + s * 0.9 && Math.abs(l) < 1.7 && !(Math.abs(o.speed ?? 0) > s + 0.5)) off = l >= 0 ? 1.9 : -1.9; }
      const a = L.at(Math.min(L.len, M.s + 5 + s * 0.5), off), e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw); let want = top; for (let d = 6; d < 50; d += 6) { const h = Math.abs(wrap(L.at(Math.min(L.len, M.s + d + 6)).yaw - L.at(Math.min(L.len, M.s + d - 6)).yaw)) / 12, vc = Math.sqrt(3.4 / Math.max(h, 1e-3)); want = Math.min(want, Math.sqrt(vc * vc + 2 * 3.6 * d)); } if (Math.abs(e) > 0.7) want = Math.min(want, 6);
      if (T() < M.rev) { hold('KeyS', e > 0 ? 'KeyD' : 'KeyA'); return; } if (Math.abs(s) < 0.6) { M.stuck ||= T(); if (T() - M.stuck > 2) { M.stuck = 0; if (++M.tries % 3 === 0) { hold(); B.tap('KeyR'); } else M.rev = T() + 1.5; } } else M.stuck = 0; const k = []; if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (s < want) k.push('KeyW'); else if (s > want + 1.2) k.push('KeyS'); hold(...k);
    },
  };
}

/** From the test's side: one scenario for each mission, and one for each way to lose it. */
const run = (id, limit, look = async () => {}) => async (t) => { let n = 0; const seen = new Set(); await t.mission(id, limit, async (s) => { if (!n++) await t.autopilot(); await look(t, s, seen); }); const a = await t.ev(() => { __bot.auto.on = false; return { fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }; }); t.ok('played without help', !a.tele.length && !a.err, JSON.stringify(a)); t.ok(id + ' is saved', await t.saved(id)); };
/** Leaves a mission in the middle, reloads the page and continues: he must be back in the same step. */
const back = (id, step, ready) => async (t) => { await t.open(`qa&mission=${id}&step=${step}`); const at = await t.until('in the middle', ready, 40); if (!at) return; await t.ev(() => { localStorage.setItem('qa.save', localStorage.getItem('bamyan.save')); }); await t.open(''); await t.nap(1); await t.p.click('[data-id=continue]'); const s = await t.until('continues', () => { const r = __bot.run(); return r && !r.over && __bot.step(); }, 40); t.ok('continues in ' + id, String(s).startsWith(id + '/'), s); };
export const CHAPTER2 = {
  race: run('race', 560, async (t, s, seen) => { const g = /gate (\d+)/.exec(s.o)?.[1]; if (g && !seen.has(g)) { seen.add(g); if (['1', '3', '7', '9', '11', '14'].includes(g)) await t.shot('race-gate-' + g); } }),
  photo: run('photo', 700, async (t, s, seen) => { for (const [k, re] of [['up', /Closer|More|back/], ['agree', /agree/]]) { const id = s.s.split('/')[1] + '-' + k; if (!seen.has(id) && re.test(await t.ev(() => document.querySelector('.b-old:not(.gone) p')?.textContent ?? ''))) { seen.add(id); await t.shot('photo-' + id); } } }),
  'back-photo': back('photo', 2, () => __bot.obj().includes('great niche')),
  'back-race': back('race', 1, () => /gate/.test(__bot.obj()) && __game.player.state === 'vehicle'),
  /** Stands still at the start: three others come home first. */
  'fail-race': async (t) => { await t.open('qa&mission=race&step=1'); await t.until('off they go', () => /gate/.test(__bot.obj()) && __game.player.state === 'vehicle', 40); await t.ev(() => { const R = __bot.run().data.race; for (const r of R.riders.slice(0, 1).concat(R.riders.slice(2, 4))) { const p = R.line.at(R.end - 40); r.s = R.end - 40; r.v.body.setTranslation({ x: p.x, y: __game.world.heightAt(p.x, p.z) + 0.6, z: p.z }, true); } }); await t.failure('fail-race', 60); },
};
