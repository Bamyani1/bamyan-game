#!/bin/sh
# One folder of pictures through Neon. usage: ask.sh FOLDER OUTNAME   (Mac only; can't bill: AI credits are switched off for the call)
H=$(cd "$(dirname "$0")" && pwd); S=$(cd "$H/../../.." && pwd)/work
[ -s "$S/neon/$2.ok" ] && exit 0
mkdir -p "$S/neon"; cd "$S/ask/$1" || exit 1
n=$(printf %02d $(ls *.png | wc -l))
"$HOME/.local/bin/agy" -p "$(sed "s/COUNT/$n/g" "$H/prompt.txt")" --model gemini-4-neon-low --sandbox --settings '{"useG1Credits":false}' --output-format json --print-timeout 9m > "$S/neon/$2.json" 2> "$S/neon/$2.err"
python3 -I "$H/check.py" "$S/neon/$2.json" "$S/ask/$1" && touch "$S/neon/$2.ok" && echo 1 > "$S/neon/$2.ok"
