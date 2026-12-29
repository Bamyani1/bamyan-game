/** Small things that only show close to the eye. `?plain=cracks,moss,grain` leaves them out, and with `?qa` `__fine.cracks.value = 0` does so in the running game, to measure what they cost. */
const off = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('plain')?.split(',') ?? [],
  on = (k: string) => ({ value: off.includes(k) ? 0 : 1 });
export const fine = {
  /** joints in the rock of the cliff */ cracks: on('cracks'),
  /** on stones in the river */ moss: on('moss'),
  /** of wood */ grain: on('grain'),
};
if (typeof window !== 'undefined' && new URLSearchParams(location.search).has('qa')) (window as unknown as { __fine: typeof fine }).__fine = fine;
