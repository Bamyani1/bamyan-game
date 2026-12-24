/** Shrinks pictures beside the game, for spare.ts. */
self.onmessage = async (e: MessageEvent<{ i: ImageBitmap; w: number; h: number }>) => {
  const { i, w, h } = e.data; let small: ImageBitmap | null = null; try { small = await createImageBitmap(i, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); } catch { /* the picture is kept as it is */ }
  i.close(); (self as unknown as Worker).postMessage(small, small ? [small] : []);
};
