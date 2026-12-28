/** For one measurement only: ?qa&without=trgsmh turns single changes of the mountains off. */
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search),
  list = q.has('qa') ? (q.get('without') ?? '') : '';
export const without = (c: string) => list.includes(c);
