import { jobs as river } from './bot_river.mjs';
import { jobs as rude } from './bot_rude.mjs';
import { rifle } from './bot_rifle.mjs';
import { trucks } from './bot_trucks.mjs';
import { same } from './bot_same.mjs';
import { jobs as lost } from './bot_lost.mjs';
import { voices } from './bot_voices.mjs';
/** The robot of the first night: gives the bread, runs home to river, lies low when headlights come, sends the wolf, frees the old man, creeps up at the gate, and lets Latif out. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), night = (B) => B.run()?.data?.s01;
  const low = ({ g, tap }, on) => { if (g.player.crouching !== on) tap('KeyC', 0.7); };
  /* the mark stands at the end of a way: he goes from point to point, as the map shows it */ const next = (B, g) => { const q = B.goal(), r = B.run(), W = r?.data?.way, p = g.player.position; if (!q || !W || flat(W.at(-1), q) > 1) return q; const L = r.data.led?.of === W ? r.data.led : (r.data.led = { of: W, i: W.reduce((b, w, i) => (flat(w, p) < flat(W[b], p) ? i : b), 0) }); while (L.i < W.length - 1 && flat(W[L.i], p) < 4) L.i++; return { x: W[L.i].x, y: g.world.floorAt(W[L.i].x, W[L.i].z), z: W[L.i].z }; };
  const label = (g) => g.interact.current?.label ?? '';
  Object.assign((window.__ch2 ??= {}), {
    's01_night/wake': (t) => { const q = /radio/.test(t.B.obj()) ? null : next(t.B, t.g); if (/^Give/.test(label(t.g))) { t.hold(); t.tap('KeyE', 1); return; } if (!q || flat(q, t.g.player.position) < 1.8) return t.hold(); t.walk(q, 'wake' + Math.round(q.x)); },
    's01_night/road': (t) => {
      const { g, B, hold, walk } = t, n = night(B), p = g.player.position, q = next(B, g); if (!q || !n) return hold(); if (n.eyes.hot > 0 || (/Hide behind|Stay behind|He has seen/.test(B.obj()) && flat(q, p) < 2)) { low(t, true); return hold(); } low(t, false); walk(q, 'road' + Math.round(q.x));
    },
    's01_night/river': (t) => {
      const { g, B, hold, walk, tap } = t, n = night(B), q = B.goal(); if (!q || !n) return hold(); if (/^Send/.test(label(g))) { hold(); low(t, true); tap('KeyE', 1); return; } if (!n.barked) { hold(); return low(t, true); } low(t, false); walk(q, 'river');
    },
    's01_night/bazaar': (t) => { const { g, B, hold, walk, tap } = t, q = next(B, g); const w = B.run().data; if (/^Hold to lift/.test(label(g)) || (w.lifts && /Lift the beam/.test(B.obj()))) { w.lifts = true; return hold('KeyE'); } if (/^(Help|Take)/.test(label(g))) { hold(); if (tap('KeyE', 0.8)) w.hand = g.time + 2.2; return; } if (g.time < (w.hand ?? 0)) return hold(); /* a step breaks the reach off */ if (!q) return hold(); low(t, false); walk(q, 'bazaar' + Math.round(q.x)); },
    /* he hides until a man turns his back, creeps up to him, sends Gorgak at the last one, and shoots only when they have found him */
    's01_night/patrol': (t) => {
      const { g, B, hold, walk, tap } = t, S = B.run().data.patrol, P = g.player, p = P.position, c = P.camera, M = g.input.mouse, care = B.run().data.s01.mend, r = B.run().data.rifle; if (!S) return hold();
      const W = (S.bot ??= {}), men = S.alive.slice().sort((a, b) => flat(a.pos, p) - flat(b.pos, p)), m = men[0]; M.right = false;
      /* how often Gorgak went, and before the last bullet */ const dog = night(B).dog, bare = !r?.out || r.shots >= 3; if (dog.deed !== W.deed) { W.deed = dog.deed; if (dog.deed === 'seize') { W.went = (W.went ?? 0) + 1; if (bare) W.late = (W.late ?? 0) + 1; } }
      if (/^Pick up the list/.test(label(g))) { hold(); tap('KeyE', 0.8); return; }
      if (!m || /Pick up/.test(B.obj())) { low(t, false); const q = next(B, g); return q ? walk(q, 'patrol', true, 1) : hold(); }
      const e = g.camera.position, clear = (k) => { const v = k.s.chest(e.clone()).sub(e), n = v.length(); return !g.physics.raycast(e, v.divideScalar(n), n - 0.5, 1); }, look = (k) => { const v = k.s.chest(e.clone()).sub(e); c.yaw = Math.atan2(v.x, v.z); c.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); };
      /* 1: straight before him, -1: behind his back */ const faces = (k, q = p) => { const d = flat(k.pos, q) || 1; return (Math.sin(k.n.yaw) * (q.x - k.pos.x) + Math.cos(k.n.yaw) * (q.z - k.pos.z)) / d; };
      if (/^Knock/.test(label(g))) { hold(); tap('KeyE', 0.6); return; }
      if (care?.count && (P.health < 60 || care.k) && !men.some((k) => k.sees)) { low(t, true); return hold('KeyH'); }
      if (S.angry) {
        W.calm = g.time;
        /* he boxes as in the lane: guards against about every second kick, and mixes heavy blows in */ if (!W.sees) { W.sees = true; g.on('npc:swing', () => { if (Math.random() < 0.5) W.guard = g.time + 0.45; }); }
        if (flat(m.pos, p) < 2.2) { low(t, false); look(m); if (g.time < (W.guard ?? 0)) return hold('KeyQ'); hold(flat(m.pos, p) > 1.35 ? 'KeyW' : ''); if (!W.hit || g.time - W.hit > 0.42) { W.hit = g.time; if (Math.random() < 0.4) M.rightHit = true; else M.leftHit = true; } return; }
        /* no bullet left and one man alone close by: at him, before he shoots again */ if (!(r?.out && r.shots < 3) && flat(m.pos, p) < 8 && !men.some((k) => k !== m && flat(k.pos, p) < 16 && clear(k))) { low(t, false); return walk({ x: m.pos.x, y: m.pos.y, z: m.pos.z }, 'at' + m.id + Math.round(g.time), true, 0.6); }
        const seen = men.find((k) => clear(k)); if (/^Send/.test(label(g))) { tap('KeyE', 0.7); return hold(); }
        /* the goal says it: the rifle is empty, so Gorgak at one he sees */ if (seen && bare && dog.deed === 'heel' && !dog.gone && (W.late ?? 0) < 1 && flat(seen.pos, p) < 23) { hold(); return look(seen); }
        if (seen && r?.out && r.shots < 3) { hold(); look(seen); M.right = true; W.aim ||= g.time; if (r.ready && r.guns?.k > 0.95 && g.time - W.aim > 1.1) { M.leftHit = true; W.aim = 0; } return; }
        /* behind the next cart, on the side they are not on */ const S0 = W.hide && g.time - W.hideT < 4 ? W.hide : ((W.hideT = g.time), (W.hide = [[-115.5, -162.5], [-108, -168.5], [-103.5, -162], [-98.5, -174], [-91.5, -178.5], [-88.5, -168.2], [-82, -175], [-80, -184], [-72, -181]].map(([x, z]) => { const l = Math.hypot(x - m.pos.x, z - m.pos.z) || 1; return { x: x + ((x - m.pos.x) / l) * 1.3, y: p.y, z: z + ((z - m.pos.z) / l) * 1.3 }; }).filter((q) => flat(q, m.pos) > 7).sort((a, b) => flat(a, p) - flat(b, p))[0])); if (S0 && flat(S0, p) > 0.8) { low(t, false); return walk(S0, 'hide' + Math.round(S0.x), true, 0.5); } low(t, true); return hold();
      }
      low(t, true); if (men[0].s.resting) return hold();
      const free = (k) => men.every((q) => q === k || flat(q.pos, p) > 19 || faces(q) < 0.1), prey = men.filter((k) => faces(k) < -0.1 && flat(k.pos, p) < 26 && free(k))[0] ?? /* he can't wait for ever */ (g.time - (W.calm ??= g.time) > 60 ? men[0] : null); if (prey && g.time - W.calm < 60) W.calm = g.time;
      /* Gorgak takes one who stands apart, before anybody has seen them */ const lone = men.filter((k) => flat(k.pos, p) < 22 && clear(k) && !men.some((q) => q !== k && flat(q.pos, k.pos) < 9))[0]; if (lone && !W.sent) { hold(); look(lone); if (/^Send/.test(label(g)) && tap('KeyE', 0.7)) W.sent = true; return; }
      if (men.length === 1 && flat(m.pos, p) < 20 && clear(m)) { look(m); if (/^Send/.test(label(g))) { tap('KeyE', 0.7); return hold(); } }
      if (!prey) return hold(); const y = prey.n.yaw; walk({ x: prey.pos.x - Math.sin(y) * 0.9, y: prey.pos.y, z: prey.pos.z - Math.cos(y) * 0.9 }, 'prey' + prey.id, false, 0.4);
    },
    /* window.__lane: how he goes about it. Without it the lamp first, then a man each with the bullets left and his fists; 'fists' shoots into the sky; 'round' goes behind the guest house and never shoots */
    's01_night/gate': (t) => {
      const { g, B, T, hold, walk, tap } = t, L = B.run().data.lane, how = window.__lane ?? 'lamp', M = g.input.mouse, P = g.player, p = P.position, c = P.camera; if (!L) return hold();
      const W = (L.bot ??= { t: g.time, way: 0, hit: 0, shot: 0, ways: [[-65, -182.5], [-72, -174.5], [-69, -166.5], [-64.5, -158.5], [-56.5, -157], [-52, -159]] }), men = L.men.filter((k) => !k.down).sort((a, b) => flat(a.pos, p) - flat(b.pos, p)), r = B.run().data.rifle, m = men[0]; if (!m) return hold();
      if (!W.sees) { W.sees = true; g.on('npc:swing', () => { if (Math.random() < 0.5) W.guard = g.time + 0.45; }); }
      if (how === 'round' && window.__rash && W.way === 4) { W.wait ??= g.time + Math.random() * 11; if (g.time < W.wait) return hold(); }
      const aware = L.squad.angry, left = r?.out ? 3 - r.shots : 0, d = flat(m.pos, p), shoot = (x, y, z, wait) => { const e = g.camera.position, dx = x - e.x, dy = y - e.y, dz = z - e.z, n = Math.hypot(dx, dz); if (!W.aim || g.time - W.last > 0.5) { W.aim = g.time; W.slow = 1 + Math.random() * 0.9; W.off = [0, 0].map(() => (Math.random() + Math.random() + Math.random() - 1.5) * 0.014); /* a hand that shakes: 0.4° */ } W.last = g.time; hold(); c.yaw = Math.atan2(dx, dz) + W.off[0]; c.pitch = Math.atan2(dy, n) + W.off[1]; M.right = true; if (r.ready && r.guns?.k > 0.95 && g.time - W.aim > wait * W.slow) { M.leftHit = true; W.aim = 0; W.shot++; } };
      /* he binds himself when nobody is near him */ const care = B.run().data.s01.mend; if (care?.count && (P.health < 60 || care.k) && (!aware || d > 5) && !men.some((k) => k.n.caught)) { M.right = false; return hold('KeyH'); }
      if (/^Knock/.test(label(g)) && how !== 'bullets') { hold(); M.right = false; tap('KeyE', 0.6); return; }
      if (how === 'fists' && left > 0) return shoot(p.x + Math.sin(-0.4) * 20, p.y + 30, p.z + Math.cos(-0.4) * 20, 0.3);
      if (how !== 'round' && how !== 'fists' && left > 0 && !L.lamp.cut) { low(t, true); if (how === 'lamp' && !aware && g.time - W.t < (window.__lane ? 9 : 27)) return hold(); /* he hears them out */ return shoot(L.lamp.lens.x, L.lamp.lens.y, L.lamp.lens.z, 1.4); }
      if (left > 0 && how !== 'round' && (aware || how === 'bullets') && d > 2.2 && d < 26) { const q = m.s.chest(g.camera.position.clone()), e = g.camera.position, v = q.clone().sub(e), n = v.length(), wall = g.physics.raycast(e, v.divideScalar(n), n - 0.5, 1); if (!wall) { low(t, false); return shoot(q.x, q.y, q.z, 1); } }
      M.right = false;
      /* the hint on the screen says it: Gorgak takes one of them */ if (aware && how !== 'fists') { if (/^Send/.test(label(g))) { tap('KeyE', 0.7); return hold(); } if (d > 7) c.yaw = Math.atan2(m.pos.x - p.x, m.pos.z - p.z); }
      if (aware) { low(t, false); if (d > 7) return hold(); c.yaw = Math.atan2(m.pos.x - p.x, m.pos.z - p.z); const slow = window.__clumsy; if (g.time < (W.guard ?? 0) && slow !== 1) return hold('KeyQ'); /* he sees about every second kick coming */ hold(d > 1.35 ? 'KeyW' : ''); if (d < 1.9 && T() - W.hit > (slow === 1 ? 0.95 : slow === 2 ? 0.65 : 0.42)) { W.hit = T(); if (Math.random() < 0.3) M.rightHit = true; else M.leftHit = true; } return; }
      /* first the one who walks there: he waits beside the opening until that man turns his back */ const w0 = L.men[2]; if (how === 'round' && !w0.down) { const d0 = flat(w0.pos, p), f0 = ((p.x - w0.pos.x) * Math.sin(w0.n.yaw) + (p.z - w0.pos.z) * Math.cos(w0.n.yaw)) / (d0 || 1), y0 = w0.n.yaw; low(t, true); if (!W.way) { if (Math.hypot(p.x + 65, p.z + 182.5) < 1.2) W.way = 1; else return walk({ x: -65, y: p.y, z: -182.5 }, 'opening', false, 0.5); } if (f0 > -0.05 && d0 > 1.6) return hold(); return walk({ x: w0.pos.x - Math.sin(y0) * 0.9, y: w0.pos.y, z: w0.pos.z - Math.cos(y0) * 0.9 }, 'first', false, 0.4); }
      if (how === 'round' && W.way < W.ways.length) { const [x, z] = W.ways[W.way], far = Math.hypot(x - p.x, z - p.z); if (far < 1.2) W.way++; low(t, W.way > 2); walk({ x, y: p.y, z }, 'round' + W.way, W.way < 3, 0.5); return; }
      /* only while the man at the corner turns his back */ const c0 = L.men[0]; if (how === 'round' && !window.__rash && !W.gone && !c0.down) { if (c0.i !== 0 || c0.rest < 5.5) { low(t, true); return hold(); } W.gone = true; }
      low(t, true); const y = m.n.yaw; walk({ x: m.pos.x - Math.sin(y) * 0.9, y: m.pos.y, z: m.pos.z - Math.cos(y) * 0.9 }, 'man', false, 0.4);
    },
    's01_night/taken': (t) => { const { g, B, hold, walk } = t, q = B.goal(); const p = g.player.position, c = g.player.camera, front = { x: -41.2, y: p.y, z: -156.6 }; if (!q) return hold(); low(t, false); /* round the corner of the blue shed first */ if (p.z < -172 && p.x < -51.5) return walk({ x: -50, y: p.y, z: -179 }, 'corner', false, 1); if (flat(front, p) > 1.2) return walk(front, 'taken', false, 1); hold(); c.yaw = Math.atan2(q.x - p.x, q.z - p.z); },
    's01_night/store': (t) => { const { g, B, hold, walk, tap } = t, q = B.goal(), w = B.run().data; if (g.time < (w.hand ?? 0)) return hold(); if (w.low) tap('KeyC', 2); if (/^(Pick up the key|Open the door)/.test(label(g))) { hold(); if (tap('KeyE', 0.8)) w.hand = g.time + 2.4; return; } if (!q) return hold(); walk(q, 'store' + Math.round(q.x * 3), false, 1); },
    's01_night/fire': (t) => { const { g, B, hold, walk } = t, q = B.goal(); if (!q) return hold(); low(t, false); walk(q, 'fire' + Math.round(q.x), false, 1.4); },
  });
}
export const limit = 600, /* it is meant to be hard: a careful player may lose this often on his way */ losses = 3, half = 'bazaar', why = /doctor|help|Arman/;
/** Stands in the biggest fire until it is too much. */
export const lose = async (t) => { await t.open('qa&mission=s01_night&step=3'); await t.until('in the bazaar', () => __bot.step() === 's01_night/bazaar' && !__bot.scene(), 90); await t.ev(() => { const f = __bot.run().data.s01.fires.list[1].at; setInterval(() => { if (__game.player.state === 'foot') __game.player.teleport(f.x, f.z); }, 300); }); };
/** As he plays it: no test address, New game from the title, beaten once in every step, then on into the second mission without a card. */
/** The lane alone, TRIES times (3 without it) in one way: how often he wins, how long it takes and what health is left. */
const lane = (how, least = 0.3, n = 3, lost = +process.env.LOST || 0, most = 1, clumsy = +process.env.CLUMSY || 0) => async (t) => {
  const N = +process.env.TRIES || n, got = []; await t.open('qa&mission=s01_night&step=5'); await t.ev((h) => { window.__lane = h; }, how); if (clumsy) await t.ev((k) => { window.__clumsy = k; }, clumsy); /* 1: he hits half as fast and never guards; 2: in between, and guards against half of the kicks */ if (process.env.RASH) await t.ev(() => { window.__rash = true; }); /* he doesn't wait until the man turns his back */ await t.autopilot(bots);
  for (let i = 0; i < N; i++) {
    if (i || lost) await t.ev((lost) => { __bot.auto.tele.length = 0; const M = __game.missions; if (!lost) return M.start('s01_night', 5); M.lost = { id: 's01_night', step: 5, n: lost }; M.go(M.run.mission, 5, {}, true); }, lost); /* 2: he has lost here twice already */
    if (!(await t.until('in the lane', () => __bot.step() === 's01_night/gate' && !__bot.scene() && __bot.run().data.lane && !__bot.run().data.lane.men[0].s.resting, 90))) break; const at = await t.ev(() => { const r = (window.__try = __bot.run()); r.seen = null; if (!window.__tl) { window.__tl = []; const g = __game, near = (e) => window.__tl.push([+(g.time).toFixed(1), ...e]); g.on('fight:blow', (e) => near(['blow', e.by === g.player ? 'he' : e.by.id, e.kind, e.got, Math.round(g.player.health), +e.at.distanceTo(g.player.position).toFixed(1)])); g.on('combat:hurt', (e) => near(['hurt', e.who.id, e.by?.id ?? '', e.zone, Math.round(g.player.health)])); } window.__tl.length = 0; return __game.time; });
    if (how === 'lamp') await t.ev(() => __game.player.teleport(-58.5, -184.9)); /* where he comes round the corner on his own feet */
    const end = await t.until('it ends', () => { const g = __game, r = window.__try, L = r.data.lane; if (L?.squad.angry) r.seen ??= g.time; return (r.over || __bot.run() !== r || !/gate/.test(__bot.step())) && { won: !r.over && __bot.run() === r, at: g.time, seen: r.seen, health: Math.round(g.player.health), shots: r.data.rifle?.shots, bot: r.data.lane?.bot?.shot, lamp: L?.lamp.cut, tele: __bot.auto.tele.length }; }, +process.env.WAIT || 150);
    const o = { ...(end ?? { won: false, late: true }), secs: end && Math.round(end.at - at), seen: end?.seen && Math.round(end.seen - at) }; delete o.at; got.push(o); t.log(how, i + 1, JSON.stringify(o)); if (process.env.TRACE) t.log('  ' + (await t.ev(() => window.__tl.map((e) => e.join(' ')))).join(' | ')); if (!end) t.log('  stands at', JSON.stringify(await t.ev(() => ({ p: __game.player.position.toArray(), angry: window.__try.data.lane.squad.angry, lamp: window.__try.data.lane.lamp.cut, rifle: (({ out, ready, shots }) => ({ out, ready, shots }))(window.__try.data.rifle ?? {}), men: window.__try.data.lane.men.map((k) => [k.down, k.mind, k.sees, k.head?.doing, k.head?.role, k.head?.nerve, k.head?.squad.phase, ...k.pos.toArray().map((x) => +x.toFixed(1))]) }))));
  }
  const won = got.filter((o) => o.won), mid = (k) => won.map((o) => o[k]).sort((a, b) => a - b)[won.length >> 1]; t.ok(`${how}: won ${won.length} of ${N}`, won.length >= N * least && won.length <= N * most, `middle ${mid('secs')} s, health ${mid('health')}`); t.ok('on his own feet', !got.some((o) => o.tele));
};
/** The street with the four riflemen, by somebody who hides and creeps, TRIES times: at the first go, or after he has lost there `lost` times. */
const street = (lost, least) => async (t) => {
  const N = +process.env.TRIES || 6, got = []; await t.open('qa&mission=s01_night&step=4'); await t.autopilot(bots); /* who hit whom, from where, and what he was doing: it says why a try was lost */ await t.ev(() => { const g = __game; window.__hits = []; const put = (q) => window.__hits.push(Math.round(g.time - window.__from) + ' ' + q), m = (a, b) => Math.round(a.position.distanceTo(b.position)) + ' m';
    g.on('combat:hurt', ({ who, by, zone }) => put(who.id === 'player' ? `he ${by ? m(by, g.player) : ''} ${zone} ${Math.round(g.player.health)} ${g.input.mouse.right ? 'aims' : g.player.crouching ? 'low' : 'runs'}` : `${who.id} by ${by?.id ?? 'wolf'} ${zone}${who.alive ? '' : ' down'}`)); g.on('combat:shot', ({ by }) => by?.id === 'player' && put('shoots')); });
  for (let i = 0; i < N; i++) {
    if (i || lost) await t.ev((n) => { const M = __game.missions; if (!n) return M.start('s01_night', 4); M.lost = { id: 's01_night', step: 4, n }; M.go(M.run.mission, 4, {}, true); }, lost); if (!(await t.until('in the street', () => __bot.step() === 's01_night/patrol' && !__bot.scene() && __bot.run() !== window.__try, 90))) break; await t.ev(() => { window.__try = __bot.run(); window.__from = __game.time; window.__found = 0; });
    const o = await t.until('it ends', () => { const g = __game, r = window.__try, S = r.data.patrol; if (S?.angry) window.__found ||= Math.round(g.time - window.__from); return (r.over || __bot.run() !== r || !/patrol/.test(__bot.step())) && { won: !r.over && __bot.run() === r, secs: Math.round(g.time - window.__from), found: window.__found, health: Math.round(g.player.health), left: S?.alive.length, shots: r.data.rifle?.shots, went: S?.bot?.went ?? 0, late: S?.bot?.late ?? 0, tele: __bot.auto.tele.length }; }, 150);
    if (o) o.hits = await t.ev(() => window.__hits.splice(0)); got.push(o || { late: await t.ev(() => ({ at: __game.player.position.toArray().map(Math.round), men: __bot.run()?.data.patrol?.alive.map((k) => [...k.pos.toArray().map(Math.round), k.mind]) })) }); t.log('patrol', i + 1, JSON.stringify(got.at(-1)));
  }
  const won = got.filter((o) => o.won).length; t.ok(`with a plan: won ${won} of ${N}`, won >= N * least, got.map((o) => (o.won ? `${o.secs} s, health ${o.health}` : 'lost')).join(' | '));
};
const sky = (ms, at, N = +process.env.TRIES || 4) => async (t) => {
  await t.open('qa&mission=s01_night' + (at ? `&step=${at}` : '')); await t.autopilot(bots);
  await t.ev((ms) => {
    const g = __game, v = g.player.position.clone(), was = new Map(), hit = new Map(), S = (window.__sky = { odd: [], hits: 0, down: 0, men: 0, most: 0 }); window.__ms = ms;
    g.on('combat:hurt', ({ who, struck, by, zone }) => { S.hits++; S.down += struck === 'down'; if (who.person && !hit.has(who.person)) S.men++; if (who.person) hit.set(who.person, { t: g.time, zone, struck, by: by?.id ?? 'wolf', dist: Math.round(who.position.distanceTo(g.player.position)) }); });
    const look = () => { requestAnimationFrame(look); if (g.paused) return; for (const n of g.npcs.list) { const r = n.rig; if (!r || n.position.distanceToSquared(g.player.position) > 4900) { was.delete(n); continue; } const ys = ['Pelvis', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'].map((b) => r.bone(b, v).y), h = hit.get(n);
      /* how far his hips are above the lowest they were in the last half second, and any part of him above where he stood when he was hit */ let w = was.get(n); if (!w) was.set(n, (w = { l: [], told: 0, y: 0 })); w.l.push([g.time, ys[0]]); while (w.l[0][0] < g.time - 0.5) w.l.shift(); const up = ys[0] - Math.min(...w.l.map((q) => q[1])); if (!h) { w.y = n.position.y; continue; } const top = Math.max(...ys) - w.y; if (h && g.time - h.t < 3) S.most = Math.max(S.most, top);
      if ((up > 1.1 || top > 2.6 || !(top === top)) && g.time - w.told > 5) { w.told = g.time; S.odd.push({ id: n.id, step: __bot.step(), up: +up.toFixed(2), top: +top.toFixed(2), ys: ys.map((y) => +(y - w.y).toFixed(2)), root: +(r.root.position.y - w.y).toFixed(2), at: n.position.toArray().map((x) => +x.toFixed(1)), down: n.down, limp: n.limp?.constructor?.name, stage: n.limp?.fall?.stage, ft: +(n.limp?.fall?.t ?? 0).toFixed(3), acts: r.over.map((o) => o.c?.name), ride: !!n.ride, hit: h, since: +(g.time - h.t).toFixed(2), ms: +(1000 * (g.time - (S.now ?? 0))).toFixed(1) }); } } S.now = g.time; }; requestAnimationFrame(look);
  }, ms);
  for (let i = 0; i < N; i++) { await t.ev(() => { window.__try = __bot.run(); window.__at = __bot.step(); }); await t.until('it ends', (all) => { const r = __bot.run(); return window.__try?.over || r !== window.__try || (!all && __bot.step() !== window.__at && !__bot.scene()); }, at ? 200 : 900, !at); t.log('sky', i + 1, JSON.stringify(await t.ev(() => ({ ...__sky, now: undefined, odd: __sky.odd.slice(0, 12), most: +__sky.most.toFixed(2) })))); if (i + 1 < N) { await t.ev((at) => __game.missions.start('s01_night', at), at); await t.nap(1); } }
  const S = await t.ev(() => ({ n: __sky.odd.length, men: __sky.men })); t.ok(`${S.men} men hit, none went up`, S.men > 0 && !S.n, `${S.n} did`);
};
export const jobs = {
  ...river,
  ...rude, ...lost, ...rifle(bots), ...trucks(bots), ...same(bots),
  ...voices(bots),
  'round-s01_night': lane('round', 0.12, 8), /* hard on purpose: many rounds, or chance decides */ 'fists-s01_night': lane('fists', 0.1, 10, 0, 0.8), /* at once with the rifle, the loud way */ 'bullets-s01_night': lane('bullets', 0.05, 16, 0, 0.75), 'lamp-s01_night': lane('lamp', 0.12, 16), 'again-lamp-s01_night': lane('lamp', 0.7, 6, 1), /* somebody new to it, who never guards and hits half as fast */ 'clumsy-lamp-s01_night': lane('lamp', 0, 12, 0, 1, 1), 'again-clumsy-lamp-s01_night': lane('lamp', 0.2, 12, 1, 1, 1),
  /* nobody who is hit goes up: every man near him, picture by picture, at other lengths of a picture than the 1/60 s of the other tests */ 'sky-s01_night': sky([6.944], 4), 'sky-halts-s01_night': sky([6.944, 6.944, 20.833], 4), 'sky-gate-s01_night': sky([6.944], 5), 'sky-gate-halts-s01_night': sky([6.944, 6.944, 20.833], 5), 'sky-all-s01_night': sky([6.944, 6.944, 6.944, 13.889], 0, 1),
  'patrol-s01_night': street(0, 0.33), 'again-patrol-s01_night': street(2, 0.8),
  /** After a fall he walks with the recorded steps again: once he is up after the blow at the door, and after he was beaten. */
  'steps-s01_night': async (t) => {
    const up = () => { const P = __game.player; return P.state === 'foot' && !P.limp && !__bot.scene() && { steps: P.rig.stepping, w: +P.rig.stepW.toFixed(2) }; };
    await t.open('qa&mission=s01_night&step=6'); await t.ev(() => { window.__limp = 0; const P = __game.player; let l = P.limp; Object.defineProperty(P, 'limp', { get: () => l, set: (v) => { if (v) window.__limp++; l = v; } }); }); await t.autopilot(bots);
    const on = !!(await t.until('the next step', () => __bot.step() === 's01_night/store', 120)); t.ok('the blow at the door', on); if (!on) return; const a = await t.until('he is up', up, 60); await t.nap(2); const b = await t.ev(up); t.ok('he fell, and has his steps again', (await t.ev(() => window.__limp)) > 0 && b?.steps && b.w > 0.9, JSON.stringify([a, b]));
    await t.ev(async () => { const { combat } = await import('/src/combat/index.ts'), P = __game.player, at = P.position.clone(), dir = at.clone().set(1, 0, 0); at.y += 1.3; __bot.stop(); window.__limp = 0; window.__try = __bot.run(); P.rig.stepping = true; combat(__game).me.take({ at, dir, zone: 'chest', bone: 'Spine2', damage: 1e4, power: 1, by: null }); }); const again = !!(await t.until('a new try', () => __bot.run() && __bot.run() !== window.__try, 90)); await t.until('he is up', up, 60); await t.nap(2); const c = await t.ev(up); const fell = await t.ev(() => window.__limp); t.ok('beaten, and has his steps again', again && fell > 0 && c?.steps && c.w > 0.9, JSON.stringify({ again, fell, ...c }));
  },
  /** A guard who has got into the front of the truck comes out of it, he doesn't stand there for ever. */
  'truck-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=5'); if (!(await t.until('in the lane', () => __bot.step() === 's01_night/gate' && !__bot.scene() && __bot.run().data.lane && !__bot.run().data.lane.men[0].s.resting, 90))) return;
    await t.ev(() => { const g = __game, L = __bot.run().data.lane, [a, b] = L.men; g.player.teleport(-58.5, -184.9); a.s.take({ at: a.s.chest(a.pos.clone()), dir: a.pos.clone().set(1, 0, 0), zone: 'head', bone: 'Head', damage: 999, power: 0.6, by: null }); b.s.position.set(-42.6, 9.3, -167.1); L.squad.raise(g.player.position); window.__t = g.time; });
    const near = await t.until('he comes', () => { const g = __game, k = __bot.run()?.data.lane?.men[1], s = g.time - window.__t; if (!k) return false; const at = { s: +s.toFixed(1), d: +k.pos.distanceTo(g.player.position).toFixed(1), at: k.pos.toArray().map((v) => +v.toFixed(1)), phase: k.head?.squad.phase, role: k.head?.role, doing: k.head?.doing, sees: k.sees, stuck: k.head?.stuck, nerve: k.head?.nerve }; return (at.d < 2.5 || s > 40) && at; }, 90); t.ok('he comes out of the truck', near && near.d < 2.5, JSON.stringify(near));
  },
  /** Wounds stay, H binds one in three seconds, a hit breaks it off, and the gun comes back into his hands. */
  'mend-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=5'); if (!(await t.until('in the lane', () => __bot.step() === 's01_night/gate' && !__bot.scene() && __bot.run().data.lane && !__bot.run().data.lane.men[0].s.resting, 90))) return;
    const at = () => t.ev(() => { const g = __game, c = __bot.run().data.s01.mend; return { t: g.time, health: Math.round(g.player.health), count: c.count, k: +c.k.toFixed(2), used: c.used, broken: c.broken, gun: !!__bot.run().data.rifle?.out }; }), key = (on) => t.ev((q) => __game.input.sim('KeyH', q), on), pass = (secs) => t.ev((s) => { window.__till = __game.time + s; }, secs).then(() => t.until('a while', () => __game.time >= window.__till, 60));
    await t.ev(() => { const g = __game, r = __bot.run(); for (const k of r.data.lane.men) k.s.rest(true); r.data.s01.lights.busy = true; g.player.damage(60); });
    const a = await at(); t.ok('one bandage in a new try', a.count === 1, JSON.stringify(a)); await pass(9); const b = await at(); t.ok('wounds stay', b.health === a.health, `${a.health} then ${b.health}`); await t.shot('hurt');
    await key(true); await t.until('he binds', () => __bot.run().data.s01.mend.k > 0.5, 30); await t.shot('binds'); await t.ev(() => __game.player.damage(5)); await pass(0.3); const c = await at(); t.ok('a hit breaks it off, the bandage is not lost', c.k === 0 && c.count === 1 && c.broken === 1, JSON.stringify(c));
    await key(false); await pass(0.3); await key(true); const d0 = await at(); await t.until('bound', () => __bot.run().data.s01.mend.used === 1, 30); const d = await at(); await key(false); t.ok('40 health for one bandage', d.count === 0 && Math.abs(d.health - c.health - 40) < 2 && d.t - d0.t > 2.9, `${(d.t - d0.t).toFixed(1)} s ` + JSON.stringify(d)); await pass(1.5); await t.shot('after');
  },
  /** He stands in the light where the lane begins and does nothing, after a loss and at the first start. */
  'idle-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=5');
    for (const lost of [0, 1]) {
      if (lost) await t.ev(() => { const M = __game.missions; M.lost = { id: 's01_night', step: 5, n: 1 }; M.go(M.run.mission, 5, {}, true); });
      await t.until('in the lane', () => __bot.step() === 's01_night/gate' && !__bot.scene() && __bot.run().data.lane && !__bot.run().data.lane.men[0].s.resting, 90); await t.ev(() => { window.__t = __game.time; });
      const a = await t.until('25 s', () => { const r = __bot.run(), L = r?.data.lane, s = __game.time - window.__t; return (s > 25 || L?.squad.angry || r?.over) && { s: +s.toFixed(1), angry: !!L?.squad.angry, health: Math.round(__game.player.health) }; }, 90); t.ok('left in peace while he does nothing', a && !a.angry && a.s >= 25 && a.health === 100, JSON.stringify(a));
    }
  },
  'menu-s01_night': async (t) => {
    const next = () => t.ev(async () => { const { next: n } = await import('/src/core/next.ts'); return { on: n.on, test: n.test }; });
    await t.open('all'); t.ok('the old view at the title', !(await next()).on); await t.nap(1); await t.p.click('[data-id=sangar]');
    if (!(await t.until('it begins', () => __bot.step() === 's01_night/wake', 90))) return;
    const a = await next(); t.ok('the new view in the mission, no test', a.on && !a.test, JSON.stringify(a));
    await t.until('he walks', () => !__bot.scene() && __game.player.state === 'foot', 60); await t.p.keyboard.press('KeyN', { delay: 120 }); await t.nap(0.5); t.ok('N does nothing', (await next()).on);
    await t.ev(() => { const w = (window.__lost = { beaten: [], cards: [] }); let at = 0; __game.on('mission:pass', () => (w.pass = __game.time)); setInterval(() => { const g = __game, s = __bot.step(), r = __bot.run(), c = document.querySelector('.b-banner.end'); if (w.pass && c?.offsetParent) w.cards.push(c.innerText.slice(0, 60)); if (!r || r.over || !/^s01/.test(s) || !r.mission.steps[r.step].back && r.step || w.beaten.includes(s) || __bot.scene() || g.player.state !== 'foot') return (at = 0); if (!at) at = g.time; else if (g.time - at > 6) { w.beaten.push(s); at = 0; g.player.damage(1e4); } }, 200); });
    let n = 0; await t.play(limit + 300, async () => { if (!n++) await t.autopilot(bots); }, () => t.passed('s01_night'));
    const lost = await t.ev(() => __lost.beaten); t.ok('played to the end, beaten once in every step', (await t.passed('s01_night')) && lost.length > 3, lost.join(' '));
    t.ok('the second mission begins', !!(await t.until('mission two', () => /^s02_latif/.test(__bot.step()), 60))); const c = await t.ev(() => __lost.cards); t.ok('no card between', !c.length, c[0]); t.ok('the new view there too', !!(await t.until('new view', async () => (await import('/src/core/next.ts')).next.on, 30)));
  },
};
