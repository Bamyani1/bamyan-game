import { build, type Block } from './shape'; import type { Lod } from './mesh'; import { sheet } from './tiles';
export type Ask = { id: number; job: 'sheet' } | { id: number; job: 'build'; block: Block; lod: Lod };
onmessage = (e: MessageEvent<Ask>) => {
  const q = e.data; try { if (q.job === 'sheet') { const r = sheet(); postMessage({ id: q.id, r }, { transfer: [r.image, r.mean.buffer] }); } else { const r = build(q.block, q.lod); postMessage({ id: q.id, r }, { transfer: [r.pos.buffer, r.nor.buffer, r.uv.buffer, r.k.buffer, r.idx.buffer] }); } } catch (x) { postMessage({ id: q.id, err: String((x as Error).stack ?? x) }); }
};
