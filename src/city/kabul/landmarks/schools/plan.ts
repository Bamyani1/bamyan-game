/**
 * Schools of Kabul on the kit of the campus. Table: tools/geo/cities/kabul_blocks/schools.json. Outlines: OpenStreetMap (ODbL).
 * Habibia: floors from the open map; roofs, yard, pitches, second house and the line of the fence from the satellite picture of 16 December 2022
 * (Satellogic EarthView, 1 m, CC BY 4.0). Guesses: windows, colours of the walls, doors, fence and gate.
 */
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES: Record<string, Site> = SITE;
export const HANDS = handsOf('schools', SITES);
export const GROUNDS = yardsOf(SITES);
