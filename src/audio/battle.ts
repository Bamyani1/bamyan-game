import * as THREE from 'three';
import type { Game } from '../core/types';
import { ATTACK } from '../combat/calls';
import type { Cry, Fighter, Soldier } from '../combat/types';
import { partOne, type Action } from './action';
import type { Fresh } from './fresh';
import type { Mixer } from './mixer';
import { own } from './sounds';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
declare module '../core/types' {
  interface Events {
    /** `text` empty: only the sound of the warning; `sound`: another one than his cry has */ 'combat:call': { by: Soldier; cry: string; text: string; hot: boolean; sound?: string };
  }
}
type Voice = [string, number];
/** Which cry of the fight is which voice. */
const VOICE: Record<Cry, Voice> = {
  who: ['call', 0.8],
  seen: ['call_long', 1],
  lost_him: ['call', 0.7],
  help: ['call_long', 1],
  flank: ['call', 0.9],
  cover_me: ['call', 1],
  grenade: ['call_long', 1.1],
  back: ['call_long', 0.9],
  clear: ['call', 0.8],
  loading: ['call', 0.7],
  down: ['call', 0.7],
};
/** What the enemy's soldiers call: a sound without words for each, never used for anything else, and never for a friend. Two names: two kinds of men. */
const WARN: Record<string, [name: string | [string, string], vol: number]> = {
  seen: [['warn_seen', 'warn_seen_b'], 1],
  flank: ['warn_flank', 1.1],
  near: ['warn_near', 1.05],
  close: [['warn_close', 'warn_close_b'], 1],
  cover_me: ['warn_covers', 1.1],
  grenade: ['warn_grenade', 1.8],
  run: ['warn_run', 1.05],
  hold: ['warn_hold', 1.1],
  back: ['warn_back', 1.1],
  loading: ['warn_load', 1.4],
  help: ['warn_help', 1],
  down: ['warn_down', 1.1],
  give_up: ['warn_quit', 1.2],
  wolf: ['warn_run', 1.1],
  who: ['warn_who', 0.8],
  lost_him: ['warn_who', 0.7],
  search: ['warn_search', 0.75],
  clear: ['warn_clear', 0.8],
};
const warn = (by: { id: string }, cry: string): Voice | undefined => {
  const w = WARN[cry];
  return w && [typeof w[0] === 'string' ? w[0] : w[0][by.id.charCodeAt(by.id.length - 1) & 1], w[1]];
};
const FAR = ['gun_auto', 'gun_machine', 'gun_m4'];
type Body = Fighter & { person?: { model: string } };

/** The battle round the player, beyond the guns themselves: other fighting far off, men calling, cases on the ground, his own heart and breath. */
export class Battle {
  private called = false;
  private war = 0;
  private burst: { name: string; p: THREE.Vector3; left: number; t: number; gap: number } | null = null;
  private next = 3;
  private boom = 6;
  private side = Math.random() * 6.28;
  private painT = 0;
  private beat = 0;
  private puff = 0;
  private due: { t: number; p: THREE.Vector3; big: boolean }[] = [];
  constructor(
    private g: Game,
    private m: Mixer,
    private act: Action,
    private fresh: Fresh,
  ) {
    g.on('combat:cry', ({ by, cry }) => {
      const v = (by.side === 'them' && warn(by, cry)) || VOICE[cry];
      if (v && !(this.called && by.side === 'them')) this.fresh.cry(by as Body, cry, v[0], v[1]);
    });
    // the voice comes with the text; from the first one on the bare cries of the enemy are no longer spoken
    g.on('combat:call', ({ by, cry, sound }) => {
      /* a friend's shout does not hide an attack */ if (g.audio.voices?.busy(true) && !ATTACK.includes(cry)) return;
      const w = warn(by, cry) ?? VOICE.who,
        v: Voice = sound ? [sound, w[1]] : w;
      this.called = true;
      this.fresh.cry(by as Body, cry, v[0], v[1], true);
    });
    g.on('combat:hurt', ({ who, struck }) => {
      if (who.id === 'player' || who.beast || g.time < this.painT || (struck !== 'down' && Math.random() < 0.4)) return;
      this.painT = g.time + 0.35;
      this.voice(who, 'call_hurt', struck === 'down' ? 1 : 0.7);
    });
    // a rifle throws its case out at once, others when they are worked
    g.on('combat:shot', ({ by, at, gun }) => {
      if (!by || !gun?.kind || this.due.length > 8 || this.due[this.due.length - 1]?.t > g.time + 0.52 || m.dist(at.x, at.y, at.z) > 14) return;
      const late = gun.fire === 'bolt' || gun.kind === 'shotgun' ? 1.1 : 0.5;
      this.due.push({ t: g.time + late + rnd(0, 0.12), p: by.position.clone(), big: gun.kind === 'machine' || gun.kind === 'sniper' });
    });
  }
  private get tale() {
    return partOne(this.g.missions?.active);
  }
  private voice(who: Fighter, name: string, vol: number) {
    if ((who as Body).person?.model.startsWith('woman')) return false;
    let h = 0;
    for (const c of who.id) h = (h * 31 + c.charCodeAt(0)) | 0;
    const p = who.position;
    return this.m.shot(name, vol, 0.88 + (Math.abs(h) % 9) * 0.024, true, p.x, p.y + 1.5, p.z);
  }
  /** Bursts from other streets, always from about the same side, answered now and then. */
  private far(dt: number, inside: boolean) {
    const k = this.act.guns ? this.act.now : null,
      want = this.act.front ?? (k === 'fight' || k === 'escape' ? 0.6 : k === 'seen' ? 0.2 : 0);
    this.war += (want - this.war) * Math.min(1, dt / 4);
    const w = this.war,
      m = this.m;
    if (w < 0.06) return;
    const b = this.burst;
    if (b) {
      if ((b.t -= dt) <= 0) {
        b.t = b.gap * rnd(0.95, 1.08);
        const v = w * (inside ? 0.35 : 0.8);
        m.shot(b.name + '_far', v, 0.97, true, b.p.x, b.p.y, b.p.z, 170, 0, inside ? 500 : 1500);
        if (--b.left <= 0) {
          m.shot(b.name + '_tail', v * 0.8, 0.95, true, b.p.x, b.p.y, b.p.z, 170, 0, inside ? 500 : 1300);
          this.burst = null;
        }
      }
    } else if ((this.next -= dt) <= 0) {
      this.next = rnd(1.5, 5) / Math.max(0.3, w);
      this.side += rnd(-0.25, 0.25);
      const a = this.side + (Math.random() < 0.3 ? rnd(0.5, 1) : 0),
        d = rnd(320, 520),
        x = m.lx + Math.sin(a) * d,
        z = m.lz + Math.cos(a) * d,
        one = Math.random() < 0.3;
      this.burst = {
        name: one ? 'gun_rifle' : FAR[(Math.random() * FAR.length) | 0],
        p: new THREE.Vector3(x, this.g.world.heightAt(x, z) + 3, z),
        left: one ? 1 + ((Math.random() * 3) | 0) : 3 + ((Math.random() * 6) | 0),
        t: 0,
        gap: one ? rnd(1.2, 2.2) : 0.1,
      };
    }
    if ((this.boom -= dt * w) <= 0) {
      this.boom = rnd(8, 18);
      const a = this.side + rnd(-0.5, 0.5),
        x = m.lx + Math.sin(a) * 600,
        z = m.lz + Math.cos(a) * 600;
      m.shot('blast_far', 0.5 * w, 0.9, true, x, this.g.world.heightAt(x, z), z, undefined, 0, inside ? 300 : 900);
    }
  }
  /** Below half his strength he hears his heart; when it is worse, his breath. */
  private body(dt: number) {
    const P = this.g.player,
      h = P.health / P.maxHealth;
    if (!(h > 0 && h <= 0.5) || P.state === 'dead') return;
    const k = 1 - h / 0.5,
      p = P.position;
    if ((this.beat -= dt) <= 0) {
      this.beat = 0.92 - 0.38 * k;
      this.m.shot('heart', 0.35 + 0.65 * k, 1, false);
    }
    if (h < 0.36 && this.g.time - this.fresh.panted > 2.5 && (this.puff -= dt) <= 0) {
      this.puff = rnd(1.9, 2.4) - 0.5 * k;
      this.m.shot(own(P.who, 'breath_hard'), 0.5 + 0.5 * k, 1, true, p.x, p.y + 1.6, p.z);
    }
  }
  reset() {
    this.due.length = 0;
    this.burst = null;
    this.war = this.painT = 0;
  }
  update(dt: number, inside: boolean) {
    const t = this.g.time;
    while (this.due.length && this.due[0].t <= t) {
      const q = this.due.shift()!;
      this.m.shot('shell', q.big ? 0.9 : 0.6, q.big ? 0.8 : 1.05, true, q.p.x, q.p.y + 0.05, q.p.z);
    }
    /* in part one other fighting is heard only where the mission says so */ if (!this.tale || this.act.front !== null) this.far(dt, inside);
    this.body(dt);
  }
}
