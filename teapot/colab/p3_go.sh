#!/bin/sh
# Ask for a strong card, run the whole job on it, fetch files as they appear, always give the card back.
S=$(cd "$(dirname "$0")" && pwd); C=$HOME/.local/bin/colab; mkdir -p "$S/out"
got=""
CARDS=${CARDS:-"A100 L4 G4"}
round=0
while [ -z "$got" ] && [ $round -lt 9 ]; do
  for g in $CARDS; do
    out=$($C new -s tea --gpu $g $SHAPE 2>&1)
    if echo "$out" | grep -q "READY"; then got=$g; break; fi
    echo "$(date +%T) $g: $(echo "$out" | grep -oE 'HTTP [0-9]+|rejected|refused' | head -1)"
  done
  round=$((round+1)); [ -z "$got" ] && sleep 120
done
[ -z "$got" ] && { echo "NO CARD"; exit 1; }
echo "GOT $got $(date +%T)"
trap '$C stop -s tea >/dev/null 2>&1; echo "card given back $(date +%T)"' EXIT INT TERM
$C exec -s tea -f "$S/mk.py" >/dev/null 2>&1
if ls "$S"/wheels/*.whl >/dev/null 2>&1; then
  $C exec -s tea -f "$S/mkw.py" >/dev/null 2>&1
  for w in "$S"/wheels/*.whl; do $C upload -s tea "$w" /content/wheels/$(basename "$w") >/dev/null 2>&1 || { echo "upload failed: $w"; exit 1; }; done
fi
for f in shim.py setup.sh p3.sh run_p3d.py spconv.py; do $C upload -s tea "$S/$f" /content/$f >/dev/null 2>&1 || echo "upload failed: $f"; done
$C upload -s tea "$S/../prop/prop.png" /content/in/prop.png >/dev/null 2>&1 || echo "upload failed: prop.png"
fetch() {
  $C download -s tea /content/all.log "$S/all.log" >/dev/null 2>&1
  mkdir -p "$S/wheels"
  for w in $($C ls -s tea /content/wheels 2>/dev/null | grep -oE '[A-Za-z0-9_.+-]+\.whl' | sort -u); do
    [ -f "$S/wheels/$w" ] || { $C download -s tea /content/wheels/$w "$S/wheels/$w.part" >/dev/null 2>&1 && mv "$S/wheels/$w.part" "$S/wheels/$w"; }
  done
  for f in $($C ls -s tea /content/out 2>/dev/null | grep -oE '(cutout|trellis|pixal|latent)[A-Za-z0-9_-]*\.(glb|png|pt)' | sort -u); do
    [ -f "$S/out/$f" ] || { $C download -s tea /content/out/$f "$S/out/$f.part" >/dev/null 2>&1 && mv "$S/out/$f.part" "$S/out/$f" && echo "$(date +%T) got $f"; }
  done
}
$C exec -s tea -f "$S/sh.py" --env CMD="bash /content/p3.sh 2>&1 | tee /content/all.log" --timeout 900 > "$S/exec.log" 2>&1 &
job=$!
idle=0
while :; do
  sleep 60; fetch
  grep -q "Connection was lost" "$S/exec.log" && { echo "connection lost"; break; }
  grep -q "^ALL DONE" "$S/all.log" 2>/dev/null && break
  if ! kill -0 $job 2>/dev/null; then
    $C sessions 2>/dev/null | grep -q "\[tea\]" || { echo "machine gone"; break; }
    idle=$((idle+1)); [ $idle -gt 5 ] && break
  fi
done
sleep 45; fetch
echo "FINISHED $(date +%T)"; ls "$S/out"
