import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Game } from '../../../../core/types';
import { Wolf, wolfFile } from '../../../../world/animals/wolf';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, mesh } from '../../../life/things';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { crust } from '../../pieces/trail';
import { day } from './common';
import type { Offer } from './offer';
/** Gorgak a few weeks old: his own body, coat and joints, grown back to a pup. No open pup was found that can be loaded without an account and looks like him. */
type File = NonNullable<Awaited<ReturnType<typeof wolfFile>>>;
type T3 = [number, number, number];
/** a high round skull and a short nose; what hangs on it keeps its place in it */ const HEAD: T3 = [1.6, 1.62, 1.12];
/** for each part: how long its bone is, and how big the flesh round it (across, up, along), against the rest of him */
const PARTS: [test: RegExp, long: number, flesh: T3][] = [
  [/^(head|jaw|lid|tongue|muzzle)/, 1.45, HEAD],
  [/^ear/, 1.45, [1.3, 0.95, 1.2]],
  [/^neck/, 0.62, [1.25, 1.2, 1]],
  [/^tail/, 0.5, [0.9, 0.9, 0.5]],
  [/_paw$/, 0.55, [1.5, 1.2, 1.25]],
  [/^[FH][LR]/, 0.55, [1.3, 0.62, 1.25]],
  [/./, 0.82, [1.12, 1.08, 0.86]],
];
/** Next to his grown self. */ const SIZE = 0.36;
let made: File | null = null;
function young(f: File): File {
  const of = f.bones.map(([n]) => PARTS.find(([t]) => t.test(n))!),
    was = f.bones.map((b) => new THREE.Vector3(...b[2])),
    now: THREE.Vector3[] = [];
  f.bones.forEach(([, up], i) => {
    const d = was[i].clone();
    if (up >= 0) {
      d.sub(was[up]);
      if (of[up][2] === HEAD) d.multiply(new THREE.Vector3(...HEAD));
      else d.multiplyScalar(of[i][1]);
      d.add(now[up]);
    }
    now.push(d);
  });
  /* he stands on the ground again */ const low = f.bones.reduce((m, [n], i) => (/_paw$/.test(n) ? Math.min(m, now[i].y - was[i].y * 1.2) : m), 9);
  for (const p of now) p.y -= low;
  const grow = (g: THREE.BufferGeometry) => {
      const o = g.clone(),
        P = g.getAttribute('position'),
        J = g.getAttribute('skinIndex'),
        W = g.getAttribute('skinWeight'),
        out = new Float32Array(P.count * 3),
        v = new THREE.Vector3(),
        q = new THREE.Vector3(),
        s = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        q.set(0, 0, 0);
        let all = 0;
        for (let c = 0; c < 4; c++) {
          const w = W.getComponent(i, c),
            j = J.getComponent(i, c);
          if (!w) continue;
          v.fromBufferAttribute(P, i).sub(was[j]).multiply(s.fromArray(of[j][2])).add(now[j]);
          q.addScaledVector(v, w);
          all += w;
        }
        q.divideScalar(all || 1).toArray(out, i * 3);
      }
      o.setAttribute('position', new THREE.BufferAttribute(out, 3));
      return o;
    },
    { skin, fur, fur_far, shade } = f.geo;
  return {
    ...f,
    bones: f.bones.map(([n, up], i) => [n, up, now[i].toArray()]),
    geo: { skin: grow(skin), fur: grow(fur), fur_far: grow(fur_far), shade: grow(shade) },
  };
}
export async function pup(g: Game) {
  const f = await wolfFile(g);
  if (!f) return null;
  const w = new Wolf((made ??= young(f)));
  w.scale = SIZE;
  return w;
}

/** seconds of the memory, and of the light it comes and goes with */ const SECS = 4.2,
  FLASH = 0.45;
const CSS = `.b-then{position:absolute;inset:0;pointer-events:none;z-index:1}
.b-then i{position:absolute;inset:0;backdrop-filter:blur(7px);mask:radial-gradient(ellipse 46% 52% at 52% 52%,transparent 45%,#000 100%);box-shadow:inset 0 0 14rem 3rem rgba(255,214,150,.55)}
.b-then b{position:absolute;inset:0;background:#ffe7bf;opacity:0;transition:opacity ${FLASH}s}`;
/** a mattress to sit on, metres high */ const SEAT = 0.17;
/** The yard at home: its floor, a mattress and a wall in the evening sun, high enough over the slope to hide it. */
async function yard(m: Run, at: { x: number; z: number; yaw: number }) {
  const g = m.g,
    tex = async (n: string, u: number, v: number) => {
      const t = (await g.assets.texture(`textures/${n}_col.${await g.assets.ext(n)}`, true))!.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(u, v);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
    },
    [mud, wall, mat] = await Promise.all([tex('dry_dirt', 3, 3), tex('mud_plaster', 3, 1.2), tex('carpet', 1.4, 0.9)]),
    o = new THREE.Group();
  mesh(box(7, 0.2, 7), mud, 0, -0.1, 0.6, o);
  mesh(box(7, 3, 0.4), wall, 0, 1.4, 3.1, o);
  mesh(new RoundedBoxGeometry(1.9, SEAT, 0.8, 4, 0.05), mat, 0, SEAT / 2, 0.98, o);
  let y = -1e9;
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 4; k++) y = Math.max(y, g.world.floorAt(at.x + i, at.z + k));
  o.position.set(at.x, y + 0.25, at.z);
  o.rotation.y = at.yaw;
  return o;
}
/** He takes the bread, and for a moment Arman sees him as he was: a pup that hangs on a piece of bread in the same hand. `gone`: what is not there then. */
export async function memory(m: Run, O: Offer, gone: THREE.Object3D[], says?: () => void) {
  const g = m.g,
    P = g.player as unknown as Hero,
    was = { x: P.position.x, y: P.position.y, z: P.position.z, yaw: P.yaw },
    at = { x: was.x - 9, z: was.z + 6, yaw: was.yaw },
    [w, place] = await m.guard(Promise.all([pup(g), yard(m, at)])),
    fog = day(m).fog,
    sight = fog.sight,
    veil = document.createElement('div'),
    css = document.createElement('style');
  if (!w) return;
  css.textContent = CSS;
  veil.className = 'b-then';
  veil.innerHTML = '<b></b>';
  document.head.append(css);
  document.getElementById('ui')!.append(veil);
  const light = veil.firstElementChild as HTMLElement,
    piece = crust(),
    size = O.loaf.scale.clone(),
    here = { x: at.x, y: place.position.y, z: at.z },
    world = (x: number, y: number, z: number) => place.localToWorld(V(x, y, z)),
    hand = V(-0.06, 0.25, 0.66),
    first = V(0, 0, 0),
    mouth = V(0, 0, 0),
    held = V(0, 0, 0),
    show = (on: boolean) => {
      for (const o of gone) o.traverse((c) => c.layers.set(on ? 31 : 0));
      O.loaf.scale.copy(size).multiplyScalar(on ? 1e-4 : 1);
      O.hand = on ? hand : null;
      g.sky.setWeather(on ? 'clear' : 'fog', 0);
      fog.at(on ? 2500 : sight);
      if (on) g.sky.set(16.6, true);
      const q = on ? here : was;
      P.place(q.x, q.y, q.z, was.yaw);
    };
  let on = false,
    t = 0;
  const end = () => {
    if (on) show(false);
    on = false;
    for (const o of [place, w.root, piece]) o.removeFromParent();
    veil.remove();
    css.remove();
    g.player.camera.release({ cut: true });
    g.ui.hud(true);
  };
  m.after(end, true);
  light.style.opacity = '1';
  await m.wait(FLASH + 0.1);
  on = true;
  g.scene.add(place, w.root, piece);
  for (const o of [place, w.root, piece]) g.engine.adopt(o);
  place.updateMatrixWorld(true);
  show(true);
  g.ui.hud(false);
  veil.prepend(document.createElement('i'));
  w.ground = () => here.y + SEAT;
  const p = world(-0.2, 0, 0.94);
  w.put(p.x, p.z, at.yaw + Math.PI - 0.35, here.y + SEAT);
  w.detail(1);
  w.glad = 1;
  piece.scale.set(0.42, 0.55, 0.42);
  const eye = world(-0.7, 0.6, 0.35),
    look = world(-0.18, 0.31, 0.74);
  void g.player.camera.cinematic([{ from: eye.toArray(), to: eye.clone().lerp(look, 0.12).toArray(), look: look.toArray(), fov: 46, dur: SECS + 1 }], {
    hold: true,
    cut: true,
  });
  void m.wait(0.15).then(() => (light.style.opacity = '0'));
  void m.wait(0.9).then(() => says?.());
  await m.until((dt) => {
    t += dt;
    P.place(here.x, here.y, here.z, was.yaw);
    /* he pulls, shakes it, looks up at whoever holds the other end, and pulls again */ const pull = Math.max(0, Math.sin(t * 2.4)) ** 0.6,
      shake = pull * Math.sin(t * 15);
    w.eye = world(-0.24 + 0.3 * shake, 0.36 + 0.4 * (1 - pull), 0.45);
    w.low = 0.5 * pull;
    w.position.x = p.x + Math.sin(at.yaw) * 0.035 * pull;
    w.position.z = p.z + Math.cos(at.yaw) * 0.035 * pull;
    w.go(dt, 0, w.yaw);
    w.step(dt);
    /* it hangs in his teeth, the hand gives way and pulls back */ w.joint('muzzle', mouth);
    mouth.add(V(Math.sin(w.yaw) * 0.045, -0.035, Math.cos(w.yaw) * 0.045));
    place.worldToLocal(mouth);
    if (t < 0.4) first.copy(mouth);
    hand.set(mouth.x, mouth.y + 0.005, mouth.z - 0.17).lerp(V(first.x, first.y + 0.02, first.z - 0.17), 0.25);
    /* one end in his teeth, the other between the fingers */ P.root.localToWorld(P.rig!.palm(1, held));
    held.y += 0.02;
    piece.position.copy(world(mouth.x, mouth.y, mouth.z)).lerp(held, 0.5);
    piece.lookAt(held);
    return t > SECS;
  });
  light.style.opacity = '1';
  await m.wait(FLASH + 0.1);
  end();
  document.getElementById('ui')!.append(veil);
  veil.replaceChildren(light);
  document.head.append(css);
  void m.wait(0.1).then(() => (light.style.opacity = '0'));
  m.after(() => veil.remove());
}
