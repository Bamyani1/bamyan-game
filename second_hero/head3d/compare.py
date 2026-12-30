"""The picture for the yes or no: compare.py <fit> <out.jpg>. Approved picture and 3D head, both pairs of eyes at the same size, the other sides, the light of the game."""
import sys, subprocess; from PIL import Image, ImageDraw, ImageFont
L=Image.LANCZOS; o='/tmp/w/h3/o/plait_'; op=lambda f:Image.open(f).convert('RGB'); B=1200; S=600; E=230; W=Image.new('RGB',(2*B,B+E+S),(222,223,226)); sys.path.insert(0,'/tmp/w/h3')
P=op('/tmp/w/v2/pH2.png'); W.paste(P.crop((150,50,874,774)).resize((B,B),L),(0,0)); F3=op(o+'f.jpg'); W.paste(F3.resize((B,B),L),(B,0))
k=F3.size[0]/724; box=(238,412,238+452,412+int(452*E/B)); W.paste(P.crop((150+0,0,1,1)) if 0 else P.crop(box).resize((B,E),L),(0,B)); W.paste(F3.crop(tuple(int((v-c)*k) for v,c in zip(box,(150,50,150,50)))).resize((B,E),L),(B,B))
for i,f in enumerate(('q','s','r','game_b')): W.paste(op(o+f+'.jpg').resize((S,S),L),(i*S,B+E))
d=ImageDraw.Draw(W); F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n); d.line((0,B,2*B,B),fill=(250,250,250),width=4); d.line((0,B+E,2*B,B+E),fill=(250,250,250),width=4); d.line((B,0,B,B+E),fill=(250,250,250),width=4)
for x,y,t,n in ((24,20,'Approved picture',30),(B+24,20,'3D head now',30),(16,B+E+14,'Turned',22),(S+16,B+E+14,'Side',22),(2*S+16,B+E+14,'Behind',22),(3*S+16,B+E+14,'In the light of the game',22)): d.text((x,y),t,font=F(n),fill=(40,42,46))
W.save(sys.argv[1],quality=93)
