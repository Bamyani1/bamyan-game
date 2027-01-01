/** A wooden seat by the street, a samovar and a man who pours: the tea house of Bamyan (food.ts) under the open sky. */
import * as THREE from 'three';
import type { Info } from '../act';
import { Tea } from '../food';
import type { Life } from '../index';
/** of props/takht.glb: its middle and the height of its carpet */ const Z = 1.45,
  TOP = 0.525,
  /** how far from the middle each of the two men sits */ SIDE = 0.64;
export class TeaPlace extends Tea {
  info: Info;
  room: [number, number] = [2.2, 1.2];
  protected hangs: readonly [number, number, number, number] | null = [0, 2.15, Z, 1];
  constructor(
    L: Life,
    id: string,
    title: string,
    private x: number,
    private z: number,
    /** narrowest road to stand at */ private road = 6,
  ) {
    super(L);
    this.info = { id, title, icon: 'tea', note: ['Sit down for a glass of green tea, 20 afghani. Gives energy and health.'], hours: [6, 21] };
  }
  protected get host() {
    return 'The tea man';
  }
  protected get words(): [string][] {
    return [["Sit, sit. The street won't run away."], ['Hot and green. It washes the dust down.'], ['You again? Good. Your glass is clean already.']];
  }
  find() {
    return this.L.stand(this.info.id, this.x, this.z, true, this.road);
  }
  label(): [string] {
    return ['Drink tea, 20 afghani'];
  }
  get stand() {
    const p = this.w(-SIDE, TOP, Z);
    return { x: p.x, y: p.y, z: p.z, yaw: this.spot.yaw + Math.PI / 2 };
  }
  async build(root: THREE.Group) {
    const mat = new THREE.Group();
    mat.position.set(-SIDE, TOP, Z);
    mat.rotation.y = Math.PI / 2;
    root.add(mat);
    this.lay(mat);
    this.solid(0, TOP / 2, Z, 1.15, TOP / 2, 0.87);
    const man = this.person('elder_man', this.host, SIDE, Z, -Math.PI / 2, 'sit_ground');
    man.floor = man.position.y = this.spot.y + TOP;
    await Promise.all([
      this.prop('takht', 0, 0, Z),
      this.prop('samovar', 0.3, TOP, Z + 0.55, 0.4, 0.9),
      this.prop('teapot', 0.02, TOP + 0.03, Z - 0.3, 0.6, 0.72),
    ]);
  }
  /** From the street, or past either end of the seat. */
  protected frame() {
    this.look(
      [
        [0.1, 1.75, -1.5],
        [-1.5, 1.8, -0.9],
        [1.5, 1.8, -0.9],
      ],
      [0, 0.95, Z],
      50,
    );
  }
}
