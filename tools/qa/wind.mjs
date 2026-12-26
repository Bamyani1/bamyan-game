// Shade, wind and the Teacher, tried in Bamyan's bazaar at nine in the morning (src/game/sangar/pieces/wind_trial.ts), from the tea house to the bakery.
//   careful   a walker who goes only while the cloth flies and stands in the shade when it hangs: the Teacher never shoots at him, only at kettles
//   careless  a walker who goes down the middle of the street whatever the wind does: a warning first, then the shot that counts, then back into the shade with the sentence that says why
//   pictures  whole-screen pictures of the street in a gust and in a rest, of his glint, his warning, the hit and the computed shade from above
// Every shot fired in the game is checked against his four rules from what the game knew at that moment, apart from his own head.
// Usage: URL_BASE=http://localhost:PORT [FAST=4] node tools/qa/wind.mjs [careful|careless|pictures|all] [folder for pictures]
import fs from 'fs';
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
process.env.LONG ??= '20';
const part = process.argv[2] ?? 'all',
  out = process.argv[3] ?? '/tmp/bamyan-qa/wind';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const SETUP = () => {
  const g = window.__game,
    D = g.missions.run.data.trial,
    P = g.player,
    T = D.teacher,
    S = D.shade,
    C = D.gust.clock,
    V = window.THREE.Vector3,
    B = (window.B = { D, rec: [], stuck: 0, log: [] });
  B.nap = (s) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => (g.time >= t || g.missions.run?.data.trial !== D ? r() : setTimeout(f, 12));
      f();
    });
  };
  B.till = async (f, s) => {
    const t0 = g.time;
    while (!f() && g.time < t0 + s && g.missions.run?.data.trial === D) await B.nap(0.03);
    return +(g.time - t0).toFixed(2);
  };
  const KEYS = ['KeyW', 'KeyA', 'KeyD', 'ShiftLeft'],
    held = new Set();
  B.hold = (...k) => {
    for (const q of KEYS) {
      const on = k.includes(q);
      if (on !== held.has(q) || (on && !g.input.keys.has(q))) {
        g.input.sim(q, on);
        if (on) held.add(q);
        else held.delete(q);
      }
    }
  };
  /* each shot with what the game knew when it was fired */ const W = { me: null };
  import('/src/combat/index.ts').then((m) => (W.me = m.combat(g).me));
  const old = T.onShot;
  T.onShot = (s, l) => {
    const h = S.hero(),
      sun = g.sky.sunDir;
    B.rec.push({
      t: +g.time.toFixed(2),
      wind: +D.gust.s.toFixed(3),
      sun: h.sun,
      win: s.win.id,
      wx: s.win.at.x,
      wz: s.win.at.z,
      mark: s.mark.id,
      kind: s.mark.kind,
      mx: s.mark.at.x,
      mz: s.mark.at.z,
      counts: s.counts,
      hit: !!W.me && l.who === W.me,
      who: l.who?.id ?? null,
      sx: sun.x,
      sy: sun.y,
      sz: sun.z,
      safe: !!W.me && g.time < W.me.safe,
      far: Math.round(Math.hypot(s.win.at.x - s.mark.at.x, s.win.at.z - s.mark.at.z)),
    });
    old?.(s, l);
  };
  /* and what he did besides: rifle up, rifle down and why */ B.told = [];
  T.onTold = (e) => {
    if (e.what !== 'fire' && e.what !== 'there') B.told.push(`${g.time.toFixed(1)} ${e.what}${e.why ? ' (' + e.why + ')' : ''} ${e.mark.id}`);
  };
  B.shade = (x, z) =>
    [
      [0, 0],
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
    ].every(([a, b]) => !S.at(x + a, z + b));
  B.free = (x, z) => !g.physics.raycast(new V(x, g.world.floorAt(x, z) + 2.1, z), new V(0, -1, 0), 1.75);
  /* a place near a point where he can stand and where all of him is in the shade */ B.spot = ([x, z]) => {
    for (let r = 0; r <= 4; r += 0.5)
      for (let a = 0; a < 6.3; a += 0.4) {
        const px = x + Math.sin(a) * r,
          pz = z + Math.cos(a) * r;
        if (B.shade(px, pz) && B.free(px, pz)) return [+px.toFixed(1), +pz.toFixed(1)];
      }
    return null;
  };
  /* on foot with the keys, a step to the side when something is in the way; six seconds without getting nearer is written down and he is set there */ B.go =
    async (x, z, run, stop = 0.7, each, pass = false) => {
      let best = 1e9,
        bt = g.time,
        gain = g.time,
        side = 0,
        till = 0;
      for (;;) {
        const p = P.position,
          dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz);
        if (d < stop || g.missions.run?.data.trial !== D || P.state !== 'foot') break;
        if (each?.()) break;
        if (d < best - 0.2) {
          best = d;
          bt = gain = g.time;
        } else if (g.time - bt > 0.9 && g.time > till) {
          side = side > 0 ? -1 : 1;
          till = g.time + 0.7;
          bt = g.time;
        }
        if (pass && g.time - gain > 2.5) break;
        /* a point on the way that something stands on: on to the next */ if (g.time - gain > 6) {
          B.stuck++;
          B.log.push(`stuck at ${p.x | 0}, ${p.z | 0} on the way to ${x | 0}, ${z | 0}`);
          P.teleport(x, z);
          break;
        }
        P.camera.yaw = Math.atan2(dx, dz);
        B.hold('KeyW', run ? 'ShiftLeft' : '', g.time < till ? (side > 0 ? 'KeyD' : 'KeyA') : '');
        await B.nap(0.04);
      }
      B.hold();
    };
  B.facts = () => ({
    at: [+P.position.x.toFixed(1), +P.position.z.toFixed(1)],
    sun: S.hero().sun,
    s: +D.gust.s.toFixed(2),
    phase: C.phase,
    warned: D.warned,
    hits: D.hits,
    done: D.done,
    health: Math.round(P.health),
    state: P.state,
    shots: T.mind.shots.length,
    free: T.mind.free.length,
    kettles: T.kettles.map((k) => k.hits),
  });
};
/** The way along the south side: places under roofs and awnings, as the map of sun and shade showed them. */
const STOPS = [
  [-18, -199],
  [-2, -199.5],
  [14, -202],
  [30, -205],
  [46, -205.5],
  [57, -206],
  [75, -208],
  [92, -210.6],
];
const CAREFUL = async (stops) => {
  const B = window.B,
    g = window.__game,
    D = B.D,
    P = g.player,
    C = D.gust.clock,
    T = D.teacher;
  T.mind.on = false;
  C.set('still', 4);
  await B.nap(3); /* cloth hangs: the shade that is found now stays */
  const way = stops.map((s, i) => B.spot(s) ?? (i === stops.length - 1 ? s : null));
  if (way.some((s) => !s)) return { error: 'no shade near ' + JSON.stringify(stops[way.findIndex((s) => !s)]) };
  C.set('rise');
  T.mind.on = true;
  await B.till(() => C.phase === 'strong', 4);
  let speed = 4.2;
  const legs = [];
  for (const [x, z] of way) {
    const p = P.position,
      out = [p.x + 0.2, p.z - 2.8],
      in_ = [x - 0.2, z - 2.8],
      far = Math.hypot(out[0] - p.x, out[1] - p.z) + Math.hypot(in_[0] - out[0], in_[1] - out[1]) + Math.hypot(x - in_[0], z - in_[1]),
      need = far / speed + 1.6;
    /* he waits in the shade until a gust is long enough for the next stretch of sun */ const waited = await B.till(
      () => C.phase === 'strong' && C.blows > need,
      60,
    );
    const t0 = g.time,
      from = [p.x, p.z];
    /* out from under the roof, along the edge of the street, in under the next roof */ await B.go(out[0], out[1], true, 0.9, undefined, true);
    await B.go(in_[0], in_[1], true, 0.9, undefined, true);
    await B.go(x, z, true, 0.6);
    const took = g.time - t0;
    if (took > 1.5 && far > 6) speed = Math.max(2.5, Math.min(6, (0.5 * far) / took + 0.5 * speed));
    await B.nap(0.3);
    legs.push({ to: [x, z], far: +far.toFixed(1), waited, took: +took.toFixed(1), left: +C.blows.toFixed(1), sun: D.shade.hero().sun, from });
    if (D.done) break;
  }
  await B.till(() => D.done, 3);
  return { legs, speed: +speed.toFixed(2), ...B.facts(), rec: B.rec, stuck: B.stuck, log: B.log };
};
const CARELESS = async (end) => {
  const B = window.B,
    g = window.__game,
    D = B.D,
    P = g.player,
    T = D.teacher,
    C = D.gust.clock,
    seen = [];
  let backs = 0,
    was = 0;
  const t0 = g.time,
    hit = () => {
      if (D.hits !== was) {
        was = D.hits;
        return true;
      }
      return false;
    };
  const back = async () => {
    if (D.hits <= backs) return;
    backs = D.hits;
    await B.till(() => P.state === 'foot' && D.shade.hero().since > 0.3, 8);
    await B.nap(1.2);
    seen.push({
      t: +g.time.toFixed(1),
      at: [+P.position.x.toFixed(1), +P.position.z.toFixed(1)],
      sun: D.shade.hero().sun,
      health: Math.round(P.health),
      warnings: T.mind.warnings('hero'),
      note: document.querySelector('.w-note')?.textContent ?? '',
    });
  };
  /* first he walks out into the sun in the middle of the street and stays there: where no cloth throws a shadow when it hangs */ T.mind.on = false;
  C.set('still', 4);
  await B.nap(3);
  let spot = null;
  for (let x = -16; x <= 6 && !spot; x++)
    for (let z = -211; z <= -206; z++)
      if (
        [
          [0, 0],
          [1.2, 0],
          [-1.2, 0],
          [0, 1.2],
          [0, -1.2],
        ].every(([a, b]) => D.shade.at(x + a, z + b))
      ) {
        spot = [x, z];
        break;
      }
  if (!spot) return { error: 'no open sun in the street' };
  C.set('rise');
  T.mind.on = true;
  await B.go(-34, -205, false, 1.2);
  await B.go(spot[0], spot[1], false, 0.8);
  const stood = await B.till(() => D.hits > 0, 90);
  await back();
  /* then down the middle of the street, whatever the wind does; after each hit he gets up in the shade and goes on */ while (
    !D.done &&
    g.time - t0 < 420 &&
    g.missions.run?.data.trial === D
  ) {
    if (P.state !== 'foot') {
      await B.nap(0.2);
      continue;
    }
    const p = P.position;
    if (p.x < 84) {
      const x = Math.max(p.x + 2, -34);
      await B.go(x, -206.5 - 0.0855 * (x + 48), false, 1.5, hit);
      if (D.hits === backs && P.state === 'foot') await B.go(88, -218, false, 2, hit);
    }
    if (D.hits === backs && P.state === 'foot') await B.go(end[0], end[1], false, 3.5, hit);
    await back();
  }
  return { secs: Math.round(g.time - t0), spot, stood, seen, ...B.facts(), rec: B.rec, stuck: B.stuck, log: B.log, told: B.told };
};
/** His four rules, asked of every shot the game fired. */
function rules(rec, name) {
  const deg = (r) => {
    const lx = r.mx - r.wx,
      lz = r.mz - r.wz,
      l = Math.hypot(lx, lz),
      s = Math.hypot(r.sx, r.sz);
    return (Math.acos(Math.max(-1, Math.min(1, (lx * -r.sx + lz * -r.sz) / (l * s)))) * 180) / Math.PI;
  };
  ok(
    rec.every((r) => deg(r) <= 45 && r.sy > 0.03),
    `${name}: rule 1, the sun behind him at every shot`,
    `most ${Math.max(0, ...rec.map(deg)).toFixed(0)} degrees off`,
  );
  ok(
    rec.every((r) => r.wind < 0.12),
    `${name}: rule 2, every shot while the wind rests`,
    `strongest ${Math.max(0, ...rec.map((r) => r.wind))}`,
  );
  ok(
    new Set(rec.map((r) => r.win)).size === rec.length,
    `${name}: rule 3, never twice from the same roof`,
    `${rec.length} shots from ${new Set(rec.map((r) => r.win)).size} places`,
  );
  const me = rec.filter((r) => r.mark === 'hero');
  let warned = false,
    fair = true;
  for (const r of me) {
    if (r.counts && !warned) fair = false;
    if (!r.counts) warned = true;
    else if (r.hit) warned = false;
  }
  ok(fair, `${name}: rule 4, a warning before the shot that counts`, me.map((r) => (r.counts ? (r.hit ? 'hit' : 'missed') : 'warning')).join(', '));
  ok(
    me.every((r) => r.sun && !r.safe),
    `${name}: he shoots at nobody in the shade or just set down`,
  );
}
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message.slice(0, 300)));
await p.routeWebSocket(/.*/, () => {});
const start = async () => {
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&notraffic&t=9&try=wind${part === 'pictures' ? '' : '&quality=low'}`);
  await p.waitForFunction('window.__ready', null, { timeout: 420000 });
  await p.waitForFunction('window.__game.missions.run?.data.trial', null, { timeout: 120000 });
  await p.evaluate(SETUP);
  await p.waitForTimeout(500);
};
try {
  if (part === 'careful' || part === 'all') {
    await start();
    const r = await p.evaluate(CAREFUL, STOPS);
    if (r.error) ok(false, 'careful: ' + r.error);
    else {
      for (const l of r.legs)
        console.log(
          `  to ${l.to.join(', ')}: ${l.far} m, waited ${l.waited} s, ran ${l.took} s, wind left ${l.left} s${l.sun ? ', IN THE SUN at the end' : ''}`,
        );
      ok(r.done, 'careful: he reaches the bakery', `at ${r.at.join(', ')}, ran at ${r.speed} m/s`);
      ok(!r.stuck, 'careful: on his own feet all the way', r.log.join('; '));
      ok(
        r.rec.every((s) => s.mark !== 'hero') && !r.warned && !r.hits,
        'careful: the Teacher never shoots at him',
        `${r.rec.filter((s) => s.mark === 'hero').length} shots at him`,
      );
      ok(
        r.rec.some((s) => s.kind === 'thing' && s.who?.startsWith('kettle')) && r.kettles.some((k) => k > 0),
        'careful: in the rests he shoots a kettle instead, and it jumps',
        `${r.rec.filter((s) => s.kind === 'thing').length} shots at kettles, hit ${r.kettles.join(' ')}`,
      );
      rules(r.rec, 'careful');
    }
  }
  if (part === 'careless' || part === 'all') {
    await start();
    const r = await p.evaluate(CARELESS, STOPS[STOPS.length - 1]);
    if (r.error) {
      ok(false, 'careless: ' + r.error);
      r.rec = [];
      r.seen = [];
      r.told = [];
      r.log = [];
      r.at = [];
    }
    const me = r.rec.filter((s) => s.mark === 'hero');
    console.log(`  he stood in the sun at ${r.spot} for ${r.stood} s`);
    if (process.env.TOLD) console.log('  ' + r.told.join('\n  '), '\n  ' + r.rec.map((s) => `${s.t} shot at ${s.mark}`).join('\n  '));
    console.log('  ' + me.map((s) => `${s.t} s: ${s.counts ? (s.hit ? 'hit' : 'missed') : 'warning'} from ${s.win}, ${s.far} m`).join('\n  '));
    ok(me.length >= 2 && !me[0].counts, 'careless: the first shot at him is a warning', me[0] ? `after ${me[0].t} s` : 'no shot');
    ok(r.hits >= 1 && me.some((s) => s.counts && s.hit), 'careless: the next one in the sun counts and hits him', `${r.hits} hits, ${r.warned} warnings`);
    ok(
      r.seen.length >= 1 && r.seen.every((s) => !s.sun && s.health === 100 && s.warnings === 0),
      'careless: after a hit he stands in the shade again, whole, and the count starts anew',
      JSON.stringify(r.seen[0] ?? {}),
    );
    ok(
      r.seen.every((s) => /You stood in the sun, and the wind was still\./.test(s.note)),
      'careless: one plain sentence says why',
      r.seen[0]?.note ?? '',
    );
    ok(
      r.done || r.free === 0,
      'careless: he gets there in the end, or the Teacher has no roof left',
      `${r.secs} s, at ${r.at.join(', ')}, ${r.free} roofs unused`,
    );
    ok(!r.stuck, 'careless: on his own feet all the way', r.log.join('; '));
    rules(r.rec, 'careless');
  }
  if (part === 'pictures') {
    fs.mkdirSync(out, { recursive: true });
    await start();
    const only = (process.env.ONLY ?? '').split(',').filter(Boolean),
      shot = async (name, js, looks = 10) => {
        if (only.length && !only.includes(name.split('_')[0])) return;
        const r = await p.evaluate(
          `(async () => { const g = window.__game, B = window.B, D = B.D, T = D.teacher, C = D.gust.clock, P = g.player, y = g.world.heightAt(-36, -205), V = window.THREE.Vector3, cam = async (from, look, fov = 55) => { void P.camera.cinematic([{ from, look, fov, dur: 0.05 }], { hold: true }); await B.nap(0.3); }; g.paused = false; ${js}; g.paused = true; })()`,
        );
        if (r !== undefined) console.log(name, JSON.stringify(r));
        for (let i = 0; i < looks; i++) {
          await p.evaluate('window.__look()');
          await p.waitForTimeout(200);
        }
        await p.evaluate('window.__dots?.()');
        await p.evaluate('window.__look()');
        await p.screenshot({ path: `${out}/${name}.jpg`, quality: 90 });
        console.log('picture', `${out}/${name}.jpg`);
        if (r?.px)
          await p.screenshot({
            path: `${out}/${name}_close.jpg`,
            quality: 95,
            clip: { x: Math.max(0, Math.min(1600 - 480, r.px[0] - 240)), y: Math.max(0, Math.min(900 - 270, r.px[1] - 135)), width: 480, height: 270 },
          });
      };
    const SUN = `let spot = null; for (let x = -14; x <= 0 && !spot; x++) for (let z = -210; z <= -205; z++) if ([[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([a, b]) => D.shade.at(x + a, z + b))) { spot = [x, z]; break; }`;
    await shot('1_start_under_the_roof', `T.mind.on = false; C.set('strong', 300); await cam([-33, y + 1.9, -205.5], [-36.2, y + 1.3, -196.4])`, 16);
    await shot('2_gust', `P.teleport(-22, -206, 1.5); await B.nap(0.3); P.camera.release(); P.camera.yaw = 1.45; P.camera.pitch = -0.06; await B.nap(3)`, 16);
    await shot('3_rest', `C.set('still', 300); await B.nap(5)`, 3);
    await shot(
      '4_kettle_before',
      `C.set('strong', 300); P.teleport(-19, -199.2, 1.5); await B.nap(0.5); await cam([-20.5, y + 1.5, -199.5], [-25.5, y + 0.5, -202.2], 50); await B.nap(1.5); T.kettles[0].armed = true; return { sun: D.shade.hero().sun }`,
      12,
    );
    await shot(
      '5_kettle_hit',
      `T.mind.on = true; C.set('fall'); const w = await B.till(() => T.kettles[0].hits > 0, 9); await B.nap(0.28); return { waited: w, shots: B.rec.map((r) => [r.mark, r.who, r.far]) }`,
      3,
    );
    /* the game is stopped inside the frame in which his glass flares, 0.8 s after it came up: a timer outside would come too late */ await shot(
      '6_glint',
      `T.mind.on = false; await B.nap(1.5); C.set('strong', 300); ${SUN} P.teleport(spot[0], spot[1], 1.5); P.camera.release(); P.camera.yaw = 1.3; P.camera.pitch = 0; await B.nap(10); let seen = null; const told = T.onTold, step = T.mind.step; T.onTold = (e) => { told?.(e); if (e.what === 'glint' && e.mark.id === 'hero') seen = { t: g.time, win: e.win }; }; T.mind.step = function (dt, f, m) { const r = step.call(this, dt, f, m); if (seen && g.time - seen.t >= 0.8) { g.paused = true; T.mind.step = step; T.onTold = told; } return r; }; T.mind.on = true; C.set('fall'); const t0 = g.time, r0 = Date.now(); await new Promise((r) => { const f = () => (g.paused || Date.now() - r0 > 60000 ? r() : setTimeout(f, 10)); f(); }); const w = +(g.time - t0).toFixed(2); if (!seen) return { waited: w, glint: 'none' }; g.camera.updateMatrixWorld(); const v = new V(seen.win.at.x, seen.win.at.y, seen.win.at.z).project(g.camera); return { waited: w, from: seen.win.id, far: Math.round(Math.hypot(seen.win.at.x - spot[0], seen.win.at.z - spot[1])), px: [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - v.y * 0.5) * innerHeight)] }`,
      14,
    );
    await shot('7_warning', `await B.till(() => B.rec.some((r) => r.mark === 'hero'), 6); await B.nap(0.1)`, 3);
    await shot('8_hit', `C.set('strong', 4); await B.till(() => D.hits > 0, 30); await B.nap(0.6)`, 3);
    await shot('9_back_in_the_shade', `await B.nap(5)`, 12);
    await p.evaluate(() => {
      window.__dots = () => {
        let c = document.getElementById('dots');
        if (!c) {
          c = document.createElement('canvas');
          c.id = 'dots';
          c.width = innerWidth;
          c.height = innerHeight;
          c.style.cssText = 'position:fixed;inset:0;z-index:99;pointer-events:none';
          document.body.appendChild(c);
        }
        const x = c.getContext('2d'),
          g = window.__game,
          D = window.B.D,
          v = new window.THREE.Vector3();
        g.camera.updateMatrixWorld();
        for (let px = -50; px <= 106; px += 1.5)
          for (let pz = -228; pz <= -194; pz += 1.5) {
            const f = g.world.floorAt(px, pz);
            if (g.physics.raycast(new window.THREE.Vector3(px, f + 30, pz), new window.THREE.Vector3(0, -1, 0), 27.5)) continue;
            const lit = D.shade.at(px, pz);
            v.set(px, f + 0.05, pz).project(g.camera);
            x.fillStyle = lit ? 'rgba(255,220,60,.8)' : 'rgba(40,120,255,.95)';
            x.beginPath();
            x.arc((v.x * 0.5 + 0.5) * c.width, (0.5 - v.y * 0.5) * c.height, lit ? 2 : 3.4, 0, 7);
            x.fill();
          }
      };
    });
    await shot(
      '10_sun_yellow_shade_blue_from_above',
      `T.mind.on = false; C.set('still', 300); await cam([28, y + 80, -211], [28.01, y, -211.4], 60); await B.nap(4)`,
      14,
    );
  }
} finally {
  await b.close();
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED');
process.exit(bad ? 1 : 0);
