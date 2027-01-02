/** The hand-built sights of a city of tiles, one folder each under city/<id>/landmarks/. */
import type * as THREE from 'three';
import type { Game, System } from '../core/types';
import { shut } from './holy';
import { here, type CityId } from './index';
type Sight = () => Promise<{ create(g: Game): System }>;
/** One line each: name in messages, folder. */
const SIGHTS: Partial<Record<CityId, Record<string, Sight>>> = {
  kabul: {
    woods: () => import('./kabul/landmarks/woods/index'),
    citypark: () => import('./kabul/landmarks/citypark/index'),
    shahrnaw: () => import('./kabul/landmarks/shahrnaw/index'),
    khishti: () => import('./kabul/landmarks/khishti/index'),
    shamshira: () => import('./kabul/landmarks/shamshira/index'),
    arg: () => import('./kabul/landmarks/arg/index'),
    idgah: () => import('./kabul/landmarks/idgah/index'),
    babur: () => import('./kabul/landmarks/babur/index'),
    bala: () => import('./kabul/landmarks/bala/index'),
    rahman: () => import('./kabul/landmarks/rahman/index'),
    ghazi: () => import('./kabul/landmarks/ghazi/index'),
    zarnegar: () => import('./kabul/landmarks/zarnegar/index'),
    steps: () => import('./kabul/landmarks/steps/index'),
    darulaman: () => import('./kabul/landmarks/darulaman/index'),
    river: () => import('./kabul/landmarks/river/index'),
    oldwall: () => import('./kabul/landmarks/oldwall/index'),
    mazang: () => import('./kabul/landmarks/mazang/index'),
    hissar: () => import('./kabul/landmarks/hissar/index'),
    hozori: () => import('./kabul/landmarks/hozori/index'),
    kolola: () => import('./kabul/landmarks/kolola/index'),
    sakhi: () => import('./kabul/landmarks/sakhi/index'),
    asmai: () => import('./kabul/landmarks/asmai/index'),
    timur: () => import('./kabul/landmarks/timur/index'),
    gates: () => import('./kabul/landmarks/gates/index'),
    squares: () => import('./kabul/landmarks/squares/index'),
    bazaars: () => import('./kabul/landmarks/bazaars/index'),
    campus: () => import('./kabul/landmarks/campus/index'),
    schools: () => import('./kabul/landmarks/schools/index'),
    hospitals: () => import('./kabul/landmarks/hospitals/index'),
    offices: () => import('./kabul/landmarks/offices/index'),
    column: () => import('./kabul/landmarks/column/index'),
    serena: () => import('./kabul/landmarks/serena/index'),
    citycentre: () => import('./kabul/landmarks/citycentre/index'),
    mansions: () => import('./kabul/landmarks/mansions/index'),
    ruscentre: () => import('./kabul/landmarks/ruscentre/index'),
    weddings: () => import('./kabul/landmarks/weddings/index'),
    towers: () => import('./kabul/landmarks/towers/index'),
    shahrara: () => import('./kabul/landmarks/shahrara/index'),
    crags: () => import('./kabul/landmarks/crags/index'),
    silo: () => import('./kabul/landmarks/silo/index'),
    mosques: () => import('./kabul/landmarks/mosques/index'),
  },
};
export function create(g: Game): System {
  const l: System[] = [shut(g)];
  /* one that fails is reported and left out, the others stand */
  const each = async (what: string, f: (s: System) => unknown) => {
    await Promise.all(
      [...l].map(async (s) => {
        try {
          await f(s);
        } catch (e) {
          console.error(`[landmark ${s.name}] failed to ${what}`, e);
          l.splice(l.indexOf(s), 1);
        }
      }),
    );
  };
  return {
    name: 'landmarks',
    async init() {
      await Promise.all(
        Object.entries(SIGHTS[here.id] ?? {}).map(([n, f]) =>
          f().then(
            (m) => void l.push(m.create(g)),
            (e) => console.error(`[landmark ${n}] failed to load`, e),
          ),
        ),
      );
      await each('start', (s) => s.init?.());
    },
    async warm() {
      const o: THREE.Object3D[] = [];
      await each('warm', async (s) => o.push(...((await s.warm?.()) ?? [])));
      return o;
    },
    warmed: () => void each('warm', (s) => s.warmed?.()),
    fixed: (dt) => l.forEach((s) => s.fixed?.(dt)),
    update: (dt) => l.forEach((s) => s.update?.(dt)),
    late: (dt) => l.forEach((s) => s.late?.(dt)),
  };
}
