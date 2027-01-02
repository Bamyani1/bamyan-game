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
  /** who films, by metres along the front and out of it: between her way to the car and the patrol, so that she sees their screens, and a few on its far side */ FILM: [NpcModel, number, number, number][] = [
    ['man_a', 1, 26, 15.5],
    ['woman_b', 1, 23.6, 16.6],
    ['man_b', 5, 21.5, 15.2],
    ['man_c', 2, 18.8, 16.4],
    ['woman_a', 1, 16.9, 15.6],
    ['man_a', 2, 14.2, 17.2],
    ['elder_man', 1, 11.6, 16.3],
    ['man_b', 1, 29, 17.8],
    ['woman_c', 1, 9, 18.2],
    ['man_c', 4, 12.5, 29],
    ['man_a', 4, 17.5, 30],
    ['man_b', 2, 24, 29.4],
  ],
  PATROL: [number, number][] = [
    [20.4, 22.4],
    [18.6, 23.6],
    [22.2, 24],
  ],
  /** where the patrol goes when it has had enough */ OFF: [number, number][] = [
    [6, 25],
    [-16, 31],
    [-40, 36],
  ];
/** A phone in one hand. high: held up before the face to film, or low, to read. */
class Phone {
  private h = new Hands();
  private k = 0;
  private t = 0;
  private at = V();
  private m = new THREE.Matrix4();
  private act: NonNullable<Person['act']>;
  on = false;
  constructor(
    readonly p: Person,
    private high: boolean,
    n: number,
  ) {
    this.act = (r, dt) => {
      if (!this.on || p.down) return;
      this.k = Math.min(1, this.k + dt * 1.6);
      this.t += dt;
      r.local('Head', this.at);
      const sway = Math.sin(n + this.t * 1.1) * 0.012,
        y = this.at.y + (high ? 0.09 : -0.25) + sway,
        z = this.at.z + (high ? 0.43 : 0.31);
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
        p = m.person('films' + i, model, '', { x: s.x, y: s.y, z: s.z, yaw: FRONT.yaw + (z < 25 ? 0 : Math.PI) }, { look }) as unknown as Person;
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
    if (!patrol.length) mid.copy(at(20, 23));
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
          const q = at(x + i * 1.3, z + i * 1.1);
          if (!(await p.walkTo(q.x, q.z))) return;
        }
      }),
  };
}
