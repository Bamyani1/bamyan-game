import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Pair } from '../core/read';
import { drill } from './drill';
import { GUNS } from './guns';
import { sandbags } from '../game/sangar/props';
import { combat } from './index';
import { MADE } from './stuff';
import { rugs } from '../world/nature';
import { Board, cutout } from './target';
import type { GunId } from './types';
/** The shooting range in the title menu; `?qa&range` in the address opens it at once, `range=ak,m24` with some of the guns only. Wooden men stand 8 to 120 m away, fall when they are hit enough and get up again; two of them are pulled to and fro. Beside it, men who shoot back: drill.ts. */
const X = -1250,
  Z = -475,
  YAW = Math.PI;
/** [metres ahead, metres to his right, metres it is pulled, metres a second] */ const ROW: [number, number, number?, number?][] = [
  [8, -3],
  [12, 2.5],
  [18, -5],
  [25, 0],
  [25, 7, 5, 1.6],
  [40, -9],
  [40, 5],
  [55, -2, 9, 3.2],
  [60, 11],
  [90, -6],
  [120, 3],
];
const HELP: [Pair, Pair][] = [
  [
    ['Shooting range', 'میدان نشان‌زنی'],
    ['{RightClick} to aim, {Click} to shoot, {R} to load.', 'با {RightClick} نشان بگیر، با {Click} فیر کن، با {R} تفنگ را پر کن.'],
  ],
  [
    ['All the guns are yours', 'تمام تفنگ‌ها از تو است'],
    [
      '{NextGun} brings the next one. {V} while you aim: through the sights.',
      'با {NextGun} تفنگ بعدی را بگیر. وقتی نشان می‌گیری، {V} دید را به نشانگاه می‌برد.',
    ],
  ],
  [
    ['Hand grenades', 'بم‌های دستی'],
    ['Hold {3} and aim: the line shows where it flies. Let go to throw.', '{3} را بگیر و نشان بگیر: خط نشان می‌دهد که کجا می‌رود. ایلا کن تا پرتاب شود.'],
  ],
  [
    ['Practice fight', 'جنگ تمرینی'],
    ['The boards on your left call enemies who shoot back.', 'تخته‌های دست چپت دشمنانی را صدا می‌کند که پس فیر می‌کنند.'],
  ],
];
const AIR: [Pair, Pair] = [
  ['Through the scope', 'از دوربین تفنگ'],
  ['Keep {Shift} pressed to hold your breath, then it stands still.', '{Shift} را بگیر و نفست را بند کن، باز آرام می‌ماند.'],
];
const flat = (p: THREE.Vector3) => ({ x: p.x, z: p.z });
/** Opens it and gives back what closes it. */
export async function range(g: Game, only?: string) {
  const w = combat(g),
    at = (d: number, r: number) => {
      const x = X + Math.sin(YAW) * d - Math.cos(YAW) * r,
        z = Z + Math.cos(YAW) * d + Math.sin(YAW) * r;
      return new THREE.Vector3(x, g.world.heightAt(x, z), z);
    };
  /* something to shoot from behind: a low wall and the end of a high one */ const bags: THREE.Object3D[] = [],
    solid = [
      [3.2, 3, 0],
      [2.4, -3.6, 0],
      [2.4, -3.6, 0.88],
    ].map(([d, r, up]) => {
      const o = sandbags(6),
        p = at(d, r);
      o.position.copy(p).setY(p.y + up);
      o.rotation.y = YAW;
      o.castShadow = o.receiveShadow = true;
      g.engine.adopt(o);
      g.scene.add(o);
      bags.push(o);
      const c = g.physics.staticBox(p.x, p.y + up + 0.44, p.z, 1.5, 0.46, 0.2, YAW);
      MADE.set(c.handle, 'earth');
      return c;
    });
  /* no bushes and stones in the way; nobody walks in between, and the flock that grazes there is somewhere else */ const clean = [
      ...[-1.5, 4].flatMap((d) => [-6, -2, 2, 6].map((r) => ({ ...flat(at(d, r)), r: 3.4 }))),
      ...ROW.flatMap(([d, r, pull = 0]) => Array.from({ length: 1 + Math.ceil(pull / 1.5) }, (_, i) => ({ ...flat(at(d, r - pull + i * 3)), r: 1.9 }))),
    ],
    zoo = (g as unknown as { zoo?: { flocks: { path: { x: number; z: number }[]; clear(): void }[] } }).zoo,
    gone = zoo?.flocks.filter((f) => f.path.some((p) => Math.hypot(p.x - X, p.z - Z) < 420)) ?? [];
  rugs.push(...clean);
  if (zoo) {
    for (const f of gone) f.clear();
    zoo.flocks = zoo.flocks.filter((f) => !gone.includes(f));
  }
  let open = true;
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  g.player.teleport(X, Z, YAW);
  (g.player.camera as unknown as { reset(y: number): void }).reset(YAW);
  const wood = await cutout(),
    boards = ROW.map(([d, r, pull = 0, pace = 0], i) => {
      const b = new Board('board' + i, at(d, r), YAW + Math.PI, pull, pace, wood.mesh());
      b.knock = (p) => {
        /* far boards are heard too, later and softer */ const l = p.distanceTo(g.camera.position),
          q = g.camera.position.clone().lerp(p, Math.min(1, 6 / l));
        setTimeout(() => {
          if (open) g.audio.play('bullet_wood', { pos: q, vol: 0.9 / (1 + l / 60) });
        }, l * 2.9);
      };
      g.engine.adopt(b.o);
      g.scene.add(b.o);
      w.fighters.add(b);
      return b;
    });
  let told = false,
    t = 0;
  const step = (dt: number) => {
    for (const b of boards) b.step(dt);
    /* the keys have their names once a gun is in his hands */ if (w.guns.on && t < 1 && (t += dt) >= 1) for (const h of HELP) g.ui.toast(...h);
    if (!told && w.guns.glass > 0.5) {
      told = true;
      g.ui.toast(...AIR);
    }
    w.guns.frag.count = Math.max(2, w.guns.frag.count);
    for (const q of w.guns.own) q.spare = Math.max(q.spare, q.gun.mag * 3);
  };
  w.also.add(step);
  w.guns.frag.count = w.guns.frag.most = 4;
  g.audio.prepare?.('guns');
  const fight = drill(g);
  const ids = (only ? only.split(',') : Object.keys(GUNS).filter((k) => k !== 'dshk')) as GunId[],
    end = () => {
      open = false;
      void fight.then((f) => f());
      w.also.delete(step);
      for (const b of boards) {
        w.fighters.remove(b);
        b.o.removeFromParent();
      }
      for (const o of bags) o.removeFromParent();
      for (const c of solid) {
        MADE.delete(c.handle);
        g.physics.world.removeCollider(c, false);
      }
      wood.dispose();
      for (const c of clean) rugs.splice(rugs.indexOf(c), 1);
      if (zoo) zoo.flocks.push(...gone);
      g.vehicles.setTraffic(0.6);
      g.npcs.setAmbient(0.8);
      w.clear();
    };
  void (async () => {
    for (const id of ids) if (GUNS[id] && open) await w.guns.give(id, { draw: id === ids[0] });
    if (!open) w.guns.clear();
  })();
  return end;
}
