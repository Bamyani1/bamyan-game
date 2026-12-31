// Outlines of a city's hand-built places as the game has them, for the Python tools: node tools/geo/city/byhand.mjs [kabul]   prints JSON [{ id, walk, p: [x, z, …] }], grounds laid out by hand with `yard`, `razed` where houses were pulled down
import { open } from './lay.mjs';
const id = process.argv[2] ?? 'kabul', g = await open(id), { BYHAND } = await g.load(`city/${id}/byhand.ts`).catch(() => ({ BYHAND: [] })), { YARDS } = await g.load(`city/${id}/yards.ts`).catch(() => ({ YARDS: [] }));
process.stdout.write(JSON.stringify([...BYHAND.filter((o) => !o.wild).map((o) => ({ id: o.id, walk: !!o.walk, razed: !!o.razed, p: o.p })), ...YARDS.filter((o) => o.lay || o.lawn).map((o) => ({ id: o.id, yard: true, p: o.p }))]), () => process.exit(0));
