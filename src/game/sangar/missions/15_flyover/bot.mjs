// How the robot plays the trial at Kote Sangi, with real keys only. window.__way: 'side' takes the second way of the sheet, with the quiet hold from behind.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), world = (B) => B.run()?.data.world;
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1); };
  /** What shows of a man, chest before head; 0 when a wall or a sandbag stands between. */
  const shows = (g, s) => { const P = g.player, mouth = P.position.clone(); mouth.y += P.crouching ? 0.95 : 1.4; for (const part of ['chest', 'eyes']) { const up = s[part](mouth.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, mouth)) return up; } return 0; };
  /** Round the house that stands alone in the fork, along its west side. */
  const round = (p, q) => (p.z < 925 && q.z > 925 ? (p.x > -1238.5 && p.z < 911 ? { x: -1240, y: p.y, z: 909 } : { x: -1240, y: p.y, z: 927 }) : q);
  const fire = (t, every = 1.2) => { const { g, T } = t; g.input.mouse.right = true; t.hold(); if (g.player.arms?.load >= 0) return; if (T() - (fire.t ?? 0) > every) { fire.t = T(); g.input.mouse.leftHit = true; did.shots = (did.shots ?? 0) + 1; } };
  /** An empty gun is loaded, the rifle already with ten rounds left, and once in a fight her radio lies. */
  const self = (t) => {
    const { g, tap } = t, P = g.player, A = P.arms, w = A?.now; if (w && w.spare && (!w.rounds || (w.rounds <= 10 && w.spare >= 30))) { did.empty = true; if (A.load < 0) tap('KeyR', 1.5); return true; } if (did.empty && w?.rounds) did.reload = true; const R = g.missions.lead.skill; if (R && !R.spent && 'order' in R && g.time - (self.t ?? 0) > 2) { self.t = g.time; tap('KeyT', 0.1); } if (R?.spent) did.radio = R.told; return false;
  };
  /** Badly hurt, she goes where none of them sees her and stays low: there the general robot binds her. False when she is well or there is no such place. */
  const cover = (t, men) => {
    const { g, hold, tap, walk, T } = t, P = g.player, p = P.position; if (!(P.health < 60 && t.B.run()?.data.care?.count)) { cover.t = -9; return false; } did.hurt = true; if (T() - (cover.t ?? -9) > 2.5) {
      cover.t = T(); cover.at = null; const eyes = men.filter((s) => s.alive).map((s) => s.eyes(p.clone())), chest = p.clone(); chest.y += 0.8; for (const r of [0, 2, 4, 6, 9, 12, 16]) { for (let i = 0; i < (r ? 12 : 1) && !cover.at; i++) { const q = { x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r }; q.y = g.world.floorAt(q.x, q.z, p.y + 1); if (Math.abs(q.y - p.y) < 1.2 && (!r || sees(g, q, 0.8, chest)) && !eyes.some((e) => sees(g, q, 1, e))) cover.at = q; } if (cover.at) break; }
    }
    if (!cover.at) return false; g.input.mouse.right = false; if (flat(p, cover.at) > 0.8) walk(cover.at, 'cover', !P.crouching, 0.6); else { hold(); if (!P.crouching) tap('KeyC', 0.9); } return true;
  };
  /** From where she stands if she sees one, else nearer, low behind whatever is there. */
  const shoot = (t, men, far = 55) => {
    if (cover(t, men) || self(t)) return; const { g, hold, tap, walk, T } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length) return hold(); if (P.crouching) tap('KeyC', 0.9); return void walk(round(P.position, l[0].position), 'foe', flat(l[0].position, P.position) > 70, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) { did.low = true; tap('KeyC', 0.9); } look(g, s.position, shows(g, s)); fire(t);
  };
  Object.assign(window.__ch2, {
    's15_flyover/plan': (t) => { const { g, B, hold, tap, walk } = t; if (!document.querySelector('.m15-plan')) return hold(); did.sheet = true; const side = window.__way === 'side', q = [...g.ui.marks.entries()].find(([k]) => k === (side ? 'way1' : 'way0'))?.[1]; if (!q) return hold(); if (/^Take this way/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } const p = typeof q.pos === 'function' ? q.pos() : q.pos; walk(p, 'way', false, 0.3); void B; },
    's15_flyover/post': (t) => {
      const { g, B, hold, tap, walk } = t, w = world(B), P = g.player; if (!w?.crew.length) return hold(); const k = B.run().data.keep, man = w.crew[3];
      /* the second way: along the side street behind the man on the pavement, low, and the key */ if (k.plan === 'side' && man.alive && !k.quiet && !did.loud) { if (/quietly/.test(label(g))) { hold(); did.hold = true; return void tap('KeyE', 0.9); } if (P.state !== 'foot') return hold(); if (!P.crouching) tap('KeyC', 0.9); const q = man.position, d = flat(q, P.position); if (did.hold && d < 2.5) return hold(); if ((did.creep ??= g.time) < g.time - 70) did.loud = true; return void walk({ x: q.x + (d > 6 ? 2.5 : 0.2), y: q.y, z: q.z + (d > 6 ? 4.5 : 1) }, 'behind', false, 0.25); }
      did.plan = k.plan; did.quiet = !!k.quiet; shoot(t, w.crew);
    },
    's15_flyover/deck': (t) => {
      const { g, B, hold } = t, w = world(B), P = g.player, c = w?.truck; if (!c) return hold(); if (g.world.onDeck(P.position.x, P.position.z, P.position.y) && P.position.y - g.world.heightAt(P.position.x, P.position.z) > 1.5) did.deck = true;
      const near = w.watch.some((s) => s.alive && flat(s.position, P.position) < 45 && shows(g, s)); if (!c.fate && !near) { if (self(t)) return; const p = c.car.position, d = flat(p, P.position); if (d < 75 && sees(g, p, 0.9)) { look(g, p, 0.75); return fire(t, 0.5); } g.input.mouse.right = false; if (P.crouching) t.tap('KeyC', 0.9); return void t.walk({ x: p.x - 13, y: p.y, z: p.z - 40 }, 'truck', d > 90, 1.5); }
      shoot(t, w.watch, 70);
    },
  });
}
export const limit = 900, half = 'ramp', city = 'kabul', losses = 1;
const Q = '&city=kabul', ID = 's15_flyover', begun = (t, step = 'plan', secs = 120) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's15_flyover/' + s && !!r.data.world && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
/** She stands in the open before the machine gun, and her friends hold their fire. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=1${Q}`); await begun(t, 'post'); await t.ev(() => { const g = __game; setInterval(() => { const w = __bot.run()?.data.world; if (w) { w.team.fire = 'hold'; for (const q of w.team.mates) if (q.deed !== 'stay') q.order('stay'); } }, 150); g.player.teleport(-1237.5, 938, 0); g.input.mouse.leftHit = true; }); };
export const why = /badly hurt/;
/** The second way of the sheet: alone out of the side street, the man on the pavement held from behind, and all that the plan asks of her body and her radio. */
const side = async (t) => {
  await t.p.addInitScript(() => { window.__way = 'side'; }); let n = 0; await t.mission(ID, limit, async () => { if (!n++) await t.autopilot(bots); }, Q);
  const a = await t.ev(() => ({ did: window.__did, who: __game.player.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err })), d = a.did ?? {};
  t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('the second way was taken', d.plan === 'side', JSON.stringify(d)); t.ok('a man held from behind without a sound', d.hold && d.quiet, JSON.stringify(d));
  t.ok('rifle fired, loaded again, from low', d.shots > 3 && d.reload && d.low, JSON.stringify(d)); t.ok('her radio gave its false order', !!d.radio, String(d.radio)); t.ok('the fight went up on the deck', !!d.deck); t.ok('lost at most once', a.fails.length <= 1, a.fails.map((f) => f.join(' ')).join(' | '));
};
/** Once in her body what the jobs will ask: low behind sandbags, a thing carried in both hands, into a car by its door, a short drive and out again. */
const her = async (t) => {
  await t.open(`qa&mission=${ID}${Q}`); if (!(await begun(t))) return; t.ok('Arezu leads', (await t.ev(() => __game.player.who)) === 'roya'); t.ok('rifle and pistol', await t.ev(() => __game.player.arms.own.map((w) => w.gun.id).join()) === 'ak,makarov');
  await t.nap(1.5); const lap = await t.ev(() => { const r = (e) => e.getBoundingClientRect(), k = document.querySelector('.k-key'), rows = [...document.querySelectorAll('.s-team > *')].map(r).filter((q) => q.height); if (!k || !r(k).height || rows.length < 3) return 'missing ' + rows.length; const a = r(k); return rows.filter((q) => a.bottom > q.top + 1 && a.top < q.bottom - 1).length; }); t.ok('her radio key lies on no friend\'s name', lap === 0, String(lap));
  const sound = () => t.ev(() => { const r = __game.player.rig, b = r?.root.position; return !!r && [b.x, b.y, b.z].every(Number.isFinite); });
  await t.ev(() => { window.__bot.tap('KeyC'); }); await t.nap(1.2); t.ok('she goes low', await t.ev(() => __game.player.crouching)); await t.ev(() => { window.__bot.tap('KeyC'); }); await t.nap(1);
  await t.ev(async () => { const g = __game, P = g.player, o = (await import('/src/game/sangar/props.ts')).rack(); o.position.copy(P.position); g.scene.add(o); window.__load = o; P.carry(o); g.input.sim('KeyW', true); }); await t.nap(2.5);
  const c = await t.ev(() => { const g = __game, P = g.player, o = window.__load, w = o.getWorldPosition(P.position.clone()); g.input.sim('KeyW', false); return { d: Math.hypot(w.x - P.position.x, w.z - P.position.z), up: w.y - P.position.y, state: P.state }; }); t.ok('she carries a crate in both hands', c.d < 1 && c.up > 0.5 && c.up < 1.8 && (await sound()), JSON.stringify(c));
  await t.ev(() => { __game.player.carry(null); }); await t.nap(1.2); await t.ev(() => { window.__load.removeFromParent(); });
  await t.ev(() => { const g = __game, P = g.player, v = (window.__v = g.vehicles.spawn('corolla', { id: 'trial', x: -1226, z: 906.5, yaw: Math.PI / 2, story: true })), y = v.yaw + Math.PI / 2; P.teleport(v.position.x + Math.sin(y) * 1.5, v.position.z + Math.cos(y) * 1.5, v.yaw); }); await t.nap(1.5);
  for (let i = 0; i < 6 && !(await t.ev(() => !!__game.player.vehicle)); i++) { await t.ev(() => { window.__bot.tap('KeyF'); }); await t.nap(1.5); }
  t.ok('she gets into a car by its door', await t.ev(() => __game.player.vehicle === window.__v), await t.ev(() => __game.player.state)); await t.nap(2.5); await t.ev(() => { __game.input.sim('KeyW', true); }); await t.nap(2.5);
  const v = await t.ev(() => { const g = __game; g.input.sim('KeyW', false); return g.player.vehicle?.speed ?? 0; }); t.ok('and drives it', v > 1.5 && (await sound()), v.toFixed(1) + ' m/s'); await t.ev(() => { __game.input.sim('KeyS', true); }); await t.nap(2); await t.ev(() => { __game.input.sim('KeyS', false); }); await t.nap(1.5);
  for (let i = 0; i < 6 && (await t.ev(() => !!__game.player.vehicle)); i++) { await t.ev(() => { window.__bot.tap('KeyF'); }); await t.nap(2); } await t.nap(2); t.ok('and gets out again', await t.ev(() => !__game.player.vehicle && __game.player.state === 'foot'), await t.ev(() => __game.player.state)); t.ok('her body is whole', await sound());
};
/** No child in the street while it runs, people and traffic take fright at shots, and after it Kabul is as peaceful as before: no gun, no soldier, he stands at the city's own place. */
const calm = async (t) => {
  await t.open(`qa&mission=${ID}${Q}`); if (!(await begun(t))) return; await t.nap(8);
  const k = await t.ev(() => { const g = __game; return { kids: g.missions.kids, children: g.npcs.list.filter((n) => n.child && !n.story).length, people: g.npcs.list.filter((n) => !n.story && !n.foe).length }; }); t.ok('no child in the street during the fight', k.kids === false && !k.children, JSON.stringify(k));
  /* she walks out to the roadside and shoots into the air */ await t.ev(() => { const g = __game, P = g.player; P.teleport(-1244, 905, 0); P.camera.pitch = 1.2; g.input.mouse.right = true; }); await t.nap(2.5);
  const near = () => t.ev(() => { const g = __game, p = g.player.position, far = (q) => Math.hypot(q.position.x - p.x, q.position.z - p.z); return { people: g.npcs.list.filter((n) => !n.story && !n.foe && far(n) < 45).length, afraid: g.npcs.list.filter((n) => !n.story && (n.fleeT > 0 || n.duckT > 0 || n.scareT > 0)).length, cars: g.vehicles.list.filter((v) => v.brain?.mode === 'traffic' && far(v) < 45).length, braking: g.vehicles.list.filter((v) => v.brain?.fearT > 0).length }; });
  let seen = { people: 0, afraid: 0, cars: 0, braking: 0 }; for (let i = 0; i < 14 && !(seen.afraid && seen.braking); i++) { await t.ev(() => { __game.input.mouse.leftHit = true; }); await t.nap(1.2); const q = await near(); for (const key of Object.keys(seen)) seen[key] = Math.max(seen[key], q[key]); }
  await t.ev(() => { __game.input.mouse.right = false; }); t.ok('people take fright at her shots', seen.afraid > 0, JSON.stringify(seen)); t.ok('traffic takes fright', seen.braking > 0, JSON.stringify(seen));
  await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => (!__bot.run() || __bot.run().over) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1, 60); await t.nap(4);
  const f = await t.ev(async () => { const g = __game, P = g.player, C = (await import('/src/combat/index.ts')).combat(g), H = (await import('/src/city/index.ts')).here; return { guns: C.guns.own.length, men: C.men.size, foes: g.npcs.list.filter((n) => n.foe).length, kids: g.missions.kids, off: Math.round(Math.hypot(P.position.x - H.start.x, P.position.z - H.start.z)), city: H.id, sheet: !!document.querySelector('.m15-plan'), marks: [...g.ui.marks.keys()].filter((k) => /^(post|deck|way)/.test(k)).length }; });
  t.ok('Kabul is peaceful again: no gun, no soldier, children allowed', f.city === 'kabul' && !f.guns && !f.men && !f.foes && f.kids === true && !f.sheet && !f.marks, JSON.stringify(f)); t.ok("at the city's own place", f.off < 8, f.off + ' m');
};
/** From Bamyan's title: Salsal's list, the mission of Kabul, and the page of Kabul loads and begins it by itself. */
const menu = async (t) => {
  /* the title with everything: the version people see names only the jobs (core/edition.ts) */ await t.open('all'); await t.nap(1); await t.p.click('[data-id=sangar-list]'); await t.nap(0.8); await t.p.click(`[data-id=tale-${ID}]`);
  const ok = await t.until('Kabul loads and the mission begins by itself', () => { const r = window.__game?.missions?.run; return new URLSearchParams(location.search).get('city') === 'kabul' && r && !r.over && r.mission.id === 's15_flyover' && !!r.data.world; }, 300); if (!ok) return;
  t.ok('led by Arezu', (await t.ev(() => __game.player.who)) === 'roya'); t.ok('the place in the story is left alone', (await t.ev(() => JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}').at?.id)) !== ID);
};
export const jobs = { ['side-' + ID]: side, ['her-' + ID]: her, ['calm-' + ID]: calm, ['menu-' + ID]: menu };
