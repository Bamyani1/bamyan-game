#!/bin/bash
# Run build steps one after another through the shared queue: queue.sh anims hero,man_a ...  (a comma list shares one slot). Retries when no slot came free.
T=/Users/bamyani/Desktop/test/tools/characters
for n in "$@"; do
  for try in $(seq 20); do
    if [ "$n" = anims ]; then c="$T/anims_out.sh"; else c="$T/deliver.sh ${n//,/ }"; fi
    if node /Users/bamyani/Desktop/test/tools/qa/heavy.mjs bash $c > /private/tmp/claude-501/s/074594854802/scratchpad/characters/queue.log 2>&1; then :; fi
    cat /private/tmp/claude-501/s/074594854802/scratchpad/characters/queue.log | grep -v "^ *at \|quantize"; echo "== $n $(date +%T)"
    grep -q "no free heavy slot" /private/tmp/claude-501/s/074594854802/scratchpad/characters/queue.log || break
  done
done; echo ALLDONE
