// Runs in the game's page: two people follow the hero through Bamyan's bazaar. Used by followers.mjs; by hand: `await (await import('/tools/qa/followers_page.js')).setup(); F.start()` in the console of ?qa.
const { sin, cos, atan2, hypot, abs } = Math, D = (a, c) => hypot(a.x - c.x, a.z - c.z), turn = (a) => atan2(sin(a), cos(a));
/** The street from east to west, and the lane to the foot bridge. */
export const STREET = [[410, -250.5], [350, -243], [300, -237], [250, -231], [200, -227], [150, -222], [110, -219], [88, -216.5]], LANE = [[85.5, -222], [85, -236], [84, -247], [83, -260], [81.2, -272], [80.1, -282]];
/** From the foot bridge on, round two corners, to behind a house. */
export const AWAY = [[78, -300], [45, -288], [20, -277], [-8, -265], [-34, -254], [-50, -247.5], [-60, -248], [-62.5, -255], [-61.5, -267]];
/** Off the street into a lane with one mouth, and the lane itself. */
export const BLIND = [[200, -227.5], [200.2, -221.2], [200.9, -212.1], [199.5, -208.6], [182.7, -203.7], [166, -199.8]], DEAD = [[184, -204.2], [163.8, -199.3]];
export async function setup(fresh = '') {
  const g = window.__game, P = g.player, i = g.input, { Followers } = await import('/src/game/sangar/pieces/followers.ts' + fresh), S = await import('/src/game/sangar/pieces/sweep.ts'); window.F?.clear(); const sky = (window.__sky ??= g.sky.update.bind(g.sky)); let run = null;
  g.sky.update = (dt) => { if (dt && F.f) { const t = performance.now(); F.f.update(dt); F.sweep?.update(dt); F.ms.push(performance.now() - t); F.watch(dt); } else if (dt) F.sweep?.update(dt); run?.(dt); sky(dt); };
  const F = (window.F = { g, P, D, S, f: null, sweep: null, men: [], ev: [], ms: [], log: [],
    clear() { for (const k of ['KeyW', 'ShiftLeft', 'KeyC']) i.sim(k, false); F.f?.end(); F.sweep?.end(); for (const n of F.men) n.remove(); F.men = []; F.f = F.sweep = null; run = null; },
    man(id, model, look, x, z, yaw = 0) { const n = g.npcs.spawn({ id, model, look, x, z, y: g.world.floorAt(x, z), yaw, story: true }); F.men.push(n); return n; },
    /** The hero at point k of the street with 60 m of it behind him; the man in the brown coat and the woman in the grey scarf. */
    async start(k = 2, o = {}) {
      F.clear(); P.setControl(true); P.camera.release(); P.crouching = false; const at = STREET[k], to = STREET[k + 1], from = STREET[k - 1], yaw = atan2(to[0] - at[0], to[1] - at[1]); P.teleport(at[0], at[1], yaw); P.camera.yaw = yaw; P.camera.pitch = -0.1; await F.wait(3);
      const a = F.man('tail0', 'man_a', 4, from[0], from[1]), b = F.man('tail1', 'woman_a', 4, from[0], from[1]); F.ev = []; F.ms = []; F.log = []; const say = (n) => (t, x) => F.ev.push([n, t.n.id, +g.time.toFixed(1), x ? 1 : 0]);
      F.f = new Followers(g, [{ n: a, gap: 9, writes: true }, { n: b, gap: 15, clever: true }], [from, at], { onKnown: say('known'), onHunt: say('hunt'), onSeek: say('seek'), onFound: say('found'), onLost: say('lost'), onCaught: say('caught'), ...o }); F.was = null; F.jumps = 0; F.wall = 0; while (!a.rig || !b.rig) await F.wait(0.1); await F.wait(0.5); return F.f;
    },
    watch() { const l = F.f?.tails ?? []; F.was ??= new Map(); for (const t of l) { const p = t.n.position, w = F.was.get(t); if (w && hypot(p.x - w.x, p.z - w.z) > 0.6) F.jumps++; F.was.set(t, { x: p.x, z: p.z }); if (S.street(g).nav.solid(p.x, p.z, p.y)) F.wall++; } },
    info: () => F.f.tails.map((t) => ({ id: t.n.id, deed: t.deed, d: +D(t.n.position, P.position).toFixed(1), v: +t.n.speed.toFixed(1), away: t.away, looked: t.looked, shop: !!t.spot?.shop, there: t.there, writing: t.writing, blind: +t.blind.toFixed(1), /* 0: his nose points at the hero */ nose: +abs(turn(atan2(P.position.x - t.n.position.x, P.position.z - t.n.position.z) - t.n.yaw)).toFixed(1), at: [+t.n.position.x.toFixed(1), +t.n.position.z.toFixed(1)], stuck: +t.n.stuck.toFixed(1) })),
    /** the camera to a point, as the player's mouse would do it */
    look(q, secs = 0.5) { return F.wait(secs, () => { const w = atan2(q.x - P.position.x, q.z - P.position.z); P.camera.yaw += turn(w - P.camera.yaw) * 0.2; return false; }); },
    /** a picture from close by, `az` radians beside his nose; free() gives the camera back */
    close(n, d = 2.6, az = 0.5, h = 1.5, up = 1.2) { const p = n.position, a = n.yaw + az, f = [p.x + sin(a) * d, p.y + h, p.z + cos(a) * d]; void P.camera.cinematic([{ from: f, to: f, look: [p.x, p.y + up, p.z], fov: 38, dur: 1 }], { hold: true }); }, free: () => P.camera.release(),
    walk(l, how = 'walk', secs = 200, f) { let k = 0; i.sim('ShiftLeft', how === 'run'); return new Promise((ok) => { const t = g.time; run = (dt) => { const p = P.position; while (k < l.length && hypot(p.x - l[k][0], p.z - l[k][1]) < 1.3) k++; f?.(dt); if (k >= l.length || g.time - t > secs) { i.sim('KeyW', false); i.sim('ShiftLeft', false); run = null; ok({ done: k >= l.length, secs: +(g.time - t).toFixed(1) }); return; } const w = atan2(l[k][0] - p.x, l[k][1] - p.z); P.camera.yaw += turn(w - P.camera.yaw) * 0.12; i.sim('KeyW', true); }; }); },
    wait: (s, f) => new Promise((ok) => { const t = g.time; run = (dt) => { if (f?.(dt) || g.time - t > s) { run = null; ok(+(g.time - t).toFixed(2)); } }; }),
    cost() { const s = [...F.ms].sort((a, b) => a - b); return { mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(3), p99: +s[(s.length * 0.99) | 0].toFixed(2), max: +s.at(-1).toFixed(1) }; },
    crowd: () => ({ people: g.npcs.list.length, souls: S.street(g).ambient.souls.length, want: S.street(g).ambient.want }),
  }); return true;
}
