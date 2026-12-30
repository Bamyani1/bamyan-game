#!/bin/bash
# On a Colab L4 or A100, in this folder: bash run.sh shapes1.json [folder with the pictures, ../pieces if left out]
# The work stops after 20 minutes at the latest, results stay in box/out. Whoever started the machine gives it back.
A=$(cd "$(dirname "$0")" && pwd) JOBS=$1 PICTURES=${2:-$A/../pieces} BOX=$A/box; export BOX
cd $A; rm -rf in tries; mkdir -p $BOX/out
exec > >(tee $BOX/out/log.txt | grep --line-buffered '^STEP') 2>&1
say() { echo "STEP [$((SECONDS / 60)) min] $*"; }
trap 'code=$?; [ $code = 0 ] && say "ALL DONE" || say "stopped with an error, code $code, see box/out/log.txt"; sleep 1' EXIT
set -e
card=$(nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader); say "graphics card: $card"
case $card in *L4*|*A100*) ;; *) say 'this job needs an L4 or an A100'; exit 3;; esac

fetch() {
  mkdir -p "$(dirname "$BOX/$2")"
  [ "$(stat -c %s "$BOX/$2" 2>/dev/null)" = "$1" ] || curl -sfL --retry 5 --retry-all-errors -C - -o "$BOX/$2" "$3"
  [ "$(stat -c %s "$BOX/$2")" = "$1" ] || { echo "wrong size: $2"; return 1; }
}
export -f fetch
xargs -P6 -L1 bash -c 'fetch "$@"' _ < weights.txt & weights=$!
say 'downloading the 3D model (23 GB) and installing packages'
[ -d pixal3d_repo ] || tar xf stage.tar
unset PYTHONPATH
command -v uv >/dev/null || pip install -q uv
[ -d py ] || uv venv -q --python 3.10 py
uv pip install -q --python py/bin/python --index-strategy unsafe-best-match --extra-index-url https://download.pytorch.org/whl/cu124 -r requirements.txt
uv pip install -q --no-deps --python py/bin/python wheels/*.whl
say 'packages ready'
export PYTHONUNBUFFERED=1 MPLBACKEND=agg OUT=out
timeout -k 20 240 py/bin/python cut_views.py $JOBS "$PICTURES"
[ -s tries ] || { say 'no shape has all its pictures'; exit 4; }
wait $weights; say 'weights ready'
TRIES=$(cat tries) timeout -k 20 $((1200 - SECONDS)) py/bin/python job.py
