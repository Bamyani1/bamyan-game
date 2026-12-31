// What is heard in Kabul, by place and hour: loudness of its beds, which loops stand there, how often each single sound comes in five minutes. Nobody hears anything here: it says what plays and how loud, never how good.
// BLIND=1 DARK=1 LONG=20 node tools/qa/city-sound.mjs [out.json] [1/3], with npm run dev running; 1/3: every third place, so that three run side by side. Fails when a sound of Bamyan's town plays, a wanted one is missing, or a file is not there.
import fs from 'fs';
import { launch } from './browser.mjs';
// name, x, z, metres above the ground, hour, what must be heard, what must not
const PLACES = [
  ['Jada-e Maiwand, morning', 4300, 1142, 0, 10, 'k_traffic k_bazaar k_horn k_seller', 'k_night'],
  ['Jada-e Maiwand, evening without power', 4300, 1142, 0, 19, 'k_traffic k_gen', 'k_kids'],
  ['Jada-e Maiwand, 2 at night', 4300, 1142, 0, 2, 'k_night', 'k_bazaar k_seller k_gen k_horn k_ice k_speaker k_myna'],
  ['Mandawi', 4141, 852, 0, 11, 'k_bazaar k_seller', 'k_kids'],
  ['Bird market', 4390, 992, 0, 11, 'k_cage k_loft', ''],
  ['Smiths of Murad Khani', 4640, 612, 0, 11, 'k_smiths', ''],
  ['Kote Sangi', -1270, 1252, 0, 8, 'k_traffic k_horn', ''],
  ['Lanes of Chindawol, afternoon', 3890, 1632, 0, 16.5, 'k_kids k_whistle k_myna', ''],
  ['Quiet lane in the west, noon', -430, 1512, 0, 13.5, 'k_city k_myna', ''],
  ['Koh-e Asmai above the city', 2730, 709, 0.01, 16, 'k_city k_hawk', 'k_bazaar'],
  // the two spots where Bamyan's own sounds used to play
  ['Where Bamyan has its bazaar', 500, -245, 0, 10, 'k_city', ''],
  ['Where Bamyan has its great niche', 0, 0, 0, 10, 'k_city', ''],
];
const HOME = /^(bazaar|sewing|generator|broom_shop|sizzle|tandoor|school_bell|plane|kids_far|hammer|snips|shutter_roll|swifts|wind_holes)$/;
const b = await launch(),
  out = [],
  bad = [],
  [part, of] = (process.argv[3] ?? '1/1').split('/').map(Number);
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('console', (m) => /no such sound|cannot be loaded|PAGEERROR/.test(m.text()) && bad.push(m.text()));
  p.on('pageerror', (e) => bad.push('PAGEERROR ' + e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=kabul&quality=low&only=ground,valley,town,player,audio,ui,missions`);
  await p.waitForFunction('window.__ready && window.__audio', null, { timeout: 400000 });
  await p.mouse.click(300, 200);
  for (const [name, x, z, up, H, must, not] of PLACES.filter((_, i) => i % of === part - 1)) {
    const r = await p.evaluate(
      async ([X0, Z0, up, H]) => {
        const g = window.__game,
          { m, amb, music } = window.__audio,
          wait = (ms) => new Promise((f) => setTimeout(f, ms));
        // on the street, not inside a house
        const r = up ? null : g.world.nearestRoad(X0, Z0, 60),
          [x, z] = r ? [r.road.p[r.k], r.road.p[r.k + 2]] : [X0, Z0];
        music.set(null);
        g.sky.set(H);
        g.player.teleport(x, z, 0, g.world.heightAt(x, z) + up);
        for (let i = 0; i < 150 && !(g.world.there(x, z) && m.ctx.state === 'running'); i++) await wait(200);
        g.player.teleport(x, z, 0, g.world.heightAt(x, z) + up);
        // the beds of the place at their level at once, without music
        m.bus.music.disconnect();
        m.bus.action.disconnect();
        const shot = m.shot,
          loop = m.loop.bind(m),
          pass = (n) => {
            for (let i = 0; i < n; i++) amb.update(0.2);
          };
        for (let k = 0; k < 4; k++) {
          m.shot = () => true;
          pass(40);
          m.shot = shot;
          await wait(1200);
        }
        const buf = new Float32Array(2048);
        let sq = 0,
          n = 0,
          peak = 0;
        for (const t = performance.now(); performance.now() - t < 5000; await wait(20)) {
          m.meter.getFloatTimeDomainData(buf);
          for (const v of buf) {
            sq += v * v;
            n++;
            peak = Math.max(peak, Math.abs(v));
          }
        }
        const city = amb.city.state,
          beds = Object.fromEntries(Object.entries(amb.lev).filter(([, v]) => v > 0.02).map(([k, v]) => [k, +v.toFixed(2)]));
        // five minutes in one go: only what is asked for is counted
        const shots = {},
          far = {};
        m.shot = (s, v, rate, at, X, Y, Z) => {
          shots[s] = (shots[s] ?? 0) + 1;
          far[s] = Math.min(far[s] ?? 1e9, Math.round(Math.hypot(X - m.lx, Z - m.lz)));
          return true;
        };
        const loops = new Set();
        m.loop = (s, o) => (loops.add(s), loop(s, o));
        pass(1500);
        m.shot = shot;
        delete m.loop;
        return { state: m.ctx.state, beds, city, loops: [...loops], shots, far, rms: 10 * Math.log10(sq / n + 1e-12), peak, live: m.live, mb: Math.round(m.weight), radios: window.__audio.radio.spots.length, spots: amb.spots.length };
      },
      [x, z, up, H],
    );
    const on = new Set([...Object.keys(r.beds), ...Object.entries(r.city).filter(([k, v]) => k.startsWith('k_') && v > 0.04).map(([k]) => k), ...r.city.loops, ...r.loops, ...Object.keys(r.shots)]);
    for (const s of must.split(' ').filter(Boolean)) if (!on.has(s)) bad.push(`${name}: no ${s}`);
    for (const s of on) if (HOME.test(s) || not.split(' ').includes(s)) bad.push(`${name}: ${s}`);
    if (r.state !== 'running') bad.push(`${name}: the sound is ${r.state}`);
    out.push({ name, H, ...r });
    console.log(`${name}, ${H} h: ${r.rms.toFixed(1)} dB, peak ${r.peak.toFixed(2)}, ${r.live} voices, ${r.mb} MB\n   ${JSON.stringify(r.city)}\n   ${JSON.stringify(r.beds)}\n   ${Object.entries(r.shots).map(([k, v]) => `${k} ${v}x from ${r.far[k]} m`).join(', ')}`);
  }
} finally {
  await b.close();
}
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
for (const t of new Set(bad)) console.log('FAIL', t);
console.log(bad.length ? 'FAIL' : 'PASS');
process.exit(bad.length ? 1 : 0);
