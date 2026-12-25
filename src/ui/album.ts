/** The player's own pictures, kept in this browser. Only the player sees them; nothing is sent anywhere. */
export interface Picture {
  id: number;
  at: number;
  caption: string;
  /** the place in the guide book that it shows */ place?: string;
  blob: Blob;
}
const MOST = 60;
let open: Promise<IDBDatabase | null> | null = null;
const db = () =>
  (open ??= new Promise((ok) => {
    try {
      const r = indexedDB.open('bamyan', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('pictures', { keyPath: 'id', autoIncrement: true });
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  }));
const ask = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> => {
  const d = await db();
  return d
    ? new Promise((ok) => {
        try {
          const t = d.transaction('pictures', mode),
            r = f(t.objectStore('pictures'));
          t.oncomplete = () => ok(r.result);
          t.onerror = t.onabort = () => ok(null);
        } catch {
          ok(null);
        }
      })
    : null;
};
/** All pictures, the newest first. */
export const pictures = async () => ((await ask('readonly', (s) => s.getAll() as IDBRequest<Picture[]>)) ?? []).reverse();
export const drop = (id: number) => ask('readwrite', (s) => s.delete(id));
/** Copies what is on the canvas now; packing it happens beside the game. When the album is full the oldest one goes, those of the guide book last. */
export function keep(from: HTMLCanvasElement, caption: string, place?: string) {
  const k = Math.min(1, 1920 / from.width),
    c = document.createElement('canvas');
  c.width = Math.round(from.width * k);
  c.height = Math.round(from.height * k);
  c.getContext('2d')!.drawImage(from, 0, 0, c.width, c.height);
  c.toBlob(
    (blob) => {
      if (!blob) return;
      void (async () => {
        await ask('readwrite', (s) => s.add({ at: Date.now(), caption, place, blob }));
        const all = (await pictures()).reverse();
        if (all.length > MOST) {
          const latest = new Map(all.filter((p) => p.place).map((p) => [p.place, p.id])),
            old = all.find((p) => !p.place || latest.get(p.place) !== p.id) ?? all[0];
          await drop(old.id);
        }
      })();
    },
    'image/webp',
    0.88,
  );
}
/** Gives a picture to the player as a file. */
export function save(p: Picture) {
  const a = document.createElement('a'),
    u = URL.createObjectURL(p.blob);
  a.href = u;
  a.download = `${p.caption
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()}.${p.blob.type.split('/')[1]}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
