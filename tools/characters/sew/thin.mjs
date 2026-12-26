// node thin.mjs <base path>: thins <base>.ix (Uint32) with <base>.pos and <base>.att (Float32) to the number of triangles in <base>.json
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const base = process.argv[2];
const { triangles, weights } = JSON.parse(readFileSync(base + '.json', 'utf8'));
const read = (end, Kind) => new Kind(new Uint8Array(readFileSync(base + end)).buffer);
await MeshoptSimplifier.ready;
const [ix, error] = MeshoptSimplifier.simplifyWithAttributes(read('.ix', Uint32Array), read('.pos', Float32Array), 3, read('.att', Float32Array), weights.length, weights, null, triangles * 3, 1);
writeFileSync(base + '.thin', new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength));
console.log(ix.length / 3, 'triangles, error', error.toFixed(4));
