// The people of the story side by side on a plain ground, without the game: a line-up in seconds, in the light of a morning in the game.
import * as THREE from 'three';
import { cam, g, lit, r, scene, sun, toSun } from './morning';
import { Rig, character } from '../../src/actors/rig';
import { SNOWY, dye, wears } from '../../src/actors/jan';
import { CAST, type Look, type Who } from '../../src/actors/cast';
import { apparel, variant } from '../../src/actors/person';
import { ARMY, FOLK, type Being, type Folk, type Rank } from '../../src/actors/people';

/** How one stands in the line: a name of the cast or of people.ts, a rank as `soldier:3`, `model#look` of the street, or a look written out; `clip` instead of standing, `yaw` away from the camera. */
const named = (o: string) => (CAST[o as Who] ?? FOLK[o as Folk] ?? ARMY[o.split(':')[0] as Rank]?.[+o.split(':')[1]]) as Being | undefined;
type One = string | (Look & { clip?: string; yaw?: number });
let rigs: Rig[] = [];
Object.assign(window, {
  THREE, __rigs: () => rigs, __scarf: (on: boolean) => rigs.map((o) => wears([...o.full, ...o.low], { up: on })),
  /** The new Jan: other colours (jacket, trousers, shirt, scarf), snow on him, scarf up, backpack on. */
  __jan: (o: { dye?: (number | undefined)[]; snow?: number; up?: boolean; pack?: boolean }) => { if (o.dye) dye(o.dye); if (o.snow !== undefined) SNOWY.value = o.snow; const { up, pack } = o; if (up !== undefined) rigs.forEach((r) => wears([...r.full, ...r.low], { up })); if (pack !== undefined) rigs.forEach((r) => wears([...r.full, ...r.low], { pack })); },
  async __line(list: One[], gap = 0.85) {
    for (const o of rigs) { scene.remove(o.root); o.dispose(); } rigs = [];
    for (const [i, o] of list.entries()) {
      const role = typeof o === 'string' ? named(o) : undefined, who = typeof o === 'string' ? role?.is ?? (o.includes('#') ? variant(o.split('#')[0], +o.split('#')[1]) : undefined) : o, key = typeof o === 'string' ? o : JSON.stringify(o), { def, lib } = await character(g, who?.m ?? (o as string));
      const rig = new Rig(def, lib), how = role?.how; if (how) { rig.idle = how.idle ?? 'idle'; rig.stoop = how.stoop ?? 0; } if (who && role?.look !== 0) { apparel(rig, key, who); if (who.build) rig.root.scale.set(who.build[1], who.build[0], who.build[1]); } rig.root.position.x = (i - (list.length - 1) / 2) * gap; rig.root.rotation.y = rig.heading = (typeof o === 'object' && o.yaw) || 0; rig.phase = i * 0.37;
      const clip = typeof o === 'object' ? o.clip : undefined; if (clip) void rig.play(clip, { loop: true, fade: 0.01 }); lit(rig.root); scene.add(rig.root); rigs.push(rig);
    }
    for (let n = 0; n < 50; n++) for (const o of rigs) { o.update(1 / 30); o.root.updateMatrixWorld(true); } return rigs.length;
  },
  /** A picture from `a` radians round the point x, `mid` high: 0 is from the front. */
  __see(x: number, a: number, dist: number, up: number, w: number, h: number, mid = 0.85) { r.setSize(w, h); cam.aspect = w / h; cam.position.set(x + Math.sin(a) * dist, up, Math.cos(a) * dist); cam.lookAt(x, mid, 0); cam.updateProjectionMatrix(); sun.position.set(x + 4, 7, 5); sun.target.position.set(x, 0, 0); toSun.value.set(4, 7, 5).normalize(); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.9); },
});
document.title = 'ready';
