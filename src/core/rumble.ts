/** The controller in the hand answers: knocks of the car, falls, blows given and taken. */
import type { Game } from './types';
type Motor = { playEffect?(k: string, o: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown> };
export function shake(strong: number, weak: number, ms: number) { const p = navigator.getGamepads?.().find((q) => q?.connected), m = (p as unknown as { vibrationActuator?: Motor } | undefined)?.vibrationActuator; void m?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {}); }
export function rumble(g: Game) {
  const on = (s: number, w: number, ms: number) => { if (g.input.usingPad && g.settings.rumble !== false && !g.paused) shake(s, w, ms); };
  g.on('vehicle:crash', ({ v, power }) => { if (v === g.player.vehicle && power > 1.5) on(0.15 + power / 16, 0.3 + power / 14, 90 + Math.min(260, power * 18)); });
  g.on('player:damage', ({ n }) => on(0.25 + n / 40, 0.5, 130 + Math.min(170, n * 5))); g.on('player:punch', ({ hit }) => { if (hit) on(0.2, 0.55, 80); }); g.on('player:land', ({ speed }) => { if (speed > 4) on(speed / 14, speed / 18, 60 + speed * 14); }); g.on('photo', () => on(0, 0.35, 35));
}
