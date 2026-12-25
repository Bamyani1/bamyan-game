// Runs in the game's page: a robot at the telephones of the trial in pieces/van_trial.ts. Used by van_game.mjs; by hand: `await (await import('/tools/qa/van_page.js')).setup()` in the console of ?qa.
const { sin, cos, atan2, hypot, abs } = Math, turn = (a) => atan2(sin(a), cos(a)), flat = (a, b) => hypot(a.x - b.x, a.z - b.z);
export async function setup() {
  const g = window.__game, P = g.player, sky = (window.__sky ??= g.sky.update.bind(g.sky)); let run = null; const V = (window.V = { g, P, seen: new Set(), ev: [], still: 0, off: 0, step: 0, top: 0 });
  Object.defineProperties(V, { d: { get: () => g.missions.run?.data.van }, van: { get: () => V.d?.van }, calls: { get: () => V.d?.calls } });
  g.sky.update = (dt) => { if (dt && V.van) V.watch(dt); if (dt) run?.(dt); sky(dt); };
  /* what must never happen: it stands still for no reason, leaves the lanes, or jumps */ V.watch = (dt) => {
    const v = V.van, c = v.car, p = c.position; if (V.last && V.last.v === v) { const d = flat(p, V.last); if (d > 0.8) V.step++; } V.last = { v, x: p.x, z: p.z }; V.top = Math.max(V.top, abs(c.speed)); const L = v.lanes; let gap = 1e9; L.list.forEach((_, k) => (gap = Math.min(gap, L.gap(k, p.x, p.z)))); if (gap > V.off) { V.off = gap; V.where = [+p.x.toFixed(1), +p.z.toFixed(1), +c.speed.toFixed(1)]; } V.seen.add(v.leg.k); const free = v.on && !v.sentTo && !v.ear.wire; V.now = free && abs(c.speed) < 0.3 ? (V.now ?? 0) + dt : 0; V.still = Math.max(V.still, V.now);
  };
  V.wait = (s, f) => new Promise((ok) => { const t = g.time; run = (dt) => { if (f?.(dt) || g.time - t > s) { run = null; ok(+(g.time - t).toFixed(2)); } }; });
  V.start = async () => { const { tryVan } = await import('/src/game/sangar/pieces/van_trial.ts'); const old = V.d; void tryVan(g); while (!V.calls || V.d === old || g.ui.blocking || g.ui.titled) await V.wait(0.2); Object.assign(V, { seen: new Set(), still: 0, now: 0, off: 0, step: 0, top: 0, ev: [] }); };
  V.info = () => { const v = V.van, e = v.ear, c = v.car; return { at: [+c.position.x.toFixed(1), +c.position.z.toFixed(1)], v: +c.speed.toFixed(1), far: +V.van.far(P.position).toFixed(1), lock: +e.lock.toFixed(2), state: e.state, wire: e.wire?.id, towns: V.calls.n, cuts: V.calls.cuts, call: V.calls.state, needle: +turn(e.yaw - atan2(P.position.x - c.position.x, P.position.z - c.position.z)).toFixed(2) }; };
  /** sets the van down in its lane near a point */ V.put = (x, z) => { const v = V.van, l = v.lanes.near(x, z), p = v.lanes.points(l); v.leg = l; const k = p.reduce((b, q, i) => (hypot(q[0] - x, q[1] - z) < hypot(p[b][0] - x, p[b][1] - z) ? i : b), 0), n = p[k + 1] ?? p[k], q = p[k + 1] ? p[k] : p[k - 1]; const y = atan2(n[0] - q[0], n[1] - q[1]); v.car.setAi(null); v.car.place(p[k][0], p[k][1], y); v.choose(); v.drive(); V.last = null; };
  /** the camera to a point */ V.look = (q, secs = 0.6, pitch = 0) => V.wait(secs, () => { P.camera.yaw += turn(atan2(q.x - P.position.x, q.z - P.position.z) - P.camera.yaw) * 0.25; P.camera.pitch = pitch; });
  V.close = (p, yaw, d = 5, h = 2.2, up = 1.6, fov = 45) => { const f = [p.x + sin(yaw) * d, p.y + h, p.z + cos(yaw) * d]; void P.camera.cinematic([{ from: f, to: f, look: [p.x, p.y + up, p.z], fov, dur: 1 }], { hold: true }); }; V.free = () => P.camera.release();
  return true;
}
