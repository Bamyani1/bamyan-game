/** Ministries, banks and public houses for the worker. */
import type { Mesh, P } from '../../../brick/mesh';
import { kit } from '../campus/house';
import { allOf } from '../campus/site';
import { bank } from './bank';
import { finance } from './finance';
import { cinema, fan } from './halls';
import { at, CINEMA, CRICKET, FAN, financeAt, FOOTBALL, SITES } from './plan';
import { cricket, football } from './sport';
const { houses, fields, walls, gates } = allOf(SITES),
  OWN: [P, (m: Mesh) => void][] = [
    [at(20, 9), bank],
    [financeAt(70, 9), finance],
    [FAN.p[2], fan],
    [CINEMA.p[1], cinema],
    [CRICKET.wicket, cricket],
    [[FOOTBALL.pitch[0] + 30, FOOTBALL.pitch[1] + 40], football],
  ];
export const { BLOCKS, MID, build } = kit(houses, fields, [4200, 350], { at: OWN.map((o) => o[0]), draw: (m, has) => OWN.forEach(([p, draw]) => has(...p) && draw(m)) }, walls, gates);
/** for pictures without the game */ export const GROUND = 10.4;
