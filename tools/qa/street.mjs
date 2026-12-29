// What free play sounds like, place by place: he strolls for a minute, and it counts who speaks, which sounds begin and how loud it is.
// BLIND=1 DARK=1 URL_BASE=http://localhost:PORT node tools/qa/street.mjs [seconds] [place,place]
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
process.env.LONG ??= '30';
const secs = +(process.argv[2] ?? 30),
  want = process.argv[3]?.split(',');
const PLACES = [
  // name, x, z, hour, metres to and fro along the road
  ['bazaar', 190, -227, 10.5, 40],
  ['bazaar-west', 30, -215, 11, 40],
  ['bazaar-east', 820, -235, 15.5, 40],
  ['lane', 'lane', 0, 16.5, 30],
  ['home', 'home', 0, 16.5, 30],
  ['fields', 'potato_field', 0, 11, 30],
  ['cliff', 'cliff', 0, 15, 30],
  ['evening', 300, -240, 18.4, 40],
];
const b = await launch(),
  p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&quality=low&t=10${process.env.TOWN ? '&town=' + process.env.TOWN : ''}`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.mouse.click(320, 180);
await p.waitForTimeout(3000);
const state = await p.evaluate(() => {
  const g = __game;
  return { free: !!g.missions?.free?.active, day: g.npcs.ambient.day.on, town: g.town?.state ?? null, set: g.settings.voice, ctx: __audio.m.ctx.state };
});
console.log(JSON.stringify(state));
for (const [name, x0, z0, hour, len] of PLACES) {
  if (want && !want.includes(name)) continue;
  const r = await p.evaluate(
    async ({ x0, z0, hour, len, secs }) => {
      const g = __game,
        { m, voices, amb } = __audio,
        P = g.player,
        /* the most houses without a shop */ dwell = () => {
          const n = new Map();
          for (const b of g.world.buildings) {
            const k = `${Math.round(b.p[0] / 60)},${Math.round(b.p[1] / 60)}`;
            n.set(k, (n.get(k) ?? 0) + (b.k === 'shop' ? -5 : 1));
          }
          const [x, z] = [...n].sort((a, b) => b[1] - a[1])[0][0].split(',');
          return { x: x * 60, z: z * 60 };
        },
        at = x0 === 'lane' ? dwell() : x0 === 'cliff' ? { x: g.world.j.cliff.big.x, z: g.world.j.cliff.big.z + 45 } : typeof x0 === 'string' ? g.world.anchor(x0) : { x: x0, z: z0 },
        q = g.world.nearestRoad(at.x, at.z, 80, 0);
      const x = q && x0 !== 'cliff' ? q.road.p[q.k] : at.x,
        z = q && x0 !== 'cliff' ? q.road.p[q.k + 2] : at.z;
      g.sky.set(hour);
      P.teleport(x, z, Math.PI / 2);
      const wait = (ms) => new Promise((f) => setTimeout(f, ms));
      await wait(5000);
      const spoken = [],
        shots = {},
        inner = m.shot.bind(m),
        voice = m.voice.bind(m),
        from = voices.log.length,
        crowd = __audio.chatter?.log.length ?? 0;
      m.shot = (n, ...a) => {
        const ok = inner(n, ...a);
        if (ok) shots[n] = (shots[n] ?? 0) + 1;
        return ok;
      };
      m.voice = (n, o) => (spoken.push(n), voice(n, o));
      const an = m.ctx.createAnalyser(),
        said = new Float32Array(2048),
        folk = [];
      an.fftSize = 2048;
      m.crowd?.connect(an);
      const buf = new Float32Array(2048),
        lv = [],
        t0 = g.time;
      let way = 1,
        near = 0,
        n = 0,
        talk = 0;
      while (g.time - t0 < secs) {
        const d = P.position.x - x;
        if (d > len / 2) way = -1;
        if (d < -len / 2) way = 1;
        P.camera.yaw = (way * Math.PI) / 2;
        g.input.sim('KeyW', (g.time - t0) % 12 < 8);
        m.meter.getFloatTimeDomainData(buf);
        lv.push(buf.reduce((a, v) => a + v * v, 0) / buf.length);
        an.getFloatTimeDomainData(said);
        /* as it comes out: times the outside, the master and the trim */ const e = (said.reduce((a, v) => a + v * v, 0) / said.length) * (0.81 * 1.344 * 0.89) ** 2;
        if (e > 1e-7) folk.push(e);
        near += g.npcs.list.filter((k) => !k.gone && k.position.distanceTo(P.position) < 20).length;
        talk += voices.busy() || (__audio.chatter?.busy ?? 0) > 0 ? 1 : 0;
        n++;
        await wait(80);
      }
      g.input.sim('KeyW', false);
      m.shot = inner;
      m.voice = voice;
      const db = (v) => +(10 * Math.log10(v + 1e-12)).toFixed(1),
        s = lv.slice().sort((a, b) => a - b),
        i = amb.info;
      return {
        people: +(near / n).toFixed(1),
        talkShare: +(talk / n).toFixed(2),
        lines: voices.log.slice(from).map((l) => `${l.who}: ${l.text}`),
        scenes: spoken,
        crowd: __audio.chatter?.log.slice(crowd).map((l) => `${l.d}m ${l.text}`),
        shots,
        beds: Object.fromEntries(Object.entries(i).filter(([k, v]) => v > 0.03 && k !== 'river' && k !== 'cliff').map(([k, v]) => [k, +v.toFixed(2)])),
        dB: { mean: db(lv.reduce((a, v) => a + v, 0) / lv.length), quiet: db(s[Math.floor(s.length * 0.1)]), loud: db(s[Math.floor(s.length * 0.95)]) },
        voicesDB: folk.length ? [db(folk.reduce((a, v) => a + v, 0) / folk.length), db(folk.sort((a, b) => a - b)[Math.floor(folk.length * 0.9)])] : null,
        jobs: __audio.chatter && g.npcs.ambient.souls.filter((k) => k.p.position.distanceTo(P.position) < 34).map((k) => k.job + (k.p.rig ? '' : '?') + (k.steps ? '+' : '') + (k.rest > 1 ? 'r' : '')).join(' '),
        state: __audio.chatter && [__audio.chatter.may, __audio.chatter.scenes.length, +__audio.chatter.gap.toFixed(1)],
        music: __audio.music.want,
      };
    },
    { x0, z0, hour, len, secs },
  );
  console.log(`\n== ${name}`);
  for (const [k, v] of Object.entries(r)) console.log(' ', k.padEnd(10), JSON.stringify(v));
}
await b.close();
process.exit(0);
