/** Hospitals of Kabul on the kit of the campus. Table: tools/geo/cities/kabul_blocks/hospitals.json. */
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES = SITE as unknown as Record<string, Site>;
export const HANDS = handsOf('hospitals', SITES);
export const GROUNDS = yardsOf(SITES);
