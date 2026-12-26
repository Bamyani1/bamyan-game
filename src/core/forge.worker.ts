import { make } from './forge.jobs';
const me = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage(v: unknown, t: Transferable[]): void };
me.onmessage = (e) => {
  const { n, k, d } = e.data;
  const v = make(k, d) as object | null;
  me.postMessage(
    { n, v },
    v
      ? Object.values(v)
          .filter((a) => ArrayBuffer.isView(a))
          .map((a) => (a as Float32Array).buffer as ArrayBuffer)
      : [],
  );
};
