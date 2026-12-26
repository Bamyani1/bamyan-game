// Adds kinds of surface that were not prepared while loading (gate.raw) to src/core/kinds.json, see src/core/kinds.ts.
import fs from 'fs';
import path from 'path';
const FILE = path.resolve(import.meta.dirname, '../../src/core/kinds.json');
export function learn(raw) {
  const l = JSON.parse(fs.readFileSync(FILE, 'utf8')).map((k) => JSON.stringify(k)),
    was = l.length;
  for (const { kind } of raw) if (kind && !l.includes(kind)) l.push(kind);
  fs.writeFileSync(
    FILE,
    '[\n' +
      l
        .sort()
        .map((k) => '  ' + k)
        .join(',\n') +
      '\n]\n',
  );
  console.log(`learned ${l.length - was} kinds of surface, ${l.length} in src/core/kinds.json`);
}
