#!/bin/sh
# Learn the road mask on a Colab T4 (about 10 minutes, under one unit) and bring out/mask.png back. The machine is always given back.
H=$(cd "$(dirname "$0")" && pwd); S=$(cd "$H/../../.." && pwd)/work; C="$HOME/.local/bin/colab"; N=kabulmask
"$S/venv/bin/python" "$H/labels.py" || exit 1
trap '"$C" stop -s $N' EXIT
put() { for t in 1 2 3; do "$C" upload -s $N "$1" "$2" && return 0; done; return 1; }
rm -f "$S"/data/part_*; split -b 5m "$S/data/bare.tif" "$S/data/part_"      # one large upload times out
"$C" new -s $N --gpu T4 && put "$S/out/labels.png" /content/labels.png || exit 1
for f in "$S"/data/part_*; do put "$f" "/content/$(basename "$f")" || exit 1; done
"$C" exec -s $N -f "$H/mask_colab.py" --timeout 900 && "$C" download -s $N /content/mask.png "$S/out/mask.png"
ls -l "$S/out/mask.png"
