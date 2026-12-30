# states.sh <port>: the same head with the eyes half shut, shut, and looking aside, from the front and turned (after eyes.sh)
. /tmp/w/h3/env.sh; W=fit8; cp $TEX/lash.png /tmp/w/lash_keep.png
one() { OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 NAME=head_$1 BLINK=$2 GAZE=$3 timeout 60 python3 head/head3.py plait $W /tmp/w/pageh/l > /tmp/w/eye/$1.txt 2>&1 || tail -3 /tmp/w/eye/$1.txt; }
[ "$2" = look ] || { one half .5 0,0 & one shut 1 0,0 & one look 0 14,-4 & wait; }
cd /home/user/bamyan-game; i=0; for k in half shut look; do i=$((i+1)); SHOTS='[["f",0,0,1.36,1.60,3200,3200,1.60],["p",0,-0.6,1.36,1.575,3200,3200,1.6045]]' GREY=1 ZOOM=2.863 timeout 150 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $(($1+i)) $k 2>&1 | tail -3 & done; wait
