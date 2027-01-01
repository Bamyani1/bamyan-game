let helper: Worker | null = null,
  asked = 0;
const open = new Map<number, [(b: ImageBitmap) => void, (e: Error) => void]>();
/** Bytes of a picture, unpacked in a helper: already making a Blob of them is a question to the browser that the game waits for, 0.7 s of the loading time. The bytes are gone afterwards. */
export function unpack(bytes: ArrayBuffer, type = '', turn?: 'flipY' | 'none') {
  if (!helper) {
    helper = new Worker(new URL('./unpack.worker.ts', import.meta.url), { type: 'module' });
    helper.onmessage = (e: MessageEvent<{ id: number; pic?: ImageBitmap; err?: string }>) => {
      const { id, pic, err } = e.data,
        c = open.get(id);
      open.delete(id);
      if (pic) c?.[0](pic);
      else c?.[1](new Error(err));
    };
    helper.onerror = (e) => {
      for (const c of open.values()) c[1](new Error('helper: ' + e.message));
      open.clear();
      helper = null;
    };
  }
  return new Promise<ImageBitmap>((ok, no) => {
    const id = ++asked;
    open.set(id, [ok, no]);
    helper!.postMessage({ id, bytes, type, turn }, [bytes]);
  });
}
/** A picture that was fetched, unpacked beside the game. */
export const unpacked = async (r: Response) => unpack(await r.arrayBuffer(), r.headers.get('content-type') ?? '');
