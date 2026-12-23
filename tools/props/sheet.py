"""sheet.py OUT cols cellw file... : labelled contact sheet"""
import sys,os
from PIL import Image,ImageDraw
o,C,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=[f for f in sys.argv[4:] if os.path.exists(f)]; ims=[]
for f in fs: i=Image.open(f).convert("RGB"); i.thumbnail((w,w)); ims.append(i)
h=max(i.height for i in ims)+16; S=Image.new("RGB",(C*w,-(-len(ims)//C)*h),"white"); D=ImageDraw.Draw(S)
for k,(f,i) in enumerate(zip(fs,ims)): S.paste(i,(k%C*w,k//C*h)); D.text((k%C*w+3,k//C*h+h-14),os.path.basename(f)[:-4],fill="black")
S.save(o)
