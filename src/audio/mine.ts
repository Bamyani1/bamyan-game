/** The player's own music: a folder on this computer, read by this browser only. Nothing of it is uploaded, copied or loaded whole. */
type Dir = FileSystemDirectoryHandle & {
  queryPermission?(o: object): Promise<PermissionState>;
  requestPermission?(o: object): Promise<PermissionState>;
  values(): AsyncIterable<FileSystemHandle>;
};
type Song = FileSystemFileHandle | File;
declare global {
  interface Window {
    showDirectoryPicker?(o?: object): Promise<FileSystemDirectoryHandle>;
  }
}
/** none: no folder yet; asleep: the browser wants one press before it opens the folder again; ready: there are songs. */
export type MineState = 'none' | 'asleep' | 'ready';
/** click: only a mouse or a key may open a folder, a controller may not. */
export type Chosen = 'ok' | 'empty' | 'click' | 'cancel';
const PLAYS = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i,
  READ = { mode: 'read' },
  MOST = 20000,
  LOUD = -18;

/** The browser keeps the folder's handle here, never the songs. */
function box<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((yes, no) => {
    const o = indexedDB.open('bamyan-music', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('folder');
    o.onerror = () => no(o.error);
    o.onsuccess = () => {
      const r = f(o.result.transaction('folder', mode).objectStore('folder'));
      r.onsuccess = () => {
        yes(r.result);
        o.result.close();
      };
      r.onerror = () => {
        no(r.error);
        o.result.close();
      };
    };
  });
}
/** A name for a file without tags: no number in front, no ending, no video id. */
export const plain = (n: string) =>
  n
    .replace(/\.\w+$/, '')
    .replace(/\s*[[(][\w-]{11}[\])]$/, '')
    .replace(/_/g, ' ')
    .replace(/^\d{1,3}\s*[-.)]\s*/, '')
    .trim() || n;
const mix = <T>(l: T[]) => {
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};

export class Mine {
  state: MineState = 'none';
  name = '';
  /** what plays, for tests */ now = '';
  private dir: Dir | null = null;
  private songs: Song[] = [];
  private i = -1;
  private url = '';
  private bad = 0;
  private turn = 0;
  private wanted = false;
  private el = new Audio();
  private gain: GainNode | null = null;
  private ear: AnalyserNode | null = null;
  private buf = new Float32Array(2048);
  /** loudness of the song so far, in dB */ private loud = -14;
  constructor(
    private ctx: AudioContext,
    private to: AudioNode,
    private tell: (title: string) => void,
  ) {
    this.el.onended = () => void this.next();
    this.el.onerror = () => {
      if (this.url) this.skip();
    };
    void this.wake();
  }
  get count() {
    return this.songs.length;
  }
  get playing() {
    return !this.el.paused;
  }

  /** At the start of the game: the folder of last time, if the browser still allows it. */
  private async wake() {
    try {
      const d = (await box('readonly', (s) => s.get('dir'))) as Dir | undefined;
      if (!d || this.dir) return;
      this.dir = d;
      this.name = d.name;
      this.state = 'asleep';
      if (!d.queryPermission || (await d.queryPermission(READ)) === 'granted') await this.scan();
    } catch {
      /* no storage or the folder is gone: it can be chosen again */
    }
  }
  /** Has to run inside a press of a key or the mouse, the browser asks for that. A folder that sleeps is only woken, unless another one is wanted. */
  async choose(other = false): Promise<Chosen> {
    if (navigator.userActivation && !navigator.userActivation.isActive) return 'click';
    try {
      if (this.dir && this.state === 'asleep' && !other) {
        if (this.dir.requestPermission && (await this.dir.requestPermission(READ)) !== 'granted') return 'cancel';
        return (await this.scan()) ? 'ok' : 'empty';
      }
      if (window.showDirectoryPicker) {
        const d = (await window.showDirectoryPicker({ id: 'music', startIn: 'music', ...READ })) as Dir;
        this.dir = d;
        this.name = d.name;
        await box('readwrite', (s) => s.put(d, 'dir')).catch(() => {});
        return (await this.scan()) ? 'ok' : 'empty';
      }
      const f = await this.ask();
      if (!f) return 'cancel';
      this.name = f[0]?.webkitRelativePath.split('/')[0] ?? '';
      return this.take(f.filter((x) => PLAYS.test(x.name))) ? 'ok' : 'empty';
    } catch (e) {
      const n = (e as DOMException).name;
      return n === 'SecurityError' || n === 'NotAllowedError' ? 'click' : n === 'AbortError' ? 'cancel' : 'empty';
    }
  }
  /** Browsers that cannot remember a folder: it is chosen anew each time. */
  private ask() {
    return new Promise<File[] | null>((done) => {
      const i = document.createElement('input');
      i.type = 'file';
      i.multiple = true;
      i.webkitdirectory = true;
      i.onchange = () => done([...(i.files ?? [])]);
      i.addEventListener('cancel', () => done(null));
      i.click();
    });
  }
  private async scan() {
    const from = this.dir!,
      out: Song[] = [],
      walk = async (d: Dir, deep: number) => {
        for await (const h of d.values()) {
          if (out.length >= MOST) return;
          if (h.name.startsWith('.')) continue;
          if (h.kind === 'file') {
            if (PLAYS.test(h.name)) out.push(h as FileSystemFileHandle);
          } else if (deep < 6) await walk(h as Dir, deep + 1);
        }
      };
    await walk(from, 0);
    return this.dir === from && this.take(out);
  }
  private take(l: Song[]) {
    this.stop();
    this.songs = mix(l);
    this.i = -1;
    this.bad = 0;
    this.state = l.length ? 'ready' : 'none';
    return l.length > 0;
  }
  forget() {
    this.stop();
    this.dir = null;
    this.songs = [];
    this.name = '';
    this.state = 'none';
    void box('readwrite', (s) => s.delete('dir')).catch(() => {});
  }
  private stop() {
    this.wanted = false;
    this.turn++;
    this.el.pause();
    if (this.url) {
      URL.revokeObjectURL(this.url);
      this.url = '';
      this.el.removeAttribute('src');
    }
    this.now = '';
  }

  private wire() {
    if (this.gain) return;
    const c = this.ctx,
      a = c.createMediaElementSource(this.el);
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.ear = c.createAnalyser();
    a.connect(this.ear);
    a.connect(this.gain);
    this.gain.connect(this.to);
  }
  /** On: the song goes on where it stood. */
  play(say = true) {
    if (this.state !== 'ready') return;
    this.wire();
    this.wanted = true;
    if (this.url) {
      void this.el.play().catch(() => {});
      if (say) this.tell(this.now);
    } else void this.next();
  }
  hold() {
    this.wanted = false;
    this.el.pause();
  }
  /** The next one of the shuffled songs; when all have played they are shuffled again, and the last one does not come first. */
  async next(on = true) {
    if (!this.songs.length) return;
    this.wire();
    this.wanted = on;
    const me = ++this.turn;
    if (++this.i >= this.songs.length) {
      const last = this.songs[this.songs.length - 1];
      mix(this.songs);
      if (this.songs.length > 1 && this.songs[0] === last) this.songs.push(this.songs.shift()!);
      this.i = 0;
    }
    const s = this.songs[this.i];
    let f: File;
    try {
      f = s instanceof File ? s : await s.getFile();
    } catch (e) {
      if (me !== this.turn) return;
      if ((e as DOMException).name === 'NotAllowedError') {
        this.stop();
        this.state = 'asleep';
        return;
      }
      return this.skip();
    }
    if (me !== this.turn) return;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(f);
    this.loud = -14;
    this.now = plain(f.name);
    this.el.src = this.url;
    if (this.wanted)
      void this.el
        .play()
        .then(() => {
          this.bad = 0;
        })
        .catch(() => {});
    const t = await Promise.race([this.title(f), new Promise<string>((r) => setTimeout(() => r(''), 4000))]);
    if (me !== this.turn) return;
    if (t) this.now = t;
    if (this.wanted) this.tell(this.now);
  }
  /** A file that cannot be played leaves the list. After many in a row the folder itself is gone: the station falls silent, and the next press looks again. */
  private skip() {
    this.songs.splice(this.i--, 1);
    if (++this.bad > 12 || !this.songs.length) {
      this.stop();
      this.songs = [];
      this.state = this.dir ? 'asleep' : 'none';
      return;
    }
    void this.next(this.wanted);
  }
  private async title(f: File) {
    try {
      const { parseBlob } = await import('music-metadata'),
        { title, artist } = (await parseBlob(f, { duration: false, skipCovers: true, skipPostHeaders: true })).common;
      return title ? [title, artist].filter(Boolean).join(' · ') : '';
    } catch {
      return '';
    }
  }
  /** Five times a second. Songs come very loud or very soft: each is slowly brought near the level of the stations. */
  level(v: number) {
    if (!this.gain || !this.ear) return;
    if (this.wanted && this.url && this.el.paused && !this.el.ended) void this.el.play().catch(() => {});
    /* not allowed before the first click */ if (this.playing) {
      this.ear.getFloatTimeDomainData(this.buf);
      let q = 0;
      for (const x of this.buf) q += x * x;
      const db = 10 * Math.log10(q / this.buf.length + 1e-9);
      if (db > -45) this.loud += (db - this.loud) * 0.02;
    }
    this.gain.gain.setTargetAtTime(v * Math.pow(10, Math.max(-12, Math.min(8, LOUD - this.loud)) / 20), this.ctx.currentTime, 0.2);
  }
}
