import type { Pair } from '../../../../core/read';
import type { Hero } from '../../../../actors/player';
import { reaching } from '../../../../actors/grasp';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { clamp, ease, Hands } from '../../../life/hands';
import { V, wrap } from '../../noise';
import { KAKA_AT } from './place';
import { BACK, by, GRIP } from './street_beam';
import type { Kaka } from './street_kaka';
import { NAME } from './street_words';
/** What Jan does for Kaka: he squats at the end of the beam, takes it with both hands and gets it up with his legs as long as the key is held; then he gives him his hand. And the view, which shows both of them. */
const /** he stands so far behind his hands */ ARM = 0.37,
  /** at the end of the beam he looks along it into the porch */ FACE = KAKA_AT.yaw - Math.PI / 2;
/** Height of his hands, and the second of the clip "pickup" (down to 0.6, then up) in which hands are there. */
const SQUAT = [
  [0.08, 0.6],
  [0.22, 0.66],
  [0.44, 0.98],
  [0.6, 1.08],
  [0.76, 1.19],
];
const squat = (h: number) => {
  const i = Math.max(
      1,
      SQUAT.findIndex((q) => q[0] > h),
    ),
    [h0, t0] = SQUAT[i - 1],
    [h1, t1] = SQUAT[i];
  return h > SQUAT.at(-1)![0] ? SQUAT.at(-1)![1] : t0 + (t1 - t0) * clamp((h - h0) / (h1 - h0));
};
/** Leads the clip of the whole body to one second of it. */
const lead = (r: Rig, name: string, t: number, dt: number) => r.tempo(name, Math.max(-5, Math.min(5, (t - r.time()) / Math.max(dt, 1e-3))));
/** A key at a place, until `off`. */
function key(m: Run, id: string, at: () => ReturnType<typeof V>, r: number, label: Pair, on: () => boolean, run: () => void) {
  m.g.interact.add({ id, pos: at, r, label, priority: 5, enabled: () => on() && !m.g.player.vehicle, run });
  const off = () => m.g.interact.remove(id);
  m.after(off, true);
  return off;
}

/** The view during all this: it steps aside until both of them are in the picture, from wherever it looks, and shows them from the road. The mouse turns it at once. */
export class View {
  /** how much of the way to Kaka the middle of the picture goes, and from where it looks */ on: {
    k: number;
    yaw: number;
    pitch: number;
    /** only until he walks */ loose?: boolean;
    /** so far round, that his back does not hide the old man */ past?: number;
  } | null = null;
  private his = false;
  private side = 0;
  private w = 0;
  private aside = 0;
  constructor(
    private m: Run,
    private k: Kaka,
  ) {
    const c = (m.g.player as unknown as Hero).camera;
    m.each((dt) => this.step(dt), true);
    m.after(() => {
      c.beside = 0;
      c.frame.tight = 1;
    });
  }
  show(on: View['on']) {
    this.on = on;
    this.his = false;
  }
  private step(dt: number) {
    const g = this.m.g,
      P = g.player as unknown as Hero,
      c = P.camera,
      M = g.input.mouse,
      e = (k: number) => 1 - Math.exp(-k * dt),
      hand = Math.abs(M.dx) + Math.abs(M.dy) > 6;
    if (hand) this.his = true;
    if (this.on?.loose && (hand || Math.hypot(g.input.move.x, g.input.move.y) > 0.2)) this.on = null;
    const on = this.on;
    this.w += ((on ? 1 : 0) - this.w) * e(2.6);
    if (on || this.w > 0.002) {
      const q = this.k.h.position,
        /* how far to the right of Jan he is in the picture; the view stands 0.45 to the right already */ right =
          (q.z - P.position.z) * Math.sin(c.yaw) - (q.x - P.position.x) * Math.cos(c.yaw);
      this.aside += (clamp(right * (on?.k ?? 0.6), -2.4, 2.4) - 0.45 - this.aside) * e(6);
      c.beside = this.w * this.aside;
      if (!on && this.w < 0.01) c.beside = this.w = 0;
    }
    if (on && !this.his) {
      const q = this.k.h.position,
        to = Math.atan2(q.x - P.position.x, q.z - P.position.z);
      if (on.past && Math.hypot(q.x - P.position.x, q.z - P.position.z) > 0.4) on.yaw = to + (wrap(c.yaw - to) < 0 ? -on.past : on.past);
      c.yaw += wrap(on.yaw - c.yaw) * e(2.4);
      c.pitch += (on.pitch - c.pitch) * e(2.4);
    }
    this.hand(dt, hand);
  }
  /** While the rifle goes over, it comes nearer and round to the side: Kaka's hands would be behind Jan's back. */
  private near = false;
  private hand(dt: number, mouse: boolean) {
    const P = this.m.g.player as unknown as Hero,
      c = P.camera,
      { k } = this,
      p = k.h.position,
      d = wrap(c.yaw - Math.atan2(p.x - P.position.x, p.z - P.position.z)),
      offers = k.offers,
      e = 1 - Math.exp(-5 * dt);
    /* afterwards the fists in the lane need this frame */ if (this.near) {
      const to = Math.abs(this.side) === 1 ? 0.68 : 1;
      c.frame.tight += (to - c.frame.tight) * e;
      if (to === 1 && c.frame.tight > 0.99) {
        c.frame.tight = 1;
        this.near = false;
      }
    }
    if (!this.side) {
      if (offers && reaching(P)) {
        this.show(null);
        this.side = d < 0 ? -1 : 1;
        this.near = true;
      }
      return;
    }
    /* broken off: the next try turns the view again */ if (offers && !reaching(P)) this.side = 0;
    else if (k.things.empty > 0.95 || mouse) this.side = 2;
    if (Math.abs(this.side) !== 1) return;
    c.yaw += wrap(this.side * 0.72 - d) * e;
    c.pitch += (-0.2 - c.pitch) * e;
  }
}

/** Until Kaka is out from under it. Whoever walks away lets go, and can take it again. */
export async function lift(m: Run, k: Kaka, view: View, first: () => void, /** 0 not yet, 0.5 up with it, 1 he crawls */ may: () => number) {
  const g = m.g,
    P = g.player as unknown as Hero,
    I = g.input,
    stand = by(GRIP * 0.985 - BACK + ARM, 0.12);
  let state: 'free' | 'goes' | 'grips' | 'steps back' = 'free',
    t = 0,
    idle = 0,
    told = false;
  const hands = new Hands(),
    grip = [V(0, 0, 0), V(0, 0, 0)],
    f = V(0, 0.25, 1).normalize(),
    n = [V(-0.35, 0.94, 0).normalize(), V(0.35, 0.94, 0).normalize()],
    beam = k.beam,
    free = () => {
      if (P.pose === pose) {
        P.pose = null;
        P.rig?.stop(false, 0.35);
      }
      P.guide = null;
      k.pull = false;
      state = 'free';
    },
    pose = (r: Rig, dt: number) => {
      const holds = state === 'grips',
        h = Math.max(0.05, beam.at(GRIP, -0.105, 0, grip[0]).y - P.position.y);
      if (holds) {
        lead(r, 'pickup', t < 0.55 ? 0.6 * ease(t / 0.55) : squat(h), dt);
        /* the back stays long and leans against the weight, his chest over the wood while it is low */ hands.bend(0.1 * beam.pull * (1 - beam.up));
        if (t > 0.25)
          for (const i of [0, 1]) hands.world(i, beam.at(GRIP, -0.1, i ? -0.075 : 0.075, grip[i]), { f, n: n[i], grip: 0.6, quick: beam.up > 0.02 ? 40 : 14 });
        /* to Kaka, once it is up */ hands.look = null;
        r.lookYaw = beam.up > 0.8 ? 0.75 : 0.25;
        r.lookPitch = beam.up > 0.8 ? -0.35 : -0.5;
      }
      hands.apply(r, dt);
    };
  m.after(free, true);
  const off = [
    key(
      m,
      'beam',
      () => k.end,
      1.9,
      NAME.lift,
      () => state === 'free' && k.stage === 'under' && P.state === 'foot',
      () => {
        state = 'goes';
        t = 0;
        P.crouching = false;
        P.pose = pose;
        P.guide = { ...stand, yaw: FACE, hand: null, side: 0 };
        view.show({ k: 0.62, yaw: KAKA_AT.yaw + Math.PI + 0.8, pitch: -0.2 });
        if (!told) first();
        told = true;
      },
    ),
    /* it says so again when he slackens */ key(
      m,
      'beam-hold',
      () => k.end,
      4,
      NAME.lift,
      () => state === 'grips' && k.stage === 'under' && !I.down('KeyE'),
      () => {},
    ),
  ];
  const crawls = () => {
    if (beam.up > 0.93 && may() === 1) k.crawl();
  };
  m.each((dt) => {
    t += dt;
    if (state === 'goes') {
      if ((t > 0.2 && Math.hypot(P.position.x - stand.x, P.position.z - stand.z) < 0.09 && Math.abs(wrap(P.yaw - FACE)) < 0.12) || t > 2) {
        state = 'grips';
        t = idle = 0;
        void P.rig?.play('pickup', { hold: true, speed: 1e-4, fade: 0.2 });
      }
    } else if (state === 'grips') {
      const held = I.down('KeyE');
      /* with a man half out from under it he does not let go */ const was = k.pull;
      k.pull = t > 0.65 && may() > 0 && (held || k.stage !== 'under');
      if (k.pull && !was) {
        g.audio.play('grunt', { pos: P.position, vol: 0.55 });
        g.audio.play('beam_lift', { pos: beam.o.position });
      }
      crawls();
      idle = !held && beam.up < 0.08 && Math.hypot(I.move.x, I.move.y) > 0.4 ? idle + dt : 0;
      if (idle > 0.25) {
        view.show(null);
        free();
      }
      if (k.safe) {
        /* out of its way, and down it comes */ state = 'steps back';
        t = 0;
        k.pull = false;
        beam.drop();
        P.rig?.stop(false, 0.4);
        P.guide = { ...by(GRIP - BACK + ARM + 0.5, 0.3), yaw: FACE, hand: null, side: 0 };
      }
    }
  }, true);
  await m.until(() => state === 'steps back' && t > 0.75);
  for (const q of off) q();
  free();
}

/** Kaka is on his hands and knees, and Jan gives him his hand. Without it he gets up alone after a while. Jan would hold him up further, but he won't have it. */
export async function raise(m: Run, k: Kaka, view: View, stands: () => void) {
  const g = m.g,
    P = g.player as unknown as Hero,
    hands = new Hands(),
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    palm = V(0, 0, 0),
    out = V(0, 0, 0);
  let on = false,
    t = 0,
    near = 0,
    w = 0;
  view.show({ k: 0.66, yaw: KAKA_AT.yaw + Math.PI + 0.8, pitch: -0.2 });
  const pose = (r: Rig, dt: number) => {
      const x = k.risen,
        c = k.beside(0.82, 0.24);
      /* first he walks to him, then he stoops */ near += near || k.stage !== 'knees' || Math.hypot(P.position.x - c.x, P.position.z - c.z) < 0.55 ? dt : 0;
      if (near > 0 && near <= dt * 1.5) void r.play('pickup', { hold: true, speed: 1e-4, fade: 0.25 });
      if (near && (k.stage === 'knees' || x < 1.9)) {
        /* down to him, then up with him: out of the knees */ lead(r, 'pickup', x > 0.5 ? 1.0 + 0.36 * ease((x - 0.5) / 1.3) : 0.36 * ease(near / 0.6), dt);
        meet(dt);
        /* his right hand has Kaka's left hand, his left is under Kaka's arm */ hands.world(1, a, {
          f: V(0.35, 0.1, 1).normalize(),
          n: V(0.9, 0.1, -0.2).normalize(),
          grip: 0.6,
          quick: 18,
        });
        k.h.rig?.bone('L_UpperArm', b);
        b.y -= 0.1;
        b.addScaledVector(out.set(P.position.x - b.x, 0, P.position.z - b.z).normalize(), 0.09);
        hands.world(0, b, { f: V(-0.1, 0.35, 1).normalize(), n: V(-0.35, 0.8, 0.4).normalize(), grip: 0.4, quick: 14 });
        hands.bend(0.12 * Math.sin(Math.PI * clamp(x / 1.8)));
      } else if (near && k.t < 1.1) {
        /* an arm round his back */ k.h.rig?.bone('Spine2', b);
        b.addScaledVector(out.set(P.position.x - b.x, 0, P.position.z - b.z).normalize(), 0.06);
        hands.upright = true;
        b.x -= Math.sin(k.h.yaw) * 0.17;
        b.z -= Math.cos(k.h.yaw) * 0.17;
        hands.world(0, b, { f: V(-0.1, 0.1, 1).normalize(), n: V(-0.6, 0, 0.8).normalize(), grip: 0.15, quick: 9 });
      }
      hands.apply(r, dt);
    },
    /** Between the two hands: it rises with him. */
    meet = (dt: number) => {
      const c = k.beside(0.44, 0.24),
        y = g.world.floorAt(c.x, c.z) + 0.5 + 0.55 * ease((k.risen - 0.45) / 1.4);
      a.set(c.x, y, c.z);
      const r = k.h.rig;
      if (!r) return;
      w = Math.max(0, Math.min(1, w + (k.risen > 1.75 ? -dt * 3.5 : near > 0.35 ? dt * 3 : 0)));
      const q = r.palms[0];
      r.root.worldToLocal(palm.copy(a));
      q.p.copy(palm);
      q.p.x -= 0.03;
      q.f.set(0.85, 0.25, 0.45).normalize();
      q.n.set(-0.3, -0.2, 0.9).normalize();
      q.dir = 0.9;
      q.grip = 0.6;
      q.w = ease(w);
    },
    free = () => {
      if (P.pose === pose) {
        P.pose = null;
        P.rig?.stop(false, 0.35);
      }
      P.guide = null;
      const q = k.h.rig?.palms[0];
      if (q) q.w = 0;
    };
  m.after(free, true);
  const off = key(
    m,
    'raise',
    () => k.spot,
    3.7,
    NAME.up,
    () => !on && k.stage === 'knees' && k.t > 0.9 && P.state === 'foot',
    () => {
      on = true;
      t = 0;
      P.crouching = false;
      P.pose = pose;
      P.guide = { ...k.beside(0.82, 0.24), yaw: FACE, hand: null, side: 0 };
      /* from the side: else his back hides the old man */ view.show({ k: 0.6, yaw: P.camera.yaw, pitch: -0.2, past: 0.75 });
    },
  );
  await m.until((dt) => {
    t += dt;
    if (on && k.stage === 'knees') {
      const p = k.beside(0.82, 0.24);
      if ((near > 0.65 && Math.hypot(P.position.x - p.x, P.position.z - p.z) < 0.16) || t > 3.2) k.up();
    }
    return k.stage === 'stands';
  });
  stands();
  /* his hand on Jan's chest: no */ const no = k.h.rig?.palms[0];
  await m.until(() => {
    if (no && on) {
      no.p.set(0.26, 1.22, 0.36);
      no.f.set(0.1, 1, 0.25).normalize();
      no.n.set(0.75, 0, 0.65).normalize();
      no.dir = 1;
      no.grip = 0.1;
      no.w = ease((k.t - 0.7) / 0.35) * ease((2.1 - k.t) / 0.4);
    }
    return k.t > (on ? 2.1 : 0.6);
  });
  off();
  free();
}
