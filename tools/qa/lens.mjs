// The view behind him on foot in Sangar, filmed and measured: how much of the picture he fills, whether he stands in front of the way he goes, who walks through the picture, how the view answers the hand.
// node tools/qa/lens.mjs [street night corner room crowd fists falls drops fire carried wolf cloths ...] --out dir [--fps 10] [--size 960x540] [--set '{"walk":[50,3.3]}': other numbers for VIEW]   needs a running game: URL_BASE, else port 5199
//   <scene>/00012.jpg  whole screens; numbers.json  for each scene: he (width, height, middle, head of the picture), hides (how much he covers while he walks: of the wolf 5 m ahead, of a man 15 and 30 m ahead), others (share of the picture people fill who are nearer than he), way (m), calm (largest turn of the view that no hand made, degrees a second)
// --query 'v=old': the view of the old missions, the same films to compare; --free: as free play has set it up by itself
// The clock is moved by hand, 60 steps a second: the same film on a slow computer. BLIND=1 for numbers alone. On a free Mac: npm run cloud -- --mac <branch> "lens.mjs street night"
import fs from 'fs';
import path from 'path';
import { clock } from './clock.mjs';
import { launch } from './browser.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  OUT = path.resolve(opt('--out', 'out')),
  FPS = +opt('--fps', 10),
  [W, H] = opt('--size', '960x540').split('x').map(Number),
  SET = JSON.parse(opt('--set', '{}')),
  BLIND = !!process.env.BLIND,
  FREE = av.includes('--free'),
  names = av.filter((a, i) => !a.startsWith('--') && !(av[i - 1] ?? '').startsWith('--'));

async function stage([SET, FREE]) {
  const g = window.__game,
    I = g.input,
    P = g.player,
    C = P.camera,
    V3 = P.position.constructor,
    THREE = window.THREE ?? (await import('/node_modules/three/build/three.module.js')),
    { next } = await import('/src/core/next.ts'),
    { VIEW } = await import('/src/combat/view/link.ts'),
    { combat } = await import('/src/combat/index.ts'),
    { VIEWS } = await import('/src/actors/view_walk.ts').catch(() => ({}));
  Object.assign(VIEW, SET);
  if (VIEWS) Object.assign(VIEWS, SET);
  if (!FREE) next.use(g, true);
  g.vehicles.setTraffic?.(0);
  const held = new Set(),
    keys = (l) => {
      for (const k of [...held]) if (!l.includes(k)) (held.delete(k), I.sim(k, false));
      for (const k of l) if (k && !held.has(k)) (held.add(k), I.sim(k, true));
    };
  let hand = 0;
  /** [[from second, keys, degrees a second to the right, degrees a second up, buttons]]: the hand speeds up and slows down like a hand */
  const plan = (l) => {
    let vx = 0,
      vy = 0,
      was = '';
    return (s) => {
      let r = l[0];
      for (const q of l) if (s >= q[0]) r = q;
      keys((r[1] ?? '').split(' ').filter(Boolean));
      vx += ((r[2] ?? 0) - vx) * 0.18;
      vy += ((r[3] ?? 0) - vy) * 0.18;
      hand = Math.hypot(vx, vy);
      const k = 1 / 60 / 57.3 / (0.0021 * (g.settings.sens || 1));
      I.mouse.dx += vx * k;
      I.mouse.dy -= vy * k;
      const b = r[4] ?? '';
      I.mouse.right = b.includes('aim');
      if (b.includes('hit') && !was.includes('hit')) I.mouse.leftHit = true;
      was = b;
    };
  };
  const at = (x, z, yaw) => (P.teleport(x, z, yaw), C.reset(yaw)),
    /** a place `f` metres ahead of him and `l` to his left */
    place = (l, f) => [P.position.x + Math.sin(C.yaw) * f + Math.cos(C.yaw) * l, P.position.z + Math.cos(C.yaw) * f - Math.sin(C.yaw) * l],
    beside = (l, f) => { const [x, z] = place(l, f); return g.npcs.spawn({ model: 'man_a', look: 60, x, z, yaw: C.yaw + Math.PI, id: 'lens' + l + f, story: true }); },
    road = (x, z, X, Z) => {
      const [a, b] = g.vehicles.route({ x, y: 0, z }, { x: X, y: 0, z: Z }),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      at(a[0], a[1], yaw);
    },
    hour = (h) => (g.sky.set(h), (g.sky.frozen = true)),
    men = (n, r, hostile) => {
      const p = P.position;
      for (let i = 0; i < n; i++) {
        const a = C.yaw + (i - (n - 1) / 2) * 0.7,
          c = g.npcs.spawn({ model: i % 2 ? 'looter_a' : 'looter_b', x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r, yaw: a + Math.PI, id: 'lens' + i, story: true, health: 90 });
        if (hostile) c.setHostile(true, { aggro: 40 });
      }
    };
  const dies = async (draw) => (hour(10), road(300, -240, 700, -262), await combat(g).guns.give('enfield', { draw })),
    shot = () => {
      let done = false;
      return (s) => {
        if (done || s < 1) return;
        done = true;
        const by = combat(g).me,
          at = by.chest(new V3());
        P.health = 5;
        by.take({ at, dir: new V3(-Math.sin(C.yaw), 0, -Math.cos(C.yaw)), zone: 'chest', bone: 'Spine2', damage: 90, power: 1.2, by: null });
      };
    };
  let fires = null;
  const burns = async () => {
    hour(22);
    road(300, -240, 700, -262);
    const { Fires } = await import('/src/world/fire.ts'),
      p = P.position,
      at = (m, s) => ({ x: p.x + Math.sin(C.yaw) * m - Math.cos(C.yaw) * s, z: p.z + Math.cos(C.yaw) * m + Math.sin(C.yaw) * s, size: 1.6, wide: 1.5, smoke: 1 });
    fires ??= new Fires(g);
    for (const [m, s] of [[-1.6, 0.3], [-1.8, -0.7], [6, 1.5]]) fires.add(at(m, s));
  };
  const HIDE = [-321.87, -165.31, 1.551];
  /** stand, walk, look round, run, stop, turn back */
  const tour = [[0, ''], [1, 'KeyW'], [3, 'KeyW', 35], [4.2, 'KeyW', -45], [5.4, 'KeyW'], [6.4, 'KeyW ShiftLeft'], [8.4, 'KeyW ShiftLeft', 40], [9.4, 'KeyW ShiftLeft', -30], [10.4, ''], [11.4, 'KeyD'], [12.6, 'KeyS'], [13.8, 'KeyW', 0, -12], [14.8, 'KeyW', 0, 18], [15.8, '']];
  const S = {
    street: { secs: 16.5, set: () => (hour(10), road(60, -232, 700, -262)), hands: () => plan(tour) },
    night: { secs: 16.5, set: () => (hour(22), road(60, -232, 700, -262)), hands: () => plan(tour) },
    /** along the shop fronts, close to the wall, and round a corner */
    corner: { secs: 11, set: () => (hour(10), road(420, -262, 60, -232)), hands: () => plan([[0, ''], [0.6, 'KeyW KeyD'], [2.4, 'KeyW'], [4, 'KeyW', -80], [5.1, 'KeyW'], [6.4, 'KeyW', 90], [8.2, 'KeyW'], [9.6, '', 110], [10.6, '']]) },
    crouch: { secs: 9, set: () => (hour(22), road(300, -240, 700, -262)), hands: () => plan([[0, ''], [0.5, 'KeyC'], [0.7, ''], [1.4, 'KeyW'], [4, 'KeyW', 40], [5, 'KeyW KeyA'], [6.4, 'KeyC KeyW'], [6.6, 'KeyW ShiftLeft'], [8.4, '']]) },
    /** crouched behind the wall of mission one, while the trucks pass beyond its corner */
    hide: { secs: 5, set: () => { hour(22); const [x, z, y] = HIDE; at(x, z, y); }, hands: () => plan([[0, ''], [0.3, 'KeyC'], [0.5, '']]) },
    /** the tea house: in, round, along the wall */
    room: { secs: 12, set: () => { hour(20); const h = g.world.halls.find((q) => q.kind === 'teahouse') ?? g.world.halls[0]; P.teleport(h.x, h.z, 0, h.y); C.reset(0); }, hands: () => plan([[0, ''], [0.8, '', 60], [2.8, 'KeyW'], [4, 'KeyW', 70], [6, 'KeyS'], [7, 'KeyA', -60], [8.6, 'KeyD'], [10, '', 90], [11.4, '']]) },
    fists: { secs: 12, set: () => (hour(10), road(300, -240, 700, -262), men(2, 4, true)), hands: () => { const p = plan([[0, ''], [0.6, 'KeyW'], [1.4, '', 0, 0, 'hit'], [1.8, ''], [2.2, '', 0, 0, 'hit'], [2.7, ''], [3.1, 'KeyA', 30, 0, 'hit'], [3.6, 'KeyA', 30], [4.4, '', 0, 0, 'hit'], [5, 'KeyQ'], [6, '', 40, 0, 'hit'], [6.5, 'KeyW', 0], [7.2, '', 0, 0, 'hit'], [7.8, ''], [8.4, '', 0, 0, 'hit'], [9, 'KeyS'], [10.4, '']]); return (s) => (p(s), (P.health = Math.max(P.health, 60))); } },
    /** dies with the rifle on his back, and with it in his hands */
    falls: { secs: 4, set: () => dies(false), hands: () => shot() },
    drops: { secs: 4, set: () => dies(true), hands: () => shot() },
    /** crouches with a blaze between him and the view, and one ahead of him */
    fire: { secs: 5, set: () => burns(), hands: () => plan([[0, ''], [0.5, 'KeyC'], [0.7, ''], [3, 'KeyW']]) },
    /** somebody with a melon walks through between the lens and him */
    carried: { secs: 5, set: () => { hour(10); road(60, -232, 700, -262); const n = (S.carried.man = beside(2.2, -1.7)), o = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), new THREE.MeshStandardMaterial({ color: 0x3f6b2a })); n.root.add(o); g.engine.adopt(o); n.held = { o, k: 'both', off: new THREE.Matrix4() }; }, hands: () => (S.carried.man.walkTo?.(...place(-3, -1.7)), plan([[0, '']])) },
    /** Gorgak stands before the lens, then goes to him */
    wolf: { secs: 5, set: async () => { hour(10); road(60, -232, 700, -262); const { Wolf, wolfFile } = await import('/src/world/animals/wolf.ts'), { beasts } = await import('/src/actors/view_clear.ts'), w = (S.wolf.w = new Wolf(await wolfFile(g))), [x, z] = place(-0.2, -3.2); w.ground = (a, b, y) => g.world.floorAt(a, b, y); g.scene.add(w.root); g.engine.adopt(w.root); beasts.add(w); w.put(x, z, C.yaw + 0.5, g.world.floorAt(x, z)); }, hands: () => { const w = S.wolf.w, p = plan([[0, '']]); return (s) => { p(s); const [x, z] = place(-0.2, -3.2 + Math.max(0, s - 1.5) * 1.1); w.put(x, z, C.yaw + 0.5, g.world.floorAt(x, z)); w.step(1 / 60); }; } },
    /** along the shirts that hang before a shop */
    cloths: { secs: 5, set: () => (hour(10), at(156.94, -216.37, 1.55)), hands: () => plan([[0, ''], [0.4, 'KeyW'], [2.8, '', 30], [3.6, '', -40], [4.6, '']]) },
    /** along the pillars before the shops, while the view turns */
    posts: { secs: 4.6, set: () => { hour(10); road(110, -230, 150, -230); const [x, z] = place(-6, 0); at(x, z, C.yaw); }, hands: () => plan([[0, 'KeyW', 70], [1.2, 'KeyW'], [2.4, 'KeyW', -70], [3.6, 'KeyW']]) },
    /** into a car, another view there, away, and out of it again */
    car: { secs: 12, set: () => { hour(10); road(420, -262, 700, -262); const [x, z] = place(-1.9, 0.4); g.vehicles.spawn('corolla', { x, z, yaw: C.yaw, id: 'lens', story: true }); }, hands: () => plan([[0, ''], [0.3, 'KeyE'], [0.5, ''], [3.4, 'KeyV'], [3.5, ''], [4, 'KeyW'], [7, 'KeyS'], [8.4, ''], [8.8, 'KeyE'], [9, ''], [11, 'KeyW']]) },
    /** somebody walks beside him, in front of him and between him and the view */
    crowd: { secs: 9, set: () => { hour(22); road(60, -232, 700, -262); const p = P.position, s = Math.sin(C.yaw), c = Math.cos(C.yaw); S.crowd.men = [[1.2, -1.4], [-1.1, -2.2], [0.5, -3], [-0.4, 2]].map(([l, f], i) => g.npcs.spawn({ model: 'man_a', look: 60 + i, x: p.x + s * f - c * l, z: p.z + c * f + s * l, yaw: C.yaw, id: 'lens' + i, story: true })); }, hands: () => { const p = plan([[0, ''], [1.2, 'KeyW'], [3.6, 'KeyW', 60], [4.8, 'KeyW', -60], [6, ''], [6.8, '', 100], [8.2, '']]); let i = 0; return (s) => { p(s); if (i++ % 30 === 0) for (const m of S.crowd.men) { const a = C.yaw, f = -0.6 + 1.4 * Math.sin(s + m.position.x); m.walkTo?.(P.position.x + Math.sin(a) * f, P.position.z + Math.cos(a) * f); } }; } },
  };
  const a = new V3(),
    BONES = ['Head', 'Neck', 'Pelvis', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Calf', 'L_Foot', 'R_Calf', 'R_Foot'],
    cam = g.camera,
    boxOf = (who) => {
      const b = { x0: 9, x1: -9, y0: 9, y1: -9, n: 0 };
      for (const q of BONES) {
        if (!who.rig?.bone(q, a)) continue;
        if (q === 'Head') a.y += 0.16;
        const d = a.distanceTo(cam.position);
        a.project(cam);
        if (a.z > 1) continue;
        const r = 0.11 / d / Math.tan((cam.fov * Math.PI) / 360);
        b.x0 = Math.min(b.x0, a.x - r / cam.aspect);
        b.x1 = Math.max(b.x1, a.x + r / cam.aspect);
        b.y0 = Math.min(b.y0, a.y - r);
        b.y1 = Math.max(b.y1, a.y + r);
        b.n++;
      }
      return b.n ? { x0: (b.x0 + 1) / 2, x1: (b.x1 + 1) / 2, top: (1 - b.y1) / 2, low: (1 - b.y0) / 2 } : null;
    },
    /** his body between the view and a place: limbs as thick lines, metres */ LIMBS = [['Head', 'Head', 0.13], ['Neck', 'Pelvis', 0.2], ['L_UpperArm', 'L_Forearm', 0.07], ['R_UpperArm', 'R_Forearm', 0.07], ['L_Forearm', 'L_Hand', 0.06], ['R_Forearm', 'R_Hand', 0.06], ['L_Thigh', 'L_Calf', 0.1], ['R_Thigh', 'R_Calf', 0.1]],
    line = new THREE.Line3(),
    limb = new THREE.Line3(),
    u = new V3(),
    w = new V3(),
    covers = (x, y, z) => {
      line.set(cam.position, a.set(x, y, z));
      return LIMBS.some(([p, q, r]) => {
        P.rig.bone(p, limb.start);
        P.rig.bone(q, limb.end);
        let d = 9;
        for (let i = 0; i <= 8; i++) {
          limb.at(i / 8, u);
          line.closestPointToPoint(u, true, w);
          d = Math.min(d, u.distanceTo(w));
        }
        return d < r;
      });
    },
    clip = (x) => Math.max(0, Math.min(1, x)),
    part = (b) => (b ? (clip(b.x1) - clip(b.x0)) * (clip(b.low) - clip(b.top)) : 0);
  let yaw = 0,
    pitch = 0;
  window.__lens = {
    names: Object.keys(S),
    secs: (n) => S[n].secs,
    set: async (n) => {
      await S[n].set();
      window.__lens.go = null;
    },
    start: (n) => {
      const h = S[n].hands();
      window.__lens.go = (s) => (fires?.update(1 / 60), h(s));
    },
    /** the numbers of this picture */
    read: () => {
      cam.updateMatrixWorld();
      const he = boxOf(P),
        dir = cam.getWorldDirection(new V3()),
        y = Math.atan2(dir.x, dir.z),
        p = Math.asin(dir.y),
        by = (Math.hypot(Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)), p - pitch) * 57.3 * 60).toFixed(1);
      yaw = y;
      pitch = p;
      const spot = (m, lo = 0.15, step = 0.38) => {
          const X = P.position.x + Math.sin(C.yaw) * m,
            Z = P.position.z + Math.cos(C.yaw) * m;
          const F = g.world.floorAt(X, Z);
          let hid = 0;
          for (let i = 0; i < 5; i++) for (let k = -1; k <= 1; k++) hid += covers(X - Math.cos(C.yaw) * k * 0.2, F + lo + i * step, Z + Math.sin(C.yaw) * k * 0.2) / 15;
          a.set(X, g.world.floorAt(X, Z) + 1.2, Z).project(cam);
          const x = (a.x + 1) / 2,
            t = (1 - a.y) / 2;
          return [+x.toFixed(3), +t.toFixed(3), +hid.toFixed(2)];
        },
        d = cam.position.distanceTo(P.position);
      return {
        he,
        wolf: spot(5, 0.2, 0.15),
        near: spot(15),
        far: spot(30),
        turn: +by,
        hand: +hand.toFixed(1),
        d: +d.toFixed(2),
        up: +(cam.position.y - P.position.y).toFixed(2),
        fov: +cam.fov.toFixed(1),
        v: +Math.hypot(P.velocity.x, P.velocity.z).toFixed(2),
        others: +g.npcs.list
          .filter((q) => q.rig && q.position.distanceTo(cam.position) < d + 0.3 && q.position.distanceTo(cam.position) < 4)
          .reduce((n, q) => Math.max(n, q.rig.root.visible ? part(boxOf(q)) : 0), 0)
          .toFixed(3),
      };
    },
    stop: () => {
      keys([]);
      I.mouse.right = false;
      for (const c of g.npcs.list.filter((c) => /^lens/.test(c.id))) c.remove?.();
      combat(g).clear();
      P.heal?.(1000);
    },
  };
}

fs.mkdirSync(OUT, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.on('pageerror', (e) => console.log('ERROR', e.message));
p.on('console', (m) => m.type() === 'error' && console.log('error:', m.text().slice(0, 300)));
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10&quality=${opt('--quality', 'high')}&${opt('--query', '')}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { timeout: 900000, polling: 500 });
told('ready');
await p.evaluate(stage, [SET, FREE]);
await p.evaluate(async () => {
  const e = __game.engine;
  e.dynamic = false;
  e.__draw = e.render.bind(e);
  e.render = (...a) => e.__on && e.__draw(...a);
  await __clock.take();
});
const all = await p.evaluate(() => __lens.names),
  out = {},
  every = Math.round(60 / FPS),
  r3 = (n) => +n.toFixed(3);
const none = names.filter((n) => !all.includes(n));
if (none.length) {
  console.log(`No such scene: ${none.join(' ')}. There are: ${all.join(' ')}`);
  process.exit(1);
}
for (const n of names.length ? names : all) {
  const dir = path.join(OUT, n);
  fs.mkdirSync(dir, { recursive: true });
  await p.evaluate(async (n) => {
    await __lens.set(n);
    for (let i = 0; i < 120; i++) await __clock.step();
    __lens.start(n);
  }, n);
  const N = Math.round((await p.evaluate((n) => __lens.secs(n), n)) * 60),
    l = [];
  for (let i = 0; i < N; i += every) {
    l.push(
      ...(await p.evaluate(
        async ([i, every, pic]) => {
          const r = [];
          for (let k = 0; k < every; k++) {
            __game.engine.__on = pic && k === every - 1;
            await __clock.step(() => __lens.go((i + k) / 60), () => r.push(__lens.read()));
          }
          return r;
        },
        [i, every, !BLIND],
      )),
    );
    if (!BLIND) await p.screenshot({ path: path.join(dir, String(i / every).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 85 });
  }
  await p.evaluate(() => __lens.stop());
  const mid = (f, q = 0.5, m = l) => {
      const s = m.map(f).filter((x) => x !== undefined && Number.isFinite(x)).sort((a, b) => a - b);
      return s.length ? r3(s[Math.floor(q * (s.length - 1))]) : null;
    },
    H = l.filter((q) => q.he),
    walk = H.filter((q) => q.v > 1);
  out[n] = {
    he: { wide: mid((q) => q.he.x1 - q.he.x0, 0.5, H), high: mid((q) => q.he.low - q.he.top, 0.5, H), middle: mid((q) => (q.he.x0 + q.he.x1) / 2, 0.5, H), head: mid((q) => q.he.top, 0.5, H), feet: mid((q) => q.he.low, 0.5, H) },
    hides: { wolf: r3(walk.reduce((n, q) => n + q.wolf[2], 0) / (walk.length || 1)), m15: r3(walk.reduce((n, q) => n + q.near[2], 0) / (walk.length || 1)), m30: r3(walk.reduce((n, q) => n + q.far[2], 0) / (walk.length || 1)) },
    others: { worst: mid((q) => q.others, 1), much: r3(l.filter((q) => q.others > 0.2).length / l.length) },
    d: [mid((q) => q.d, 0.05), mid((q) => q.d), mid((q) => q.d, 0.95)],
    up: mid((q) => q.up),
    fov: [mid((q) => q.fov, 0), mid((q) => q.fov, 1)],
    calm: mid((q) => (q.hand < 0.5 ? q.turn : undefined), 0.99),
  };
  told(n, JSON.stringify(out[n]));
  fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify(l));
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(out, null, 1));
}
await b.close();
process.exit(0);
