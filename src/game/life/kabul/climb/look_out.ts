/** A thermos at the end of a way up: he pours himself a glass and looks over the city. The tea house of Bamyan (food.ts) without anybody in it. */
import * as THREE from 'three';
import type { Spot } from '../../../kit';
import type { Info } from '../../act';
import { Tea } from '../../food';
import type { Life } from '../../index';
import { canvasTex, mats, mesh, once } from '../../things';
/** The warm round the lantern lays on the cloth at night, and its flame. */
const shine = once(
    () =>
      new THREE.MeshBasicMaterial({
        map: canvasTex(64, 64, (x) => {
          const r = x.createRadialGradient(32, 32, 1, 32, 32, 32);
          r.addColorStop(0, 'rgba(255,196,120,.75)');
          r.addColorStop(0.35, 'rgba(255,160,80,.3)');
          r.addColorStop(1, 'rgba(255,140,60,0)');
          x.fillStyle = r;
          x.fillRect(0, 0, 64, 64);
        }),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
  ),
  flame = once(() => new THREE.MeshBasicMaterial({ color: 0xffc070 }));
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
    this.warm = [mesh(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2), shine(), -0.5, 0.045, 0.85, root), mesh(new THREE.SphereGeometry(0.022, 8, 6).scale(1, 1.7, 1), flame(), -0.5, 0.16, 0.85, root)];
    for (const o of this.warm) o.castShadow = o.receiveShadow = false;
    this.idle();
    await Promise.all([this.prop('thermos', 0.34, 0.03, 0.6, 0.5), this.prop('lantern', -0.5, 0.03, 0.85, 0.2)]);
  }
  private warm: THREE.Mesh[] = [];
  /** lit from dusk on */ idle() {
    for (const o of this.warm) o.visible = (this.g.sky as unknown as { night: number }).night > 0.25;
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
