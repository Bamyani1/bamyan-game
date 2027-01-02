import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import type { Pair } from '../../../../core/read';
import type { LoopHandle } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Mate, Team } from '../../../team/mate';
import { ropeSamples } from '../../pieces/rope';
import { CRADLE, face, FRONT, RIM, YARD } from './place';
import { cradle, WINCH } from './things';
/**
 * Up the glass in the window cleaners' cradle. She cranks it with {W}: slow, and nobody inside the tower sees it. Two things make her stop: a gust that would knock the cradle against the glass, and the lamp of a guard who shines down the front now and then. Cranking in a gust makes noise and brings the lamp; moving in the lamp is seen.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  OUT = 1.38,
  SPEED = 0.95,
  _a = V();
export interface CradleWords {
  crank: Pair;
  gust: Pair;
  lamp: Pair;
}
export interface Ridden {
  secs: number;
  seen: boolean;
  knocks: number;
}
export async function ride(m: Run, team: Team, mates: Mate[], words: CradleWords, on: { knock?: () => void; lamp?: () => void; seen?: () => void } = {}): Promise<Ridden> {
  const g = m.g,
    P = g.player as unknown as Hero,
    I = g.input,
    o = cradle(),
    top = RIM - 0.95,
    res: Ridden = { secs: 0, seen: false, knocks: 0 };
  let y = YARD + 0.3,
    swing = 0,
    vs = 0,
    gust = 0,
    knockT = 0,
    next = 9 + Math.random() * 4,
    late = 0,
    lit = 0,
    k = 0,
    bare = 0,
    said = 0,
    turn = 0,
    winch: LoopHandle | null = null;
  const spotAt = { x: CRADLE.x, y: 0 },
    want = { x: CRADLE.x, y: 0 },
    [pm, sm] = ropeSamples(),
    pool = new THREE.Mesh(pm.geometry, pm.material),
    ray = new THREE.Mesh(sm.geometry, sm.material),
    from = face(CRADLE.x + 6, RIM + 0.6, 0.4);
  o.rotation.y = FRONT.yaw;
  for (const q of [o, pool, ray]) {
    g.scene.add(q);
    g.engine.adopt(q);
  }
  pool.renderOrder = ray.renderOrder = 18;
  pool.frustumCulled = ray.frustumCulled = false;
  pool.rotation.y = FRONT.yaw;
  const hang: NonNullable<Hero['roped']> = { p: V(), yaw: FRONT.yaw + Math.PI, lean: 0, eye: [1.6, 0.9, 3.4, FRONT.yaw + Math.PI] };
  P.setControl(false);
  P.lent = true;
  P.roped = hang;
  P.pose = (r) => {
    r.speed = 0;
    r.ikOn = 0;
    /* both hands on the crank of the winch before her */
    r.palms.forEach((q, i) => {
      q.w = q.dir = q.grip = 1;
      q.p.set(i ? -WINCH.hand : WINCH.hand, WINCH.y - 0.05 + Math.sin(turn + i * Math.PI) * WINCH.r, -WINCH.z + Math.cos(turn + i * Math.PI) * WINCH.r);
      q.f.set(0, 0.2, 1).normalize();
      q.n.set(0, -1, 0.2).normalize();
    });
  };
  const riders = mates.map((q) => (q as unknown as { n: Person }).n);
  /* the cradle carries them: they neither walk nor fall, and no ray looks for the ground under them */ team.held = true;
  mates.forEach((q) => q.soldier?.rest(true));
  riders.forEach((n) => n.stands(n.position, FRONT.yaw + Math.PI));
  const place = () => {
    o.position.copy(face(CRADLE.x + swing, y, OUT));
    o.rotation.z = -swing * 0.05;
    for (const w of o.wires) w.scale.y = RIM + 1.2 - y - 2.1;
    hang.p.copy(face(CRADLE.x + swing + WINCH.x, y + 0.05, OUT));
    P.position.copy(hang.p);
    o.crank.rotation.x = turn;
    riders.forEach((n, i) => {
      n.position.copy(face(CRADLE.x + swing + 0.6 + i * 0.95, y + 0.04, OUT));
      n.floor = y + 0.04;
      n.through = 0.5;
    });
  };
  const end = () => {
    winch?.stop(0.2);
    for (const q of [o, pool, ray]) q.removeFromParent();
    team.held = false;
    for (const n of riders) {
      n.floor = null;
      n.through = 0;
    }
    if (P.roped === hang) {
      P.roped = null;
      P.pose = P.posed = null;
      P.lent = false;
      P.setControl(true);
      if (P.rig) for (const q of P.rig.palms) q.w = 0;
    }
    g.ui.meter(null);
  };
  m.after(end);
  place();
  await m.until((dt) => {
    res.secs += dt;
    const up = I.move.y > 0.3,
      down = I.move.y < -0.3 && y > YARD + 0.35,
      moving = up || down;
    /* wind: mostly calm, a gust of a few seconds now and then, stronger higher up */ const high = (y - YARD) / (top - YARD),
      wave = Math.sin(res.secs * 0.37 + 1.3) * Math.sin(res.secs * 0.23) + 0.35 * Math.sin(res.secs * 1.1);
    gust = Math.max(0, Math.min(1, (wave - 0.28) * 2.2)) * (0.45 + 0.55 * high);
    vs += (-swing * 2.2 + Math.sin(res.secs * 1.7) * gust * 1.5 - vs * 0.5) * dt;
    swing += vs * dt;
    knockT -= dt;
    if (gust > 0.42 && moving && knockT <= 0) {
      knockT = 1.6;
      res.knocks++;
      g.audio.play('bullet_metal', { pos: o.position, vol: 0.5, rate: 0.55 });
      P.camera.shake(0.18, 0.25);
      on.knock?.();
      /* the noise brings the lamp at once */ next = Math.min(next, 0.4);
    }
    if (moving) y = Math.max(YARD + 0.3, Math.min(top, y + (up ? SPEED : -SPEED) * dt * (gust > 0.42 ? 0.35 : 1)));
    if (moving) turn += (up ? 5 : -5) * dt;
    if (moving && !winch) winch = g.audio.loop('cradle_winch', { pos: o.position, vol: 0.6 });
    if (!moving && winch) {
      winch.stop(0.25);
      winch = null;
    }
    winch?.set({ pos: o.position });
    /* the lamp: first his steps at the parapet, then the light on the glass for some seconds */ next -= dt;
    if (next <= 0 && lit <= 0 && !late && y < top - 5) {
      late = 1.3;
      next = 13 + Math.random() * 6;
      want.x = CRADLE.x;
      want.y = y + 1;
      spotAt.x = want.x + (Math.random() < 0.5 ? -6 : 6);
      spotAt.y = y + 9;
      on.lamp?.();
    }
    if (late) {
      late = Math.max(0, late - dt);
      if (!late) lit = 5.2;
    } else if (lit > 0) lit -= dt;
    k += ((lit > 0 ? 1 : 0) - k) * (1 - Math.exp(-8 * dt));
    pool.visible = ray.visible = k > 0.02;
    if (pool.visible) {
      const e = 1 - Math.exp(-1.6 * dt);
      spotAt.x += (want.x + Math.sin(res.secs * 1.1) * 2.6 - spotAt.x) * e;
      spotAt.y += (want.y + Math.sin(res.secs * 0.8) * 2 - spotAt.y) * e;
      pool.position.copy(face(spotAt.x, spotAt.y, 0.2));
      pool.scale.setScalar(5.4 * k);
      const u = _a.subVectors(pool.position, from),
        l = u.length(),
        side = V().crossVectors(u, V().subVectors(g.camera.position, from)).normalize();
      u.divideScalar(l);
      ray.position.copy(from);
      ray.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, u, V().crossVectors(side, u)));
      ray.scale.set(3.4 * k, l, 1);
    }
    const inLight = k > 0.6 && Math.hypot(spotAt.x - CRADLE.x, spotAt.y - (y + 1)) < 3.4;
    bare = inLight && moving ? bare + dt : Math.max(0, bare - dt * 0.4);
    if (bare > 0.8 && !res.seen) {
      res.seen = true;
      on.seen?.();
    }
    said -= dt;
    g.ui.meter(late || lit > 0 ? words.lamp : gust > 0.3 ? words.gust : words.crank, late || lit > 0 ? Math.max(0, 1 - bare / 0.8) : gust > 0.3 ? 1 - gust : (y - YARD) / (top - YARD));
    place();
    return y >= top - 0.01;
  });
  end();
  return res;
}
