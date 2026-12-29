/** Keyboard, mouse and gamepad, polled once per frame. */
import { standard } from './keymap';
import { next } from './next';
const PAD: Record<number, string> = {
  0: 'Space',
  1: 'KeyC',
  2: 'KeyF',
  3: 'KeyE',
  8: 'KeyM',
  9: 'Escape',
  10: 'ShiftLeft',
  11: 'KeyV',
  13: 'KeyZ',
  14: 'KeyT',
  15: 'KeyP',
};
/** Extra keys: B leaves work with the hands or looks back in a car, D-pad up turns the hours in the free camera or the radio, LB and RT do what R does, the left stick chooses and aims. */
const PADX: [string, (p: Gamepad, use: string, b: (i: number) => boolean) => boolean][] = [
  ['KeyX', (_p, use, b) => ((use === 'hands' || use === 'car' || use === 'arms') && b(1)) || (use === 'photo' && b(12))],
  ['KeyR', (_p, use, b) => (use === 'hands' && b(7)) || (use === 'car' && b(4)) || (use === 'arms' && b(13)) || (use === 'gun' && b(5)) || (use === 'photo' && b(10))],
  ['Digit1', (_p, use, b) => use === 'gun' && b(14)],
  ['Digit2', (_p, use, b) => use === 'gun' && b(12)],
  ['Digit3', (_p, use, b) => use === 'gun' && b(15)],
  ['Swap', (_p, use, b) => use === 'gun' && b(3)],
  ['KeyN', (_p, use, b) => ((use === 'car' || use === 'arms') && b(12)) || (use === '' && b(4) && b(5))],
  ['KeyQ', (_p, use, b) => (use === 'arms' ? b(3) : b(4))],
  ['KeyH', (_p, use, b) => (use === 'arms' ? b(10) : use !== 'gun' && b(5) && (use !== '' || !b(4)))],
  ['KeyW', (p) => p.axes[1] < -0.55],
  ['KeyS', (p) => p.axes[1] > 0.55],
  ['KeyA', (p) => p.axes[0] < -0.55],
  ['KeyD', (p) => p.axes[0] > 0.55],
];
export class Input {
  /** speed of the right stick from the settings; the mouse has its own */ static pad = 1;
  private keys = new Set<string>();
  private hit = new Set<string>();
  private up = new Set<string>();
  private padKeys = new Set<string>();
  mouse = { dx: 0, dy: 0, wheel: 0, left: false, right: false, leftHit: false, rightHit: false };
  /** Left stick / WASD, y forward. */
  move = { x: 0, y: 0 };
  trigger = { gas: 0, brake: 0 };
  locked = false;
  usingPad = false;
  /** what the extra pad keys are for now */ use: '' | 'hands' | 'photo' | 'gun' = '';
  driving = false;
  /** guns on the roof of the car he drives */ armed = false;
  /** the car he drives can drift: RB holds the drift, and the horn moves to the left stick */ slides = false;
  /** the camera is raised, in a mission or not */ photo = false;
  private padL = false;
  private padR = false;
  /** B has left some work with this press: it does not make him crouch as well */ private left = false;
  private at = 0;
  private rim = 0;
  /** Buttons seen down since the last frame: a short press between two slow frames still counts. */
  private quick = new Set<number>();
  private get gp() {
    return navigator.getGamepads?.().find((g) => g?.connected);
  }
  private hard(p: Gamepad | null | undefined, i: number) {
    const b = p?.buttons[i];
    return !!b && (i === 6 || i === 7 ? b.value > 0.5 : b.pressed);
  }
  /** A controller button, by its standard number. */
  button = (i: number) => this.quick.has(i) || this.hard(this.gp, i);
  constructor(public el: HTMLElement) {
    setInterval(() => {
      const p = this.gp;
      if (p) for (let i = 0; i < p.buttons.length; i++) if (this.hard(p, i)) this.quick.add(i);
    }, 20);
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(e.code)) e.preventDefault();
      const c = standard(e.code);
      if (c) {
        if (!e.repeat) this.hit.add(c);
        this.keys.add(c);
      }
      this.usingPad = false;
    });
    addEventListener('keyup', (e) => {
      const c = standard(e.code);
      if (c) {
        this.keys.delete(c);
        this.up.add(c);
      }
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    });
    el.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.left = true;
        this.mouse.leftHit = true;
      }
      if (e.button === 2) {
        this.mouse.right = true;
        this.mouse.rightHit = true;
      }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (this.locked) {
        /* a quick turn of the hand is more than 200 in one picture; 2500 only a fault of the browser */ const top = next.on ? 2500 : 200;
        this.mouse.dx += Math.max(-top, Math.min(top, e.movementX));
        this.mouse.dy += Math.max(-top, Math.min(top, e.movementY));
      }
    });
    addEventListener(
      'wheel',
      (e) => {
        this.mouse.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (!this.locked) this.raw = false;
      if (this.locked && !this.want) document.exitPointerLock(); /* a map or a menu opened while the browser was still answering */
    });
  }
  private want = false;
  /** the mouse comes as the hand moves it, without the acceleration of the computer; and this browser or computer has no such way */ raw = false;
  private never = false;
  lock() {
    this.want = true;
    if (next.can && (next.on ? !this.never && !this.raw : this.raw || !this.locked)) return void this.plain(next.on);
    if (!this.locked) (this.el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {});
  }
  /** Asked again while the mouse is held the browser only changes the kind: the lock is never lost. */
  private async plain(raw: boolean) {
    try {
      await (this.el.requestPointerLock as (o?: { unadjustedMovement: boolean }) => Promise<void> | undefined)(raw ? { unadjustedMovement: true } : undefined);
      this.raw = raw;
    } catch (e) {
      if (!raw || (e as Error).name !== 'NotSupportedError') return;
      this.never = true;
      /* not when a map has opened while the browser was still answering */ if (this.want && !this.locked) this.lock();
    }
  }
  unlock() {
    this.want = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  /** Key held. Codes are KeyboardEvent.code values. */
  down(code: string) {
    return this.keys.has(code) || this.padKeys.has(code);
  }
  /** Key went down this frame. */
  pressed(code: string) {
    return this.hit.has(code);
  }
  released(code: string) {
    return this.up.has(code);
  }
  /** Went down this frame, and whoever asks after this does not see it any more: one press, one deed. */
  take(code: string) {
    return this.hit.delete(code);
  }
  /** For QA scripts. */
  sim(code: string, on: boolean) {
    if (on) {
      if (!this.keys.has(code)) this.hit.add(code);
      this.keys.add(code);
    } else {
      this.keys.delete(code);
      this.up.add(code);
    }
  }
  poll() {
    const now = performance.now(),
      dt = Math.min(0.05, (now - this.at) / 1000);
    this.at = now;
    const p = this.gp;
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    this.move.x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
    this.move.y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    this.trigger.gas = Math.max(0, this.move.y);
    this.trigger.brake = Math.max(0, -this.move.y);
    if (p) {
      const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v),
        lx = dz(p.axes[0]),
        ly = dz(p.axes[1]);
      /* the thumb that aims: one round dead middle, so that a slanting push stays slanting, slow and fine at first; pushed to the rim for a while it turns faster */ const R0 =
          Math.hypot(p.axes[2], p.axes[3]),
        far = R0 < 0.12 ? 0 : Math.min(1, (R0 - 0.12) / 0.85),
        curve = far ? far ** 1.7 / R0 : 0,
        rx = p.axes[2] * curve,
        ry = p.axes[3] * curve;
      this.rim = far > 0.97 && this.use === 'gun' && !this.mouse.right ? Math.min(1, this.rim + dt / 0.35) : 0;
      if (lx || ly || rx || ry || this.quick.size || p.buttons.some((b) => b.pressed)) this.usingPad = true;
      if (this.usingPad) {
        if (lx || ly) {
          this.move.x = lx;
          this.move.y = -ly;
        }
        const m = this.mouse,
          use = this.photo ? 'photo' : this.use || (this.driving ? (this.armed ? 'arms' : 'car') : '');
        m.dx += rx * 1000 * (1 + 0.8 * this.rim) * dt * Input.pad;
        m.dy += ry * 700 * dt * Input.pad;
        // the triggers are the two mouse buttons on foot: punch, hit hard, take the picture
        const guns = use === 'arms',
          none = use === 'car' || use === 'hands',
          R = !none && this.button(guns ? 5 : 7),
          L = !none && this.button(guns ? 4 : 6);
        if (R !== this.padR) {
          this.padR = m.left = R;
          if (R) m.leftHit = true;
        }
        if (L !== this.padL) {
          this.padL = m.right = L;
          if (L) m.rightHit = true;
        }
        if (use === 'photo') m.wheel += ((p.buttons[4]?.pressed ? 1 : 0) - (p.buttons[5]?.pressed ? 1 : 0)) * dt * 7;
        this.trigger.gas = Math.max(this.trigger.gas, p.buttons[7]?.value ?? 0);
        this.trigger.brake = Math.max(this.trigger.brake, p.buttons[6]?.value ?? 0);
        const key = (c: string, on: boolean) => {
          if (on && !this.padKeys.has(c)) {
            this.hit.add(c);
            this.padKeys.add(c);
          } else if (!on && this.padKeys.delete(c)) this.up.add(c);
        };
        if (!this.button(1)) this.left = false;
        else if (use === 'hands') this.left = true;
        for (const [i, c] of Object.entries(PAD))
          key(
            c,
            this.button(use === 'car' && this.slides && c === 'ShiftLeft' ? 5 : +i) && !(c === 'KeyC' && this.left) && !(use === 'gun' && 'KeyT KeyP'.includes(c)) && !(guns && 'KeyE KeyZ ShiftLeft'.includes(c)),
          );
        for (const [c, f] of PADX) key(c, use === 'car' && this.slides && c === 'KeyH' ? this.button(10) : f(p, use, this.button));
      }
    }
    if (!p || !this.usingPad) this.letGo();
    const l = Math.hypot(this.move.x, this.move.y);
    if (l > 1) {
      this.move.x /= l;
      this.move.y /= l;
    }
  }
  /** The controller is unplugged or put aside: nothing it held stays down. */
  private letGo() {
    for (const c of this.padKeys) this.up.add(c);
    this.padKeys.clear();
    if (this.padL) this.padL = this.mouse.right = false;
    if (this.padR) this.padR = this.mouse.left = false;
  }
  flush() {
    this.hit.clear();
    this.up.clear();
    this.quick.clear();
    const m = this.mouse;
    m.dx = m.dy = m.wheel = 0;
    m.leftHit = m.rightHit = false;
  }
}
