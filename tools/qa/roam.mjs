// How the hero moves in the real game, with real keys and the clock moved by hand: speeds, ways, sliding feet, feet above or in the ground.
// LEAD=roya (Laila) node tools/qa/roam.mjs <outdir> [calm,turns,sprint,straight,hill,stairs,runup,edge,wall,stand,jumps,leaps,sprintjump,drop,dropwalk,dropjump,aim] [--tall 1.2: metres down in the drops] [--store <folder>] [--place x,z,yaw] [--pics 0.25: a picture every so many seconds] [--from 1 --to 9] [--side 1.6: the camera stands so far round him, radians; without it the player's own view] [--size 320x300] [--who jan] [--stay]
import fs from 'fs'; import os from 'os'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs'; import { clock } from './clock.mjs';
const [, , out = 'work/roam', want = 'calm', ...more] = process.argv, opt = (k, d) => (more.includes(k) ? more[more.indexOf(k) + 1] : d), ROOT = path.resolve(import.meta.dirname, '../..'), [W, H] = opt('--size', '320x300').split('x').map(Number); fs.mkdirSync(out, { recursive: true });
/** seconds, and from which second which keys are held; `view`: the view turns to so many degrees */
const PLANS = {
  calm: [13, [[0, ''], [1, 'AltLeft KeyW'], [1.1, 'KeyW'], [4, 'AltLeft'], [4.1, ''], [5.5, 'KeyW'], [9, ''], [11, '']]],
  turns: [13, [[0, ''], [1, 'KeyW'], [2.5, 'KeyD'], [4, 'KeyA'], [5.5, 'KeyS'], [7, 'KeyW'], [8.5, 'KeyW KeyD'], [10, 'KeyS ShiftLeft'], [11.5, '']]],
  sprint: [9, [[0, ''], [1, 'KeyW ShiftLeft'], [7, '']]],
  straight: [9, [[0, ''], [0.5, 'KeyW']]],
  round: [6, [[0, ''], [0.5, 'KeyW']]],
  lift: [10, [[0, ''], [1, 'Carry'], [3.4, 'Carry KeyW'], [5.8, 'Carry'], [7, ''], [9.9, '']]],
  lifthigh: [6, [[0, ''], [1, 'Carry'], [3.6, ''], [5.9, '']]],
  door: [6, [[0, ''], [1, 'KeyW'], [4, ''], [5.9, '']]],
  doorrun: [5, [[0, ''], [1, 'KeyW ShiftLeft'], [3, ''], [4.9, '']]],
  doorout: [6, [[0, ''], [1, 'KeyW'], [4, ''], [5.9, '']]],
  take: [5, [[0, ''], [1, 'Take'], [4.9, 'Take']]],
  takehigh: [5, [[0, ''], [1, 'Take'], [4.9, 'Take']]],
  chair: [8, [[0, ''], [1.2, 'Sit'], [5, ''], [7.9, '']]],
  floor: [11, [[0, ''], [1.2, 'Floor'], [6, ''], [10.9, '']]],
  /* somebody else sits down on the ground and gets up again */ other: [11, [[0, ''], [2.5, 'Other'], [6, ''], [10.9, '']]],
  /* uphill, across and down again; up four steps and down them; to the edge of a roof, where he lets the keys go */ hill: [15, [[0, ''], [1, 'AltLeft KeyW'], [1.1, 'KeyW'], [5, 'AltLeft'], [5.1, ''], [6.5, 'KeyW'], [8.5, ''], [10, 'KeyS'], [13, '']]],
  stairs: [12, [[0, ''], [1, 'AltLeft KeyW'], [1.1, 'KeyW'], [5.6, ''], [7, 'KeyS'], [11, 'AltLeft'], [11.1, '']]],
  runup: [7, [[0, ''], [1, 'KeyW'], [4, '']]],
  edge: [6, [[0, ''], [1, 'KeyW'], [2.55, '']]],
  wall: [11, [[0, ''], [1, 'KeyW'], [4, ''], [5, 'KeyS'], [6.2, 'KeyW KeyA'], [8.5, ''], [9, 'AltLeft'], [9.1, 'KeyD'], [10.5, '']]],
  stand: [16, [[0, ''], [0.5, 'KeyW'], [2, ''], [9, 'KeyA'], [9.6, '']]],
  /* on the spot, forward out of a stand, out of a walk, a run, a run that ends, a sprint; and down from 0.6, 1.2 and 2.4 m, walking and running */ jumps: [16, [[0, ''], [1, 'Space'], [1.1, ''], [3, 'Space KeyW'], [3.5, ''], [5.5, 'AltLeft KeyW'], [5.6, 'KeyW'], [7, 'Space KeyW'], [7.1, 'KeyW'], [8.5, 'AltLeft KeyW'], [8.6, ''], [16, '']]],
  leaps: [13, [[0, ''], [1, 'KeyW'], [2.5, 'Space KeyW'], [2.6, 'KeyW'], [4, 'Space KeyW'], [4.1, 'KeyW'], [5.5, 'Space KeyW'], [5.6, ''], [8, 'KeyW ShiftLeft'], [10, 'Space KeyW ShiftLeft'], [10.1, 'KeyW ShiftLeft'], [11.5, '']]],
  sprintjump: [5, [[0, 'KeyW ShiftLeft'], [2, 'Space KeyW ShiftLeft'], [2.1, 'KeyW ShiftLeft'], [3.5, 'Space KeyW ShiftLeft'], [3.6, '']]],
  stairsup: [5, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [5, '']]],
  stairsdown: [5, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [5, '']]],
  stairsdownrun: [3.5, [[0, ''], [0.2, 'KeyW'], [3.5, '']]],
  stairsturn: [7, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [2.9, ''], [4.2, 'KeyD'], [5.2, 'KeyS'], [7, '']]],
  kerb: [6, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [6, '']]],
  kerbrun: [3, [[0, ''], [0.2, 'KeyW'], [3, '']]],
  shop: [9, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [9, '']]],
  shoprun: [7, [[0, ''], [0.2, 'KeyW'], [4.6, ''], [5, 'KeyA'], [7, '']]],
  shopdown: [9, [[0, 'AltLeft KeyW'], [0.1, 'KeyW'], [9, '']]],
  stairsrun: [6, [[0, ''], [0.2, 'KeyW'], [2.6, ''], [3.2, 'KeyS'], [5.5, '']]],
  drop: [4.5, [[0, ''], [0.2, 'KeyW'], [2.6, '']]],
  dropwalk: [7, [[0, ''], [1, 'AltLeft KeyW'], [1.1, 'KeyW'], [4.5, ''], [5, 'AltLeft'], [5.1, '']]],
  dropjump: [6, [[0, ''], [1, 'KeyW'], [1.9, 'Space KeyW'], [2, 'KeyW'], [2.9, '']]],
  aim: [10, [[0, ''], [1, 'KeyW'], [3, 'Aim KeyW'], [4.5, 'Aim KeyD'], [6, 'KeyW'], [8, '']]],
};
async function stage({ place, side, tall, lead }) {
  const g = window.__game, P = g.player, I = g.input, V = P.position.constructor, held = new Set(), { next } = await import('/src/core/next.ts'); next.use(g, true); const draw = g.engine.render, v = new V(); let see = false, shot = null;
  g.engine.render = function (...a) { if (!see) return; const c = g.camera, p = P.position; if (window.__eye) { c.position.set(...window.__eye.slice(0, 3)); c.lookAt(...window.__eye.slice(3)); c.fov = 45; c.updateProjectionMatrix(); c.updateMatrixWorld(true); } else if (side !== null) { const y = P.yaw + side; c.position.set(p.x + Math.sin(y) * 4.6, p.y + 1.3, p.z + Math.cos(y) * 4.6); c.lookAt(p.x, p.y + 0.9, p.z); c.fov = 32; c.updateProjectionMatrix(); c.updateMatrixWorld(true); } draw.apply(this, a); shot = document.querySelector('canvas').toDataURL('image/jpeg', 0.85); };
  let sat = false, has = false, took = false; const keys = (l) => { /* down on a seat and up again */ const on = l.find((k) => k === 'Sit' || k === 'Floor'); if (!!on !== sat) { sat = !sat; void P.play(sat ? (on === 'Sit' ? 'sit_chair' : 'sit_ground') : null, { loop: true, before: on === 'Sit' }); } /* a crate in front of him, up and down again */ const o = window.__crate?.o; if (o && l.includes('Carry') !== has) { has = !has; P.carry(has ? o : null); if (!has) window.__crate.t = 0; } if (o && l.includes('Take') && !took) { took = true; void import('/src/actors/grasp.ts').then((m) => m.reach(P, { how: 'take', at: o, thing: o })); } if (window.__other && l.includes('Other') !== !!window.__other.sat) void window.__other.play(l.includes('Other') ? 'sit_ground' : null, { loop: true }); if (!l.length || !l[0]) took = false; I.mouse.right = l.includes('Aim'); for (const k of [...held]) if (!l.includes(k)) { held.delete(k); I.sim(k, false); } for (const k of l) if (k && k !== 'Aim' && k !== 'Sit' && k !== 'Floor' && k !== 'Carry' && k !== 'Other' && k !== 'Take' && !held.has(k)) { held.add(k); I.sim(k, true); } };
  window.__roam = {
    async begin(what) { keys([]); if (lead && P.who !== lead) { await P.become(lead); for (let i = 0; i < 60; i++) await __clock.step(); } P.walking = false; let q = place?.split(',').map(Number); const w = g.world, h = w.anchors.get('home');
      for (const c of window.__boxes ?? []) { g.physics.world.removeCollider(c.c, false); g.scene.remove(c.m); } window.__boxes = [];
      if (what === 'hill') { let best = null; for (let r = 40; r < 900 && !best; r += 12) for (let a = 0; a < 6.28 && !best; a += 0.2) { const x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r; let ok = true; for (let d = -8; d <= 14; d += 2) { const e = w.heightAt(x, z + d + 1) - w.heightAt(x, z + d - 1); if (e < 0.7 || e > 1.3) ok = false; } if (ok) best = [x, z, 0]; } q = best; } if (!q) { const [a, b] = g.vehicles.route({ x: 60, y: 0, z: -232 }, { x: 700, y: 0, z: -262 }); q = [a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1])]; } 
      const box = async (d, half, hx, hy, tall) => { const T = await import('/@id/three'), a = q[2], x = q[0] + Math.sin(a) * d, z = q[1] + Math.cos(a) * d, y = w.heightAt(q[0], q[1]); const c = g.physics.staticBox(x, y + tall - hy, z, hx, hy, half, a), m = new T.Mesh(new T.BoxGeometry(hx * 2, hy * 2, half * 2), new T.MeshStandardMaterial({ color: 0x9a8f80 })); m.position.set(x, y + tall - hy, z); m.rotation.y = a; m.updateMatrixWorld(true); g.scene.add(m); window.__boxes.push({ c, m }); };
      if (what.startsWith('stairs') || what === 'runup') { for (let i = 0; i < 6; i++) await box((what.startsWith('stairs') ? 3 : 6) + i * 0.3, 0.15, 1.5, 0.5, (i + 1) * 0.17); await box((what.startsWith('stairs') ? 3 : 6) + 6 * 0.3 + 1.85, 2, 1.5, 0.5, 6 * 0.17); }
      /* the stairs in front of a shop of the bazaar, up to its terrace */ if (what.startsWith('shop')) { const L = [...g.physics.cells.values()].flat().filter((s) => s.r > 0.4 && s.r < 0.46).map((s) => s.make()).filter((o) => o.shape.halfExtents && Math.abs(o.shape.halfExtents.y - 0.12) < 1e-3 && Math.abs(o.shape.halfExtents.z - 0.4) < 1e-3).map((o) => o.translation), one = L.filter((o) => Math.hypot(o.x - L[0].x, o.z - L[0].z) < 6).sort((a, b) => a.y - b.y), [lo, hi] = [one[0], one.at(-1)], l = Math.hypot(hi.x - lo.x, hi.z - lo.z), dx = (hi.x - lo.x) / l, dz = (hi.z - lo.z) / l, yaw = Math.atan2(dx, dz); q = what === 'shopdown' ? [hi.x + dx * 0.7, hi.z + dz * 0.7, yaw + Math.PI, hi.y + 0.2] : [lo.x - dx * 2.4, lo.z - dz * 2.4, yaw]; console.log('stairs', L.length, one.length, 'steps', (l / (one.length - 1)).toFixed(3), 'deep', ((hi.y - lo.y) / (one.length - 1)).toFixed(3), 'high', q.map((x) => +x.toFixed(2)).join()); }
      /* through the front door of a house that opens */ if (what.startsWith('door')) { const L = w.leaves.list, d = [...L].sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[+(new URLSearchParams(location.search).get('door') ?? 0)], out = what === 'doorout' ? -1.9 : 2.4; q = [d.x + d.s * out, d.z + d.c * out, d.yaw + (out > 0 ? Math.PI : 0), d.y + 0.05]; const y = Math.sign(out); window.__eye = [d.x + d.s * 1.5 * y + d.c * 1.25, d.y + 1.6, d.z + d.c * 1.5 * y - d.s * 1.25, d.x, d.y + 1.05, d.z]; P.walking = what !== 'doorrun'; } else window.__eye = null;
      if (window.__crate) { g.scene.remove(window.__crate.o); window.__crate = null; }
      if (what.startsWith('lift') || what.startsWith('take')) { const T = await import('/@id/three'), a = q[2], y0 = w.heightAt(q[0], q[1]), up = what.endsWith('high') ? 0.75 : 0, small = what.startsWith('take'), d = 1.1, o = new T.Mesh((small ? new T.BoxGeometry(0.09, 0.14, 0.09).translate(0, 0.07, 0) : new T.BoxGeometry(0.5, 0.32, 0.36).translate(0, 0.16, 0)), new T.MeshStandardMaterial({ color: 0x9a6b3f })); o.castShadow = true; o.position.set(q[0] + Math.sin(a) * d, y0 + up, q[1] + Math.cos(a) * d); o.rotation.y = a; if (up) await box(d + 0.1, 0.32, 0.4, up / 2, up); g.scene.add(o); window.__crate = { o, t: -1, up }; }
      if (what === 'other') { const a = q[2], x = q[0] + Math.sin(a) * 3, z = q[1] + Math.cos(a) * 3, y = w.heightAt(x, z); window.__other = g.npcs.spawn({ model: 'man_b', x, z, yaw: a, story: true }); window.__eye = [x + Math.cos(a) * 3.4, y + 1.2, z - Math.sin(a) * 3.4, x, y + 0.75, z]; } else window.__other = null;
      if (what === 'chair') await box(-0.47, 0.17, 0.23, 0.22, 0.44);
      if (what.startsWith('kerb')) await box(what === 'kerb' ? 3.8 : 5.8, 0.8, 1.5, 0.5, 0.18);
      if (what === 'edge') await box(1, 5, 2, 1.5, 3); const high = what.startsWith('drop') ? +tall : 0; if (high) await box(0, 4, 2, high / 2, high); if (what === 'wall') await box(6, 0.2, 3, 1.5, 3); /* a wall that ends to his right */ if (what === 'round') { const a = q[2]; const keep = q; q = [q[0] + Math.cos(a) * 1.1, q[1] - Math.sin(a) * 1.1, a]; await box(5, 0.2, 1.5, 1.5, 3); q = keep; }
      const top = what.startsWith('stairsdown') ? w.heightAt(q[0], q[1]) + 6 * 0.17 : 0; if (top) q = [q[0] + Math.sin(q[2]) * 7.4, q[1] + Math.cos(q[2]) * 7.4, q[2] + Math.PI];
      P.teleport(...q.slice(0, 3), q.length > 3 ? q[3] : top ? top : what === 'edge' ? w.heightAt(q[0], q[1]) + 3 : high ? w.heightAt(q[0], q[1]) + high : undefined); P.camera.reset(q[2] ?? 0); P.camera.yaw = q[2] ?? 0; g.vehicles.setTraffic?.(0); for (let i = 0; i < 90; i++) await __clock.step(); },
    async run(l, i, n, shots) {
      const all = []; for (let j = i; j < i + n; j++) {
        const t = j / 60; let q = l[0]; for (const r of l) if (t >= r[0]) q = r; for (const m of [...g.npcs.list]) if (m !== window.__other && Math.hypot(m.position.x - P.position.x, m.position.z - P.position.z) < 9) m.position.x += 40; P.stamina = 100; const C = window.__crate; if (C && C.t >= 0) { const o = C.o; if (!C.t) { const y = P.yaw; C.a = o.position.clone(); C.b = new V(P.position.x + Math.sin(y) * 0.62, g.world.heightAt(P.position.x, P.position.z) + C.up, P.position.z + Math.cos(y) * 0.62); } C.t = Math.min(1, C.t + 1 / 48); const k = C.t * C.t * (3 - 2 * C.t); o.position.lerpVectors(C.a, C.b, k); } see = shots.some((s) => s >= t - 1e-6 && s < t + 1 / 60 - 1e-6); await __clock.step(() => keys(q[1].split(' ')), null, 1000 / 60);
        const T = P.rig.steps, r = P.root.position, at = ['L_Toe0', 'R_Toe0', 'L_Foot', 'R_Foot', 'Head', 'Pelvis', 'L_Hand', 'R_Hand'].flatMap((k) => { P.rig.bone(k, v); return [v.x, v.y, v.z]; }), low = [0, 3].map((o) => { const h = g.physics.raycast(v.set(at[o], r.y + 0.6, at[o + 2]), new V(0, -1, 0), 2); return h ? at[o + 1] - h.point.y : 9; });
        all.push({ t, k: q[1], x: r.x, y: r.y, z: r.z, yaw: P.yaw, v: Math.hypot(P.velocity.x, P.velocity.z), lead: !!T.shows, does: T.doing, soon: T.soon, hy: T.hy, f: T.at, drop: P.rig.drop, squat: P.rig.squat, lift: P.rig.lock.map((o) => o.up), feet: P.treads?.w > 0 ? P.treads.feet.map((o, i) => ({ y: o.y - r.y, y0: o.y0 - r.y, y1: o.y1 - r.y, off: Math.hypot(o.x, o.z), off1: Math.hypot(o.x1, o.z1), all: o.all, t: T.lands?.(i)?.t ?? null })) : null, jumps: T.jumps, part: T.s.parts.find((p) => T.at >= p.from && T.at < p.to)?.name, down: [...T.down], at, low, shot }); shot = null; see = false;
      } return all;
    },
  };
}
const srv = await createServer({ root: ROOT, logLevel: 'error', cacheDir: path.join(os.tmpdir(), 'roam-vite-' + process.pid), server: { port: 5900 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.text().startsWith('stairs') && console.log(m.text())); if (more.includes('--store')) for (const f of ['steps.bin', 'steps.json']) await p.route(`**/${f}`, (r) => r.fulfill({ path: path.join(opt('--store'), f) }));
  await p.addInitScript(clock); await p.addInitScript(() => { let game; Object.defineProperty(window, '__game', { configurable: true, get: () => game, set: (g) => { game = g; if (g.engine.gate) { g.engine.gate.first = async () => {}; g.engine.gate.note = () => {}; } } }); });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&god&t=${opt('--hour', 15)}&quality=low&hud=0`, { timeout: 90000 }); await p.waitForFunction('window.__ready', null, { timeout: 600000 }); await p.evaluate(() => __clock.take()); await p.evaluate(stage, { lead: process.env.LEAD, place: opt('--place'), side: more.includes('--side') ? +opt('--side') : null, tall: +opt('--tall', 1.2) });
  const play = async (want, opt, more) => {
  for (const n of want.split(',')) {
    const [secs, l] = PLANS[n], L = [], every = +opt('--pics', 0), shots = every ? Array.from({ length: Math.ceil((+opt('--to', secs) - +opt('--from', 0)) / every) }, (_, i) => +opt('--from', 0) + i * every) : []; await p.evaluate((n) => __roam.begin(n), n);
    for (let i = 0; i < secs * 60; i += 60) L.push(...(await p.evaluate(([l, i, s]) => __roam.run(l, i, 60, s), [l, i, shots])));
    const pics = L.filter((x) => x.shot); if (pics.length) { const url = await p.evaluate(async ([pics, w, h]) => { const c = document.createElement('canvas'), cols = Math.min(pics.length, Math.floor(2000 / w)); c.width = cols * w; c.height = Math.ceil(pics.length / cols) * h; const x = c.getContext('2d'); x.font = '14px sans-serif'; for (const [i, s] of pics.entries()) { const im = new Image(); im.src = s[0]; await im.decode(); x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h, w, h); x.fillStyle = '#fff'; x.fillText(s[1], (i % cols) * w + 5, Math.floor(i / cols) * h + 16); } return c.toDataURL('image/jpeg', 0.88); }, [pics.map((x) => [x.shot, `${x.t.toFixed(2)} ${x.v.toFixed(1)} m/s ${x.part}`]), W, H]); fs.writeFileSync(path.join(out, `${n}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
    for (const x of L) delete x.shot; fs.writeFileSync(path.join(out, `${n}.json`), JSON.stringify(L));
    let slid = 0, stood = 0, worst = 0, high = [], shake = 0; for (let i = 2; i < L.length; i++) { for (const f of [0, 1]) if (L[i].down[f] && L[i - 1].down[f] && L[i - 2].down[f]) { const o = f * 3, d = Math.hypot(L[i].at[o] - L[i - 1].at[o], L[i].at[o + 2] - L[i - 1].at[o + 2]); slid += d; stood++; worst = Math.max(worst, d * 60); high.push(L[i].low[f]); } let e = 0; for (const k of [12, 13, 14]) e += (L[i].at[k] - 2 * L[i - 1].at[k] + L[i - 2].at[k]) ** 2; shake = Math.max(shake, Math.sqrt(e) * 3600); }
    high.sort((a, b) => a - b); const h = (q) => (high[Math.floor(high.length * q)] * 100).toFixed(1); console.log(`${n}: led by the recording ${Math.round((L.filter((x) => x.lead).length / L.length) * 100)} % | a standing foot slides ${((slid / Math.max(1, stood)) * 6000).toFixed(1)} cm/s, at worst ${(worst * 100).toFixed(0)} | ball of a standing foot above the ground ${h(0.05)}, ${h(0.5)}, ${h(0.95)} cm | hardest push of the head ${shake.toFixed(0)} m/s2 | ${((L.at(-1).jumps - L[0].jumps) / secs).toFixed(1)} changes/s`);
    for (let i = 1; i < l.length; i++) { const a = Math.round(l[i][0] * 60), z = Math.round((l[i + 1]?.[0] ?? secs) * 60) - 1, A = L[a], Z = L[z]; if (!A || z - a < 12) continue; const still = L.slice(a, z).findIndex((x) => x.v < 0.12); console.log(`   ${l[i][0]} s ${l[i][1] || 'nothing'}: at the end ${Z.v.toFixed(2)} m/s, looks to ${((Z.yaw * 180) / Math.PI).toFixed(0)} deg${l[i][1].includes('Key') ? '' : `, stands after ${still < 0 ? '-' : (still / 60).toFixed(2)} s and ${Math.hypot((L[a + Math.max(0, still)] ?? Z).x - A.x, (L[a + Math.max(0, still)] ?? Z).z - A.z).toFixed(2)} m`}`); }
  }
  };
  await play(want, opt, more);
  /* --stay: the game goes on running. A line of the same arguments in <outdir>/again plays them with the newest steps, jumps and stairs, without loading the world anew; <outdir>/said holds what comes out; js <code> runs that in the page */ while (more.includes('--stay')) {
    const f = path.join(out, 'again'); if (!fs.existsSync(f)) { await new Promise((r) => setTimeout(r, 200)); continue; }
    const [w, ...m] = fs.readFileSync(f, 'utf8').trim().split(/\s+/), say = console.log, L = []; fs.unlinkSync(f); if (w === 'end') break; if (w === 'js') { fs.writeFileSync(path.join(out, 'said'), String(await p.evaluate(m.join(' ')).catch((e) => e))); continue; } console.log = (...x) => L.push(x.join(' '));
    try { await p.evaluate(async (v) => { const P = window.__game.player, { Leap } = await import(`/src/actors/leap.ts?v=${v}`), { Treads } = await import(`/src/actors/treads.ts?v=${v}`); Object.defineProperty((await import('/src/actors/leap.ts')).Leap, Symbol.hasInstance, { value: (x) => !!x && 'soar' in x, configurable: true }); P.rig.steps = new Leap(P.rig.steps.s); P.treads = new Treads(() => window.__game.physics); }, Date.now()); await play(w, (k, d) => (m.includes(k) ? m[m.indexOf(k) + 1] : d), m); } catch (e) { L.push(String(e)); }
    console.log = say; fs.writeFileSync(path.join(out, 'said'), L.join('\n'));
  }
} finally { await b.close(); await srv.close(); }
