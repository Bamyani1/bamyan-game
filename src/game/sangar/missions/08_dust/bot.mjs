// How the robot plays Twenty-Three in the Dust, with real keys only. An entry that returns false leaves the moment to the autopilot, which walks to the marker.
export function bots() {
  window.__ch2 ??= {}; const d = (B) => B.run()?.data.dust, down = (g) => g.player.crouching, label = (g) => String(g.interact.current?.label ?? '');
  /** Sits down while the dust is thin; true while he sits. */
  const duck = ({ g, B, hold, tap }) => { const s = d(B)?.storm; if (!s) return false; const low = window.__stand ? false : s.dropping || s.thin; if (low !== down(g)) { hold(); tap('KeyC', 0.9); return true; } if (low) hold(); return low; };
  const press = ({ g, hold, tap }, re) => { if (!re.test(label(g))) return false; hold(); tap('KeyE', 0.8); return true; };
  const crossing = (t) => {
    const { g, B, hold, tap } = t, D = d(B), c = label(g), S = D.storm, truck = !!D.trucks?.near;
    if (/^Take|^Tie/.test(c)) return press(t, /./); if (/^Pull/.test(c)) { hold(); const danger = !window.__stand && (S.dropping || S.thin || truck); if (/once/.test(c) ? danger : !danger) tap('KeyE', 0.9); return; }
    if (duck(t)) return; /* before the road he waits until nobody comes */ if (truck && g.player.position.z > -589 && g.player.position.z < -578) return hold(); return false;
  };
  const shoot = ({ g, hold, T }) => {
    const P = g.player, l = g.npcs.list.filter((n) => n.foe && !n.down).map((n) => ({ n, l: n.position.distanceTo(P.position) })).sort((a, b) => a.l - b.l), m = l[0]; if (!m) { g.input.mouse.right = false; return hold(); } const p = m.n.position, dx = p.x - g.camera.position.x, dz = p.z - g.camera.position.z, dy = p.y + 1.15 - g.camera.position.y; P.camera.yaw = Math.atan2(dx, dz); P.camera.pitch = Math.atan2(dy, Math.hypot(dx, dz)); g.input.mouse.right = m.l < 26; hold(m.l > 14 ? 'KeyW' : ''); if (m.l < 20 && T() - (shoot.t ?? 0) > 1.5) { shoot.t = T(); g.input.mouse.leftHit = true; }
  };
  Object.assign(window.__ch2, {
    's08_dust/walk': (t) => (duck(t) ? undefined : false), 's08_dust/field': crossing, 's08_dust/road': crossing,
    's08_dust/bell': (t) => (press(t, /^Help/) ? undefined : down(t.g) ? void t.tap('KeyC', 0.9) : false),
    's08_dust/patrol': (t) => { if (/^Stop/.test(t.B.obj())) { if (down(t.g)) t.tap('KeyC', 0.9); return shoot(t); } t.hold(); if (!down(t.g)) t.tap('KeyC', 0.9); },
    's08_dust/climb': (t) => (press(t, /^Take/) || duck(t) ? undefined : false), 's08_dust/slope': (t) => { if (down(t.g)) return void t.tap('KeyC', 0.9); return /^Get everybody/.test(t.B.obj()) && !t.B.goal() ? t.hold() : false; },
  });
}
export const limit = 1500, half = 'bell';
/** He stays on his feet while the dust is thin. */
export const lose = async (t) => { await t.open('qa&mission=s08_dust&step=2'); await t.until('at the pole', () => __bot.step() === 's08_dust/field', 60); await t.ev(() => { window.__stand = true; }); await t.autopilot(bots); };
export const why = /somebody was standing/;
/** One picture of every moment that matters. */
const MOMENTS = {
  scene: "B.scene() && S === 'school'", walk: "S === 'walk' && far(30)", drop: "S === 'walk' && D.storm.dropping", down: "S === 'walk' && D.storm.air < 0.2", carry: "S === 'field' && far(25) && !D.lead.line.length", group: "S === 'field' && D.lead.line.some((s) => s.s > 55)", crowd: "S === 'field' && /^(8|16) of/.test(sub)", truck: "S === 'road' && D.trucks?.car && D.trucks.far > 0 && D.trucks.far < 40",
  bell: "S === 'bell' && far(20)", habib: "S === 'bell' && /^Bring him/.test(B.obj())", patrol: "S === 'patrol' && g.npcs.list.some((n) => n.foe && n.position.distanceTo(P) < 9)", fight: "S === 'patrol' && /^Stop/.test(B.obj()) && g.input.mouse.right", climb: "S === 'climb' && far(60)", slope: "S === 'slope' && far(70)", door: "S === 'slope' && /of 23 are safe/.test(B.obj()) && D.lead.line.length < 14", out: "S === 'slope' && B.scene()", cave: "S === 'cave' && B.scene() && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1", wire: "S === 'cave' && /wire/.test(B.sub())",
};
export const look = async (t, s, seen) => { if (!process.env.SHOTS) return; const now = await t.ev((M) => { const B = window.__bot, g = window.__game, P = g.player.position, r = B.run(), D = r?.data.dust, S = B.step().split('/')[1], sub = document.querySelector('.b-obj small, .b-obj p, .b-obj div:last-child')?.textContent ?? '', L = (window.__from ??= { s: '', x: 0, z: 0 }); if (L.s !== S) { L.s = S; L.x = P.x; L.z = P.z; } const far = (m) => Math.hypot(P.x - L.x, P.z - L.z) > m; if (!D) return []; return Object.entries(M).filter(([, c]) => { try { return new Function('B', 'g', 'P', 'D', 'S', 'sub', 'far', 'return ' + c)(B, g, P, D, S, sub, far); } catch { return false; } }).map(([k]) => k); }, MOMENTS); for (const k of now) if (!seen.has(k)) { seen.add(k); await t.shot('dust-' + k); } };
