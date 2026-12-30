# shapes.sh <port> [front|all] <name=strength> ...: the head with the eyes in other shapes (almond.py): built, painted and drawn as o/<name>_*.jpg; all: also turned, in the light of the game, half shut and shut
. /tmp/w/h3/env.sh; W=fit8; P=$1; HOW=$2; shift 2; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
build() { n=${1%%=*}; t=${1##*=}; export EYES_SHAPE=$t EYES_PKL=eyes_$n.pkl; mkdir -p $TEX/$n; NAME=head_$n timeout 80 python3 head/head3.py plait $W /tmp/w/pageh/l > /tmp/w/eye/b_$n.txt 2>&1 || tail -3 /tmp/w/eye/b_$n.txt; timeout 60 python3 eyepaint.py $W $TEX/$n > /tmp/w/eye/c_$n.txt 2>&1 || tail -3 /tmp/w/eye/c_$n.txt
  if [ $HOW = all ]; then for q in half=.5 shut=1; do cp -r $TEX/$n $TEX/$n${q%%=*}; EYES_PKL=eyes_$n${q%%=*}.pkl NAME=head_$n${q%%=*} BLINK=${q##*=} timeout 80 python3 head/head3.py plait $W /tmp/w/pageh/l > /tmp/w/eye/b_$n.txt 2>&1 || tail -3 /tmp/w/eye/b_$n.txt; done; fi; }
F='["f",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025]'
draw() { (cd /home/user/bamyan-game; SHOTS="[$2]" GREY=$4 NAME=$5 ZOOM=$6 timeout 90 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $1 $3 2>&1 | grep -v waiting | tail -3); }
one() { build $1; }
for a in "$@"; do build $a & done; wait; i=0
for a in "$@"; do n=${a%%=*}; i=$((i+1)); [ $HOW = all ] && S="$F"',["p",0,-0.6,1.36,1.575,3200,3200,1.6045],["s",0,1.5,1.36,1.575,3200,3200,1.6045]' || S="$F"; draw $((P+i)) "$S" $n 1 "" 2.863 & done; wait
[ $HOW = all ] && { for a in "$@"; do n=${a%%=*}; i=$((i+1)); draw $((P+i)) '["a",0,0.45,1.36,1.60,1800,1800,1.60],["f",0,0,1.36,1.6,1800,1800,1.60]' $n "" game_ 2.4 & done; wait; for a in "$@"; do n=${a%%=*}; for q in half shut; do i=$((i+1)); draw $((P+i)) "$F" $n$q 1 "" 2.863 & done; done; wait; }
