# nose.sh <port> <tag>: the lower face through the cameras of the photos, painted and as clay
. /tmp/w/h3/env.sh; cd /home/user/bamyan-game; L=/tmp/w/h3/head/look6.mjs; O=/tmp/w/h3/o; mkdir -p $TEX/clay; python3 -c "import cv2,numpy as np; cv2.imwrite('$TEX/clay/face_col.jpg',np.full((512,512,3),150,np.uint8))"; cp /tmp/w/pageh/l/head_plait.json /tmp/w/pageh/l/head_clay.json; cp /tmp/w/pageh/l/head_plait.bin /tmp/w/pageh/l/head_clay.bin
V='[["f",0,0,1.3,1.6,3000,3000,1.6],["side",0,1.5,1.36,1.57,3000,3000,1.5975],["turn",0,-0.77,1.36,1.57,3000,3000,1.5975],["left",0,0.77,1.36,1.57,3000,3000,1.5975]]'
(SHOTS=$V GREY=1 timeout 200 node $L $O $(($1+1)) plait 2>&1 | grep -v waiting | tail -2) &
(SHOTS=$V GREY=1 SUN=1.6 HEMI=1.6 HIDE=2,3,4 timeout 200 node $L $O $(($1+2)) clay 2>&1 | grep -v waiting | tail -2) &
wait
python3 - $2 <<'P'
import sys; from PIL import Image
L=Image.LANCZOS; S=3000; W=Image.new('RGB',(2000,1500)); o='/tmp/w/h3/o/'
ph=Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150,50,874,774)); v=lambda n:Image.open(f'/tmp/w/views/{n}.png').convert('RGB'); P=dict(f=ph,side=v('clean_side'),turn=v('clean_turn'),left=v('new_left34'))
C=dict(f=(.375,.62,.24),side=(.17,.38,.22),turn=(.57,.38,.22),left=(.23,.40,.22))
for c,(k,(x,y,w)) in enumerate(C.items()):
    for r,im in enumerate((P[k],Image.open(o+f'plait_{k}.jpg'),Image.open(o+f'clay_{k}.jpg'))): n=im.size[0]; W.paste(im.convert('RGB').crop([int(q*n) for q in (x,y,x+w,y+w)]).resize((500,500),L),(c*500,r*500))
W.save(f'/tmp/w/eye/nose_{sys.argv[1]}.jpg',quality=93)
P
