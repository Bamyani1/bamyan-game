import { link } from '../combat/view/link';
import type { Game, Npc, Surface, V3 } from '../core/types';
import type { Close } from './close';
import type { Mixer } from './mixer';
import { own } from './sounds';

type Gait = 'crouch' | 'walk' | 'run' | 'sprint';
/** The ground may say more than the map does. */
type Ground = Surface | 'mud' | 'snow' | 'carpet';
const SOFT = /^(dirt|grass|gravel|mud|snow|bags|roof)$/,
  WOOD = /^(wood|roof)$/;
/** At which speeds, m/s, how loud over all grounds, and how much his clothes and his backpack move with it. */
const PACE = [
  [0, 0.18, 0.12, 0],
  [1.5, 0.35, 0.25, 0.14],
  [4.2, 0.72, 0.6, 0.5],
  [6, 1.15, 0.95, 0.95],
];
const pace = (v: number, k: number) => {
  const i = v < 1.5 ? 1 : v < 4.2 ? 2 : 3,
    [a, b] = [PACE[i - 1], PACE[i]];
  return a[k] + (b[k] - a[k]) * Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])));
};
const USUAL: Record<Gait, number> = { crouch: 1.5, walk: 1.5, run: 4.2, sprint: 6 };
/** Calls that cannot wait until another voice is done. */
const URGENT = /^(seen|flank|grenade|help)$/;
/** So many passers-by are heard walking, the nearest ones; more only patter. In a big city only whoever goes by close. */
const WALKERS = 3;
/** A shout in the open: 4.7 dB less at 12 m than at 5, another 5.6 dB less at 25 m, and its high tones die on the way. */
const METAL = /^warn_(grenade|load|mag|flank|help)$/,
  /** a whistle and a radio are made to carry: beyond 12 m they lose half as much */ FAR = /^warn_(flank|help)$/,
  shout = (d: number, far = false) => 1.55 * Math.pow(12 / Math.max(5, d), d < 12 ? 0.62 : far ? 0.4 : 0.88),
  dull = (d: number) => Math.max(1400, 12000 * Math.pow(5 / Math.max(5, d), 1.15));
/** A sound of others at `d` metres: `near` is its level at 10 m, and it falls by half as many decibels as in nature, so that a man at 20 m is still there. */
const carry = (d: number, near: number, k = 0.5) => near * Math.pow(10 / Math.max(3, d), k);

/** The men round him are heard, his own steps say how he moves, and nothing plays that nobody made. */
export class Fresh {
  private men = new Map<string, { x: number; z: number; t: number; foe: boolean; n: number }>();
  private left = false;
  private landed = -9;
  /** when he was last heard panting */ panted = -9;
  private voiceT = 0;
  private spoke = new Map<string, number>();
  constructor(
    private g: Game,
    private m: Mixer,
    private c: Close,
  ) {
    g.on('body:move', (e) => {
      this.body(e.kind, e.surface, e.hard);
    });
    g.on('body:breath', ({ out, hard }) => this.breath(out, hard));
    // Steps, shots and calls of the three nearest men come before everything else.
    m.rank = (name, x, z, prio) => {
      if (/^(call|warn_|gun_)/.test(name)) return name.endsWith('_tail') ? 5 : name.endsWith('_far') ? 9 : 10;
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
  who(p: V3) {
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
  /** the big city he is in: people few there, or a thick crowd */ din: (() => { thick: number; roof: number; hill: number } | null) | null = null;
  step(e: { pos: V3; surface: Surface; run: boolean; player: boolean; gait?: Gait; v?: number }, ground: string) {
    if (e.player) return this.mine(e.gait ?? (e.run ? 'run' : 'walk'), ground as Ground, e.v);
    const m = this.m,
      p = e.pos,
      d = m.dist(p.x, p.y, p.z);
    if (d > 26) return;
    const n = this.who(p),
      foe = !!(n as unknown as { foe?: boolean } | null)?.foe,
      key = n?.id ?? (n ? 'n' + this.g.npcs.list.indexOf(n) : `${Math.round(p.x)},${Math.round(p.z)}`);
    const now = this.g.time,
      din = foe ? null : this.din?.(),
      /* an open bazaar street is full of feet */ full = !!din && din.thick > 0.6 && din.roof < 0.5;
    if (din && d > (full ? 11 : 4.5 + 3 * din.thick)) return;
    /* up on the hill the wind is louder than anybody's feet */ if (din && din.hill > 0.5) return;
    if (!foe) {
      let nearer = 0;
      for (const [k, q] of this.men) if (k !== key && !q.foe && now - q.t < 1.5 && Math.hypot(q.x - m.lx, q.z - m.lz) < d) nearer++;
      if (nearer >= (full ? 3 : din ? 1 : WALKERS)) return;
    }
    const n0 = this.men.get(key)?.n ?? 0;
    this.men.set(key, { x: p.x, z: p.z, t: now, foe, n: n0 + 1 });
    /* whoever stays about him is no longer listened to */ if (din && n0 > 7 + 10 * din.thick) return;
    const wet = ground === 'water',
      name = wet
        ? e.run
          ? 'run_water'
          : 'step_water'
        : foe
          ? (e.run ? 'foe_run' : 'foe_step') + (SOFT.test(ground) ? '_soft' : '')
          : (e.run ? 'run_' : 'step_') + ground;
    const v = carry(d, foe ? 0.62 : din ? full ? 0.45 : 0.4 - 0.18 * din.thick : 0.52) * (0.92 + Math.random() * 0.16) * Math.min(1, (27 - d) / 3);
    m.shot(name, v, e.run ? 1.01 : 0.97, true, p.x, p.y, p.z, d + 1, 0, m.air(d, 7));
  }
  private mine(gait: Gait, ground: Ground, v = USUAL[gait]) {
    const c = this.c,
      low = gait === 'crouch',
      quick = gait === 'run' || gait === 'sprint',
      name = ground === 'bags' ? 'own_step_bags' : ground === 'roof' ? 'own_step_roof' : (quick ? 'run_' : 'step_') + ground,
      /* he makes room for whoever speaks */ room = this.m.talks ? 0.5 : 1,
      weight = low ? 0 : Math.max(0, pace(v, 1) - 0.6) * 0.75,
      some = () => 0.85 + Math.random() * 0.3;
    this.left = !this.left;
    const side = this.left ? -0.14 : 0.14;
    c.sound(this.m.known(name), {
      vol: (low ? 0.14 : pace(v, 1)) * (0.93 + Math.random() * 0.14) * (this.m.talks ? 0.75 : 1),
      top: low ? 1500 : quick ? 20000 : 9000,
      side,
      rate: low ? 0.95 : 1,
    });
    if (weight > 0 && ground !== 'water') c.sound('land', { vol: weight * room, top: 260, side });
    c.sound('cloth', { vol: (low ? 0.12 : pace(v, 2)) * room, side: -side });
    /* the backpack comes down after him */ if (this.g.player.pack) c.sound('gear', { vol: (low ? 0.06 : pace(v, 3)) * some() * room, delay: 0.035, top: 7000 });
    if (gait === 'sprint' && link.gun.out) c.play('own_ak_rattle');
  }
  /** In and out while he pants, louder and quicker the harder he does; almost gone while somebody speaks. */
  private breath(out: boolean, hard: number) {
    const v = (0.3 + 1.1 * hard) * (this.m.talks ? 0.35 : 1) * (0.9 + Math.random() * 0.2);
    this.panted = this.g.time;
    this.c.sound(own(this.g.player.who, out ? 'breath' : 'breath_in'), { vol: out ? v : v * 0.5, rate: out ? 0.94 + 0.12 * hard : 1 + 0.35 * hard, top: 5000 + 7000 * hard });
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
      if (hard > 0.65) s(own(this.g.player.who, 'hurt'), 0.5);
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
      if (t - this.landed > 0.2) this.body('land', ground as Surface, Math.min(1, Math.max(0, (speed - 1.5) / 7)));
    }, 40);
  }
  /** A shout goes over everything but his own gun, and nothing holds it back but the same man's last one. `now`: its text stands on the screen, somebody else has chosen it. */
  cry(who: { id: string; position: V3; person?: { model: string } }, cry: string, name: string, k: number, now = false) {
    const t = this.g.time,
      p = who.position,
      m = this.m,
      hot = URGENT.test(cry);
    if (who.person?.model.startsWith('woman') || (!now && ((!hot && t < this.voiceT) || t < (this.spoke.get(who.id) ?? 0)))) return;
    let h = 0;
    for (const c of who.id) h = (h * 31 + c.charCodeAt(0)) | 0;
    const d = m.dist(p.x, p.y + 1.5, p.z);
    this.spoke.set(who.id, t + (hot ? 2.2 : 4));
    if (this.spoke.size > 60) this.spoke.clear();
    this.voiceT = t + 0.9;
    const rate = 0.88 + (Math.abs(h) % 9) * 0.024;
    if (name.startsWith('warn_')) m.shot(name, shout(d, FAR.test(name)) * k, 0.93 + (Math.abs(h) % 9) * 0.0175, true, p.x, p.y + 1.5, p.z, d + 1, 0, Math.min(20000, dull(d) * (METAL.test(name) ? 2.2 : 1)));
    else m.shot(name, carry(d, 1.75 * k, 0.4), rate, true, p.x, p.y + 1.5, p.z, d + 1, 0, m.air(d, 14));
  }
  reset() {
    this.men.clear();
    this.spoke.clear();
    this.voiceT = 0;
    this.landed = -9;
  }
}
