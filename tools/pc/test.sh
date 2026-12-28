#!/bin/bash
# Tries the starters on a real Windows and a real Mac with a small made-up game (.github/workflows/pc.yml): bash tools/pc/test.sh <package folder> <command that starts it ...>
to=$1; shift
export BAMYAN_QUIET=1
"$@" > "$to/said.txt" 2>&1 &
for i in $(seq 40); do curl -s -o /dev/null http://localhost:5290/ && break; sleep 1; done
cat "$to/said.txt"
bad=0; n=0
while read -r f; do
  n=$((n + 1)); curl -s "http://localhost:5290/$f" | cmp - "$to/../dist/$f" || bad=$((bad + 1))
done < "$to/../list.txt"
gone=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:5290/nothing)
echo "$n files, wrong: $bad, a missing one answers $gone"
[ "$n" -gt 5 ] && [ $bad = 0 ] && [ "$gone" = 404 ]
