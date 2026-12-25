// How the robot plays The Road North, with real keys only. ?way=dust in the address: behind the potato truck. An entry that returns false leaves the moment to the autopilot, which drives to the marker.
export function bots() {
  window.__ch2 ??= {}; const trip = (B) => B.run()?.data.trip, label = (g) => String(g.interact.current?.label ?? ''), dust = new URLSearchParams(location.search).get('way') === 'dust';
  /* at the window his hands are bound, so he answers beside the autopilot: he reads the list as it stands on the screen */
  let t0 = 0, stop = false; const answer = () => { const B = window.__bot, box = document.querySelector('.b-act:not([hidden])'), D = B?.run()?.data; if (!box || !D?.right || !/lives in/.test(box.innerText) || performance.now() - t0 < 700) return; t0 = performance.now(); const rows = [...box.querySelectorAll('.rows>div')], on = rows.findIndex((r) => r.classList.contains('on')), want = rows.findIndex((r) => r.innerText.startsWith(D.right) !== !!window.__wrong); if (on !== want) B.tap(on < want ? 'KeyS' : 'KeyW'); else B.tap('KeyE'); };
  setInterval(answer, 120);
  const press = ({ g, hold, tap }, re) => { if (!re.test(label(g))) return false; hold(); tap('KeyE', 0.8); return true; };
  /** Behind the truck at a car's length and a half. */
  const follow = ({ g, B, hold, drive }) => { const t = trip(B), v = g.player.vehicle; if (!dust || !t?.truck || !v) return false; const gap = t.road.s(t.truck.position) - t.road.s(v.position) - 5.8; if (window.__late && gap < 45) return hold(); if (gap < 9) return hold(v.speed > t.truck.speed + 0.3 ? 'KeyS' : ''); drive({ x: t.truck.position.x, z: t.truck.position.z, v: t.truck }, 0, Math.max(4, t.truck.speed + (gap - 12) * 0.55)); };
  Object.assign(window.__ch2, {
    's04_road/start': ({ g, B, hold, mount }) => { const c = B.run()?.cars, v = c?.get(dust ? 'small' : 'van'); if (!v || g.player.vehicle || !/^Choose/.test(B.obj())) return hold(); mount(v, 'choose'); },
    's04_road/first': follow, 's04_road/second': follow, 's04_road/third': follow, 's04_road/gate': (t) => (press(t, /^Look/) ? undefined : false),
    's04_road/home': ({ g, B, tap, drive }) => { const t = trip(B), v = g.player.vehicle; if (!v) return false; const at = t.road.s(v.position), q = t.road.at(at - 130, -2), near = ['pick0', 'pick1'].map((k) => B.run().cars.get(k)).filter((c) => c && g.ui.marks.has(c.id)).map((c) => (v.position.x - c.position.x) * Math.sin(v.yaw) + (v.position.z - c.position.z) * Math.cos(v.yaw)); drive(q, 0, 17); if (near.some((d) => d > 5 && d < 19)) tap('KeyQ', 1.2); },
    's04_road/van': (t) => {
      const { g, B, hold, drive, out, walk } = t, T = trip(B), v = g.player.vehicle; if (!T?.van) return false; if (/^Open/.test(B.obj())) {
        if (v) return out(); if (press(t, /^Open/)) return; /* the door is on its right side: round it if he stands on the other */
        const w = T.van.v, p = g.player.position, dx = p.x - w.position.x, dz = p.z - w.position.z, left = dx * Math.cos(w.yaw) - dz * Math.sin(w.yaw), on = dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw), at = (k, f) => ({ x: w.position.x + Math.cos(w.yaw) * k + Math.sin(w.yaw) * f, y: p.y, z: w.position.z - Math.sin(w.yaw) * k + Math.cos(w.yaw) * f });
        return left > -1.6 ? walk(at(on > 3 || left < 0 ? -2.6 : 1, 3.6), 'round') : false;
      } if (!v) return false; const at = T.road.s(v.position), lead = T.road.s(T.van.v.position) - at; if (lead < 3) stop = false; else if (lead > 14) stop = true; if (!stop) return drive(lead > -30 && lead < 2 ? { ...T.road.at(at - 13, 3.2), v: T.van.v } : T.road.at(at - 60, -1.2), 0, 21); if (lead > 46) return drive(T.road.at(at - 90, -2), 0, 8); hold(v.speed > 0.6 ? 'KeyS' : '');
    },
  });
}
export const limit = 1700, half = 'gate';
/** Two wrong answers at the first post. */
export const lose = async (t) => { await t.open('qa&mission=s04_road&step=1'); await t.until('on the road', () => __bot.step() === 's04_road/first', 60); await t.ev(() => { window.__wrong = true; }); await t.autopilot(bots); await t.until('at the first post', () => /^Say where/.test(__bot.obj()), 330); };
export const why = /Two wrong answers/;
export const jobs = { 'dust-s04_road': async (t) => { let n = 0; const seen = new Set(); await t.mission('s04_road', limit, async (s) => { if (!n++) await t.autopilot(bots); await look(t, s, seen); }, '&way=dust'); const a = await t.ev(() => { __bot.auto.on = false; return { fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }; }); t.ok('played without help', !a.tele.length && !a.err, JSON.stringify(a)); t.ok('never lost on the way', !a.fails.length, JSON.stringify(a.fails)); } };
/** One picture of every moment that matters. */
const MOMENTS = {
  scene: "B.scene() && S === 'start'", choose: "/^Choose/.test(B.obj())", board: "/^Wait/.test(B.obj())", road: "S === 'first' && D.leg === 0 && far(300)", post: "/^Drive to post/.test(B.obj()) && D.gate && D.road.s(P) > D.gate.s - 45", ask: "/lives in/.test(panel)", drop: "/^Stop in/.test(B.obj()) && far(60)", dust: "D.truck && far(200)", through: "D.truck && Math.abs(D.road.s(P) - D.gate.s) < 9",
  third: "S === 'third' && far(300)", look: "S === 'gate' && B.scene()", brother: "S === 'gate' && /my brother/.test(B.sub())", chase: "S === 'home' && far(300)", nails: "S === 'home' && far(700)", grey: "S === 'van' && /^Stop the grey/.test(B.obj())", door: "/^Open the grey/.test(B.obj())", free: "S === 'van' && B.scene()", path: "/shepherds/.test(B.sub())", end: "/chose the valley/.test(B.sub())",
};
export const look = async (t, s, seen) => { if (!process.env.SHOTS) return; const now = await t.ev((M) => { const B = window.__bot, g = window.__game, P = g.player.position, D = B.run()?.data.trip, S = B.step().split('/')[1], panel = document.querySelector('.b-act:not([hidden])')?.innerText ?? '', L = (window.__from ??= { s: '', x: 0, z: 0 }); if (L.s !== S) Object.assign(L, { s: S, x: P.x, z: P.z }); const far = (m) => Math.hypot(P.x - L.x, P.z - L.z) > m; if (!D) return []; return Object.entries(M).filter(([, c]) => { try { return new Function('B', 'g', 'P', 'D', 'S', 'panel', 'far', 'return ' + c)(B, g, P, D, S, panel, far); } catch { return false; } }).map(([k]) => k); }, MOMENTS); for (const k of now) if (!seen.has(k)) { seen.add(k); await t.shot('road-' + k); } };
