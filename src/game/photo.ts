import type { Game } from '../core/types';
import { clock } from './free';
/** The free camera: time of day, focal length and blur. The time goes back when the camera comes down. */
export class PhotoMode {
  blur = 1;
  /** keys of the old picture in his hand */ more = '';
  private on = false;
  private shift = 0;
  private hold = 0;
  private froze = false;
  private text = '';
  constructor(
    private g: Game,
    private busy: () => boolean,
  ) {}
  update(dt: number, active: boolean) {
    const g = this.g,
      i = g.input;
    if (active !== this.on) {
      this.on = active;
      i.use = active ? 'photo' : '';
      if (active) {
        this.shift = this.hold = 0;
        this.froze = g.sky.frozen;
      } else {
        if (this.shift) g.sky.set((g.sky.time - this.shift + 48) % 24, true);
        g.sky.frozen = this.froze;
        this.text = '';
      }
    }
    if (!active) return;
    const story = this.busy(),
      d = story ? 0 : (i.down('KeyX') ? 1 : 0) - (i.down('KeyZ') ? 1 : 0);
    if (d) {
      this.hold += dt;
      const h = d * dt * Math.min(2.4, 0.5 + this.hold * 1.4);
      this.shift += h;
      g.sky.frozen = true;
      g.sky.set((g.sky.time + h + 24) % 24, true);
    } else this.hold = 0;
    if (i.pressed('KeyT')) {
      this.blur = (this.blur + 1) % 3;
      g.audio.play('ui_move', { vol: 0.4 });
    }
    if (i.pressed('KeyE')) i.mouse.leftHit = true;
    const mm = 12 / Math.tan((g.camera.fov * Math.PI) / 360),
      t = [`${Math.round(mm)} mm`, clock(g.sky.time), ['Everything sharp', 'Soft background', 'Strong blur'][this.blur]].join(', ');
    if (t + this.more !== this.text) {
      this.text = t + this.more;
      (g.ui as unknown as { photoInfo?(t: string, time: boolean, more: string): void }).photoInfo?.(t, !story, this.more);
    }
  }
  /** After the weather system has set its own wish for the blur. */
  late() {
    if (!this.on) return;
    const f = (this.g.engine as unknown as { focus?: { want: number } }).focus;
    if (f) f.want = [0, 1, 2.4][this.blur];
  }
}
