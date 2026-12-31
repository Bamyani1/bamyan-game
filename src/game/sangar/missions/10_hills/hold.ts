import * as THREE from 'three';
import type { Nav } from '../../../../actors/nav';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { minds } from '../../../../combat/mind';
import { arm, foe, KINDS, type Kind } from '../../../../combat/foe';
import { GunTruck } from '../../../../combat/truck';
import type { Soldier } from '../../../../combat/types';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { rack, searchlight } from '../../props';
import { THEM } from '../../words';
import { lamp, W } from './base';
import { HILLS, on, type P2 } from './places';
import { put } from './post';
import { LABEL, LOST } from './words';
/** Yurt Hill is held: the searchlight they left there, two boxes with cartridges, and those who come up. */
const H = HILLS.yurt,
  REACH = 62,
  HALF = 0.2,
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const LAMP: P2 = [-594, 310.5],
  BOX: P2 = [-591, 307.6],
  ROAD: P2 = [-600, 311.2],
  YURTS: P2 = [-582, 303],
  EAST: P2[] = [
    [-546, 336],
    [-556, 332],
    [-536, 291],
    [-533, 306],
    [-548, 341],
    [-530, 297],
  ],
  SOUTH: P2[] = [
    [-604, 394],
    [-612, 398],
    [-600, 388],
    [-640, 380],
    [-634, 386],
    [-596, 404],
    [-644, 376],
  ];
const NEAR: P2[] = [
  [-598, 347],
  [-588, 346],
  [-583, 350],
  [-630, 341],
  [-626, 334],
  [-603, 364],
  [-579, 356],
];
/** Who of them is no plain guard, by his place in the list, and where he stays: the gap between the yurts; the corner of the house by the road, 37 m from the sandbags; the far corner of the big house, with all the open ground before him. */
const OTHERS = new Map<P2[], Record<number, [Kind, P2]>>([
  [EAST, { 3: ['sharp', [-552, 308]] }],
  [SOUTH, { 2: ['sharp', [-580, 349.5]], 4: ['gunner', [-625, 335]] }],
]);
/** From the road over the open ground, to where it has the sandbags in sight; the corner of a wall stands at [-597, 363]. */
const DRIVE: P2[] = [
  [-637, 404],
  [-607, 385],
  [-601, 371],
  [-599.5, 363],
];
export class Hold {
  men: Soldier[] = [];
  truck: GunTruck | null = null;
  /** which way the light looks */ yaw = 1.28;
  to = 1.28;
  lit = false;
  private head: THREE.Object3D;
  private glow: Glow;
  private glass: THREE.Mesh | null = null;
  private near = 0;
  private eye = new THREE.Vector3();
  private n = 0;
  constructor(private m: Run) {
    const g = m.g,
      o = put(m, searchlight(), LAMP);
    this.head = o.getObjectByName('head')!;
    o.updateMatrixWorld(true);
    this.head.getWorldPosition(this.eye);
    put(m, rack(), BOX, 0.4);
    put(m, rack(), [BOX[0] + 0.3, BOX[1] - 0.75], 0.1);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.6) }));
    pane.position.z = 0.222;
    pane.visible = false;
    this.head.add(pane);
    this.glass = pane;
    g.engine.adopt(pane);
    m.after(() => {
      pane.geometry.dispose();
      (pane.material as THREE.Material).dispose();
    });
    const beam = (p: { x: number; z: number }, from: THREE.Vector3) => {
      from.copy(this.eye);
      return +this.inside(p);
    };
    g.world.shines.add(beam);
    m.after(() => g.world.shines.delete(beam));
    m.each((dt) => this.tick(dt), true);
  }
  /** In the beam. */ private inside(p: { x: number; z: number }) {
    const dx = p.x - this.eye.x,
      dz = p.z - this.eye.z;
    return this.lit && Math.hypot(dx, dz) < REACH && Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) < HALF * 1.15;
  }
  get left() {
    return this.men.filter((s) => s.alive && !this.ran.has(s)).length;
  }
  private ran = new Map<Soldier, number>();
  private most = 0;
  private was = 0;
  private calm = 0;
  private call = 5;
  /** The attack is broken: whoever is left runs back to where he came from. */
  private broken(dt: number) {
    const n = this.left,
      g = this.m.g;
    if (n !== this.was) {
      this.was = n;
      this.calm = 0;
    } else this.calm += dt;
    if (n && n <= Math.ceil(this.most / 2) && this.calm > (n === 1 ? 24 : 34))
      for (const s of this.men)
        if (s.alive && !this.ran.has(s)) {
          this.ran.set(s, 0);
          minds(g).remove(s);
          s.aim(null);
          s.low(false);
          s.fire = 'hold';
          const a = Math.atan2(s.position.x - H.gun[0], s.position.z - H.gun[1]);
          void s.go([{ x: s.position.x + Math.sin(a) * 60, z: s.position.z + Math.cos(a) * 60 }], { run: true });
        }
    /* they know where the gun stands, and do not stop to search */ if (n && (this.call -= dt) <= 0) {
      this.call = 5;
      if (minds(g).squads.some((q) => q.side === 'them' && q.phase !== 'fight' && q.up.length)) minds(g).alarm(combat(g).me, 'them');
    }
    for (const [s, t] of this.ran) {
      if (t < 0 || !s.alive) continue;
      const u = t + dt;
      this.ran.set(s, u);
      if (u > 14) {
        this.ran.set(s, -1);
        this.m.people.delete(s.person.id);
        s.remove();
        s.person.remove();
        this.men = this.men.filter((q) => q !== s);
      }
    }
  }
  /** The morning: nobody of them is on the hill any more. */
  clear() {
    for (const s of this.men) {
      this.m.g.ui.unmark(s.person.id);
      this.m.people.delete(s.person.id);
      s.remove();
      s.person.remove();
    }
    this.men = [];
  }
  /** The beam goes where he looks. */
  turn() {
    const g = this.m.g;
    this.to = g.player.camera.yaw;
    if (!this.lit) {
      this.lit = true;
      g.audio.play('switch', { pos: this.eye, vol: 1 });
      g.audio.play('gear', { pos: this.eye, vol: 0.4 });
    } else g.audio.play('metal_hit', { pos: this.eye, vol: 0.25, rate: 0.8 });
  }
  /** So many come from there. */
  come(from: P2[], n: number, skill: number) {
    const m = this.m,
      g = m.g;
    this.most = n;
    this.calm = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = from[i % from.length],
        late = Math.floor(i / from.length),
        p = on(g, [x + late * 1.6, z + late * 1.3], Math.atan2(H.gun[0] - x, H.gun[1] - z)),
        k = this.n++,
        id = `wave${k}`,
        [kind, own] = OTHERS.get(from)?.[i] ?? [],
        s =
          kind && own
            ? foe(m, kind, k, p, { id, name: THEM.one, post: { x: own[0], z: own[1], r: 5 } })
            : arm(g, m.person(id, k % 2 ? 'looter_b' : 'looter_a', THEM.one, p, { look: 50 + (k % 6), health: 80 }) as unknown as Person, 'guard', {
                gun: k % 3 === 2 ? 'enfield' : 'ak',
                health: 80,
                skill,
                press: 0.75,
                post: { x: H.gun[0] + 4, z: H.gun[1] + 4, r: 26 },
                grenades: k % 4 === 1 ? 1 : 0,
              });
      this.men.push(s);
      lamp(s, 0.35);
      if (from === SOUTH) this.lead(s, own ?? NEAR[i % NEAR.length]);
      g.ui.mark({ id: s.person.id, pos: () => s.position, kind: 'enemy', near: 60 });
      s.onDown = null;
    }
    minds(g).alarm(combat(g).me, 'them');
  }
  /** The mind of a soldier knows only the ground round the hero: from farther off he is led up, until he is near or somebody hits him. */
  private lead(s: Soldier, to: P2) {
    const m = this.m,
      g = m.g,
      p = s.position,
      N = (g.npcs as unknown as { nav: Nav }).nav,
      was = s.person.health;
    let on = false,
      t = 0;
    s.rest(true);
    void m
      .until((dt) => {
        t += dt;
        if (!on) {
          const r = N.path(p.x, p.z, to[0], to[1], p.y);
          if ((!r || r.length < 2) && t < 2.5) return false;
          on = true;
          s.busy = true;
          void s.go(
            (r?.length ? r : [to]).map((q) => ({ x: q[0], z: q[1] })),
            { run: true },
          );
          return false;
        }
        return !s.alive || s.person.health < was || !s.moving || t > 40;
      })
      .then(() => {
        if (!s.alive) return;
        s.halt();
        s.rest(false);
        minds(g).alarm(combat(g).me, 'them');
      })
      .catch(() => {});
  }
  drive() {
    const m = this.m;
    const t = (this.truck = new GunTruck(m, {
      from: { x: DRIVE[0][0], z: DRIVE[0][1] },
      to: { x: DRIVE[3][0], z: DRIVE[3][1] },
      known: { x: H.gun[0], z: H.gun[1] + 10 },
      id: 'hill_truck',
      name: LABEL.truck,
      health: 380,
    }));
    t.car.setAi({ mode: 'path', points: DRIVE, speed: 11 });
    m.each(() => {
      if (t.mode === 'hold') (t as unknown as { moveT: number }).moveT = 99;
    });
    return t;
  }
  private tick(dt: number) {
    const g = this.m.g,
      G = this.glow,
      e = this.eye;
    this.yaw += wrap(this.to - this.yaw) * (1 - Math.exp(-3.5 * dt));
    this.head.rotation.y = this.yaw - this.head.parent!.rotation.y;
    this.head.rotation.x = 0.03;
    this.glass!.visible = this.lit;
    for (const s of this.men) if (!s.alive || this.ran.has(s)) g.ui.unmark(s.person.id);
    this.broken(dt);
    G.begin();
    let best: Soldier | null = null,
      d0 = 1e9;
    if (this.lit) {
      const dark = 0.25 + 0.75 * g.sky.night,
        c = g.camera.position,
        side = Math.abs(Math.sin(this.yaw - Math.atan2(e.x - c.x, e.z - c.z)));
      /* along the beam there is nothing to see of it but the ground */ G.cone(e, this.yaw, 0.03, 46, HALF, TONES.beam, 0.13 * dark * Math.min(1, side * 1.8));
      G.field(e.x, e.z, this.yaw, HALF * 1.25, REACH, TONES.beam, 0.24 * dark, true);
      G.flash(
        e.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.26, 0, Math.cos(this.yaw) * 0.26)),
        0.5,
        TONES.beam,
        0.45 * (0.25 + 0.75 * Math.max(0, -Math.cos(this.yaw - Math.atan2(e.x - c.x, e.z - c.z)))),
      );
    }
    for (const s of this.men) {
      if (!s.alive || this.ran.has(s)) continue;
      const dx = s.position.x - e.x,
        dz = s.position.z - e.z,
        l = Math.hypot(dx, dz),
        inside = this.inside(s.position);
      s.skill = inside ? 0.12 : Math.min(0.42, KINDS[s.kind ?? 'guard'].skill);
      if (inside && l < d0) {
        best = s;
        d0 = l;
      }
    }
    G.end();
    /* the one real light stands before the nearest man in the beam, or on the ground that it shows */ const w = W(this.m);
    if (best && w.light) {
      const k = 2.2 / d0;
      w.light.pos.set(best.position.x + (e.x - best.position.x) * k, best.position.y + 1.7, best.position.z + (e.z - best.position.z) * k);
      w.light.k = 1.6;
    } else if (this.lit && w.light) {
      w.light.pos.set(e.x + Math.sin(this.yaw) * 13, e.y + 3, e.z + Math.cos(this.yaw) * 13);
      w.light.k = 1.8;
    }
    /* at the gun with nobody there to stop him */ const P = g.player,
      off = (p: { x: number; z: number }) => Math.hypot(p.x - H.gun[0], p.z - H.gun[1]),
      close = this.men.some((s) => s.alive && !this.ran.has(s) && off(s.position) < 3.4),
      /* the sandbags where he is sent are 11 m away */ ours = off(P.position) < 14 || w.team.mates.some((q) => q.able && off(q.pos) < 9);
    this.near = close && !ours ? this.near + dt : 0;
    if (this.near > 5) this.m.fail(...LOST.gun);
  }
}
export const kit = () => [searchlight(), rack(), new THREE.Mesh(new THREE.CircleGeometry(0.1, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))];
