/** Keyboard, mouse and gamepad, polled once per frame. */
const PAD: Record<number, string> = { 0: 'Space', 1: 'KeyC', 2: 'KeyF', 3: 'KeyE', 4: 'KeyQ', 5: 'KeyH', 8: 'KeyM', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyV', 13: 'KeyZ', 14: 'KeyT', 15: 'KeyP' };
/** Extra keys: B leaves work with the hands or looks back in a car, D-pad up turns the hours in the free camera or the radio, LB and RT do what R does, the left stick chooses and aims. */
const PADX: [string, (p: Gamepad, use: string) => boolean][] = [['KeyX', (p, use) => ((use === 'hands' || use === 'car') && !!p.buttons[1]?.pressed) || (use === 'photo' && !!p.buttons[12]?.pressed)], ['KeyR', (p, use) => (use === 'hands' && (p.buttons[7]?.value ?? 0) > 0.5) || (use === 'car' && !!p.buttons[4]?.pressed)], ['KeyN', (p, use) => use === 'car' && !!p.buttons[12]?.pressed], ['KeyW', (p) => p.axes[1] < -0.55], ['KeyS', (p) => p.axes[1] > 0.55], ['KeyA', (p) => p.axes[0] < -0.55], ['KeyD', (p) => p.axes[0] > 0.55]];
export class Input {
  private keys = new Set<string>(); private hit = new Set<string>(); private up = new Set<string>(); private padKeys = new Set<string>();
  mouse = { dx: 0, dy: 0, wheel: 0, left: false, right: false, leftHit: false, rightHit: false };
  /** Left stick / WASD, y forward. */
  move = { x: 0, y: 0 }; trigger = { gas: 0, brake: 0 }; locked = false; usingPad = false; /** what the extra pad keys are for now */ use: '' | 'hands' | 'photo' = ''; driving = false; /** the camera is raised, in a mission or not */ photo = false; private padL = false; private padR = false; private at = 0;
  constructor(public el: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'text') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.hit.add(e.code); this.keys.add(e.code); this.usingPad = false; });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.up.add(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    el.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouse.left = true; this.mouse.leftHit = true; } if (e.button === 2) { this.mouse.right = true; this.mouse.rightHit = true; } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.locked) { this.mouse.dx += Math.max(-200, Math.min(200, e.movementX)); this.mouse.dy += Math.max(-200, Math.min(200, e.movementY)); } });
    addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
  }
  lock() { if (!this.locked) (this.el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  /** Key held. Codes are KeyboardEvent.code values. */
  down(code: string) { return this.keys.has(code) || this.padKeys.has(code); }
  /** Key went down this frame. */
  pressed(code: string) { return this.hit.has(code); }
  released(code: string) { return this.up.has(code); }
  /** For QA scripts. */
  sim(code: string, on: boolean) { if (on) { if (!this.keys.has(code)) this.hit.add(code); this.keys.add(code); } else { this.keys.delete(code); this.up.add(code); } }
  poll() {
    const now = performance.now(), dt = Math.min(0.05, (now - this.at) / 1000); this.at = now;
    const p = navigator.getGamepads?.().find((g) => g?.connected); const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    this.move.x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); this.move.y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    this.trigger.gas = Math.max(0, this.move.y); this.trigger.brake = Math.max(0, -this.move.y);
    if (p) {
      const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v), look = (v: number) => { const a = Math.abs(v); return a ? Math.sign(v) * ((a - 0.16) / 0.84) ** 1.6 : 0; };
      const lx = dz(p.axes[0]), ly = dz(p.axes[1]), rx = dz(p.axes[2]), ry = dz(p.axes[3]);
      if (lx || ly || rx || ry || p.buttons.some((b) => b.pressed)) this.usingPad = true;
      if (this.usingPad) {
        if (lx || ly) { this.move.x = lx; this.move.y = -ly; }
        const m = this.mouse, use = this.photo ? 'photo' : this.use || (this.driving ? 'car' : ''); m.dx += look(rx) * 1000 * dt; m.dy += look(ry) * 700 * dt;
        // the triggers are the two mouse buttons on foot: punch, hit hard, take the picture
        const R = use !== 'car' && use !== 'hands' && (p.buttons[7]?.value ?? 0) > 0.5, L = use !== 'car' && use !== 'hands' && (p.buttons[6]?.value ?? 0) > 0.5; if (R !== this.padR) { this.padR = m.left = R; if (R) m.leftHit = true; } if (L !== this.padL) { this.padL = m.right = L; if (L) m.rightHit = true; }
        if (use === 'photo') m.wheel += ((p.buttons[4]?.pressed ? 1 : 0) - (p.buttons[5]?.pressed ? 1 : 0)) * dt * 7;
        this.trigger.gas = Math.max(this.trigger.gas, p.buttons[7]?.value ?? 0); this.trigger.brake = Math.max(this.trigger.brake, p.buttons[6]?.value ?? 0);
        const key = (c: string, on: boolean) => { if (on && !this.padKeys.has(c)) { this.hit.add(c); this.padKeys.add(c); } else if (!on && this.padKeys.delete(c)) this.up.add(c); }; for (const [i, c] of Object.entries(PAD)) key(c, !!p.buttons[+i]?.pressed); for (const [c, f] of PADX) key(c, f(p, use));
      }
    }
    const l = Math.hypot(this.move.x, this.move.y); if (l > 1) { this.move.x /= l; this.move.y /= l; }
  }
  flush() { this.hit.clear(); this.up.clear(); const m = this.mouse; m.dx = m.dy = m.wheel = 0; m.leftHit = m.rightHit = false; }
}
