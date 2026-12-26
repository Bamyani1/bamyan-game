// The game as pictures one after another, with the clock moved by hand: exactly 60 steps a second however slow the computer is.
// node tools/qa/film.mjs [walk turn look wall jump crowd car bump bike fight dirt_buggy roll_truck ...]   nothing = all of them
//   --out dir     sheets of pictures and numbers.json, default work/film
//   --every n     one picture every n frames (default 10), --cols n pictures in a row (default 6), --size 320x180 of one picture
//   --url http..  a running game instead of building this one
//   --few         draws only the frames that become pictures: for a computer without a graphics chip
//   --near 3.2    looks at him from the side from this near, --side a from another side (radians, 1.3)
//   --query '&..' more for the address, for example '&quality=low&only=player,vehicles&notraffic'
// Numbers for every scene: how fast the hero or the car answers a key, jumps of the camera or the body, and how far a foot slides while it stands.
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
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/film'))),
  [PW, PH] = opt('--size', '320x180').split('x').map(Number),
  EVERY = +opt('--every', 10),
  COLS = +opt('--cols', 6);

/** In the page: the scenes. Each one sets the stage and gives back what the hands do at every frame. */
function stage({ PW, PH, EVERY, COLS, FEW, NEAR, SIDE }) {
  const g = window.__game,
    I = g.input,
    T = window.THREE,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    F = 60,
    held = new Set();
  const keys = (l) => {
    for (const k of [...held])
      if (!l.includes(k)) {
        held.delete(k);
        I.sim(k, false);
      }
    for (const k of l)
      if (k && !held.has(k)) {
        held.add(k);
        I.sim(k, true);
      }
  };
  const at = (x, z, yaw, y) => {
      g.player.teleport(x, z, yaw, y);
      g.player.camera.yaw = yaw;
      g.player.camera.pitch = -0.12;
    },
    car = (look, x, z, yaw, kind = 'corolla') => {
      const v = g.vehicles.spawn(kind, { x, z, yaw, look, id: 'film' });
      return v;
    };
  /** keys over time: [[seconds, 'KeyW KeyD'], ...] */ const plan = (l, more) => (s, i) => {
      let k = '';
      for (const [t, q] of l) if (s >= t) k = q;
      keys(k.split(' ').filter(Boolean));
      more?.(s, i);
    },
    mouse = (dx, dy = 0) => {
      I.mouse.dx += dx;
      I.mouse.dy += dy;
    };
  /** on the road near this spot, looking along it */ const street = (x, z, tx, tz) => {
    const [a, b] = g.vehicles.route({ x, y: 0, z }, { x: tx, y: 0, z: tz }),
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    at(a[0], a[1], yaw);
    return yaw;
  };
  /** a car on that road, and he beside its door (l to the left, f in front of its middle) or in it */ const ride = (kind, look, l = 2, f = 0) => {
    const yaw = street(420, -262, 60, -232),
      { x, z } = g.player.position,
      L = [Math.cos(yaw), -Math.sin(yaw)],
      D = [Math.sin(yaw), Math.cos(yaw)],
      v = car(look, x, z, yaw, kind);
    if (l === null) g.vehicles.enter(v);
    else {
      const px = x + L[0] * l + D[0] * f,
        pz = z + L[1] * l + D[1] * f;
      at(px, pz, Math.atan2(x - px, z - pz));
    }
    return v;
  };
  const foes = (n) => {
    const p = g.player.position;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + 0.5,
        c = g.npcs.spawn({
          model: i % 2 ? 'looter_a' : 'looter_b',
          x: p.x + Math.sin(a) * 5,
          z: p.z + Math.cos(a) * 5,
          yaw: a + Math.PI,
          id: 'film' + i,
          story: true,
          health: 80,
        });
      c.setHostile(true, { aggro: 40 });
    }
  };
  const S = {
    walk: {
      secs: 9,
      set: () => street(60, -232, 700, -262),
      hands: plan([
        [0.5, 'KeyW'],
        [2.5, ''],
        [3.5, 'KeyW'],
        [4.5, 'KeyW ShiftLeft'],
        [6.5, 'KeyW'],
        [7.2, ''],
      ]),
    },
    turn: {
      secs: 8,
      set: () => street(60, -232, 700, -262),
      hands: plan([
        [0.4, 'KeyW'],
        [1.6, 'KeyS'],
        [2.8, 'KeyD'],
        [4, 'KeyW KeyA'],
        [5, 'KeyW ShiftLeft'],
        [6.3, 'KeyS ShiftLeft'],
      ]),
    },
    look: {
      secs: 5,
      set: () => street(95, -229, 700, -262),
      hands: plan([[2, 'KeyW']], (s) => {
        if (s > 0.3 && s < 1.3) mouse(50);
        if (s > 2.5 && s < 4.5) mouse(30 * Math.sin((s - 2.5) * 6.28), 6 * Math.cos((s - 2.5) * 3));
      }),
    },
    jump: {
      secs: 7,
      set: () => street(60, -232, 700, -262),
      hands: plan([
        [0.4, 'Space'],
        [0.6, ''],
        [2, 'KeyW'],
        [3, 'KeyW Space'],
        [3.2, 'KeyW'],
        [4.4, 'KeyW ShiftLeft'],
        [5.4, 'KeyW ShiftLeft Space'],
        [5.6, 'KeyW ShiftLeft'],
      ]),
    },
    crouch: {
      secs: 5,
      set: () => street(60, -232, 700, -262),
      hands: plan([
        [0.4, 'KeyC'],
        [0.6, ''],
        [1.4, 'KeyW'],
        [3, 'KeyC KeyW'],
        [3.2, 'KeyW'],
      ]),
    },
    fight: {
      secs: 9,
      set: () => {
        street(420, -262, 60, -232);
        foes(3);
      },
      hands: (s, i) => {
        const P = g.player;
        P.health = Math.max(P.health, 60);
        const o = g.npcs.list.filter((c) => c.hostile && !c.down).sort((a, b) => a.position.distanceTo(P.position) - b.position.distanceTo(P.position))[0];
        if (!o) return keys([]);
        const dx = o.position.x - P.position.x,
          dz = o.position.z - P.position.z,
          d = Math.hypot(dx, dz),
          e = wrap(Math.atan2(dx, dz) - P.camera.yaw);
        mouse(-Math.max(-30, Math.min(30, (e / 0.0021) * 0.1)));
        keys(s > 5 && s < 6 ? ['KeyQ'] : [d > 1.35 ? 'KeyW' : '', s > 6.5 && s < 6.6 ? 'Space' : '']);
        if (d < 1.9 && i % 26 === 0 && (s < 5 || s > 7)) I.mouse[((i / 26) % 3) | 0 ? 'leftHit' : 'rightHit'] = true;
      },
    },
    /** a guard taken from behind, then down on one knee and up again */
    take: {
      secs: 6.5,
      set: () => {
        const yaw = street(420, -262, 60, -232),
          p = g.player.position;
        g.npcs.spawn({ model: 'looter_a', x: p.x + Math.sin(yaw) * 1.1, z: p.z + Math.cos(yaw) * 1.1, yaw, id: 'film0', story: true });
      },
      hands: (s, i) => {
        const P = g.player;
        if (i === 30) void P.takeDown(g.npcs.list.find((c) => c.id === 'film0')).then((ok) => console.log('laid down', ok));
        if (i === 240) void P.kneel(true).then(() => P.kneel(false));
      },
    },
    /** three friends get in with him, each by a door of their own, ride along and get out */
    mates: {
      secs: 14,
      set: () => {
        const v = ride('corolla', 'corolla', 2.4, 0.5),
          c = Math.cos(v.yaw),
          n = Math.sin(v.yaw);
        [
          ['man_a', 60, 2.6, -1.8],
          ['woman_a', 65, 3.4, -2.6],
          ['man_a', 64, -2.4, -3],
        ].forEach(([model, look, l, f], i) =>
          g.npcs.spawn({ model, look, story: true, id: 'film' + i, x: v.position.x + c * l + n * f, z: v.position.z - n * l + c * f, yaw: v.yaw }),
        );
      },
      hands: (s, i) => {
        const v = g.vehicles.list.find((c) => c.id === 'film'),
          l = [0, 1, 2].map((k) => g.npcs.list.find((c) => c.id === 'film' + k));
        if (i === 6) l.forEach((p, k) => void p.getIn(v, k + 1).then((ok) => console.log('sits', k + 1, ok, p.rig.root.parent === v.root)));
        if (i === 660) l.forEach((p, k) => void p.getOut().then(() => console.log('out', k + 1, p.position.distanceTo(v.position).toFixed(2))));
        keys(s > 0.3 && s < 0.5 ? ['KeyF'] : s > 7 && s < 9 ? ['KeyW'] : s >= 9 && s < 10.6 ? ['KeyS'] : s > 11.2 && s < 11.4 ? ['KeyF'] : []);
      },
    },
    /** somebody drives it: he and his passenger get out before he gets in */
    jack: {
      secs: 8,
      set: () => {
        const v = ride('corolla', 'corolla', 2.4, -0.6);
        v.setAi({ mode: 'park' });
        v.pass = 1;
      },
      hands: plan([
        [0.3, 'KeyF'],
        [0.5, ''],
      ]),
    },
    /** a shared taxi stops and somebody gets out of it */
    drop: {
      secs: 6,
      set: () => {
        const v = ride('taxi', 'taxi', 3, -2);
        v.setAi({ mode: 'park' });
        v.pass = 1;
        g.vehicles.ctx.dropOff(v);
      },
      hands: plan([[0, '']]),
    },
    /** the friends one can play, one after the other */
    friends: {
      secs: 8,
      set: () => street(60, -232, 700, -262),
      hands: (s, i) => {
        const l = ['latif', 'roya', 'ali', 'jan'];
        if (i % 120 === 0) void g.player.become(l[i / 120]);
        keys(i % 120 > 40 ? ['KeyW'] : []);
      },
    },
    /** straight into the nearest wall, then along it with the view turning against it */
    wall: {
      secs: 8,
      set: () => {
        at(66, -212.5, 0);
      },
      hands: plan(
        [
          [0.3, 'KeyW'],
          [2.5, 'KeyW KeyA'],
          [4.5, 'KeyW KeyD'],
          [6.5, 'KeyS'],
        ],
        (s) => {
          if (s > 3 && s < 4) mouse(18);
          if (s > 5 && s < 6) mouse(-30);
        },
      ),
    },
    wall2: {
      secs: 8,
      set: () => {
        at(69, -212.5, 0);
      },
      hands: plan(
        [
          [0.3, 'KeyW'],
          [2.5, 'KeyW KeyA'],
          [4.5, 'KeyW KeyD'],
          [6.5, 'KeyS'],
        ],
        (s) => {
          if (s > 3 && s < 4) mouse(18);
          if (s > 5 && s < 6) mouse(-30);
        },
      ),
    },
    wall3: {
      secs: 8,
      set: () => {
        at(62.5, -212.5, 0);
      },
      hands: plan(
        [
          [0.3, 'KeyW'],
          [2.5, 'KeyW KeyA'],
          [4.5, 'KeyW KeyD'],
          [6.5, 'KeyS'],
        ],
        (s) => {
          if (s > 3 && s < 4) mouse(18);
          if (s > 5 && s < 6) mouse(-30);
        },
      ),
    },
    /** through the crowd of the bazaar */
    crowd: {
      secs: 8,
      set: () => street(95, -229, 700, -262),
      hands: plan([
        [0.2, 'KeyW'],
        [4, 'KeyW ShiftLeft'],
      ]),
    },
    bike: {
      secs: 14,
      set: () => ride('motorbike', 'motorbike', 1.4),
      hands: plan([
        [0.3, 'KeyF'],
        [0.5, ''],
        [2, 'KeyW'],
        [5, 'KeyW KeyA'],
        [5.6, 'KeyW KeyD'],
        [6.6, 'KeyW'],
        [8, 'KeyS'],
        [10, ''],
        [11, 'KeyF'],
        [11.2, ''],
      ]),
    },
    /** as fast as it goes into whatever comes */
    bump: {
      secs: 9,
      set: () => ride('corolla', 'corolla', null),
      hands: plan([
        [0.2, 'KeyW'],
        [4, 'KeyW KeyA'],
        [5.2, 'KeyW'],
        [7.5, 'KeyS'],
      ]),
    },
    /** the hand brake and a slide */
    slide: {
      secs: 9,
      set: () => ride('corolla', 'corolla', null),
      hands: plan([
        [0.2, 'KeyW'],
        [3.5, 'KeyW KeyD Space'],
        [4.3, 'KeyW KeyA'],
        [5.2, 'KeyW'],
        [7, 'KeyS'],
      ]),
    },
    car: {
      secs: 14,
      set: () => ride('corolla', 'corolla'),
      hands: plan([
        [0.3, 'KeyF'],
        [0.5, ''],
        [3, 'KeyW'],
        [6.5, 'KeyW KeyA'],
        [7, 'KeyW KeyD'],
        [7.8, 'KeyW'],
        [8.6, 'KeyS'],
        [10.6, ''],
        [11.5, 'KeyF'],
        [11.7, ''],
      ]),
    },
  };
  /** in and out of each kind through its door, from the driver's side, the other side and behind */
  for (const [n, kind, look, l, f] of [
    ['in_corolla', 'corolla', 'corolla', 2.2, 0.5],
    ['in_wagon', 'corolla', 'wagon', -2.2, 0],
    ['in_surf', 'hilux', 'surf', 2.2, -1.5],
    ['in_hilux', 'hilux', 'hilux', 1.2, 3.6],
    ['in_jeep', 'hilux', 'jeep', 2.2, -0.5],
    ['in_van', 'van', 'van', -2.2, 0],
    ['in_minibus', 'van', 'minibus', 2.3, 1.5],
    ['in_truck', 'truck', 'truck', 2.5, 1.5],
    ['in_bike', 'motorbike', 'motorbike', 1.6, -0.6],
    ['in_zarang', 'zarang', 'zarang', 1.8, -0.6],
    ['in_cargo', 'zarang', 'cargo', 1.8, -0.6],
  ])
    S[n] = {
      secs: 5.5,
      set: () => {
        ride(kind, look, l, f);
        g.player.camera.yaw += 0.5;
      },
      hands: plan([
        [0.3, 'KeyF'],
        [0.5, ''],
        [3, 'KeyF'],
        [3.2, ''],
      ]),
    };
  /** the most open, dry and level place of bare earth, found once */ let field = null;
  const open = () => {
    const w = g.world,
      dry = (x, z) => (w.surfaceAt(x, z) === 'dirt' || w.surfaceAt(x, z) === 'gravel') && w.wetAt(x, z) < 0.1;
    let best = 0;
    if (!field)
      for (let x = -1800; x < 1800; x += 23)
        for (let z = -1700; z < 1700; z += 23) {
          if (w.surfaceAt(x, z) !== 'dirt' || !dry(x, z) || w.urbanAt(x, z) > 0.1 || !w.isClear(x, z, 20)) continue;
          let n = 0;
          const h = w.heightAt(x, z);
          for (let a = 0; a < 6.2; a += 0.52)
            for (const d of [12, 24, 36]) {
              const px = x + Math.sin(a) * d,
                pz = z + Math.cos(a) * d;
              if (dry(px, pz) && w.isClear(px, pz, 4) && Math.abs(w.heightAt(px, pz) - h) < d * 0.07) n++;
            }
          if (n > best) {
            best = n;
            field = { x, z, n };
          }
        }
    if (!field) throw new Error('no bare earth found');
    return field;
  };
  /** on that place: full gas, a bend, the rear wheels locked, gas again. The game's own camera, or with near: seen from in front of the nose. */
  for (const [kind, look] of [
    ['corolla', 'corolla'],
    ['hilux', 'hilux'],
    ['van', 'van'],
    ['truck', 'truck'],
    ['motorbike', 'motorbike'],
    ['zarang', 'zarang'],
    ['hilux', 'buggy'],
  ])
    for (const near of [0, look === 'truck' ? 11 : 7.5])
      S[(near ? 'roll_' : 'dirt_') + look] = {
        secs: 8,
        near,
        side: 0.45,
        set: () => {
          const f = open();
          at(f.x, f.z - 40, 0);
          g.vehicles.enter(car(look, f.x, f.z - 40, 0, kind));
        },
        hands: plan([
          [0.2, 'KeyW'],
          [4, 'KeyW KeyA'],
          [5.4, 'Space KeyA'],
          [6, 'KeyW'],
        ]),
      };
  let skip = false,
    cur = null;
  if (FEW || NEAR || Object.values(S).some((q) => q.near)) {
    const e = __game.engine,
      draw = e.render.bind(e),
      P = __game.player,
      c = __game.camera;
    const fx = g.scene.getObjectByName('veh_fx');
    e.render = (...a) => {
      if (skip) return;
      /* dust made in frames that were not drawn would never reach the graphics chip */ if (FEW && fx)
        for (const q of Object.values(fx.geometry.attributes))
          if (q.clearUpdateRanges && q.itemSize === 4) {
            q.clearUpdateRanges();
            q.needsUpdate = true;
          }
      const nr = cur?.near ?? NEAR,
        sd = cur?.near ? cur.side : SIDE;
      if (nr) {
        const b = P.root.position,
          y = (P.vehicle ? P.vehicle.yaw : P.yaw) + sd;
        if (P.vehicle && !P.boarding) b0.copy(P.vehicle.root.position);
        else b0.copy(b);
        c.position.set(b0.x + Math.sin(y) * nr, b0.y + 1.35, b0.z + Math.cos(y) * nr);
        c.lookAt(b0.x, b0.y + 0.85, b0.z);
        c.updateMatrixWorld();
      }
      return draw(...a);
    };
  }
  const b0 = new window.THREE.Vector3();
  window.__film = {
    S,
    names: Object.keys(S),
    async run(n) {
      const s = S[n],
        V = new T.Vector3(),
        L = new T.Vector3(),
        foot = [new T.Vector3(), new T.Vector3()],
        N = Math.round(s.secs * F),
        out = [],
        pics = Math.ceil(N / EVERY),
        rows = Math.ceil(pics / COLS),
        cv = document.createElement('canvas');
      cv.width = COLS * PW;
      cv.height = rows * PH;
      const x = cv.getContext('2d');
      x.font = '13px sans-serif';
      const C = window.__clock,
        old = new Set(g.npcs.list);
      g.vehicles.wanted = 0;
      /* or the police of an earlier scene take him away */ cur = s;
      s.set();
      skip = !!FEW;
      for (let i = 0; i < 90; i++) await C.step();
      const cam = g.camera,
        P = g.player;
      for (let i = 0; i < N; i++)
        await C.step(
          () => {
            skip = !!FEW && i % EVERY !== 0;
            s.hands(i / F, i);
          },
          () => {
            const v = P.vehicle,
              r = P.rig,
              f = r ? ['L_Foot', 'R_Foot'].map((k, j) => r.bone(k, foot[j]).toArray()) : [];
            cam.getWorldDirection(L);
            if (v) V.copy(v.root.position);
            else V.copy(P.root.position);
            out.push({
              keys: [...held].join(' '),
              cam: cam.position.toArray(),
              look: [Math.atan2(L.x, L.z), Math.asin(L.y)],
              fov: cam.fov,
              body: V.toArray(),
              yaw: v ? v.yaw : P.root.rotation.y,
              v: v ? v.speed : Math.hypot(P.velocity.x, P.velocity.z),
              feet: v ? null : f,
              ground: g.world.floorAt(V.x, V.z, V.y + 0.3),
              roll: v ? [v.root.rotation.x, v.root.rotation.z] : null,
            });
            if (i % EVERY === 0) {
              const k = i / EVERY,
                a = (k % COLS) * PW,
                b = ((k / COLS) | 0) * PH;
              {
                const K = g.engine.canvas,
                  f = Math.min(K.width / PW, K.height / PH),
                  sw = PW * f,
                  sh = PH * f;
                x.drawImage(K, (K.width - sw) / 2, (K.height - sh) / 2, sw, sh, a, b, PW, PH);
              }
              x.fillStyle = '#0008';
              x.fillRect(a, b, 190, 18);
              x.fillStyle = '#fff';
              x.fillText(`${(i / F).toFixed(1)} s  ${[...held].join(' ').replace(/Key|Left/g, '')}`, a + 4, b + 13);
            }
          },
        );
      keys([]);
      if (P.vehicle) g.vehicles.exit?.();
      for (const c of g.npcs.list.filter((c) => !old.has(c) && /^film/.test(c.id))) c.remove?.();
      for (const c of g.vehicles.list.filter((c) => c.id === 'film')) c.remove?.();
      for (let i = 0; i < 30; i++) await C.step();
      return { frames: out, sheet: cv.toDataURL('image/jpeg', 0.88) };
    },
  };
}

const r2 = (v) => Math.round(v * 100) / 100,
  sub = (a, b) => a.map((v, i) => v - b[i]),
  len = (a) => Math.hypot(...a),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** What a hand and an eye would feel. */
function judge(f) {
  const o = {},
    jerk = (get, name, min) => {
      const l = [];
      for (let i = 2; i < f.length; i++) {
        const a = get(f[i]),
          b = get(f[i - 1]),
          c = get(f[i - 2]);
        if (!a || !b || !c) continue;
        const d = len(a.map((v, k) => (name === 'camTurn' || name === 'bodyTurn' ? wrap(v - b[k]) - wrap(b[k] - c[k]) : v - 2 * b[k] + c[k])));
        if (d > min) l.push([r2(i / 60), r2(d * 1000)]);
      }
      l.sort((x, y) => y[1] - x[1]);
      o[name] = { n: l.length, worst: l.slice(0, 6) };
    };
  jerk((x) => x.cam, 'camJump', 0.02);
  jerk((x) => x.look, 'camTurn', 0.012);
  jerk((x) => x.body, 'bodyJump', 0.015);
  jerk((x) => [x.yaw], 'bodyTurn', 0.03); // mm or milliradians from one frame to the next, beyond an even motion
  // answers: from a change of keys to the first real change of speed, and to 90 % of the new speed
  o.answers = [];
  for (let i = 1; i < f.length; i++)
    if (f[i].keys !== f[i - 1].keys) {
      let e = i + 1;
      while (e < f.length && f[e].keys === f[i].keys) e++;
      const v0 = f[i - 1].v,
        v1 = f[Math.min(e, f.length) - 1].v;
      if (Math.abs(v1 - v0) < 0.4) continue;
      let a = i;
      while (a < e && Math.abs(f[a].v - v0) < 0.1 * Math.abs(v1 - v0)) a++;
      let b = i;
      while (b < e && Math.abs(f[b].v - v0) < 0.9 * Math.abs(v1 - v0)) b++;
      o.answers.push(
        `${f[i].keys || 'nothing'}: ${r2(v0)} to ${r2(v1)} m/s, first change after ${Math.round((a - i) * 16.7)} ms, 90 % after ${Math.round((b - i) * 16.7)} ms`,
      );
    }
  // feet: a standing foot (low, and lower than the other or nearly still) should not move over the ground
  let slip = 0,
    steps = 0,
    stand = 0,
    worst = 0;
  for (const j of [0, 1]) {
    let s = 0,
      on = false;
    for (let i = 1; i < f.length; i++) {
      const a = f[i].feet?.[j],
        b = f[i - 1].feet?.[j];
      if (!a || !b) continue;
      const h = a[1] - f[i].ground,
        up = Math.abs(a[1] - b[1]) * 60,
        low = h < 0.13 && up < 0.25;
      if (low) {
        const d = Math.hypot(a[0] - b[0], a[2] - b[2]);
        s += d;
        stand++;
        if (!on) {
          on = true;
        }
      } else if (on) {
        on = false;
        steps++;
        slip += s;
        worst = Math.max(worst, s);
        s = 0;
      }
    }
  }
  o.feet = { steps, slideCmPerStep: r2((slip / Math.max(1, steps)) * 100), worstCm: r2(worst * 100) };
  return o;
}

const b = await launch(),
  names = av.filter((a, i) => !a.startsWith('--') && !(av[i - 1] ?? '').startsWith('--'));
fs.mkdirSync(OUT, { recursive: true });
let url = opt('--url'),
  server = null;
if (!url) {
  const dist = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
  server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5315, host: 'localhost' } });
  url = server.resolvedUrls.local[0];
}
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('error:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  await p.goto(url + '?qa&t=10' + opt('--query', ''));
  await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  await p.evaluate(() => {
    __game.engine.dynamic = false;
    return __clock.take();
  });
  await p.evaluate(stage, { PW, PH, EVERY, COLS, FEW: av.includes('--few'), NEAR: +opt('--near', 0), SIDE: +opt('--side', 1.3) });
  const all = await p.evaluate(() => __film.names),
    res = {};
  for (const n of names.length ? names : all) {
    const { frames, sheet } = await p.evaluate((n) => __film.run(n), n);
    fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(sheet.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(frames));
    res[n] = judge(frames);
    console.log(
      `\n${n}:`,
      JSON.stringify(res[n], null, 1)
        .replace(/\n\s+(-?[\d.]+,?)\n?\s*/g, ' $1')
        .replace(/\n\s*\]/g, ' ]'),
    );
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
} finally {
  await b.close();
  await server?.close();
}
process.exit(0);
