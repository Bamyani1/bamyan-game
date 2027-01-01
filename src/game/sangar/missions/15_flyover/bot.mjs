// How the robot plays the trial at Kote Sangi, with real keys only. window.__way: 'side' takes the second way of the sheet, with the quiet hold from behind.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), world = (B) => B.run()?.data.world;
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1); };
  /** What shows of a man, chest before head; 0 when a wall or a sandbag stands between. */
  const shows = (g, s) => { const P = g.player, mouth = P.position.clone(); mouth.y += P.crouching ? 0.95 : 1.4; for (const part of ['chest', 'eyes']) { const up = s[part](mouth.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, mouth)) return up; } return 0; };
  /** Round the house that stands alone in the fork, along its west side. */
  const round = (p, q) => (p.z < 925 && q.z > 925 ? (p.x > -1238.5 && p.z < 911 ? { x: -1240, y: p.y, z: 909 } : { x: -1240, y: p.y, z: 927 }) : q);
  const fire = (t, every = 1.2) => { const { g, T } = t; g.input.mouse.right = true; t.hold(); if (g.player.gun?.reloading) { did.reload = true; return; } if (T() - (fire.t ?? 0) > every) { fire.t = T(); g.input.mouse.leftHit = true; did.shots = (did.shots ?? 0) + 1; } };
  /** Badly hurt, she binds herself where she stands; an empty gun is loaded, and once in a fight her radio lies. */
  const self = (t) => {
    const { g, B, hold, tap } = t, P = g.player, A = P.arms, w = A?.now; if (P.health < 55 && B.run()?.data.care?.count) { g.input.mouse.right = false; hold('KeyH'); did.bound = true; return true; }
    if (w && !w.rounds && w.spare && !P.gun?.reloading) { tap('KeyR', 1.5); return true; } const R = g.missions.lead.skill; if (R && !R.spent && 'order' in R && g.time - (self.t ?? 0) > 2) { self.t = g.time; tap('KeyT', 0.1); } if (R?.spent) did.radio = R.told; return false;
  };
  /** From where she stands if she sees one, else nearer, low behind whatever is there. */
  const shoot = (t, men, far = 55) => {
    if (self(t)) return; const { g, hold, tap, walk, T } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length) return hold(); if (P.crouching) tap('KeyC', 0.9); return void walk(round(P.position, l[0].position), 'foe', flat(l[0].position, P.position) > 70, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) { did.low = true; tap('KeyC', 0.9); } look(g, s.position, shows(g, s)); fire(t);
  };
  Object.assign(window.__ch2, {
    's15_flyover/plan': (t) => { const { g, B, hold, tap, walk } = t; if (!document.querySelector('.m15-plan')) return hold(); did.sheet = true; const side = window.__way === 'side', q = [...g.ui.marks.entries()].find(([k]) => k === (side ? 'way1' : 'way0'))?.[1]; if (!q) return hold(); if (/^Take this way/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } const p = typeof q.pos === 'function' ? q.pos() : q.pos; walk(p, 'way', false, 0.3); void B; },
    's15_flyover/post': (t) => {
      const { g, B, hold, tap, walk } = t, w = world(B), P = g.player; if (!w?.crew.length) return hold(); const k = B.run().data.keep, man = w.crew[3];
      /* the second way: along the side street behind the man on the pavement, low, and the key */ if (k.plan === 'side' && man.alive && !k.quiet && !did.loud) { if (g.ui.marks.size && [...(g.missions.run ? [1] : [])].length && flat(P.position, man.position) > 60) return hold(); if (/quietly/.test(label(g))) { hold(); did.hold = true; return void tap('KeyE', 0.9); } if (P.state !== 'foot') return hold(); if (!P.crouching) tap('KeyC', 0.9); const q = man.position, d = flat(q, P.position); if (did.hold && d < 2.5) return hold(); if ((did.creep ??= g.time) < g.time - 70) did.loud = true; return void walk({ x: q.x + (d > 6 ? 2.5 : 0.2), y: q.y, z: q.z + (d > 6 ? 4.5 : 1) }, 'behind', false, 0.25); }
      shoot(t, w.crew);
    },
    's15_flyover/deck': (t) => {
      const { g, B, hold } = t, w = world(B), P = g.player, c = w?.truck; if (!c) return hold(); if (g.world.onDeck(P.position.x, P.position.z, P.position.y) && P.position.y - g.world.heightAt(P.position.x, P.position.z) > 1.5) did.deck = true;
      const near = w.watch.some((s) => s.alive && flat(s.position, P.position) < 45 && shows(g, s)); if (!c.fate && !near) { if (self(t)) return; const p = c.car.position, d = flat(p, P.position); if (d < 75 && sees(g, p, 0.9)) { look(g, p, 0.75); return fire(t, 0.5); } g.input.mouse.right = false; if (P.crouching) t.tap('KeyC', 0.9); return void t.walk({ x: p.x - 13, y: p.y, z: p.z - 40 }, 'truck', d > 90, 1.5); }
      shoot(t, w.watch, 70);
    },
  });
}
export const limit = 900, half = 'ramp', city = 'kabul', losses = 1;
