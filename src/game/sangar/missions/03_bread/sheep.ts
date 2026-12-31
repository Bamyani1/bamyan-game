import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { stick } from '../../../chapter2/night';
import { canvasTex, mesh, once } from '../../../life/things';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { Trail } from '../../pieces/trail';
import { arrive, day, kept, lay, on } from './common';
import { COUNT, FIRST, hill, type Hill } from './hill';
import { END } from './place';
import { say, tell } from './say';
import { LOST, SHEEP } from './track_words';
/** The sheep tread out the trail, a lantern comes among them, and then he chooses: wipe out the rest, or lead them into the ravine. */
const FROM = { x: -2750.5, z: -163.6, yaw: -1.6 },
  /** after a loss the first of them stands at this print again */ BACK = 0,
  STICK = { x: -2793.4, z: -180.6, yaw: 0.5 },
  /** 20 m in the open, down to the edge of the ravine */ FALSE = [
    [-2792.6, -183.4],
    [-2790.6, -187],
    [-2788, -190.4],
    [-2785.6, -193.8],
    [-2783.6, -197],
  ].map(([x, z]) => ({ x, z, blood: 0.7 })),
  EDGE = { x: -2783.2, z: -198 },
  DOWN = [
    { x: -2781, z: -204 },
    { x: -2777, z: -214 },
  ],
  /** half of the prints are gone when one of them comes at him */ HALF = COUNT / 2,
  /** he stands before him, metres */ ARM = 1.45;
/** One of them walks straight at him. Low and between the sheep nobody sees him; whoever stands up, runs or sits alone in the grass is found. */
async function among(m: Run, H: Hill) {
  const g = m.g,
    P = g.player,
    /* the nearer of the two at the sides */ k = H.S.list.slice(1).sort((a, b) => flat(a.pos, P.position) - flat(b.pos, P.position))[0],
    F = H.herd;
  H.hold = H.keep = true;
  k.deaf = true;
  k.eyes = 0;
  m.goal(SHEEP.hide, SHEEP.low);
  /* where he comes from, also when he is behind him */ m.mark('goal', () => V(k.pos.x, k.pos.y + 1.9, k.pos.z), 'enemy', undefined, 'small');
  say(m, 'm3-34');
  say(m, 'm3-35');
  let bare = 0,
    close = false;
  const watch = (dt: number) => {
    const d = flat(k.pos, P.position),
      v = Math.hypot(P.velocity.x, P.velocity.z);
    if (d > 9 || H.S.found) return;
    bare = F.hides && v < (d < 3 ? 0.7 : 2.7) ? Math.max(0, bare - dt * 0.6) : bare + dt;
    if (bare > (close ? 0.9 : 1.6)) H.S.raise(k);
  };
  let on = true;
  m.each((dt) => on && watch(dt));
  /* he follows where the sheep are, not where Arman is: until he is there it is only a light that comes nearer */ let t = 9;
  await m.until((dt) => {
    if ((t += dt) > 0.8) {
      t = 0;
      void k.walk([{ x: P.position.x, z: P.position.z }], { pace: flat(k.pos, P.position) > 14 ? 3 : 1.4 });
    }
    return flat(k.pos, P.position) < 8;
  });
  k.look(F.middle);
  say(m, 'm3-36');
  await m.wait(2.6);
  k.look(null);
  t = 9;
  await m.until((dt) => {
    if ((t += dt) > 0.5) {
      t = 0;
      void k.walk([{ x: P.position.x, z: P.position.z }], { pace: 0.8 });
    }
    return flat(k.pos, P.position) < ARM;
  });
  close = true;
  k.stand();
  m.goal(SHEEP.hide, SHEEP.still);
  const side = Math.atan2(P.position.x - k.pos.x, P.position.z - k.pos.z) + 0.75;
  k.look({ x: k.pos.x + Math.sin(side) * 4, z: k.pos.z + Math.cos(side) * 4 });
  F.stare(true);
  /* he stands there for as long as they talk */ say(m, 'm3-37', { now: true });
  await tell(m, 'm3-38');
  g.audio.play('radio_on', { vol: 0.5 });
  await tell(m, 'm3-39', { at: () => k.pos });
  say(m, 'm3-40');
  k.look(null);
  on = false;
  void k
    .walk(
      [
        { x: k.pos.x + 9, z: k.pos.z + 7 },
        { x: k.pos.x + 20, z: k.pos.z + 11, how: 'up', wait: 5 },
      ],
      { pace: 1.3 },
    )
    .then(() => {
      k.eyes = 1;
      k.deaf = false;
    });
  await m.until(() => flat(k.pos, P.position) > 5);
  g.ui.unmark('goal');
  F.stare(false);
  m.did();
  say(m, 'm3-41', { at: () => k.pos });
  say(m, 'm3-42');
  H.hold = H.keep = false;
}
const wool = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 1,
      side: THREE.DoubleSide,
      map: canvasTex(64, 64, (x) => {
        x.fillStyle = '#5d5f63';
        x.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 64; i += 3) {
          x.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.12)';
          x.fillRect(0, i, 64, 1);
          x.fillRect(i, 0, 1, 64);
        }
      }),
    }),
);
/** The scarf round the end of the stick, wet and heavy, with one loose end. */
function rag() {
  const o = new THREE.Group();
  for (let i = 0; i < 4; i++)
    mesh(new THREE.TorusGeometry(0.036 + 0.006 * (i % 2), 0.021, 7, 14).rotateY(Math.PI / 2 + 0.2 * i).translate(i * 0.035, 0, 0), wool(), 0, 0, 0, o);
  const g = new THREE.PlaneGeometry(0.42, 0.15, 12, 4),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.03 * Math.sin(p.getX(i) * 22 + p.getY(i) * 9));
  g.computeVertexNormals();
  mesh(g.rotateX(-1.2).translate(-0.2, -0.02, 0), wool(), 0, 0, 0, o);
  return o;
}
/** The scarf on a stick, drawn through the wet grass: blood and prints where Gorgak has never been. */
async function lure(m: Run, H: Hill, s: THREE.Object3D) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = rag(),
    fresh = new Trail(m, FALSE, { blank: true });
  s.add(r);
  r.position.set(0.56, 0.03, 0);
  g.engine.adopt(s);
  say(m, 'm3-44', { now: true });
  const hand = V(),
    tail = V(),
    X = V(1, 0, 0),
    was = P.limit;
  P.limit = 2.3;
  const L = P.lay(
    (r) => {
      const q = r.palms[1];
      q.w = q.dir = 1;
      q.p.set(-0.3, 0.72, -0.12);
      q.f.set(-0.1, -0.75, -0.65).normalize();
      q.n.set(0.9, -0.1, 0.1).normalize();
      q.grip = 1;
    },
    (r) => {
      /* one end in his hand, the other on the ground behind him */ P.root.localToWorld(r.palm(1, hand));
      const y = P.yaw;
      tail.set(P.position.x - Math.sin(y) * 1.05 - Math.cos(y) * 0.3, 0, P.position.z - Math.cos(y) * 1.05 + Math.sin(y) * 0.3);
      tail.y = g.world.heightAt(tail.x, tail.z) + 0.05;
      s.position.lerpVectors(hand, tail, 0.5);
      s.quaternion.setFromUnitVectors(X, tail.sub(hand).normalize());
    },
  );
  const off = () => {
    L.off();
    const q = P.rig?.palms[1];
    if (q) q.w = q.dir = 0;
    P.limit = was;
  };
  m.after(off, true);
  m.goal(SHEEP.drag);
  m.mark('goal', on(m, EDGE), 'objective', SHEEP.ravine, 'small');
  let i = 0,
    rub = 0;
  await m.until((dt) => {
    if (Math.hypot(P.velocity.x, P.velocity.z) > 0.6 && (rub -= dt) < 0) {
      rub = 0.55;
      g.audio.play('step_grass', { pos: P.position, vol: 0.5, rate: 0.7 });
    }
    while (i < FALSE.length && flat(P.position, FALSE[i]) < 4) fresh.show(i++);
    return i >= FALSE.length;
  });
  await m.use(SHEEP.drag, undefined, on(m, EDGE), SHEEP.toss, 2.4);
  off();
  g.audio.play('swing', { pos: P.position, vol: 0.6 });
  /* it flies over the edge */ const v = V(Math.sin(P.yaw) * 5.5, 2.6, Math.cos(P.yaw) * 5.5);
  m.each((dt) => {
    if (!s.parent) return;
    v.y -= 9.8 * dt;
    s.position.addScaledVector(v, dt);
    s.rotateZ(dt * 7);
    if (s.position.y < g.world.heightAt(s.position.x, s.position.z)) s.removeFromParent();
  }, true);
  say(m, 'm3-45');
  H.hold = true;
  kept(m).ravine = true;
  /* first the trail draws them here, then two climb down */ void lured(m, H).catch(() => {});
}
async function lured(m: Run, H: Hill) {
  const [one, two, three] = H.S.list;
  for (const [j, k] of [one, two, three].entries()) {
    k.eyes = Math.min(k.eyes, 0.6);
    void k.walk([{ x: FALSE[0].x + 2 + j * 2.4, z: FALSE[0].z + 2 - j, how: 'down', wait: 2 }], { pace: 1.7 });
  }
  await m.until(() => flat(one.pos, FALSE[0]) < 5);
  say(m, 'm3-46');
  say(m, 'm3-47');
  void one.walk([...FALSE, ...DOWN], { pace: 1.5 });
  void three.walk([...FALSE.slice(1), { x: DOWN[0].x + 3, z: DOWN[0].z - 1 }, DOWN[1]], { pace: 1.3 });
  void two.walk([{ x: FALSE[1].x + 3, z: FALSE[1].z, how: 'up', wait: 40 }]);
}
/** Two places, and he goes to one of them. */
async function choose(m: Run, H: Hill) {
  const g = m.g,
    s = lay(m, stick(), STICK);
  /* after what they say about the wolf */ say(m, 'm3-43');
  m.goal(SHEEP.choose);
  m.mark('goal', () => H.open() ?? H.herd.middle, 'objective', SHEEP.wipe, 'small');
  m.mark('stick', on(m, STICK), 'objective', SHEEP.stick, 'small');
  let took = false;
  g.interact.add({ id: 'stick', pos: on(m, STICK), r: 2, label: SHEEP.tie, priority: 5, run: () => (took = true) });
  const off = () => g.interact.remove('stick');
  m.after(off, true);
  await m.until(() => took || H.wiped >= COUNT);
  off();
  g.ui.unmark('goal');
  g.ui.unmark('stick');
  m.did();
  if (!took) return void tell(m, 'm3-33').catch(() => {});
  await m.guard(g.player.play('pickup'));
  g.audio.play('cloth', { pos: g.player.position, vol: 0.8 });
  await lure(m, H, s);
}
export const sheep: Step = {
  id: 'sheep',
  back: async (m) => {
    await arrive(m, FROM);
    const H = hill(m);
    day(m).fog.at(15);
    [
      { x: -2697, z: -161 },
      { x: -2692, z: -153 },
      { x: -2692, z: -170 },
    ].forEach((p, i) => H.S.add(i, { ...p, yaw: -1.6 }));
    /* whoever only stands there is left in peace */ const p = m.g.player.position,
      from = p.clone();
    m.each(() => flat(p, from) > 2 && H.hunt(BACK), true);
  },
  enter: async (m) => {
    const g = m.g,
      H = hill(m),
      { fog } = day(m),
      F = H.herd;
    g.audio.music('tense');
    fog.thin(17, 27, 210);
    H.onRead = () => m.fail(...LOST.trail);
    m.mark('goal', () => H.open() ?? F.middle, 'objective', SHEEP.mark, 'small');
    m.goal(['Follow the blood up the hill']);
    say(m, 'm3-26');
    void m.wait(4).then(() => say(m, 'm3-27'));
    /* some of them cross the trail right before him, all by themselves */ F.shy = false;
    await m.until(() => flat(g.player.position, H.sign(FIRST)) < 7.5);
    const a = H.trail.signs[FIRST],
      b = H.trail.signs[FIRST + 1];
    void Promise.all(
      [0, 1, 2, 3].map((i) =>
        F.send(
          { x: a.x, z: a.z + 4 },
          [
            { x: a.x + 0.4 - i * 0.5, z: a.z + 1.2 },
            { x: a.x - 0.6, z: a.z - 0.6 - i * 0.2 },
            { x: (a.x + b.x) / 2 - i * 0.5, z: a.z - 3.4 },
            { x: b.x - i * 0.6, z: b.z + 0.5 },
          ],
          0.62,
        ),
      ),
    );
    await Promise.race([m.until(() => H.gone(0)), m.wait(17)]);
    say(m, 'm3-28', { fits: 7 });
    F.back();
    F.shy = true;
    m.goal(SHEEP.drive, SHEEP.how);
    let n = 0,
      far = 0,
      quiet = 5;
    const DRIVE = ['m3-29', 'm3-30'] as const;
    F.onScatter = (p) => {
      say(m, 'm3-32', { now: true });
      H.S.hear(p, 45, 1);
    };
    m.each((dt) => {
      const o = H.open();
      F.lean = o;
      if ((quiet -= dt) > 0 || !o || H.hold) return;
      const d = flat(F.middle, o);
      if (flat(g.player.position, F.middle) < 8 && Math.hypot(g.player.velocity.x, g.player.velocity.z) > 0.5) {
        say(m, d > far + 2.5 && d > 9 ? 'm3-31' : DRIVE[n++ % 2], { fits: 1.5 });
        quiet = 13;
      }
      far = d;
    });
    await m.until(() => H.wiped >= HALF);
    await among(m, H);
    await choose(m, H);
    /* over the bare top the fog lies thick again */ fog.thin(fog.sight, 8, 24, null);
    m.goal(SHEEP.on);
    m.nearTo(on(m, END), ['The top']);
    m.mark('goal', () => (H.trail.next < H.trail.signs.length ? H.trail.at() : on(m, END)), 'objective', undefined, 'small');
    await m.until(() => flat(g.player.position, END) < 12);
    F.lean = null;
    H.hold = true;
  },
};
