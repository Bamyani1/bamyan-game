/** Placeholder while tuning: prints the raw table. */
export async function kinds({ n, opt, has, one, fan }) {
  const S = { g: ['guard','guard','guard'], r: ['runner','guard','guard'], m: ['gunner','guard','guard'], s: ['sharp','guard','guard'], R:['runner'], M:['gunner'], S:['sharp'], G:['guard'], RR:['runner','runner','runner'], MM:['gunner','gunner','gunner'], SS:['sharp','sharp','sharp'], mr:['gunner','runner','guard','guard'], sr:['sharp','runner','guard','guard'], ms:['gunner','sharp','guard','guard'], r1:['runner','guard'], m1:['gunner','guard'], s1:['sharp','guard'], g1:['guard','guard'], rrgg:['runner','runner','guard','guard'], gg:['guard','guard','guard','guard'] };
  const places = ['post','bazaar','village'];
  if (has('log')) { const [q,way,far] = opt('case').split(':'); await one([{ id: 0, seed: +opt('log'), place: opt('place') ?? places[+opt('log') % 3], men: S[q], way, far: +(far||28), gun: opt('gun','ak'), log: true }]); return 0; }
  const cases = opt('case').split(',').map((c) => { const [q, way, far, gun] = c.split(':'); return { c, men: S[q], way, far: +(far || 28), gun: gun || 'ak' }; });
  const all = await fan(cases.flatMap((c, i) => Array.from({ length: n }, (_, k) => ({ id: i, seed: k + 1, place: places[k % 3], men: c.men, way: c.way, far: c.far, gun: c.gun }))));
  const q = (l, p) => { l = l.filter((v) => v !== null).sort((a, b) => a - b); return l[Math.min(l.length - 1, Math.floor(l.length * p))] ?? '-'; };
  cases.forEach((c, i) => { const l = all.filter((r) => r.id === i), sum = (f) => l.reduce((s, r) => s + f(r), 0), w = l.filter((r) => r.won !== null), d = l.filter((r) => r.died !== null);
    console.log(`${c.c.padEnd(16)} won ${Math.round(100*w.length/n)}% in ${q(l.map(r=>r.won),.5)} s, died ${Math.round(100*d.length/n)}% after ${q(l.map(r=>r.died),.1)}/${q(l.map(r=>r.died),.5)} s, lost ${(sum(r=>r.lost)/sum(r=>r.secs)*60).toFixed(0)}/min ${(sum(r=>r.lost)/n).toFixed(0)}/fight, hits ${(sum(r=>r.hits)/n).toFixed(1)}, shots ${(sum(r=>r.shots)/n).toFixed(0)}, beside ${l.filter(r=>r.beside!==null).length} at ${q(l.map(r=>r.beside),.5)} s, near ${q(l.map(r=>r.near),.5).toFixed?.(0)}, most ${Math.max(...l.map(r=>r.most))}, stuck ${sum(r=>r.stuck)}, soon ${(sum(r=>r.soon)/n).toFixed(0)}, by ${['guard','runner','gunner','sharp'].map(k=>sum(r=>r.from[k]??0)).join('/')}`); });
  return 0;
}
