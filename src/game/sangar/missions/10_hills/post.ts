import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { minds } from '../../../../combat/mind';
import { arm, foe } from '../../../../combat/foe';
import { MADE } from '../../../../combat/stuff';
import type { Soldier } from '../../../../combat/types';
import type { V3 } from '../../../../core/types';
import { rugs } from '../../../../world/nature';
import { lamp } from '../../../kit';
import { mats, mesh, once, rod } from '../../../life/things';
import type { Run } from '../../../run';
import { care } from '../../pieces/mend';
import { rack, sandbags } from '../../props';
import { THEM } from '../../words';
import { beat, chat, hero, lamp as own, line, W } from './base';
import { by, HILLS, on, yawOf, type Bags, type Hill } from './places';
import { LABEL, NUDGE, PIN, WAY, type HillId } from './words';
/** One gun position: the gun, sandbags, a crate with the telephone and a lamp, and the men who keep watch there. */
const FILE = 'guns/field.glb',
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Beside and behind the gun; how bright the lamp burns. */ const POLE: [number, number] = [3.4, -2.6],
  BRIGHT = 2.6;
const pinGeo = once(() => new THREE.CylinderGeometry(0.011, 0.014, 0.16, 12).rotateX(Math.PI / 2));
/** The big gun, the same far away with few triangles, and the telephone. */
export async function field(m: Run) {
  const f = await m.guard(m.g.assets.model(FILE));
  if (!f) throw new Error(FILE);
  const part = (n: string) => {
    const o = f.scene.getObjectByName(n)!.clone();
    o.traverse((q) => {
      q.castShadow = q.receiveShadow = true;
    });
    return o;
  };
  return part;
}
export const kit = () => [sandbags(5), sandbags(6), rack(), lamp(true), mesh(pinGeo(), mats().steel)];
/** Puts something into the world until the mission ends. */
export function put(m: Run, o: THREE.Object3D, [x, z]: readonly [number, number], yaw = 0, up = 0) {
  const g = m.g;
  o.position.set(x, g.world.floorAt(x, z) + up, z);
  o.rotation.y = yaw;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
export function solid(m: Run, x: number, y: number, z: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(x, y, z, a, b, c, yaw);
  MADE.set(k.handle, stuff);
  m.after(() => {
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  });
}
export function wall(m: Run, b: Bags) {
  const o = sandbags(b.n);
  o.castShadow = o.receiveShadow = true;
  put(m, o, b.at, b.yaw, -0.03);
  solid(m, b.at[0], o.position.y + 0.44, b.at[1], b.n * 0.25, 0.46, 0.2, b.yaw, 'earth');
  return o;
}
/** No bushes and stones here. */
export function clean(m: Run, l: { x: number; z: number; r: number }[]) {
  rugs.push(...l);
  m.after(() => {
    for (const c of l) rugs.splice(rugs.indexOf(c), 1);
  });
}

export class Post {
  readonly h: Hill;
  readonly yaw: number;
  men: Soldier[] = [];
  near = false;
  /** they know that he is here */ alert = false;
  private big: THREE.Object3D;
  private low: THREE.Object3D;
  private pin = mesh(pinGeo(), mats().steel);
  private lampAt: V3;
  private phone: V3;
  private shown = false;
  private held = 0;
  onAlert: () => void = () => {};
  constructor(
    private m: Run,
    id: HillId,
    part: (n: string) => THREE.Object3D,
  ) {
    const h = (this.h = HILLS[id]),
      g = m.g,
      y = (this.yaw = yawOf(h)),
      o = new THREE.Group();
    this.big = part('gun');
    this.low = part('gun_low');
    this.big.visible = false;
    o.add(this.big, this.low);
    this.pin.position.set(0, 0.9, -1.02);
    this.pin.visible = false;
    o.add(this.pin);
    put(m, o, h.gun, y);
    const p = o.position,
      box = (s: number, f: number, up: number, a: number, b: number, c: number, turn = 0) => {
        const q = by(h, s, f);
        solid(m, q[0], p.y + up, q[1], a, b, c, y + turn, 'metal');
      };
    box(0, 0.05, 0.7, 1.42, 0.72, 0.42);
    box(0, -0.75, 0.8, 0.28, 0.45, 0.55);
    for (const s of [-1, 1]) box(s * 0.62, -1.9, 0.2, 0.12, 0.2, 1.25, -s * 0.32);
    for (const b of h.bags) wall(m, b);
    const c = by(h, 2.5, -2.4),
      l = by(h, ...POLE),
      t = by(h, 2.35, -2.4),
      crate = put(m, rack(), c, y);
    solid(m, c[0], crate.position.y + 0.21, c[1], 0.65, 0.21, 0.25, y, 'wood');
    const top = crate.position.y + 0.42;
    const put2 = (q: THREE.Object3D, at: [number, number], turn: number) => {
      put(m, q, at, turn);
      q.position.y = top;
    };
    put2(part('phone'), t, y + Math.PI + 0.3);
    /* a lamp on a pole, so that they see what they do */ const pole = put(m, mesh(rod(0.035, 2.5), mats().wood), l, y);
    pole.position.y += 1.25;
    const arm2 = put(m, mesh(rod(0.02, 0.55).rotateX(Math.PI / 2), mats().wood), by(h, POLE[0], POLE[1] + 0.2), y);
    arm2.position.y = pole.position.y + 1.17;
    const lit = put(m, lamp(true), by(h, POLE[0], POLE[1] + 0.42), y);
    lit.position.y = pole.position.y + 0.88;
    this.lampAt = lit.position.clone();
    this.lampAt.y += 0.1;
    this.phone = V(t[0], top + 0.1, t[1]);
    const cloth = on(g, by(h, 3.5, -2.3));
    care(m).lay({ ...cloth, yaw: y });
    clean(m, [{ x: h.gun[0], z: h.gun[1], r: 5.5 }, { x: c[0], z: c[1], r: 2 }, ...h.bags.map((b) => ({ x: b.at[0], z: b.at[1], r: 2.2 }))]);
  }
  get pos() {
    return V(this.h.gun[0], this.m.g.world.floorAt(...this.h.gun), this.h.gun[1]);
  }
  get left() {
    return this.men.filter((s) => s.alive).length;
  }
  /** The breech, where the pin is. */ get breech() {
    const q = by(this.h, 0, -1.15);
    return V(q[0], this.pos.y + 0.95, q[1]);
  }
  /** How much of the lamp falls on this place. */
  glow(p: V3, from: V3) {
    const k = this.near ? 0.85 * Math.max(0, 1 - this.lampAt.distanceTo(p) / 8) : 0;
    if (k) from.copy(this.lampAt);
    return k;
  }
  ring() {
    this.m.g.audio.play('line_ring', { pos: this.phone, vol: 1 });
  }
  /** The crew. Asleep: they walk their rounds and know nothing. Awake: they stand behind their sandbags, two more of them. `heavy`: where shots will fall, one of them has a machine gun, asleep the one farthest from the houses. */
  crew(awake: boolean, heavy = awake) {
    const m = this.m,
      g = m.g,
      M = minds(g),
      h = this.h,
      mg = heavy && h.nest ? (awake ? 4 : 2) : -1,
      guard = (i: number, x: number, z: number, yaw: number, gun: 'ak' | 'enfield') => {
        const n = m.person(`${h.id}${i}`, i % 2 ? 'looter_b' : 'looter_a', THEM.one, on(g, [x, z], yaw), {
          look: 50 + ((i * 2 + h.id.length) % 6),
          health: 80,
        }) as unknown as Person;
        return arm(g, n, 'guard', {
          gun,
          health: 80,
          skill: 0.4 + 0.05 * (i % 3),
          press: awake ? 0.55 : 0.4,
          post: { x: h.gun[0], z: h.gun[1], r: 15 },
          grenades: i === 1 ? 1 : 0,
        });
      },
      add = (i: number, x: number, z: number, yaw: number, gun: 'ak' | 'enfield') => {
        const s =
          i === mg
            ? foe(m, 'gunner', 0, on(g, [x, z], yaw), { id: `${h.id}${i}`, name: THEM.one, post: { x: h.nest![0], z: h.nest![1], r: 5 } })
            : guard(i, x, z, yaw, gun);
        own(s, 0.6);
        this.men.push(s);
        return s;
      };
    this.alert = false;
    h.men.forEach((w, i) => {
      const stops = w.stops.map((q) => {
          const [x, z] = by(h, q.s, q.f);
          return { x, z, wait: q.wait, yaw: this.yaw + q.look * Math.PI * 0.5 };
        }),
        s = add(i, stops[0].x, stops[0].z, stops[0].yaw, w.gun ?? 'ak');
      if (awake) return;
      M.remove(s);
      M.add(s, { squad: h.id, leader: !i, round: stops });
      this.quiet(s, i);
    });
    if (awake) h.more.forEach(([x, z], i) => add(4 + i, x, z, this.yaw + Math.PI, 'ak'));
    if (awake) this.wake();
  }
  /** From behind, an arm round his neck. */
  private quiet(s: Soldier, i: number) {
    const m = this.m,
      g = m.g,
      P = hero(m),
      n = s.person,
      id = `hold-${this.h.id}${i}`,
      behind = () => {
        const a = P.position,
          p = n.position;
        return Math.sin(n.yaw) * (a.x - p.x) + Math.cos(n.yaw) * (a.z - p.z) < 0.15 && Math.abs(a.y - p.y) < 1;
      },
      off = () => {
        g.interact.remove(id);
        g.ui.unmark(id);
      };
    g.interact.add({
      id,
      pos: () => n.position,
      r: 1.8,
      label: LABEL.hold,
      priority: 6,
      enabled: () => s.alive && !s.resting && !this.sure(s) && behind() && P.state === 'foot',
      run: () => void this.hold(s, off),
    });
    g.ui.mark({ id, pos: () => n.position, kind: 'enemy', facing: () => n.yaw, sight: () => minds(g).of(s)?.senses.range(combat(g).me, false) ?? 12, near: 16 });
    m.after(off, true);
    m.each(() => {
      if (!s.alive || this.alert) off();
    });
  }
  private sure(s: Soldier) {
    return (minds(this.m.g).of(s)?.senses.of(combat(this.m.g).me).sure ?? 0) >= 1;
  }
  private async hold(s: Soldier, off: () => void) {
    const m = this.m,
      g = m.g,
      P = hero(m),
      n = s.person;
    off();
    s.rest(true);
    g.audio.play('cloth', { vol: 0.9 });
    if (!(await m.guard(P.takeDown(n)))) {
      P.setControl(false);
      await m.guard(g.ui.fade(1, 0.3));
      g.audio.play('grunt', { vol: 0.35, rate: 0.85 });
      n.struck(999, P.position, false);
      await m.wait(0.7);
      P.setControl(true);
      await m.guard(g.ui.fade(0, 0.5));
    }
    if (++this.held === 1) chat(m, WAY.held);
  }
  wake() {
    if (this.alert) return;
    this.alert = true;
    this.marks();
    minds(this.m.g).alarm(combat(this.m.g).me, 'them');
    this.onAlert();
  }
  /** In the fight a mark stays over each of them, as when the hill is held: the last one kneels in the dark behind his sandbags. */
  private marks() {
    for (const s of this.men) this.m.g.ui.mark({ id: s.person.id, pos: () => s.position, kind: 'enemy', near: 60 });
  }
  tick(dt: number) {
    const m = this.m,
      g = m.g,
      d = flat(g.camera.position, V(this.h.gun[0], 0, this.h.gun[1])),
      w = W(m),
      here = flat(g.player.position, V(this.h.gun[0], 0, this.h.gun[1])) < 95;
    this.big.visible = d < 26;
    this.low.visible = !this.big.visible;
    this.near = here;
    if (here && w.light) {
      w.light.pos.copy(this.lampAt);
      w.light.pos.y += 0.25;
      w.light.k = BRIGHT;
    }
    if (!dt || !here || !this.men.length) return;
    if (this.alert) {
      for (const s of this.men) if (!s.alive) g.ui.unmark(s.person.id);
      if (this.shown) {
        this.shown = false;
        g.ui.meter(null);
      }
      return;
    }
    let s = 0;
    const M = minds(g),
      me = combat(g).me;
    for (const q of this.men)
      if (q.alive && !q.resting) {
        const t = M.of(q);
        if (!t) continue;
        s = Math.max(s, t.senses.of(me).sure);
        for (const r of t.senses.traces.values())
          if (r.sees && r.sure >= 1) {
            this.wake();
            return;
          }
      }
    if (M.squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length)) {
      this.wake();
      return;
    }
    if (s > 0.06) {
      this.shown = true;
      g.ui.meter(LABEL.heard, s);
    } else if (this.shown) {
      this.shown = false;
      g.ui.meter(null);
    }
  }
  /** He kneels behind the gun and takes the pin out. */
  async take(n: 1 | 2 | 3) {
    const m = this.m,
      g = m.g,
      P = hero(m),
      at = by(this.h, 0.5, -1.75),
      y = this.pos.y,
      c = (s: number, f: number, up: number): [number, number, number] => {
        const q = by(this.h, s, f);
        return [q[0], y + up, q[1]];
      };
    const w = W(m);
    P.teleport(at[0], at[1], this.yaw - 0.35, g.world.floorAt(at[0], at[1]));
    let t = 0,
      out = false;
    this.pin.visible = true;
    m.each((dt) => {
      if (!this.pin.visible) return;
      t += dt;
      const k = Math.max(0, Math.min(1, (t - 1) / 1.2));
      if (k > 0 && !out) {
        out = true;
        g.audio.play('bolt_back', { pos: this.breech, vol: 0.9 });
        void m.wait(1).then(
          () => g.audio.play('metal_hit', { pos: this.breech, vol: 0.3, rate: 1.7 }),
          () => {},
        );
      }
      this.pin.position.set(0, 0.9 + 0.05 * k * k, -1.02 - 0.24 * k * (2 - k));
      this.pin.rotation.y = k * 0.5;
    });
    const l = w.light;
    if (l)
      m.each(() => {
        if (this.pin.visible) {
          const q = by(this.h, 1, -1.9);
          l.pos.set(q[0], y + 1.5, q[1]);
          l.k = 0.6;
        }
      });
    const view = { from: c(-0.75, -1.95, 1.35), to: c(-0.6, -1.8, 1.28), look: c(0, -0.98, 0.9), fov: 34, dur: 4, ease: 'linear' as const };
    await m.scene([
      { secs: 2.6, cam: view },
      beat(m, { 1: PIN.one, 2: PIN.two, 3: PIN.three }[n], () => m.shot(P.position, P.yaw, { az: 0.6, d: 1.9, h: 1.55, look: 1.4, fov: 38 })),
    ]);
    this.pin.visible = false;
  }
  fightHelp() {
    return line(this.m, NUDGE.fight);
  }
  /** Everybody who is left here goes: a new crew comes, or another place begins. */ clear() {
    for (const s of this.men) {
      this.m.g.ui.unmark(s.person.id);
      this.m.people.delete(s.person.id);
      if (s.alive) {
        s.remove();
        s.person.remove();
      }
    }
    this.men = [];
  }
}
