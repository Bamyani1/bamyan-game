// Films short upright clips of the running game for social media, frame by frame, with the clock moved by hand: the same film on a slow computer.
// node tools/qa/clips.mjs <cliff|wolf|stars|buggy|fire|city|wild>[.shot+shot] --out out [--size 1080x1920] [--fps 60] [--quality ultra] [--src <commit>] [--clean: Kabul's clean streets] [--final: lossless pictures and file, for the version that is posted; try 1440x2560] [--blur: four pictures in one, moving things smear; four times the wait]   needs npm run dev on port 5199
//   <clip>_<shot>.mp4 without sound, <clip>_<shot>.json: what the game asked of its mixer, for sound.mjs --log.   --src: src and public of another commit
// On a free Mac: npm run cloud -- --mac <branch> "clips.mjs wolf --out out". Cut, captions and sound: tools/clips/cut.py
import fs from 'fs';
import path from 'path';
import { execSync, spawn } from 'child_process';
import { clock } from './clock.mjs';
process.env.LONG ??= '38';
const { launch } = await import('./browser.mjs');
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  [clip, only] = av[0].split('.'),
  OUT = path.resolve(opt('--out', 'out')),
  [W, H] = opt('--size', '1080x1920').split('x').map(Number),
  FPS = +opt('--fps', 60),
  EVERY = Math.round(60 / FPS),
  sh = (c) => execSync(c, { stdio: ['ignore', 'inherit', 'inherit'] });
fs.mkdirSync(OUT, { recursive: true });
if (opt('--src')) sh(`git fetch -q --depth 1 origin ${opt('--src')} && git checkout -q FETCH_HEAD -- src public`);
try {
  execSync('ffmpeg -version', { stdio: 'ignore' });
} catch {
  sh('HOMEBREW_NO_AUTO_UPDATE=1 brew install -q ffmpeg > /dev/null');
}
const QUERY = { fire: 'mission=s01_night&step=3', stars: 't=22', city: 'city=kabul&t=6', wild: 't=6' },
  FINAL = av.includes('--final'), BLUR = av.includes('--blur') ? 4 : 1, CLEAN = av.includes('--clean') ? '&clean' : '';

/** In the page: every clip as a list of shots. `set` prepares, `each` runs before every step, `cam` places the camera, `hour` moves the sun or the stars. */
function stage() {
  const g = window.__game,
    P = g.player,
    I = g.input,
    c = g.camera,
    e = g.engine,
    step = (n, f) => (async () => { for (let i = 0; i < n; i++) await window.__clock.step(f && (() => f(i / 60))); })(),
    mix = (a, b, k) => a + (b - a) * k,
    ease = (k) => k * k * (3 - 2 * k),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    ground = (x, z) => Math.max(g.world.heightAt(x, z), g.world.lakeLevel?.(x, z) ?? -1e9),
    keys = (...on) => ['KeyW', 'KeyA', 'KeyD', 'ShiftLeft'].forEach((k) => I.sim(k, on.includes(k)));
  /** from one view to another, [x, metres up, z, look x, metres up, look z, angle] */
  const glide = (a, b) => (k) => {
    const v = a.map((n, i) => mix(n, b[i], k));
    c.position.set(v[0], mix(ground(a[0], a[2]) + a[1], ground(b[0], b[2]) + b[1], k), v[2]);
    c.fov = v[6];
    c.lookAt(v[3], mix(ground(a[3], a[5]) + a[4], ground(b[3], b[5]) + b[4], k), v[5]);
  };
  /** beside something that moves: [ahead, left, up, look ahead, look left, look up, angle]; its height and its way are smoothed */
  const beside = (at, yaw, a, b = a) => {
    let y = null, w = 0;
    return (k) => {
      const p = at(), t = yaw();
      if (y === null) [y, w] = [p.y, t];
      y += (p.y - y) * 0.12;
      w += wrap(t - w) * 0.05;
      const v = a.map((n, i) => mix(n, b[i], ease(k))), s = Math.sin(w), n = Math.cos(w);
      c.position.set(p.x + s * v[0] + n * v[1], y + v[2], p.z + n * v[0] - s * v[1]);
      c.position.y = Math.max(c.position.y, ground(c.position.x, c.position.z) + 0.25);
      c.fov = v[6];
      c.lookAt(p.x + s * v[3] + n * v[4], y + v[5], p.z + n * v[3] - s * v[4]);
    };
  };
  const put = (x, z, yaw) => { P.teleport(x, z, yaw); P.camera.yaw = yaw; P.camera.pitch = -0.1; };
  const settle = async () => { for (let i = 0; i < 80 && (i < 4 || window.__valley?.busy); i++) { await step(6); await new Promise((r) => window.__clock.real.st(r, 100)); } };

  /* Arman and Gorgak run west below the cliff */
  const WAY = [[-660, -566], [-672, -560], [-700, -560], [-740, -568], [-775, -574], [-795, -582], [-812, -600]];
  let leg = 1, dog = null;
  const run = () => {
    const p = P.position;
    while (leg < WAY.length - 1 && Math.hypot(WAY[leg][0] - p.x, WAY[leg][1] - p.z) < 3) leg++;
    P.camera.yaw += wrap(Math.atan2(WAY[leg][0] - p.x, WAY[leg][1] - p.z) - P.camera.yaw) * 0.08;
    keys('KeyW', 'ShiftLeft');
  };
  const pair = (k) => () => { const q = dog.position, p = P.position; return { x: mix(p.x, q.x, k), y: p.y, z: mix(p.z, q.z, k) }; };
  const heading = () => P.root.rotation.y;
  const start = (from) => async () => {
    g.missions.life.pack.take();
    for (let i = 0; i < 80 && !(dog = g.missions.life.pack.wolf); i++) { await step(6); await new Promise((r) => window.__clock.real.st(r, 100)); }
    const [a, b] = [WAY[from], WAY[from + 1]], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    leg = from + 1;
    put(a[0], a[1], yaw);
    dog.body.put(a[0] + 1.4, a[1] - 1.3, yaw);
    dog.heel();
    await settle();
    put(a[0], a[1], yaw);
    dog.body.put(a[0] + 1.4, a[1] - 1.3, yaw);
    await step(130, run);
  };

  /* the buggy */
  let car = null, line = 0;
  const ride = async (x, z, yaw, before, hands) => {
    put(x, z, yaw);
    await settle();
    car?.remove?.();
    car = g.vehicles.spawn('hilux', { x, z, yaw, look: 'buggy', id: 'film', color: 0xa8321f });
    g.vehicles.enter(car);
    line = yaw;
    await step(before, hands);
  };
  const steer = (to) => { const d = wrap(to - car.yaw); keys('KeyW', d > 0.05 ? 'KeyA' : '', d < -0.05 ? 'KeyD' : ''); };
  const straight = () => steer(line);
  const on = () => car.position, nose = () => car.yaw;
  const still = (x, z, yaw) => async () => { put(x, z, yaw); keys(); await settle(); };

  /* the burning street of the first night */
  const TO_HIM = [[-168, -121], [-150, -134], [-138, -143.5], [-131, -149]], STREET = [[-168, -121], [-150, -133], [-138, -140.5], [-126, -147], [-110, -158], [-94, -170]];
  const dash = (l) => () => {
    const p = P.position, to = l.find(([x]) => x > p.x + 2);
    if (!to) return keys();
    P.camera.yaw += wrap(Math.atan2(to[0] - p.x, to[1] - p.z) - P.camera.yaw) * 0.12;
    keys('KeyW', 'ShiftLeft');
  };

  /* Kabul. Jada-e Maiwand runs from [3574, 1212] over [4200, 1143] to the tower at [4547, 1118]; the camera hangs above the cars. He waits behind it, so that the street around it has its people and traffic. */
  const aside = (x, z) => { for (let r = 0; r < 24; r += 2) for (let a = 0; a < 6.2; a += 0.785) { const X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (g.world.isClear(X, Z, 1) && (g.world.roadAt?.(X, Z) ?? 0) < 0.3) return [X, Z]; } return [x, z]; };
  const town = (x, z, wait = 420) => async () => { put(x, z, 0); keys(); await settle(); put(...aside(x, z), 0); await step(wait); await settle(); };

  /* lightning at these seconds of a storm shot, the bolt itself where the camera looks (angle on the ground) */
  const bolts = (where, ...at) => (s) => { const A = window.__air; if (!A) return; if (s < 0.05) A.n = 0; if (A.n < at.length && s >= at[A.n]) { A.bolt.wait = 0; A.n++; A.hit = 1; } else if (A.hit) { A.hit = 0; A.bolt.k = 1; A.bolt.near = true; g.sky.strike(where + (A.n % 2 ? 0.12 : -0.1), 1, 7 * A.n); } };
  /* a rider far off, below the empty niche */
  const TRACK = [[-743, -516], [-978, -708]]; /* away from the camera, towards the niche */
  let steed = null;
  const HEAD = Math.atan2(TRACK[1][0] - TRACK[0][0], TRACK[1][1] - TRACK[0][1]);
  const gallop = () => { const p = steed.p; P.camera.yaw += wrap(Math.atan2(TRACK[1][0] - p.x, TRACK[1][1] - p.z) - P.camera.yaw) * 0.08; keys('KeyW', 'ShiftLeft'); };
  const mounted = async () => {
    const H = window.__horses, [a, b] = TRACK, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    put(a[0], a[1], yaw);
    await settle();
    if (!H.file) await H.load();
    if (steed) H.remove(steed);
    steed = H.add({ x: a[0], z: a[1], yaw, story: true, stand: true });
    put(a[0] + 1.2, a[1], yaw);
    await H.board(steed, true);
    await step(100, gallop);
  };

  const CLIPS = {
    cliff: [
      { name: 'arman', secs: 5.5, hour: [4.8, 5.45], set: still(-1000, -599, Math.PI), each: () => keys('KeyW'), cam: () => (k) => { const p = P.position, y = ground(-1000, -606); c.position.set(-1003, y + mix(1.1, 2.4, ease(k)), p.z + 9.5); c.position.y = Math.max(c.position.y, ground(-1003, p.z + 9.5) + 1); c.fov = 60; c.lookAt(-982, ground(-982, -718) + 21, -718); } },
      { name: 'fields', secs: 4.5, hour: [4.9, 5.55], free: true, set: still(-706, -470, -2.4), cam: () => glide([-700, 7, -474, -978, -1, -708, 22], [-712, 18, -486, -978, -2, -708, 21]) },
      { name: 'valley', secs: 4.5, hour: [4.95, 5.5], free: true, set: still(-1004, -640, 0), cam: () => glide([-1004, 44, -722, -985, 26, -300, 70], [-1000, 38, -700, -950, 24, -300, 66]) },
    ],
    wolf: [
      { name: 'front', secs: 3.6, hour: [18.1, 18.12], set: start(1), each: run, cam: () => beside(pair(0.5), heading, [4.2, 2.6, 0.55, 0, 0, 0.95, 52], [3.4, 1.7, 0.5, 0, 0, 0.9, 52]) },
      { name: 'close', secs: 3, hour: [18.14, 18.16], set: start(1), each: run, cam: () => beside(pair(0.85), heading, [2.5, 2, 0.4, 0, 0, 0.62, 56], [1.9, 2.3, 0.42, 0.1, 0, 0.62, 56]) },
      { name: 'side', secs: 3.4, hour: [18.2, 18.22], set: start(2), each: run, cam: () => beside(pair(0.5), heading, [0.4, 4.6, 0.55, 0.3, 0, 1.3, 58], [1.4, 4.4, 0.6, 0.3, 0, 1.3, 58]) },
      { name: 'sun', secs: 4, hour: [18.28, 18.3], set: start(2), each: run, cam: () => beside(pair(0.5), heading, [-3.6, 0.2, 0.7, 3, 0, 1.25, 58], [-5.4, 0.2, 1.3, 3, 0, 1.6, 58]) },
    ],
    stars: [
      { name: 'lake', secs: 6, hour: [22.5, 23.6], free: true, set: still(1640, 17720, 0), cam: () => glide([1600, 0.7, 17800, 1380, 130, 18500, 74], [1600, 2.6, 17800, 1380, 165, 18500, 72]) },
      { name: 'boats', secs: 5, hour: [22.9, 23.5], free: true, set: still(920, 18680, 0), cam: () => glide([912, 5, 18686, 830, 58, 18990, 72], [902, 9, 18692, 826, 72, 18990, 72]) },
      { name: 'swans', secs: 5, hour: [23, 23.5], free: true, set: still(859, 18728, 0), cam: () => glide([853, 1.5, 18739, 840, 7, 18762, 70], [848, 2.5, 18735.5, 836, 9, 18762, 70]) },
    ],
    buggy: [
      { name: 'jump', secs: 3.4, hour: [17.35, 17.36], set: () => ride(-1205.33, -470.2, 3.29, 390, straight), each: straight, cam: () => () => { const p = car.position; c.position.set(-1221, ground(-1221, -601) + 0.7, -601); c.fov = 58; c.lookAt(p.x, p.y + 0.9, p.z); } },
      /* bare ground all the way, nobody's field */
      { name: 'side', secs: 3.4, hour: [17.5, 17.51], set: () => ride(-1254.71, -595.81, 1.49, 130, straight), each: straight, cam: () => beside(on, nose, [0.2, -6.6, 0.7, 0.3, 0, 1.7, 58], [2.4, -6, 0.6, 0.3, 0, 1.7, 58]) },
      { name: 'front', secs: 3, hour: [17.55, 17.56], set: () => ride(-1094.17, -593.5, 5.4, 100, straight), each: straight, cam: () => beside(on, nose, [7, 1.6, 0.6, 0, 0, 1.7, 54], [6, 2.6, 0.55, 0, 0, 1.7, 54]) },
      { name: 'chase', secs: 4.4, hour: [17.6, 17.61], set: () => ride(-1304.19, -542.11, 2, 120, straight), each: straight, cam: () => beside(on, nose, [-7, 0.8, 1.6, 6, 0, 2.6, 60], [-12, 2.5, 4, 10, 0, 4, 58]) },
      { name: 'dust', weather: 'dust', secs: 4.4, hour: [17.6, 17.61], set: () => ride(-1304.19, -542.11, 2, 120, straight), each: straight, cam: () => beside(on, nose, [-7, 0.8, 1.6, 6, 0, 2.6, 60], [-12, 2.5, 4, 10, 0, 4, 58]) },
    ],
    city: [
      /* over the middle row of the street, where no car passes under the lens */
      { name: 'dawn', secs: 5.5, hour: [5.6, 5.85], free: true, warm: 300, set: town(4165, 1175), cam: () => glide([4200.3, 4.2, 1143, 4500, 6, 1120, 46], [4206, 5, 1142.6, 4500, 7, 1120, 44]) },
      { name: 'dome', secs: 4.5, hour: [6.35, 6.5], free: true, warm: 300, set: town(4580, 925), cam: () => glide([4560, 10, 907, 4453, 13, 903, 50], [4556, 11.5, 907, 4453, 14, 903, 49]) },
      { name: 'hill', secs: 4.5, /* the far ground takes its light in steps: the sun nearly stands, or the hill jumps from shade to light */ hour: [7.8, 7.82], free: true, /* three seconds after the camera has come, the far hill gets its fine ground, with one picture of no ground between: look on for five before filming */ warm: 300, set: town(3590, 1235), cam: () => glide([3574, 14, 1212, 2300, 112, 500, 28], [3572, 15.5, 1211, 2300, 118, 500, 27.5]) },
      { name: 'storm', secs: 6, hour: [18.8, 19.0], free: true, warm: 300, weather: 'storm', each: bolts(3.02, 0.7, 3.2), set: town(4237, 1173), cam: () => glide([4200.3, 4.2, 1143, 3900, 6, 1180, 46], [4195.3, 5.4, 1143.6, 3900, 8, 1180, 48]) },
      { name: 'dusk', secs: 7, hour: [18.95, 19.4], free: true, warm: 300, set: town(4237, 1173), cam: () => glide([4200.3, 4.2, 1143, 3900, 6, 1180, 46], [4195.3, 5.4, 1143.6, 3900, 8, 1180, 48]) },
    ],
    wild: [
      /* with the rider, the cliff ahead of him */ { name: 'ride', secs: 4.5, hour: [5.3, 5.5], set: mounted, each: gallop, cam: () => beside(() => steed.p, () => HEAD, [-6.5, 0.5, 1.7, 40, 0, 7, 50], [-5, -0.4, 1.5, 40, 0, 8, 50]) },
      { name: 'snow', secs: 4.5, hour: [9, 9.1], season: 'winter', weather: 'snow', set: mounted, each: gallop, cam: () => beside(() => steed.p, () => HEAD, [-7.5, -0.6, 1.9, 40, 0, 8, 50], [-5.5, 0.4, 1.5, 40, 0, 9, 50]) },
      { name: 'niche', secs: 5, hour: [5.0, 5.5], set: mounted, each: gallop, cam: () => glide([-700, 7, -474, -978, -6, -708, 22], [-703, 9, -477, -978, -6, -708, 21.5]) },
    ],
    fire: [
      /* the house goes up when he is 17 m from the man under the beam */ { name: 'blast', secs: 3.2, set: async () => { put(-176, -115, 2.4); await settle(); put(-176, -115, 2.4); for (let i = 0; i < 900 && Math.hypot(P.position.x + 125.9, P.position.z + 155.4) > 20.5; i++) await step(1, dash(TO_HIM)); }, each: dash(TO_HIM), cam: () => beside(() => P.position, heading, [-3.6, 1, 1.2, 8, -0.6, 2.8, 62], [-5.4, 1.2, 1.7, 8, -0.6, 3.2, 62]) },
      { name: 'people', secs: 5, set: async () => { put(-176, -115, 2.4); await settle(); put(-176, -115, 2.4); await step(130, dash(STREET)); }, each: dash(STREET), cam: () => beside(() => P.position, heading, [-3.6, 1, 1.2, 8, -0.6, 2.8, 62], [-5.4, 1.2, 1.7, 8, -0.6, 3.2, 62]) },
      { name: 'run', secs: 3.4, set: async () => { put(-170, -119, 2.2); await settle(); put(-170, -119, 2.2); await step(110, dash(STREET)); }, each: dash(STREET), cam: () => beside(() => P.position, heading, [4.6, 1.3, 0.7, 0, 0, 1.5, 54], [3.4, 0.6, 0.95, 0, 0, 1.5, 54]) },
      { name: 'above', secs: 5, free: true, set: async () => { put(-186, -104, 2.4); keys(); await settle(); }, cam: () => glide([-188, 2, -108, -118, 4, -160, 60], [-203, 17, -98, -112, 2, -165, 54]) },
    ],
  };

  /* the camera of a shot stands only for the picture; the game keeps its own, or his keys would turn with it */
  const draw = e.render.bind(e);
  let shot = null, look = null, late = 0, pic = false, t = 0;
  e.dynamic = false;
  e.film = true;
  const aim = (k) => { look(k); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  let part = 0;
  e.render = (dt) => {
    late += dt;
    if (!pic) return;
    /* the hero waits out of sight in a free shot: if a car touches him there, the red edge of his pain stays out of the film */ if (shot?.free) { const h = e.grade.uniforms.get('hurt'); if (h) h.value = 0; }
    if (!look || shot.free) draw(late);
    else {
      const was = [c.position.clone(), c.quaternion.clone(), c.fov];
      aim(part);
      draw(late);
      c.position.copy(was[0]);
      c.quaternion.copy(was[1]);
      c.fov = was[2];
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
    }
    late = 0;
  };
  const heal = g.sky.update.bind(g.sky);
  g.sky.update = (dt) => { if (!g.missions.active) P.health = P.maxHealth ?? 100; heal(dt); };
  window.__now = () => t;
  window.__film = {
    names: (n) => CLIPS[n].map((s) => [s.name, s.secs]),
    async open(n, i) {
      shot = CLIPS[n][i];
      look = null;
      P.camera.mode = 'follow';
      g.sky.frozen = n !== 'fire';
      if (n !== 'fire') { g.sky.force = shot.season ?? (n === 'city' ? null /* Kabul keeps its spring */ : 'summer'); g.sky.setWeather('clear', 0); }
      if (n === 'stars' && !g.world.atLakes) await window.__amir.load();
      if (shot.hour) g.sky.set(shot.hour[0], true);
      const kept = t;
      await shot.set?.();
      /* the weather comes when he stands: a storm's first bolt falls six seconds later */ if (shot.weather) g.sky.setWeather(shot.weather, 0);
      look = shot.cam();
      if (shot.free) { P.camera.mode = 'free'; aim(0); await settle(); }
      /* a few pictures nobody sees: shadows, lamps and late textures come in */ pic = true;
      /* a free camera also looks on until nothing has been loading for half a second: the near ground and houses come by where it stands */ for (let k = 0, calm = 0; k < 1500 && (k < (shot.warm ?? 6) || (shot.free && calm < 30)); k++) { await window.__clock.step(() => shot.each?.()); t += 1 / 60; if (shot.free) aim(0); calm = window.__valley?.busy ? 0 : calm + 1; }
      pic = false;
      return kept;
    },
    async frame(i, every, png, sub) {
      const u = [];
      for (let j = 0; j < every; j++) {
        const s = (i * every + j) / 60, n = j === every - 1 ? sub : 1;
        pic = j === every - 1;
        /* sub pictures share one sixtieth of a second; ffmpeg lays them over each other */ for (let k = 0; k < n; k++) {
          part = Math.min(1, (s + k / n / 60) / shot.secs);
          await window.__clock.step(() => {
            if (!k) { if (shot.hour && (i * every + j) % 2 === 0) g.sky.set(mix(...shot.hour, part), true); shot.each?.(s); }
            if (shot.free) aim(part);
          }, () => { if (pic) u.push((png ? e.canvas.toDataURL('image/png') : e.canvas.toDataURL('image/jpeg', 0.95)).split(',')[1]); }, 1000 / 60 / n);
          t += 1 / 60 / n;
        }
      }
      pic = false;
      return u;
    },
    ears: () => window.__ears ?? [],
    now: () => t,
  };
}

const ears = fs.readFileSync(path.join(import.meta.dirname, 'watch.mjs'), 'utf8').match(/^function ears\(\) \{[\s\S]*?^\}/m)[0],
  b = await launch(),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.setDefaultTimeout(900000);
p.on('pageerror', (e) => told('PAGEERROR', e.message));
p.on('console', (m) => m.type() === 'error' && told('ERROR', m.text().slice(0, 300)));
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.addInitScript(`(${ears})()`);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&quality=${opt('--quality', 'ultra')}&${QUERY[clip] ?? 't=17'}${CLEAN}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { polling: 500 });
told('ready');
await p.evaluate(stage);
await p.evaluate(() => window.__clock.take());
const shots = await p.evaluate((n) => window.__film.names(n), clip);
for (const [i, [name, secs]] of shots.entries()) {
  if (only && !only.split('+').includes(name)) continue;
  await p.evaluate(([n, i]) => window.__film.open(n, i), [clip, i]);
  const file = path.join(OUT, `${clip}_${name}`), from = await p.evaluate(() => window.__film.now()), n = Math.round(secs * FPS), s0 = Date.now(),
    /* phones and the video sites read the colours as BT.709: say so, and turn them that way */ ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', FINAL ? 'png' : 'mjpeg', '-framerate', String(FPS * BLUR), '-i', '-', '-vf', `${BLUR > 1 ? `tmix=frames=${BLUR},select='not(mod(n+1,${BLUR}))',setpts=N/${FPS}/TB,` : ''}scale=${FINAL ? '' : 'in_color_matrix=bt601:in_range=pc:'}out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', FINAL ? 'slow' : 'medium', '-r', String(FPS), '-crf', FINAL ? '0' : '13', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', file + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }),
    end = new Promise((r) => ff.on('close', r));
  for (let f = 0; f < n; f++) {
    for (const j of await p.evaluate(([f, v, png, sub]) => window.__film.frame(f, v, png, sub), [f, EVERY, FINAL, BLUR]))
      if (!ff.stdin.write(Buffer.from(j, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await end;
  const to = await p.evaluate(() => window.__film.now());
  fs.writeFileSync(file + '.json', JSON.stringify({ from, to, calls: await p.evaluate(() => window.__film.ears()) }));
  told(name, n, 'pictures', ((Date.now() - s0) / 1000 / n).toFixed(2), 's each');
}
await b.close();
process.exit(0);
