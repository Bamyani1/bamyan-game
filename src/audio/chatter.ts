import * as THREE from 'three';
import type { Ambient, Soul } from '../actors/ambient';
import type { Person } from '../actors/person';
import { shared } from '../actors/shared';
import type { Game } from '../core/types';
import { get } from '../core/get';
import type { Ambience } from './ambience';
import type { Mixer } from './mixer';
import { hear, heard } from '../actors/lines';
import { ALOUD, AT_HOME, CALLS, CRIES, KIDS, LANES, TALK, WORK, type Bit } from './chatter_lines';
/** What people of the street say among themselves in free play, heard from where they stand and never written on the screen. Several speak at once; the story, a greeting and a fight come first. */
const NEAR = 24,
  /** a call carries farther */ CALL = 34,
  /** s until the same words may be heard again */ AGAIN = 110,
  /** the same call of keepers in a thick bazaar, out of another mouth */ ANEW = 42,
  /** and until the same man speaks again */ REST = 14,
  KEPT = 24,
  /** what people of the valley talk about, not those of a big city */ VALLEY = /Kabul|donkey|clover|goat|over the pass|river|sheep|cow|wheat|field|village/i,
  /** passers-by greet him with this one: the city keeps it for them */ HIS = 'Peace be upon you.';
interface Playing {
  src: AudioBufferSourceNode;
  gain: GainNode;
  air: BiquadFilterNode;
  pan: PannerNode;
  all: AudioNode[];
  data: Float32Array;
  rate: number;
  from: number;
  vol: number;
  secs: number;
  on: boolean;
}
type Who = { p: Person; s?: Soul } | { x: number; y: number; z: number; kind: string; rate: number };
interface Scene {
  who: Who[];
  bit: Bit;
  i: number;
  now: Playing | null;
  /** s until the next line */ wait: number;
  loading: boolean;
  /** behind the wall of a house */ in: boolean;
  /** across the fields */ far: boolean;
}
const R = Math.random,
  pick = <T>(l: T[]) => l[Math.floor(R() * l.length)],
  hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) / 9973,
  isMan = (w: Who): w is { p: Person; s?: Soul } => 'p' in w;
/** Which recording somebody has: '-o' an old man, '-w' a woman, '-b' a boy, '-g' a girl. */
const kindOf = (p: Person) => (p.girl ? '-g' : p.model.startsWith('woman') ? '-w' : p.model === 'boy' ? '-b' : p.model === 'elder_man' ? '-o' : '');
export class Chatter {
  private files = new Set<string>();
  private by = new Map<string, string>();
  private base = '';
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private scenes: Scene[] = [];
  private after = new Map<string, number>();
  private rest = new Map<string, number>();
  private t = 0;
  private gap = 2;
  private home = 6;
  /** s until the next keeper calls in a thick bazaar */ private cry = 3;
  private head = new THREE.Vector3();
  /** what was heard, for the tests */ log: { t: number; text: string; file: string; d: number; in: boolean }[] = [];
  constructor(
    private g: Game,
    private m: Mixer,
    private amb: Ambience,
    private story: { busy(aside?: boolean): boolean; log: { t: number; text: string }[] },
  ) {}
  async open() {
    this.base = `${this.g.assets.base}audio/voice/free/`;
    const read = (f: string) =>
        get(this.base + f)
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
      [lines, list] = (await Promise.all([read('lines.json'), read('list.json')])) as [[string, string, string][], string[]];
    for (const [who, text, file] of lines) if (who === '*' && !this.by.has(text)) this.by.set(text, file);
    this.files = new Set(list);
  }
  /** How many speak just now. */
  get busy() {
    return this.scenes.filter((s) => s.now).length;
  }
  /** The recording of these words in a voice that fits; none is better than a man's voice from a woman. */
  private file(text: string, kind: string) {
    const f = this.by.get(text);
    if (!f) return null;
    if (kind && this.files.has(f + kind)) return f + kind;
    const own = f.startsWith('passerby-woman') ? '-w' : f.startsWith('passerby-boy') ? '-b' : '';
    return (kind === '-o' ? '' : kind === '-g' ? '-b' : kind) === own && this.files.has(f) ? f : null;
  }
  private kind(w: Who) {
    return isMan(w) ? kindOf(w.p) : w.kind;
  }
  private clip(f: string) {
    let c = this.clips.get(f);
    c ??= get(`${this.base}${f}.m4a`)
      .then(async (r) => (r.ok ? this.m.ctx.decodeAudioData(await r.arrayBuffer()) : null))
      .catch(() => null);
    this.clips.delete(f);
    this.clips.set(f, c);
    if (this.clips.size > KEPT) this.clips.delete(this.clips.keys().next().value!);
    return c;
  }
  private get street() {
    return (this.g.npcs as unknown as { ambient?: Ambient }).ambient;
  }
  /** Free play with nothing in the way. */
  private get may() {
    const D = this.street?.day;
    return this.files.size > 0 && !!D?.on && typeof this.g.missions?.active !== 'string' && !this.amb.scared && !D.mood?.hush() && this.g.audio.mood !== 'chase';
  }
  /** The story, a greeting or a scene of the bazaar is heard. */
  private get told() {
    return this.story.busy() || !!this.street?.talks.on;
  }
  private get occupied() {
    return this.amb.silenced;
  }
  update(dt: number) {
    if (!this.may) return this.stop();
    for (const s of [...this.scenes]) this.play(s, dt);
    this.gap -= dt;
    this.home -= dt;
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    if (this.m.ctx.state !== 'running') return;
    const P = this.g.player.position,
      city = this.amb.city,
      /* in a big city nobody talks into his ear */ off = city ? (city.hill > 0.5 ? 25 : 10 + 10 * city.few - 3 * city.roof) : 0,
      /* the street is empty then */ late = !!city && (this.g.sky.time > 21.8 || this.g.sky.time < 5.2),
      people = this.street!.souls.filter((s) => this.fit(s) && s.p.position.distanceTo(P) > off && s.p.position.distanceTo(P) < CALL && !this.street!.talks.mine(s));
    if (this.gap <= 0 && !late) {
      const n = people.length,
        most = this.occupied || (city && city.few > 0.4) ? 1 : n < 5 ? 1 : n < 14 || city ? 2 : 3;
      if (n && this.scenes.filter((s) => !s.in && !s.far && !(city && s.who.length === 1)).length < most && this.find(people)) this.gap = (this.occupied ? 9 : n < 5 ? 5 : 2.8) * (city ? 1.7 + 4.5 * city.few - 0.8 * city.roof : 1) * (0.5 + R());
      else this.gap = 0.6;
    }
    if (city && city.thick > 0.6 && city.jam < 0.3 && !this.occupied && !this.told && (this.cry -= 0.25) <= 0)
      this.cry = this.call(
        people.filter((s) => this.free(s.p)),
        CRIES,
      )
        ? (4 + R() * 6) * (city.roof > 0.5 && city.birds < 0.5 ? 1 : 2.2)
        : 1.5;
    if (this.home <= 0) this.home = (R() < 0.5 && this.houses(people.length)) || this.across(people.length) ? (8 + R() * 12) * (city ? 2.5 : 1) : 2.5;
  }
  private fit(s: Soul) {
    const p = s.p;
    /* who is indoors is heard by those who are in there with him */ return (
      !!p.rig && !p.gone && !p.down && !p.fleeing && !p.floored && !p.hostile && (s.job !== 'inside' || this.amb.indoor > 0.5)
    );
  }
  private free(p: Person) {
    return (this.rest.get(p.id) ?? 0) < this.g.time && (!shared.says || p.said !== shared.says) && !this.scenes.some((s) => s.who.some((w) => isMan(w) && w.p === p));
  }
  /** Somebody who has something to say, and what. */
  private find(people: Soul[]) {
    const P = this.g.player.position,
      d = (s: Soul) => s.p.position.distanceTo(P),
      open = people.filter((s) => this.free(s.p)),
      quiet = this.told || !!shared.says,
      sky = this.g.sky,
      M = this.street!.day.mood,
      ways: (() => boolean)[] = [];
    /* two who stand together */ const pairs = open
      .filter((s) => d(s) < NEAR && !/^(kid|farm|carry)$/.test(s.job) && kindOf(s.p) !== '-b' && !s.p.girl)
      .flatMap((s) => {
        const q = open.find(
          (o) => o !== s && kindOf(o.p) !== '-b' && !o.p.girl && !o.steps && (o.p === s.mate || (o.rest > 1 && s.rest > 1) || o.job === s.job) && o.p.position.distanceTo(s.p.position) < 2.7,
        );
        return q && (s.job !== 'walk' || s.rest > 1.5) && !s.steps ? [[s, q] as const] : [];
      });
    if (pairs.length)
      ways.push(() => {
        const [a, b] = pick(pairs),
          sets = M ? [...M.talk.map((t) => ({ say: [t[0][0], t[1][0]] })), ...(this.occupied ? [] : TALK)] : TALK;
        return this.begin(sets, [{ p: a.p, s: a }, { p: b.p, s: b }]);
      });
    if (!this.occupied && !quiet && (this.amb.city?.thick ?? 0) <= 0.6 && /* no hawkers in a lane of homes */ (this.amb.city?.thick ?? 1) > 0.25 && (this.amb.city?.jam ?? 0) < 0.3 && open.some((s) => s.job === 'shop')) ways.push(() => this.call(open, CALLS));
    const kids = open.filter((s) => d(s) < CALL && (s.p.model === 'boy' || s.p.girl));
    if (kids.length && !this.occupied)
      ways.push(() => {
        const a = pick(kids),
          b = kids.find((q) => q !== a && q.p.position.distanceTo(a.p.position) < 9);
        return this.begin(KIDS, b ? [{ p: a.p, s: a }, { p: b.p, s: b }] : [{ p: a.p, s: a }]);
      });
    const farm = this.amb.city ? [] : open.filter((s) => s.job === 'farm');
    if (farm.length)
      ways.push(() => {
        const a = pick(farm),
          b = farm.find((q) => q !== a);
        return this.begin(WORK, b ? [{ p: a.p, s: a }, { p: b.p, s: b }] : [{ p: a.p, s: a }]);
      });
    /* a walker calls a greeting over to somebody */ const walks = open.filter((s) => s.job === 'walk' && d(s) < 15 && kindOf(s.p) !== '-b' && !s.p.girl);
    if (walks.length)
      ways.push(() => {
        const a = pick(walks),
          b = open.find((q) => q !== a && !q.steps && /walk|shop|stand|sit/.test(q.job) && q.p.position.distanceTo(a.p.position) < 7);
        return !!b && this.begin(LANES.concat(sky.rain > 0.35 ? ALOUD : []), [{ p: a.p, s: a }, { p: b.p, s: b }]);
      });
    while (ways.length) if (ways.splice(Math.floor(R() * ways.length), 1)[0]()) return true;
    return false;
  }
  /** A keeper calls out what he has. */
  private call(open: Soul[], list: Bit[]) {
    const P = this.g.player.position,
      d = (s: Soul) => s.p.position.distanceTo(P),
      near = open.filter((s) => s.job === 'shop').sort((a, b) => d(a) - d(b)),
      city = this.amb.city,
      some = city ? near.slice(0, 8).sort(() => R() - 0.5) : near.length ? [pick(near)] : [],
      by = (s: Soul, unheard: boolean) => {
        const t = this.street!.folk.front(s)?.u.trade ?? s.stall?.trade ?? '';
        return this.begin(
          list.filter((c) => (!c.trade || c.trade.test(t)) && !(c.trade && (city?.birds ?? 0) > 0)),
          [{ p: s.p, s }],
          '',
          true,
          unheard,
        );
      };
    /* in a city only a call that was not heard a street away: better none than the same again */ return some.some((s) => by(s, !!city));
  }
  /** Voices out of a house near by, where the lanes are empty. */
  private houses(people: number) {
    const g = this.g,
      P = g.player.position,
      h = g.sky.time,
      nav = this.street!.nav,
      B = g.world.buildings;
    if (g.player.vehicle || this.amb.indoor > 0.4 || people > 8 || h < 6 || h > 22 || this.scenes.some((s) => s.in)) return false;
    const near = new Set<number>();
    for (const x of [-24, 0, 24]) for (const z of [-24, 0, 24]) for (const i of nav.buildingsAt(P.x + x, P.z + z) ?? []) if (B[i].k !== 'shop') near.add(i);
    const at = [...near]
      .map((i) => {
        const p = B[i].p;
        let x = 0,
          z = 0;
        for (let k = 0; k < p.length; k += 2) {
          x += p[k];
          z += p[k + 1];
        }
        x /= p.length / 2;
        z /= p.length / 2;
        return { x, z, i, d: Math.hypot(x - P.x, z - P.z) };
      })
      .filter((q) => q.d > 5 && q.d < 36);
    if (!at.length) return false;
    const q = pick(at),
      y = g.world.heightAt(q.x, q.z) + 1.4,
      /* the same family lives there every day */ home = hash('h' + q.i),
      one = (kind: string, k: number): Who => ({ x: q.x, y, z: q.z, kind, rate: 0.95 + 0.1 * ((home * k) % 1) });
    return this.begin(AT_HOME, [one(home < 0.5 ? '-w' : '', 7), one(home < 0.3 ? '-o' : home < 0.7 ? '' : '-w', 13)], 'in');
  }
  /** Farmers and children who call, too far off to be seen well. */
  private across(people: number) {
    const g = this.g,
      P = g.player.position,
      h = g.sky.time,
      w = g.world,
      { field = 0, urban = 0 } = this.amb.info;
    if (people > 5 || this.occupied || this.amb.indoor > 0.4 || g.sky.rain > 0.3 || w.atLakes || h < 6.5 || h > 18.8 || this.scenes.some((s) => s.far)) return false;
    const a = R() * 6.283,
      d = 42 + R() * 30,
      x = P.x + Math.cos(a) * d,
      z = P.z + Math.sin(a) * d,
      y = w.heightAt(x, z) + 1.5,
      play = !!this.amb.city || field < 0.25 || R() < 0.25,
      one = (kind: string): Who => ({ x: x + R() * 8, y, z: z + R() * 8, kind, rate: 0.95 + 0.1 * R() });
    if (play ? urban < 0.04 : w.fieldAt(x, z) < 0.3) return false;
    return this.begin(play ? KIDS : WORK, play ? [one('-b'), one(R() < 0.5 ? '-b' : '-g')] : [one(''), one(R() < 0.4 ? '-o' : '')], 'far');
  }
  /** One of these bits, if these people have the voices for it and it was not heard lately. */
  private begin(l: Bit[], who: Who[], from: '' | 'in' | 'far' = '', keeper = false, unheard = false) {
    const k = this.g.sky.look,
      now = this.g.time,
      said = new Set(this.story.log.filter((q) => now - q.t < AGAIN).map((q) => q.text)),
      all = l.filter(
        (b) =>
          b.say.length <= (who.length > 1 ? 9 : 1) &&
          !(this.amb.city && (VALLEY.test(b.say.join()) || b.say.some((t) => t === HIS || said.has(t)))) &&
          b.say.every((t) => (this.after.get(t) ?? 0) < now) &&
          /* nor what he heard a street away */ !(this.amb.city && !keeper && b.say.some((t) => (heard.get(t) ?? 0) > Date.now() - 48e4)) &&
          !(b.loud && this.amb.city && !keeper && this.amb.city.few > 0.3) &&
          (!b.when || b.when({ h: this.g.sky.time, rain: this.g.sky.rain, snow: this.g.sky.lie, cold: k.cold, week: this.street!.folk.week })) &&
          b.say.every((t, i) => this.file(t, this.kind(who[i % who.length]))),
      );
    let fits = all;
    if (unheard) fits = fits.filter((b) => b.say.every((t) => (heard.get(t) ?? 0) < Date.now() - 18e4));
    if (!fits.length) return false;
    /* in a city that he crosses in minutes, first what he has not heard for long */ const t0 = Date.now() - 9e5,
      last = (b: Bit) => Math.max(...b.say.map((t) => heard.get(t) ?? 0)),
      rare = fits.filter((b) => last(b) < t0),
      bit = !this.amb.city ? pick(fits) : rare.length ? pick(rare) : fits.reduce((a, b) => (last(b) < last(a) ? b : a));
    for (const t of bit.say) {
      this.after.set(t, now + (keeper && this.amb.city ? ANEW : this.amb.city ? AGAIN : (bit.again ?? AGAIN)));
      hear(t);
    }
    for (const w of who) if (isMan(w)) this.rest.set(w.p.id, now + REST);
    if (this.rest.size > 200) this.rest.clear();
    bit.say.forEach((t, i) => void this.clip(this.file(t, this.kind(who[i % who.length]))!));
    this.scenes.push({ who, bit, i: 0, now: null, wait: 0, loading: false, in: from === 'in', far: from === 'far' });
    return true;
  }
  private where(w: Who) {
    if (!isMan(w)) return this.head.set(w.x, w.y, w.z);
    return w.p.rig && w.p.camD < 60 ? w.p.rig.bone('Head', this.head) : this.head.copy(w.p.position).setY(w.p.position.y + 1.5);
  }
  private over(s: Scene) {
    this.hush(s);
    this.scenes.splice(this.scenes.indexOf(s), 1);
  }
  private play(s: Scene, dt: number) {
    const w = s.who[s.i % s.who.length],
      P = this.g.player.position,
      lost = s.who.some((q) => isMan(q) && (!q.p.rig || q.p.gone || q.p.down || q.p.fleeing || q.p.hostile || (!!shared.says && q.p.said === shared.says)));
    if (lost || this.where(w).distanceTo(P) > (s.far ? 120 : CALL * 1.4)) return this.over(s);
    const n = s.now;
    if (!n) {
      if ((s.wait -= dt) > 0 || s.loading) return;
      s.loading = true;
      const text = s.bit.say[s.i],
        file = this.file(text, this.kind(w))!;
      void this.clip(file).then((b) => {
        s.loading = false;
        if (!this.scenes.includes(s)) return;
        if (!b) return this.over(s);
        this.start(s, w, b, text, file);
      });
      return;
    }
    const c = this.m.ctx,
      at = this.where(w);
    this.m.place(n.pan, at.x, at.y, at.z);
    this.air(s, n, at);
    if (isMan(w)) this.act(s, w, n);
    if (n.on && c.currentTime - n.from < n.secs) return;
    this.hush(s);
    if (++s.i >= s.bit.say.length) return this.over(s);
    s.wait = 0.15 + R() * 0.45;
  }
  /** Mouth and hands of whoever speaks, the others look at him. */
  private act(s: Scene, w: { p: Person; s?: Soul }, n: Playing) {
    const now = this.g.time,
      T = w.s?.talk,
      i = Math.floor((this.m.ctx.currentTime - n.from) * n.rate * 24000);
    let e = 0;
    for (let k = Math.max(0, i); k < Math.min(n.data.length, i + 720); k += 6) e += n.data[k] ** 2;
    if (e / 120 > 0.0006) w.p.talkT = now + 0.1;
    if (T?.all.includes(w.p)) {
      /* his turn in the silent talk they have anyway */ if (T.who !== w.p) {
        T.who = w.p;
        T.all.forEach((q) => q.speak(q === w.p));
      }
      T.t = 0.29;
      T.gap = now;
    } else if (w.s && /walk|stand|shop/.test(w.s.job) && !w.p.look) {
      const o = s.who.find((q) => isMan(q) && q !== w);
      if (o && isMan(o)) {
        w.p.look = o.p.position;
        const p = w.p;
        setTimeout(() => {
          if (!p.gone && p.look === o.p.position) p.look = null;
        }, n.secs * 1000 + 400);
      }
    }
  }
  private start(s: Scene, w: Who, b: AudioBuffer, text: string, file: string) {
    const m = this.m,
      c = m.ctx,
      loud = !!s.bit.loud,
      rate = isMan(w) ? 0.94 + 0.12 * hash(w.p.id) : w.rate,
      src = c.createBufferSource(),
      air = c.createBiquadFilter(),
      gain = c.createGain(),
      /* in a big city he is one of many in the street: lower, and with its echo */ city = this.amb.city,
      pan = m.panner(s.far ? 20 : (loud ? 9 : 6.5) * (city ? 0.7 : 1)),
      send = c.createGain(),
      back = c.createGain(),
      at = this.where(w);
    src.buffer = b;
    src.playbackRate.value = rate;
    air.type = 'lowpass';
    air.Q.value = 0.4;
    send.gain.value = 0.5;
    /* a street full of people swallows it, a quiet lane gives it all back */ back.gain.value = city ? (1 + 0.4 * city.few) * (1 - 0.6 * city.thick * (1 - city.roof)) : 0;
    if (city) gain.connect(back).connect(m.yard);
    src.connect(air).connect(gain).connect(pan).connect(m.crowd);
    pan.connect(send).connect(s.far ? m.farIn : m.reverbIn);
    m.place(pan, at.x, at.y, at.z);
    const n: Playing = {
      src,
      gain,
      air,
      pan,
      all: [src, air, gain, pan, send, back],
      data: b.getChannelData(0),
      rate,
      from: c.currentTime,
      vol: (loud ? 1.25 : s.in ? 1.1 : 0.9) * (this.occupied ? 0.55 : city ? (loud && city.thick > 0.6 ? 0.6 - 0.25 * city.birds : 0.27 - 0.1 * city.few) : 1),
      secs: b.duration / rate,
      on: true,
    };
    gain.gain.value = 0;
    this.air(s, n, at, true);
    src.onended = () => {
      n.on = false;
    };
    src.start();
    s.now = n;
    if (this.log.length > 400) this.log.splice(0, 200);
    this.log.push({ t: this.g.time, text, file, d: Math.round(m.dist(at.x, at.y, at.z)), in: s.in });
  }
  private air(s: Scene, n: Playing, at: THREE.Vector3, first = false) {
    const m = this.m,
      d = m.dist(at.x, at.y, at.z),
      wall = s.in || (!s.far && d > m.close && (m.occluded?.(at.x, at.y, at.z) ?? false)),
      f = s.in ? 900 : wall ? 3000 : Math.max(2500, (this.amb.city ? (s.bit.loud ? 8000 : 3800) : 16000) * Math.exp(-Math.max(0, d - 6) / 60)),
      v = n.vol * (wall && !s.in ? 0.75 : 1) * (this.told ? 0.45 : 1),
      t = m.ctx.currentTime;
    n.air.frequency.setTargetAtTime(f, t, first ? 0.001 : 0.2);
    n.gain.gain.setTargetAtTime(v, t, first ? 0.004 : 0.15);
  }
  private hush(s: Scene) {
    const n = s.now;
    s.now = null;
    if (!n) return;
    const t = this.m.ctx.currentTime;
    n.src.onended = () => {
      for (const q of n.all) q.disconnect();
    };
    if (n.on) {
      n.gain.gain.setTargetAtTime(0, t, 0.05);
      n.src.stop(t + 0.25);
    } else for (const q of n.all) q.disconnect();
  }
  stop() {
    for (const s of [...this.scenes]) this.over(s);
  }
}
