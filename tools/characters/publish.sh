#!/bin/bash
# Compress into a staging folder, prove it with check.mjs, then copy to the game and add it to manifest.json: publish.sh <name>
R=$(cd "$(dirname "$0")/../.." && pwd); W=${W:-$R/work/characters} T=$R/tools/characters P=$R/public/assets/characters; n=$1
node $T/optimize.mjs $W/node $W/out $W/stage $n || exit 1
node $T/check.mjs $W/node $W/stage $n || { echo "NOT PUBLISHED $n"; exit 1; }
mkdir -p $P; cp $W/stage/$n.glb $P/; [ -f $W/stage/${n}_lod1.glb ] && cp $W/stage/${n}_lod1.glb $P/
python3 -I - $W/stage/manifest.json $P/manifest.json $n <<'PY'
import json, os, sys
s, d, n = sys.argv[1:]; a = json.load(open(s)); b = json.load(open(d)) if os.path.exists(d) else {**a, 'characters': {}}
if n == 'anims': b['animations'], b['skeleton'] = a['animations'], a['skeleton']
else: b['characters'][n] = a['characters'][n]
json.dump(b, open(d + '.tmp', 'w'), indent=1); os.replace(d + '.tmp', d)
PY
echo "PUBLISHED $n"
