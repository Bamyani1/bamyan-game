import { acts } from './act';
import { voices } from './voices';
import { soon } from '../../pieces/soon';
import { combat } from '../../../../combat';
import { next, VERSIONS } from '../../../../core/next';
import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Vehicle, VehicleAi } from '../../../../core/types';
import { Fires, type Flame } from '../../../../world/fire';
import { via } from '../../../kit';
import type { Beat, Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { aim0, hold, letGo } from '../../hold';
import { joinWolf, type Gorgak } from '../../../team/wolf';
import { Lights, type Light } from '../../lights';
import { flat, V, wrap } from '../../noise';
import { burns, DARK, shone } from '../../sight';
import { ahead, purpose } from '../../pieces/aim';
import { astray } from '../../pieces/astray';
import { Mend } from '../../pieces/mend';
import { Panic } from '../../pieces/panic';
import { rifle } from '../../props';
import { THEM, type Line } from '../../words';
import { Eyes } from './eyes';
import { BLAZES, CLOTH, COLUMN, DOOR, FIRES, TRUCK } from './place';
import { readTime, type Pair } from '../../../../core/read';
import { LABEL, NOTE, PURPOSE } from './words';
export type V3 = THREE.Vector3;
export { SLUNG } from '../../hold';
export const PAINT = 0x5d5646;
export const say = (l: Line, o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], secs: l[3], ...o });
/** Lines while he plays on. */
export const chat = (m: Run, ...ls: Line[]) => {
  for (const l of ls) void m.g.ui.say(l[0], l[1], l[2], l[3]);
};
/** So long at least, and until nobody talks any more. */
export const talked = (m: Run, secs: number) => {
  let t = 0;
  return m.until((dt) => (t += dt) >= secs && (!m.g.ui.talking || t > secs + 8));
};
type Goal = readonly [what: Pair, how: Pair];
/** `way`: drawn on the map, by these points. */
export const goal = (m: Run, g: Goal, way: false | [number, number][] = false) => {
  m.data.goal = { g, way };
  shows(m);
};
/** While he is lost another line stands under it. */
const shows = (m: Run) => {
  const { g, way } = m.data.goal;
  m.goal(g[0], (way && m.data.astray) || g[1], { way });
};
/** A goal he travels to: the map shows the way, and at its end the sign. `calls`: whoever runs the wrong way is brought back. */
export const head = (m: Run, g: Goal, way: { x: number; z: number }[], label: Pair, calls = true) => {
  m.data.way = way;
  goal(
    m,
    g,
    way.map((p) => [p.x, p.z]),
  );
  m.mark('goal', on(m, way.at(-1)!), 'objective', label, true);
  leads(m, way);
  if (!calls) return;
  const n = night(m),
    still = () => m.data.way === way && !!m.data.goal.way;
  astray(m, way, {
    dog: n.dog,
    on: still,
    busy: () => n.busy || n.eyes.hot > 0 || n.eyes.ear > 0.2,
    line: (t) => {
      m.data.astray = t;
      if (still()) shows(m);
    },
  });
};
/** Gorgak runs ahead on this way, from the point he has not passed yet, and waits where he loses sight of him. */
export const leads = (m: Run, way: { x: number; z: number }[]) => ahead(m, night(m).dog, way);
export const note = (m: Run, [t, d]: [Pair, Pair]) => m.g.ui.toast(t, d);
/** Something from the story to read while he plays on. Returns the seconds it stands there. `now`: what stands there goes. */
export const tells = (m: Run, [t, d]: [Pair, Pair], now = false) => {
  if (now) m.g.ui.sweep();
  m.g.ui.toast(t, d, true);
  return 0.6 + readTime(`${t[0]} ${d[0]}`);
};
export { soon };
/** A place on the ground. */
export const on = (m: Run, p: { x: number; z: number }, up = 0) => V(p.x, m.g.world.floorAt(p.x, p.z) + up, p.z);
/** Stands there, looking that way. */
export const at = (m: Run, p: { x: number; z: number; yaw?: number }) => m.put({ x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 });

/** One of them, with his rifle. */
export interface Guard {
  n: Person;
  gun: THREE.Group;
  aim: ReturnType<typeof aim0>;
  way: { x: number; z: number }[];
  i: number;
  t: number;
  busy: boolean;
  /** a scene: he takes aim at this */ mark?: V3 | null;
}
/** All that burns, runs, looks and shines tonight. Made anew when he comes back to a checkpoint. */
export class Night {
  fires: Fires;
  dog!: Gorgak;
  /** he has barked: the light and the men turned to him */ barked = false;
  eyes: Eyes;
  lights: Lights;
  glow: Glow;
  folk: Panic;
  guards: Guard[] = [];
  column: Vehicle[] = [];
  lamp: Light | null = null;
  busy = false;
  /** a scene that shows them: the light on the bridge burns and turns, and Gorgak may run */ live = false;
  private still = false;
  private boom = 6;
  private heat = 0;
  private told = false;
  /** what flashes up in the light of the fires, so that he finds it */ glints: { p: V3; on: () => boolean }[] = [];
  roofs: Flame[] = [];
  /** wounds stay tonight */ mend: Mend;
  constructor(public m: Run) {
    const g = m.g;
    void g.audio.prepare?.('guns');
    void g.audio.voices?.add('s01_night', voices(m));
    acts(m);
    m.after(() => void g.audio.voices?.add('s01_night', null), true);
    this.fires = new Fires(g);
    this.burn(FIRES);
    /* come back after the bazaar, the house there has gone up already */ if (m.step > bazaar(m)) this.burn(BLAZES);
    this.eyes = new Eyes(m, (p) => this.bright(p));
    this.lights = new Lights(m);
    this.lights.onFound = () => this.eyes.raise();
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.folk = new Panic(m);
    this.mend = new Mend(m);
    for (const p of CLOTH) this.mend.lay(p);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.fires.clear();
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
      g.sky.power = 1;
      g.ui.meter(null);
      for (const v of this.column) v.remove();
    });
  }
  /** How light it is there, 0..1: the night, the fires, the lamp that is on him, and the headlights of the column. */
  bright(p: V3) {
    let k = Math.min(1, DARK + burns(p, this.fires));
    if (this.lights.lit) return 1;
    for (const v of this.column) k = Math.max(k, shone(p, v.position, v.yaw, 0.45, 32));
    return k;
  }
  burn(l: typeof BLAZES) {
    const w = this.m.g.world;
    for (const f of l) this.fires.add({ ...f, y: f.roof ? w.heightAt(f.x, f.z) + f.roof : undefined });
  }
  /** Gorgak comes with him. A bark turns the light on the bridge, and every guard who hears it. */
  async wolf() {
    const P = this.m.g.player;
    this.dog = await joinWolf(
      this.m,
      { x: P.position.x - 1.5, z: P.position.z - 1, yaw: P.yaw },
      { away: 1e6, foes: () => this.guards.map((q) => q.n), onNoise: (p, r) => this.heard(p, r) },
    );
    /* no time to stroke him tonight */ this.m.g.interact.remove('gorgak');
  }
  private heard(p: V3, r: number) {
    if (this.lamp && !this.lamp.cut) {
      this.barked = true;
      this.lamp.turn(p, 18);
    }
    for (const q of this.guards)
      if (!q.n.down && flat(q.n.position, p) < Math.max(60, r)) {
        q.n.faceTo(p.clone());
        q.t = 18;
      }
  }
  /** Stops, looks there and growls. */
  growl(p: V3) {
    this.dog.look(p, 4);
    this.dog.act('growl');
  }
  /** The whole valley goes dark but for the fires. */
  dark(sound = false) {
    const g = this.m.g;
    g.sky.power = 0;
    if (sound) g.audio.play('power_off', { vol: 0.8 });
  }
  guard(id: string, i: number, way: { x: number; z: number; yaw?: number }[], eye: number) {
    const m = this.m,
      g = m.g,
      p = way[0],
      n = m.person(
        id,
        i % 2 ? 'looter_b' : 'looter_a',
        THEM.one,
        { x: p.x, z: p.z, y: g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 },
        { look: 50 + (i % 5), health: 70 },
      ) as unknown as Person,
      gun = rifle(true),
      aim = aim0();
    n.root.add(gun);
    g.engine.adopt(gun);
    n.act = (r: Rig) => {
      if (n.down) return letGo(r);
      hold(r, gun, aim);
    };
    const q: Guard = { n, gun, aim, way, i: 0, t: 2 + i, busy: false };
    this.guards.push(q);
    this.eyes.list.push({ at: () => (n.down || n.gone || n.hostile ? null : n.position), yaw: () => n.yaw, half: 0.62, far: eye });
    g.ui.mark({ id, pos: () => n.position, kind: 'enemy', facing: () => n.yaw, sight: eye * 0.37, near: 60 } as never);
    m.after(() => g.ui.unmark(id));
    return q;
  }
  /** Trucks with their lights on, one behind the other. `from`: how far the first has come. */
  roll(n: number, from = 0, speed = 8.5) {
    const g = this.m.g,
      line = via(g, COLUMN),
      step: { x: number; z: number; yaw: number }[] = [];
    let d = 0;
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x1, z1] = line[i],
        l = Math.hypot(x1 - x0, z1 - z0);
      while (d < l) {
        step.push({ x: x0 + ((x1 - x0) * d) / l, z: z0 + ((z1 - z0) * d) / l, yaw: Math.atan2(x1 - x0, z1 - z0) });
        d += 1;
      }
      d -= l;
    }
    for (let i = 0; i < n; i++) {
      const s = Math.max(2, from - i * 19),
        q = step[Math.min(step.length - 2, s)],
        v = this.m.car(
          'column' + i,
          i % 3 === 1 ? 'truck' : 'hilux',
          { x: q.x, z: q.z, y: g.world.heightAt(q.x, q.z), yaw: q.yaw },
          { color: PAINT, locked: true, health: 900 },
        );
      const ai: VehicleAi = {
        mode: 'path',
        points: step
          .slice(s + 6)
          .filter((_, k) => k % 9 === 0)
          .map((p) => [p.x, p.z]),
        speed,
      };
      this.orders.set(v, ai);
      v.setAi(ai);
      (v as unknown as { beam: boolean }).beam = true;
      this.column.push(v);
      this.eyes.list.push({ at: () => (v.driver === 'ai' ? v.position : null), yaw: () => v.yaw, half: 0.7, far: 45, up: 1.7 });
    }
  }
  private orders = new Map<Vehicle, VehicleAi>();
  /** They stop where they are, and go on later. */
  halt(l: Vehicle[]) {
    for (const v of l) v.setAi(null);
  }
  go(l: Vehicle[]) {
    for (const v of l) v.setAi(this.orders.get(v) ?? null);
  }
  /** Far guns and blasts: the war is somewhere else in the valley, but never silent. */
  private far(dt: number) {
    const g = this.m.g;
    if ((this.boom -= dt) > 0) return;
    this.boom = 1.6 + Math.random() * 5;
    const r = Math.random(),
      p = V(120 + Math.random() * 260, 20, -300 + Math.random() * 160);
    if (r < 0.2) {
      g.audio.play('blast_far', { pos: p });
      this.fires.burst(p, 12 + Math.random() * 8);
    } else {
      const n = 3 + Math.floor(Math.random() * 7),
        k = r < 0.6 ? 'gun_auto' : 'gun_machine';
      for (let i = 0; i < n; i++) soon(this.m, i * 0.105 + Math.random() * 0.02, () => g.audio.play(k, { pos: p }));
    }
  }
  /** The headlights of a truck of theirs: the game has one real pair, and that belongs to the car of the player. */
  private beams(l: Glow, v: Vehicle) {
    const c = this.m.g.camera.position,
      d = flat(v.position, c);
    if (d > 320 || v.position.y < -50) return;
    const y = v.yaw,
      s = Math.sin(y),
      q = Math.cos(y),
      k = Math.min(1, (320 - d) / 80),
      nose = v.kind === 'truck' ? 3.3 : 2.35,
      x = v.position.x + s * nose,
      z = v.position.z + q * nose;
    if (d < 150) l.field(x, z, y, 0.4, 24, TONES.beam, 0.3 * k, true);
    const ahead = (c.x - x) * s + (c.z - z) * q > 0;
    for (const w of [-0.72, 0.72]) {
      const p = V(x + q * w, v.position.y + 0.85, z - s * w);
      l.cone(p, y, 0.03, 13, 0.2, TONES.beam, 0.05 * k);
      if (ahead) {
        l.flash(p, 0.2, TONES.beam, 1.6 * k);
        l.flash(p, 0.8 + d * 0.008, TONES.beam, 0.13 * k);
      } else l.flash(V(p.x - s * nose * 2, p.y + 0.1, p.z - q * nose * 2), 0.16, TONES.found, 0.8 * k);
    }
  }
  update(dt: number) {
    if (!dt) return;
    const m = this.m,
      g = m.g,
      P = g.player,
      scene = this.busy || P.state === 'scripted';
    if (this.still !== (scene && !this.live)) this.dog?.freeze((this.still = !this.still));
    this.eyes.busy = scene;
    this.fires.update(dt);
    this.far(dt);
    if (!scene || this.live) this.lights.update(dt);
    this.eyes.update(dt);
    /* the music draws near with their trucks and their guards */ const close = [...this.column, ...this.guards.map((q) => q.n)].some(
      (q) => flat(q.position, P.position) < 25,
    );
    if (!scene && (close || this.eyes.ear > 0.06)) g.audio.danger?.(Math.max(0.1, this.eyes.ear));
    for (const q of this.guards) {
      q.aim.kick *= Math.exp(-8 * dt);
      const on = q.mark || (this.eyes.hot > 0 && !q.n.hostile) ? 1 : 0;
      q.aim.k += (on - q.aim.k) * (1 - Math.exp(-7 * dt));
      const u = q.mark;
      q.aim.pitch = u ? Math.atan2(u.y - q.n.position.y - 1.45, flat(u, q.n.position)) : 0;
      if (u) {
        q.n.faceTo(u);
        continue;
      }
      if (q.n.down || q.n.hostile || scene) continue;
      if (on) {
        q.n.faceTo(P.position.clone());
        continue;
      }
      if (q.busy || q.way.length < 2 || (q.t -= dt) > 0) continue;
      q.busy = true;
      q.i = (q.i + 1) % q.way.length;
      q.n.faceTo(null);
      const w = q.way[q.i];
      void q.n.walkTo(w.x, w.z, { stop: 0.6 }).then(() => {
        q.busy = false;
        q.t = 2 + Math.random() * 3;
      });
    }
    /* the fire hurts who stands in it */ const h = this.fires.heat(P.position);
    if (h > 0.05 && !scene && P.state === 'foot') {
      this.heat += dt * h;
      if (this.heat > 0.4) {
        this.heat = 0;
        P.damage(m.tries > 1 ? 4 : 7);
        if (!this.told) {
          this.told = true;
          note(m, NOTE.hot);
        }
      }
    } else this.heat = 0;
    for (const v of [...this.column])
      if (v.position.x > -10) {
        this.column.splice(this.column.indexOf(v), 1);
        m.cars.delete(v.id);
        v.remove();
      }
    const l = this.glow;
    l.begin();
    if (!scene || this.live) this.lights.draw(l);
    for (const v of this.column) this.beams(l, v);
    const t = m.cars.get('taken');
    if (t && (t as unknown as { beam: boolean }).beam) this.beams(l, t);
    for (const q of this.glints)
      if (q.on()) {
        const k = Math.max(0, Math.sin(g.time * 2.4)) ** 6;
        l.flash(q.p, 0.08 + 0.3 * k, TONES.lamp, 0.4 + 1.8 * k, 4);
      }
    this.eyes.draw(l);
    l.end();
  }
}
/** The test address only: N goes through the old view, the new one, and the new one with his eyes only while he aims. What he has in the gun stays. */
function switches(m: Run) {
  if (!next.test) return;
  m.each(() => {
    const I = m.g.input;
    if (!I.pressed('KeyN') || m.g.ui.blocking || m.g.player.vehicle) return;
    I.take('KeyN');
    const guns = combat(m.g).guns,
      out = !!guns.now,
      had = guns.own.map((w) => [w, w.rounds, w.spare] as const);
    next.version = VERSIONS[(VERSIONS.indexOf(next.version) + 1) % VERSIONS.length];
    m.g.emit('next:change', {});
    for (const [w, rounds, spare] of had) Object.assign(w, { rounds, spare });
    if (out && had[0]) guns.draw(had[0][0]);
    note(m, [
      { old: ['Old view'], new: ['New view'], aim: ['New view, his eyes only while he aims'] }[next.version] as unknown as Pair,
      [''] as unknown as Pair,
    ]);
  }, true);
}
/** Behind the black: nobody is shown before his body has been loaded. */
export const there = async (m: Run, ...l: Person[]) => {
  let t = 0;
  await m.until((dt) => (t += dt) > 8 || l.every((p) => !!p.rig));
};
export const night = (m: Run) => m.data.s01 as Night;
/** What tonight is about, over every goal. */
export const about = (m: Run, t: Pair | null) =>
  purpose(
    m,
    t,
    /* from the bazaar on the goal itself leads there: never two signs for one house */ t === PURPOSE.both && m.step < bazaar(m)
      ? { pos: on(m, DOOR, 2), label: LABEL.home }
      : undefined,
  );
const bazaar = (m: Run) => m.mission.steps.findIndex((s) => s.id === 'bazaar');
/** The night, if he has come in the middle of it. */
export async function begin(m: Run, dark = true) {
  if (!m.data.s01) {
    next.use(m.g, true);
    m.after(() => next.use(m.g, false));
    m.data.s01 = new Night(m);
    switches(m);
    await night(m).wolf();
    if (dark) night(m).dark();
    m.after(() => about(m, null));
    if (m.step) about(m, PURPOSE.both);
  }
  m.g.audio.music('tense');
  return night(m);
}
/** The view turns to a place by itself, unless he moves the mouse. */
export function show(m: Run, p: V3) {
  const g = m.g,
    P = g.player;
  const off = () => wrap(Math.atan2(p.x - P.position.x, p.z - P.position.z) - P.camera.yaw);
  /* he sees it already */ if (Math.abs(off()) < 0.5) return;
  let t = 0;
  m.each((dt) => {
    if (t > 1.6) return;
    /* beside it the direction says nothing: the view would swing along the wall */ if (Math.hypot(p.x - P.position.x, p.z - P.position.z) < 2) t = 9;
    t += dt;
    if (Math.abs(g.input.mouse.dx) + Math.abs(g.input.mouse.dy) > 2) t = 9;
    if (t < 9) P.camera.yaw += off() * (1 - Math.exp(-4 * dt));
  });
}
/** A cut to another place, a little later. */
export async function later(m: Run, f: () => void) {
  await m.guard(m.g.ui.fade(1, 0.7));
  f();
  await m.wait(0.5);
  void m.g.ui.fade(0, 0.8);
}
export const near = (m: Run, p: { x: number; z: number }, r: number) => flat(m.g.player.position, p) < r;

/** Their truck stands in the lane, its nose to the bazaar, its lights on the wall. */
export function truck(m: Run) {
  const v = m.cars.get('taken') ?? m.car('taken', 'hilux', { ...TRUCK, y: m.g.world.heightAt(TRUCK.x, TRUCK.z) }, { color: PAINT, locked: true, health: 900 });
  (v as unknown as { beam: boolean }).beam = true;
  return v;
}
