/** Kites over Chaman-e Hozori, seen from as far as the field itself: they go up when hour and wind are right, more of them in the afternoon and on Fridays. Real: kites are flown here, most on Fridays. Guesses: how many, who stands where, their papers. */
import * as THREE from 'three';
import type { Game, System } from '../../../../../core/types';
import { Flock } from './draw';
import { blow, ease, LEN } from './flight';
import { paper } from './paper';
import { air, type Flyer } from './state';
/** metres from which they are still drawn */ const FAR = 1700,
  /** seconds to get one up, or down */ RISE = 30;
export function kites(g: Game): System {
  const mid = new THREE.Vector3(5840, 0, 1020);
  let flock: Flock | null = null,
    /* not looked at for a while: everybody is where he should be */ fresh = true;
  const friday = () => !!(g.npcs as unknown as { ambient?: { folk?: { week?: { friday?: boolean } } } }).ambient?.folk?.week?.friday,
    ground = (x: number, z: number) => g.world.heightAt(x, z);
  const wanted = (f: Flyer, busy: boolean) => f.bird.lent || (air.good && g.sky.time >= f.hours[0] && g.sky.time < f.hours[1] && (!f.rare || busy));
  const fly = (f: Flyer, dt: number, t: number, w: number, busy: boolean) => {
    const b = f.bird,
      k = b.w;
    f.up = Math.max(0, Math.min(1, f.up + ((wanted(f, busy) ? 1 : -1) * (fresh ? 1e3 : dt)) / RISE));
    if (b.lent) return;
    if (!f.up) {
      b.on = false;
      return;
    }
    const y = ground(...f.at);
    if (!b.on || fresh) {
      b.on = true;
      k.hand(f.at[0], y + 1.25, f.at[1]);
      k.len = 5 + (f.len - 5) * f.up;
      k.el = f.el * (0.4 + 0.6 * f.up);
      k.az = Math.asin(Math.max(-0.8, Math.min(0.8, f.side / k.len)));
      k.va = k.v = 0;
    }
    const to = 5 + (f.len - 5) * f.up;
    ease(k, f.side * f.up + 3 * Math.sin(t * 0.17 + k.seed), f.el, to);
    /* on the way up or down the line follows at once */ if (f.up < 1 && to < LEN.near + 8) {
      k.len += (to - k.len) * (1 - Math.exp(-2 * dt));
      k.pull = 0;
    }
    k.step(dt, t, w, y);
  };
  return {
    name: 'hozori kites',
    init() {
      mid.y = ground(mid.x, mid.z);
      flock = new Flock(mid);
      g.scene.add(flock.root);
      g.engine.adoptMaterial(paper());
      g.engine.adopt(flock.root);
    },
    update(dt) {
      if (!flock) return;
      const s = g.sky,
        c = g.camera as THREE.PerspectiveCamera,
        near = Math.hypot(c.position.x - mid.x, c.position.z - mid.z) < FAR;
      air.good = !air.shut && s.rain < 0.05 && s.snow < 0.05 && s.dust < 0.25 && s.wind > 0.08 && s.wind < 0.95 && s.time > 8.5 && s.time < 18.7;
      flock.root.visible = near;
      if (!near) {
        fresh = true;
        return;
      }
      const w = blow(g.time, s.wind),
        busy = s.wind > 0.6 || friday();
      for (const f of air.flyers) fly(f, Math.min(dt, 0.1), g.time, w, busy);
      fresh = false;
    },
    /* when everybody has moved his hands, and the camera stands */ late(dt) {
      const c = g.camera as THREE.PerspectiveCamera;
      if (flock?.root.visible) flock.draw(dt, g.time, g.sky.wind, c, g.engine.renderer.domElement.height || 1080, g.engine.uniforms.gNight.value, ground);
    },
  };
}
