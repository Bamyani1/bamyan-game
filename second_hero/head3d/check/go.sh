# go.sh <port> [front|all] [look]: build, draw, lay beside the photo, measure
cd /tmp/w/h3; bash eyes.sh $1 ${2:-front} $3; . ./env.sh; (python3 /tmp/w/eye/pair.py o/plait_f.jpg /tmp/w/eye/p1.jpg & python3 /tmp/w/eye/pair.py o/plait_f.jpg /tmp/w/eye/p1b.jpg 130 .5 & python3 /tmp/w/eye/meas.py /tmp/w/h3/o/plait_f.jpg; wait)
