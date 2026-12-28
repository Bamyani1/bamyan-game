// Picture series for the first screen of the website: the page shows them by scroll or by mouse, so every picture is one place of the camera or one hour.
// node tools/qa/turn.mjs <day|fly|night|a name from sights.json> [--tall] [--every 1] [--size 2560x1440] [--out out] [--sights file with a list called try: stills from views to choose from]   needs a running game: URL_BASE, else port 5199
// On GitHub: npm run cloud -- --mac <branch> "turn.mjs fly --out out" --to <folder>
import { spawnSync } from 'child_process';
import fs from 'fs';
import { clock } from './clock.mjs';
process.env.LONG ??= '45';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  what = av[0],
  /* shahmama+bazaar: one after the other */ several = what.includes('+') && process.exit(Math.max(...what.split('+').map((n) => spawnSync('node', [import.meta.filename, n, ...av.slice(1)], { stdio: 'inherit' }).status ?? 1))),
  tall = av.includes('--tall'),
  EVERY = +opt('--every', 1),
  OUT = `${opt('--out', 'out')}/${what}_${tall ? 'tall' : 'wide'}`,
  [width, height] = opt('--size', tall ? '1080x2160' : '2560x1440').split('x').map(Number),
  SIGHTS = JSON.parse(fs.readFileSync(opt('--sights', new URL('./sights.json', import.meta.url)), 'utf8')),
  COUNT = { day: 90, fly: 150, night: 101, try: SIGHTS.try?.length }[what] ?? SIGHTS[what].n,
  LAKE = what === 'try' ? SIGHTS.lake : SIGHTS[what]?.lake;

/** In the page. A view is x, height above the sea, z, the same of what it looks at, and the angle of the lens. */
function stage([what, tall, sights]) {
  const g = __game,
    e = g.engine,
    P = g.player,
    c = g.camera,
    draw = e.render.bind(e),
    rest = (ms) => new Promise((f) => __clock.real.st(f, ms)),
    H = (x, z) => g.world.heightAt(x, z),
    /* along the axis of the niche, and to its side */ at = (d, s = 0) => [-1004 + 0.62 * d + 0.78 * s, -718 + 0.78 * d - 0.62 * s],
    curve = (K, u) => {
      const n = K.length - 1,
        t = Math.min(n - 1e-6, u * n),
        i = t | 0,
        k = t - i,
        q = (j) => K[Math.max(0, Math.min(n, j))];
      return K[0].map((_, m) => {
        const [a, b, d, f] = [q(i - 1)[m], q(i)[m], q(i + 1)[m], q(i + 2)[m]];
        return 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - f) * k * k + (3 * b - a - 3 * d + f) * k ** 3);
      });
    };
  let view = null,
    dark = true;
  e.dynamic = false;
  e.render = (dt) => {
    if (dark) return;
    if (view) {
      const [x, y, z, a, b, d, f] = view;
      P.camera.mode = 'free';
      c.position.set(x, y, z);
      c.fov = f;
      c.updateProjectionMatrix();
      c.lookAt(a, b, d);
      c.updateMatrixWorld();
    }
    draw(dt);
  };
  const steps = async (n, drawn = 0) => {
      for (let i = 0; i < n; i++) {
        dark = i < n - drawn;
        await __clock.step();
      }
      dark = true;
    },
    /** the land near the view gets loaded */ settle = async (max) => {
      for (let i = 0; i < max && (i < 6 || window.__valley?.busy); i++) (await steps(4, 1), await rest(60));
    },
    still = () => {
      dark = false;
      e.render(0);
      e.render(0);
      const u = e.canvas.toDataURL('image/jpeg', 0.95);
      dark = true;
      return u.split(',')[1];
    },
    yaw = Math.atan2(-0.62, -0.78),
    HOURS = [[5.15], [5.7], [6.9], [10.5], [15], [17.9], [19.1], [20], [21.8]],
    /* along, to the side, height, then what it looks at, and the lens */ WAY = [[640, 170, 46, 0, 0, 70, 46], [520, 120, 34, 0, 0, 66, 46], [410, 62, 25, 0, 0, 62, 47], [315, 18, 24.5, 0, 0, 62, 48], [235, 2, 38, 0, 0, 66, 48], [150, 0, 64, 0, 0, 72, 48], [80, 0, 76, 0, 0, 74, 50], [34, 0, 78, -8, 0, 75, 54], [6, 0, 78, -20, 0, 77, 58]];
  const S = {
    day: {
      async set() {
        const D = 177,
          [x, z] = at(D - 9),
          [w, v] = at(D - 9, tall ? -1 : -1.3),
          [a, b] = at(D),
          y = H(a, b) + 1.2;
        this.wolf = () => g.missions.life.pack.wolf.body.put(w, v, yaw);
        g.sky.set(HOURS[0][0], true);
        P.teleport(x, z, yaw);
        P.camera.yaw = yaw;
        view = [a, y, b, -1004, y + D * Math.tan(((tall ? 13 : 12) * Math.PI) / 180), -718, tall ? 58 : 46];
        this.wolf();
        await settle(200);
        await steps(40, 40);
      },
      async at(u) {
        g.sky.set(curve(HOURS, u)[0], true);
        this.wolf();
        await steps(3, 3);
      },
    },
    fly: {
      async set() {
        P.teleport(-1010, -560, 0);
        g.sky.set(5.75, true);
        view = [-600, 60, -200, -1004, 110, -718, 50];
        await steps(40, 40);
      },
      async at(u) {
        const v = curve(WAY, u),
          [x, z] = at(v[0], v[1]),
          [a, b] = at(v[3], v[4]);
        view = [x, v[2], z, a, v[5], b, v[6] + (tall ? 10 : 0)];
        await settle(120);
      },
    },
    night: {
      async set() {
        const [x, z] = [-143, -137.7],
          { night } = await import('/src/game/sangar/missions/01_night/night.ts'),
          dog = night(g.missions.run)?.dog,
          there = () => (P.teleport(x, z, 2.15), (P.camera.yaw = 2.15), dog?.body.put(x + Math.sin(2.15) * 0.3 + Math.cos(2.15) * 1.25, z + Math.cos(2.15) * 0.3 - Math.sin(2.15) * 1.25, 2.3));
        console.info('wolf', !!dog);
        there();
        await steps(150);
        there();
        await steps(20);
        dog?.body.put(x + Math.sin(2.15) * 0.3 + Math.cos(2.15) * 1.25, z + Math.cos(2.15) * 0.3 - Math.sin(2.15) * 1.25, 2.3);
        view = [0, 0, 0, 1, 0, 0, 50];
        this.at(0.5);
        await settle(120);
      },
      /** the game stands still, only the camera goes round him */
      at(u) {
        const p = P.position,
          a = 2.15 + Math.PI + (u - 0.5) * 1.5,
          r = tall ? 5 : 4;
        view = [p.x + Math.sin(a) * r, p.y + 0.7, p.z + Math.cos(a) * r, p.x, p.y + (tall ? 1.9 : 1.5), p.z, tall ? 66 : 58];
      },
    },
  };
  /* a sight: heights are above the ground there; the camera goes through its views, or stands (try: one picture per view, the hour in front) */
  const up = ([x, y, z, a, b, d, f], q) => [x, (q?.level ?? H(x, z)) + y, z, a, (q?.level ?? H(...(q?.aim ?? [a, d]))) + b, d, f],
    look = async (v, first) => {
      const l = Math.hypot(v[3] - v[0], v[5] - v[2]) || 1;
      if (first) P.teleport(v[0] - ((v[3] - v[0]) / l) * 9, v[2] - ((v[5] - v[2]) / l) * 9);
      view = v;
      await settle(first ? 400 : 60);
      await steps(first ? 12 : 2, 2);
    };
  S.try = {
    set() {},
    async at(u) {
      const [h, ...v] = sights.try[Math.round(u * (sights.try.length - 1))];
      g.sky.set(h, true);
      await look(up(v), true);
    },
  };
  for (const [n, q] of Object.entries(sights))
    if (q.views)
      S[n] = {
        async set() {
          g.sky.set(q.hour, true);
          this.way = (tall && q.tall ? q.tall : q.views).map((v) => up(v, q));
          await look(this.way[0], true);
        },
        at(u) {
          const v = curve(this.way, u);
          if (tall && !q.tall) v[6] += 12;
          return look(v);
        },
      };
  if (what !== 'night') {
    g.sky.frozen = true;
    g.sky.force = 'summer';
    g.sky.setWeather('clear', 0);
    if (!sights.people.includes(what)) {
      g.npcs.setAmbient(0);
      g.vehicles.setTraffic(0);
      for (const n of [...g.npcs.list]) n.remove();
    }
    /* a bare sky: the name of the game stands in it */ Object.defineProperty(g.sky.clouds, 'cover', { get: () => -1, set() {} });
    g.sky.clouds.skip(0);
  }
  /* the same view with a plain green sky: where the name of the game may stand behind the houses */
  const dome = g.sky.dome,
    own = dome.material,
    green = own.clone();
  green.fragmentShader = 'void main(){gl_FragColor=vec4(0.,2.,0.,1.);}';
  window.__turn = {
    set: () => S[what].set(),
    async lakes() {
      let done = false;
      __amir.trip.go(true).then(() => (done = true));
      for (let i = 0; !done; i++) (await __clock.step(), await rest(i % 10 ? 0 : 20));
    },
    /* where the places of the map stand in the picture, and whether the land hides them */
    pins: (l) =>
      l.map(([x, z, y]) => {
        const t = c.position.clone().set(x, H(x, z) + y, z),
          o = c.position;
        let free = 1;
        for (let k = 0.02; k < 0.985; k += 0.01) if (H(o.x + (t.x - o.x) * k, o.z + (t.z - o.z) * k) > o.y + (t.y - o.y) * k + 2) free = 0;
        t.project(c);
        return [+t.x.toFixed(4), +t.y.toFixed(4), t.z < 1 ? free : 0];
      }),
    pic: async (u) => (await S[what].at(u), still()),
    land() {
      dome.material = green;
      const s = still();
      dome.material = own;
      return s;
    },
  };
}

const b = await launch(),
  p = await b.newPage({ viewport: { width, height } }),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.setDefaultTimeout(900000);
p.on('pageerror', (e) => told('PAGEERROR', e.message));
p.on('console', (m) => m.type() === 'info' && /^wolf/.test(m.text()) && told(m.text()));
await p.addInitScript(clock);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&off=audio&quality=${opt('--quality', 'ultra')}&${what === 'night' ? 'god&mission=s01_night&step=3' : 't=17'}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { polling: 500 });
await p.evaluate(() => __clock.take());
await p.evaluate(stage, [what, tall, SIGHTS]);
if (LAKE) await p.evaluate(() => __turn.lakes());
await p.evaluate(() => __turn.set());
told('ready');
fs.mkdirSync(OUT, { recursive: true });
const pins = [];
for (let i = 0; i < COUNT; i += EVERY) {
  const put = (name, jpg) => fs.writeFileSync(`${OUT}/${name}${String(i).padStart(3, '0')}.jpg`, Buffer.from(jpg, 'base64'));
  put('', await p.evaluate((u) => __turn.pic(u), i / (COUNT - (SIGHTS[what]?.round ? 0 : 1))));
  if (SIGHTS[what]?.pins) pins.push(await p.evaluate((l) => __turn.pins(l), SIGHTS[what].pins));
  if (what === 'try') told(i, 'of', COUNT);
  if (what === 'fly' || what === 'night') put('land', await p.evaluate(() => __turn.land()));
}
if (pins.length) fs.writeFileSync(`${OUT}/pins.json`, JSON.stringify(pins));
told(what, 'done');
await b.close();
process.exit(0);
