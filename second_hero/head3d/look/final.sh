# final.sh <port>: every picture of the sheet, before (old) and after (plait)
. /tmp/w/h3/env.sh; cd /home/user/bamyan-game; O=/tmp/w/h3/o
V='[["f",0,0,1.3,1.6,2400,2400,1.6],["side",0,1.5,1.36,1.57,2000,2000,1.6],["turn",0,-0.77,1.36,1.57,2000,2000,1.6],["back",0,3.1416,1.36,1.57,2000,2000,1.6],["left",0,0.77,1.36,1.57,2000,2000,1.6]]'
G='[["a",0,0.45,1.36,1.60,1800,1800,1.60],["f",0,0,1.36,1.60,1800,1800,1.60],["s",0,1.5,1.36,1.60,1800,1800,1.60],["r",0,2.6,1.36,1.60,1800,1800,1.60]]'
one() { (SHOTS=$V GREY=1 timeout 280 node /tmp/w/h3/head/$1 $O $3 $2 2>&1 | grep -v waiting | tail -2); (SHOTS=$G NAME=game_ ZOOM=2.4 timeout 280 node /tmp/w/h3/head/$1 $O $3 $2 2>&1 | grep -v waiting | tail -2); }
one look6_old.mjs old $1 & one look6.mjs plait $(($1+5)) & wait
