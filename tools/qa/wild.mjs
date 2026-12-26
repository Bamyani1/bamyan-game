// Jan's body, measured on every frame: joints, walls, feet, jumps, camera, and what stays behind when he stands again. Finds broken poses by their cause, not by their place.
//   node tools/qa/wild.mjs moves [words]    86 movements over boxes of many heights, also hit, paused or turned in the middle. Until nothing stays behind.
//   node tools/qa/wild.mjs night.4          the wild player in mission one, from checkpoint 4: every key mixed with every other, against walls, doors, steps and banks. night.12: checkpoint 4 again, other dice
//   node tools/qa/wild.mjs map.3            the same all over the map (after mission one is finished). map.3.12, night.4.12: only round 12
//   ... night.4.pics: two pictures of the first of each kind, as he sees it and from beside   night.4.raw: with ?posefix=0, where the game corrects nothing
//   night.4.12 --at x,z,yaw: round 12 again from the place that the fault names after `from`
//   --look 0.5,1.2: pictures at these seconds too, fault or not (with .pics)
//   --mins 8: how long he plays   --ref <commit>: another version of the game
// On GitHub: npm run cloud -- <branch> wild:moves wild:night.0 wild:night.1.pics
// FAIL <what is broken> | <what moves him> | how often, how bad | where, which round, which keys | everything he did, the oldest first. All of it in work/replay/wild-<name>.json.txt, pictures as base64 beside it.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { createServer } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '../..'),
  OUT = path.join(ROOT, 'work/replay');

/** Each scene: boxes in his way [distance, half depth, height], keys by time, and what happens to him `at` a second. */
function scenes() {
  const list = {};
  const run = { stand: ['', 0.3], run: ['KeyW', 1.2], sprint: ['KeyW ShiftLeft', 1.6] };
  for (const [how, [keys, at]] of Object.entries(run))
    for (const h of how === 'stand' ? [0.45, 0.7, 1, 1.3, 1.75, 2, 2.6] : [0.45, 0.8, 1.1, 1.6, 2])
      for (const deep of [0.12, 1]) {
        const far = { stand: 0.6, run: 4.3, sprint: 6.6 }[how] + deep;
        list[`${how} wall ${h} ${deep > 0.5 ? 'onto' : 'over'}`] = {
          boxes: [[far, deep, h]],
          keys: [
            [0, keys],
            [at, `${keys} Space`],
            [at + 0.1, keys],
            [at + 0.7, ''],
          ],
        };
      }
  for (const how of ['hit', 'knock', 'pause', 'again', 'low', 'turn'])
    for (const h of [0.8, 1.75])
      for (const at of [0.35, 0.6, 0.85])
        list[`${how} in the middle of ${h} at ${at}`] = {
          boxes: [[1.6, 1, h]],
          keys: [
            [0, ''],
            [0.2, 'Space'],
            [0.3, ''],
          ],
          [how]: 0.2 + at,
        };
  for (const h of [0.6, 1.1, 1.8, 2.6, 4])
    list[`drop ${h}`] = {
      boxes: [[0, 1, h]],
      keys: [
        [0, 'KeyW'],
        [0.9, ''],
      ],
    };
  for (const h of [0, 1.1, 2.6])
    list[`jump down ${h}`] = {
      boxes: h ? [[0, 1, h]] : [],
      keys: [
        [0, 'KeyW'],
        [0.15, 'KeyW Space'],
        [0.25, 'KeyW'],
        [0.9, ''],
      ],
    };
  list['jump on the spot'] = {
    keys: [
      [0, ''],
      [0.3, 'Space'],
      [0.4, ''],
    ],
  };
  list['jump, keys let go'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
  };
  list['jump, hit in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    hit: 1.05,
  };
  list['jump, knocked down in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    knock: 1.05,
  };
  list['jump, pause in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    pause: 1.05,
  };
  list['jump twice'] = {
    keys: [
      [0, 'KeyW'],
      [0.6, 'KeyW Space'],
      [0.7, 'KeyW'],
      [1.25, 'KeyW Space'],
      [1.35, ''],
    ],
  };
  list['slide'] = {
    keys: [
      [0, 'KeyW ShiftLeft'],
      [1.7, 'KeyW ShiftLeft KeyC'],
      [1.8, ''],
      [3, 'KeyC'],
      [3.1, ''],
    ],
  };
  list['slide, then jump'] = {
    keys: [
      [0, 'KeyW ShiftLeft'],
      [1.7, 'KeyW ShiftLeft KeyC'],
      [1.8, 'KeyW'],
      [2.1, 'KeyW Space'],
      [2.2, 'KeyW'],
      [2.6, ''],
    ],
  };
  return list;
}

/** Runs in the page. o: { seed, only, night, secs, pics } */
async function wild(o) {
  const g = window.__game,
    P = g.player,
    T = window.THREE,
    V = () => new T.Vector3(),
    Q = () => new T.Quaternion(),
    W = g.world,
    I = g.input,
    ph = g.physics,
    { SOLID, G, RAPIER, groups } = await import('/src/core/physics.ts'),
    { next } = await import('/src/core/next.ts'),
    { combat } = await import('/src/combat/index.ts'),
    war = combat(g),
    deg = 180 / Math.PI,
    dice = (a) => () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  let R = dice(1);
  const span = (a, b) => a + (b - a) * R(),
    pick = (l) => l[Math.floor(R() * l.length)];
  const res = (window.__wild = { rounds: 0, secs: 0, frames: 0, faults: {}, pics: [], over: false, skipped: 0, seen: {}, errors: [] });
  if (!o.night) {
    next.use(g, true);
    g.missions.life.on = false;
    P.pose = P.posed = P.daily = null;
    g.vehicles.setTraffic?.(0);
  }

  /* ---- measuring ---- */
  const JOINTS = [
      'Pelvis',
      'Spine2',
      'Neck',
      'Head',
      'L_UpperArm',
      'L_Forearm',
      'L_Hand',
      'R_UpperArm',
      'R_Forearm',
      'R_Hand',
      'L_Thigh',
      'L_Calf',
      'L_Foot',
      'L_Toe0',
      'R_Thigh',
      'R_Calf',
      'R_Foot',
      'R_Toe0',
    ],
    now = Object.fromEntries(JOINTS.map((k) => [k, { p: V(), q: Q(), w: V(), was: V(), wasW: V() }]));
  let zero = null;
  const root = V();
  const read = () => {
    const r = P.rig;
    for (const k of JOINTS) {
      const i = r.key[k],
        j = now[k];
      j.was.copy(j.p);
      j.wasW.copy(j.w).sub(root);
      j.p.fromArray(r.mp, i * 3);
      j.q.fromArray(r.mq, i * 4).normalize();
      r.bone(k, j.w);
    }
    root.copy(r.root.position);
  };
  /** How far a joint is from where it is when he stands: forward, sideways, turned, in degrees. */
  const turn = (a, b) => {
    const p0 = zero[a].q,
      rel = now[a].q.clone().invert().multiply(now[b].q),
      rel0 = p0.clone().invert().multiply(zero[b].q),
      d = p0.clone().multiply(rel.multiply(rel0.invert())).multiply(p0.clone().invert());
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const yaw = 2 * Math.atan2(d.y, d.w),
      s = d.multiply(new T.Quaternion(0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2))),
      a2 = 2 * Math.acos(Math.min(1, Math.abs(s.w))),
      n = Math.hypot(s.x, s.z) || 1;
    return { fore: ((a2 * s.x) / n) * Math.sign(s.w || 1) * deg, side: ((a2 * s.z) / n) * Math.sign(s.w || 1) * deg, yaw: yaw * deg, all: a2 * deg };
  };
  /** A hinge: how far it is closed, and how far it is bent the wrong way. `front`: the lower half may go to the front (elbow) or to the back (knee). */
  const hinge = (a, b, c, front) => {
    const u = now[b].p.clone().sub(now[a].p).normalize(),
      v = now[c].p.clone().sub(now[b].p).normalize(),
      f = new T.Vector3(0, 0, 1).applyQuaternion(zero[a].q.clone().invert()).applyQuaternion(now[a].q);
    f.addScaledVector(u, -f.dot(u)).normalize();
    return { shut: Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) * deg, wrong: Math.asin(Math.max(-1, Math.min(1, v.dot(f) * (front ? -1 : 1)))) * deg };
  };
  /** The hand against the forearm, however the hand is rolled. */
  const bow = (a, b) => {
    const long = (o) => o[b].p.clone().sub(o[a].p).normalize();
    return long(zero).applyQuaternion(zero[b].q.clone().invert()).applyQuaternion(now[b].q).angleTo(long(now)) * deg;
  };
  /** What he is doing, the oldest first. */
  const began = new Map();
  const doing = () => {
    const r = P.rig,
      O = P.over,
      E = P.reach,
      l = {
        climb: O.vault?.high,
        vault: O.vault && !O.vault.high,
        hang: O.hang,
        air: !P.grounded && !O.vault,
        slide: P.skid.on,
        down: P.down > 0,
        limp: P.limp,
        stagger: P.stun > 0 && P.down <= 0,
        lift: E.lift,
        load: E.load && !E.lift,
        'put down': E.letGo,
        door: E.grip > 0.1,
        grab: E.grab,
        kneel: P.kneeling,
        sit: P.sitting,
        crouch: P.crouching,
        dodge: P.dodge > 0,
        blow: P.atk,
        lean: Math.abs(P.lean) > 0.05,
        car: P.boarding || P.riding,
        gun: P.arms?.now,
        aim: P.gun?.aim,
        clip: null,
      };
    for (const x of r.over) if (!x.out && !x.upper && !/^(sit_ground|punch|kick|jump_start|fall|land)/.test(x.c.name)) l['clip ' + x.c.name] = true;
    for (const k of Object.keys(l)) {
      if (!l[k]) began.delete(k);
      else if (!began.has(k)) began.set(k, res.frames);
    }
    for (const k of [...began.keys()]) if (!l[k]) began.delete(k);
    return [...began].sort((a, b) => a[1] - b[1]).map((a) => a[0]);
  };
  const core = new RAPIER.Capsule(0.3, 0.12),
    NO = { x: 0, y: 0, z: 0, w: 1 };
  const BIG = ['climb', 'vault', 'hang', 'slide', 'down', 'limp', 'lift', 'put down', 'grab', 'kneel', 'sit', 'car', 'dodge', 'stagger'],
    ray = (a, b, mask = SOLID) => {
      const d = b.clone().sub(a),
        L = d.length();
      if (L < 0.02) return null;
      const h = ph.raycast(a, d.multiplyScalar(1 / L), L, mask);
      /* how deep under the surface, not how far along the ray */ return h && h.dist > 0.001
        ? { deep: (L - h.dist) * Math.abs(d.dot(h.normal)), floor: h.normal.y > 0.6 }
        : null;
    };
  /** Every fault of this frame: [name, how bad, seconds it has to last]. */
  const judge = (acts, stillFor) => {
    const f = [],
      big = acts.some((a) => BIG.includes(a) || a.startsWith('clip')),
      r = P.rig,
      add = (n, much, secs = 0.1, more = '') => f.push([n, much, secs, more]);
    for (const k of JOINTS) if (!Number.isFinite(now[k].p.x + now[k].q.w)) return [['a joint is nowhere (NaN)', 1, 0]];
    const back = turn('Pelvis', 'Spine2'),
      neck = turn('Spine2', 'Neck'),
      head = turn('Spine2', 'Head'),
      most = big ? 95 : 60,
      /* he is thrown about: only what no body can do */ thrown = acts.some((a) => /^(down|limp|stagger|clip knock|clip getup)/.test(a)) ? 30 : 0;
    if (back.fore > most) add('back bent too far', back.fore);
    if (back.fore < (acts.some((a) => a.startsWith('clip getup')) ? -75 : -35)) add('back arched too far', -back.fore);
    if (Math.abs(back.side) > 45) add('back bent sideways', Math.abs(back.side));
    if (Math.abs(back.yaw) > 60) add('chest turned too far against the hips', Math.abs(back.yaw));
    if (neck.all > 70) add('neck bent too far', neck.all);
    if (Math.abs(head.yaw) > 90 || head.all > 80) add('head turned too far', Math.max(Math.abs(head.yaw), head.all));
    for (const s of 'LR') {
      const side = s === 'L' ? 'left' : 'right',
        knee = hinge(`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`, false),
        elbow = hinge(`${s}_UpperArm`, `${s}_Forearm`, `${s}_Hand`, true),
        wrist = bow(`${s}_Forearm`, `${s}_Hand`),
        ankle = turn(`${s}_Calf`, `${s}_Foot`);
      if (knee.wrong > 8) add(`knee bent the wrong way`, knee.wrong);
      if (knee.shut > 158) add(`knee closed too far`, knee.shut);
      if (elbow.shut > 155) add(`elbow closed too far`, elbow.shut);
      if (elbow.wrong > 25 + thrown) add(`elbow bent the wrong way`, elbow.wrong);
      if (wrist > 95 + thrown) add(`wrist bent too far (${side})`, wrist);
      if (ankle.all > 80 && !big && !acts.includes('crouch') && r.busy < 0.3) add(`foot bent too far`, ankle.all);
    }
    const lean = (a, b) => {
        const d = now[b].p.clone().sub(now[a].p);
        return Math.atan2(Math.hypot(d.x, d.z), d.y) * deg;
      },
      bent = lean('Pelvis', 'Spine2'),
      y = P.position.y;
    if (!big && bent > 55) add('chest hangs forward while he stands or walks', bent, 0.15);
    /* walls: all of him, or a part of him seen from the middle of his body */ const mid = V(),
      sunk =
        !acts.includes('climb') &&
        !acts.includes('vault') &&
        !!ph.world.intersectionWithShape({ x: P.position.x, y: y + 0.95, z: P.position.z }, NO, core, undefined, groups(0xffff, SOLID));
    if (sunk) add('all of him in a wall', 1, 0.15);
    for (const [k, deep, secs] of [
      ['Head', 6, 0.15],
      ['Spine2', 6, 0.15],
      ['L_Hand', 12, 0.15],
      ['R_Hand', 12, 0.15],
      ['L_Forearm', 8, 0.15],
      ['R_Forearm', 8, 0.15],
      ['L_Calf', 8, 0.15],
      ['R_Calf', 8, 0.15],
    ]) {
      if (sunk || ((acts.includes('climb') || acts.includes('vault')) && !/Head|Spine2/.test(k))) continue;
      const w = now[k].w;
      mid.set(P.position.x, Math.max(y + 0.3, Math.min(y + 2 * P.hh + 0.4, w.y)), P.position.z);
      const d = ray(mid, w);
      if (d && d.deep * 100 > deep)
        add(
          `${{ Head: 'head', Spine2: 'chest', L_Hand: 'hand', R_Hand: 'hand', L_Forearm: 'elbow', R_Forearm: 'elbow', L_Calf: 'knee', R_Calf: 'knee' }[k]} in ${d.floor ? 'the ground' : 'a wall'}`,
          d.deep * 100,
          secs,
        );
    }
    /* feet */ if (P.grounded && !big && !acts.includes('blow')) {
      let into = 0;
      const h = ['L', 'R'].map((s) => {
        const w = now[`${s}_Foot`].w,
          a = V().copy(w);
        a.y = y + 0.6;
        const t = ph.raycast(a, new T.Vector3(0, -1, 0), 1.6, SOLID | G.PROP | G.VEHICLE);
        if (!t) return null;
        if (t.point.y > y + 0.32) return void (into = Math.max(into, (t.point.y - y) * 100));
        return { foot: (w.y - t.point.y - zero.sole) * 100, toe: (now[`${s}_Toe0`].w.y - t.point.y - zero.toe) * 100 };
      });
      if (h[0] && h[1]) {
        const air = Math.min(...h.map((q) => Math.min(q.foot, q.toe)));
        if (air > 8) {
          const m = ph.raycast(V().set(P.position.x, y + 0.6, P.position.z), new T.Vector3(0, -1, 0), 2.6, SOLID | G.PROP | G.VEHICLE);
          add(
            'both feet above the ground',
            air,
            0.25,
            m
              ? `his middle ${((y - m.point.y) * 100).toFixed(0)} cm above it, slope ${(Math.acos(m.normal.y) * deg).toFixed(0)}, ${P.velocity.length().toFixed(1)} m/s`
              : 'nothing under him',
          );
        }
      }
      if (into && !sunk) add('foot in a wall', into, 0.2);
      const low = Math.max(...h.map((q) => (q ? -Math.min(q.foot, q.toe) : 0)));
      if (low > 7) add('foot in the ground', low, 0.2);
    }
    if (stillFor > 1 && !acts.some((a) => BIG.includes(a) || /crouch|blow|air|lean|aim|load|clip/.test(a))) {
      /* on a slope from the lower foot */ const tall = (now.Pelvis.w.y - Math.min(y, now.L_Foot.w.y - zero.sole, now.R_Foot.w.y - zero.sole)) / zero.hips;
      if (tall < 0.85) add('stays low though he only stands', (1 - tall) * 100, 0.3);
      if (bent > 25) add('stays bent though he only stands', bent, 0.3);
    }
    if (!big) {
      const d = Math.hypot(now.Pelvis.w.x - P.position.x, now.Pelvis.w.z - P.position.z);
      if (d > 0.6) add('body beside its place', d * 100);
    }
    let hop = 0,
      who = '';
    for (const k of JOINTS) {
      /* seen from himself and seen from the world: when he is turned at once only one of them jumps */ const d =
        Math.min(now[k].p.distanceTo(now[k].was), V().copy(now[k].w).sub(root).distanceTo(now[k].wasW)) * 100;
      if (d > hop) [hop, who] = [d, k];
    }
    /* a fist is quick */ if (hop > (acts.includes('blow') && /Hand|Forearm/.test(who) ? 50 : 30))
      add(`${/Hand|arm|Arm/.test(who) ? 'arm' : /Thigh|Calf|Foot|Toe/.test(who) ? 'leg' : 'body'} jumps in one frame`, hop, 0);
    const C = P.camera,
      c = g.camera.position;
    if (!C.first && !C.tight && C.mode === 'follow') {
      const from = V().set(P.position.x, Math.min(now.Head.w.y, y + 1.5), P.position.z),
        d = ray(from, c)?.deep ?? 0;
      if (d > 0.15) add('a wall between the camera and him', d * 100, 0.35);
      if (r.full[0] && (!r.root.visible || [r.full[0].material].flat()[0].colorWrite === false)) add('he is invisible', 1, 0.2);
    }
    return f;
  };

  /* ---- hands on the keys ---- */
  const held = new Set();
  let log = [],
    round = -1,
    t = 0;
  const press = (l) => {
    for (const k of [...held]) if (!l.includes(k)) (held.delete(k), I.sim(k, false));
    for (const k of l) if (!held.has(k)) (held.add(k), I.sim(k, true));
  };
  const step = () => new Promise((f) => requestAnimationFrame(f));
  const last = new Map(),
    told = new Set();
  let begin = '';
  const was = V();
  let shown = true,
    still = 0,
    tel = 0,
    calm = null;
  const watch = (measure) => {
    res.frames++;
    res.secs += 1 / 60;
    if (g.paused || !P.rig || P.state === 'dead') return;
    read();
    const acts = doing();
    /* a loss has put him somewhere else */ if (was.distanceTo(P.position) > 2) tel = 0;
    was.copy(P.position);
    still = P.velocity.length() < 0.15 && !acts.some((a) => BIG.includes(a) || a === 'air' || a === 'blow') ? still + 1 / 60 : 0;
    if (!zero || !measure || P.riding || P.boarding || (o.night && (P.state !== 'foot' || P.camera.mode !== 'follow')) || ++tel < 8) return;
    /* in his own eyes nobody sees his body */ const seen = !P.camera.first && !P.camera.tight && P.health > 0 && !g.missions.run?.over,
      hidden = !seen || !shown;
    shown = seen;
    if (hidden) return void last.clear();
    for (const x of o.look) if (Math.abs(t - x) < 1 / 120) fault(`as asked at ${x} s`, 0, acts);
    const live = new Set();
    for (const [n, much, secs, more] of judge(acts, still)) {
      live.add(n);
      const c = last.get(n) ?? { s: 0, much: 0 };
      c.s += 1 / 60;
      c.much = Math.max(c.much, much);
      last.set(n, c);
      if (c.s >= secs) fault(n, c.much, acts, more);
    }
    for (const n of [...last.keys()]) if (!live.has(n)) last.delete(n);
  };
  const MAIN = [
    'down',
    'limp',
    'climb',
    'vault',
    'hang',
    'lift',
    'put down',
    'grab',
    'car',
    'kneel',
    'sit',
    'slide',
    'dodge',
    'stagger',
    'air',
    'blow',
    'clip',
    'load',
    'lean',
    'door',
    'gun',
    'crouch',
  ];
  const fault = (n, much, acts, more = '') => {
    const state = acts.filter((a) => a !== 'aim').join(' > ') || (P.velocity.length() > 0.3 ? 'on the move' : 'standing'),
      /* grouped by the one thing that moves him */ main =
        MAIN.find((a) => acts.some((b) => (b === 'hang' && acts.some((c) => /climb|vault/.test(c)) ? false : b.startsWith(a)))) ??
        (P.velocity.length() > 0.3 ? 'on the move' : 'standing'),
      key = `${n} | ${main}`,
      F = (res.faults[key] ??= { n, main, states: {}, count: 0, worst: 0, at: [] }),
      r = P.rig,
      one = `${round}:${key}`;
    if (much > F.worst) F.worst = much;
    if (told.has(one)) return;
    told.add(one);
    F.count++;
    F.states[state] = (F.states[state] ?? 0) + 1;
    if (F.at.length < 5) {
      const ch = {};
      for (const k of [
        'bend',
        'crouch',
        'squat',
        'sink',
        'kneel',
        'tilt',
        'pitch',
        'roll',
        'twist',
        'step',
        'carry',
        'lookYaw',
        'lookPitch',
        'aimPitch',
        'stoop',
        'ikOn',
        'busy',
        'fight',
        'legYaw',
      ])
        if (Math.abs(r[k] ?? 0) > 0.03) ch[k] = +r[k].toFixed(2);
      r.palms.forEach((p, i) => p.w > 0.03 && (ch['palm' + i] = +p.w.toFixed(2)));
      F.at.push({
        state,
        round,
        t: +t.toFixed(2),
        much: +much.toFixed(0),
        from: begin,
        pos: P.position.toArray().map((v) => +v.toFixed(1)),
        yaw: +P.yaw.toFixed(2),
        clips: r.over.map((x) => `${x.c.name}${x.upper ? '^' : ''}${x.out ? '-' : ''} ${x.w.toFixed(1)}`),
        ch,
        more,
        fix: (window.__posefix ?? []).slice(-3).map((x) => `${x.what} ${x.by ?? ''}`),
        keys: log.slice(-9).join(', '),
      });
    }
    if (o.pics && F.count === 1 && res.pics.length < o.pics) {
      const e = g.engine,
        c = g.camera,
        at = c.position.clone(),
        to = c.quaternion.clone(),
        shot = { key, round, t: +t.toFixed(2), jpg: [] };
      res.pics.push(shot);
      const take = () => {
        window.__look?.();
        e.render(1 / 60);
        shot.jpg.push(e.canvas.toDataURL('image/jpeg', 0.75));
      };
      take();
      /* and from beside him, where there is most room */ let far = 0,
        way = 0;
      const mid = V().set(P.position.x, P.position.y + 0.95, P.position.z);
      for (let a = 0; a < 12; a++) {
        const d = Math.min(3, hit(mid.x, mid.y + 0.3, mid.z, P.yaw + Math.PI / 2 + (a * Math.PI) / 6, 3)) - (a % 6 ? 0.4 : 0);
        if (d > far) [far, way] = [d, P.yaw + Math.PI / 2 + (a * Math.PI) / 6];
      }
      const no = [...r.full, ...r.low].flatMap((m) => [m.material].flat()).filter((m) => !m.colorWrite);
      for (const m of no) m.colorWrite = m.depthWrite = true;
      c.position.set(mid.x + Math.sin(way) * Math.max(1.6, far - 0.15), mid.y + 0.45, mid.z + Math.cos(way) * Math.max(1.6, far - 0.15));
      c.lookAt(mid);
      c.updateMatrixWorld(true);
      take();
      for (const m of no) m.colorWrite = m.depthWrite = false;
      c.position.copy(at);
      c.quaternion.copy(to);
      c.updateMatrixWorld(true);
    }
  };

  /* ---- places ---- */
  const D = W.doors,
    body = new RAPIER.Capsule(0.45, 0.27),
    free = (x, y, z) => !ph.world.intersectionWithShape({ x, y: y + 0.85, z }, NO, body, undefined, groups(0xffff, SOLID | G.PROP | G.VEHICLE)),
    hit = (x, y, z, a, max) => ph.raycast(new T.Vector3(x, y, z), new T.Vector3(Math.sin(a), 0, Math.cos(a)), max, SOLID)?.dist ?? 99;
  /** A spot near this one with something in the way: [x, z, yaw towards it, what it is]. */
  const spot = (cx, cz, wide) => {
    const want = pick(['wall', 'wall', 'low', 'low', 'low', 'bank', 'door', 'open']);
    let any = null;
    if (want === 'door' && D) {
      const near = [];
      for (let i = 0; i < D.length; i += 4) if (Math.hypot(D[i] - cx, D[i + 2] - cz) < wide + 20) near.push(i);
      for (let k = 0; k < 8 && near.length; k++) {
        const i = pick(near),
          a = D[i + 3],
          d = span(0.45, 2.5),
          x = D[i] + Math.sin(a) * d,
          z = D[i + 2] + Math.cos(a) * d,
          y = W.floorAt(x, z);
        if (Math.abs(y - D[i + 1]) < 1.2 && free(x, y, z)) return [x, z, a + Math.PI + span(-0.5, 0.5), 'door'];
      }
    }
    for (let k = 0; k < 60; k++) {
      const x = cx + span(-wide, wide),
        z = cz + span(-wide, wide),
        y = W.floorAt(x, z);
      if (!free(x, y, z)) continue;
      const a = span(0, 6.28),
        up = [0.25, 0.7, 1.2, 1.9].map((h) => hit(x, y + h, z, a, 7)),
        kind =
          up[3] < 7 && up[1] < 7
            ? 'wall'
            : up[0] < 7 || up[1] < 7 || up[2] < 7
              ? 'low'
              : Math.abs(W.floorAt(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5) - y) > 0.5
                ? 'bank'
                : 'open',
        d = Math.min(...up);
      any ??= [x, z, a, kind];
      if (kind !== want) continue;
      const go = d < 90 ? Math.max(0, d - span(0.32, 3)) : 0,
        X = x + Math.sin(a) * go,
        Z = z + Math.cos(a) * go;
      return free(X, W.floorAt(X, Z), Z) ? [X, Z, a, kind] : [x, z, a, kind];
    }
    return any;
  };

  /* ---- one round ---- */
  const box = () => {
    const m = new T.Mesh(new T.BoxGeometry(span(0.25, 0.6), span(0.2, 0.4), span(0.25, 0.7)), new T.MeshStandardMaterial({ color: 0x9a7b50 })),
      a = P.yaw + span(-0.4, 0.4);
    /* not into a wall */ const far = Math.min(0.7, hit(P.position.x, P.position.y + 0.3, P.position.z, a, 1.2) - 0.3);
    if (far < 0.4) return null;
    m.position.set(P.position.x + Math.sin(a) * far, P.position.y + 0.2, P.position.z + Math.cos(a) * far);
    g.scene.add(m);
    boxes.push(m);
    return m;
  };
  const boxes = [];
  const clear = async () => {
    press([]);
    I.mouse.right = I.mouse.left = I.mouse.leftHit = I.mouse.rightHit = false;
    g.paused = false;
    if (P.reach.load) P.carry(null);
    if (!o.night) {
      P.rig.stop();
      P.stun = P.down = 0;
      P.crouching = false;
      for (const v of [...g.vehicles.list]) if (Math.hypot(v.position.x - P.position.x, v.position.z - P.position.z) < 30) v.remove?.();
      if (war.guns.own.length && !P.rig.over.length) war.guns.draw(null);
    }
    P.camera.view = 1;
    for (const m of boxes.splice(0)) m.removeFromParent();
    P.health = P.stamina = 100;
  };
  const MOVES = ['KeyW', 'KeyW', 'KeyW ShiftLeft', 'KeyW ShiftLeft', 'KeyW ShiftLeft', '', 'KeyS', 'KeyA', 'KeyD', 'KeyW KeyA', 'KeyW KeyD', 'KeyS KeyA'],
    /** what he may do on top: [how often, name] */ TRICKS = [
      [9, 'Space'],
      [5, 'KeyC'],
      [2, 'sit'],
      [3, 'KeyQ'],
      [2, 'KeyE'],
      [1, 'KeyF'],
      [2, 'KeyV'],
      [1, 'KeyR'],
      [1, 'KeyH'],
      [3, 'aim'],
      [3, 'hitting'],
      [2, 'hurt'],
      [1, 'knock'],
      [1, 'pause'],
      [2, 'lift'],
      [2, 'drop'],
      [4, 'turn'],
      [1, 'KeyN'],
      [1, 'AltLeft'],
    ],
    bag = TRICKS.flatMap(([n, k]) => Array(n).fill(k)),
    NICE = /^(take|pick|open|close|push|lift|drop|put|lean|peek|hide|climb|knock)/i;
  const play = async (n) => {
    R = dice(o.seed * 7919 + n * 104729 + 3);
    Math.random = dice(o.seed * 31 + n);
    round = n;
    log = [];
    tel = 0;
    still = 0;
    last.clear();
    await clear();
    const S = o.night ? home() : area(n);
    if (!S) return void res.skipped++;
    if (Math.hypot(S[0] - P.position.x, S[1] - P.position.z) > 60) {
      P.teleport(S[0], S[1], 0, W.floorAt(S[0], S[1]));
      for (let i = 0; i < 50; i++) (await step(), watch(false));
    }
    const s = o.at ? [...o.at, 'again'] : spot(S[0], S[1], o.night ? 14 : 28);
    if (!s) return void res.skipped++;
    begin = s
      .slice(0, 3)
      .map((v) => v.toFixed(2))
      .join(',');
    /* from here on the round depends on its number and its place alone */ R = dice(o.seed * 7919 + n * 104729 + 5);
    Math.random = dice(o.seed * 31 + n);
    P.teleport(s[0], s[1], s[2]);
    P.camera.yaw = s[2];
    const gun = R() < 0.3;
    if (gun && !o.night && !war.guns.own.length) void war.guns.give('enfield', { spare: 200, draw: false });
    for (let i = 0; i < 45; i++) (await step(), watch(false));
    if (P.state !== 'foot' || Math.abs(P.position.y - W.floorAt(s[0], s[1])) > 1) return void res.skipped++;
    if (gun && war.guns.own.length && !war.guns.now) (I.sim('KeyV', true), await step(), watch(true), I.sim('KeyV', false));
    res.seen[s[3]] = (res.seen[s[3]] ?? 0) + 1;
    log.push(`${s[3]}${gun ? ', gun' : ''}`);
    const long = span(3, 8);
    let base = [],
      until = 0,
      nextTrick = span(0.2, 1),
      yaw = s[2],
      on = [];
    for (t = 0; t < long; t += 1 / 60) {
      if (t >= until) {
        base = pick(MOVES).split(' ').filter(Boolean);
        until = t + span(0.15, 1.7);
        log.push(`${t.toFixed(2)} ${base.join('+').replace(/Key|Left/g, '') || '-'}`);
      }
      if (t >= nextTrick) {
        /* two at once is what breaks him */ nextTrick = t + (R() < 0.45 ? span(0.05, 0.4) : span(0.4, 1.6));
        const k = pick(bag),
          for_ = /sit/.test(k) ? span(0.6, 1) : /KeyQ|KeyE|KeyH|aim|hitting/.test(k) ? span(0.05, 1.3) : 0.07,
          from = V().set(P.position.x + span(-1, 1), P.position.y, P.position.z + span(-1, 1));
        log.push(`${t.toFixed(2)} ${k.replace('Key', '')}${for_ > 0.1 ? ` ${for_.toFixed(1)} s` : ''}`);
        if (k === 'hurt') P.damage(4, from);
        else if (k === 'knock') P.knock(from, 2);
        else if (k === 'lift') {
          const m = !P.reach.load && P.state === 'foot' && box();
          if (m) P.carry(m);
        } else if (k === 'drop') P.reach.load && P.carry(null);
        else if (k === 'turn') yaw += span(-3, 3);
        else if (k === 'KeyE' && g.interact.current && !NICE.test([g.interact.current.label].flat()[0] ?? '')) void 0;
        else on.push([k, t + for_]);
      }
      on = on.filter((q) => q[1] > t);
      const has = (k) => on.some((q) => q[0] === k);
      I.mouse.right = has('aim');
      if (has('hitting')) I.mouse.leftHit = I.mouse.left = Math.floor(t * 60) % 14 === 0;
      else I.mouse.left = false;
      g.paused = has('pause');
      if (P.state !== 'foot') press([]);
      else if (has('sit')) press(['KeyC']);
      else press([...base, ...on.map((q) => q[0]).filter((k) => /^(Key|Space|Alt)/.test(k))]);
      const C = P.camera;
      C.yaw += Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw)) * 0.2;
      if (P.health < 40 && !o.night) P.health = 100;
      if (g.ui.blocking) (I.sim('Escape', true), await step(), I.sim('Escape', false));
      await step();
      watch(true);
    }
    /* everything is let go: he has to stand as he stood */ press([]);
    I.mouse.right = I.mouse.left = false;
    g.paused = false;
    log.push(`${t.toFixed(2)} lets go`);
    if (P.reach.load) P.carry(null);
    const rest = async (secs) => {
      for (let e = t + secs; t < e; t += 1 / 60) {
        await step();
        watch(true);
      }
    };
    await rest(1.6);
    if (P.crouching && !P.sitting) (I.sim('KeyC', true), await rest(0.05), I.sim('KeyC', false));
    if (P.sitting) (I.sim('KeyW', true), await rest(0.1), I.sim('KeyW', false));
    await rest(1.8);
    await ends(rest);
    res.rounds++;
  };
  /** He comes to rest: does he stand as he stood? */
  const ends = async (rest) => {
    for (let i = 0; i < 6 && (P.down > 0 || P.stun > 0 || P.limp || !P.grounded); i++) await rest(1);
    if (!P.grounded && P.state === 'foot') fault('hangs in the air for ever', 1, doing());
    if (P.state !== 'foot' || !P.grounded || P.crouching || P.camera.mode !== 'follow') return;
    let l = [];
    /* he may wipe his forehead: that is over soon, what is stuck stays */ for (let i = 0; i < 4; i++) {
      l = left();
      if (!l.length) return;
      await rest(1.5);
    }
    const names = [...new Set(l.map((q) => q[0]))].join(', ');
    fault('something stays behind: ' + names, Math.max(...l.map((q) => q[1])), doing(), l.map((q) => `${q[0]} ${q[1].toFixed(0)}`).join(', '));
  };
  /** One of the 86 movements, on level ground with boxes in his way. */
  const scene = async (name, q, n) => {
    round = n;
    log = [name];
    tel = still = 0;
    last.clear();
    await clear();
    const [x, z] = [300.2, -236.3],
      gone = (q.boxes ?? []).map(([d, half, h]) => {
        const y = W.floorAt(x + d, z) + h / 2 - 0.15,
          m = new T.Mesh(new T.BoxGeometry(half * 2, h + 0.3, 3), new T.MeshStandardMaterial({ color: 0xa08560 })),
          c = ph.staticBox(x + d, y, z, half, (h + 0.3) / 2, 1.5);
        m.position.set(x + d, y, z);
        g.scene.add(m);
        return () => (m.removeFromParent(), ph.world.removeCollider(c, false));
      });
    P.teleport(x, z, Math.PI / 2, q.boxes?.[0]?.[0] === 0 ? W.floorAt(x, z) + q.boxes[0][2] : W.floorAt(x, z));
    P.camera.yaw = Math.PI / 2;
    const alone = () => {
      for (const p of g.npcs.list) if (Math.hypot(p.position.x - x, p.position.z - z) < 14) p.position.x += 60;
    };
    for (let i = 0; i < 45; i++) (alone(), await step(), watch(false));
    const at = (k) => q[k] !== undefined && t >= q[k] && t < q[k] + 1 / 60 - 1e-6,
      end = Math.max(...q.keys.map((k) => k[0]), q.hit ?? 0, q.knock ?? 0, q.pause ?? 0, (q.turn ?? 0) + 0.5) + 1.2;
    for (t = 0; t < end; t += 1 / 60) {
      let k = '';
      for (const l of q.keys) if (t >= l[0]) k = l[1];
      if (t > q.again && t < q.again + 0.1) k = 'Space';
      if (t > q.low && t < q.low + 0.1) k = 'KeyC';
      if (t > q.turn && t < q.turn + 0.5) k = 'KeyS';
      press(k.split(' ').filter(Boolean));
      const from = V().set(P.position.x + 1, P.position.y, P.position.z);
      if (at('hit')) P.damage(12, from);
      if (at('knock')) P.knock(from, 2);
      if (q.pause !== undefined) g.paused = t >= q.pause && t < q.pause + 0.5;
      alone();
      await step();
      watch(true);
    }
    const rest = async (secs) => {
      for (let e = t + secs; t < e; t += 1 / 60) (alone(), await step(), watch(true));
    };
    press([]);
    if (P.crouching) (press(['KeyC']), await rest(0.07), press([]));
    await rest(2);
    await ends(rest);
    gone.forEach((f) => f());
    res.rounds++;
  };
  /** What is different from how he stood at the beginning, seconds after the last key. */
  const left = () => {
    /* the mission has kept him low from the start */ if (zero.hips < 0.7) return [];
    /* a gesture: it ends by itself */ if (P.mind?.held || P.rig.over.some((x) => x.upper && !x.out)) return [];
    const l = [],
      lean = (a, b, z) => {
        const d = z[b].p.clone().sub(z[a].p);
        return Math.atan2(Math.hypot(d.x, d.z), d.y) * deg;
      },
      add = (n, d, most) => Math.abs(d) > most && l.push([n, Math.abs(d)]),
      gun = !!P.arms?.now;
    add('back', lean('Pelvis', 'Spine2', now) - lean('Pelvis', 'Spine2', zero), gun ? 16 : 6);
    add('neck', lean('Spine2', 'Head', now) - lean('Spine2', 'Head', zero), gun ? 22 : 14);
    add('hips', (now.Pelvis.w.y - P.position.y - zero.hips) * 100, 12);
    if (!gun) for (const s of 'LR') add('hand', (now[`${s}_Hand`].p.y - now.Pelvis.p.y - (zero[`${s}_Hand`].p.y - zero.Pelvis.p.y)) * 100, 9);
    for (const x of P.rig.over) if (!x.upper && !x.out && x.w > 0.3) l.push([`plays ${x.c.name}`, 1]);
    for (const k of ['bend', 'sink', 'kneel', 'tilt', 'step', 'carry', 'roll', ...(gun ? [] : ['twist'])]) add(k, (P.rig[k] ?? 0) * 100, gun ? 12 : 6);
    if (!gun)
      (P.rig.palms.forEach((p) => add('palm', p.w * 100, 8)),
        P.rig.footW.forEach((w) => add('foot held', w * 100, 5)),
        add('elbows', (P.rig.elbows ?? 0) * 100, 5));
    return l;
  };
  let hub = null;
  const area = (n) => {
    if (!hub || n % 8 === 0 || o.only !== undefined) {
      const r = dice(o.seed * 977 + Math.floor(n / 8)),
        i = Math.floor((r() * D.length) / 4) * 4;
      hub = [D[i], D[i + 2]];
    }
    return hub;
  };
  const home = () => {
    const w = g.missions.run?.data?.way,
      m = R() < 0.4 && w?.length ? pick(w) : null;
    return m && Math.hypot(m.x - P.position.x, m.z - P.position.z) < 90 ? [m.x, m.z] : [P.position.x, P.position.z];
  };

  /* how he stands, on level ground without a gun */ {
    const [x, z] = o.night ? [P.position.x, P.position.z] : [300.2, -236.3];
    if (!o.night) (await clear(), P.teleport(x, z, Math.PI / 2, W.floorAt(x, z)));
    let since = 0;
    /* he has to have stood for a second */ const lies = () => (
      read(),
      (since = now.Pelvis.w.y - P.position.y < 0.78 || P.rig.over.length || P.mind?.held || Math.abs(P.rig.lookYaw) > 0.15 ? 0 : since + 1) < 60
    );
    for (let i = 0; i < 150; i++) await step();
    for (let i = 0; i < 3000 && (P.state !== 'foot' || P.camera.mode !== 'follow' || P.crouching || P.velocity.length() > 0.1 || lies()); i++) {
      /* some checkpoints begin low: he gets up */ if (i > 300 && now.Pelvis.w.y - P.position.y < 0.78 && i % 240 < 4) press(P.crouching ? ['KeyC'] : ['KeyW']);
      else press([]);
      await step();
    }
    press([]);
    read();
    const f = (k) =>
      now[k].w.y -
      ph.raycast(
        V()
          .copy(now[k].w)
          .setY(P.position.y + 0.6),
        new T.Vector3(0, -1, 0),
        2,
        SOLID,
      ).point.y;
    zero = Object.fromEntries(JOINTS.map((k) => [k, { p: now[k].p.clone(), q: now[k].q.clone() }]));
    zero.sole = (f('L_Foot') + f('R_Foot')) / 2;
    zero.toe = (f('L_Toe0') + f('R_Toe0')) / 2;
    zero.hips = now.Pelvis.w.y - P.position.y;
    res.zero = { sole: +zero.sole.toFixed(3), toe: +zero.toe.toFixed(3), hips: +zero.hips.toFixed(3) };
  }
  void (async () => {
    if (o.scenes)
      for (const [i, [k, q]] of Object.entries(o.scenes).entries())
        await scene(k, q, i).catch((e) => res.errors.push(`${k}: ${(e.stack ?? e.message).slice(0, 300)}`));
    for (let n = o.only ?? 0; !res.stop && !o.scenes; n++) {
      try {
        await play(n);
      } catch (e) {
        res.errors.push((e.stack ?? e.message).slice(0, 300));
        if (res.errors.length > 5) break;
      }
      if (o.only !== undefined) break;
      if (o.night && g.missions.run?.over) for (let i = 0; i < 1200 && g.missions.run?.over; i++) await step();
    }
    res.log = log;
    res.over = true;
  })();
}

async function main() {
  const args = process.argv.slice(2),
    opt = (k, d) => {
      const i = args.indexOf(k);
      return i < 0 ? d : args.splice(i, 2)[1];
    },
    mins = +opt('--mins', 8),
    ref = opt('--ref', ''),
    at = opt('--at', ''),
    look = opt('--look', ''),
    words = args.slice(1),
    name = args[0] ?? 'map.1',
    [where, seed = '1', ...more] = name.split('.'),
    only = more.find((x) => /^\d+$/.test(x)),
    pics = more.includes('pics') || process.env.SHOTS ? 40 : 0,
    raw = more.includes('raw'),
    night = where === 'night',
    moves = where === 'moves' ? Object.fromEntries(Object.entries(scenes()).filter(([n]) => words.every((w) => n.includes(w)))) : null;
  Object.assign(process.env, { BLIND: '1', FAST: '1', LONG: String(mins + 14) });
  if (pics) (delete process.env.DARK, (process.env.SHOTS = '1'));
  else process.env.DARK = '1';
  fs.mkdirSync(OUT, { recursive: true });
  const { launch } = await import('./browser.mjs');
  let url = ref ? '' : process.env.URL_BASE,
    srv = null,
    root = ROOT;
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: 'inherit' });
  if (ref) {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'wild-'));
    git('worktree', 'add', '-q', '--detach', '--force', root, ref);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'));
  }
  if (!url) {
    srv = await createServer({
      root,
      logLevel: 'error',
      cacheDir: path.join(os.tmpdir(), `wild-vite-${process.pid}`),
      server: { port: 5900 + Math.floor(Math.random() * 90), hmr: false, watch: null },
    });
    await srv.listen();
    url = srv.resolvedUrls.local[0].replace(/\/$/, '');
  }
  const b = await launch(),
    errs = new Set();
  let r = null;
  try {
    const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
    await p.routeWebSocket(/.*/, () => {});
    p.on('pageerror', (e) => errs.add((e.stack ?? e.message).slice(0, 300)));
    await p.goto(`${url}/?qa&t=12&quality=low${night ? `&mission=s01_night&step=${+seed % 8}` : ''}${raw ? '&posefix=0' : ''}`, {
      waitUntil: 'load',
      timeout: 240000,
    });
    await p.waitForFunction('window.__ready', null, { timeout: 500000 });
    const t0 = Date.now();
    /* `wild` waits for frames, and frames come only while somebody waits for time to pass */ const ready = p.evaluate(wild, {
      seed: +seed,
      only: only === undefined ? undefined : +only,
      night,
      pics,
      scenes: moves,
      look: look.split(',').filter(Boolean).map(Number),
      at: at ? at.split(',').map(Number) : null,
    });
    let up = false;
    ready.then(
      () => (up = true),
      (e) => errs.add('the test itself: ' + e.message.slice(0, 400)),
    );
    while (!up && !errs.size && Date.now() - t0 < 240000) await p.waitForTimeout(200);
    while (up) {
      await p.waitForTimeout(1000);
      const s = await p.evaluate(() => ({ over: __wild.over, n: __wild.rounds, s: __wild.secs }));
      if (s.over) break;
      if (Date.now() - t0 > mins * 60000) await p.evaluate(() => (__wild.stop = true));
      if (Date.now() - t0 > mins * 60000 + 90000) break;
    }
    r = await p.evaluate(() => window.__wild);
    r.fix = await p.evaluate(() =>
      Object.entries(
        (window.__posefix ?? []).reduce(
          (a, x) => ((a[`${x.what} ${x.by ?? ''} | ${x.state ?? ''}`] = (a[`${x.what} ${x.by ?? ''} | ${x.state ?? ''}`] ?? 0) + 1), a),
          {},
        ),
      ),
    );
  } catch (e) {
    errs.add('broke off: ' + e.message.slice(0, 300));
  } finally {
    await b.close().catch(() => {});
    await srv?.close();
    if (ref) (fs.rmSync(path.join(root, 'node_modules'), { force: true }), git('worktree', 'remove', '--force', root));
  }
  if (r) {
    const l = Object.values(r.faults).sort((a, b) => b.count - a.count);
    console.log(
      `${name}: ${r.rounds} rounds, ${Math.round(r.secs)} s of the game, ${r.skipped} places left out, ${JSON.stringify(r.seen)}, stands ${JSON.stringify(r.zero)}`,
    );
    for (const f of l) {
      const a = f.at[0];
      console.log(
        `FAIL  ${f.n} | ${f.main} | ${f.count} x, worst ${f.worst.toFixed(0)} | ${where}.${seed}.${a.round} at ${a.pos[0]},${a.pos[2]} from ${a.from} after ${a.t} s: ${a.keys} ${a.more ? `| ${a.more} ` : ''}| ${a.state} ${JSON.stringify(a.ch)} ${a.clips.join(', ')}`.slice(
          0,
          700,
        ),
      );
    }
    for (const [k, n] of r.fix ?? []) console.log(`FIXED ${n} x ${k}`);
    for (const e of r.errors) errs.add(e);
    if (only !== undefined) console.log(r.log.join('\n'));
    r.pics.forEach((q, i) => {
      if (!q.jpg.length) return;
      q.jpg.forEach((u, k) => fs.writeFileSync(path.join(OUT, `wild-${name}-${i}${'ab'[k]}.jpg.txt`), u.split(',')[1]));
      console.log(`picture ${i}: ${q.key}, round ${q.round} at ${q.t} s`);
    });
    delete r.pics;
    fs.writeFileSync(path.join(OUT, `wild-${name}.json.txt`), JSON.stringify(r));
    for (const e of errs) console.log('FAIL  error in the page: ' + e.replace(/\s+/g, ' '));
    console.log(l.length || errs.size ? `STOPPED: FAILED, ${l.length} kinds of faults` : 'ALL PASS');
    process.exit(l.length || errs.size ? 1 : 0);
  }
  for (const e of errs) console.log('FAIL  ' + e.replace(/\s+/g, ' '));
  console.log('STOPPED: no result');
  process.exit(1);
}
await main();
