/** The controller in the hand answers: knocks of the car, falls, blows given and taken, his own shots, blasts near him. */
import type { Game } from './types';
type Motor = { playEffect?(k: string, o: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown> };
export function shake(strong: number, weak: number, ms: number) {
  const p = navigator.getGamepads?.().find((q) => q?.connected),
    m = (p as unknown as { vibrationActuator?: Motor } | undefined)?.vibrationActuator;
  void m?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {});
}
export function rumble(g: Game) {
  const on = (s: number, w: number, ms: number) => {
    if (g.input.usingPad && g.settings.rumble !== false && !g.paused) shake(s, w, ms);
  };
  /* the road in the hands: loose ground under the wheels and sliding tyres */ setInterval(() => {
    const v = g.player?.vehicle;
    if (!v || typeof v.speed !== 'number') return;
    const loose = v.surface !== 'asphalt' && v.surface !== 'wood',
      weak = Math.min(0.5, (v.skid || 0) * 0.45 + (loose ? Math.min(1, Math.abs(v.speed) / 22) * 0.16 : 0));
    if (weak > 0.04) on(0, weak, 140);
  }, 120);
  g.on('vehicle:crash', ({ v, power }) => {
    if (v === g.player.vehicle && power > 1.5) on(0.15 + power / 16, 0.3 + power / 14, 90 + Math.min(260, power * 18));
  });
  g.on('player:damage', ({ n }) => on(0.25 + n / 40, 0.5, 130 + Math.min(170, n * 5)));
  g.on('player:punch', ({ hit }) => {
    if (hit) on(0.2, 0.55, 80);
  });
  g.on('player:land', ({ speed }) => {
    if (speed > 4) on(speed / 14, speed / 18, 60 + speed * 14);
  });
  g.on('photo', () => on(0, 0.35, 35));
  g.on('mission:fail', () => on(0.55, 0.3, 240));
  g.on('mission:pass', () => on(0.1, 0.45, 140));
  /* guns have no event of their own, but every shot and every blast goes through the mixer with its place: a shot from his own hands kicks, a blast shakes by its distance, a bullet that passes ticks */
  const play = g.audio.play.bind(g.audio),
    HARD: Record<string, number> = {
      gun_m82: 1,
      gun_shotgun: 0.9,
      gun_pump: 0.85,
      gun_m24: 0.8,
      gun_heavy: 0.75,
      gun_long: 0.7,
      gun_rifle: 0.7,
      gun_machine: 0.55,
      gun_scar: 0.55,
      gun_pistol: 0.35,
      gun_mp5: 0.3,
    },
    SOFT = new Set(['gun_up', 'gun_down', 'gun_aim', 'gun_ready']);
  g.audio.play = (name, o) => {
    play(name, o);
    const p = o?.pos;
    if (!p || !g.input.usingPad) return;
    const P = g.player.position,
      d = Math.hypot(p.x - P.x, p.y - P.y, p.z - P.z);
    if (name === 'blast' || name === 'blast_small') {
      const r = name === 'blast' ? 60 : 28,
        k = d < r ? (1 - d / r) ** 1.5 : 0;
      if (k > 0.03) on(k, 0.2 + 0.8 * k, 140 + 380 * k);
    } else if (name === 'gun_dry') {
      if (d < 2.6) on(0, 0.18, 25);
    } else if (name.startsWith('gun_') && !SOFT.has(name)) {
      if (d < 2.6) {
        const k = HARD[name] ?? 0.45;
        on(k, 0.25 + 0.5 * k, 45 + 70 * k);
      }
    } else if (name === 'bullet_by' && d < 5) on(0, 0.3, 40);
  };
}
