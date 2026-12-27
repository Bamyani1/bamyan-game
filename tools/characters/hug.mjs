// Lays a shawl on the coat under it and lets it bend with the coat, so that its ends do not stand off the back of a man who leans forward and his shoulder does not come through:
// node tools/characters/hug.mjs <nodeModulesDir> public/assets/characters/enemy/c_chapan_long.glb c_chapan_long_shawl c_chapan_long_coat
import { createRequire } from 'module';
import path from 'path';
import { pathToFileURL } from 'url';
const [, , nm, file, shawl, coat] = process.argv,
  r = createRequire(path.resolve(nm) + '/x.js'),
  imp = (m) => import(pathToFileURL(r.resolve(m)));
const { NodeIO } = await imp('@gltf-transform/core'),
  { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'),
  { MeshoptDecoder, MeshoptEncoder } = await imp('meshoptimizer');
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }),
  d = await io.read(file),
  R = d.getRoot(),
  skin = R.listSkins()[0],
  J = skin.listJoints(),
  size = (m) => Math.hypot(...m.slice(0, 3)),
  k = size(J[0].getWorldMatrix()) * size(skin.getInverseBindMatrices().getElement(0, [])), // metres in one unit of this file
  P = R.listMeshes().flatMap((m) => m.listPrimitives()),
  get = (n) => P.find((p) => p.getMaterial().getName() === n),
  all = (p, s) => ((a) => Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, [])))(p.getAttribute(s)),
  S = get(shawl),
  C = get(coat),
  s = all(S, 'POSITION').map((v) => v.map((x) => x * k)),
  c = all(C, 'POSITION').map((v) => v.map((x) => x * k)),
  cx = C.getIndices().getArray(),
  step = (a, b, x) => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - a) / (b - a)))),
  arm = J.map((j) => /Clavicle|UpperArm|Forearm|Hand|Finger/.test(j.getName())),
  CJ = all(C, 'JOINTS_0'),
  CW = all(C, 'WEIGHTS_0'),
  trunk = (i) => CJ[i].reduce((q, j, e) => q + (arm[j] ? CW[i][e] : 0), 0) < 0.35,
  bell = (d, wide) => Math.exp(-0.5 * (d / wide) ** 2),
  /** the mean of what `of` says about `list`, weighted by `near` */ mean = (list, near, of) => {
    let a = 0,
      b = 1e-9;
    for (const q of list) {
      const w = near(q);
      if (w > 1e-3) ((a += w * of(q)), (b += w));
    }
    return a / b;
  };
const chest = [];
for (let i = 0; i < cx.length; i += 3)
  if ([0, 1, 2].every((e) => trunk(cx[i + e]))) for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) chest.push([0, 1, 2].map((a) => (c[cx[i]][a] * u + c[cx[i + 1]][a] * v + c[cx[i + 2]][a] * (6 - u - v)) / 6));
const WIDE = Math.max(...chest.filter((q) => q[1] > 0.4 && q[1] < 0.5).map((q) => q[0])) - 0.04,
  /** how far the coat reaches there, to the back (-1) or to the front (1) */ reach = (x, y, side) => {
    let m = 0;
    for (const q of chest) if (Math.abs(q[1] - y) < 0.03 && Math.abs(q[0] - x) < 0.03) m = Math.max(m, q[2] * side);
    return m;
  },
  normals = (p) => {
    const key = (v) => v.map((x) => Math.round(x * 5000)).join(),
      sum = new Map(),
      ix = S.getIndices().getArray();
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, e] = [0, 1, 2].map((n) => p[ix[i + n]]),
        u = b.map((x, n) => x - a[n]),
        v = e.map((x, n) => x - a[n]),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (let q = 0; q < 3; q++) {
        const o = key(s[ix[i + q]]);
        sum.set(o, (sum.get(o) ?? [0, 0, 0]).map((x, m) => x + n[m]));
      }
    }
    return s.map((v) => unit(sum.get(key(v)) ?? [0, 1, 0]));
  },
  unit = (v) => ((l) => v.map((x) => x / l))(Math.hypot(...v) || 1);
const LIE = (v) => (v[2] < 0 ? 0.045 : 0.085),
  side = (v) => (v[2] < 0 ? -1 : 1),
  off = s.map((v) => v[2] * side(v) - reach(Math.min(v[0], WIDE), v[1], side(v))),
  every = s.map((_, i) => i),
  /** how far the shawl stands off round there, without its folds */ stands = (v) => mean(every, (i) => (side(s[i]) === side(v) ? bell(s[i][1] - v[1], 0.05) * bell(s[i][0] - v[0], 0.08) : 0), (i) => off[i]),
  to = s.map((v) => [v[0] - Math.max(0, v[0] - 0.05) * 0.25 * step(0.55, 0.3, v[1]), v[1], v[2] - side(v) * Math.max(0, stands(v) - LIE(v)) * step(0.02, 0.1, Math.abs(v[2])) * step(0.77, 0.42, v[1])]),
  n0 = normals(s),
  n1 = normals(to),
  A = Object.fromEntries(['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'].map((n) => [n, S.getAttribute(n)]));
/* its ends bend with the back as the coat does at that height; what lies on the shoulder stays as it is */
const of = c.map((_, i) => i).filter((i) => trunk(i) && c[i][0] > 0.02 && c[i][0] < 0.2);
s.forEach((v, i) => {
  A.POSITION.setElement(i, to[i].map((x) => x / k));
  A.NORMAL.setElement(i, unit(A.NORMAL.getElement(i, []).map((x, e) => x + n1[i][e] - n0[i][e])));
  const m = step(0.72, 0.5, v[1]),
    w = new Float64Array(J.length),
    was = [A.JOINTS_0.getElement(i, []), A.WEIGHTS_0.getElement(i, [])];
  let free = 1;
  was[0].forEach((j, e) => {
    if (arm[j]) free -= was[1][e] * m;
    w[j] += was[1][e] * (arm[j] ? 1 : 1 - m);
  });
  if (m)
    for (const j of J.keys()) if (!arm[j]) w[j] += Math.max(0, free) * m * mean(of, (q) => (side(c[q]) === side(v) ? bell(c[q][1] - v[1], 0.04) : 0), (q) => CJ[q].reduce((a, b, e) => a + (b === j ? CW[q][e] : 0), 0));
  const best = [...w].map((x, b) => [b, x]).sort((a, b) => b[1] - a[1]).slice(0, 4),
    whole = best.reduce((q, b) => q + b[1], 0);
  A.JOINTS_0.setElement(i, best.map((b) => b[0]));
  A.WEIGHTS_0.setElement(i, best.map((b) => b[1] / whole));
});
console.log(path.basename(file), s.length, 'points, stood off by', Math.max(...s.map(stands)).toFixed(3));
await io.write(file, d);
