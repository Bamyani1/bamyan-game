import { Mesh, type Built, type Lod, type P } from '../../../brick/mesh';
export const BLOCKS = [] as const;
export const MID: P = [0, 0];
export const build = (_: never, lod: Lod): Built => new Mesh(lod, MID).data();
