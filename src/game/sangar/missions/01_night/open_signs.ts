import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { SOLID } from '../../../../core/physics';
import { flat, V } from '../../noise';
import { mood } from '../../../../actors/moods';
import { talk } from './act';
import { near, on, say, soon } from './night';
import { line, SCRIPT } from './script';
import { face, shine } from './shots';
import type { Hero } from '../../../../actors/player';
import { GLADE, signal } from './open_place';
import { EDGE } from './place';

/** The same song in the houses of the neighbours; it breaks off everywhere at once. */
export class Neighbours {
  private at: V3[];
  private songs;
  constructor(private m: Run) {
    const P = m.g.player.position;
    /* their houses are fifty metres off: he hears them from there, but as clearly as one does at night */ this.at = HOUSES.map(([x, z]) => {
      const d = Math.hypot(x - P.x, z - P.z);
      return V(P.x + ((x - P.x) / d) * 9, P.y + 1.5, P.z + ((z - P.z) / d) * 9);
    });
    this.songs = this.at.map((pos) => m.g.audio.loop('radio_small', { pos, vol: 0.22, rate: 0.97 }));
    m.after(() => this.songs.forEach((s) => s.stop(0.2)));
  }
  stop() {
    this.songs.splice(0).forEach((s) => s.stop(0.01));
    this.crack();
  }
  /** One set after the other. */
  private crack() {
    this.at.forEach((pos, i) => soon(this.m, 0.12 + i * 0.31, () => this.m.g.audio.play('radio_small_off', { pos, vol: 0.7, rate: 0.9 + i * 0.05 })));
  }
}
const HOUSES = [
  [-592, -557],
  [-654, -507],
  [-586, -598],
];

const dry = (m: Run, p: { x: number; z: number }) => m.g.world.wetAt(p.x, p.z) < 0.5;
/** The way from Arman on which the two of them can stand `d` apart, as near as can be to `a`: no wall, no stream. */
function room(m: Run, P: V3, a: number, d: number) {
  const open = (b: number) => {
    const way = V(Math.sin(b), 0, Math.cos(b)),
      clear = (side: number, up: number) => !m.g.physics.raycast(V(P.x + way.z * side, P.y + up, P.z - way.x * side), way, d + 0.8, SOLID);
    return dry(m, { x: P.x + way.x * d, z: P.z + way.z * d }) && [0, 0.35, -0.35].every((side) => clear(side, 0.6) && clear(side, 1.5));
  };
  return a + ([0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI].find((e) => open(a + e)) ?? 0);
}
/** Where he goes when he has said it: past Arman, up to the yard and on to the cliff. */
const UP = [EDGE, { x: -624, z: -545 }, { x: -624, z: -574 }, { x: -640, z: -596 }, { x: -668, z: -650 }],
  /** behind the west wall of the yard: he stands on something there, and looks over it */ WALL = { x: -652.68, z: -566.6, yaw: Math.PI / 2 },
  STANDS = 0.92,
  /** how high the wall is, and how far before him its top */ TOP = 2.15,
  EDGE_AT = 0.33;
/** The old neighbour. First he looks over the wall of the yard and says who is coming; later he comes up from the valley with his mother on his back, straight towards Arman. */
export class Neighbour {
  he: Person;
  private she: Person | null = null;
  private to = 0;
  private walks = 0;
  private t = 0;
  private up = 0;
  private wall: { off(): void } | null = null;
  /** they have talked on the way */ said = false;
  private met0 = false;
  /** s since he called to him */ private since = 0;
  private here = false;
  constructor(private m: Run) {
    const p = on(m, WALL);
    this.he = m.person('son', 'elder_man', SCRIPT['1.3'].who, { ...WALL, y: p.y }, { look: 3 }) as unknown as Person;
    this.he.through = 1e9;
    this.he.act = (r) => this.leans(r);
    this.he.root.visible = false;
    m.each((dt) => this.update(dt), true);
    m.after(() => this.clear());
  }
  clear() {
    this.wall?.off();
    for (const q of [this.she, this.he]) {
      if (!q || q.gone) continue;
      q.aboard = null;
      q.remove();
      this.m.people.delete(q.id);
    }
  }
  /** He climbs up behind the wall and sets his lamp on it. */
  rises() {
    const { m } = this,
      g = m.g,
      y = on(m, WALL).y,
      o = lamp(true),
      light = g.heritage?.lantern?.(true) ?? null;
    o.position.set(WALL.x + EDGE_AT + 0.05, y + TOP, WALL.z + 0.55);
    g.scene.add(o);
    g.engine.adopt(o);
    if (light) {
      light.pos.set(WALL.x + 1, y + TOP + 0.5, WALL.z + 0.8);
      light.k = 0.45;
    }
    this.he.root.visible = true;
    this.wall = {
      off: () => {
        o.removeFromParent();
        if (light) g.heritage?.lantern(false);
        this.wall = null;
      },
    };
    g.audio.play('step_wood', { pos: this.he.position, vol: 0.8 });
    this.he.look = g.player.position;
    this.up = 0.001;
    return m.until(() => this.up >= 1);
  }
  /** His hands on the top of the wall. */
  private leans(r: Rig) {
    for (const i of [0, 1] as const) {
      const s = i ? -1 : 1,
        p = r.palms[i];
      p.w = p.dir = 1;
      p.p.set(s * 0.27, TOP - STANDS * this.up + 0.03, EDGE_AT);
      p.f.set(-s * 0.35, 0, 0.94).normalize();
      p.n.set(0, -1, 0);
      p.grip = 0.15;
    }
    r.bend = 0.16;
  }
  /** He goes to fetch his mother. */
  goes() {
    this.wall?.off();
    this.he.root.visible = false;
  }
  /** With his mother, from behind a house on his way if there is one, else far enough off in the dark. */
  come(way: { x: number; z: number }[]) {
    const { m, he } = this,
      g = m.g,
      P = g.player.position,
      eye = g.camera.position,
      dots: { x: number; z: number }[] = [],
      from = way.reduce((b, w, i) => (flat(w, P) < flat(way[b], P) ? i : b), 0);
    let a: { x: number; z: number } = P;
    for (const w of way.slice(from + 1)) {
      const d = flat(a, w);
      for (let k = 0; k < d; k += 3) dots.push({ x: a.x + ((w.x - a.x) * k) / d, z: a.z + ((w.z - a.z) * k) / d });
      a = w;
    }
    /* never in the stream: they stand still and talk */ const land = dots.filter((q, i) => [0, 1, 2, 3, 4].every((k) => dry(m, dots[Math.max(0, i - k)]))),
      close = land.filter((q) => flat(q, P) > 26 && flat(q, P) < 52),
      far = close.length ? close : land.filter((q) => flat(q, P) > 26 && flat(q, P) < 80).slice(0, 1),
      hidden = far.find((q) => {
        const u = on(m, q, 1.4).sub(eye),
          l = u.length();
        return !!g.physics.raycast(eye, u.divideScalar(l), l - 0.5, SOLID);
      }),
      p = on(m, hidden ?? far.at(-1) ?? GLADE),
      she = (this.she = m.person('mother', 'woman_c', '', { x: p.x, z: p.z, y: p.y, yaw: 0 }, { look: 87 }) as unknown as Person);
    void she.play('sit_chair', { loop: true });
    she.aboard = (q) => {
      const s = Math.sin(he.yaw),
        c = Math.cos(he.yaw);
      q.copy(he.position);
      q.x -= s * BACK.behind;
      q.z -= c * BACK.behind;
      q.y += BACK.up;
      return he.yaw;
    };
    she.act = clings;
    mood(she, 'afraid', 0.7);
    he.act = carries;
    he.floor = null;
    he.through = 0;
    he.root.visible = true;
    he.stands(p, Math.atan2(P.x - p.x, P.z - p.z));
    this.here = true;
    this.t = m.g.time;
  }
  /** They have talked, or will not meet any more. */
  get met() {
    return this.said || (this.here && !this.met0 && this.m.g.time > this.t + 12);
  }
  private talks = false;
  /** Face to face for a moment, out of breath both of them. */
  private async stop() {
    const { m, he } = this,
      H = m.g.player as unknown as Hero,
      P = H.position;
    this.talks = true;
    /* he stays where he is, whatever way he was on */ let spot = he.position.clone();
    he.follow(null);
    he.faceTo(P);
    m.each(() => {
      if (this.said || he.gone) return;
      he.ts = 0;
      he.position.set(spot.x, he.position.y, spot.z);
    }, true);
    await m.scene(
      [
        say(line('2.8'), {
          cam: () => face(m, H, { d: 1.3, crowd: [he] }),
          do: () => {
            const d = 1.9,
              a = room(m, P, Math.atan2(he.position.x - P.x, he.position.z - P.z), d);
            H.crouching = false;
            H.lies(P.clone(), a);
            spot = on(m, { x: P.x + Math.sin(a) * d, z: P.z + Math.cos(a) * d });
            he.stands(spot, a + Math.PI);
            he.faceTo(P);
            shine(m, () => H);
          },
        }),
        say(line('2.9'), { cam: () => face(m, he, { d: 1.6, h: -0.12, crowd: [H], fov: 38 }), do: () => shine(m, () => he, 0.4) }),
      ],
      { stand: 0 },
    );
    this.said = true;
  }
  private update(dt: number) {
    const { he, m } = this,
      P = m.g.player.position;
    if (he.gone) return;
    if (this.up && !this.here) {
      this.up = Math.min(1, this.up + dt / 0.8);
      he.floor = on(m, WALL).y + STANDS * this.up * this.up * (3 - 2 * this.up);
    }
    if (!this.here) return;
    if (!this.met0) {
      if (near(m, he.position, 16)) {
        this.met0 = true;
        he.look = P;
        void talk(m, ['2.7']).catch(() => {});
      }
    }
    if (!this.said) {
      if (this.talks) return;
      if (this.met0 && dry(m, P)) this.since += dt;
      /* he runs on: then they shout it after each other */ if (this.since > 4 && !near(m, he.position, 12)) {
        this.talks = true;
        return void talk(m, ['2.8', '2.9'])
          .then(() => (this.said = true))
          .catch(() => {});
      }
      if ((this.walks -= dt) > 0) return;
      this.walks = 0.4;
      if (this.met0 && near(m, he.position, 7.5) && dry(m, P) && dry(m, he.position)) return void this.stop().catch(() => {});
      /* he stops where Arman can hear him; a step to the side, so that Arman's own back doesn't hide him */ if (this.met0 && near(m, he.position, 5)) {
        void he.walkTo(he.position.x, he.position.z);
        he.faceTo(P);
        return;
      }
      const y = Math.atan2(P.x - he.position.x, P.z - he.position.z);
      const q = { x: P.x + Math.cos(y) * 2.4, z: P.z - Math.sin(y) * 2.4 };
      /* he waits for him on the bank */ if (dry(m, q) && dry(m, P)) return void he.walkTo(q.x, q.z, { stop: 1.5 });
      void he.walkTo(he.position.x, he.position.z);
      he.faceTo(P);
      return;
    }
    he.faceTo(null);
    const w = UP[this.to];
    if (!w || flat(he.position, P) > 70) return this.clear();
    if ((this.walks -= dt) > 0) return;
    this.walks = 1.5;
    if (flat(he.position, w) < 3) this.to++;
    else void he.walkTo(w.x, w.z, { stop: 1 });
  }
}
const BACK = { behind: 0.27, up: 0.52 },
  a = V();
/** Bent forward, both hands behind him under her knees. */
function carries(r: Rig) {
  r.bend = 0.42;
  r.local('Pelvis', a);
  for (const i of [0, 1] as const) {
    const s = i ? -1 : 1,
      p = r.palms[i];
    p.w = p.dir = 1;
    p.p.set(s * 0.2, a.y + 0.1, a.z - 0.02);
    p.f.set(-s * 0.5, 0.2, -0.8).normalize();
    p.n.set(0, 1, 0.2).normalize();
    p.grip = 0.5;
  }
}
/** Her arms round his neck, her head beside his. */
function clings(r: Rig) {
  r.bend = 0.3;
  r.lookYaw = 0.5;
  r.lookPitch = -0.25;
  r.local('Spine2', a);
  for (const i of [0, 1] as const) {
    const s = i ? -1 : 1,
      p = r.palms[i];
    p.w = p.dir = 1;
    p.p.set(-s * 0.03, a.y + 0.02, a.z + 0.42);
    p.f.set(-s, 0, 0.1).normalize();
    p.n.set(0, 0, -1);
    p.grip = 0.4;
  }
}

/** The small lamp at his belt. It gives the sign once, when he calls the truck. */
export function belt(m: Run, q: Person) {
  const g = m.g,
    o = lamp(true),
    glow = new Glow(g),
    p = V(),
    was = q.act;
  let t = -1;
  o.scale.setScalar(0.52);
  q.root.add(o);
  g.engine.adopt(o);
  g.scene.add(glow.mesh);
  g.engine.adopt(glow.mesh);
  m.after(() => {
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  const hang = (r: Rig) => {
    r.local('Pelvis', p);
    o.position.set(p.x + 0.19, p.y - 0.2, p.z + 0.07);
  };
  q.act = (r, dt) => {
    was?.(r, dt);
    hang(r);
  };
  m.each((dt) => {
    if (t >= 0) t += dt;
    glow.begin();
    if (!q.gone && o.parent) {
      o.getWorldPosition(p).y += 0.07;
      const k = t >= 0 && t < 2.4 ? signal(t) * 2.4 : 0.35;
      glow.flash(p, 0.07 + 0.05 * k, TONES.lamp, 0.9 * k);
      glow.flash(p, 0.5, TONES.lamp, 0.16 * k);
    }
    glow.end();
  }, true);
  return { hang, sign: () => void (t = 0) };
}

/** Water flies out of his coat while he shakes himself. */
export function spray(m: Run, at: () => THREE.Vector3) {
  const g = m.g,
    glow = new Glow(g),
    drops: { p: V3; v: V3 }[] = [];
  let t = 0;
  g.scene.add(glow.mesh);
  g.engine.adopt(glow.mesh);
  const off = () => {
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  };
  m.after(off);
  m.each((dt) => {
    if (t > 2.4) return void (glow.mesh.visible = false);
    t += dt;
    if (t < 1.1)
      for (let i = 0; i < 9; i++) {
        const y = Math.random() * 7,
          s = 1.2 + Math.random() * 1.8;
        drops.push({
          p: at()
            .clone()
            .add(V(0, 0.55, 0)),
          v: V(Math.sin(y) * s, 0.8 + Math.random() * 2, Math.cos(y) * s),
        });
      }
    glow.begin();
    for (const d of drops) {
      d.v.y -= 9.8 * dt;
      const o = d.p.clone();
      d.p.addScaledVector(d.v, dt);
      if (d.p.y > at().y) glow.streak(o, d.p, 0.0035, TONES.beam, 0.14);
    }
    glow.end();
  }, true);
}
