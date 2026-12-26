import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { flat, V } from '../../noise';
import type { Line } from '../../words';
import { chat, near, on, soon } from './night';
import { GLADE, signal } from './open_place';
import { CORNER, EDGE } from './place';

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

const WALK = [GLADE, { x: -596, z: -478 }, EDGE, { x: -624, z: -545 }, { x: -624, z: -574 }, { x: -640, z: -596 }, { x: -668, z: -650 }];
/** An old neighbour comes up from the valley with his mother on his back. He stops before Arman until the call is over and he has said what he has to say. */
export class Son {
  private he: Person;
  private she: Person;
  private to = 1;
  private busy = false;
  constructor(
    private m: Run,
    private free: () => boolean,
    private line: Line,
  ) {
    const p = on(m, GLADE),
      yaw = Math.atan2(WALK[1].x - p.x, WALK[1].z - p.z),
      at = { x: p.x, z: p.z, y: p.y, yaw };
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
    m.each(() => this.update(), true);
    m.after(() => this.clear());
  }
  said = false;
  get at() {
    return this.he.position;
  }
  clear() {
    for (const q of [this.she, this.he]) {
      if (q.gone) continue;
      q.aboard = null;
      q.remove();
      this.m.people.delete(q.id);
    }
  }
  private update() {
    const { he, m } = this,
      P = m.g.player.position;
    if (he.gone) return;
    if (!this.said && near(m, he.position, 9)) {
      if (this.busy) {
        this.busy = false;
        void he.walkTo(he.position.x, he.position.z);
      }
      he.faceTo(P.clone());
      if (this.free()) {
        this.said = true;
        chat(m, this.line);
        he.look = P;
      }
      return;
    }
    if (this.busy) return;
    const w = WALK[this.to];
    if (!w) {
      if (flat(he.position, P) > 60) this.clear();
      return;
    }
    he.faceTo(null);
    this.busy = true;
    void he.walkTo(w.x, w.z, { stop: 1 }).then(() => {
      if (this.busy) this.busy = false;
      if (flat(he.position, w) < 2.5) this.to++;
    });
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
