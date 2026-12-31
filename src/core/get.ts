/** Every file of the game comes in through here, in the page and in its helpers. The build packs files (tools/pack), this unpacks them: what is not packed goes through as it is, so `npm run dev` needs no packing. It counts the bytes for the loading screen too. */
const PAGE = typeof document !== 'undefined',
  line = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('salsal-load');
/** bytes that have arrived, files that are complete, what the game asked for in that order (`far`: asked by a helper, which fetches for itself), files on their way, and one that is asked for again because its line broke */
export const got = { bytes: 0, files: [] as string[], asked: [] as string[], far: [] as string[], open: 0, again: '', /** asked for and already fetched ahead, or on its way */ early: 0 };
if (PAGE) (window as unknown as { __got: typeof got }).__got = got; /* for tools/qa/download.mjs */
type Word = { n: number; file?: string; open?: number; again?: string; ask?: string };
const count = (n: number, file?: string, open = 0, again?: string, ask?: string, far = false) => {
  if (!PAGE) return line?.postMessage({ n, file, open, again, ask } satisfies Word);
  got.bytes += n;
  got.open += open;
  if (again !== undefined) got.again = again;
  if (file) got.files.push(file);
  if (ask) (far ? got.far : got.asked).push(ask);
};
if (PAGE && line)
  line.onmessage = (e: MessageEvent<Word>) => {
    count(e.data.n, e.data.file, e.data.open, e.data.again, e.data.ask, true);
  };
const nap = (ms: number) => new Promise((f) => setTimeout(f, ms));
async function read(r: Response) {
  const from = r.body!.getReader(),
    parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    parts.push(value);
    n += value.length;
    count(value.length);
  }
  if (parts.length === 1) return parts[0] as Uint8Array<ArrayBuffer>;
  const all = new Uint8Array(n);
  n = 0;
  for (const p of parts) {
    all.set(p, n);
    n += p.length;
  }
  return all;
}
const inflate = (b: Uint8Array<ArrayBuffer>) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
/** Heights: only how far each one lies off the plane through its three neighbours was kept, low bytes first, then high bytes. */
function grid(d: Uint8Array, n: number, w: number) {
  const a = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const z = d[i] | (d[n + i] << 8),
      x = i % w,
      l = x ? a[i - 1] : 0,
      u = i >= w ? a[i - w] : 0;
    a[i] = ((z >> 1) ^ -(z & 1)) + l + u - (x && i >= w ? a[i - w - 1] : 0);
  }
  return a.buffer;
}
export const BLOCK = 65536;
/** Lists of numbers: bytes of the same place in a row lie together, as they are (0), as the step from the row before (1), or as steps of two bytes (2). */
function rows(d: Uint8Array, len: number) {
  const out = new Uint8Array(len),
    blocks = Math.ceil(len / BLOCK);
  let o = blocks * 2;
  for (let b = 0; b < blocks; b++) {
    const at = b * BLOCK,
      size = Math.min(BLOCK, len - at),
      s = d[b * 2],
      how = d[b * 2 + 1],
      n = Math.floor(size / s);
    if (how === 2)
      for (let k = 0; k < s; k += 2) {
        const p = o + k * n;
        for (let i = 0, was = 0, q = at + k; i < n; i++, q += s) {
          const z = d[p + i] | (d[p + n + i] << 8);
          was = (was + ((z >> 1) ^ -(z & 1))) & 65535;
          out[q] = was;
          out[q + 1] = was >> 8;
        }
      }
    else
      for (let k = 0; k < s; k++) {
        const p = o + k * n;
        for (let i = 0, was = 0, q = at + k; i < n; i++, q += s) out[q] = was = how ? was + d[p + i] : d[p + i];
      }
    for (let i = n * s; i < size; i++) out[at + i] = d[o + i];
    o += size;
  }
  return out.buffer;
}
async function open(b: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer | Uint8Array<ArrayBuffer>> {
  /* SLS, kind, length, width of a row */ if (b[0] !== 83 || b[1] !== 76 || b[2] !== 83 || b.length < 12 || b[3] > 2) return b;
  const h = new DataView(b.buffer, b.byteOffset),
    raw = await inflate(b.subarray(12)),
    d = new Uint8Array(raw);
  return b[3] === 2 ? raw : b[3] ? grid(d, h.getUint32(4, true) / 2, h.getUint32(8, true)) : rows(d, h.getUint32(4, true));
}
/** Not every host knows what an .avif is: the name of a picture says it, unless a page came in its place. */
const kind = (name: string, said: string) => {
  const m = /\.(avif|webp|png|jpe?g)($|\?)/.exec(name);
  return m && !said.startsWith('text/') ? 'image/' + m[1].replace('jpg', 'jpeg') : said;
};
/** A file as it came, still packed. */
interface Raw {
  b: Uint8Array<ArrayBuffer>;
  status: number;
  type: string;
}
/** ms before a file is asked for again */ const WAIT = [600, 1800, 5400, 8000, 8000];
/** The whole file. A line that breaks, or a server that has no time, is tried again for half a minute; the loading screen says so (`got.again`). After that the error has `net` set. An answer that is no file comes back as it is. */
async function raw(name: string): Promise<Raw | Response> {
  count(0, undefined, 1);
  try {
    for (let n = 0; ; n++) {
      try {
        const r = await fetch(name);
        if (r.ok && r.body) {
          const b = await read(r);
          count(0, name, 0, n ? '' : undefined);
          return { b, status: r.status, type: r.headers.get('content-type') ?? '' };
        }
        if ((r.status < 500 && r.status !== 429) || n >= WAIT.length) {
          if (n) count(0, undefined, 0, '');
          return r;
        }
      } catch (e) {
        if (n >= WAIT.length) {
          /* given up: whoever asked says what is missing, or does without */ count(0, undefined, 0, '');
          throw Object.assign(new Error(`${name.split('/').pop()} did not arrive`), { net: true, cause: e });
        }
      }
      count(0, undefined, 0, name);
      await nap(WAIT[n]);
    }
  } finally {
    count(0, undefined, -1);
  }
}
/** What was fetched ahead of its time and waits to be asked for, by its full address. */
interface Early {
  p: Promise<Raw | Response | null>;
  /** bytes that lie here unasked */ n: number;
}
const early = new Map<string, Early>(),
  queue: string[] = [];
let lying = 0,
  flying = 0,
  most = 0,
  room = 0;
const full = (name: string) => new URL(name, document.baseURI).href;
function pump() {
  while (queue.length && flying < most && lying < room) {
    const k = queue.shift()!,
      e: Early = { n: 0, p: Promise.resolve(null) },
      end = (r: Raw | Response | null) => {
        flying--;
        if (r && 'b' in r && early.get(k) === e) lying += e.n = r.b.length;
        pump();
        return r;
      };
    flying++;
    e.p = raw(k).then(end, () => end(null));
    early.set(k, e);
  }
}
/** Fetches ahead what the game is going to ask for, in this order: the list of the build (tools/pack/first.json), so that the line is never idle while the game is busy building. `at`: so many at a time, `mb`: no more than this lies waiting. A second call ends the first: what nobody asked for is let go. Nothing in a helper. */
export function ahead(names: string[], at = 4, mb = 96) {
  if (!PAGE) return;
  early.clear();
  queue.length = lying = 0;
  most = at;
  room = mb * 1e6;
  for (const n of names) queue.push(full(n));
  pump();
}
/** From what was fetched ahead, or from the line. */
async function take(name: string): Promise<Raw | Response> {
  const k = full(name),
    e = early.get(k);
  if (!e) {
    const i = queue.indexOf(k);
    /* asked for before its turn: now */ if (i >= 0) queue.splice(i, 1);
    return raw(name);
  }
  early.delete(k);
  lying -= e.n;
  got.early++;
  pump();
  return (await e.p) ?? raw(name);
}
/** Like fetch, but the answer comes when the whole file is there, unpacked. */
export async function get(url: string | URL): Promise<Response> {
  const name = String(url);
  count(0, undefined, 0, undefined, name);
  const r = await (PAGE ? take(name) : raw(name));
  return 'b' in r ? new Response(await open(r.b), { status: r.status, headers: { 'content-type': kind(name, r.type) } }) : r;
}
