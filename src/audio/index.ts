import * as THREE from 'three';
import { stands } from '../core/later';
import { next } from '../core/next';
import type { AudioApi, Game, LoopHandle, Npc, System } from '../core/types';
import { Action, partOne } from './action';
import { here } from '../city';
import { Ambience } from './ambience';
import { Battle } from './battle';
import { Chatter } from './chatter';
import { Close } from './close';
import { Fresh } from './fresh';
import { Knob, Mixer } from './mixer';
import { Music } from './music';
import { Radio } from './radio';
import { EARLY, LIFE, own, SOUNDS, STATES } from './sounds';
import type { OwnSound } from './mixer';
import { Voices } from './spoken';
import { streetVoices } from './street';
import { Walks } from './walks';
import { VehicleSounds } from './vehicles';

/** The things of part one, once that file is there. */
const SETS = Object.values(import.meta.glob<Record<string, OwnSound>>('./sets.ts', { eager: true, import: 'SETS' }))[0];
/** What his hands play where the gun does not yet say the name itself. */
const HANDS: Record<string, [string, number]> = {
  gun_auto: ['own_ak', 1],
  gun_rifle: ['own_kaka', 1],
  bolt_back: ['bolt_back', 1.7],
  bolt_fwd: ['bolt_fwd', 1.7],
  clip_in: ['clip_in', 1.5],
};
const JINGLE = /^(ui_start|ui_pass|ui_fail)$/;
const DEAD: LoopHandle = { set() {}, stop() {} };
/** Voice pitch by body: the recordings are made for a man. */
const pitch = (n: Npc) => (n.model.startsWith('woman') ? 1.45 : n.model === 'boy' ? 1.55 : n.model === 'elder_man' ? 0.92 : 1);

export function create(g: Game): System {
  let m: Mixer;
  try {
    m = new Mixer(g.assets.base + 'audio/');
  } catch {
    g.audio = { play() {}, loop: () => DEAD, music() {}, duck() {}, radio() {}, setVolume() {} };
    return { name: 'audio' };
  }
  const music = new Music(m),
    veh = new VehicleSounds(g, m),
    amb = new Ambience(g, m),
    walks = new Walks(g, amb),
    radio = new Radio(g, m, music, amb),
    action = new Action(g, m, music, (n) => new Knob(m.ctx, n.gain, 1)),
    close = new Close(m),
    fresh = new Fresh(g, m, close),
    battle = new Battle(g, m, action, fresh),
    voices = new Voices(g, m),
    chatter = new Chatter(g, m, amb, voices),
    /** a mission of part one runs: nothing chimes at him */ tale = () => partOne(g.missions?.active);
  let ready = false,
    on = true;
  /** the piece a failed mission stopped */ let lost: Music['want'] | 'quiet' = null,
    lostT = 0;
  const api: AudioApi = {
    voices,
    play(name, o) {
      if (!on) return;
      if (name === 'quiet') return m.still(o?.vol ?? 4);
      if (name === 'deaf') return m.deaf(o?.vol ?? 4);
      if (close.has(name)) return close.play(name, o);
      if (JINGLE.test(name) && tale()) return;
      const own = HANDS[name],
        p = o?.pos;
      if (own && p && m.has(own[0]) && m.his?.(p.x, p.y, p.z)) return close.play(own[0], { vol: (o.vol ?? 1) * own[1], rate: o.rate });
      if (name === 'horn' && o?.pos) return veh.horn(o.pos, o.vol ?? 1);
      if (name === 'door' && o?.pos && !veh.hasDoor(o.pos)) return;
      if (name === 'rooster' && p && amb.scared) return;
      if (here.id === 'kabul' && /^(hoof|donkey|cow|horse|sheep|goat|hen|rooster|cat)$/.test(name)) return;
      m.play(name, o);
    },
    loop: (name, o) => (name === 'horn' && o?.pos ? veh.hold(o.pos, o.vol ?? 1) : m.loop(name, o)),
    lone: () => !!amb.city && (amb.city.hill > 0.5 || g.sky.time > 21.8 || g.sky.time < 5.2),
    ready: (l) => m.hold(l),
    clock: () => m.ctx.currentTime,
    voice: (name, o) => (on ? m.voice(name, o) : null),
    music: (s) => {
      lost = null;
      /* 'quiet': none until the mission asks for another one, not even in a fight */ action.none = s === 'quiet';
      music.set(s === 'quiet' ? null : s);
    },
    get mood() {
      return action.now === 'fight' || action.now === 'escape' ? 'chase' : music.want;
    },
    action: (k, o) => action.mood(k, o),
    danger: (k) => action.danger(k),
    duck: (d) => {
      m.duck(d);
      action.speech(d);
      radio.duck(d);
    },
    radio: (k) => (k === 'next' ? radio.press() : k === 'song' ? radio.song() : radio.off()),
    get mine() {
      const q = radio.mine;
      return { state: q.state, name: q.name, count: q.count, choose: (other?: boolean) => radio.choose(other), forget: () => q.forget() };
    },
    setVolume: (k, v) => m.volume(k, v),
    has: (n) => m.has(n) || n === 'quiet' || n === 'deaf',
    prepare: (what) => m.prepare(what, tale() || next.post),
    add: (id, list, base) => m.add(id, list, base),
    forget: (id) => m.forget(id),
  };
  // The piece that suits where he walks and what time it is; never one of the last two if there is another. A mission that asks for music opens with the lively one.
  music.suits = (last, first) => {
    if (first && g.missions?.active) return 'music_explore';
    const l = walks.pieces;
    return l.find((f) => !last.includes(f)) ?? l.find((f) => f !== last[0]) ?? l[0];
  };
  g.audio = api;
  m.volume('master', g.settings.master);
  m.volume('music', g.settings.music);
  m.volume('action', g.settings.action);
  m.volume('sfx', g.settings.sfx);
  m.volume('voice', g.settings.voice);

  // Browsers start audio only after a gesture; a hidden tab goes quiet.
  const wake = () => {
    if (!document.hidden) m.resume();
  };
  for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) m.ctx.suspend().catch(() => {});
    else m.resume();
  });
  // Menu sounds for anything that looks like a button.
  const btn = (e: Event) => (e.target instanceof Element ? e.target.closest('button,[role="button"],a[href],select,input') : null);
  let over: Element | null = null;
  document.addEventListener(
    'pointerover',
    (e) => {
      const b = btn(e);
      if (b && b !== over) m.shot('ui_hover', 1, 1, false);
      over = b;
    },
    { passive: true },
  );
  document.addEventListener(
    'click',
    (e) => {
      if (btn(e)) m.shot('ui_click', 1, 1, false);
    },
    { passive: true },
  );

  // Events
  const at = (name: string, p: THREE.Vector3, vol = 1, rate = 1, up = 0) => m.shot(name, vol, rate, true, p.x, p.y + up, p.z);
  let under = 'dirt',
    fast = 0;
  let hurtT = 0,
    air = false,
    airY = 0;
  g.on('footstep', ({ pos, surface, run, player, gait, v }) => {
    // rooms are carpeted, and earth turns to mud after rain
    const ground =
      player && amb.indoor > 0.55 && (surface === 'wood' || surface === 'dirt') && amb.cave < 0.3
        ? 'carpet'
        : amb.snow > 0.22 && amb.indoor < 0.3 && surface !== 'water' && surface !== 'wood' && (surface !== 'asphalt' || amb.snow > 0.6)
          ? 'snow'
          : amb.wet > 0.45 && amb.indoor < 0.3 && (surface === 'dirt' || surface === 'grass')
            ? 'mud'
            : surface === 'dirt' && amb.city?.paved(pos.x, pos.z)
              ? 'asphalt'
              : surface;
    if (player) under = ground;
    fresh.step({ pos, surface, run, player, gait, v }, ground);
  });
  g.on('player:land', ({ speed }) => {
    if (speed >= 1.5) fresh.land(speed, under);
  });
  g.on('player:swing', ({ pos }) => {
    at('swing', pos, 0.9);
    if (Math.random() < 0.45) at(own(g.player.who, 'grunt'), pos, 0.75, 1, 0.3);
  });
  g.on('player:damage', ({ n }) => {
    if (g.time < hurtT) return;
    hurtT = g.time + 0.45;
    const p = g.player.position;
    at(n > 15 ? 'hit_hard' : 'hit', p, 0.5 + Math.min(0.5, n / 30), 0.95, 1.2);
    at(own(g.player.who, 'hurt'), p, 1, 1, 1.5);
  });
  g.on('player:dead', () => {
    const p = g.player.position;
    at(own(g.player.who, 'hurt'), p, 1, 0.82, 1);
    if (g.player.vehicle) at('body_fall', p, 0.8, 0.9);
  });
  g.on('npc:hit', ({ npc, pos, blocked }) => {
    if (blocked) {
      at('block', pos, 0.8, 1.05, 1.3);
      at('cloth', pos, 0.7, 1.1, 1.3);
      return;
    }
    at(npc.down ? 'hit_hard' : 'hit', pos, 1, 1, 1.2);
    if (npc.down || Math.random() < 0.4) at('hurt', pos, 0.9, pitch(npc), 1.5);
  });
  g.on('body:fall', ({ pos }) => {
    at('body_fall', pos);
  });
  g.on('npc:swing', ({ pos }) => {
    at('swing', pos, 0.7, 0.94);
  });
  g.on('player:block', ({ pos, parry }) => {
    at(parry ? 'parry' : 'block', pos, 1, 1, 1.3);
    at('cloth', pos, 0.7, 1.1, 1.3);
  });
  g.on('photo', () => m.shot('shutter', 1, 1, false));
  g.on('mission:start', ({ id }) => {
    if (!partOne(id)) {
      m.release();
      m.shot('ui_start', 1, 1, false);
      return;
    }
    m.shed();
    music.clear();
    if (SETS) void m.things(SETS, id);
    void m.prepare('guns', true).then(() => m.loadAll((EARLY[id] ?? '').split(' ').filter((n) => m.has(n))));
  });
  g.on('combat:blast', ({ at: p }) => {
    if (g.player.position.distanceTo(p) < 15) m.whine(0.8);
  });
  g.on('mission:pass', ({ id }) => void (partOne(id) || m.shot('ui_pass', 1, 1, false)));
  g.on('mission:fail', ({ id }) => {
    if (!partOne(id)) m.shot('ui_fail', 1, 1, false);
    const w = action.none ? 'quiet' : music.want;
    queueMicrotask(() => {
      lost = w;
      lostT = g.time + 4.2;
    });
  }); // the retry starts at a checkpoint and may not ask for its piece again
  g.on('game:pause', (e) => m.pause(e.on));
  g.on('next:change', () => {
    m.still(0);
    close.reset();
    fresh.reset();
    battle.reset();
    action.reset();
  });
  let street = false;
  music.behind = !here.core;
  fresh.din = () => amb.city;
  veh.many = () => !!amb.city;
  g.on('game:start', () => {
    if (!street) {
      void streetVoices(g);
      void chatter.open();
    }
    street = true;
    if (!music.want || music.want === 'title') music.set('explore', g.missions?.active ? 0 : 1.2); // the hour of free play is set only after this
  });

  // Walls and hills between the ear and a sound take its high tones; the great cliff throws loud sounds back.
  const ear = new THREE.Vector3(),
    dir = new THREE.Vector3();
  m.occluded = (x, y, z) => {
    ear.set(m.lx, m.ly, m.lz);
    dir.set(x, y + 0.6, z).sub(ear);
    const d = dir.length();
    if (d < 4 || !g.physics) return false;
    return !!g.physics.raycast(ear, dir.divideScalar(d), d - (amb.indoor > 0.5 ? 1.2 : 2.5));
  };
  m.his = (x, y, z) => {
    const P = g.player,
      p = P.position;
    return Math.hypot(x - p.x, z - p.z) < (P.vehicle ? 3.5 : 1.9) && Math.abs(y - p.y) < 3.5;
  };
  m.echo = (x, y, z) => {
    const cl = g.world.j?.cliff;
    if (!cl || amb.indoor > 0.3) return null;
    let best = 1e9,
      bx = 0,
      bz = 0;
    for (let i = 0; i < cl.pts.length; i += 8) {
      const d = Math.hypot(cl.pts[i] - m.lx, cl.pts[i + 1] - m.lz);
      if (d < best) {
        best = d;
        bx = cl.pts[i];
        bz = cl.pts[i + 1];
      }
    }
    if (best > 260) return null;
    const by = g.world.heightAt(bx, bz + 4) + 14,
      back = Math.hypot(bx - m.lx, by - m.ly, bz - m.lz),
      path = Math.hypot(x - bx, y - by, z - bz) + back,
      delay = (path - m.dist(x, y, z)) / 343;
    if (delay < 0.12) return null;
    return { x: bx, y: by, z: bz, delay, path, gain: 0.45 * Math.min(1, 160 / path) };
  };

  const f = new THREE.Vector3(),
    u = new THREE.Vector3(),
    c = new THREE.Vector3();
  let slow = 0,
    half = 0,
    lakes = false;
  if (g.q.has('qa')) Object.assign(window, { __audio: { m, music, action, battle, close, veh, amb, radio, voices, chatter, api } });
  if (g.q.has('qa') && g.q.has('listen')) void import('./listen').then((l) => l.listen(g));
  return {
    name: 'audio',
    init() {
      // never blocks the start of the game: sounds appear as they arrive
      amb.init();
      radio.init();
      void (async () => {
        await m.start();
        await stands; /* sounds are a tenth of the download, and before the first click a browser plays none */
        ready = m.open = true;
        // what the player makes is fetched now; the places' own sounds (bus 'amb') come when first wanted
        if (next.post) return m.prepare('guns', true);
        const all = [
          ...new Set(
            Object.values(SOUNDS)
              .filter((s) => s.bus !== 'amb' && !s.set)
              .map((s) => s.file),
          ),
        ].filter((n) => m.has(n));
        await m.loadAll(all.filter((n) => /^(ui_|step_|run_)/.test(n) && !/_(mud|carpet|snow)$/.test(n)));
        // motors, rolling wheels and the fire of a room come when one is near
        await m.loadAll(all.filter((n) => !/^(stove|samovar|cabin|utopia_.*)$/.test(n) && (!tale() || !LIFE.test(n))));
        await m.loadAll(Object.keys(SOUNDS).filter((n) => /^(own_(hand|haul|drop|step)|foe_(run|step))/.test(n)));
        for (const s of STATES) await m.stash('music_' + s);
      })().catch(() => {});
    },
    late(dt) {
      // also runs while paused, with dt = 0
      half ^= 1;
      g.camera.getWorldPosition(c);
      g.camera.getWorldDirection(f);
      u.set(0, 1, 0).applyQuaternion(g.camera.quaternion);
      m.listener(c.x, c.y, c.z, f.x, f.y, f.z, u.x, u.y, u.z);
      voices.update(g.paused);
      if (lost && g.time > lostT) {
        if (!music.want) api.music(lost as Music['want']);
        lost = null;
      }
      if ((slow += Math.max(dt, 0.016)) > 0.1) {
        walks.update(slow);
        music.fits = g.started && !g.missions?.active ? () => walks.pieces : null;
        // at the lakes there are no soldiers: music as in any free play, until he comes back into a town that is not free
        const army = !!music.fits && !!g.town?.state && g.town.state !== 'free',
          away = army && !!g.world.atLakes;
        if (away !== lakes) {
          lakes = away;
          if (army) music.set(away ? 'explore' : null);
        }
        action.update(slow);
        music.update(slow);
        slow = 0;
      }
      if (dt <= 0) return;
      m.cabin(veh.closed);
      veh.update(dt);
      if (ready) amb.update(dt);
      radio.update(dt);
      battle.update(dt, amb.indoor > 0.5);
      chatter.update(dt);
      if (g.player.state === 'foot') {
        const vy = g.player.velocity.y;
        if (!air && vy > 2.4 && airY <= 1) {
          air = true;
          const p = g.player.position;
          at('cloth', p, 1, 1, 1);
          at(own(g.player.who, 'grunt'), p, 0.4, 1.05, 1.5);
        } else if (vy <= 0.1) air = false;
        airY = vy;
        // a run that stops at once slides on loose ground
        const V = g.player.velocity,
          sp = Math.hypot(V.x, V.z),
          p = g.player.position;
        if (sp > 4) fast = Math.min(1, fast + dt * 3);
        else {
          if (fast > 0.8 && sp < 1.5 && vy > -1 && /dirt|gravel|rock/.test(under)) at('scuff', p, 0.9);
          fast = sp < 1.5 ? 0 : Math.max(0, fast - dt * 4);
        }
      }
    },
  };
}
