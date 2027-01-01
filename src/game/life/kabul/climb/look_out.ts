/** A thermos at the end of a way up: he pours himself a glass and looks over the city. The tea house of Bamyan (food.ts) without anybody in it. */
import * as THREE from 'three';
import type { Spot } from '../../../kit';
import type { Info } from '../../act';
import { Tea } from '../../food';
import type { Life } from '../../index';
import { mats, mesh } from '../../things';
export class LookOut extends Tea {
  info: Info;
  small = true;
  protected price = 0;
  constructor(
    L: Life,
    id: string,
    private spotAt: [number, number, number, number],
  ) {
    super(L);
    this.info = { id, title: 'Tea over the city', icon: 'tea', note: ['A thermos and a glass at the top.'] };
  }
  protected get host() {
    return '';
  }
  find(): Spot {
    const [x, z, y, yaw] = this.spotAt;
    return { x, z, y: this.g.world.floorAt(x, z, y), yaw };
  }
  label(): [string] {
    return ['Sit down with a glass of tea'];
  }
  async build(root: THREE.Group) {
    this.lay(root);
    const m = mesh(new THREE.BoxGeometry(1.3, 0.03, 1.5), mats().weave, 0, 0.012, 0.3, root);
    m.receiveShadow = true;
    await Promise.all([this.prop('thermos', 0.34, 0.03, 0.6, 0.5), this.prop('lantern', -0.5, 0.03, 0.85, 0.2)]);
  }
  protected frame() {
    this.look(
      [
        [1.1, 1.5, -2.3],
        [-1.1, 1.5, -2.3],
        [0.9, 1.9, -1.6],
      ],
      [0, 0.75, 2.2],
      58,
    );
  }
}
