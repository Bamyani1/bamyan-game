// Chapter two for the test bot: how it plays each new mission. `bots` runs inside the page; every entry is one step of a mission. An entry that returns false leaves the moment to the autopilot.
// t: { g, B, T, hold(...keys), tap(key, every), walk(point, key), drive(point, stop, max), out(), mount(vehicle, key), wrap(angle) } from the autopilot in missions.mjs
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /** Finds the place of an old photograph with nothing but the hint on its edge, as a player does. */
  const look = ({ g, T, hold, tap, out }) => {
    const c = g.player.camera,
      e = document.querySelector('.b-old'),
      M = (look.m ??= { t: 0, x: 0, z: 0, side: 0 });
    if (!e || e.classList.contains('side') || document.querySelector('.b-lb')) return false;
    if (g.player.vehicle) {
      out();
      return;
    }
    if (c.mode !== 'photo') {
      hold();
      tap('KeyP', 1.2);
      return;
    }
    const h = e.querySelector('p')?.firstChild?.textContent ?? '',
      p = g.player.position;
    if (T() - M.t > 2) {
      if (/Closer|back|More/.test(h) && Math.hypot(p.x - M.x, p.z - M.z) < 0.4) M.side = T() + 1.5;
      M.t = T();
      M.x = p.x;
      M.z = p.z;
    }
    const key = { Closer: 'KeyW', 'Further back': 'KeyS', 'More to the right': 'KeyD', 'More to the left': 'KeyA' }[h];
    if (key && T() < M.side) hold('KeyW', 'KeyD');
    else hold(...(key ? [key] : []));
    if (/^Turn/.test(h)) c.yaw += /left/.test(h) ? 0.006 : -0.006;
    if (/^Look/.test(h)) c.pitch += /higher/.test(h) ? 0.004 : -0.004;
    if (/^Zoom/.test(h)) c.zoomT *= /in/.test(h.slice(5)) ? 1.006 : 1 / 1.006;
    if (/line up/.test(h)) tap('KeyE', 0.8);
  };
  /** Drives along a line: `off` metres to the side, as fast as `top` and the bends allow. */
  const along = ({ g, B, T, hold, wrap }, L, M, top, off = 0) => {
    const v = g.player.vehicle,
      p = v.position,
      s = v.speed;
    const c = L.near(p.x, p.z, M.s, 60, 40);
    if (c.off < 60) M.s = c.s;
    const fx = Math.sin(v.yaw),
      fz = Math.cos(v.yaw);
    for (const o of [...g.vehicles.list, ...g.npcs.list]) {
      if (o === v || o.down) continue;
      const x = o.position.x - p.x,
        z = o.position.z - p.z,
        f = x * fx + z * fz,
        l = x * fz - z * fx;
      if (f > 0.5 && f < 6 + s * 0.9 && Math.abs(l) < 1.9 && !(Math.abs(o.speed ?? 0) > s + 0.5)) off = l >= 0 ? 2.4 : -2.4;
    }
    const a = L.at(Math.min(L.len, M.s + 5 + s * 0.5), off),
      e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw);
    let want = top;
    for (let d = 6; d < 50; d += 6) {
      const h = Math.abs(wrap(L.at(Math.min(L.len, M.s + d + 6)).yaw - L.at(Math.min(L.len, M.s + d - 6)).yaw)) / 12,
        vc = Math.sqrt(2.8 / Math.max(h, 1e-3));
      want = Math.min(want, Math.sqrt(vc * vc + 2 * 2.2 * d));
    }
    if (Math.abs(e) > 0.7) want = Math.min(want, 6);
    if (T() < M.rev) {
      hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
      return;
    }
    if (Math.abs(s) < 0.6 && want > 2) {
      M.stuck ||= T();
      if (T() - M.stuck > 2) {
        M.stuck = 0;
        if (++M.tries % 3 === 0) {
          hold();
          B.tap('KeyR');
        } else M.rev = T() + 1.5;
      }
    } else M.stuck = 0;
    const k = [];
    if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD');
    if (s < want) k.push('KeyW');
    else if (s > want + 1.2) k.push('KeyS');
    hold(...k);
  };
  const meter = () => document.querySelector('.b-meter')?.textContent ?? '';
  /** Brings the loaded truck down: slow before the bends, short on the pedal, second gear where it is steep. `__pace` makes him careless. */
  const truck = ({ g, B, T, hold, tap, wrap }) => {
    const m = B.run(),
      v = g.player.vehicle,
      L = m.data.line,
      h = m.data.hill,
      F = m.data.flock;
    if (!v || !h || document.querySelector('.b-lb')) return hold();
    const p = v.position,
      s = m.data.s ?? 0,
      V = v.speed,
      wild = window.__pace;
    const a = L.at(Math.min(L.len, s + 6 + V * 0.75)),
      e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw);
    /* against the corner of a yard: back a little, as anybody would, and on nearer to the middle */ const U = (B.stuck ??= { t: 0, back: 0, last: g.time }),
      dt = g.time - U.last;
    U.last = g.time;
    U.t = Math.abs(V) < 0.4 && !m.data.straight ? U.t + dt : 0;
    if (U.t > 3) {
      U.t = 0;
      U.n = (U.n ?? 0) + 1;
      U.back = g.time + 5;
    }
    if (g.time < U.back && !wild) return hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
    let want = wild ?? 8.2;
    if (!wild) {
      for (let d = 4; d < 44; d += 5) {
        const k = Math.abs(wrap(L.at(Math.min(L.len, s + d + 7)).yaw - L.at(Math.min(L.len, s + d - 7)).yaw)) / 14,
          c = Math.sqrt(2.6 / Math.max(k, 1e-3));
        want = Math.min(want, Math.sqrt(c * c + 2 * 1.1 * d));
      }
      if (!F.gone && F.s - s < 95) {
        tap('KeyH', 1.5);
        want = Math.min(want, 4);
      }
      if (!h.pedal) want = Math.min(want, 5.5);
    }
    const y = (d) => {
        const q = L.at(Math.min(L.len, s + d));
        return g.world.heightAt(q.x, q.z);
      },
      steep = (y(4) - y(34)) / 30;
    if (steep > 0.115 && !wild) want = Math.min(want, 5.4);
    const gear = wild ? 5 : want < 5.8 || !h.pedal ? 2 : 3;
    if (h.gear < gear) tap('KeyE', 0.6);
    else if (h.gear > gear) tap('KeyQ', 0.6);
    const k = [];
    if (Math.random() < Math.min(1, Math.abs(e) * 2.8)) k.push(e > 0 ? 'KeyA' : 'KeyD');
    if (V < want - 1.2 && !(m.data.straight && V > 2)) k.push('KeyW');
    else if (V > want + 0.5 && !wild) {
      k.push('KeyS');
      if (!h.pedal) k.push('Space');
    }
    hold(...k);
  };
  /** Presses E where the label says this. */
  const use = ({ g, hold, tap }, re) => {
    if (!re.test(g.interact.current?.label ?? '')) return false;
    hold();
    tap('KeyE', 0.7);
  };
  window.__ch2 = {
    'guest/shops': (t) => {
      const { B, g, hold, walk } = t,
        n = B.run().people.get('guest');
      if (!n || document.querySelector('.b-lb')) return false;
      const q = { x: n.position.x - 4.4, y: n.position.y, z: n.position.z - 1.8 };
      if (/Stand still/.test(meter()) || flat(q, g.player.position) < 1.2) return hold();
      walk(q, 'guest');
    },
    /** Stays some ninety metres behind, nearer when the truck covers it. */
    'guest/road': (t) => {
      const { B, g } = t,
        m = B.run(),
        L = m.data.line,
        car = m.cars.get('clean');
      if (!L || !car || !g.player.vehicle) return false;
      const M = (L.bot ??= { s: L.near(g.player.position.x, g.player.position.z, 0, 400).s, stuck: 0, rev: 0, tries: 0 }),
        d = car.position.distanceTo(g.player.position);
      along(
        t,
        L,
        M,
        Math.max(/has stopped/.test(meter()) ? 4.5 /* rolls past, as a man with something to do */ : 0, Math.abs(car.speed) + (d - (window.__gap ?? 89)) * 0.2),
      );
    },
    /** Always the round tent between him and the Guest. */
    'guest/yurts': (t) => {
      const { B, g, hold, walk, out, wrap } = t,
        n = B.run().people.get('guest'),
        P = g.player;
      if (!n) return false;
      const L = B.run().data.line;
      if (P.vehicle && L?.bot && flat(P.position, n.position) > 75) return along(t, L, L.bot, 9);
      if (P.vehicle) return out();
      if (P.position.distanceTo(n.position) > 40) {
        /* along the road, not through the yard beside it */ if (L?.bot) {
          L.bot.s = L.near(P.position.x, P.position.z, L.bot.s, 60, 40).s;
          if (L.bot.s < L.len - 14) {
            const q = L.at(L.bot.s + 7);
            return walk({ x: q.x, y: P.position.y, z: q.z }, 'near');
          }
        }
        return walk({ x: -560, y: P.position.y, z: 320 }, 'near');
      }
      const Y = [
        [-562.5, 307.5],
        [-555, 307.5],
        [-547.5, 307.5],
      ];
      const c = Y.map(([x, z]) => ({ x, z, d: Math.hypot(n.position.x - x, n.position.z - z) })).sort((a, b) => a.d - b.d)[0];
      const a = Math.atan2(c.x - n.position.x, c.z - n.position.z),
        b = Math.atan2(P.position.x - c.x, P.position.z - c.z),
        r = Math.hypot(P.position.x - c.x, P.position.z - c.z),
        e = wrap(a - b);
      if (Math.abs(e) < 0.2 && r < 5) return hold();
      const q = b + Math.sign(e) * Math.min(Math.abs(e), 0.6),
        R = 4.1;
      P.camera.yaw = Math.atan2(c.x + Math.sin(q) * R - P.position.x, c.z + Math.cos(q) * R - P.position.z);
      hold('KeyW');
    },
    /** Calls, stands still, walks to where the ring is bright. Waits when the wind comes, strikes a match when it won. */
    'lamb/search': ({ g, B, T, hold, tap, walk }) => {
      const m = B.run(),
        w = m.data.wind,
        ear = m.data.ear,
        P = g.player.position,
        M = (m.data.bot ??= { go: 0, yaw: 0, call: 0, heard: null });
      if (!ear || document.querySelector('.b-lb')) return false;
      if (/Light the lantern/.test(B.obj())) {
        hold();
        if (w.s < 0.1) tap('KeyE', 2.4);
        return;
      }
      if (w.s > 0.3) return hold();
      const d = B.run().people.get('omid').position;
      if (ear.t < 0.5 && ear.yaw !== M.heard) {
        M.heard = M.yaw = ear.yaw;
        M.go = T() + 8;
        M.x = P.x;
        M.z = P.z;
      }
      if (T() < M.go && Math.hypot(P.x - M.x, P.z - M.z) < 38)
        return walk({ x: P.x + Math.sin(M.yaw) * 14, y: P.y, z: P.z + Math.cos(M.yaw) * 14 }, 'lamb' + M.yaw);
      hold();
      if (T() - M.call > 5) {
        M.call = T();
        tap('KeyH', 0.5);
      }
    },
    'lamb/home': (t) => {
      const { g, B, hold, walk } = t,
        m = B.run(),
        q = g.ui.marks.get('goal');
      if (!q || document.querySelector('.b-lb')) return false;
      if (m.data.wind.s > 0.3 || (m.data.tilt ?? 0) > 0.7) return hold();
      walk(typeof q.pos === 'function' ? q.pos() : q.pos, 'lambhome', false, 2);
    },
    'ledge/top': (t) => use(t, /^Take the rope/),
    'flame/dark': (t) => use(t, /^Take the flame/),
    /** From ribbon to ribbon, resting on each. */
    'ledge/down': ({ g, B, hold }) => {
      const a = B.run().data.ab,
        f = B.run().data.face;
      if (!a || document.querySelector('.b-lb') || !g.ui.marks.get('goal')) return hold();
      const M = (a.bot ??= { i: 0 }),
        t = f.pegs[M.i] ?? [-149.5, 66];
      const dx = t[0] - a.x,
        dy = a.y - t[1];
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
        if (a.grip > 0.93) M.i++;
        return hold();
      }
      if (a.wind && Math.abs(a.wind) > 1.5 && Math.abs(dx) < 1) return hold(a.wind > 0 ? 'KeyA' : 'KeyD');
      const k = [];
      if (dy > 0.35) k.push('KeyS');
      else if (dy < -0.5) k.push('KeyW');
      if (Math.abs(dx) > 0.3) k.push(dx > 0 ? 'KeyD' : 'KeyA');
      hold(...k);
    },
    'ledge/pull': ({ g, B, hold }) => {
      const a = B.run().data.ab,
        f = B.run().data.face,
        w = B.run().data.wind;
      if (!a?.heavy || document.querySelector('.b-lb')) return false;
      const M = (a.bot ??= { i: f.pegs.length - 1 }),
        t = f.pegs[M.i] ?? [-155, 120];
      const dx = t[0] - a.x,
        dy = t[1] - a.y;
      if (dy < 0.3) {
        if (a.grip > 0.8 || M.i < 0) M.i--;
        return Math.abs(dx) > 0.3 ? hold(dx > 0 ? 'KeyD' : 'KeyA') : hold();
      }
      if (w.s > 0.3) return hold();
      const k = ['KeyW'];
      if (Math.abs(dx) > 0.3) k.push(dx > 0 ? 'KeyD' : 'KeyA');
      hold(...k);
    },
    /** Carries the flame: runs while it is calm, turns his back when the gust comes, lights the next lamp. `__pace` makes him careless. */
    'flame/way': (t) => {
      const { g, B, hold, tap, walk, wrap } = t,
        m = B.run(),
        w = m.data.wind,
        fl = m.data.flame,
        P = g.player,
        q = g.ui.marks.get('goal');
      if (!q || !fl || document.querySelector('.b-lb')) return hold();
      const to = typeof q.pos === 'function' ? q.pos() : q.pos,
        dead = fl.k <= 0,
        L = m.data.way;
      const d = flat(to, P.position);
      if (d < 2.3 && /Light|lamp/.test(g.interact.current?.label ?? '')) {
        hold();
        return void tap('KeyE', 1.6);
      }
      if (!dead && w.blowing && !window.__pace) {
        const y = Math.atan2(w.dir.x, w.dir.y);
        P.camera.yaw = y;
        return Math.abs(wrap(y - P.yaw)) > 0.3 ? hold('KeyW') : hold('Space');
      }
      /* along the path, not across it */ const n = L.near(P.position.x, P.position.z),
        e = L.near(to.x, to.z),
        dir = Math.sign(e.s - n.s) || 1,
        near = Math.abs(e.s - n.s) < 7,
        a = L.at(Math.max(0, Math.min(L.len, n.s + dir * 5)));
      walk(
        near ? to : { x: a.x, y: P.position.y, z: a.z },
        near ? 'flame' + Math.round(e.s) : 'way' + Math.round(n.s / 12),
        dead || window.__pace || fl.k > 0.55,
        near ? 1.2 : 0.5,
      );
    },
    /** Keeps between the poles, takes a drift on its low side and with speed, backs out when the snow holds him. `__pace`: does nothing. */
    'road/poles': (t) => {
      const { g, B, T, hold, wrap } = t,
        m = B.run(),
        v = g.player.vehicle,
        L = m.data.line,
        D = m.data.drifts;
      if (!v || !L || !D || document.querySelector('.b-lb')) return hold();
      if (window.__pace) return hold();
      const M = (L.bot ??= { stuck: 0, rev: 0 }),
        p = v.position,
        s = m.data.s ?? 0,
        V = v.speed;
      let off = 0;
      for (const d of D.list) if (d.s > s - 4 && d.s - s < 34 && d.h < 1) off = d.b < 3 ? 3.6 : d.a > -3 ? -3.6 : 0;
      const a = L.at(Math.min(L.len, s + 7 + V * 0.7), off),
        e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw),
        bend = Math.abs(wrap(L.at(Math.min(L.len, s + 24)).yaw - L.at(Math.min(L.len, s + 4)).yaw));
      if (T() < M.rev) return hold('KeyS');
      const want = bend > 0.5 ? 3.6 : /but white/.test(meter()) ? 5.5 : 8;
      if (V < 0.5) {
        M.stuck ||= T();
        if (T() - M.stuck > 1.4) {
          M.stuck = 0;
          M.rev = T() + 2.2;
        }
      } else M.stuck = 0;
      const k = [];
      if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD');
      if (V < want) k.push('KeyW');
      else if (V > want + 1.2) k.push('KeyS');
      hold(...k);
    },
    /** Out to the end of the rope, then round, until he hears where it is. `__pace`: stands still. */
    'road/rope': (t) => {
      const { g, B, hold, tap, walk } = t,
        m = B.run(),
        P = g.player,
        r = P.mount?.rope;
      if (document.querySelector('.b-lb')) return hold();
      if (!r) return use(t, /^Tie the rope/);
      if (window.__pace) return hold();
      if (/Knock back/.test(g.interact.current?.label ?? '')) {
        hold();
        return void tap('KeyE', 0.8);
      }
      const M = (m.data.bot ??= { a: null }),
        d = Math.hypot(P.position.x - r.x, P.position.z - r.z),
        y = Math.atan2(P.position.x - r.x, P.position.z - r.z),
        bus = m.cars.get('bus'),
        q = bus.position;
      if (flat(q, P.position) < 13) {
        /* they knock on the side out of the wind: round the nearer end of the bus, not into its other side */ const c = Math.cos(bus.yaw),
          n = Math.sin(bus.yaw),
          lx = (P.position.x - q.x) * c - (P.position.z - q.z) * n,
          lz = (P.position.x - q.x) * n + (P.position.z - q.z) * c,
          end = lz < 0 ? -1 : 1,
          [X, Z] = lx < -1.8 ? [-2.8, 0] : lx > 1.6 && Math.abs(lz) < 4.6 ? [2.8, 5.6 * end] : [-2.8, 5.6 * end];
        return walk({ x: q.x + X * c + Z * n, y: P.position.y, z: q.z - X * n + Z * c }, 'bus' + Math.sign(X) + Math.sign(Z));
      }
      M.a ??= y;
      /* round towards the side the knocking comes from */ if (d > 38) M.a = y + 0.3 * (t.wrap(Math.atan2(q.x - r.x, q.z - r.z) - y) > 0 ? 1 : -1);
      walk({ x: r.x + Math.sin(M.a) * 40, y: P.position.y, z: r.z + Math.cos(M.a) * 40 }, 'rope' + Math.round(M.a * 3));
    },
    /** Presses when the needle is at the right end. */
    'road/dig': (t) => {
      const e = document.querySelector('.b-beat');
      if (document.querySelector('.b-lb')) return t.hold();
      if (!e) {
        if (use(t, /^Dig/) !== false) return;
        /* round the tail of the bus, not through it */ const b = t.B.run().cars.get('bus'),
          q = t.g.ui.marks.get('goal'),
          P = t.g.player.position;
        if (!b || !q) return false;
        const to = q.pos(),
          c = Math.cos(b.yaw),
          n = Math.sin(b.yaw),
          loc = (p) => {
            const x = p.x - b.position.x,
              z = p.z - b.position.z;
            return [x * c - z * n, x * n + z * c];
          },
          a = loc(P),
          d = loc(to);
        if (a[0] * d[0] >= 0) return false;
        const x = 2.4 * Math.sign(a[0]),
          z = -5.1,
          [X, Z] = Math.abs(a[0]) > 1.8 && a[1] > -4.4 ? [x, z] : [2.4 * Math.sign(d[0]), z];
        t.walk({ x: b.position.x + X * c + Z * n, y: P.y, z: b.position.z - X * n + Z * c }, 'round' + Math.sign(X));
        return;
      }
      t.hold();
      if (+e.style.getPropertyValue('--k') > 0.84) t.tap('Space', 0.42);
    },
    /** On the gas only while they push. `__pace` keeps his foot down. */
    'road/pull': ({ g, B, T, hold, wrap }) => {
      const m = B.run(),
        v = g.player.vehicle,
        L = m.data.track,
        D = m.data;
      if (!v || !L || document.querySelector('.b-lb')) return hold();
      if (window.__pace) return hold('KeyW');
      const p = v.position,
        n = L.near(p.x, p.z).s,
        a = L.at(Math.min(L.len, n + 5)),
        e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw),
        k = [];
      if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD');
      const lim = D.push ? 0.76 : 0.3;
      if ((D.t ?? 0) < lim && Math.abs(v.speed) < (D.push ? 1.5 : 0.4) && (D.push || Math.floor(T() * 9) % 2)) k.push('KeyW');
      hold(...k);
    },
    'hot/upper': (t) => truck(t),
    'hot/lower': (t) => truck(t),
    'photo/cliff': look,
    'photo/niche': look,
    'photo/foot': look,
    /** Back to town on the motorbike, then up the steps in the middle of the tea house, not against the side of the porch. */
    'photo/tea': ({ g, B, walk, mount }) => {
      const bike = B.run().cars.get('bike'),
        home = g.world.anchors.get('teahouse_door');
      if (
        /^Show/.test(B.obj()) &&
        !g.player.vehicle &&
        flat(home, g.player.position) > 90 /* once there he walks */ &&
        bike &&
        bike.position.distanceTo(g.player.position) < 80 &&
        !document.querySelector('.b-lb')
      )
        return void mount(bike, 'photo');
      if (!/^Sit down/.test(B.obj()) || g.player.vehicle) return false;
      const d = g.world.anchors.get('teahouse_door'),
        p = g.player.position,
        c = Math.cos(d.yaw),
        s = Math.sin(d.yaw),
        x = p.x - d.x,
        z = p.z - d.z,
        f = x * s + z * c,
        side = x * c - z * s;
      if (f > -1) return false;
      walk(Math.abs(side) > 1 && f < -1.6 ? { x: d.x - s * 3.4, y: p.y, z: d.z - c * 3.4 } : d, 'porch');
    },
    /** Rides the line of the race like a player who can drive: __pace is his top speed in m/s. */
    'race/race': ({ g, B, T, hold, tap, wrap }) => {
      const m = B.run(),
        R = m.data.race,
        v = g.player.vehicle,
        my = m.cars.get('bike');
      if (!R) return;
      const M = (R.bot ??= { s: 0, stuck: 0, rev: 0, tries: 0 });
      if (!v) {
        const p = my.position,
          y = my.yaw + Math.PI / 2;
        if (flat(g.player.position, p) < 2.4) {
          hold();
          tap('KeyF', 1.2);
        } else {
          g.player.camera.yaw = Math.atan2(p.x + Math.sin(y) * 1.2 - g.player.position.x, p.z + Math.cos(y) * 1.2 - g.player.position.z);
          hold('KeyW', 'ShiftLeft');
        }
        return;
      }
      const p = v.position,
        s = v.speed,
        L = R.line,
        top = window.__pace ?? 17;
      const c = L.near(p.x, p.z, M.s, 60, 40);
      if (c.off < 60) M.s = c.s;
      let off = 0;
      const fx = Math.sin(v.yaw),
        fz = Math.cos(v.yaw);
      for (const o of [...g.vehicles.list, ...g.npcs.list]) {
        if (o === v || o.down) continue;
        const x = o.position.x - p.x,
          z = o.position.z - p.z,
          f = x * fx + z * fz,
          l = x * fz - z * fx;
        if (f > 0.5 && f < 6 + s * 0.9 && Math.abs(l) < 1.7 && !(Math.abs(o.speed ?? 0) > s + 0.5)) off = l >= 0 ? 1.9 : -1.9;
      }
      const a = L.at(Math.min(L.len, M.s + 5 + s * 0.5), off),
        e = wrap(Math.atan2(a.x - p.x, a.z - p.z) - v.yaw);
      let want = top;
      for (let d = 6; d < 50; d += 6) {
        const h = Math.abs(wrap(L.at(Math.min(L.len, M.s + d + 6)).yaw - L.at(Math.min(L.len, M.s + d - 6)).yaw)) / 12,
          vc = Math.sqrt(3.4 / Math.max(h, 1e-3));
        want = Math.min(want, Math.sqrt(vc * vc + 2 * 3.6 * d));
      }
      if (Math.abs(e) > 0.7) want = Math.min(want, 6);
      if (T() < M.rev) {
        hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
        return;
      }
      if (Math.abs(s) < 0.6) {
        M.stuck ||= T();
        if (T() - M.stuck > 2) {
          M.stuck = 0;
          if (++M.tries % 3 === 0) {
            hold();
            B.tap('KeyR');
          } else M.rev = T() + 1.5;
        }
      } else M.stuck = 0;
      const k = [];
      if (Math.random() < Math.min(1, Math.abs(e) * 2.6)) k.push(e > 0 ? 'KeyA' : 'KeyD');
      if (s < want) k.push('KeyW');
      else if (s > want + 1.2) k.push('KeyS');
      hold(...k);
    },
  };
}

/** Empties the tank of each vehicle he gets into: the reserve of a mission has to fill it again. */
const empty = () => {
  const met = new Map(),
    D = (window.__tank = { kinds: [], low: 1 });
  setInterval(() => {
    const v = __game.player.vehicle,
      t = __game.time;
    if (!v || v.mute || !__bot.run()) return;
    if (!met.has(v)) {
      met.set(v, t);
      v.fuel = 0;
      D.kinds.push(v.look ?? v.kind);
    } else if (t - met.get(v) > 0.5) D.low = Math.min(D.low, v.fuel);
  }, 100);
};
/** From the test's side: one scenario for each mission, and one for each way to lose it. */
const run =
  (id, limit, look = async () => {}) =>
  async (t) => {
    let n = 0;
    const seen = new Set();
    await t.mission(
      id,
      limit,
      async (s) => {
        if (!n++) {
          await t.autopilot();
          await t.ev(empty);
        }
        await look(t, s, seen);
      },
      process.env.STEP ? '&step=' + process.env.STEP : '' /* only the rest of the mission */,
    );
    const a = await t.ev(() => {
      __bot.auto.on = false;
      return { fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err };
    });
    t.ok('played without help', !a.tele.length && !a.err, JSON.stringify(a));
    t.ok('never lost on the way', !a.fails.length, a.fails.map((f) => f.join(': ')).join(' | '));
    const tank = await t.ev(() => window.__tank);
    if (tank?.kinds.length) t.ok('no vehicle runs dry', tank.low > 0.1, JSON.stringify(tank));
    t.ok(id + ' is saved', await t.saved(id));
  };
/** Leaves a mission in the middle, reloads the page and continues: he must be back in the same step. */
const back = (id, step, ready) => async (t) => {
  await t.open(`qa&mission=${id}&step=${step}`);
  const at = await t.until('in the middle', ready, 90);
  if (!at) return;
  await t.ev(() => {
    localStorage.setItem('qa.save', localStorage.getItem('bamyan.save'));
  });
  await t.open('');
  await t.nap(1);
  await t.p.click('[data-id=continue]');
  const s = await t.until(
    'continues',
    () => {
      const r = __bot.run();
      return r && !r.over && __bot.step();
    },
    40,
  );
  t.ok('continues in ' + id, String(s).startsWith(id + '/'), s);
};
export const CHAPTER2 = {
  race: run('race', 560, async (t, s, seen) => {
    const g = /gate (\d+)/.exec(s.o)?.[1];
    if (g && !seen.has(g)) {
      seen.add(g);
      if (['1', '3', '7', '9', '11', '14'].includes(g)) await t.shot('race-gate-' + g);
    }
  }),
  photo: run('photo', 950, async (t, s, seen) => {
    for (const [k, re] of [
      ['up', /Closer|More|back/],
      ['agree', /line up/],
    ]) {
      const id = s.s.split('/')[1] + '-' + k;
      if (!seen.has(id) && re.test(await t.ev(() => document.querySelector('.b-old:not(.gone) p')?.textContent ?? ''))) {
        seen.add(id);
        await t.shot('photo-' + id);
      }
    }
  }),
  guest: run('guest', 900, async (t, s, seen) => {
    const w = await t.ev(() => document.querySelector('.b-meter')?.textContent ?? '');
    for (const [k, re] of [
      ['back', /looking back/],
      ['mirror', /mirror/],
      ['cover', /truck hides/],
      ['stop', /has stopped/],
      ['seen', /sees somebody/],
    ])
      if (re.test(w) && !seen.has(k)) {
        seen.add(k);
        await t.shot('guest-' + k);
      }
  }),
  lamb: run('lamb', 900, async (t, s, seen) => {
    const w = await t.ev(() => document.querySelector('.b-obj')?.textContent ?? '');
    for (const [k, re] of [
      ['call', /A lamb/],
      ['wind', /keeping the wind/],
      ['dark', /strikes a match/],
      ['prints', /small prints/],
      ['home', /wind pushes/],
    ])
      if (re.test(w) && !seen.has(k)) {
        seen.add(k);
        await t.shot('lamb-' + k);
      }
  }),
  hot: async (t) => {
    let left = null;
    await run('hot', 900, async (t, s, seen) => {
      left = (await t.ev(() => (/upper|lower/.test(__bot.step()) ? __bot.run().data.left : null))) ?? left;
      const w = (await t.ev(() => document.querySelector('.b-meter')?.textContent ?? '')) + s.o;
      for (const [k, re] of [
        ['cold', /cold/],
        ['warm', /warm/],
        ['hot', /hot and weak/],
        ['pedal', /pedal is dead/],
        ['sand', /into the sand/],
      ])
        if (re.test(w) && !seen.has(k)) {
          seen.add(k);
          await t.shot('hot-' + k);
        }
    })(t);
    t.ok(
      'time to spare before the frost',
      left >= ((await t.ev(() => __bot.stuck?.n)) ? 25 /* he touched a wall and backed off */ : 40),
      Math.round(left) + ' s',
    );
  },
  flame: run('flame', 900, async (t, s, seen) => {
    const w = await t.ev(() => {
      const m = __bot.run();
      return m?.data.valley ? `${__bot.step()} ${m.data.lit}${m.data.wind.s > 0.8 ? ' gust' : ''}` : '';
    });
    for (const [k, re] of [
      ['start', /way 0/],
      ['gust', /way . gust/],
      ['three', /way 3/],
      ['five', /way 5/],
      ['seven', /way 7/],
    ])
      if (re.test(w) && !seen.has(k)) {
        seen.add(k);
        await t.shot('flame-' + k);
      }
  }),
  road: run('road', 900, async (t, s, seen) => {
    const w = await t.ev(() => `${__bot.step()} ${document.querySelector('.b-meter')?.textContent ?? ''}`);
    for (const [k, re] of [
      ['warm', /poles.*warm/],
      ['white', /but white/],
      ['stuck', /Stuck in the snow/],
      ['tight', /rope is tight/],
      ['metres', /[23]\d metres/],
      ['dig', /dig/],
      ['push', /pull Push/],
    ])
      if (re.test(w) && !seen.has(k)) {
        seen.add(k);
        await t.shot('road-' + k);
      }
  }),
  /** Leaves each mission in the middle, from the menu's own way out: nothing of it may stay in the world. LEAVE=road,flame takes only these. */
  'leave-two': async (t) => {
    await t.open('qa&mission=race&step=0');
    await t.ev(() => {
      const M = __game.missions;
      for (const m of M.list.slice(0, 6)) if (!M.saveData.done.includes(m.id)) M.saveData.done.push(m.id);
    });
    const look = () =>
      t.ev(() => {
        const g = __game,
          P = g.player,
          q = (c) => {
            const e = document.querySelector(c);
            return !!e && !e.hidden && getComputedStyle(e).opacity !== '0' && e.textContent.trim() !== '';
          };
        const roots = {};
        for (const o of g.scene.children)
          roots[o.uuid] = (o.name || o.type + (o.geometry ? ':' + o.geometry.type : '')) + ' ' + o.position.toArray().map(Math.round);
        return {
          step: __bot.step(),
          state: P.state,
          mount: !!P.mount,
          free: g.sky.free,
          dense: g.sky.dense,
          season: g.sky.season ?? '',
          cars: g.vehicles.list
            .filter((v) => v.story && v.id !== 'bike')
            .map((v) => v.id)
            .join(),
          people: g.npcs.list.filter((n) => n.name && !n.ambient && n.position.distanceTo(P.position) < 400 && n.story).length,
          meter: q('.b-meter'),
          timer: q('.b-timer'),
          box: !!document.querySelector('.b-lb'),
          fov: Math.round(g.camera.fov),
          mode: P.camera.mode,
          roots,
        };
      });
    for (const [id, step] of [
      ['race', 1],
      ['photo', 1],
      ['guest', 1],
      ['guest', 2],
      ['lamb', 1],
      ['lamb', 2],
      ['hot', 1],
      ['hot', 2],
      ['ledge', 1],
      ['ledge', 2],
      ['road', 1],
      ['road', 2],
      ['road', 4],
      ['flame', 1],
    ].filter(([i]) => !process.env.LEAVE || process.env.LEAVE.split(',').includes(i))) {
      const n = `${id} ${step}`,
        before = (await look()).roots;
      await t.ev(([i, k]) => __game.missions.start(i, k), [id, step]);
      if (
        !(await t.until(
          n + ' runs',
          new Function(
            `const r = __bot.run(); return r && !r.over && r.mission.id === '${id}' && !__game.missions.busy && __bot.obj() !== '' && !document.querySelector('.b-lb') && __bot.step()`,
          ),
          90,
        ))
      )
        continue;
      const off = await t.ev(() => {
        const P = __game.player,
          v = P.vehicle;
        return v ? Math.abs(Math.atan2(Math.sin(P.camera.yaw - v.yaw), Math.cos(P.camera.yaw - v.yaw))) : 0;
      });
      t.ok(n + ': the view looks where the vehicle looks', off < 0.8, off.toFixed(2));
      await t.nap(4);
      const during = (await look()).roots;
      await t.ev(() => void __game.missions.leave());
      await t.until(n + ': free roam', () => __bot.step() === 'free' && !__game.missions.busy, 30);
      await t.nap(4);
      const a = await look();
      t.ok(
        n + ': he stands in the world',
        a.state === 'foot' && !a.mount && !a.box && a.mode === 'follow',
        JSON.stringify([a.state, a.mount, a.box, a.mode, a.fov]),
      );
      t.ok(n + ': the weather is free again', a.free && !a.dense, JSON.stringify([a.free, a.dense, a.season]));
      t.ok(n + ': no meter, no clock, no car of the story', !a.meter && !a.timer && !a.cars, JSON.stringify([a.meter, a.timer, a.cars]));
      /* what came with the mission and still stands there; the street makes and drops its own things all the time */ const more = Object.entries(a.roots)
        .filter(([u, k]) => during[u] && !before[u] && !/^town|^vehicle|^npc|^tile |^caves|^small/.test(k))
        .map(([, k]) => k);
      t.ok(n + ': nothing of it is left in the scene', more.length <= 4 /* the town and the valleys load by themselves */, more.join(', '));
    }
  },
  'back-road': back('road', 3, () => /Dig the wheels/.test(__bot.obj())),
  /** Lets the engine freeze. */
  'fail-road': async (t) => {
    await t.open('qa&mission=road&step=1');
    await t.until('between the poles', () => /Follow the poles/.test(__bot.obj()), 60);
    await t.ev(() => {
      window.__pace = 1;
    });
    await t.autopilot();
    await t.failure('fail-road', 120);
  },
  'back-flame': back('flame', 1, () => /Carry the flame/.test(__bot.obj())),
  ledge: run('ledge', 900, async (t, s, seen) => {
    const w = await t.ev(() => {
      const a = __bot.run()?.data.ab;
      return a ? `${__bot.step()} ${a.rest ? 'rest' : ''} ${a.off > 0.3 ? 'off' : ''} ${Math.round(a.l)}` : '';
    });
    for (const [k, re] of [
      ['rope', /down .* 9$/],
      ['rest', /down rest/],
      ['deep', /down .* 30$/],
      ['up', /pull .* 25$/],
    ])
      if (re.test(w) && !seen.has(k)) {
        seen.add(k);
        await t.shot('ledge-' + k);
      }
  }),
  'back-hot': back('hot', 2, () => /Bring the potatoes/.test(__bot.obj())),
  /** Fifth gear and no pedal. */
  'fail-hot': async (t) => {
    await t.open('qa&mission=hot&step=2');
    await t.until('on the hill', () => /Bring the potatoes/.test(__bot.obj()), 60);
    await t.ev(() => {
      window.__pace = 19;
    });
    await t.autopilot();
    await t.failure('fail-hot', 240 /* a truck that gets stuck upright loses only when the frost comes, after 210 seconds */);
  },
  'back-ledge': back('ledge', 2, () => /Bring Farid/.test(__bot.obj())),
  /** Hangs there until the hands give up three times. */
  'fail-ledge': async (t) => {
    await t.open('qa&mission=ledge&step=1');
    await t.until('on the rope', () => /Climb down/.test(__bot.obj()), 60);
    await t.ev(() => {
      const a = __bot.run().data.ab;
      a.slips = 2;
      a.grip = 0.05;
    });
    await t.failure('fail-ledge', 60);
  },
  'back-lamb': back('lamb', 2, () => /Carry Omid/.test(__bot.obj())),
  /** Does nothing until the night is over. */
  'fail-lamb': async (t) => {
    await t.open('qa&mission=lamb&step=1');
    await t.until('on the slope', () => /Find Omid/.test(__bot.obj()) && !document.querySelector('.b-lb'), 60);
    await t.ev(() => {
      __bot.run().data.cold = 530;
    });
    await t.failure('fail-lamb', 60);
  },
  /** Stays where he is and lets the Guest walk away. */
  'fail-guest': async (t) => {
    await t.open('qa&mission=guest&step=0');
    await t.until('in the bazaar', () => /Follow the Guest/.test(__bot.obj()), 120);
    await t.failure('fail-guest', 120);
  },
  'back-guest': back('guest', 2, () => /round tents/.test(__bot.obj())),
  'back-photo': back('photo', 2, () => /great niche|motorbike/.test(__bot.obj())),
  'back-race': back('race', 1, () => /gate/.test(__bot.obj()) && __game.player.state === 'vehicle'),
  /** Stands still at the start: three others come home first. */
  'fail-race': async (t) => {
    await t.open('qa&mission=race&step=1');
    await t.until('off they go', () => /gate/.test(__bot.obj()) && __game.player.state === 'vehicle', 40);
    await t.failure('fail-race', 400 /* the whole round of the others: the third is home after some 330 seconds */);
  },
};
