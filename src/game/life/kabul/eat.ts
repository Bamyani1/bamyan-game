/** Hot food and cold drinks in Kabul's food streets: a kebab grill, a mantu steamer, a juice and ice cream stand. The streets are real (the city's business list has its kebab houses, restaurants and juice shops there); the stalls, their cooks and prices are guesses. */
import * as THREE from 'three';
import type { NpcModel } from '../../../core/types';
import type { Rig } from '../../../actors/rig';
import { shop, type Info } from '../act';
import { Stall } from '../food';
import { V, ease } from '../hands';
import { Puffs, appleGeo, box, canvasTex, fruitMat, heap, item, lathe, mats, mesh, once, rod, std } from '../things';
/** Glowing coals under grey ash. */
const coals = once(() => {
  const map = canvasTex(256, 64, (x) => {
    x.fillStyle = '#1d1512';
    x.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 420; i++) {
      const h = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1,
        k = Math.abs(Math.sin(i * 78.233) * 12543.1) % 1;
      x.fillStyle = k > 0.62 ? '#ff7a22' : k > 0.4 ? '#c23a10' : k > 0.2 ? '#6c625a' : '#2c211c';
      x.fillRect(h * 256, ((i * 37) % 64) - 3, 5 + k * 7, 4 + h * 5);
    }
  });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 1 });
});
export class KebabGrill extends Stall {
  info: Info = shop(
    { id: 'kebab', title: 'Kebab from the coals', icon: 'bolani', note: ['Skewers turned over charcoal, rolled in naan. The most filling food in town.'], hours: [10, 22] },
    this.other,
  );
  who = this.other?.who ?? 'The kebab cook';
  model: NpcModel = this.other?.model ?? 'man_a';
  wares = ['kebab', 'chapli'];
  private smoke: Puffs | null = null;
  private spits: THREE.Group[] = [];
  private fan: THREE.Object3D | null = null;
  private wt = Math.random() * 6;
  find() {
    return this.at_('', 0, 0);
  }
  place(id: string) {
    return id === 'kebab' ? V(-0.52, 0.86, 0.66) : V(-0.9, 0.84, 0.7);
  }
  async goods(root: THREE.Group) {
    const M = mats();
    this.hum('sizzle', 0.5, this.w(0.45, 0.95, 0.74), 0.9, 2.5);
    this.table(root, 2.3, M.cloth);
    /* the trough: open at the top, coals inside */ for (const z of [0.6, 0.9]) mesh(box(1.1, 0.15, 0.012), M.iron, 0.5, 0.87, z, root);
    for (const x of [-0.05, 1.05]) mesh(box(0.012, 0.15, 0.3), M.iron, x, 0.87, 0.75, root);
    mesh(box(1.08, 0.05, 0.28), coals(), 0.5, 0.845, 0.75, root).castShadow = false;
    const meat = fruitMat(0x6e3a22),
      fat = fruitMat(0xc79a62);
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Group();
      const r = mesh(rod(0.0035, 0.58, 6), M.steel, 0, 0, 0, s);
      r.rotation.x = Math.PI / 2;
      for (let k = 0; k < 6; k++) mesh(box(0.032, 0.026, 0.034), k % 3 === 1 ? fat : meat, 0, 0, -0.11 + k * 0.042, s).rotation.z = k * 0.7;
      s.position.set(0.07 + i * 0.143, 0.955, 0.74);
      root.add(s);
      this.spits.push(s);
    }
    for (const [x, id, n] of [
      [-0.52, 'kebab', 3],
      [-0.9, 'chapli', 3],
    ] as const)
      for (let i = 0; i < n; i++) {
        const o = item(id);
        o.position.set(x + (i - 1) * 0.1, 0.835, 0.72);
        o.rotation.y = 0.25 * (i - 1);
        root.add(o);
      }
    const f = (this.fan = new THREE.Group());
    mesh(box(0.24, 0.006, 0.2), std(0xc2a468, 1), 0, 0, 0.16, f);
    mesh(rod(0.011, 0.2), M.wood, 0, 0, -0.02, f).rotation.x = Math.PI / 2;
    root.add(f);
    this.smoke = new Puffs(8, 0xd9d4cc, 0.5, 1.5, 2.8, 0.3);
    this.smoke.o.position.set(0.5, 0.98, 0.75);
    root.add(this.smoke.o);
    await this.prop('sack', 1.45, 0, 1.15, 0.5, 0.8);
  }
  idle(dt: number, d: number) {
    if (d < 50) this.smoke?.update(dt, true, 0.8);
  }
  tick(dt: number) {
    super.tick(dt);
    this.smoke?.update(dt, true, 0.8);
  }
  /** Fans the coals, then turns one skewer after the other. */
  protected work(_r: Rig, dt: number) {
    const f = this.fan;
    if (!f) return;
    this.wt += dt;
    const c = this.wt % 8,
      h = this.sh;
    h.bend(0.22);
    if (c < 4.2) {
      const k = Math.sin(c * 11) * 0.5,
        on = ease(c / 0.4) * (1 - ease((c - 3.8) / 0.4));
      f.position.set(0.3, 1.12 - 0.02 * on, 1.04);
      f.rotation.set(0.25 + k * 0.55 * on, Math.PI, 0);
      h.world(1, this.w(0.3, 1.13, 1.1), { f: V(0, -0.1, 1), n: V(0.9, 0, 0), grip: 0.95 });
    } else {
      f.position.set(-0.22, 0.83, 0.95);
      f.rotation.set(0, 2.4, 0);
      const u = (c - 4.2) / 3.8,
        i = Math.min(4, Math.floor(u * 5)),
        s = this.spits[i],
        k = (u * 5) % 1;
      if (!s) return;
      s.rotation.z = Math.floor(this.wt / 8) * Math.PI + ease((k - 0.3) / 0.4) * Math.PI;
      h.world(1, this.w(s.position.x, 0.99, 1.04), { f: V(0, -0.3, 1), n: V(0, -1, 0), grip: 0.8 });
    }
  }
  hide() {
    this.spits = [];
    this.fan = null;
    super.hide();
  }
}
export class MantuSteamer extends Stall {
  info: Info = shop(
    { id: 'mantu', title: 'Mantu from the steamer', icon: 'bolani', note: ['Steamed dumplings, with meat or with leek. Eat them on your feet.'], hours: [10.5, 21] },
    this.other,
  );
  who = this.other?.who ?? 'The mantu cook';
  model: NpcModel = this.other?.model ?? 'man_b';
  wares = ['mantu', 'ashak'];
  private steam: Puffs | null = null;
  private lid: THREE.Object3D | null = null;
  private wt = Math.random() * 6;
  find() {
    return this.at_('', 0, 0);
  }
  place(id: string) {
    return id === 'mantu' ? V(-0.2, 0.83, 0.66) : V(-0.72, 0.83, 0.68);
  }
  async goods(root: THREE.Group) {
    const M = mats();
    this.table(root, 2.1, M.red);
    mesh(box(0.5, 0.1, 0.46), M.iron, 0.58, 0.84, 0.76, root);
    const ring = lathe(
      [
        [0.2, 0],
        [0.215, 0],
        [0.215, 0.085],
        [0.222, 0.09],
        [0.222, 0.1],
        [0.2, 0.1],
      ],
      32,
    );
    for (let i = 0; i < 4; i++) mesh(ring, M.steel, 0.58, 0.89 + i * 0.1, 0.76, root);
    const l = (this.lid = new THREE.Group());
    mesh(
      lathe(
        [
          [0.222, 0],
          [0.2, 0.05],
          [0.1, 0.085],
          [0, 0.095],
        ],
        32,
      ),
      M.steel,
      0,
      0,
      0,
      l,
    );
    mesh(new THREE.SphereGeometry(0.022, 12, 8), M.dark, 0, 0.11, 0, l);
    l.position.set(0.58, 1.29, 0.76);
    root.add(l);
    for (const [id, x, n] of [
      ['mantu', -0.2, 2],
      ['ashak', -0.72, 2],
    ] as const)
      for (let i = 0; i < n; i++) {
        const o = item(id);
        o.position.set(x + (i ? 0.03 : 0), 0.797, 0.6 + i * 0.24);
        o.rotation.y = i;
        root.add(o);
      }
    this.steam = new Puffs(6, 0xffffff, 0.36, 0.9, 2, 0.34);
    this.steam.o.position.set(0.58, 1.3, 0.76);
    root.add(this.steam.o);
    await Promise.all([this.prop('gas_bottle', 1.35, 0, 0.95), this.prop('cooking_pot', -1.35, 0, 0.9, 0, 1)]);
  }
  idle(dt: number, d: number) {
    if (d < 45) this.steam?.update(dt, true, 0.25);
  }
  tick(dt: number) {
    super.tick(dt);
    this.steam?.update(dt, true, 0.25);
  }
  /** Lifts the lid now and then and looks into the steamer. */
  protected work(_r: Rig, dt: number) {
    const l = this.lid;
    if (!l) return;
    this.wt += dt;
    const c = this.wt % 7,
      k = ease((c - 1) / 0.7) * (1 - ease((c - 3.6) / 0.7)),
      h = this.sh;
    l.position.set(0.58 - 0.1 * k, 1.29 + 0.2 * k, 0.76 + 0.12 * k);
    l.rotation.x = 0.5 * k;
    h.bend(0.15 + 0.15 * k);
    if (c > 0.4 && c < 4.9) h.world(0, this.w(l.position.x, l.position.y + 0.12, l.position.z + 0.02), { f: V(-0.1, -0.2, 1), n: V(0, -1, 0), grip: 0.7 });
    if (k > 0.6) h.world(1, this.w(0.5, 1.33, 0.86), { f: V(0.2, -0.6, 0.8), n: V(0, -1, 0), grip: 0.6 });
  }
  hide() {
    this.lid = null;
    super.hide();
  }
}
export class JuiceStand extends Stall {
  info: Info = shop(
    { id: 'juice', title: 'Juice and ice cream', icon: 'fruit', note: ['Pomegranate and carrot juice, and sheer yakh beaten in a tub of ice.'], hours: [9, 22] },
    this.other,
  );
  who = this.other?.who ?? 'The juice seller';
  model: NpcModel = this.other?.model ?? 'man_c';
  wares = ['pomegranate', 'carrot', 'sheeryakh', 'mangoice'];
  private handle: THREE.Object3D | null = null;
  private wt = Math.random() * 6;
  find() {
    return this.at_('', 0, 0);
  }
  place(id: string) {
    return V({ pomegranate: -0.1, carrot: -0.42, sheeryakh: 0.55, mangoice: 0.86 }[id] ?? 0, 0.89, 0.62);
  }
  async goods(root: THREE.Group) {
    const M = mats();
    this.table(root, 2.4, std(0xe9efe9, 0.8));
    for (const [id, x] of [
      ['pomegranate', -0.1],
      ['carrot', -0.42],
    ] as const)
      for (let i = 0; i < 2; i++) {
        const o = item(id);
        o.position.set(x + i * 0.11, 0.866, 0.56);
        root.add(o);
      }
    const reds = heap(appleGeo(), fruitMat(0xffffff), 0.24, 0.042, 3, [0x8c1420, 0xb9482e]);
    reds.scale.setScalar(1.12);
    reds.position.set(-0.84, 0.795, 0.76);
    root.add(reds);
    const c = new THREE.CylinderGeometry(0.017, 0.005, 0.17, 10).rotateX(Math.PI / 2),
      orange = fruitMat(0xe07a1c);
    for (let i = 0; i < 14; i++) mesh(c, orange, -0.42 + (i % 5) * 0.038 + (i > 9 ? 0.02 : 0), 0.806 + Math.floor(i / 5) * 0.028, 0.86, root).rotation.y = Math.sin(i * 9) * 0.12;
    /* the press, and two tubs of ice with the metal pots turning in them */ mesh(box(0.2, 0.04, 0.2), M.iron, 0.12, 0.81, 0.84, root);
    mesh(rod(0.016, 0.42), M.iron, 0.12, 1, 0.93, root);
    mesh(rod(0.05, 0.09, 18), M.steel, 0.12, 0.96, 0.84, root);
    const arm = (this.handle = new THREE.Group());
    mesh(rod(0.011, 0.34), M.steel, 0, 0, -0.17, arm).rotation.x = Math.PI / 2;
    mesh(rod(0.018, 0.1), M.dark, 0, 0, -0.34, arm).rotation.x = Math.PI / 2;
    arm.position.set(0.12, 1.2, 0.93);
    arm.rotation.y = Math.PI;
    root.add(arm);
    for (const [x, col] of [
      [0.55, 0xf3ead2],
      [0.92, 0xf0b548],
    ] as const) {
      mesh(
        lathe(
          [
            [0, 0],
            [0.15, 0],
            [0.17, 0.2],
            [0.16, 0.2],
            [0.155, 0.17],
            [0, 0.17],
          ],
          26,
        ),
        M.wood,
        x,
        0.795,
        0.86,
        root,
      );
      mesh(rod(0.105, 0.24, 24), M.steel, x, 0.92, 0.86, root);
      mesh(rod(0.094, 0.01, 24), fruitMat(col), x, 1.04, 0.86, root);
    }
    for (const [id, x] of [
      ['sheeryakh', 0.55],
      ['mangoice', 0.86],
    ] as const) {
      const o = item(id);
      o.position.set(x, 0.795, 0.56);
      root.add(o);
    }
    await this.prop('plastic_crate', 1.5, 0, 0.9, 0.2);
  }
  /** Pulls the press down. */
  protected work(_r: Rig, dt: number) {
    const a = this.handle;
    if (!a) return;
    this.wt += dt;
    const c = this.wt % 5,
      k = c < 3.4 ? Math.max(0, Math.sin(c * 1.85)) : 0,
      h = this.sh;
    a.rotation.x = 0.75 - 1.05 * k;
    h.bend(0.1 + 0.2 * k);
    const s = Math.sin(a.rotation.x),
      q = Math.cos(a.rotation.x);
    if (c < 3.6) h.world(1, this.w(0.12, 1.2 + 0.33 * s, 0.93 + 0.33 * q), { f: V(0.1, 0, 1), n: V(0, -1, 0), grip: 0.9 });
  }
  hide() {
    this.handle = null;
    super.hide();
  }
}
