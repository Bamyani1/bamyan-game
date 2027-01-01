import { here } from '../city';
import type { Game } from '../core/types';
import { Knob, type Mixer } from './mixer';
import type { Music } from './music';
import { Mine, type Chosen } from './mine';
import list from '../../docs/credits/radio.json';

/** One recording: its line in docs/credits/radio.json is both its credit and its place on the air. `node tools/audio/radio_add.mjs` writes such a line. */
interface Track {
  what: string;
  station: string;
  title: string;
  titleFa: string;
  author: string;
  authorFa: string;
  instrument?: string;
  instrumentFa?: string;
  secs: number;
  lufs: number;
  licence: string;
}
interface Station {
  id: string;
  en: string;
  fa: string;
  from: number;
  list: Track[];
  len: number;
}
/** Invented names. A station without recordings is not on the dial. */
const NAMES: [string, string, string][] = [
  ['chainak', 'Teapot Radio', 'رادیو چاینک'],
  ['charmaghz', 'Walnut Radio', 'رادیو چارمغز'],
  ['sandali', 'Sandali Stories', 'قصه‌های صندلی'],
];
/** Seconds of quiet between two recordings; the loudness all of them are brought to. */
const GAP = 1.6,
  LOUD = -18;
/** Small radios in shops and tea houses: station, anchor or x and z, metres up, hours. The old man's dambura has the second tea house for itself in the evening. */
const SETS: [string, string | [number, number], number, number, number][] = [
  ['chainak', [120, -245], 2, 7, 21],
  ['charmaghz', [610, -245], 2, 7, 21],
  ['chainak', [1010, -245], 2, 7, 21],
  ['charmaghz', 'teahouse_door', 2, 7, 21],
  ['chainak', 'teahouse2_seat', 1.2, 7, 16.5],
  ...['stayesh', 'marriott', 'taj', 'shahrnaw', 'dubai'].map((h, i): [string, string, number, number, number] => [i % 2 ? 'charmaghz' : 'chainak', 'hall_' + h, 3, 18, 23]),
];
/** Our own music is named when it is switched on, a guest's every time it begins. */
const OWN = /same as the game/;
const REACH = 45,
  KEY = 'bamyan.radio';

/** A loudspeaker. The file is streamed, so nothing of it is fetched before it plays or kept in memory. */
class Speaker {
  private el = new Audio();
  private gain: GainNode;
  private vol: Knob;
  on: Station | null = null;
  track: Track | null = null;
  private asked = 0;
  constructor(
    private m: Mixer,
    private base: string,
    to: AudioNode,
    low: number,
    high: number,
    private lost: (t: Track) => void,
  ) {
    const c = m.ctx,
      cut = (type: BiquadFilterType, f: number) => {
        const n = c.createBiquadFilter();
        n.type = type;
        n.frequency.value = f;
        return n;
      },
      a = cut('highpass', low),
      b = cut('lowpass', high);
    this.el.preload = 'none';
    this.gain = c.createGain();
    this.vol = new Knob(c, this.gain.gain, 0);
    c.createMediaElementSource(this.el).connect(a);
    a.connect(b);
    b.connect(this.gain);
    this.gain.connect(to);
    this.el.onerror = () => {
      if (this.track) this.lost(this.track);
      this.track = null;
    };
  }
  level(v: number, tc = 0.15) {
    this.vol.to(this.track ? v * Math.pow(10, (LOUD - this.track.lufs) / 20) : 0, tc);
  }
  off() {
    if (!this.on) return;
    this.on = null;
    this.track = null;
    this.vol.to(0, 0.05);
    this.el.pause();
  }
  hold() {
    if (!this.el.paused) this.el.pause();
  }
  /** Follows the programme of the station: whoever switches on late comes in the middle of a song. Returns the recording that has just begun. */
  follow(s: Station, clock: number): Track | null {
    const now = this.m.ctx.currentTime,
      fresh = this.on !== s;
    this.on = s;
    let t = (clock + s.from) % s.len,
      i = 0;
    while (i < s.list.length - 1 && t >= s.list[i].secs + GAP) t -= s.list[i++].secs + GAP;
    const q = s.list[i];
    // the last notes are not cut off if the file came late
    if (q !== this.track && t < q.secs && (fresh || !this.track || this.el.ended || t > 8)) {
      this.track = q;
      this.el.src = this.base + q.what;
      if (t > 1.5)
        this.el.addEventListener(
          'loadedmetadata',
          () => {
            this.el.currentTime = t;
          },
          { once: true },
        );
      this.asked = 0;
      this.play(now);
      return q;
    }
    if (this.el.paused && !this.el.ended && this.track) this.play(now);
    return null;
  }
  private play(now: number) {
    if (now < this.asked) return;
    this.asked = now + 1;
    this.el.play().catch(() => {
      /* not allowed before the first click, or switched over: asked again a second later */
    });
  }
}

/** Stations that go on whether anyone listens or not, heard from the car radio and from small sets in the bazaar. */
export class Radio {
  private dial: Station[] = [];
  private car: Speaker | null = null;
  private set: Speaker | null = null;
  private pan: PannerNode | null = null;
  private air: Knob | null = null;
  private spots: { s: string; x: number; y: number; z: number; a: number; b: number }[] = [];
  private at = -1;
  /** the station in the car, and how many were heard since it was switched on */ private tuned: Station | 'mine' | null = null;
  /** the player's own folder, the last place on the dial */ readonly mine: Mine;
  private tried = 0;
  private last = '';
  private held = 0;
  private heldAt = -1;
  private quiet = false;
  private aside = false;
  /** seconds the small set has been silent for the score */ private yields = 0;
  private slow = 1;
  constructor(
    private g: Game,
    private m: Mixer,
    private music: Music,
    /** the Dark Army lets no station be heard */ private town: { silenced: boolean },
  ) {
    this.mine = new Mine(m.ctx, m.world, (t) => g.ui.toast([t, ''], ['My music', 'موسیقی خودم']));
    this.fill(list as Track[]);
    try {
      this.last = localStorage.getItem(KEY) ?? '';
    } catch {
      /* no storage: the first station */
    }
    g.on('game:pause', (e) => {
      const now = m.ctx.currentTime;
      if (e.on) {
        if (this.heldAt < 0) this.heldAt = now;
        this.car?.hold();
        this.set?.hold();
        this.mine.hold();
      } else if (this.heldAt >= 0) {
        this.held += now - this.heldAt;
        this.heldAt = -1;
        this.slow = 1;
        if (this.tuned === 'mine') this.mine.play(false);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (this.tuned === 'mine' && this.heldAt < 0) {
        if (document.hidden) this.mine.hold();
        else this.mine.play(false);
      }
    });
  }
  private fill(all: Track[]) {
    const old = new Map(this.dial.map((s) => [s.id, s.from]));
    this.dial = NAMES.map(([id, en, fa]) => {
      const l = all.filter((t) => t.station === id),
        len = l.reduce((n, t) => n + t.secs + GAP, 0);
      return { id, en, fa, list: l, len, from: old.get(id) ?? Math.random() * len };
    }).filter((s) => s.list.length);
  }
  /** A file that cannot be played leaves the programme. */
  private lost = (bad: Track) => {
    this.fill(this.dial.flatMap((s) => s.list).filter((t) => t !== bad));
    if (this.tuned && this.tuned !== 'mine') this.tuned = this.find(this.tuned.id);
  };
  private find(id: string) {
    return this.dial.find((s) => s.id === id) ?? this.dial[0] ?? null;
  }
  init() {
    const w = this.g.world;
    for (const [s, p, up, a, b] of SETS) {
      if (!here.core && typeof p !== 'string') continue; /* a shop of Bamyan */
      const q = typeof p === 'string' ? w.anchors.get(p) : this.wall(p[0], p[1]);
      if (q) this.spots.push({ s, x: q.x, y: q.y + up, z: q.z, a, b });
    }
  }
  /** The front of the shops beside the road. */
  private wall(x: number, z: number) {
    const w = this.g.world,
      r = w.nearestRoad(x, z, 60, 4);
    if (r) {
      x = r.road.p[r.k];
      z = r.road.p[r.k + 2] - 7;
    }
    return { x, y: w.heightAt(x, z), z };
  }
  /** Car radio. Each press goes to the next station, starting with the one heard last; after the last one it is off. */
  press() {
    const line: (Station | 'mine')[] = [...this.dial, 'mine'],
      n = line.length;
    if (this.town.silenced) {
      this.hiss();
      this.g.ui.toast(['Only noise', 'فقط خش‌خش'], ['No station is on the air.', 'هیچ ایستگاهی روی موج نیست.']);
      return;
    }
    if (this.tuned && this.tried >= n) {
      this.off();
      this.g.ui.toast(['Radio off', 'رادیو خاموش']);
      return;
    }
    const s = this.tuned ? line[(line.indexOf(this.tuned) + 1) % n] : this.last === 'mine' ? 'mine' : (this.find(this.last) ?? 'mine');
    if (this.tuned === 'mine') this.mine.hold();
    this.tuned = s;
    this.tried++;
    this.keep(s === 'mine' ? s : s.id);
    if (s === 'mine') {
      this.car?.off();
      this.slow = 1;
      if (this.mine.state === 'ready') {
        this.hiss();
        this.mine.play();
      } else if (this.mine.state === 'asleep' && navigator.userActivation?.isActive) void this.choose();
      else
        this.g.ui.toast(
          ['My music', 'موسیقی خودم'],
          this.mine.state === 'asleep'
            ? ['Press Z to bring your songs back.', '{Z} را بزن تا آهنگ‌هایت باز بیاید.']
            : ['Press Z to choose the folder with your songs.', '{Z} را بزن و پوشه آهنگ‌هایت را انتخاب کن.'],
        );
      return;
    }
    this.car ??= new Speaker(this.m, this.g.assets.base, this.m.world, 90, 9000, this.lost);
    this.hiss();
    const t = this.car.follow(s, this.clock());
    this.tell(s, t ?? this.car.track);
    this.slow = 1;
  }
  private keep(id: string) {
    this.last = id;
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* not kept */
    }
  }
  /** The next song of the player's own folder, or the choice of one while there is none. */
  song() {
    if (this.tuned !== 'mine' || this.town.silenced) return;
    if (this.mine.state === 'ready') void this.mine.next();
    else void this.choose();
  }
  /** Opens the folder of the player's own music and says how it went. */
  async choose(other = false): Promise<Chosen> {
    const r = await this.mine.choose(other),
      t = this.g.ui;
    if (r === 'ok') {
      this.keep('mine');
      if (this.tuned === 'mine' && this.heldAt < 0) this.mine.play();
    } else if (r === 'empty')
      t.toast(
        ['No songs in this folder', 'در این پوشه آهنگی نیست'],
        ['The radio plays mp3, m4a, ogg, wav and flac.', 'رادیو mp3، m4a، ogg، wav و flac را می‌خواند.'],
      );
    else if (r === 'click')
      t.toast(
        ['Click with the mouse first', 'یک بار با ماوس'],
        [
          'The browser opens your folder only after a mouse click or a key: Settings, Sound, Choose my music.',
          'مرورگر پوشه‌ات را فقط با کلیک ماوس یا کیبورد باز می‌کند: تنظیمات، صدا، انتخاب موسیقی خودم.',
        ],
      );
    return r;
  }
  off() {
    this.tuned = null;
    this.tried = 0;
    this.car?.off();
    this.mine.hold();
    this.slow = 1;
  }
  duck(on: boolean) {
    this.quiet = on;
    this.slow = 1;
  }
  private clock() {
    return (this.heldAt >= 0 ? this.heldAt : this.m.ctx.currentTime) - this.held;
  }
  private tell(s: Station, t: Track | null) {
    const l = t
        ? [[t.title, t.titleFa], ...(OWN.test(t.licence) ? [] : [[t.author, t.authorFa]]), ...(t.instrument ? [[t.instrument, t.instrumentFa]] : [])]
        : [],
      say = (i: 0 | 1) =>
        l
          .map((x) => x[i])
          .filter(Boolean)
          .join('. ');
    this.g.ui.toast([s.en, s.fa], t ? [say(0), say(1)] : undefined);
  }
  /** The noise between two stations. */
  private hiss() {
    const c = this.m.ctx,
      n = Math.floor(c.sampleRate * 0.35),
      b = c.createBuffer(1, n, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n) * 0.09;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 0.7;
    s.buffer = b;
    s.connect(f);
    f.connect(this.m.bus.sfx);
    s.start();
  }
  update(dt: number) {
    if ((this.slow += dt) < 0.2 || this.heldAt >= 0 || this.m.ctx.state !== 'running') return;
    this.slow = 0;
    const g = this.g,
      m = this.m,
      mus = g.settings.music,
      clock = this.clock(),
      mute = this.town.silenced;
    if (mute && this.tuned) this.off();
    if (this.tuned === 'mine') this.mine.level(mus * mus * 1.7 * (this.quiet ? 0.5 : 1));
    else if (this.tuned && this.car) {
      const t = this.car.follow(this.tuned, clock);
      this.car.level(mus * mus * 1.7 * (this.quiet ? 0.5 : 1));
      if (t && !OWN.test(t.licence)) this.tell(this.tuned, t);
    }
    // the nearest set in reach plays; the one that plays keeps its place until another is clearly nearer
    const H = g.sky?.time ?? 12;
    let best = -1,
      bd = REACH;
    for (let i = 0; i < this.spots.length; i++) {
      const p = this.spots[i];
      if (H < p.a || H > p.b) continue;
      const d = m.dist(p.x, p.y, p.z) - (i === this.at ? 5 : 0);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (mute || this.tuned || !this.dial.length || mus < 0.02 || !/explore|tense|chase/.test(this.music.want ?? '')) best = -1; // silence that a scene has asked for is kept
    if (best < 0) {
      this.set?.off();
      this.at = -1;
    } else {
      const p = this.spots[best],
        d = m.dist(p.x, p.y, p.z);
      if (!this.set) {
        this.pan = m.panner(3);
        const lp = m.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.connect(this.pan);
        this.pan.connect(m.bus.sfx);
        this.air = new Knob(m.ctx, lp.frequency, 4000);
        this.set = new Speaker(m, g.assets.base, lp, 280, 3800, this.lost);
      }
      if (best !== this.at) {
        this.set.off();
        this.at = best;
        m.place(this.pan!, p.x, p.y, p.z);
      }
      const s = this.find(p.s);
      /* never two pieces at once: it is heard in the rests of the score */ const score = !!this.music.playing;
      this.yields = score ? this.yields + 0.2 : 0;
      if (this.yields > 2.5) this.set.hold();
      else if (s && !score) this.set.follow(s, clock);
      this.air!.to(d > m.close && (m.occluded?.(p.x, p.y, p.z) ?? false) ? 800 : 4000, 0.2);
      this.set.level(score ? 0 : 0.75 * Math.min(1, mus / 0.3) * Math.min(1, (REACH - d) / 12) * (this.quiet ? 0.6 : 1), score ? 0.6 : 0.15);
    }
    const aside = !!this.tuned;
    if (aside !== this.aside) m.radio((this.aside = aside));
  }
  /** For tests. */
  get state() {
    const f = (q: Speaker | null) => (q?.on ? { station: q.on.id, what: q.track?.what } : null);
    return { car: f(this.car), set: f(this.set), at: this.at, aside: this.aside, dial: this.dial.map((s) => s.id), spots: this.spots };
  }
}
