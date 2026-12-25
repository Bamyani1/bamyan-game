// node far.mjs new.json far.json share : the same parts with fewer triangles for people far away, without hair; their pictures are <name>_cl.webp
import fs from 'fs'; import { createRequire } from 'module'; const { MeshoptSimplifier: M } = await import(createRequire(process.env.NODE_LIBS + '/x.js').resolve('meshoptimizer'));
const [, , src, out, share] = process.argv, D = JSON.parse(fs.readFileSync(src)); await M.ready; D.parts = D.parts.filter((p) => !/_(hair|opacity)$/.test(p.name));
for (const p of D.parts) {
  const n = p.pos.length / 3, A = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) A[i * 5 + c] = p.nor[i * 3 + c]; A[i * 5 + 3] = p.uv[i * 2]; A[i * 5 + 4] = p.uv[i * 2 + 1]; }
  const [ix] = M.simplifyWithAttributes(Uint32Array.from(p.ix), Float32Array.from(p.pos), 3, A, 5, [0.3, 0.3, 0.3, 1, 1], null, Math.round(p.ix.length / 3 * +share) * 3, 0.05), at = new Map(), pick = []; for (const i of ix) if (!at.has(i)) { at.set(i, pick.length); pick.push(i); }
  for (const [k, w] of [['pos', 3], ['nor', 3], ['uv', 2], ['si', 4], ['sw', 4]]) p[k] = pick.flatMap((i) => p[k].slice(i * w, i * w + w)); p.ix = Array.from(ix, (i) => at.get(i)); delete p.n; delete p.orm; p.plain = true; if (p.like) p.like += '.001'; p.name += '.001'; if (p.c) p.c = p.c.replace('_c.webp', '_cl.webp'); console.log(p.name, ix.length / 3);
}
fs.writeFileSync(out, JSON.stringify(D));
