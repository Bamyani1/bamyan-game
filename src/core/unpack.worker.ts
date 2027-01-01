/** Unpacks pictures beside the game, see picture.ts. */
onmessage = async (e: MessageEvent<{ id: number; bytes: ArrayBuffer; type: string; turn?: 'flipY' | 'none' }>) => {
  const { id, bytes, type, turn } = e.data,
    say = postMessage as unknown as (m: unknown, t?: Transferable[]) => void;
  try {
    const pic = await createImageBitmap(new Blob([bytes], { type }), { ...(turn ? { imageOrientation: turn } : {}), premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    say({ id, pic }, [pic]);
  } catch (x) {
    say({ id, err: String(x) });
  }
};
