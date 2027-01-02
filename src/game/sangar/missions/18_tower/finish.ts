import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { cameras } from '../../../../city/cameras';
import { look } from '../../../../combat/foe';
import type { NpcModel } from '../../../../core/types';
import { Hands } from '../../../life/hands';
import type { Run } from '../../../run';
import { Glow, type Tone } from '../../glow';
import { SLUNG } from '../../hold';
import { rifle } from '../../props';
import { THEM } from '../../words';
import { face, FRONT, YARD } from './place';
import { phones } from './things';
/** The end in the street: the red lights of the camera poles go out, a phone lights up in the hand of everybody who walks there, and on the yard below people stand round a patrol and film it. */
const PHONE: Tone = [0.55, 0.72, 1.05],
  MOST = 48,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  /** who films, by metres along the front and out of it: between her way to the car and the patrol, so that she sees their screens, and a few on its far side before the wall */ FILM: [NpcModel, number, number, number][] = [
    ['man_a', 1, 36.2, 10.4],
    ['woman_b', 1, 33.6, 9.5],
    ['man_b', 5, 30.8, 10.7],
    ['man_c', 2, 27.6, 9.8],
    ['woman_a', 1, 24.8, 10.9],
    ['man_a', 2, 39.4, 9.4],
    ['elder_man', 1, 22.2, 12.6],
    ['man_b', 1, 33.2, 16.9],
    ['woman_c', 1, 18.4, 12.4],
    ['man_c', 4, 24.2, 16.8],
    ['man_a', 4, 29.3, 17.1],
    ['man_b', 2, 20.6, 15.3],
  ],
  PATROL: [number, number][] = [
    [27, 13.6],
    [25.3, 14.7],
    [28.7, 14.8],
  ],
  /** where the patrol goes when it has had enough */ OFF: [number, number][] = [
    [38, 14],
    [47.5, 17.5],
    [51, 34],
  ];
/** A phone in one hand. high: held up before the face to film, or low, to read. */
class Phone {
  private h = new Hands();
  private k = 0;
  private t = 0;
  /** how much nearer he holds it, as his arm is short */ private short = 0;
  private at = V();
  private m = new THREE.Matrix4();
  private act: NonNullable<Person['act']>;
  on = false;
  constructor(
    readonly p: Person,
    private high: boolean,
    n: number,
  ) {
    /* Hands bends the back after what is out of reach: nobody bows to his phone */ this.h.upright = true;
    this.act = (r, dt) => {
      if (!this.on || p.down) return;
      this.k = Math.min(1, this.k + dt * 1.6);
      this.t += dt;
      if (r.palms[1].w > 0.6 && r.palms[1].miss > 0.008) this.short = Math.min(0.22, this.short + dt * 0.25);
      r.local('Head', this.at);
      const sway = Math.sin(n + this.t * 1.1) * 0.012,
        y = this.at.y + (high ? 0.09 - this.short * 0.5 : -0.25) + sway,
        z = this.at.z + (high ? 0.43 : 0.31) - this.short;
      this.at.set(high ? -0.07 : -0.05, y, z);
      this.h.body(1, V(this.at.x - 0.035, y - 0.045, z + 0.018), { f: V(0.45, 0.85, 0.12), n: V(0.45, 0, -0.9), grip: 0.4, quick: 7 });
      this.h.apply(r, dt);
    };
    p.act = this.act;
  }
  /** it is still his: nobody has given his hands another thing to do */ get held() {
    return this.p.act === this.act && !this.p.down;
  }
  /** Where the phone is, once it is up. */
  place(out: THREE.Matrix4) {
    if (this.k < 0.6 || !this.held) return false;
    this.m.makeRotationX(this.high ? -0.08 : -0.75).setPosition(this.at);
    this.p.root.updateWorldMatrix(true, false);
    out.multiplyMatrices(this.p.root.matrixWorld, this.m);
    return true;
  }
  drop() {
    if (this.p.act === this.act) this.p.act = null;
  }
}
/** `share`: 0..1 of the city that is rid of the cameras. `go`: the patrol turns away and leaves. */
export function street(m: Run, share: number) {
  const g = m.g,
    was = cameras.dead,
    glow = new Glow(g),
    lit = phones(MOST),
    on = new Map<string, Phone>(),
    M = new THREE.Matrix4(),
    mid = V(),
    at = (x: number, z: number) => {
      const p = face(x, 0, z);
      return p.setY(g.world.floorAt(p.x, p.z, YARD + 1));
    },
    /* as many as have their net back */ film = FILM.slice(0, Math.round(FILM.length * share)).map(([model, look, x, z], i) => {
      const s = at(x, z),
        p = m.person('films' + i, model, '', { x: s.x, y: s.y, z: s.z, yaw: FRONT.yaw + (z < 15 ? 0 : Math.PI) }, { look }) as unknown as Person;
      p.faceTo(mid);
      const q = new Phone(p, true, i);
      on.set(p.id, q);
      return q;
    }),
    patrol = film.length < 4 ? [] : PATROL.map(([x, z], i) => {
      const s = at(x, z),
        L = look('guard', 11 + i),
        p = m.person('patrol' + i, L.model, THEM.one, { x: s.x, y: s.y, z: s.z, yaw: FRONT.yaw + 2.4 * i }, { look: L.look }) as unknown as Person,
        gun = rifle(true),
        h = new Hands();
      h.upright = true;
      p.root.add(gun);
      g.engine.adopt(gun);
      p.held = { o: gun, k: 'Spine2', off: SLUNG };
      /* a hand before the face */ p.act = (r, dt) => {
        if (i === 1 || p.down) return;
        r.local('Head', _h);
        h.body(0, V(_h.x + 0.05, _h.y + 0.07, _h.z + 0.27), { f: V(-0.75, 0.65, 0), n: V(0, 0.1, 1), grip: 0.1, quick: 5 });
        h.apply(r, dt);
      };
      return p;
    }),
    _h = V(),
    _p = V();
  let t = 0;
  g.scene.add(glow.mesh, lit);
  g.engine.adopt(lit);
  m.after(() => {
    cameras.dead = was;
    for (const q of on.values()) q.drop();
    for (const o of [glow.mesh, lit]) o.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  m.each((dt) => {
    t += dt;
    cameras.dead = Math.max(was, Math.min(share, t / 9));
    mid.set(0, 0, 0);
    for (const q of patrol) mid.addScaledVector(q.position, 1 / patrol.length);
    if (!patrol.length) mid.copy(at(27, 14));
    glow.begin();
    let n = 0;
    const eye = g.camera.position;
    for (const q of g.npcs.list as unknown as Person[]) {
      let o = on.get(q.id);
      const his = !!o;
      if (!o && (q.down || q.child || q.foe || q.story || q.sat)) continue;
      const d = q.position.distanceTo(eye);
      if (d > 170 || n >= MOST) continue;
      /* one after the other, and only the share of them whose street has its net back */ const h = Math.abs(Math.sin(q.id.length * 1.7 + q.id.charCodeAt(q.id.length - 1) * 2.3));
      if (!o) {
        if (h > share || q.act || t < 1 + h * 6) continue;
        on.set(q.id, (o = new Phone(q, false, h * 9)));
      }
      if (!o.on) {
        if (t < 0.6 + h * 6) continue;
        o.on = true;
        if (d < 60) g.audio.play('phone_buzz', { pos: q.position, vol: 0.7, rate: 0.9 + h * 0.3 });
      }
      if (!o.held) {
        if (!his) on.delete(q.id);
        continue;
      }
      if (!o.place(M)) continue;
      lit.put(n++, M);
      _p.setFromMatrixPosition(M);
      /* from the rope each of them is a spark, from near the screen itself is seen */ glow.lamp(_p, 0.2 + d * 0.014, PHONE, Math.min(1, 0.22 + d * 0.022) * (0.85 + 0.15 * Math.sin(t * 5 + h * 40)));
    }
    lit.done(n);
    glow.end();
  }, true);
  return {
    film,
    patrol,
    go: () =>
      patrol.forEach(async (p, i) => {
        for (const [x, z] of OFF) {
          const q = at(x + i * 1.3, z - i * 0.8);
          if (!(await p.walkTo(q.x, q.z))) return;
        }
      }),
  };
}
