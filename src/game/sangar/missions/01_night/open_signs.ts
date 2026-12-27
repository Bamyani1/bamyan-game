import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { SOLID } from '../../../../core/physics';
import { flat, V } from '../../noise';
import type { Line } from '../../words';
import { chat, near, on, soon } from './night';
import { GLADE, signal } from './open_place';
import { EDGE } from './place';

/** The same song in the houses of the neighbours; it breaks off everywhere at once, and what comes after it comes out of every window. */
export class Neighbours {
  private at: V3[];
  private songs;
  constructor(private m: Run) {
    const P = m.g.player.position;
    /* their houses are fifty metres off: he hears them from there, but as clearly as one does at night */ this.at = HOUSES.map(([x, z]) => {
      const d = Math.hypot(x - P.x, z - P.z);
      return V(P.x + ((x - P.x) / d) * 9, P.y + 1.5, P.z + ((z - P.z) / d) * 9);
    });
    m.data.houses = this.at;
    this.songs = this.at.map((pos) => m.g.audio.loop('radio_small', { pos, vol: 0.22, rate: 0.97 }));
    m.after(() => this.songs.forEach((s) => s.stop(0.2)));
  }
  stop() {
    this.songs.splice(0).forEach((s) => s.stop(0.01));
    this.crack();
  }
  /** One set after the other. */
  crack() {
    this.at.forEach((pos, i) => soon(this.m, 0.12 + i * 0.31, () => this.m.g.audio.play('radio_small_off', { pos, vol: 0.7, rate: 0.9 + i * 0.05 })));
  }
}
const HOUSES = [
  [-592, -557],
  [-654, -507],
  [-586, -598],
];

/** Where he goes when he has said it: past Arman, up to the yard and on to the cliff. */
const UP = [EDGE, { x: -624, z: -545 }, { x: -624, z: -574 }, { x: -640, z: -596 }, { x: -668, z: -650 }];
/** An old neighbour comes up from the valley with his mother on his back, straight towards Arman, and says what he has to say. */
export class Son {
  private he: Person;
  private she: Person;
  private to = 0;
  private walks = 0;
  private t = 0;
  said = false;
  private here = false;
  constructor(
    private m: Run,
    private line: Line,
  ) {
    const p = on(m, GLADE),
      at = { x: p.x, z: p.z, y: p.y, yaw: 0 };
    this.he = m.person('son', 'elder_man', line[0], at, { look: 3 }) as unknown as Person;
    this.she = m.person('mother', 'woman_c', '', at, { look: 87 }) as unknown as Person;
    void this.she.play('sit_chair', { loop: true });
    this.she.aboard = (q) => {
      const s = Math.sin(this.he.yaw),
        c = Math.cos(this.he.yaw);
      q.copy(this.he.position);
      q.x -= s * BACK.behind;
      q.z -= c * BACK.behind;
      q.y += BACK.up;
      return this.he.yaw;
    };
    this.she.act = clings;
    this.he.act = carries;
    m.each((dt) => this.update(dt), true);
    m.after(() => this.clear());
  }
  clear() {
    for (const q of [this.she, this.he]) {
      if (q.gone) continue;
      q.aboard = null;
      q.remove();
      this.m.people.delete(q.id);
    }
  }
  /** From behind a house on his way if there is one, else far enough off in the dark. */
  come(way: { x: number; z: number }[]) {
    const { m } = this,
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
    const far = dots.filter((q) => flat(q, P) > 26 && flat(q, P) < 52),
      hidden = far.find((q) => {
        const u = on(m, q, 1.4).sub(eye),
          l = u.length();
        return !!g.physics.raycast(eye, u.divideScalar(l), l - 0.5, SOLID);
      }),
      p = on(m, hidden ?? far.at(-1) ?? GLADE);
    this.he.stands(p, Math.atan2(P.x - p.x, P.z - p.z));
    this.here = true;
    this.t = m.g.time;
  }
  /** He has met him, or will not. */
  get met() {
    return this.said || (this.here && this.m.g.time > this.t + 12);
  }
  private update(dt: number) {
    const { he, m } = this,
      P = m.g.player.position;
    if (he.gone || !this.here) return;
    if (!this.said) {
      if (near(m, he.position, 15)) {
        this.said = true;
        he.look = P;
        chat(m, this.line);
      } else if ((this.walks -= dt) <= 0) {
        this.walks = 0.8;
        /* a step to the side, so that Arman's own back doesn't hide him */ const y = Math.atan2(P.x - he.position.x, P.z - he.position.z);
        void he.walkTo(P.x + Math.cos(y) * 2.4, P.z - Math.sin(y) * 2.4, { stop: 1.5 });
      }
      return;
    }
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
      for (let i = 0; i < 4; i++) {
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
      if (d.p.y > at().y) glow.streak(o, d.p, 0.006, TONES.beam, 0.4);
    }
    glow.end();
  }, true);
}
