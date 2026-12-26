import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { Hands, V, ease } from '../hands';
import { fb } from '../../../world/heritage/lib';
import type { Life } from '../index';
import { mesh, std } from '../things';
import { Meet } from './meet';
import { digits, type Pair } from '../../../core/read';
const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** The two springs that the open map shows beside Band-e Haibat (OpenStreetMap, natural=spring). A ring of stones and cold water: kneel down and drink. */
export class Spring extends Meet {
  info: Info;
  r = 1.9;
  room: [number, number] = [1.4, 0.8];
  private u = -1;
  private sips = 0;
  private water: THREE.Mesh | null = null;
  private said = false;
  constructor(
    L: Life,
    id: string,
    private at0_: [number, number],
    private lines: Pair[],
  ) {
    super(L);
    this.info = {
      id,
      title: id === 'shafa' ? 'Shafa spring' : 'A spring',
      dari: '',
      icon: 'fountain',
      note: ['Cold water out of the ground.', 'آب یخ از زیر زمین.'],
    };
  }
  find(): Spot {
    const [x, z] = this.at0_,
      w = this.g.world,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (!w.known(x, z)) return here;
    const s = this.L.clearing('spring_' + this.info.id, x, z);
    return s;
  }
  can() {
    return this.g.sky.look.cold < 0.75;
  }
  label(): Pair {
    return ['Drink from the spring', 'از چشمه آب بنوش'];
  }
  build(root: THREE.Group) {
    const M = [0x8d8272, 0xa3988a, 0x776c5e].map((c) => std(c, 0.95)),
      y = (x: number, z: number) => {
        const p = this.w(x, 0, z);
        return this.g.world.heightAt(p.x, p.z) - this.spot.y;
      };
    let low = 9;
    for (let i = 0; i < 12; i++) low = Math.min(low, y(Math.sin(i * 0.524) * 0.42, 0.95 + Math.cos(i * 0.524) * 0.42));
    let high = y(0, 0.95);
    for (let i = 0; i < 12; i++) high = Math.max(high, y(Math.sin(i * 0.524) * 0.42, 0.95 + Math.cos(i * 0.524) * 0.42));
    for (let i = 0; i < 26; i++) {
      const a = i * 0.2417 * 2,
        ring = i % 2,
        d = 0.52 + ring * 0.13 + rnd(i) * 0.05,
        g = new THREE.SphereGeometry(0.095 + 0.05 * rnd(i, 2), 18, 12),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const X = p.getX(k),
          Y = p.getY(k),
          Z = p.getZ(k),
          n = 1 + 0.42 * (fb(X * 9 + i * 3, Y * 9, Z * 9, 2) - 0.1);
        p.setXYZ(k, X * n * 1.25, Math.max(-0.07, Y * n * 0.72), Z * n);
      }
      g.computeVertexNormals();
      const x = Math.sin(a) * d,
        z = 0.95 + Math.cos(a) * d,
        o = mesh(g, M[i % 3], x, Math.max(y(x, z), high - 0.06) + (ring ? -0.01 : 0.05), z, root);
      o.rotation.y = rnd(i, 7) * 6;
    }
    const m = std(0x1f3436, 0.05, { transparent: true, opacity: 0.74 });
    this.water = mesh(new THREE.CircleGeometry(0.53, 40).rotateX(-Math.PI / 2), m, 0, high + 0.045, 0.95, root);
    this.water.castShadow = false;
    mesh(new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2), std(0x4d4a3e, 1), 0, high + 0.012, 0.95, root);
    void low;
  }
  idle(_dt: number, d: number) {
    this.hum('ditch', d < 14 ? 0.35 : 0, this.w(0, 0.1, 0.95));
    if (this.water) this.water.position.y += Math.sin(this.g.time * 2.4) * 0.00003;
  }
  begin() {
    this.u = 0;
    this.sips = 0;
    this.said = false;
    this.at = { x: 0, z: 0.1, yaw: 0 };
    this.look(
      [
        [1.5, 1.25, -0.7],
        [-1.5, 1.25, -0.7],
        [1.6, 1.4, 1.6],
      ],
      [0, 0.45, 0.7],
      46,
    );
  }
  tick(dt: number) {
    if (this.u >= 0) {
      const o = this.u;
      this.u += dt / 2.1;
      if (o < 0.3 && this.u >= 0.3) this.g.audio.play('step_water', { pos: this.w(0, 0.1, 0.9), vol: 0.35, rate: 1.4 });
      if (o < 0.66 && this.u >= 0.66) {
        this.g.audio.play('sip', { pos: this.g.player.position });
        this.sips++;
        this.L.rest(6);
        this.g.player.heal(12);
      }
      if (this.u >= 1) {
        this.u = -1;
        if (!this.said) {
          this.said = true;
          const n = this.mem.n;
          void this.g.ui.say('Jan Mohsen', this.lines[Math.min(n, this.lines.length - 1)]);
          if (!this.closed) this.remember();
        }
      }
    } else if (this.g.input.pressed('KeyE')) this.u = 0;
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [`Energy ${Math.round(this.L.energy)} of 100`, `زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: this.u < 0 ? ['E', ['Drink again', 'باز بنوش']] : undefined,
      keys: [['X', ['Get up', 'بخیز']]],
    });
  }
  pose(_r: Rig, h: Hands) {
    h.crouch(0.95);
    const u = this.u < 0 ? 0 : this.u,
      down = ease(u / 0.25) * (1 - ease((u - 0.38) / 0.2)),
      k = ease((u - 0.42) / 0.2) * (1 - ease((u - 0.85) / 0.15));
    h.bend(0.35 + 0.4 * down);
    h.look = -0.45 + 0.4 * k;
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * (0.16 - 0.11 * Math.max(down, k)), 0.5 - 0.34 * down + 0.42 * k, 0.42 + 0.14 * down - 0.17 * k), {
        f: V(-q * 0.35, 0.1, 1),
        n: V(-q * 0.35, 1, 0),
        grip: 0.35,
        quick: 14,
      });
    }
  }
  hide() {
    this.water = null;
    super.hide();
  }
}
