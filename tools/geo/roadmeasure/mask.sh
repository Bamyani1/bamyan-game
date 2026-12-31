#!/bin/sh
# Learn the road mask on a Colab T4 (about 10 minutes, under one unit) and bring out/mask.png back. The machine is always given back.
H=$(cd "$(dirname "$0")" && pwd); S=$(cd "$H/../../.." && pwd)/work; C="$HOME/.local/bin/colab"; N=kabulmask
"$S/venv/bin/python" "$H/labels.py" || exit 1
trap '"$C" stop -s $N' EXIT
"$C" new -s $N --gpu T4 && "$C" upload -s $N "$S/data/bare.tif" /content/bare.tif && "$C" upload -s $N "$S/out/labels.png" /content/labels.png || exit 1
"$C" exec -s $N -f "$H/mask_colab.py" --timeout 900 && "$C" download -s $N /content/mask.png "$S/out/mask.png"
ls -l "$S/out/mask.png"
