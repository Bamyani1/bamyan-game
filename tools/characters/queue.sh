#!/bin/bash
# Run build steps one after another through the shared queue: queue.sh anims hero,man_a ...  (a comma list shares one slot). Retries when no slot came free.
R=$(cd "$(dirname "$0")/../.." && pwd); W=${W:-$R/work/characters} T=$R/tools/characters
for n in "$@"; do
  for try in $(seq 20); do
    if [ "$n" = anims ]; then c="$T/anims_out.sh"; else c="$T/deliver.sh ${n//,/ }"; fi
    if node $R/tools/qa/heavy.mjs bash $c > $W/queue.log 2>&1; then :; fi
    cat $W/queue.log | grep -v "^ *at \|quantize"; echo "== $n $(date +%T)"
    grep -q "no free heavy slot" $W/queue.log || break
  done
done; echo ALLDONE
