import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { CameraShot, Vehicle } from '../../../../core/types';
import { Fires, fireSamples, type Flame } from '../../../../world/fire';
import { phone, raise, spot, via } from '../../../kit';
import { mats, mesh } from '../../../life/things';
import type { Beat, Run } from '../../../run';
import { Glow, glowSample, TONES } from '../../glow';
import { aim0, hold, letGo, worn } from '../../hold';
import type { TaleMission } from '../../info';
import { joinWolf, wolfKit, type Gorgak } from '../../../team/wolf';
import { Lights, type Light } from '../../lights';
import { flat, V } from '../../noise';
import { Panic } from '../../pieces/panic';
import { rifle, samples } from '../../props';
import { COUNT, MATE, TAKEN, THEM, type Line } from '../../words';
import { Eyes } from './eyes';
import {
  AWAY,
  BANK,
  BARK,
  BLAST,
  COLUMN,
  CORNER,
  DETOUR,
  DOOR,
  DOWN,
  EDGE,
  FIRES,
  GAP,
  GATEWAY,
  HAJI,
  LAMP,
  LANE,
  MEN,
  NOOK,
  RIDGE,
  ROADSIDE,
  ROUNDS,
  SAT,
  SHORE,
  STREET,
  STREET2,
  TRUCK,
  UPHILL,
  WEST,
} from './place';
import { num, type Pair } from '../../../../core/read';
import type { Said } from '../../../run';
import { CALL, DEAD, END, FIRE, FLEE, GATE, GOAL, HINT, LABEL, LATER, MISSION, NOTE, RIVER, TAKE, TEACH, TIP, TRUCKS, WHO, WHY } from './words';
type V3 = THREE.Vector3;
const PAINT = 0x5d5646,
  SLUNG = worn('Spine2', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.5, 'ZXY')).setPosition(0.07, -0.08, -0.17));
const say = (l: Line, o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], secs: l[3], ...o });
/** Lines while he plays on. */
const chat = (m: Run, ...ls: Line[]) => {
  for (const l of ls) void m.g.ui.say(l[0], l[1], l[2], l[3]);
};
/** `way`: none on the ground, but where the road is the right way. */
const goal = (m: Run, [t, d, nudge]: readonly [Pair, Pair, Said?], way: false | undefined = false) => m.goal(t, d, { nudge, way });
const note = (m: Run, [t, d]: [Pair, Pair]) => m.g.ui.toast(t, d);
/** A little later, on the clock of the game. */
const soon = (m: Run, secs: number, f: () => void) => {
  let t = 0,
    d = false;
  m.each((dt) => {
    if (!d && (t += dt) >= secs) {
      d = true;
      f();
    }
  }, true);
};
/** A place on the ground. */
const on = (m: Run, p: { x: number; z: number }, up = 0) => V(p.x, m.g.world.floorAt(p.x, p.z) + up, p.z);
/** Stands there, looking that way. */
const at = (m: Run, p: { x: number; z: number; yaw?: number }) => m.put({ x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 });

/** One of them, with his rifle. */
interface Guard {
  n: Person;
  gun: THREE.Group;
  aim: ReturnType<typeof aim0>;
  way: { x: number; z: number }[];
  i: number;
  t: number;
  busy: boolean;
}
/** All that burns, runs, looks and shines tonight. Made anew when he comes back to a checkpoint. */
class Night {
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
  private hp = 100;
  private calm = 0;
  private boom = 6;
  private heat = 0;
  private told = false;
  roofs: Flame[] = [];
  constructor(public m: Run) {
    const g = m.g;
    void g.audio.prepare?.('guns');
    this.fires = new Fires(g);
    for (const f of FIRES) this.fires.add({ ...f, y: f.roof ? g.world.heightAt(f.x, f.z) + f.roof : undefined });
    this.eyes = new Eyes(m);
    this.lights = new Lights(m);
    this.lights.onFound = () => this.eyes.raise();
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.folk = new Panic(m);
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
  guard(id: string, i: number, way: { x: number; z: number; yaw?: number }[], eye = 17) {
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
    g.ui.mark({ id, pos: () => n.position, kind: 'enemy', facing: () => n.yaw, sight: eye, near: 60 } as never);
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
      v.setAi({
        mode: 'path',
        points: step
          .slice(s + 6)
          .filter((_, k) => k % 9 === 0)
          .map((p) => [p.x, p.z]),
        speed,
      });
      (v as unknown as { beam: boolean }).beam = true;
      this.column.push(v);
      this.eyes.list.push({ at: () => (v.driver === 'ai' ? v.position : null), yaw: () => v.yaw, half: 0.5, far: 34, up: 1.7 });
    }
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
    if (scene !== this.eyes.busy) this.dog?.freeze(scene);
    this.eyes.busy = scene;
    this.fires.update(dt);
    this.far(dt);
    if (!scene) this.lights.update(dt);
    this.eyes.update(dt);
    for (const q of this.guards) {
      q.aim.kick *= Math.exp(-8 * dt);
      const on = this.eyes.hot > 0 && !q.n.hostile ? 1 : 0;
      q.aim.k += (on - q.aim.k) * (1 - Math.exp(-7 * dt));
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
    if (P.health < this.hp - 0.5) this.calm = 0;
    else this.calm += dt;
    if (this.calm > 3 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(12 * dt);
    this.hp = P.health;
    for (const v of [...this.column])
      if (v.position.x > -10) {
        this.column.splice(this.column.indexOf(v), 1);
        m.cars.delete(v.id);
        v.remove();
      }
    const l = this.glow;
    l.begin();
    if (!scene) this.lights.draw(l);
    for (const v of this.column) this.beams(l, v);
    const t = m.cars.get('taken');
    if (t) this.beams(l, t);
    this.eyes.draw(l);
    l.end();
  }
}
/** Behind the black: nobody is shown before his body has been loaded. */
const there = async (m: Run, ...l: Person[]) => {
  let t = 0;
  await m.until((dt) => (t += dt) > 8 || l.every((p) => !!p.rig));
};
const night = (m: Run) => m.data.s01 as Night;
/** The night, if he has come in the middle of it. */
async function begin(m: Run, dark = true) {
  if (!m.data.s01) {
    m.data.s01 = new Night(m);
    await night(m).wolf();
    if (dark) night(m).dark();
  }
  m.g.audio.music('tense');
  return night(m);
}
/** A cut to another place, a little later. */
async function later(m: Run, f: () => void) {
  await m.guard(m.g.ui.fade(1, 0.7));
  f();
  await m.wait(0.5);
  void m.g.ui.fade(0, 0.8);
}
const near = (m: Run, p: { x: number; z: number }, r: number) => flat(m.g.player.position, p) < r;

/** The two men at the gate, hand to hand. When the guns of this story know a fight without shots, it is theirs to do. */
async function fight(m: Run, men: Guard[]) {
  const n = night(m),
    g = m.g,
    P = g.player;
  let open = false;
  const start = () => {
    if (open) return;
    open = true;
    n.eyes.hot = 0;
    g.audio.music('chase');
    g.ui.hush();
    chat(m, GATE.who);
    for (const q of men)
      if (!q.n.down) {
        q.n.act = null;
        letGo(q.n.rig);
        q.n.held = { o: q.gun, k: 'Spine2', off: SLUNG };
        q.n.faceTo(null);
        q.n.setHostile(true, { damage: 9, aggro: 60 });
      }
  };
  n.eyes.onFound = start;
  m.after(() => (n.eyes.onFound = () => {}), true);
  m.on('npc:hit', ({ npc }) => {
    if (men.some((q) => (q.n as unknown) === npc)) start();
  });
  men.forEach((q, i) => {
    const id = 'knock' + i,
      off = () => g.interact.remove(id);
    g.interact.add({
      id,
      pos: () => q.n.position,
      r: 1.8,
      label: LABEL.knock,
      priority: 6,
      enabled: () =>
        !q.n.down &&
        !q.n.hostile &&
        P.state === 'foot' &&
        Math.cos(q.n.yaw) * (P.position.z - q.n.position.z) + Math.sin(q.n.yaw) * (P.position.x - q.n.position.x) < 0.2,
      run: () => {
        void P.play('punch_r', { upper: true });
        g.audio.play('thud', { pos: q.n.position });
        q.n.struck(999, P.position, true);
      },
    });
    m.after(off, true);
  });
  let dog: Guard | null = null,
    t = 0;
  await m.until((dt) => {
    const up = men.filter((q) => !q.n.down);
    if (!up.length) return true;
    if (up.length < men.length) start();
    if (open) t += dt;
    if (open && !dog && t > (up.length > 1 ? 1.2 : 4.5)) {
      dog = up.length > 1 ? up.sort((a, b) => flat(b.n.position, P.position) - flat(a.n.position, P.position))[0] : up[0];
      const q = dog;
      void n.dog.seize(q.n).then(() => n.dog.heel());
      chat(m, GATE.dog);
    }
    return false;
  });
  n.dog.heel();
  await m.wait(0.8);
}

const NIGHT: TaleMission = {
  id: 's01_night',
  ...MISSION,
  why: WHY,
  at: 'home',
  hour: 0.35,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'bamyan',
  order: 1,
  needs: [],
  hint: HINT,
  heroes: ['jan'],
  brings: { wolf: 'away' },
  keys: [
    [['Shift'], 'Run', ['L3']],
    [['C'], 'Crouch', ['B']],
    [['E'], `Send ${'Gorgak'}, knock out from behind`, ['Y']],
    [['Left click'], 'Hit', ['X']],
    [['Q'], 'Guard', ['LB']],
  ],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [...samples(), glowSample(), ...(await fireSamples(g)), ...(await wolfKit(g))];
  },
  steps: [
    {
      id: 'wake',
      back: async (m) => {
        m.put('home');
        await begin(m, false);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = await begin(m, false),
          h = P.position.clone(),
          D = n.dog;
        D.place(h.x + 2.6, h.z + 1.6, 1.0);
        D.body.rest = 'stand';
        n.busy = true;
        const far = V(-60, 30, -190),
          e = (x: number, z: number, up: number): [number, number, number] => [h.x + x, g.world.heightAt(h.x + x, h.z + z) + up, h.z + z];
        await m.scene([
          {
            secs: 2.1,
            cam: { from: e(5.3, 1.05, 1.2), to: e(5.1, 1.1, 1.2), look: e(2.6, 2.3, 0.8), fov: 36, dur: 2.4, ease: 'linear' },
            do: () => n.growl(on(m, { x: -100, z: -160 }, 2)),
          },
          /* over the wall: the whole valley, and the first big blast in it */
          {
            secs: 3,
            cam: { from: e(-9, -5, 6.2), to: e(-8, -4.4, 6.6), look: [far.x, h.y + 6, far.z], fov: 40, dur: 3.4, ease: 'linear' },
            do: () =>
              soon(m, 0.5, () => {
                n.fires.burst(far, 60);
                P.camera.shake(0.2, 0.9);
                g.audio.play('blast_far', { pos: V(h.x + 60, h.y + 5, h.z + 40) });
                soon(m, 0.5, () => D.act('bark'));
              }),
          },
        ]);
        n.busy = false;
        D.heel();
        g.audio.music('tense');
        goal(m, GOAL.yard);
        m.mark('goal', on(m, GATEWAY), 'objective', LABEL.yard, true);
        m.teach('walk', TEACH.walk, { done: () => flat(P.position, h) > 2.5 });
        m.teach('run', TEACH.run, { when: () => way > 0, done: () => flat(P.velocity, V()) > 4 });
        n.roll(6, 60, 9);
        const call = raise(P, phone(), true);
        g.audio.play('line_ring', { vol: 0.6 });
        call.up(1e9, true);
        m.after(() => call.end());
        let said = false,
          way = 0;
        const speak = (l: Line) => g.ui.say(l[0], l[1], l[2], l[3]);
        void (async () => {
          for (const l of CALL) await speak(l);
          if (m.over) return;
          n.dark(true);
          call.down();
          for (const l of [DEAD, ...WHO]) await speak(l);
          said = true;
        })();
        m.each(() => {
          if (way === 0 && near(m, GATEWAY, 2.6)) {
            way = 1;
            goal(m, GOAL.run);
            m.mark('goal', on(m, CORNER), 'objective', LABEL.bridge, true);
            n.folk.start(UPHILL);
          }
          if (way === 1 && near(m, CORNER, 5)) {
            way = 2;
            m.mark('goal', on(m, EDGE), 'objective', LABEL.bridge, true);
          }
          if (way === 2 && near(m, EDGE, 7)) {
            way = 3;
            m.mark('goal', on(m, RIDGE), 'objective', LABEL.bridge, true);
          }
        });
        await m.until(() => near(m, RIDGE, 7));
        await m.until(() => said);
        chat(m, FLEE.caves, FLEE.friend);
        await m.wait(3.4);
      },
    },
    {
      id: 'road',
      back: async (m) => {
        at(m, WEST);
        await begin(m);
      },
      enter: async (m) => {
        const n = await begin(m),
          g = m.g,
          D = n.dog;
        if (!near(m, WEST, 20))
          await later(m, () => {
            n.folk.clear();
            at(m, WEST);
            D.place(WEST.x - 2, WEST.z - 1, WEST.yaw);
          });
        n.column.splice(0).forEach((v) => {
          m.cars.delete(v.id);
          v.remove();
        });
        n.eyes.list = [];
        goal(m, GOAL.corner);
        m.mark('goal', on(m, NOOK), 'objective', LABEL.bridge, true);
        await m.until(() => near(m, NOOK, 4.5));
        n.roll(5, 398, 8.5);
        goal(m, GOAL.trucks);
        m.tip = TIP.trucks;
        m.teach('crouch', TEACH.down, { done: () => m.g.player.crouching });
        n.growl(on(m, { x: -306, z: -200 }));
        chat(m, TRUCKS.growl);
        m.mark('goal', on(m, NOOK), 'objective', LABEL.corner);
        let t = 0,
          told = false;
        await m.until((dt) => {
          t += dt;
          if (!told && t > 5) {
            told = true;
            chat(m, TRUCKS.many);
          }
          return t > 34 || (t > 6 && n.column.every((v) => v.position.z > NOOK.z + 16));
        });
        goal(m, GOAL.road);
        chat(m, TRUCKS.now);
        for (const q of DETOUR) {
          m.mark('goal', on(m, q), 'objective', LABEL.bridge, true);
          await m.until(() => near(m, q, 5) || near(m, BANK, 5));
          if (q === DETOUR[0]) goal(m, GOAL.round);
        }
        m.mark('goal', on(m, BANK), 'objective', LABEL.bridge, true);
        await m.until(() => near(m, BANK, 5));
      },
    },
    {
      id: 'river',
      back: async (m) => {
        at(m, BANK);
        (await begin(m)).dog.place(BANK.x - 1.5, BANK.z - 1);
      },
      enter: async (m) => {
        const n = await begin(m),
          g = m.g,
          D = n.dog;
        n.lamp = n.lights.add(LAMP);
        ROUNDS.forEach((r, i) =>
          n.guard(
            'bridge' + i,
            i,
            r.map(([x, z]) => ({ x, z })),
            15,
          ),
        );
        goal(m, GOAL.send);
        m.tip = TIP.river;
        m.mark('goal', on(m, SHORE), 'objective', LABEL.far, true);
        chat(m, RIVER.bridge);
        let sent = false;
        g.interact.add({
          id: 'send',
          pos: () => g.player.position,
          r: 4,
          label: LABEL.send,
          priority: 1,
          enabled: () => !sent && near(m, BANK, 16) && g.player.state === 'foot',
          run: () => {
            sent = true;
            chat(m, RIVER.go);
            goal(m, GOAL.wait);
            void (async () => {
              for (let i = 0; i < 3 && !n.barked && !m.over; i++) {
                if (i) D.place(...BARK, 0);
                /* something stood in his way */ await D.lure(...BARK);
              }
              if (n.lamp) D.heel();
            })();
          },
        });
        m.after(() => g.interact.remove('send'), true);
        n.barked = false;
        let told = false;
        await m.until(() => {
          if (n.barked && !told) {
            told = true;
            chat(m, RIVER.dog);
            goal(m, GOAL.river);
          }
          return near(m, SHORE, 5);
        });
        D.heel();
        if (flat(D.position, g.player.position) > 18) D.place(g.player.position.x - 2, g.player.position.z + 1);
        if (sent) chat(m, RIVER.brave);
        n.eyes.busy = false;
      },
    },
    {
      id: 'bazaar',
      back: async (m) => {
        at(m, { ...SHORE, yaw: 1.7 });
        (await begin(m)).dog.place(SHORE.x - 1.5, SHORE.z);
      },
      enter: async (m) => {
        const n = await begin(m),
          g = m.g,
          P = g.player;
        for (const q of n.guards.splice(0)) {
          q.n.remove();
          m.people.delete(q.n.id);
          g.ui.unmark(q.n.id);
        }
        n.eyes.list = [];
        n.lamp?.silence();
        goal(m, GOAL.bazaar, undefined);
        m.tip = TIP.fire;
        let to: { x: number; z: number } = GAP;
        m.mark('goal', () => on(m, to), 'objective', LABEL.way, true);
        const { h, wood } = pinned(m);
        let a = 0,
          up = false;
        m.each(() => {
          const p = P.position;
          if (a === 0 && near(m, GAP, 3)) {
            a = 1;
            to = HAJI;
            n.folk.start(STREET);
            chat(m, FIRE.water);
          }
          if (a === 1 && near(m, HAJI, 42)) {
            a = 2;
            chat(m, FIRE.help);
          }
          if (a < 1 && p.x > ROADSIDE.x + 6) {
            a = 1;
            to = HAJI;
            n.folk.start(STREET);
          }
        });
        await m.until(() => near(m, HAJI, 12));
        blast(m);
        await m.wait(0.7);
        goal(m, GOAL.beam);
        m.mark('goal', on(m, HAJI), 'objective', LABEL.haji);
        g.interact.add({
          id: 'beam',
          pos: () => h.position,
          r: 2.6,
          label: LABEL.lift,
          priority: 5,
          enabled: () => !up && P.state === 'foot',
          run: () => {
            up = true;
          },
        });
        m.after(() => g.interact.remove('beam'), true);
        await m.until(() => up);
        await lift(m, h, wood);
        n.folk.start(STREET2);
        goal(m, GOAL.lane, undefined);
        to = LANE;
        m.mark('goal', () => on(m, to), 'objective', LABEL.way, true);
        await m.until(() => near(m, LANE, 5));
      },
    },
    {
      id: 'gate',
      back: async (m) => {
        at(m, LANE);
        (await begin(m)).dog.place(LANE.x - 1.5, LANE.z - 1);
      },
      enter: async (m) => {
        const n = await begin(m),
          g = m.g;
        n.folk.clear();
        n.eyes.list = [];
        const men = MEN.map((q, i) => n.guard('gate' + i, i, [q], m.tries > 1 ? 7 : 11));
        truck(m);
        goal(m, GOAL.gate);
        m.tip = TIP.gate;
        m.teach('behind', TEACH.behind, { when: () => !n.guards.some((q) => q.n.hostile), done: () => g.player.crouching && near(m, MEN[0], 5) });
        m.teach('hit', TEACH.hit, { when: () => n.guards.some((q) => q.n.hostile && !q.n.down) });
        m.mark('goal', on(m, DOOR), 'objective', LABEL.home, true);
        g.audio.music('tense');
        let a = 0;
        m.each(() => {
          if (a === 0 && near(m, DOOR, 32)) {
            a = 1;
            chat(m, GATE.order, GATE.tired);
          }
        });
        await fight(m, men);
      },
    },
    {
      id: 'taken',
      back: async (m) => {
        at(m, { ...DOWN, yaw: 3.6 });
        await begin(m);
      },
      enter: (m) => taken(m),
    },
  ],
};
/** Their truck stands in the lane, its nose to the bazaar, its lights on the wall. */
function truck(m: Run) {
  const v = m.cars.get('taken') ?? m.car('taken', 'hilux', { ...TRUCK, y: m.g.world.heightAt(TRUCK.x, TRUCK.z) }, { color: PAINT, locked: true, health: 900 });
  (v as unknown as { beam: boolean }).beam = true;
  return v;
}
/** An old man under a beam of his own roof. */
function pinned(m: Run) {
  const g = m.g,
    h = m.person('haji', 'elder_man', FIRE.help[0], { ...HAJI, y: g.world.floorAt(HAJI.x, HAJI.z) }, { look: 4 }) as unknown as Person;
  void h.play('sit_ground', { loop: true });
  const wood = mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 10).rotateZ(Math.PI / 2), mats().wood);
  wood.position.copy(on(m, { x: HAJI.x + Math.sin(HAJI.yaw) * 0.55, z: HAJI.z + Math.cos(HAJI.yaw) * 0.55 }, 0.24));
  wood.rotation.set(0, HAJI.yaw + 0.2, 0.06);
  g.scene.add(wood);
  g.engine.adopt(wood);
  m.after(() => wood.removeFromParent());
  return { h, wood };
}
/** The next house goes up while he is on his way to him. */
function blast(m: Run) {
  const n = night(m),
    g = m.g,
    p = on(m, BLAST, 1.6);
  n.fires.burst(p, 7);
  g.audio.play('blast', { pos: p });
  g.audio.play('glass_break', { pos: p });
  g.player.camera.shake(0.7, 0.9);
  n.fires.add(BLAST);
  n.fires.add({ ...BLAST, x: BLAST.x - 1.6, z: BLAST.z - 2.8, y: g.world.heightAt(BLAST.x, BLAST.z) + 3.5, size: 3.8, smoke: 1.4 });
}
async function lift(m: Run, h: Person, wood: THREE.Object3D) {
  const g = m.g,
    P = g.player,
    n = night(m);
  P.crouching = false;
  n.busy = true;
  P.setControl(false);
  g.ui.unmark('goal');
  const y0 = wood.position.y,
    a = Math.atan2(h.position.x - P.position.x, h.position.z - P.position.z);
  P.teleport(P.position.x, P.position.z, a, P.position.y);
  void P.play('work_dig', { speed: 0.8 });
  g.audio.play('load_up', { pos: wood.position });
  let t = 0;
  try {
    await m.until((dt) => {
      t += dt;
      const k = Math.min(1, t / 1.3);
      wood.position.y = y0 + Math.sin(k * 1.57) * 0.75;
      wood.rotation.z = 0.06 + k * 0.28;
      return t > 1.5;
    });
  } finally {
    P.setControl(true);
  }
  void P.play(null);
  void h.play('getup');
  g.audio.play('load_down', { pos: wood.position });
  await m.until((dt) => {
    wood.position.y = Math.max(y0 - 0.12, wood.position.y - dt * 3.2);
    wood.rotation.z *= 0.9;
    return wood.position.y <= y0 - 0.11;
  });
  h.faceTo(P.position);
  const eye = () => m.shot(() => h.position, Math.atan2(P.position.x - h.position.x, P.position.z - h.position.z), { az: -1.05, d: 2.3, h: 1.6, fov: 40 });
  await m.scene([
    say(FIRE.up, { cam: eye }),
    say(FIRE.list),
    say(FIRE.thanks, { cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2.1, h: 1.6, fov: 38 }) }),
    say(FIRE.run, { cam: eye }),
  ]);
  n.busy = false;
  h.faceTo(null);
  void h.walkTo(-150, -130, { run: true, stop: 2 }).then(() => void h.walkTo(-210, -88, { run: true }));
}
/** He came in time for the two at the gate, and too late for the others. Nothing here can be won, so nothing here is asked of the player. */
async function taken(m: Run) {
  const g = m.g,
    P = g.player,
    n = night(m),
    v = truck(m),
    D = n.dog;
  g.ui.unmark('goal');
  m.goal(null);
  n.busy = true;
  await m.guard(g.ui.fade(1, 0.35));
  g.audio.music('tense');
  for (const q of n.guards.splice(0)) {
    q.n.remove();
    m.people.delete(q.n.id);
    g.ui.unmark(q.n.id);
  }
  n.eyes.list = [];
  const back = V(TRUCK.x - Math.sin(TRUCK.yaw) * 3.4, 0, TRUCK.z - Math.cos(TRUCK.yaw) * 3.4),
    d = DOOR,
    me = DOWN;
  at(m, { ...me, yaw: Math.atan2(back.x - me.x, back.z - me.z) });
  P.setControl(false);
  /* places as he sees them: so far towards what happens, so far to the side; and the same from the door */
  const ux = (d.x + back.x) / 2 - me.x,
    uz = (d.z + back.z) / 2 - me.z,
    ul = Math.hypot(ux, uz),
    by = (f: number, s: number) => ({ x: me.x + (ux * f + uz * s) / ul, z: me.z + (uz * f - ux * s) / ul }),
    out = (f: number, s: number) => ({ x: d.x + Math.sin(d.yaw) * f + Math.cos(d.yaw) * s, z: d.z + Math.cos(d.yaw) * f - Math.sin(d.yaw) * s }),
    eye = (f: number, s: number, up: number): [number, number, number] => {
      const q = by(f, s);
      return [q.x, P.position.y + up, q.z];
    };
  const dog = by(0.3, 1.5);
  D.place(dog.x, dog.z, Math.atan2(ux, uz));
  const man = (id: string, i: number, q: { x: number; z: number }, yaw: number) => n.guard(id, i, [{ ...q, yaw }], 1).n,
    o = out(0.4, 0),
    en = m.person('enayat', 'man_b', TAKEN.name, { ...o, y: g.world.floorAt(o.x, o.z), yaw: d.yaw }, { look: 61 }) as unknown as Person,
    a = man('take0', 2, out(0.9, -1), d.yaw),
    b = man('take1', 3, out(0.3, 0.95), d.yaw),
    c = man('take2', 4, by(-2, -1.2), Math.atan2(ux, uz));
  const go = (q: Person, s: number) => void q.walkTo(back.x + Math.cos(TRUCK.yaw) * s, back.z - Math.sin(TRUCK.yaw) * s, { stop: 0.5 });
  const E = () => en.position,
    bed = V();
  await m.wait(0.3);
  await there(m, en, a, b, c);
  void g.ui.fade(0, 0.4);
  const wide = (): CameraShot => ({
      from: eye(-1.9, -0.75, 1.75),
      to: eye(-1.6, -0.7, 1.7),
      look: [(d.x + back.x) / 2, P.position.y + 1.1, (d.z + back.z) / 2],
      fov: 46,
      dur: 6,
      ease: 'linear',
    }),
    low = (): CameraShot => ({
      from: eye(0.6, -0.7, 0.4),
      to: eye(0.7, -0.65, 0.42),
      look: [back.x, P.position.y + 1.5, back.z],
      fov: 40,
      dur: 8,
      ease: 'linear',
    });
  await m.scene([
    say(TAKE.hands, {
      cam: wide,
      do: () => {
        go(en, 0);
        go(a, -0.8);
        go(b, 0.8);
      },
    }),
    say(TAKE.spelled, { cam: () => m.shot(E, en.yaw, { az: 0.4, d: 2.4, h: 1.6, fov: 38 }) }),
    say(TAKE.jan, {
      cam: wide,
      do: () => {
        void P.play('scared_run', { speed: 0.6 });
        const q = by(-0.4, -0.4);
        void c.walkTo(q.x, q.z, { run: true, stop: 0.6 });
      },
    }),
    {
      secs: 1.5,
      cam: () => m.shot(() => P.position, P.yaw, { az: 0.7, d: 3.1, h: 1.3, look: 1, fov: 42 }),
      do: () => {
        soon(m, 0.7, () => {
          void en.play('sit_ground', { loop: true });
          en.aboard = (p) => {
            bed.set(0, 0.95, -1.5).applyQuaternion(v.root.quaternion);
            p.copy(v.position).add(bed);
            return v.yaw + Math.PI;
          };
        });
        void c.play('punch_r');
        soon(m, 0.26, () => {
          g.audio.play('hit_hard', { pos: P.position });
          void P.play('knockdown');
          P.camera.shake(0.6, 0.4);
        });
      },
    },
    say(TAKE.stay, { cam: low, do: () => a.faceTo(P.position) }),
    {
      secs: 2.6,
      cam: low,
      do: () => {
        for (const q of [a, b, c]) {
          q.remove();
          m.people.delete(q.id);
          g.ui.unmark(q.id);
        }
        v.setAi({ mode: 'path', points: AWAY, speed: 9 });
        g.audio.play('van_close', { pos: v.position });
        D.freeze(false);
        D.act('growl');
        void D.goTo(...AWAY[2], { run: true });
      },
    },
    say(TAKE.wolf, {
      cam: () => m.shot(() => D.position, 0.6, { az: 0.9, d: 4.2, h: 0.9, look: 0.5, fov: 40 }),
      do: () => {
        const p = v.position.clone().setY(v.position.y + 1.6);
        for (let i = 0; i < 4; i++) soon(m, i * 0.11, () => g.audio.play('gun_auto', { pos: p }));
        soon(m, 0.42, () => D.hurt(p));
      },
    }),
    { secs: 2.2, cam: low },
  ]);
  await m.guard(g.ui.fade(1, 0.9));
  en.aboard = null;
  en.remove();
  m.people.delete('enayat');
  m.cars.delete('taken');
  v.remove();
  void P.play(null);
  /* beside the fire, so that one sees their faces */ const lx = SAT.x + 1.1,
    lz = SAT.z + 0.9,
    l = m.person(
      'mate',
      MATE.model,
      MATE.name,
      { x: lx, z: lz, y: g.world.floorAt(lx, lz), yaw: Math.atan2(SAT.x - lx, SAT.z - lz) },
      { look: MATE.look },
    ) as unknown as Person;
  P.teleport(SAT.x, SAT.z, Math.atan2(lx - SAT.x, lz - SAT.z), g.world.floorAt(SAT.x, SAT.z));
  void P.play('sit_ground', { loop: true });
  void l.play('sit_ground', { loop: true });
  m.after(() => void P.play(null));
  D.remove();
  await m.wait(0.6);
  await there(m, l);
  void g.ui.fade(0, 1);
  const both = () => m.shot(() => P.position, P.yaw, { az: 1.35, d: 3.2, h: 1.25, look: 0.75, fov: 40, side: -0.65 });
  await m.scene([
    say(TAKE.sorry, { cam: both }),
    say(TAKE.why, { cam: () => m.shot(() => l.position, l.yaw, { az: -0.7, d: 2.1, h: 1.15, look: 0.85, fov: 38 }) }),
    say(TAKE.gone, { cam: both }),
    say(TAKE.glasses, { cam: () => m.shot(() => l.position, l.yaw, { az: -0.55, d: 1.9, h: 1.1, look: 0.85, fov: 36 }) }),
    say(TAKE.back, { cam: () => m.shot(() => P.position, P.yaw, { az: 0.9, d: 1.9, h: 1.1, look: 0.85, fov: 36 }) }),
    say(END, {
      cam: {
        from: [-90, g.world.heightAt(-90, -120) + 34, -110],
        to: [-88, g.world.heightAt(-90, -120) + 38, -108],
        look: [-90, 14, -175],
        fov: 46,
        dur: 6,
        ease: 'linear',
      },
    }),
    say(LATER),
  ]);
  m.facts = [[COUNT.seen, num(n.eyes.found)]];
}
export default NIGHT;
