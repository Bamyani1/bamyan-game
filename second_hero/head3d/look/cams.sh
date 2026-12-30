# cams.sh <port>: her head through the cameras of the photos, and in the light of the game
. /tmp/w/h3/env.sh; cd /home/user/bamyan-game; L=/tmp/w/h3/head/look6.mjs; O=/tmp/w/h3/o; w=${WHICH:-plait}
(SHOTS='[["f",0.0006,-0.0152,1.2775,1.6017,2048,2048,1.6025],["side",0,1.5,1.36,1.57,2048,2048,1.5975],["turn",0,-0.77,1.36,1.57,2048,2048,1.5975],["back",0,3.1416,1.36,1.57,2048,2048,1.5975],["left",0,0.77,1.36,1.57,2048,2048,1.5975]]' GREY=1 ZOOM=2.05 timeout 200 node $L $O $(($1+1)) $w 2>&1 | grep -v waiting | tail -2) &
[ -z "$ONLY" ] && (SHOTS='[["a",0,0.45,1.36,1.60,1500,1500,1.60],["b",0,-0.35,1.36,1.60,1500,1500,1.60],["s",0,1.5,1.36,1.60,1500,1500,1.60],["r",0,2.6,1.36,1.60,1500,1500,1.60]]' NAME=game_ ZOOM=2.4 timeout 200 node $L $O $(($1+2)) $w 2>&1 | grep -v waiting | tail -2) &
wait
