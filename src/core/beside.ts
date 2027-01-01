import type { findPlots } from '../world/plots';
import type { World, WorldJson } from '../world/world';
import type { StripGeo } from '../world/strips';
import type { Packed } from './blob';
type Bytes = Uint8Array<ArrayBuffer>;
/** What can be asked: [question, answer]. */
export interface Asked {
  /** the map itself, before the other questions */ map: [Pick<World, 'h' | 'far' | 'res' | 'half' | 'cell' | 'splatA' | 'splatB' | 'trees'>, null];
  /** slopes of the ground */ near: [null, Bytes];
  /** slopes of the mountains around */ far: [{ res: number; half: number }, Bytes];
  plots: [/** channels between the plots */ number[][], ReturnType<typeof findPlots>];
  /** the roads of the town, and which ground lies under them: see covered() in strips.ts */ roads: [
    Pick<WorldJson, 'roads' | 'bridges'>,
    { strips: StripGeo[]; under: Bytes },
  ];
  /** the painted ground of the map screen */ relief: [{ splatA: ImageData }, Uint8ClampedArray<ArrayBuffer>];
  /** pictures for `layers` that the page has fetched, by their address */ had: [Record<string, Packed>, null];
  /** list: name, colour when it is missing, file ending. S: pixels a side */ layers: [
    { base: string; list: [string, number, string][]; S: number },
    { cd: Bytes; nd: Bytes; avg: number[][] },
  ];
}
/** Long sums about the whole map, worked out beside the game while it loads. */
export class Beside {
  private w = new Worker(new URL('./beside.worker.ts', import.meta.url), { type: 'module' });
  private n = 0;
  private open = new Map<number, [(r: never) => void, (e: Error) => void]>();
  constructor() {
    this.w.onmessage = (e: MessageEvent<{ id: number; r: never; err?: string }>) => {
      const { id, r, err } = e.data,
        c = this.open.get(id)!;
      this.open.delete(id);
      if (err) c[1](new Error(err));
      else c[0](r);
    };
    this.w.onerror = (e) => {
      for (const c of this.open.values()) c[1](new Error('helper: ' + e.message));
      this.open.clear();
    };
  }
  ask<K extends keyof Asked>(job: K, q: Asked[K][0]) {
    return new Promise<Asked[K][1]>((ok, no) => {
      const id = ++this.n;
      this.open.set(id, [ok as (r: never) => void, no]);
      this.w.postMessage({ id, job, q });
    });
  }
  end() {
    this.w.terminate();
  }
}
