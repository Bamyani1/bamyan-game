import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { giveTex } from './index';
import { here } from '../../city';
import { evening } from './lamps';
import { arrayTex } from './material';
import { signAtlas } from './signs';
import { get } from '../../core/get';
import { both } from '../../core/blob';
import { inTurns } from '../../core/steps';
/** A city of tiles alone has no bazaar of Bamyan: only the wall and roof pictures, which the houses of the tiles wear. */
export function create(g: Game): System {
  const X = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' });
  const tex = new Promise<{ col: Uint8Array; nor: Uint8Array; S: number; NL: number }>((ok, no) => {
    X.onmessage = (e) => {
      ok(e.data);
      X.terminate();
    };
    X.onerror = (e) => no(new Error('texture worker: ' + e.message));
  });
  get(g.assets.base + 'manifest_props.json')
    .then((r) => r.text())
    .catch(() => '')
    .then((t) => {
      const names: Record<string, string> = { mud_plaster: 'webp', mudbrick: 'webp' };
      for (const [, n, e] of t.matchAll(/textures\/([\w-]+)_col\.(\w+)/g)) names[n] = e;
      const base = new URL(g.assets.base, location.href).href;
      X.postMessage({ base, names });
      void both(['mud_plaster', 'mudbrick'].flatMap((n) => ['col', 'nor', 'arm'].map((k) => `${base}textures/${n}_${k}.${names[n]}`))).then((had) => X.postMessage({ had }));
    });
  return {
    name: 'town',
    async init() {
      const tx = await tex,
        mask = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
      mask.needsUpdate = true;
      giveTex({ col: arrayTex(tx.col, tx.S, tx.NL, true), nor: arrayTex(tx.nor, tx.S, tx.NL, false), sign: await inTurns(signAtlas()), mask });
    },
    /* every shop puts its lamp out at its own hour and people go to bed, as the town tells its houses (town/index.ts) */ update() {
      const u = g.engine.uniforms;
      u.gShop.value = g.world.blackout ? 200 : evening(g.sky.time);
      /* in a big city people go to bed an hour later */ u.gHour.value = u.gShop.value - (here.night && !g.world.blackout ? 1 : 0);
    },
  };
}
