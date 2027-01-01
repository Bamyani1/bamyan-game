/** Whom one plays. Arezu is the main character: in Kabul always she, in the old free play of Bamyan whoever was chosen last. Light enough for the first file of the page (ui/front.ts). */
export type Main = 'jan' | 'roya';
export const leadOf = (city: string, saved?: string): Main => (city === 'kabul' || saved === 'roya' ? 'roya' : 'jan');
