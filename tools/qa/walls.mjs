// Where can the hero get to when he climbs? A search over the ground, step by step, with the same walls and the same climbing as in the game.
// node tools/qa/walls.mjs [place | x,z ...]   nothing = all named places and points along the edge of the map
//   --out dir     walls.json, default work/walls
//   --half n      half the size of the square around each place in metres, default 36
//   --dist dir    a built game instead of building this one
// For each place: "STUCK" = he gets in and never out again, also not when he really runs and jumps at everything around him; "new" = only a climb higher than 1.15 m leads there, with what lies there: roof, yard, inside or cliff.
import fs from 'fs';
import path from 'path';
import { build, preview } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/walls'))),
  HALF = +opt('--half', 36),
  names = av.filter((a, i) => !a.startsWith('--') && !['--out', '--half', '--dist'].includes(av[i - 1]));

/** In the page. */
function stage() {
  const g = window.__game,
    P = g.player,
    T = window.THREE,
    ph = g.physics,
    C = window.__clock,
    DOWN = new T.Vector3(0, -1, 0),
    UP = new T.Vector3(0, 1, 0),
    o = new T.Vector3(),
    S = 0.4,
    DIR = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
  g.engine.render = () => {};
  g.vehicles.wanted = 0;
  const cap = P.col.shape.constructor,
    body = new cap(0.42, 0.25),
    Q = { x: 0, y: 0, z: 0, w: 1 },
    GR = ((0xffff << 16) | 3) >>> 0,
    fits = (x, y, z) => !ph.world.intersectionWithShape({ x, y: y + 1.03, z }, Q, body, undefined, GR);
  const floor = (x, y, z, max = 14) => {
    const h = ph.raycast(o.set(x, y, z), DOWN, max);
    return h ? { y: h.point.y, n: h.normal.y } : null;
  };
  /** the game's own climb, from here, that way */
  const climb = (n, d) => {
    P.p.set(n.x, n.y, n.z);
    P.yaw = Math.atan2(d[0], d[1]);
    P.wish.m = 0;
    P.s = 0;
    P.over.vault = P.over.hang = null;
    const ok = P.over.tryVault(),
      v = P.over.vault;
    P.over.vault = P.over.hang = null;
    return ok && v ? { h: v.e.top - n.y, to: v.e.to.clone() } : null;
  };
  window.__walls = {
    places: () => [...g.world.anchors].map(([k, a]) => [k, a.x, a.z, a.y]),
    async run(name, X, Z, Y, H) {
      P.respawn(X, Z, 0);
      if (Y !== undefined) P.teleport(X, Z, 0, Y);
      const clear = () => {
        for (const v of [...g.vehicles.list]) if (!v.gone) v.remove?.();
      };
      for (let k = 0; k < 40; k++) {
        await C.step(clear);
        if (k % 10 === 9) await new Promise((r) => C.real.st(r, 250));
      }
      const at = new Map(),
        N = [];
      const node = (x, y, z, from, how) => {
        const i = Math.round((x - X) / S),
          k = Math.round((z - Z) / S);
        if (Math.abs(i * S) > H || Math.abs(k * S) > H) return -1;
        const key = i * 10007 + k,
          l = at.get(key) ?? at.set(key, []).get(key);
        for (const j of l) if (Math.abs(N[j].y - y) < 0.3) return j;
        l.push(N.length);
        N.push({ x: X + i * S, z: Z + k * S, y, i, k, out: [], from, how, rim: Math.abs(i * S) > H - S * 1.5 || Math.abs(k * S) > H - S * 1.5 });
        return N.length - 1;
      };
      // starts: the place itself, or the nearest spot where he can stand
      let s0 = -1;
      for (let r = 0; r < 12 && s0 < 0; r += 0.5)
        for (let a = 0; a < 12 && s0 < 0; a++) {
          const x = X + r * Math.cos(a * 0.524),
            z = Z + r * Math.sin(a * 0.524),
            f = floor(x, (Y ?? g.world.floorAt(x, z)) + 1, z);
          if (f && f.n > 0.7 && fits(x, f.y, z)) s0 = node(x, f.y, z, -1, '');
        }
      if (s0 < 0) return { name, bad: 'no place to stand' };
      const climbs = [];
      for (let c = 0; c < N.length && N.length < 90000; c++) {
        const n = N[c];
        if (n.rim) continue;
        for (const d of DIR) {
          const x = n.x + d[0] * S,
            z = n.z + d[1] * S;
          let wall = false;
          const f = floor(x, n.y + 0.95, z, 15);
          if (!fits(x, n.y, z)) wall = true;
          else if (f) {
            const up = f.y - n.y;
            if (up > (f.n > 0.645 ? 0.48 : 0.05)) wall = true;
            else if (up > 0.36 && f.n > 0.98) wall = true;
            else if (up > -0.6 || fits(x, f.y, z)) {
              const j = node(x, f.y, z, c, 'walk');
              if (j >= 0) n.out.push([j, 0]);
            }
          } else climbs.push(['void', +x.toFixed(1), +n.y.toFixed(1), +z.toFixed(1)]);
          if (wall) {
            const v = climb(n, d);
            if (v) {
              const q = floor(v.to.x, v.to.y + 0.3, v.to.z);
              if (q) {
                const j = node(v.to.x, q.y, v.to.z, c, 'climb ' + v.h.toFixed(2));
                if (j >= 0) n.out.push([j, v.h]);
              } else climbs.push(['void', +v.to.x.toFixed(1), +v.to.y.toFixed(1), +v.to.z.toFixed(1)]);
            }
          }
        }
      }
      const reach = (seeds, next) => {
        const m = new Uint8Array(N.length),
          q = [...seeds];
        for (const s of q) m[s] = 1;
        while (q.length)
          for (const j of next(q.pop()))
            if (!m[j]) {
              m[j] = 1;
              q.push(j);
            }
        return m;
      };
      const back = N.map(() => []);
      N.forEach((n, i) => n.out.forEach(([j]) => back[j].push(i)));
      const low = reach([s0], (i) => N[i].out.filter((e) => e[1] <= 1.15).map((e) => e[0])),
        home = reach([s0, ...N.flatMap((n, i) => (n.rim && low[i] ? [i] : []))], (i) => back[i]);
      const groups = (ok) => {
        const seen = new Uint8Array(N.length),
          res = [];
        for (let i = 0; i < N.length; i++) {
          if (seen[i] || !ok(i)) continue;
          const q = [i],
            l = [];
          seen[i] = 1;
          while (q.length) {
            const a = q.pop();
            l.push(a);
            for (const b of [...N[a].out.map((e) => e[0]), ...back[a]])
              if (!seen[b] && ok(b)) {
                seen[b] = 1;
                q.push(b);
              }
          }
          let roof = 0,
            inside = 0;
          for (const a of l) {
            const n = N[a];
            if (n.y > g.world.heightAt(n.x, n.z) + 1.9) roof++;
            if (ph.raycast(o.set(n.x, n.y + 1, n.z), UP, 6)) inside++;
          }
          const f = N[l[0]];
          res.push({
            m2: +(l.length * S * S).toFixed(1),
            at: [f.x, f.y, f.z].map((v) => +v.toFixed(1)),
            by: f.how,
            from: f.from >= 0 ? [N[f.from].x, N[f.from].y, N[f.from].z].map((v) => +v.toFixed(1)) : null,
            kind: inside > l.length * 0.6 ? 'inside' : roof > l.length * 0.6 ? 'roof' : 'yard',
          });
        }
        return res.sort((a, b) => b.m2 - a.m2);
      };
      const stuck = groups((i) => !home[i] && !N[i].rim),
        I = g.input;
      // the search is coarse: a real try decides. He runs and jumps against everything around him, up to 4 times from where he got to.
      for (const q of stuck) {
        let from = q.at,
          out = false;
        for (let r = 0; r < 4 && !out; r++) {
          let best = null,
            far = 0.5;
          for (let a = 0; a < 12 && !out; a++) {
            P.respawn(from[0], from[2], 0);
            P.teleport(from[0], from[2], a * 0.5236, from[1] + 0.03);
            for (let k = 0; k < 6; k++) await C.step(clear);
            for (let k = 0; k < 100 && !out; k++) {
              await C.step(() => {
                P.camera.yaw = a * 0.5236;
                P.stamina = 100;
                if (k === 0) I.sim('KeyW', true);
                if (k % 35 === 10) I.sim('Space', true);
                if (k % 35 === 13) I.sim('Space', false);
              });
              if (k % 10 === 9 && P.ground && !P.over.vault) {
                const l = at.get(Math.round((P.p.x - X) / S) * 10007 + Math.round((P.p.z - Z) / S));
                if (l?.some((j) => home[j] && Math.abs(N[j].y - P.p.y) < 0.25) || Math.hypot(P.p.x - X, P.p.z - Z) > H * 1.3) out = true;
              }
            }
            I.sim('KeyW', false);
            I.sim('Space', false);
            const d = Math.hypot(P.p.x - from[0], P.p.y - from[1], P.p.z - from[2]);
            if (d > far) {
              far = d;
              best = P.p.toArray();
            }
          }
          if (!best) break;
          from = best;
        }
        q.end = from.map((v) => +v.toFixed(1));
        if (out) continue;
        // the bot is clumsy: the game's own search has the last word, and if that finds no way, the game must get him out. He came from the start, and jumps in vain.
        const back = async () => {
          P.respawn(from[0], from[2], 0);
          P.teleport(from[0], from[2], 0, from[1] + 0.03);
          for (let k = 0; k < 20; k++) await C.step(clear);
          P.over.walked.unshift(new T.Vector3(N[s0].x, N[s0].y, N[s0].z));
        };
        await back();
        P.over.vain.n = 9;
        P.over.vain.t = g.time;
        P.over.vain.p.copy(P.p);
        P.over.inVain();
        let r = null;
        const S0 = P.over.shut;
        while (S0 && r === null) r = S0.step(200);
        P.over.shut = null;
        if (!r || S0.has(N[s0])) continue;
        P.over.vain.n = 0;
        q.real = true;
        await back();
        for (let k = 0; k < 1500; k++) {
          await C.step(() => {
            clear();
            P.camera.yaw = Math.floor(k / 45) * 1.3;
            if (k % 750 < 540 && k % 45 === 5) I.sim('KeyW', true);
            if (k % 45 === 10) I.sim('Space', true);
            if (k % 45 === 13) {
              I.sim('Space', false);
              I.sim('KeyW', false);
            }
          });
          if (Math.hypot(P.p.x - N[s0].x, P.p.z - N[s0].z) < 3) {
            q.saved = true;
            break;
          }
        }
        I.sim('KeyW', false);
      }
      let edge = '';
      if (climbs.some((c) => c[0] === 'void')) {
        const c = climbs.find((q) => q[0] === 'void'),
          a = Math.atan2(c[1] - X, c[3] - Z);
        P.respawn(X, Z, a);
        for (let k = 0; k < 300; k++)
          await C.step(() => {
            P.camera.yaw = a;
            if (k === 5) I.sim('KeyW', true);
          });
        I.sim('KeyW', false);
        edge = `${P.ground ? 'no, he stands' : 'YES, he falls'} at ${P.p
          .toArray()
          .map((v) => v.toFixed(1))
          .join(' ')}`;
      }
      return { name, edge, X, Z, nodes: N.length, stuck, fresh: groups((i) => !low[i]), void: climbs.slice(0, 5), voids: climbs.length };
    },
  };
}

fs.mkdirSync(OUT, { recursive: true });
let dist = opt('--dist');
if (!dist) {
  dist = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
}
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(dist) }, preview: { port: 5329, host: 'localhost' } }),
  url = server.resolvedUrls.local[0],
  b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 320, height: 200 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => console.log('ERROR', x.message));
  await p.addInitScript(clock);
  await p.goto(url + '?qa&t=10&crowd=0&quality=low&off=nature,animals,air,tracks,audio');
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage);
  const all = await p.evaluate(() => __walls.places());
  if (av.includes('--list')) {
    console.log(JSON.stringify(all.map((a) => [a[0], ...a.slice(1).map(Math.round)])));
  } else {
    const list = [];
    for (const n of names) {
      if (/^-?[\d.]+,/.test(n)) {
        const [x, z] = n.split(',').map(Number);
        list.push([n, x, z]);
      } else {
        const a = all.find((q) => q[0] === n);
        if (a) list.push(a);
        else console.log(n, 'not found');
      }
    }
    if (!names.length) {
      for (const a of all) if (!list.some((q) => Math.hypot(q[1] - a[1], q[2] - a[2]) < HALF)) list.push(a);
    }
    const res = [];
    for (const [n, x, z, y] of list) {
      const t0 = Date.now();
      try {
        const r = await p.evaluate(([n, x, z, y, h]) => __walls.run(n, x, z, y, h), [n, x, z, y, HALF]);
        res.push(r);
        console.log(n, r.bad ?? `${r.nodes} spots, ${((Date.now() - t0) / 1000).toFixed(0)} s, holes ${r.voids}${r.voids ? ' ' + JSON.stringify(r.void) : ''}`);
        const no = (r.stuck ?? []).filter((q) => q.real);
        if (r.stuck?.length)
          console.log(
            `   ${r.stuck.length} narrow places tried, ${no.length} without a way out, the game helps him out of ${no.filter((q) => q.saved).length}`,
          );
        for (const q of no) console.log('   STUCK', JSON.stringify(q));
        for (const q of (r.fresh ?? []).filter((q) => q.m2 > 1.5).slice(0, 6)) console.log('   new  ', JSON.stringify(q));
        if (r.edge) console.log('   walks over the edge of the map:', r.edge);
      } catch (x) {
        console.log(n, 'BROKEN', x.message.split('\n')[0]);
      }
    }
    fs.writeFileSync(path.join(OUT, 'walls.json'), JSON.stringify(res, null, 1));
  }
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
