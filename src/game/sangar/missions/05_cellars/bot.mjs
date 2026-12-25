// How the robot plays What the Potatoes Cover, with real keys only. An entry that returns false leaves the moment to the autopilot, which walks to the marker.
export function bots() {
  window.__ch2 ??= {}; const label = (g) => String([g.interact.current?.label ?? ''].flat()[0]), at = (m) => (typeof m.pos === 'function' ? m.pos() : m.pos), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), key = (g, on, end) => { key.end = end; if (!!key.on !== on) { key.on = on; g.input.sim('KeyE', on); } }; /* while he digs nobody asks the robot, so the key watches itself */ setInterval(() => { if (key.on && key.end?.()) key(window.__game, false); }, 25);
  const press = ({ g, hold, tap }, re) => { if (!re.test(label(g))) return false; key(g, false); hold(); tap('KeyE', 0.8); return true; };
  /** Holds E while the sign is green and lets go before it ends. `__loud`: never lets go. */
  const dig = (t) => {
    const { g, B, hold, walk } = t, D = B.run()?.data, F = D?.face, E = D?.ears; if (press(t, /^(Bail|Push|Go up)/)) return; if (!F || !E || F.through || !/^Dig/.test(B.obj())) { key(g, false); return false; }
    const p = F.point(0.1, 0, F.front - 1.25), quiet = () => !window.__loud && (F.through || !E.safe || E.left < 0.95); if (flat(g.player.position, p) > 0.8 && !key.on) { key(g, false); return walk(p, 'dig', false, 0.3); } hold(); key(g, !quiet(), quiet);
  };
  /** The first of the two ways, or the second one with `__way`. */
  const choose = (t) => { if (press(t, /^Take this/)) return; const m = t.g.ui.marks.get('take' + (window.__way ?? 0)); if (!m) return t.hold(); t.walk(at(m), 'take', false, 0.4); };
  const sacks = (t) => { const { g, B, hold, walk } = t; if (press(t, /^(Go up|Put the sack|Load)/)) return; if (!/^Fill/.test(B.obj())) { key(g, false); return false; } const m = g.ui.marks.get('goal'); if (!m) { key(g, false); return hold(); } if (flat(at(m), g.player.position) > 1.5 && !key.on) return walk(at(m), 'sack', false, 1); hold(); const full = () => parseInt(document.querySelector('.m5-kg b')?.textContent ?? '99') > 43; key(g, !full() && !!label(g), full); };
  const fight = (t) => {
    const { g, B, hold, tap, walk } = t, P = g.player; if (press(t, /^(Put it out|Knock him)/)) return; const men = g.npcs.list.filter((n) => (n.id === 'one' || n.id === 'two') && !n.down); if (men.some((n) => n.hostile)) return false;
    if (!men.length) { const l = ['hawa0', 'hawa1'].map((k) => g.ui.marks.get(k)).filter(Boolean).map(at).sort((a, b) => flat(a, P.position) - flat(b, P.position))[0]; return l ? walk({ x: l.x, y: P.position.y, z: l.z }, 'lamp' + Math.round(l.x), false, 0.9) : hold(); }
    if (window.__fists) { const n = men[0]; return walk({ x: n.position.x + Math.sin(n.yaw), y: P.position.y, z: n.position.z + Math.cos(n.yaw) }, 'front', false, 0.3); }
    if (!P.crouching) { hold(); tap('KeyC', 1); return; } const n = men.sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position))[0]; if ((n.speed ?? 0) > 0.4) return hold(); walk({ x: n.position.x - Math.sin(n.yaw) * 0.95, y: P.position.y, z: n.position.z - Math.cos(n.yaw) * 0.95 }, 'man', false, 0.25);
  };
  Object.assign(window.__ch2, { 's05_cellars/knock': (t) => (press(t, /^Knock/) ? undefined : false), 's05_cellars/wall': dig, 's05_cellars/map': choose, 's05_cellars/first': dig, 's05_cellars/sacks': sacks, 's05_cellars/choose': choose, 's05_cellars/second': dig, 's05_cellars/fight': fight, 's05_cellars/market': dig, 's05_cellars/store': (t) => (press(t, /^Put the crate/) ? undefined : false) });
}
export const limit = 1500, half = 'second';
/** Digs on when the thunder is over. */
export const lose = async (t) => { await t.open('qa&mission=s05_cellars&step=3'); await t.until('in the tunnel', () => __bot.step() === 's05_cellars/first', 60); await t.ev(() => { window.__loud = true; }); await t.autopilot(bots); };
export const why = /three times/;
/** The other two cellars, and the men see him. */
export const jobs = { 'other-s05_cellars': async (t) => {
  let n = 0; await t.mission('s05_cellars', limit, async () => { if (!n++) { await t.ev(() => { window.__way = 1; window.__fists = true; }); await t.autopilot(bots); } });
  const a = await t.ev(() => { __bot.auto.on = false; return { fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }; }); t.ok('played without help', !a.tele.length && !a.err && !a.fails.length, JSON.stringify(a));
} };
