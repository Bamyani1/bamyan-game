/** The list of the bus station: he picks where the minivan goes, or where he drives. */
import type { Pair } from '../../core/read';
import type { Game } from '../../core/types';
import type { Panel } from '../../ui/panel';
import { called, RIDES, type Ride } from './rides';
export class Choice {
  open = false;
  sel = 0;
  constructor(
    private g: Game,
    private off: () => boolean,
    private go: (r: Ride) => void,
  ) {}
  show() {
    this.open = true;
    this.g.player.setControl(false);
    this.pad('hands');
    this.draw();
  }
  private click() {
    this.g.audio.play('ui_click', { vol: 0.4 });
  }
  private shut() {
    this.open = false;
    this.pad('');
    this.panel(null);
  }
  private pad(use: '' | 'hands') {
    (this.g.input as unknown as { use: string }).use = use;
  }
  private panel(p: Panel | null) {
    (this.g.ui as unknown as { panel(p: Panel | null): void }).panel(p);
  }
  /** False once it was closed by something else that has begun: control is then not given back here if that something holds it. */
  update() {
    const g = this.g,
      i = g.input;
    if (this.off()) {
      this.shut();
      if (!g.missions.active && g.player.state === 'scripted') g.player.setControl(true);
      return false;
    }
    const d = i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : i.pressed('KeyW') || i.pressed('ArrowUp') ? -1 : 0;
    if (d) {
      this.sel = (this.sel + d + RIDES.length) % RIDES.length;
      this.click();
    }
    if (i.pressed('KeyX')) {
      this.click();
      this.shut();
      g.player.setControl(true);
      return true;
    }
    if (i.pressed('KeyE')) {
      this.click();
      this.shut();
      this.go(RIDES[this.sel]);
      return true;
    }
    this.draw();
    return true;
  }
  private draw() {
    const R = RIDES[this.sel],
      car = !!this.g.player.vehicle,
      keys: [string, Pair][] = [
        ['W S', ['Choose', 'انتخاب کن']],
        ['X', ['Leave', 'برو']],
      ];
    this.panel({
      title: ['Bus station', 'ترمینل'],
      note: [R.tip],
      rows: RIDES.map((r) => ({ t: r.en, fa: this.g.settings.dari ? r.fa || undefined : undefined, r: `${r.km} km` })),
      sel: this.sel,
      main: ['E', [car ? `Drive to ${called(R.en)} in your car` : `Ride to ${called(R.en)} in a minivan`]],
      keys,
    });
  }
}
