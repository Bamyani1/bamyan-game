import * as THREE from 'three';
import { reach } from '../../../../actors/grasp';
import { put } from '../../../../actors/people';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { CameraShot, LoopHandle } from '../../../../core/types';
import { crowd, pace } from '../../../../world/animals/crowd';
import { Fires } from '../../../../world/fire';
import { canvasTex, item, lathe, mats, mesh, once, rod, std } from '../../../life/things';
import type { Run, Step } from '../../../run';
import { flat, V, wrap } from '../../noise';
import { both, face } from '../01_night/shots';
import { arrive, day, drawn, lay, near, on } from './common';
import { Flock } from './flock';
import { hill } from './hill';
import { START } from './place';
import { beat, say, tell, type Id } from './say';
import { LOST, WEST } from './track_words';
import { work } from './work';
/** The shepherd in the fog, the print beside his fire, his last loaf, and three lanterns that come up out of the valley. */
/** beyond the print, where Arman sees his face as he comes */ const OLD = { x: -2705.4, z: -161.9, yaw: 1.15 },
  FIRE = { x: -2695.2, z: -157.2 },
  RADIO = { x: -2696.9, z: -154.9, yaw: 0.5 },
  RUG = { x: -2696, z: -154.2, yaw: 0.35 },
  LOAF = { x: -2697.4, z: -157.3, yaw: 0.8 },
  DOG = { x: -2695.4, z: -161.2, yaw: 1.7 },
  FEW = { x: -2707.5, z: -152.5 },
  /** between dog and fire, in nobody's way: there he looks down at the lanterns */ LOOKS = { x: -2693.2, z: -160 },
  /** where he meets them */ MEETS = { x: -2691.9, z: -161.6 },
  /** the three come out of the valley far apart, each on his way up */ COME = [
    [
      { x: -2648, z: -170 },
      { x: -2672, z: -167.5, how: 'up', wait: 1.6 },
      { x: -2682, z: -164.6 },
      { x: -2690.1, z: -162 },
    ],
    [
      { x: -2653, z: -152 },
      { x: -2679, z: -150.5, how: 'up', wait: 1.4 },
      { x: -2687.5, z: -157.6 },
    ],
    [
      { x: -2650, z: -134 },
      { x: -2669, z: -139, how: 'up', wait: 2.2 },
      { x: -2688, z: -145 },
    ],
  ] as const,
  /** past the dog, with all three of them in one picture */ VIEW = { from: { x: -2703.2, z: -161.5 }, look: { x: -2665, z: -156 } },
  /** so far their lights are seen from up here, in lengths of sight */ LIGHTS = 10,
  /** so near, and they see a fire or hear a radio, metres */ TELLS = 15;
/** Coarse cloth in squares, for the blanket and round the bread. */
const plaid = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 1,
      side: THREE.DoubleSide,
      map: canvasTex(128, 128, (x) => {
        x.fillStyle = '#8a7a63';
        x.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 4; i++)
          for (const [c, o, w] of [
            ['rgba(92,38,32,.6)', 4, 12],
            ['rgba(40,44,58,.45)', 20, 5],
          ] as const) {
            x.fillStyle = c;
            x.fillRect(i * 32 + o, 0, w, 128);
            x.fillRect(0, i * 32 + o, 128, w);
          }
        for (let i = 0; i < 128; i += 2) {
          x.fillStyle = i % 4 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)';
          x.fillRect(i, 0, 1, 128);
          x.fillRect(0, i, 128, 1);
        }
      }),
    }),
);
/** A blanket thrown down; `h`: how high it stands over what lies under it. */
function rug(h: number, w = 1.5, l = 1.1) {
  const g = new THREE.PlaneGeometry(w, l, 34, 26).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      f = Math.sin(x * 9 + z * 4) * Math.sin(z * 11 - x * 3);
    p.setXYZ(i, x * (1 + 0.05 * Math.sin(z * 7)), 0.028 + 0.022 * f + h * Math.exp(-(x * x + z * z) * 26), z * (1 + 0.06 * Math.sin(x * 6)));
  }
  g.computeVertexNormals();
  return mesh(g, plaid());
}
/** The last loaf in a cloth, its end looks out. */
export function wrapped() {
  const o = new THREE.Group(),
    g = new THREE.SphereGeometry(0.13, 26, 18),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      f = 1 + 0.05 * Math.sin(x * 46 + z * 30) + 0.04 * Math.sin(z * 61 - y * 25);
    p.setXYZ(i, x * f * 0.92, y * 0.42 * f + 0.02 * Math.max(0, 1 - (x * x + z * z) * 260), z * f * 1.3);
  }
  g.computeVertexNormals();
  mesh(g, plaid(), 0, 0.05, 0, o);
  const l = item('naan');
  l.scale.set(0.75, 1, 0.55);
  l.position.set(0.01, 0.045, 0.1);
  o.add(l);
  for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.022, 0.09, 7).rotateZ(s * 1.05).translate(s * 0.045, 0.115, 0), plaid(), 0, 0, 0, o);
  return o;
}
const pot = once(() =>
    lathe([
      [0.001, 0],
      [0.07, 0],
      [0.092, 0.05],
      [0.08, 0.12],
      [0.04, 0.15],
      [0.036, 0.162],
      [0.012, 0.168],
      [0.001, 0.182],
    ]),
  ),
  soot = once(() => std(0x33302c, 0.7, { metalness: 0.4 }));
function kettle() {
  const o = new THREE.Group();
  mesh(pot(), soot(), 0, 0, 0, o);
  mesh(new THREE.CylinderGeometry(0.008, 0.017, 0.13, 8).rotateX(0.85).translate(0, 0.1, 0.12), soot(), 0, 0, 0, o);
  mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 20, Math.PI).translate(0, 0.15, 0).rotateY(Math.PI / 2), soot(), 0, 0, 0, o);
  return o;
}
/** An old set with a handle and a round loudspeaker. */
function set() {
  const o = new THREE.Group(),
    M = mats();
  mesh(new THREE.BoxGeometry(0.27, 0.16, 0.07), std(0x7a3a26, 0.6), 0, 0.08, 0, o);
  mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.008, 24).rotateX(Math.PI / 2), M.dark, -0.06, 0.08, 0.037, o);
  mesh(new THREE.BoxGeometry(0.1, 0.035, 0.006), std(0xe8dcb8, 0.5), 0.07, 0.115, 0.036, o);
  for (const x of [0.045, 0.095]) mesh(rod(0.013, 0.014, 12).rotateX(Math.PI / 2), M.steel, x, 0.055, 0.04, o);
  mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 18, Math.PI).scale(1, 0.4, 1), M.steel, 0, 0.16, 0, o);
  mesh(rod(0.002, 0.34, 5).rotateZ(-0.7), M.steel, 0.2, 0.28, 0, o);
  return o;
}
class Camp {
  old: Person;
  few: Flock;
  fires: Fires;
  flame;
  radio = set();
  loaf = wrapped();
  tea = kettle();
  rug = rug(0);
  over = rug(0.13);
  barks = true;
  private song: LoopHandle | null = null;
  constructor(private m: Run) {
    const g = m.g,
      stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), std(0x6c655b, 0.95), 9),
      q = new THREE.Object3D();
    this.old = put(m, 'oldherder', { ...on(m, OLD), yaw: OLD.yaw }, { id: 'herder' }) as unknown as Person;
    this.few = new Flock(m, FEW, 7);
    this.few.shy = false;
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698,
        x = FIRE.x + Math.cos(a) * 0.36,
        z = FIRE.z + Math.sin(a) * 0.36;
      q.position.set(x, g.world.heightAt(x, z) + 0.03, z);
      q.rotation.set(i, i * 2, i * 3);
      q.scale.set(1, 0.75, 0.9 + (i % 3) * 0.2);
      q.updateMatrix();
      stones.setMatrixAt(i, q.matrix);
    }
    stones.castShadow = stones.receiveShadow = true;
    stones.frustumCulled = false;
    g.scene.add(stones);
    const wood = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const s = mesh(rod(0.022, 0.5, 7), std(0x2a211a, 1), 0, 0, 0, wood);
      s.rotation.set(1.25, 0, 0);
      const h = new THREE.Group();
      h.rotation.y = i * 1.05;
      s.position.set(0, 0.09, 0.13);
      h.add(s);
      wood.add(h);
    }
    lay(m, wood, FIRE);
    lay(m, this.tea, { x: FIRE.x + 0.62, z: FIRE.z - 0.3, yaw: 2.2 });
    lay(m, this.radio, RADIO);
    lay(m, this.rug, RUG);
    lay(m, this.over, RADIO).visible = false;
    lay(m, this.loaf, LOAF);
    this.fires = new Fires(g, 'stove');
    this.flame = this.fires.add({ x: FIRE.x, z: FIRE.z, size: 0.62, smoke: 0.5 });
    const beam = g.heritage.lantern(true),
      dog = crowd(g).add('dog');
    dog.x = DOG.x;
    dog.z = DOG.z;
    dog.y = g.world.heightAt(DOG.x, DOG.z);
    dog.yaw = DOG.yaw;
    let bark = 1.2;
    m.each((dt) => {
      this.fires.update(dt);
      /* near the men the one real light goes with their lantern, otherwise with the fire */ if (beam && this.flame.k > beam.k) {
        beam.pos.set(FIRE.x, on(m, FIRE).y + 0.45, FIRE.z);
        beam.k = this.flame.k * (0.85 + 0.15 * Math.sin(g.time * 13));
      }
      dog.yaw += wrap((this.barks ? DOG.yaw : 1.45) - dog.yaw) * (1 - Math.exp(-3 * dt));
      pace(dog, crowd(g).info('dog'), 0, 'alert');
      if (this.barks && (bark -= dt) < 0) {
        bark = 1.1 + Math.random() * 1.5;
        g.audio.play('dog', { pos: V(dog.x, dog.y + 0.5, dog.z), vol: 0.75, rate: 0.93 + Math.random() * 0.08 });
      }
    }, true);
    this.song = g.audio.loop('dambura', { pos: on(m, RADIO, 0.1), vol: 0.4, ref: 2.5 });
    m.after(() => {
      this.song?.stop(0.1);
      this.fires.clear();
      this.fires.root.removeFromParent();
      stones.removeFromParent();
      crowd(g).drop(dog);
      g.heritage.lantern(false);
    });
  }
  /** The tea goes over the fire. */
  put(k: number) {
    this.flame.k = Math.max(0, 1 - k * 1.25);
  }
  hide() {
    this.song?.stop(0.25);
    this.song = null;
    this.rug.visible = false;
    this.over.visible = true;
    this.m.g.audio.play('radio_off', { vol: 0.5 });
    this.m.g.audio.play('cloth_big', { pos: this.radio.position, vol: 0.9 });
  }
  get burns() {
    return this.flame.k > 0.05;
  }
  get plays() {
    return !!this.song;
  }
}
const camp = (m: Run) => (m.data.camp ??= new Camp(m)) as Camp;
/** He has it in his right hand from now on. */
function inHand(who: Person, o: THREE.Object3D) {
  o.removeFromParent();
  who.root.add(o);
  who.held = { o, k: 'R_Hand', off: new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-0.09, -0.09, 0.02) } as never;
}
/** On one knee over the print, his hand in it, and the old man stands over him: here one sees what they talk about, and that there is blood. */
async function foot(m: Run, old: Person, rest: readonly Id[]) {
  const P = m.g.player as unknown as Hero,
    H = hill(m),
    mark = H.sign(0),
    up = H.sign(1),
    yaw = Math.atan2(up.x - mark.x, up.z - mark.z),
    PICTURES: Partial<Record<Id, () => CameraShot>> = {
      'm3-03': () => both(m, P, old, { d: 1 + 0.8 * flat(P.position, old.position), h: 0, look: -0.12, fov: 46 }),
      'm3-04': () => face(m, P, { d: 1.5, fov: 36 }),
      'm3-05': () => face(m, old, { d: 1.5, h: -0.35 }),
    },
    p = V();
  let lift = 0;
  const L = P.lay((r) => {
      const [, q] = r.palms;
      r.kneel = 1;
      r.bow(0.62 - 0.4 * lift);
      r.lookPitch = -0.45 + 0.55 * lift;
      P.root.worldToLocal(p.copy(mark));
      q.w = q.dir = 1;
      q.p.set(p.x - 0.03, p.y + 0.05 + 0.3 * lift, p.z - 0.05 - 0.2 * lift);
      q.f.set(0.1, -0.25, 0.95).normalize();
      q.n.set(0, -0.97, -0.25).normalize();
    }),
    off = () => {
      L.off();
      if (!P.rig) return;
      P.rig.kneel = 0;
      for (const q of P.rig.palms) q.w = q.dir = 0;
    };
  m.after(off, true);
  await m.scene(
    [
      { quiet: 0.1, do: () => (P.teleport(mark.x - Math.sin(yaw) * 0.6, mark.z - Math.cos(yaw) * 0.6, yaw), old.faceTo(P.position)) },
      ...rest.map((k) => beat(m, k, { cam: PICTURES[k] })),
      beat(m, 'm3-06', { cam: () => m.shot(mark, yaw, { az: 0.6, d: 1.9, h: 0.55, look: 0.72, fov: 48, push: 0.2, dur: 6 }) }),
      beat(m, 'm3-07', { cam: () => m.shot(mark, yaw, { az: -1.9, d: 1, h: 1.15, look: 0, fov: 42, push: 0.15, dur: 6 }), do: () => void old.play('point') }),
      beat(m, 'm3-08', {
        cam: () => face(m, P, { d: 1.4, h: -0.05, fov: 36 }),
        /* his eyes go on along the blood, up the hill */ do: () => m.each((dt) => (lift = Math.min(1, lift + dt / 1.2))),
      }),
    ],
    { stand: 0.6 },
  );
  off();
}
/** The old man, the print, the loaf: he may walk about all the while. */
async function bread(m: Run) {
  const g = m.g,
    c = camp(m),
    { old } = c,
    mark = hill(m).sign(0);
  m.goal(WEST.go, WEST.bells);
  m.mark('goal', () => old.position, 'objective', undefined, 'small');
  await m.until(() => near(m, OLD, 12));
  say(m, 'm3-01');
  say(m, 'm3-02');
  await m.until(() => near(m, OLD, 3.6));
  g.ui.unmark('goal');
  old.faceTo(g.player.position);
  const story = ['m3-03', 'm3-04', 'm3-05'] as const;
  for (const k of story) say(m, k);
  await m.use(WEST.print, undefined, mark, WEST.feel, 1.9, mark, { hand: 'press' });
  /* what he has not told yet he tells in the picture */ const rest = story.filter((k) => day(m).said.drop(k));
  await foot(m, old, rest);
  old.faceTo(null);
  const line = tell(m, 'm3-09');
  await m.guard(old.walkTo(LOAF.x, LOAF.z, { stop: 0.5 }));
  await m.guard(reach(old, { how: 'take', at: c.loaf, touch: () => inHand(old, c.loaf) }));
  g.audio.play('cloth', { pos: old.position, vol: 0.8 });
  old.faceTo(g.player.position);
  void line.catch(() => {});
  await m.use(WEST.bread, undefined, () => old.position, WEST.bread, 2.2);
  old.held = null;
  await m.guard(reach(old, { how: 'give', at: () => old.position, to: g.player as unknown as Hero, thing: c.loaf }));
  c.loaf.removeFromParent();
  say(m, 'm3-10');
  await tell(m, 'm3-11');
}
/** The dog is silent, and three lights stand in the fog. */
async function lanterns(m: Run) {
  const c = camp(m),
    { S } = hill(m);
  c.barks = false;
  await m.wait(1.3);
  S.glows = LIGHTS;
  const men = COME.map(([p], i) => S.add(i, { ...p, yaw: -1.6 }));
  men.forEach((k, i) => void k.walk(COME[i].slice(1) as never));
  day(m).fog.thin(15, 18, 105);
  const { old } = c,
    valley = on(m, COME[0][0]);
  old.faceTo(valley);
  await tell(m, 'm3-12');
  await m.scene([
    beat(m, 'm3-13', {
      cam: { from: on(m, VIEW.from, 1.35).toArray(), look: [VIEW.look.x, on(m, VIEW.from).y - 2.6, VIEW.look.z], fov: 42, dur: 9 },
      do: () =>
        void m.guard(old.walkTo(LOOKS.x, LOOKS.z, { stop: 0.3 })).then(
          () => old.faceTo(valley),
          () => {},
        ),
    }),
    beat(m, 'm3-14'),
    beat(m, 'm3-15'),
  ]);
}
/** Fire and radio, whichever he likes first. */
async function dark(m: Run) {
  const g = m.g,
    c = camp(m),
    { S } = hill(m),
    fire = on(m, FIRE, 0.1),
    set = on(m, RADIO, 0.08);
  say(m, 'm3-17', { now: true });
  m.goal(WEST.both);
  m.mark('fire', fire, 'objective', WEST.burns, 'small');
  m.mark('radio', set, 'objective', WEST.plays, 'small');
  let t = 0,
    told = 0;
  m.each((dt) => {
    t += dt;
    if (t > 10 && !told && c.burns) {
      told = t;
      say(m, 'm3-18', { now: true });
    } else if (t > 10 && t > told + 9 && told < 1e3 && !c.burns && c.plays) {
      told = 1e3;
      say(m, 'm3-19', { now: true });
    }
    const near = Math.min(...S.list.map((s) => flat(s.pos, FIRE)));
    if (near < TELLS && (c.burns || c.plays)) m.fail(...(c.burns ? LOST.fire : LOST.radio));
  });
  const home = c.tea.position.clone(),
    turn = c.tea.rotation.clone(),
    pour = work(m, {
      id: 'fire',
      at: fire,
      label: WEST.pour,
      name: WEST.fire,
      secs: 1.9,
      off: 0.68,
      begin: () => g.audio.play('pour', { pos: fire, vol: 0.9 }),
      hands: (r, k, t, at) => {
        const q = r.palms[1];
        q.p.set(at.x - 0.02, at.y + 0.42 + 0.02 * Math.sin(t * 5), at.z - 0.16);
        q.f.set(0.35, -0.15, 0.95).normalize();
        q.n.set(0.9, -0.3, 0).normalize();
        q.grip = 0.95;
        const o = r.palms[0];
        o.p.set(at.x + 0.2, at.y + 0.26, at.z - 0.38);
        o.f.set(-0.2, -0.8, 0.5).normalize();
        o.n.set(-0.5, -0.8, 0).normalize();
        o.grip = 0.3;
      },
      after: (r, k) => {
        r.palm(1, c.tea.position);
        (g.player as unknown as Hero).root.localToWorld(c.tea.position);
        c.tea.position.y -= 0.17;
        c.tea.rotation.set(0.75, g.player.yaw, 0, 'YXZ');
        const was = c.flame.k;
        c.put(k);
        if (was > 0.8 && c.flame.k <= 0.8) g.audio.play('steam', { pos: fire, vol: 1 });
      },
      rest: () => back(),
    }).then(() => {
      back();
      c.put(1);
      g.ui.unmark('fire');
      g.audio.play('steam', { pos: fire, vol: 0.8, rate: 0.8 });
    }),
    back = () => {
      c.tea.position.copy(home);
      c.tea.rotation.copy(turn);
    };
  g.interact.add({
    id: 'radio',
    pos: set,
    r: 1.8,
    label: WEST.cover,
    priority: 5,
    enabled: () => c.plays,
    run: () => void reach(g.player as unknown as Hero, { how: 'take', at: set, touch: () => c.plays && c.hide() }).then(() => c.plays || g.ui.unmark('radio')),
  });
  m.after(() => g.interact.remove('radio'), true);
  await Promise.all([pour, m.until(() => !c.plays)]);
  m.did();
}
/** He goes to meet them, and Arman goes up. */
async function away(m: Run) {
  const c = camp(m),
    H = hill(m),
    [one] = H.S.list,
    P = m.g.player,
    { old } = c;
  old.faceTo(H.sign(4));
  void old.play('point');
  say(m, 'm3-20', { now: true });
  say(m, 'm3-16');
  m.goal(WEST.up);
  m.mark('goal', () => H.trail.at(), 'objective', undefined, 'small');
  /* once the old man talks to them they have no eyes for the slope */ void m.wait(1.8).then(async () => {
    await m.guard(old.walkTo(MEETS.x, MEETS.z, { stop: 0.4 }));
    old.faceTo(one.pos);
  });
  void (async () => {
    await m.until(() => flat(one.pos, old.position) < 4.5);
    one.look(old.position);
    await m.until(() => flat(P.position, old.position) > 13);
    for (const k of ['m3-23', 'm3-24', 'm3-25'] as const) say(m, k);
    await m.wait(11);
    one.look(null);
    H.hunt(1);
    m.each((dt) => (H.S.glows += (3 - H.S.glows) * dt * 0.3), true);
  })().catch(() => {});
  await m.until(() => flat(P.position, OLD) > 7);
  say(m, 'm3-21');
  say(m, 'm3-22');
  await m.until(() => P.position.x < -2749);
}
export const west: Step = {
  id: 'west',
  back: async (m) => {
    await arrive(m, START);
    day(m).fog.at(15);
    hill(m);
    await drawn(m, [camp(m).old]);
  },
  enter: async (m) => {
    m.g.audio.music('explore');
    void m.g.audio.prepare?.('wolf');
    await bread(m);
    await lanterns(m);
    await dark(m);
    await away(m);
  },
};
