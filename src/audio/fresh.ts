import { link } from '../combat/view/link';
import { next } from '../core/next';
import type { Game, Npc, Surface, V3 } from '../core/types';
import type { Close } from './close';
import type { Mixer } from './mixer';

type Gait = 'crouch' | 'walk' | 'run' | 'sprint';
/** The ground may say more than the map does: bags and roofs of the test place. */
type Ground = Surface | 'bags' | 'roof' | 'mud' | 'snow' | 'carpet';
const SOFT = /^(dirt|grass|gravel|mud|snow|bags|roof)$/,
  WOOD = /^(wood|roof)$/;
/** How loud, over all grounds, and how much of the high tones is left. */
const GAIT: Record<Gait, [vol: number, top: number]> = { crouch: [0.14, 1500], walk: [0.35, 9000], run: [0.6, 20000], sprint: [1.05, 20000] };
/** Calls that cannot wait until another voice is done. */
const URGENT = /^(seen|flank|grenade|help)$/;
/** A sound of others at `d` metres: `near` is its level at 10 m, and it falls by half as many decibels as in nature, so that a man at 20 m is still there. */
const carry = (d: number, near: number, k = 0.5) => near * Math.pow(10 / Math.max(3, d), k);

/** Test fight, new version: the men round him are heard, his own steps say how he moves, and nothing plays that nobody made. */
export class Fresh {
  private men = new Map<string, { x: number; z: number; t: number }>();
  private left = false;
  private landed = -9;
  private voiceT = 0;
  private spoke = new Map<string, number>();
  constructor(
    private g: Game,
    private m: Mixer,
    private c: Close,
  ) {
    g.on('body:move', (e) => {
      if (next.on) this.body(e.kind, e.surface, e.hard);
    });
    // Steps, shots and calls of the three nearest men come before everything else.
    m.rank = (name, x, z, prio) => {
      if (/^(call|gun_)/.test(name)) return name.endsWith('_tail') ? 5 : name.endsWith('_far') ? 9 : 10;
      if (name === 'foe_ak') return 10;
      if (!/^(foe_|step_|run_)/.test(name)) return prio;
      const now = g.time,
        d = Math.hypot(x - m.lx, z - m.lz);
      let nearer = 0;
      for (const [k, q] of this.men) {
        if (now - q.t > 2.5) this.men.delete(k);
        else if (Math.hypot(q.x - m.lx, q.z - m.lz) < d - 0.3) nearer++;
      }
      return nearer < 3 ? 9 : 6;
    };
  }
  private who(p: V3) {
    let best: Npc | null = null,
      b = 0.8;
    for (const n of this.g.npcs?.list ?? []) {
      const d = Math.hypot(n.position.x - p.x, n.position.z - p.z);
      if (d < b) {
        b = d;
        best = n;
      }
    }
    return best;
  }
  step(e: { pos: V3; surface: Surface; run: boolean; player: boolean; gait?: Gait }, ground: string) {
    if (e.player) return this.mine(e.gait ?? (e.run ? 'run' : 'walk'), ground as Ground);
    const m = this.m,
      p = e.pos,
      d = m.dist(p.x, p.y, p.z);
    if (d > 26) return;
    const n = this.who(p),
      foe = !!(n as unknown as { foe?: boolean } | null)?.foe,
      key = n?.id ?? (n ? 'n' + this.g.npcs.list.indexOf(n) : `${Math.round(p.x)},${Math.round(p.z)}`);
    this.men.set(key, { x: p.x, z: p.z, t: this.g.time });
    const wet = ground === 'water',
      name = wet
        ? e.run
          ? 'run_water'
          : 'step_water'
        : foe
          ? (e.run ? 'foe_run' : 'foe_step') + (SOFT.test(ground) ? '_soft' : '')
          : (e.run ? 'run_' : 'step_') + ground;
    const v = carry(d, foe ? 0.62 : 0.9) * (0.92 + Math.random() * 0.16) * Math.min(1, (27 - d) / 3);
    m.shot(name, v, e.run ? 1.01 : 0.97, true, p.x, p.y, p.z, d + 1, 0, m.air(d, 7));
  }
  private mine(gait: Gait, ground: Ground) {
    const c = this.c,
      quick = gait === 'run' || gait === 'sprint',
      [vol, top] = GAIT[gait],
      name = ground === 'bags' ? 'own_step_bags' : ground === 'roof' ? 'own_step_roof' : (quick ? 'run_' : 'step_') + ground;
    this.left = !this.left;
    const side = this.left ? -0.14 : 0.14,
      v = vol * (0.93 + Math.random() * 0.14);
    c.sound(this.m.known(name), { vol: v, top, side, rate: gait === 'sprint' ? 1.03 : gait === 'crouch' ? 0.95 : 1 });
    c.sound('cloth', { vol: gait === 'sprint' ? 0.9 : gait === 'run' ? 0.5 : gait === 'walk' ? 0.25 : 0.12, side: -side });
    if (gait === 'sprint' && link.gun.out) c.play('own_ak_rattle');
  }
  private body(kind: 'vault' | 'climb' | 'land' | 'kneel' | 'slide', surface: Surface, hard: number) {
    const c = this.c,
      ground = surface as Ground,
      s = (n: string, vol: number, delay = 0, side = 0) => c.sound(n, { vol, delay, side }),
      drop = ground === 'wood' ? 'own_drop_wood' : SOFT.test(ground) ? 'own_drop_soft' : 'own_drop';
    if (kind === 'vault') {
      s('own_hand', 1, 0, -0.25);
      s('own_haul', 0.9, 0.04);
      s('own_hand', 0.6, 0.13, 0.2);
    } else if (kind === 'climb') {
      s('own_hand', 0.9, 0, -0.25);
      s('own_hand', 0.8, 0.16, 0.25);
      s('own_haul', 1.1, 0.12);
    } else if (kind === 'land') {
      this.landed = this.g.time;
      s(drop, 0.45 + 0.75 * hard);
      if (ground === 'bags') s('own_step_bags', 0.9);
      if (WOOD.test(ground) || hard > 0.4) s('own_haul', 0.4 + 0.5 * hard, 0.03);
      if (hard > 0.65) s('hurt', 0.5);
    } else if (kind === 'kneel') {
      s('own_haul', 0.35, 0);
      s(drop, 0.2 + 0.2 * hard, 0.14, 0.1);
    } else {
      s('own_haul', 1);
      s('scuff', 0.9);
    }
  }
  /** The old message of a landing, for whoever sends only that one. */
  land(speed: number, ground: string) {
    const t = this.g.time;
    setTimeout(() => {
      if (next.on && t - this.landed > 0.2) this.body('land', ground as Surface, Math.min(1, Math.max(0, (speed - 1.5) / 7)));
    }, 40);
  }
  /** A shout goes over everything but his own gun, and nothing holds it back but the same man's last one. */
  cry(who: { id: string; position: V3; person?: { model: string } }, cry: string, name: string, k: number) {
    const t = this.g.time,
      p = who.position,
      m = this.m,
      hot = URGENT.test(cry);
    if (who.person?.model.startsWith('woman') || (!hot && t < this.voiceT) || t < (this.spoke.get(who.id) ?? 0)) return;
    let h = 0;
    for (const c of who.id) h = (h * 31 + c.charCodeAt(0)) | 0;
    const d = m.dist(p.x, p.y + 1.5, p.z);
    this.spoke.set(who.id, t + (hot ? 2.2 : 4));
    if (this.spoke.size > 60) this.spoke.clear();
    this.voiceT = t + 0.9;
    m.shot(name, carry(d, 1.75 * k, 0.4), 0.88 + (Math.abs(h) % 9) * 0.024, true, p.x, p.y + 1.5, p.z, d + 1, 0, m.air(d, 14));
  }
  reset() {
    this.men.clear();
    this.spoke.clear();
    this.voiceT = 0;
    this.landed = -9;
  }
}
