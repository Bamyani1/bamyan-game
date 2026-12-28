import { make } from './forge.jobs';
const me = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage(v: unknown, t: Transferable[]): void };
const buffers = (v: unknown): ArrayBuffer[] =>
  ArrayBuffer.isView(v) ? [v.buffer as ArrayBuffer] : v && typeof v === 'object' ? Object.values(v).flatMap(buffers) : [];
me.onmessage = (e) => {
  const { n, k, d } = e.data;
  const v = make(k, d);
  me.postMessage({ n, v }, [...new Set(buffers(v))]);
};
