/** A guest house: its keeper waits beside a rope bed in front of the door. An hour's rest on the bed, or a night inside, which goes by on a black screen. */
import type * as THREE from 'three';
import { hour, type Info } from '../act';
import type { Life } from '../index';
import { MORNING, Pause } from '../quiet';
/** props/charpai.glb, made as high as a chair */ const Z = 1.25,
  LOW = 0.75;
/** minutes of the clock in a second, on the black screen */ const NIGHT = 240;
export class Room extends Pause {
  walks = false;
  r = 2.4;
  room: [number, number] = [1.9, 1];
  info: Info;
  private inside = false;
  constructor(
    L: Life,
    id: string,
    title: string,
    private price: number,
    private x: number,
    private z: number,
  ) {
    super(L);
    this.info = { id, title, icon: 'bed', note: [`Rest an hour for nothing, or sleep until morning for ${price} afghani.`] };
  }
  find() {
    return this.L.stand(this.info.id, this.x, this.z, true);
  }
  label(): [string] {
    return [`Rest here, ${this.price} afghani a night`];
  }
  get stand() {
    const p = this.w(-0.2, 0, Z - 0.62);
    return { x: p.x, y: p.y, z: p.z, yaw: this.spot.yaw + Math.PI };
  }
  async build(_root: THREE.Group) {
    this.solid(0, 0.24, Z, 0.97, 0.22, 0.4);
    this.person('elder_man', 'The keeper', 1.35, Z + 0.1, Math.PI + 0.35, undefined, 1);
    const bed = await this.prop('charpai', 0, 0, Z);
    if (bed) bed.scale.y = LOW;
  }
  begin() {
    super.begin();
    this.inside = false;
    void this.g.player.play('sit_chair', { loop: true });
    void this.g.ui.say('The keeper', ['Salaam, traveller. Sit. The rooms are clean and the door has a lock.'], undefined, 3);
  }
  tick() {
    const busy = this.flow(),
      g = this.g,
      i = g.input,
      t = g.sky.time;
    if (!busy && this.inside) {
      this.inside = false;
      void g.ui.fade(0, 1.2);
      g.ui.toast([this.info.title], ['You slept well. The keeper has swept the yard already.']);
      return this.L.finish();
    }
    if (!busy) {
      if (i.pressed('KeyE')) this.pass(1, 20);
      else if (i.pressed('KeyQ')) {
        if (this.L.spend(this.price)) {
          this.inside = true;
          this.L.done(this.info.id);
          void g.ui.fade(1, 0.6);
          this.pass((MORNING - t + 24) % 24 || 24, NIGHT);
        } else void g.ui.say('The keeper', ["That is not enough. The bakers pay by the loaf, and they start early."], undefined, 3.2);
      }
    }
    this.L.ui.panel(
      this.inside
        ? null
        : {
            title: [this.info.title],
            note: [`${hour(t)}, energy ${Math.round(this.L.energy)} of 100`],
            main: busy ? undefined : ['E', ['Rest for an hour']],
            keys: busy ? [['X', ['Get up']]] : [['Q', [`Sleep until morning, ${this.price} afghani`]], ['X', ['Leave']]],
          },
    );
  }
  end() {
    super.end();
    if (this.inside) void this.g.ui.fade(0, 0.6);
    this.inside = false;
  }
}
