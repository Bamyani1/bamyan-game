import * as THREE from 'three';
/** Gives back the memory of pictures that the graphics chip holds already. three.js keeps every unpacked picture for good, in this game more than a gigabyte of them.
 *  Pictures of models shrink to 256 pixels, because painted cars, clothes and riders are still read from them; layered pictures (`once`) keep nothing.
 *  Afterwards such a picture cannot go to the chip a second time. So a clone of it with other settings, or `dispose` and then use again, has to come before it was first drawn. */
type Src = THREE.Texture['source']; type Held = { has(s: Src): boolean }; const SMALL = 256, WAIT = 20, GAP = 0.25, SLOW = 2, TOGETHER = 24;
export class Spare {
  private q: { s: Src; t: number }[] = []; private seen = new WeakSet<Src>(); private t = 0; private next = 0; /** on their way through the worker */ private busy = new Map<number, Src>(); private id = 0; private worker: Worker | null = null; /** for tests: pictures done, megabytes given back, longest halt in ms */ stats = { n: 0, mb: 0, ms: 0 };
  private hurry = false; private held: Held | null = null;
  /** Has just gone to the chip. */
  note(t: THREE.Texture) { const s = t.source, i = s.data as unknown; if (this.seen.has(s) || !(typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) || Math.max(i.width, i.height) <= SMALL) return; this.seen.add(s); this.q.push({ s, t: this.t }); this.rush(this.hurry, this.held); }
  /** Once a frame: one picture at a time, a while after it was first drawn. */
  step(dt: number, tight = false) {
    this.t += dt; const e = this.q[0]; if (!e || this.busy.size || this.t < this.next || this.t < e.t + WAIT) return; this.next = this.t + (tight ? SLOW : GAP); this.shrink();
  }
  /** Under the loading screen nobody sees a short halt: several at once, without a wait. Otherwise a gigabyte of them stayed for minutes. held: pictures that a clone still takes to the chip, where it would arrive small. */
  rush(on: boolean, held: Held | null = null) { this.hurry = on; this.held = held; while (on && this.busy.size < TOGETHER) { const k = this.q.findIndex((e) => !held?.has(e.s)); if (k < 0) return; this.shrink(k); } }
  private shrink(k0 = 0) {
    const [e] = this.q.splice(k0, 1); const id = ++this.id, i = e.s.data as ImageBitmap, k = SMALL / Math.max(i.width, i.height), t0 = performance.now();
    if (!this.worker) { this.worker = new Worker(new URL('./spare.worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = (m: MessageEvent<{ id: number; small: ImageBitmap | null }>) => this.done(m.data.id, m.data.small); this.worker.onerror = () => { this.q.length = 0; this.busy.clear(); }; }
    const w = Math.max(1, Math.round(i.width * k)), h = Math.max(1, Math.round(i.height * k)), took = (t: number) => { this.stats.ms = Math.max(this.stats.ms, performance.now() - t); }; this.busy.set(id, e.s);
    /* a rough copy costs half a millisecond and stands in while the worker makes the good one, which would halt the game for 3 to 6 */
    createImageBitmap(i, { resizeWidth: w, resizeHeight: h, resizeQuality: 'pixelated' }).then((rough) => { const t = performance.now(); this.stats.n++; this.stats.mb += (i.width * i.height * 4) / 1048576; e.s.data = rough; this.worker!.postMessage({ id, i, w, h }, [i]); took(t); }).catch((x: unknown) => { console.warn('picture kept', x); this.busy.delete(id); this.rush(this.hurry, this.held); }); took(t0);
  }
  private done(id: number, small: ImageBitmap | null) { const s = this.busy.get(id); this.busy.delete(id); if (s && small) { (s.data as ImageBitmap).close(); s.data = small; } this.rush(this.hurry, this.held); }
}
/** The data of this picture is needed by the graphics chip alone: it is let go as soon as it has arrived there, whoever else still points to it. */
export function once<T extends THREE.DataArrayTexture | THREE.DataTexture>(t: T): T {
  t.onUpdate = () => { t.onUpdate = null; const b = (t.image.data as Uint8Array).buffer as ArrayBuffer & { transfer?(n: number): ArrayBuffer }; try { b.transfer?.(0); } catch (e) { console.warn('layers kept', e); } }; return t;
}
/** The same for shapes: their lists are let go once the graphics chip has them. The bounding sphere must be known by then, and nothing may measure, copy or ray-test the shape afterwards. */
export function sent<T extends THREE.BufferGeometry>(g: T): T {
  if (!g.boundingSphere) g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) (a as THREE.BufferAttribute | null)?.onUpload(function (this: { array: THREE.TypedArray }) { this.array = new (this.array.constructor as new (n: number) => THREE.TypedArray)(0); } as never); return g;
}
