# eyes.sh <port> [front|all]: head with the new eyes, painted, and pictures
. /tmp/w/h3/env.sh; W=fit8
if [ "$3" != "look" ]; then for n in col nor rough; do cp $W/face_$n.jpg $TEX/; done; python3 head/head3.py plait $W /tmp/w/pageh/l 2>&1 | q | grep -E "Error|error|plait|line|turned" ; python3 eyepaint.py $W $TEX 2>&1 | q | tail -3; fi
cd /home/user/bamyan-game
F='["f",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025]'; A="$F"',["q",0,0.6,1.36,1.575,3200,3200,1.6045],["p",0,-0.6,1.36,1.575,3200,3200,1.6045],["s",0,1.5,1.36,1.575,3200,3200,1.6045]'
[ "$2" = "all" ] && S="[$A]" || S="[$F]"
(SHOTS=$S GREY=1 ZOOM=2.863 timeout 150 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $1 plait 2>&1 | tail -4) &
[ "$2" = "all" ] && (SHOTS='[["a",0,0.45,1.36,1.60,1800,1800,1.60],["b",0,-0.35,1.36,1.60,1800,1800,1.60],["f",0,0,1.36,1.6,1800,1800,1.60]]' NAME=game_ ZOOM=2.4 timeout 150 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $(($1+1)) plait 2>&1 | tail -3) &
wait
