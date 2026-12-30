# round.sh <fit folder> <port>: paint again if PAINT=1, put the head together, take pictures, lay them beside the portrait
export TEX=/tmp/w/pageh/l/tex UP=1.575 AIM=1.6045; export PYTHONPATH=/tmp/w/janpy:/tmp/w/pip:/tmp/w/pip2; cd /tmp/w/h3
if [ -n "$PAINT" ]; then python3 painther.py $1 $1 $VIEWS 2>&1 | grep -v -E "^(I|W|E)[0-9]{4}|INFO" | tail -4; fi
for n in col nor rough; do cp $1/face_$n.jpg /tmp/w/pageh/l/tex/; done
python3 head/head3.py plait $1 /tmp/w/pageh/l 2>&1 | grep -v -E "^(I|W|E)[0-9]{4}|INFO" | tail -3
cd /home/user/bamyan-game; export SHOTS="[[\"f\",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025],[\"q\",0,0.6,1.36,$UP,3200,3200,$AIM],[\"s\",0,1.5,1.36,$UP,3200,3200,$AIM],[\"r\",0,2.5,1.36,$UP,3200,3200,$AIM]]"
GREY=1 ZOOM=${ZOOM:-2.863} timeout 150 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $2 plait 2>&1 | tail -4
python3 - <<'P'
from PIL import Image
a=[Image.open(f'/tmp/w/h3/o/plait_{n}.jpg').convert('RGB').resize((900,900),Image.LANCZOS) for n in 'fqsr']; p=Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150,50,874,774)).resize((900,900),Image.LANCZOS)
O=Image.new('RGB',(2700,1800)); [O.paste(i,(900*(k%3),900*(k//3))) for k,i in enumerate([p,*a])]; O.save('/tmp/w/h3/o/sheet.png'); O.resize((1800,1200),Image.LANCZOS).save('/tmp/w/h3/o/sheet.jpg'); O.crop((0,0,1800,900)).save('/tmp/w/h3/o/pair.png')
P
