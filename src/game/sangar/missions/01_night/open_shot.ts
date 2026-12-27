import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { mood } from '../../../../actors/moods';
import type { CameraShot, V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { muzzle } from '../../hold';
import { night, on, say, soon, type Guard } from './night';
import { spray } from './open_signs';
import { SHORE } from './place';
import { line } from './script';
import { cut, during, face, HUG, knees, shine } from './shots';
/** Gorgak in the light and the rifles on him, the shot, the silence, and that he comes back: scene 4 of the script. */
/** Where he barks at them, near enough to be seen from the bridge; where he runs along the bank; where he is while the others are shown. */
const STAGE = { x: -275, z: -99 },
  RUN = [
    { x: -248, z: -130 },
    { x: -233.5, z: -125.3 },
  ],
  FAR = { x: -312, z: -128 };
/** The two on the bridge, both with a free view of him. */
const AIMS = [
  { x: -265.6, z: -86.1 },
  { x: -268.1, z: -86.7 },
];
const FIRELIGHT = new THREE.Color(0xffb26b),
  LAMPLIGHT = new THREE.Color(0xfff0cf);
const dir = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
/** From behind `a`, over his shoulder, at `b`. */
function past(m: Run, a: V3, b: V3, o: { back: number; side: number; up: number; look: number; fov: number; dur: number; push?: number }): CameraShot {
  const y = dir(a, b),
    at = (back: number): [number, number, number] => {
      const x = a.x - Math.sin(y) * back + Math.cos(y) * o.side,
        z = a.z - Math.cos(y) * back - Math.sin(y) * o.side;
      return [x, Math.max(a.y + o.up, m.g.world.floorAt(x, z, a.y + 2) + 0.35), z];
    };
  return { from: at(o.back), to: at(o.back - (o.push ?? 0.1)), look: [b.x, b.y + o.look, b.z], fov: o.fov, dur: o.dur, ease: 'linear' };
}
/** What his body does in the water: he starts and reaches out for him, the hand sinks, and at the bark it goes to his heart. */
function feels(P: Hero) {
  let what: 'reach' | 'sink' | 'heart' = 'reach',
    k = 0,
    h = 0,
    jolt = 1,
    t = 0;
  const lay = P.lay((r: Rig, dt: number) => {
    t += dt;
    jolt *= Math.exp(-5 * dt);
    k += ((what === 'sink' ? 0.25 : 1) - k) * (1 - Math.exp(-(what === 'reach' ? 9 : 3) * dt));
    h += ((what === 'heart' ? 1 : 0) - h) * (1 - Math.exp(-6 * dt));
    const p = r.palms[1];
    p.w = k;
    p.dir = 1;
    p.p.set(-0.2 + 0.24 * h, 1.22 + 0.2 * h, 0.46 - 0.3 * h);
    p.f.set(0.95 * h, 0.35 * (1 - h) + 0.2 * h, 0.93 * (1 - h)).normalize();
    p.n.set(0, -0.93 * (1 - h), 0.35 * (1 - h) - h).normalize();
    p.grip = 0.15;
    /* one deep breath out: head and shoulders sink, then he looks up again */ const out = h * Math.max(0, Math.sin(Math.min(t, 1.5) * 2.09));
    r.bend = 0.1 * k * (1 - h) + 0.16 * jolt + 0.16 * out;
    r.lookPitch = -0.45 * out;
  });
  return {
    to: (w: typeof what) => {
      what = w;
      t = 0;
    },
    off: lay.off,
  };
}
/** They have him in their light and shoot; he stands in the water and hears nothing, until he hears him. */
export async function shots(m: Run, men: Guard[]) {
  const n = night(m),
    g = m.g,
    P = g.player as Hero,
    D = n.dog,
    spot = on(m, STAGE),
    lamp = n.lamp!,
    [one, two] = men,
    lit = (k = 1.1) => shine(m, () => ({ position: spot, yaw: dir(spot, lamp.pos) }) as unknown as Hero, k, 0.35, LAMPLIGHT);
  /** over the shoulder of him who shoots */ const over = () =>
    past(m, two.n.position, spot, { back: 1.15, side: -0.5, up: 1.72, look: 0.35, fov: 22, dur: 3 });
  let ran = false;
  /** he is at full speed when he is seen */ const comes = () => {
    if (ran || !n.live) return;
    ran = true;
    D.place(RUN[0].x, RUN[0].z, dir(RUN[0], RUN[1]));
    void D.goTo(RUN[1].x, RUN[1].z, { run: true }).catch(() => {});
  };
  let body: ReturnType<typeof feels> | null = null;
  const off = () => {
    n.live = false;
    one.mark = two.mark = null;
    one.busy = two.busy = false;
    body?.off();
    body = null;
  };
  m.after(off);
  P.setControl(false);
  g.audio.music(null);
  try {
    await m.scene(
      [
        {
          /* everything in one picture: he barks in the light, and before him the lamp and the rifles */ secs: 2.2,
          cam: () => past(m, spot, on(m, AIMS[0], 0.6), { back: 5, side: 1.3, up: 0.6, look: 0.4, fov: 20, dur: 2.6, push: 0.5 }),
          do: () => {
            n.live = true;
            /* before his face is seen */ P.crouching = false;
            men.forEach((q, i) => {
              const at = on(m, AIMS[i]);
              q.busy = true;
              q.n.position.copy(at);
              void q.n.walkTo(at.x, at.z);
              q.n.stands(at, dir(at, spot));
              q.mark = spot.clone().setY(spot.y + 0.5);
            });
            lamp.yaw = dir(lamp.pos, spot);
            lamp.turn(spot, 60);
            D.place(spot.x, spot.z, dir(spot, AIMS[0]));
            void D.stay(spot.x, spot.z, dir(spot, AIMS[0]), 'stand').catch(() => {});
            for (const t of [0.25, 0.85, 1.5, 2.6, 3.2]) soon(m, t, () => n.live && one.mark && D.act('bark'));
            lit();
          },
        },
        say(line('4.7'), {
          cam: () => face(m, two.n, { d: 1.5, h: 0.05, az: [0.85, 0.5, -0.5, -0.8], crowd: [one.n] }),
          do: () => {
            shine(m, () => two.n, 0.4);
            cut(m, 0.5, () => {
              lit(1.4);
              return over();
            });
          },
        }),
        {
          secs: 0.3,
          do: () => {
            two.aim.kick = 1;
            n.eyes.shot(() => muzzle(two.gun, V()), spot.clone().setY(spot.y + 0.2));
          },
        },
        say(line('4.8'), {
          cam: () => face(m, P, { d: 1.75, h: 0.02, look: -0.16, fov: 40, dur: 3 }),
          do: () => {
            one.mark = two.mark = null;
            D.place(FAR.x, FAR.z, 0);
            void D.stay(FAR.x, FAR.z, 0).catch(() => {});
            P.crouching = false;
            P.lies(P.position.clone(), dir(P.position, spot));
            body = feels(P);
            shine(m, () => P);
          },
        }),
        {
          /* their light lies on the bank, and nobody stands in it any more */ secs: 2.2,
          cam: over,
          do: () => {
            lit(1.4);
            body?.to('sink');
          },
        },
        {
          secs: 1.8,
          cam: () => face(m, P, { d: 1.15, h: 0.02, fov: 34, dur: 2.4 }),
          do: () => {
            shine(m, () => P);
            mood(P, 'afraid', 1, 5);
          },
        },
        {
          /* now he hears him: all of it falls off him */ secs: 2.6,
          cam: () => face(m, P, { d: 1.6, h: 0, look: -0.14, fov: 38, dur: 3 }),
          do: () => {
            const from = on(m, RUN[0], 1);
            g.audio.play('wolf_bark', { pos: from, vol: 1.6 });
            soon(m, 0.6, () => g.audio.play('wolf_bark', { pos: from, vol: 1.6 }));
            soon(m, 0.3, () => {
              mood(P, 'finally', 2.2, 5);
              body?.to('heart');
            });
            soon(m, 1.7, comes);
          },
        },
        {
          /* and there he comes along the dark bank, unhurt */ secs: 1.9,
          /* from the side, and the view goes with him */ cam: () => {
            const p = (k: number, up: number, side = 0): [number, number, number] => {
              const [a, b] = RUN,
                x = a.x + (b.x - a.x) * k,
                z = a.z + (b.z - a.z) * k,
                y = dir(a, b);
              return [x - Math.cos(y) * side, m.g.world.floorAt(x, z) + up, z + Math.sin(y) * side];
            };
            return { from: p(0.8, 0.75, 5), look: p(0.25, 0.45), lookTo: p(1, 0.45), fov: 30, dur: 1.75, ease: 'linear' };
          },
          do: () => {
            comes();
            shine(m, () => ({ position: D.position, yaw: dir(RUN[0], RUN[1]) + 0.8 }) as unknown as Hero, 1.2);
            D.look(on(m, { x: 2 * RUN[1].x - RUN[0].x, z: 2 * RUN[1].z - RUN[0].z }, 0.6), 3);
          },
        },
      ],
      { stand: 0, cut: true },
    );
  } finally {
    off();
  }
  P.setControl(true);
  /* he has been seen coming: from here on he wades after Arman and stays in sight */ D.place(RUN[1].x, RUN[1].z, dir(RUN[1], P.position));
  D.heel();
  /* they still look for him over there */ lamp.turn(spot, 40);
  g.audio.music('tense');
}
/** Arman low before Gorgak, from the side that is open: his face and the head of the other. */
export function low(m: Run, D: { position: V3 }, dur: number, up = 0) {
  const P = m.g.player.position,
    q = D.position,
    mid = V(P.x * 0.6 + q.x * 0.4, P.y, P.z * 0.6 + q.z * 0.4),
    yaw = Math.atan2(q.x - P.x, q.z - P.z),
    from = mid.clone().setY(P.y + 0.9),
    free = (a: number) =>
      !m.g.physics.raycast(from, V(Math.sin(a), 0, Math.cos(a)), 2.3 + up) &&
      m.g.world.floorAt(mid.x + Math.sin(a) * 1.9, mid.z + Math.cos(a) * 1.9) < P.y + 0.6,
    az = [1.1, -1.1, 1.35, -1.35, 0.8, -0.8, 1.7, -1.7].find((e) => free(yaw + e)) ?? 1.1;
  return m.shot(() => mid, yaw, { az, d: 1.95 + up, h: 0.98 + up * 0.3, look: 0.82 + up * 0.13, fov: 42, push: 0.25, dur });
}
/** Laughing he turns his face away and holds his hands before it, for as long as the water flies. */
function shields(P: Hero) {
  let t = 0;
  const lay = P.lay((r: Rig, dt: number) => {
    t += dt;
    const k = THREE.MathUtils.smoothstep(t, 0.7, 1) * (1 - THREE.MathUtils.smoothstep(t, 2.1, 2.7));
    if (!k && t < 1) return;
    for (const i of [0, 1] as const) {
      const s = i ? -1 : 1,
        p = r.palms[i];
      p.w = Math.max(p.w, k);
      p.dir = 1;
      p.p.set(s * 0.17, 1.38 + (i ? 0.08 : 0), 0.4);
      p.f.set(-s * 0.25, 0.95, 0.15).normalize();
      p.n.set(0, -0.15, 0.98).normalize();
      p.grip = 0.1;
    }
    r.bend = -0.14 * k;
    r.lookYaw = 0.6 * k;
    r.lookPitch = -0.2 * k;
    if (t > 2.8) {
      r.palms[0].w = r.palms[1].w = 0;
      lay.off();
    }
  });
}
/** Gorgak comes out of the river, into his arms, and shakes all of it over him. */
export async function home(m: Run) {
  const n = night(m),
    D = n.dog,
    H = m.g.player as unknown as Hero,
    P = H.position;
  const shakes = () => {
    if (m.over) return;
    D.act('shake');
    spray(m, () => D.position);
    for (let i = 0; i < 4; i++) soon(m, i * 0.2, () => m.g.audio.play('step_water', { pos: D.position, vol: 0.5, rate: 1.5 + i * 0.1 }));
  };
  let up = () => {};
  m.after(() => (n.live = false));
  await m.scene([
    {
      secs: 1.5,
      cam: () => low(m, { position: V(P.x + Math.sin(H.yaw) * 1.1, P.y, P.z + Math.cos(H.yaw) * 1.1) }, 1.8, 0.8),
      do: () => {
        n.live = true;
        /* he is close behind, unless something has held him up */ if (D.position.distanceTo(P) > 12) D.place(SHORE.x - 7, SHORE.z - 6);
        H.crouching = false;
        H.lies(P.clone(), dir(P, D.position));
        void D.goTo(P.x + Math.sin(H.yaw) * 1.1, P.z + Math.cos(H.yaw) * 1.1, { run: true, stop: 0.3 }).catch(() => {});
        up = knees(m, H, D);
        shine(m, () => H, 0.3, 0.8, FIRELIGHT);
        mood(H, 'finally', 1, 6);
        m.g.audio.play('wolf_bark', { pos: D.position, vol: 0.8 });
      },
    },
    say(line('4.9'), {
      cam: () => low(m, D, 12),
      do: () => {
        n.live = false;
        /* close, so that his hands reach him */ D.place(P.x + Math.sin(H.yaw) * HUG, P.z + Math.cos(H.yaw) * HUG, H.yaw + Math.PI);
        D.look(P.clone().setY(P.y + 1), 12);
        /* that he is all right: it stands in his face */ cut(m, 0.19, () => {
          shine(m, () => H, 0.75, 0.7, FIRELIGHT);
          return face(m, H, { d: 1.1, h: -0.22, look: -0.03, az: [0.45, -0.45, 0.7, -0.7, 0.9, -0.9] });
        });
        /* stop it: he jumps up, and the two of them from farther off */ during(m, 0.55, () => {
          up();
          soon(m, 0.3, shakes);
          shields(H);
        });
        cut(m, 0.55, () => low(m, D, 7, 1));
      },
    }),
  ]);
  up();
  D.heel();
}
